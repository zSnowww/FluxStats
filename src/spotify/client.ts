/**
 * Cliente de la Web API de Spotify para UNA cuenta (la del dueño de la
 * instancia). Usa el refresh token de SPOTIFY_REFRESH_TOKEN, obtenido con
 * `bun run spotify:auth`. Solo lectura.
 */
import { AppError } from '@/domain/AppError';
import { failure, success, type Result } from '@/domain/Result';
import { TtlCache, cached } from '@/lib/cache';
import { isPlaylistAllowed, refreshTokenWarning } from '@/spotify/config';

const API = 'https://api.spotify.com/v1';

export interface SpotifyImage {
  url: string;
  width: number | null;
  height: number | null;
}

export interface SpotifyTrack {
  name: string;
  artists: string[];
  album: string;
  /** Portada incrustada como data URI (GitHub no carga imágenes externas dentro de un SVG). */
  cover: string | null;
  durationMs: number;
  url: string;
}

export interface SpotifyPlaylist {
  name: string;
  owner: string;
  description: string;
  total: number;
  cover: string | null;
  url: string;
  tracks: Array<SpotifyTrack & { addedAt: string }>;
}

export type TimeRange = 'short_term' | 'medium_term' | 'long_term';

// ── Token de acceso ──

let accessToken: { value: string; expiresAt: number } | null = null;
/** Refresh token que Spotify ya rechazó: no se reintenta hasta que cambie. */
let rejectedRefreshToken: string | null = null;
/** Hasta cuándo no llamar a la API después de un 429. */
let blockedUntil = 0;
const DEFAULT_BLOCK_SECONDS = 60;

async function getAccessToken(): Promise<Result<string, AppError>> {
  if (accessToken && accessToken.expiresAt > Date.now() + 30_000) return success(accessToken.value);

  const {
    SPOTIFY_CLIENT_ID: id,
    SPOTIFY_CLIENT_SECRET: secret,
    SPOTIFY_REFRESH_TOKEN: refresh,
  } = process.env;
  if (!id || !secret || !refresh) return failure(AppError.internal('Spotify is not configured'));
  if (refresh === rejectedRefreshToken)
    return failure(AppError.internal('Spotify refresh token was already rejected'));

  let res: Response;
  try {
    res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    return failure(AppError.external('Could not reach Spotify', { cause: String(err) }));
  }
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) {
    // invalid_grant = refresh token revocado o vencido: reintentar no sirve.
    if (body.error === 'invalid_grant') {
      rejectedRefreshToken = refresh;
      return failure(
        AppError.internal(
          'Spotify refresh token expired or was revoked (invalid_grant). Run: bun run spotify:auth',
        ),
      );
    }
    return failure(AppError.internal(`Spotify token refresh failed: ${body.error ?? res.status}`));
  }
  const warning = refreshTokenWarning(process.env.SPOTIFY_AUTHORIZED_AT);
  if (warning) console.warn(warning);
  accessToken = {
    value: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
  };
  return success(body.access_token);
}

const rateLimited = () => AppError.rateLimited('Spotify rate limit reached, try again later');

async function spotifyGet<T>(path: string): Promise<Result<T, AppError>> {
  if (Date.now() < blockedUntil) return failure(rateLimited());
  const token = await getAccessToken();
  if (token.isFailure) return failure(token.error);

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      headers: { Authorization: `Bearer ${token.value}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    return failure(AppError.external('Could not reach Spotify', { cause: String(err) }));
  }
  if (res.status === 404) return failure(AppError.notFound('Spotify item not found'));
  if (res.status === 429) {
    const seconds = Number(res.headers.get('retry-after')) || DEFAULT_BLOCK_SECONDS;
    blockedUntil = Date.now() + seconds * 1000;
    return failure(rateLimited());
  }
  if (res.status === 401 || res.status === 403) {
    accessToken = null;
    return failure(AppError.internal(`Spotify denied access (${res.status})`));
  }
  if (!res.ok) return failure(AppError.external(`Spotify responded ${res.status}`));
  return success((await res.json()) as T);
}

// ── Portadas ──

const imageCache = new TtlCache<string>(24 * 60 * 60 * 1000, 500);
const MAX_IMAGE_BYTES = 120_000;

/**
 * La imagen más chica de al menos 1.5× `minPx`. Spotify da 64/300/640 px: para
 * miniaturas de 36-40 px basta la de 64 (≈1.5 KB); la de 300 pesa 20-60 KB.
 */
export function pickImage(images: SpotifyImage[], minPx: number): SpotifyImage | undefined {
  return pickImageAtLeast(images, minPx * 1.5);
}

function pickImageAtLeast(images: SpotifyImage[], width: number): SpotifyImage | undefined {
  const sized = images.filter((i) => i.width);
  if (sized.length === 0) return images[0];
  const sorted = [...sized].sort((a, b) => a.width! - b.width!);
  return sorted.find((i) => i.width! >= width) ?? sorted.at(-1);
}

/** Descarga una imagen y la devuelve como data URI. Si falla, null: la card se dibuja sin ella. */
async function toDataUri(image: SpotifyImage | undefined): Promise<string | null> {
  if (!image) return null;
  const hit = imageCache.get(image.url);
  if (hit) return hit;
  try {
    const res = await fetch(image.url, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MAX_IMAGE_BYTES) return null;
    const type = res.headers.get('content-type') ?? 'image/jpeg';
    const uri = `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
    imageCache.set(image.url, uri);
    return uri;
  } catch {
    return null;
  }
}

