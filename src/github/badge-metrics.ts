import { AppError } from '@/domain/AppError';
import type { BadgeMetric, GitHubBadgeKind } from '@/domain/BadgeMetric';
import { failure, success, type Result } from '@/domain/Result';
import { TtlCache, cached } from '@/lib/cache';

const API = 'https://api.github.com';
const counts = new TtlCache<BadgeMetric>(10 * 60_000);
const details = new TtlCache<BadgeMetric>(60 * 60_000);
const ciCache = new TtlCache<BadgeMetric>(2 * 60_000);

export interface DailyCommitActivity {
  total: number | null;
  days: Array<{ date: string; count: number }>;
}
const commitCache = new TtlCache<DailyCommitActivity>(15 * 60_000);
const HOUR_MS = 60 * 60_000;
const MAX_CONCURRENT_COMMIT_REQUESTS = 4;
const MIN_REMAINING_GITHUB_QUOTA = 12;
const commitBudgets = {
  authenticated: {
    burst: 64,
    perHour: 240,
    available: 64,
    updatedAt: performance.now(),
    blockedUntil: 0,
  },
  anonymous: {
    burst: 36,
    perHour: 18,
    available: 36,
    updatedAt: performance.now(),
    blockedUntil: 0,
  },
};
let activeCommitRequests = 0;

async function commitGitHubGet(path: string, emptyOnConflict = false) {
  const budget = process.env.GITHUB_TOKEN ? commitBudgets.authenticated : commitBudgets.anonymous;
  const now = performance.now();
  budget.available = Math.min(
    budget.burst,
    budget.available + (Math.max(0, now - budget.updatedAt) * budget.perHour) / HOUR_MS,
  );
  budget.updatedAt = now;
  if (budget.blockedUntil <= Date.now()) budget.blockedUntil = 0;
  if (
    activeCommitRequests >= MAX_CONCURRENT_COMMIT_REQUESTS ||
    budget.available < 1 ||
    budget.blockedUntil > 0
  ) {
    return failure(AppError.rateLimited('GitHub commit activity is busy, try again later'));
  }

  // Charge each upstream call, including failed lookups, across both public routes.
  budget.available--;
  activeCommitRequests++;
  try {
    return await githubGet(path, emptyOnConflict, (headers) => {
      const remaining = Number(headers.get('x-ratelimit-remaining') ?? Infinity);
      const reset = Number(headers.get('x-ratelimit-reset')) * 1000;
      if (remaining <= MIN_REMAINING_GITHUB_QUOTA && Number.isFinite(reset) && reset > Date.now()) {
        budget.blockedUntil = Math.max(budget.blockedUntil, reset);
      }
    });
  } finally {
    activeCommitRequests--;
  }
}

async function githubGet(
  path: string,
  emptyOnConflict = false,
  observeHeaders?: (headers: Headers) => void,
): Promise<Result<unknown, AppError>> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'FluxStats',
        ...(process.env.GITHUB_TOKEN
          ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
          : {}),
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return failure(AppError.external('Could not reach GitHub'));
  }
  observeHeaders?.(response.headers);
  if (response.status === 404)
    return failure(AppError.notFound('Repository or resource not found'));
  if (response.status === 409 && emptyOnConflict) return success([]);
  if (response.status === 403 || response.status === 429)
    return failure(AppError.rateLimited('GitHub rate limit reached, try again later'));
  if (!response.ok) return failure(AppError.external(`GitHub responded ${response.status}`));
  try {
    return success(await response.json());
  } catch {
    return failure(AppError.external('Unexpected GitHub response'));
  }
}

function count(value: unknown): string | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? String(value)
    : undefined;
}

function invalid(): Result<BadgeMetric, AppError> {
  return failure(AppError.external('Unexpected GitHub response'));
}

async function load(
  owner: string,
  repo: string,
  kind: GitHubBadgeKind,
): Promise<Result<BadgeMetric, AppError>> {
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repository = await githubGet(base);
  if (repository.isFailure) return failure(repository.error);
  const data = repository.value as Record<string, unknown>;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return invalid();
  if (data.private !== false) return failure(AppError.notFound('Public repository not found'));

  if (kind === 'stars' || kind === 'forks') {
    const value = count(data[kind === 'stars' ? 'stargazers_count' : 'forks_count']);
    return value === undefined
      ? invalid()
      : success({ label: kind, value, icon: kind === 'stars' ? 'star' : 'fork' });
  }
  if (kind === 'license') {
    const license = data.license as Record<string, unknown> | null | undefined;
    const value =
      typeof license?.spdx_id === 'string' && license.spdx_id !== 'NOASSERTION'
        ? license.spdx_id
        : 'none';
    return success({
      label: 'license',
      value: value.slice(0, 40),
      status: value === 'none' ? 'unknown' : undefined,
    });
  }
  if (kind === 'release') {
    const release = await githubGet(`${base}/releases/latest`);
    if (release.isFailure && release.error.code === 'NOT_FOUND')
      return success({ label: 'release', value: 'none', status: 'unknown' });
    if (release.isFailure) return failure(release.error);
    const tag = (release.value as Record<string, unknown>)?.tag_name;
    return typeof tag === 'string' && tag.length > 0
      ? success({ label: 'release', value: tag.slice(0, 40) })
      : invalid();
  }
  const query = new URLSearchParams({ q: `repo:${owner}/${repo} is:issue is:open`, per_page: '1' });
  const issues = await githubGet(`/search/issues?${query}`);
  if (issues.isFailure) return failure(issues.error);
  const value = count((issues.value as Record<string, unknown>)?.total_count);
  return value === undefined ? invalid() : success({ label: 'issues', value, icon: 'issue' });
}

