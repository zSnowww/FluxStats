import { Hono } from 'hono';
import { serveBadge } from '@/routes/decor';
import { BadgeQuerySchema } from '@/domain/StatsSchema';
import { renderBadge } from '@/cards/badge';
import { renderErrorCard } from '@/cards/error';
import { loadGitHubBadgeMetric } from '@/github/badge-metrics';
import type { GitHubBadgeKind } from '@/domain/BadgeMetric';
import { DEFAULT_THEME, resolveTheme, themes, type ThemeName } from '@/themes';

export const badges = new Hono();
badges.get('/static', (c) => serveBadge(c, true));

const kinds = new Set<GitHubBadgeKind>(['stars', 'forks', 'release', 'license', 'issues']);
const ownerPattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const repoPattern = /^[a-zA-Z0-9._-]{1,100}$/;

const svg = (body: string, maxAge: number) => new Response(body, {
  headers: {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': `public, max-age=${maxAge}, s-maxage=${maxAge}`,
  },
});

badges.get('/github/:kind', async (c) => {
  const kind = c.req.param('kind') as GitHubBadgeKind;
  const input = c.req.query();
  const fallbackTheme = themes[input.theme as ThemeName] ?? themes[DEFAULT_THEME];
  const error = (message: string) => svg(renderErrorCard(message, fallbackTheme), 60);
  if (!kinds.has(kind)) return error('Unknown GitHub badge');
  const owner = input.owner ?? '';
  const repo = input.repo ?? '';
  if (!ownerPattern.test(owner) || !repoPattern.test(repo) || repo === '.' || repo === '..')
    return error('Invalid owner or repository');
  const parsed = BadgeQuerySchema.safeParse({ ...input, label: input.label ?? kind });
  if (!parsed.success) return error(`${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}`);

  const result = await loadGitHubBadgeMetric(owner, repo, kind);
  if (result.isFailure) return error(result.error.message);
  const q = parsed.data;
  const metric = result.value;
  const body = renderBadge({
    theme: resolveTheme(q.theme, q),
    label: input.label ?? metric.label,
    value: metric.value,
    icon: q.icon ?? metric.icon,
    hideBorder: q.hide_border,
    style: q.style ?? 'classic',
    radius: q.radius,
    height: q.height,
    padding: q.padding,
    fontSize: q.font_size,
    fontWeight: q.font_weight,
    separator: q.separator,
    uppercase: q.uppercase,
    transparent: q.transparent,
    iconColor: q.icon_color,
    labelColor: q.label_color,
    valueColor: q.value_color,
  });
  const ttl = metric.status === 'unknown' ? 60 : kind === 'release' || kind === 'license' ? 3600 : 600;
  return svg(body, ttl);
});
