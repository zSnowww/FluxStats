import { Hono } from 'hono';
import { z } from 'zod';
import { MicrocardQuerySchema } from '@/domain/MicrocardSchema';
import { CardOptionsSchema } from '@/domain/StatsSchema';
import { renderMicrocard } from '@/cards/microcard';
import { renderErrorCard } from '@/cards/error';
import { DEFAULT_THEME, resolveTheme, themes, type ThemeName } from '@/themes';
import { loadGitHubCommitActivity } from '@/github/badge-metrics';

export const microcards = new Hono();

const svg = (body: string, ttl: number) =>
  new Response(body, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}`,
    },
  });

microcards.get('/static', (c) => {
  const parsed = MicrocardQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    const theme = themes[c.req.query('theme') as ThemeName] ?? themes[DEFAULT_THEME];
    return svg(
      renderErrorCard(
        `${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}`,
        theme,
      ),
      60,
    );
  }
  const q = parsed.data;
  return svg(
    renderMicrocard({
      theme: resolveTheme(q.theme, q),
      label: q.label,
      value: q.value,
      kind: q.kind,
      points: q.points,
      percent: q.percent,
    }),
    86400,
  );
});

const GitHubActivityQuery = CardOptionsSchema.extend({
  owner: z.string().regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/),
  repo: z
    .string()
    .regex(/^[a-zA-Z0-9._-]{1,100}$/)
    .refine((value) => value !== '.' && value !== '..'),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

microcards.get('/github/commits', async (c) => {
  const input = c.req.query();
  const fallbackTheme = themes[input.theme as ThemeName] ?? themes[DEFAULT_THEME];
  const error = (message: string) => svg(renderErrorCard(message, fallbackTheme), 60);
  const parsed = GitHubActivityQuery.safeParse(input);
  if (!parsed.success)
    return error(`${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}`);
  const q = parsed.data;
  const result = await loadGitHubCommitActivity(q.owner, q.repo, q.days);
  if (result.isFailure) return error(result.error.message);
  const activity = result.value;
  const max = Math.max(...activity.days.map((day) => day.count), 0);
  const noData = activity.total === 0;
  const points = noData ? [] : activity.days.map((day) => (max ? (day.count / max) * 100 : 0));
  return svg(
    renderMicrocard({
      theme: resolveTheme(q.theme, q),
      label: 'ACTIVITY',
      value: noData ? 'no data' : activity.total === null ? '1000+' : String(activity.total),
      kind: 'bar',
      points,
    }),
    900,
  );
});