export async function loadGitHubBadgeMetric(
  owner: string,
  repo: string,
  kind: GitHubBadgeKind,
): Promise<Result<BadgeMetric, AppError>> {
  const key = `${kind}:${owner.toLowerCase()}/${repo.toLowerCase()}`;
  const cache = kind === 'release' || kind === 'license' ? details : counts;
  if (kind === 'release') {
    const hit = cache.get(key);
    if (hit) return success(hit);
    const result = await load(owner, repo, kind);
    if (result.isSuccess && result.value.value !== 'none') cache.set(key, result.value);
    return result;
  }
  return cached(cache, key, () => load(owner, repo, kind));
}

export async function loadGitHubCiMetric(
  owner: string,
  repo: string,
  workflow: string,
): Promise<Result<BadgeMetric, AppError>> {
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(workflow) || workflow === '.' || workflow === '..')
    return failure(AppError.badRequest('Invalid workflow'));
  const key = `ci:${owner.toLowerCase()}/${repo.toLowerCase()}/${workflow}`;
  const hit = ciCache.get(key);
  if (hit) return success(hit);
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repository = await githubGet(base);
  if (repository.isFailure) return failure(repository.error);
  const data = repository.value as Record<string, unknown>;
  if (data?.private !== false) return failure(AppError.notFound('Public repository not found'));
  if (typeof data.default_branch !== 'string')
    return failure(AppError.external('Unexpected GitHub response'));
  const query = new URLSearchParams({ branch: data.default_branch, per_page: '1' });
  const runs = await githubGet(
    `${base}/actions/workflows/${encodeURIComponent(workflow)}/runs?${query}`,
  );
  if (runs.isFailure && runs.error.code === 'NOT_FOUND')
    return success({ label: 'ci', value: 'unknown', status: 'unknown' });
  if (runs.isFailure) return failure(runs.error);
  const list = (runs.value as Record<string, unknown>)?.workflow_runs;
  if (!Array.isArray(list)) return failure(AppError.external('Unexpected GitHub response'));
  const run = list[0] as Record<string, unknown> | undefined;
  let status: NonNullable<BadgeMetric['status']> = 'unknown';
  let value = 'unknown';
  if (run) {
    if (run.status !== 'completed') {
      status = 'pending';
      value = 'pending';
    } else if (run.conclusion === 'success') {
      status = 'success';
      value = 'passing';
    } else if (run.conclusion === 'failure' || run.conclusion === 'timed_out') {
      status = 'failure';
      value = 'failing';
    }
  }
  const metric: BadgeMetric = { label: 'ci', value, icon: 'check', status };
  if (status !== 'unknown') ciCache.set(key, metric);
  return success(metric);
}

export async function loadGitHubCommitActivity(
  owner: string,
  repo: string,
  days: number,
): Promise<Result<DailyCommitActivity, AppError>> {
  if (!Number.isInteger(days) || days < 1 || days > 90)
    return failure(AppError.badRequest('Days must be between 1 and 90'));
  const key = `commits:${owner.toLowerCase()}/${repo.toLowerCase()}/${days}`;
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  return cached(commitCache, key, async () => {
    const repository = await commitGitHubGet(base);
    if (repository.isFailure) return failure(repository.error);
    const data = repository.value as Record<string, unknown>;
    if (data?.private !== false) return failure(AppError.notFound('Public repository not found'));
    if (typeof data.default_branch !== 'string')
      return failure(AppError.external('Unexpected GitHub response'));

    const now = new Date(Date.now());
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const start = today - (days - 1) * 86_400_000;
    const series: DailyCommitActivity['days'] = Array.from({ length: days }, (_, i) => ({
      date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
      count: 0,
    }));
    let total = 0;
    let overflow = false;
    for (let page = 1; page <= 11; page++) {
      const query = new URLSearchParams({
        sha: data.default_branch,
        since: new Date(start).toISOString(),
        until: now.toISOString(),
        per_page: '100',
        page: String(page),
      });
      const result = await commitGitHubGet(`${base}/commits?${query}`, true);
      if (result.isFailure) return failure(result.error);
      if (!Array.isArray(result.value))
        return failure(AppError.external('Unexpected GitHub response'));
      const commits = result.value as Array<{ commit?: { author?: { date?: string } } }>;
      if (page === 11) {
        overflow = commits.length > 0;
        break;
      }
      for (const commit of commits) {
        const date = commit.commit?.author?.date;
        if (typeof date !== 'string' || Number.isNaN(Date.parse(date)))
          return failure(AppError.external('Unexpected GitHub response'));
        const index = Math.floor((Date.parse(date) - start) / 86_400_000);
        if (index >= 0 && index < days) {
          series[index]!.count++;
          total++;
        }
      }
      if (commits.length < 100) break;
    }
    return success({ total: overflow ? null : total, days: series });
  });
}