// ── Datos ──

interface ApiTrack {
  name: string;
  duration_ms: number;
  artists: Array<{ name: string }>;
  album: { name: string; images: SpotifyImage[] };
  external_urls: { spotify: string };
}

type CoverSize = 64 | 300;

const selectCover = (images: SpotifyImage[], displayPx: number, size?: CoverSize) =>
  size === undefined ? pickImage(images, displayPx) : pickImageAtLeast(images, size);

const toTrack = async (t: ApiTrack, coverPx: number, size?: CoverSize): Promise<SpotifyTrack> => ({
  name: t.name,
  artists: t.artists.map((a) => a.name),
  album: t.album.name,
  cover: await toDataUri(selectCover(t.album.images, coverPx, size)),
  durationMs: t.duration_ms,
  url: t.external_urls.spotify,
});

// Se cachea siempre la respuesta completa y se recorta al servir: variar `count`
// u `order` en la URL no genera llamadas nuevas a Spotify.
const MAX_TRACKS = 10;
const topCache = new TtlCache<ApiTrack[]>(60 * 60 * 1000);

export async function fetchTopTracks(
  range: TimeRange,
  limit: number,
  coverSize?: CoverSize,
): Promise<Result<SpotifyTrack[], AppError>> {
  const top = await cached<ApiTrack[], AppError>(topCache, range, async () => {
    const res = await spotifyGet<{ items: ApiTrack[] }>(
      `/me/top/tracks?time_range=${range}&limit=${MAX_TRACKS}`,
    );
    return res.isFailure ? failure(res.error) : success(res.value.items);
  });
  if (top.isFailure) return failure(top.error);
  return success(
    await Promise.all(top.value.slice(0, limit).map((t) => toTrack(t, 40, coverSize))),
  );
}

interface ApiPlaylist {
  name: string;
  description: string | null;
  owner: { display_name: string | null; id: string };
  images: SpotifyImage[] | null;
  external_urls: { spotify: string };
  // Desde feb 2026 la lista se llama `items` (antes `tracks`) y cada entrada usa `item`.
  items: {
    total: number;
    items: Array<{ added_at: string; is_local: boolean; item: ApiTrack | null }>;
  };
}

const playlistCache = new TtlCache<ApiPlaylist>(30 * 60 * 1000);

/**
 * Metadatos y canciones de una playlist. Spotify solo devuelve las canciones
 * de playlists propias o en las que la cuenta colabora.
 * `order: 'recent'` muestra primero lo último que se agregó.
 */
export async function fetchPlaylist(
  id: string,
  limit: number,
  order: 'playlist' | 'recent',
  coverSize?: CoverSize,
): Promise<Result<SpotifyPlaylist, AppError>> {
  if (!isPlaylistAllowed(id))
    return failure(AppError.notFound('This playlist is not enabled on this server'));

  const res = await cached(playlistCache, id, () =>
    spotifyGet<ApiPlaylist>(`/playlists/${encodeURIComponent(id)}`),
  );
  if (res.isFailure) return failure(res.error);
  const p = res.value;

  const entries = (p.items?.items ?? []).filter(
    (e): e is typeof e & { item: ApiTrack } => !!e.item && !e.is_local,
  );
  if (order === 'recent') entries.sort((a, b) => b.added_at.localeCompare(a.added_at));

  const [cover, tracks] = await Promise.all([
    toDataUri(selectCover(p.images ?? [], 72, coverSize)),
    Promise.all(
      entries
        .slice(0, limit)
        .map(async (e) => ({ ...(await toTrack(e.item, 36, coverSize)), addedAt: e.added_at })),
    ),
  ]);
  return success({
    name: p.name,
    owner: p.owner.display_name ?? p.owner.id,
    description: p.description ?? '',
    total: p.items?.total ?? entries.length,
    cover,
    url: p.external_urls.spotify,
    tracks,
  });
}

/** Solo para tests: descarta tokens, bloqueos y cachés. */
export function resetSpotifyState(): void {
  accessToken = null;
  rejectedRefreshToken = null;
  blockedUntil = 0;
  topCache.clear();
  playlistCache.clear();
}
