import { Hono } from 'hono';
import { MicrocardQuerySchema } from '@/domain/MicrocardSchema';
import { renderMicrocard } from '@/cards/microcard';
import { renderErrorCard } from '@/cards/error';
import { DEFAULT_THEME, resolveTheme, themes, type ThemeName } from '@/themes';

export const microcards = new Hono();

const svg = (body: string, ttl: number) => new Response(body, {
  headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}` },
});

microcards.get('/static', (c) => {
  const parsed = MicrocardQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    const theme = themes[c.req.query('theme') as ThemeName] ?? themes[DEFAULT_THEME];
    return svg(renderErrorCard(`${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}`, theme), 60);
  }
  const q = parsed.data;
  return svg(renderMicrocard({ theme: resolveTheme(q.theme, q), label: q.label, value: q.value,
    kind: q.kind, points: q.points, percent: q.percent }), 86400);
});
