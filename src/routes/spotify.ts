import { Hono, type Context } from 'hono';
import type { z } from 'zod';
import type { AppError } from '@/domain/AppError';
import type { Result } from '@/domain/Result';
import { PlaylistQuerySchema, TopTracksQuerySchema, type CardOptions } from '@/domain/StatsSchema';
import { fetchPlaylist, fetchTopTracks } from '@/spotify/client';
import { renderPlaylistCard, renderTopTracksCard } from '@/cards/spotify';
import { renderErrorCard } from '@/cards/error';
import { DEFAULT_THEME, resolveTheme, themes, type Theme, type ThemeName } from '@/themes';

const CACHE_OK = 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400';
const CACHE_ERROR = 'public, max-age=60';

export const spotify = new Hono();

const svg = (body: string, cacheControl: string) =>
  new Response(body, {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': cacheControl },
  });

const errorSvg = (message: string, themeName?: string) =>
  svg(
    renderErrorCard(message, themes[themeName as ThemeName] ?? themes[DEFAULT_THEME]),
    CACHE_ERROR,
  );

async function serveSpotify<S extends z.ZodType<CardOptions, z.ZodTypeDef, unknown>, D>(
  c: Context,
  schema: S,
  load: (q: z.output<S>) => Promise<Result<D, AppError>>,
  render: (data: D, q: z.output<S>, theme: Theme) => string,
): Promise<Response> {
  const parsed = schema.safeParse(c.req.query());
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return errorSvg(`${issue?.path.join('.')}: ${issue?.message}`, c.req.query('theme'));
  }
  const q: z.output<S> = parsed.data;
  const result = await load(q);
  if (result.isFailure) {
    // Detalles (token revocado, 403…) solo al log; al público un mensaje genérico.
    if (result.error.code === 'INTERNAL_SERVER_ERROR') console.error(result.error);
    const message =
      result.error.code === 'INTERNAL_SERVER_ERROR'
        ? 'Spotify is not available'
        : result.error.message;
    return errorSvg(message, q.theme);
  }
  return svg(render(result.value, q, resolveTheme(q.theme, q)), CACHE_OK);
}

spotify.get('/top-tracks', (c) =>
  serveSpotify(
    c,
    TopTracksQuerySchema,
    (q) => fetchTopTracks(q.range, q.count),
    (tracks, q, theme) =>
      renderTopTracksCard(tracks, q.range, {
        theme,
        hideBorder: q.hide_border,
        animate: q.animate,
      }),
  ),
);

spotify.get('/playlist', (c) =>
  serveSpotify(
    c,
    PlaylistQuerySchema,
    (q) => fetchPlaylist(q.id, q.count, q.order),
    (playlist, q, theme) =>
      renderPlaylistCard(playlist, q.order, {
        theme,
        hideBorder: q.hide_border,
        animate: q.animate,
      }),
  ),
);
