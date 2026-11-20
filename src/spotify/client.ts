/**
 * Cliente de la Web API de Spotify para UNA cuenta (la del dueño de la
 * instancia). Usa el refresh token de SPOTIFY_REFRESH_TOKEN, obtenido con
 * `bun run spotify:auth`. Solo lectura.
 */
import { AppError } from '@/domain/AppError';
import { failure, success, type Result } from '@/domain/Result';
import { TtlCache, cached } from '@/lib/cache';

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

async function getAccessToken(): Promise<Result<string, AppError>> {
  if (accessToken && accessToken.expiresAt > Date.now() + 30_000) return success(accessToken.value);

  const {
    SPOTIFY_CLIENT_ID: id,
    SPOTIFY_CLIENT_SECRET: secret,
    SPOTIFY_REFRESH_TOKEN: refresh,
  } = process.env;
  if (!id || !secret || !refresh) return failure(AppError.internal('Spotify is not configured'));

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
    // invalid_grant = refresh token revocado o vencido: hay que repetir spotify:auth.
    return failure(AppError.internal(`Spotify token refresh failed: ${body.error ?? res.status}`));
  }
  accessToken = {
    value: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
  };
  return success(body.access_token);
}

async function spotifyGet<T>(path: string): Promise<Result<T, AppError>> {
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
  if (res.status === 429)
    return failure(AppError.rateLimited('Spotify rate limit reached, try again later'));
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
  const sized = images.filter((i) => i.width);
  if (sized.length === 0) return images[0];
  const sorted = [...sized].sort((a, b) => a.width! - b.width!);
  return sorted.find((i) => i.width! >= minPx * 1.5) ?? sorted.at(-1);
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

const toTrack = async (t: ApiTrack, coverPx: number): Promise<SpotifyTrack> => ({
  name: t.name,
  artists: t.artists.map((a) => a.name),
  album: t.album.name,
  cover: await toDataUri(pickImage(t.album.images, coverPx)),
  durationMs: t.duration_ms,
  url: t.external_urls.spotify,
});

const topCache = new TtlCache<SpotifyTrack[]>(60 * 60 * 1000);

export const fetchTopTracks = (
  range: TimeRange,
  limit: number,
): Promise<Result<SpotifyTrack[], AppError>> =>
  cached(topCache, `${range}:${limit}`, async () => {
    const res = await spotifyGet<{ items: ApiTrack[] }>(
      `/me/top/tracks?time_range=${range}&limit=${limit}`,
    );
    if (res.isFailure) return failure(res.error);
    return success(await Promise.all(res.value.items.map((t) => toTrack(t, 40))));
  });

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

const playlistCache = new TtlCache<SpotifyPlaylist>(30 * 60 * 1000);

/**
 * Metadatos y canciones de una playlist. Spotify solo devuelve las canciones
 * de playlists propias o en las que la cuenta colabora.
 * `order: 'recent'` muestra primero lo último que se agregó.
 */
export const fetchPlaylist = (
  id: string,
  limit: number,
  order: 'playlist' | 'recent',
): Promise<Result<SpotifyPlaylist, AppError>> =>
  cached(playlistCache, `${id}:${limit}:${order}`, async () => {
    const res = await spotifyGet<ApiPlaylist>(`/playlists/${encodeURIComponent(id)}`);
    if (res.isFailure) return failure(res.error);
    const p = res.value;

    const entries = (p.items?.items ?? []).filter(
      (e): e is typeof e & { item: ApiTrack } => !!e.item && !e.is_local,
    );
    if (order === 'recent') entries.sort((a, b) => b.added_at.localeCompare(a.added_at));

    const tracks = await Promise.all(
      entries
        .slice(0, limit)
        .map(async (e) => ({ ...(await toTrack(e.item, 36)), addedAt: e.added_at })),
    );
    return success({
      name: p.name,
      owner: p.owner.display_name ?? p.owner.id,
      description: p.description ?? '',
      total: p.items?.total ?? entries.length,
      cover: await toDataUri(pickImage(p.images ?? [], 72)),
      url: p.external_urls.spotify,
      tracks,
    });
  });
