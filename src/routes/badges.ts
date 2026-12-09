import { Hono } from 'hono';
import { serveBadge } from '@/routes/decor';
import { BadgeQuerySchema } from '@/domain/StatsSchema';
import { renderBadge } from '@/cards/badge';
import { renderErrorCard } from '@/cards/error';
import { loadGitHubBadgeMetric, loadGitHubCiMetric, loadGitHubCommitActivity } from '@/github/badge-metrics';
import type { BadgeMetric, GitHubBadgeKind } from '@/domain/BadgeMetric';
import { failure, success, type Result } from '@/domain/Result';
import type { AppError } from '@/domain/AppError';
import { DEFAULT_THEME, resolveTheme, themes, type ThemeName } from '@/themes';

export const badges = new Hono();
badges.get('/static', (c) => serveBadge(c, true));

type DynamicKind = GitHubBadgeKind | 'ci' | 'commits';
const kinds = new Set<DynamicKind>(['stars', 'forks', 'release', 'license', 'issues', 'ci', 'commits']);
const ownerPattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const repoPattern = /^[a-zA-Z0-9._-]{1,100}$/;

const svg = (body: string, maxAge: number) => new Response(body, {
  headers: {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': `public, max-age=${maxAge}, s-maxage=${maxAge}`,
  },
});

badges.get('/github/:kind', async (c) => {
  const kind = c.req.param('kind') as DynamicKind;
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

  let result: Result<BadgeMetric, AppError>;
  if (kind === 'ci') {
    result = await loadGitHubCiMetric(owner, repo, input.workflow ?? '');
  } else if (kind === 'commits') {
    const days = input.days === undefined ? 30 : Number(input.days);
    const activity = await loadGitHubCommitActivity(owner, repo, days);
    result = activity.isSuccess
      ? success({
        label: 'commits', value: activity.value.total === null ? '1000+' : String(activity.value.total), icon: 'commit',
      } satisfies BadgeMetric)
      : failure(activity.error);
  } else {
    result = await loadGitHubBadgeMetric(owner, repo, kind);
  }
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
  const ttl = metric.status === 'unknown' ? 60
    : kind === 'ci' ? 120 : kind === 'commits' ? 900
      : kind === 'release' || kind === 'license' ? 3600 : 600;
  return svg(body, ttl);
});
