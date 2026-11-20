import { Hono, type Context } from 'hono';
import type { z } from 'zod';
import type { AppError } from '@/domain/AppError';
import type { Result } from '@/domain/Result';
import {
  ContributionsQuerySchema,
  GitHubStatsQuerySchema,
  LanguagesQuerySchema,
  type CardOptions,
} from '@/domain/StatsSchema';
import { fetchGitHubStats } from '@/github/stats';
import { fetchLanguages, selectTopLanguages } from '@/github/languages';
import { fetchContributions } from '@/github/contributions';
import { renderErrorCard } from '@/cards/error';
import { renderGitHubStatsCard } from '@/cards/github-stats';
import { renderLanguagesCard } from '@/cards/languages';
import { renderActivityCard, renderCalendarCard } from '@/cards/contributions';
import { DEFAULT_THEME, resolveTheme, themes, type Theme, type ThemeName } from '@/themes';

const CACHE_OK = 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400';
const CACHE_ERROR = 'public, max-age=60';

export const github = new Hono();

// Se responde 200 incluso en error: GitHub (camo) muestra imagen rota con 4xx/5xx,
// y una card de error es más útil para quien la está configurando.
const svgResponse = (svg: string, cacheControl: string) =>
  new Response(svg, {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': cacheControl },
  });

const errorSvg = (message: string, themeName?: string) => {
  const theme = themes[themeName as ThemeName] ?? themes[DEFAULT_THEME];
  return svgResponse(renderErrorCard(message, theme), CACHE_ERROR);
};

const publicMessage = (err: AppError) =>
  err.code === 'INTERNAL_SERVER_ERROR' ? 'Server misconfigured' : err.message;

/** Flujo común de toda card: validar query → pedir datos → renderizar SVG. */
async function serveCard<
  S extends z.ZodType<CardOptions & { username: string }, z.ZodTypeDef, unknown>,
  D,
>(
  c: Context,
  schema: S,
  load: (username: string) => Promise<Result<D, AppError>>,
  render: (data: D, query: z.output<S>, theme: Theme) => string,
): Promise<Response> {
  const parsed = schema.safeParse(c.req.query());
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return errorSvg(`${issue?.path.join('.')}: ${issue?.message}`, c.req.query('theme'));
  }
  const q: z.output<S> = parsed.data;

  const result = await load(q.username);
  if (result.isFailure) {
    if (result.error.code === 'INTERNAL_SERVER_ERROR') console.error(result.error);
    return errorSvg(publicMessage(result.error), q.theme);
  }
  return svgResponse(render(result.value, q, resolveTheme(q.theme, q)), CACHE_OK);
}

github.get('/stats', (c) =>
  serveCard(c, GitHubStatsQuerySchema, fetchGitHubStats, (stats, q, theme) =>
    renderGitHubStatsCard(stats, {
      theme,
      showIcons: q.show_icons,
      hideBorder: q.hide_border,
      animate: q.animate,
    }),
  ),
);

github.get('/languages', (c) =>
  serveCard(c, LanguagesQuerySchema, fetchLanguages, (data, q, theme) =>
    renderLanguagesCard(data.login, selectTopLanguages(data.languages, q.langs_count, q.hide), {
      theme,
      layout: q.layout,
      palette: q.palette,
      hideBorder: q.hide_border,
      animate: q.animate,
    }),
  ),
);

github.get('/contributions', (c) =>
  serveCard(c, ContributionsQuerySchema, fetchContributions, (cal, q, theme) => {
    const opts = { theme, hideBorder: q.hide_border, animate: q.animate };
    return q.type === 'activity' ? renderActivityCard(cal, opts) : renderCalendarCard(cal, opts);
  }),
);
