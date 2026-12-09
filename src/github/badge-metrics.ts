import { AppError } from '@/domain/AppError';
import type { BadgeMetric, GitHubBadgeKind } from '@/domain/BadgeMetric';
import { failure, success, type Result } from '@/domain/Result';
import { TtlCache, cached } from '@/lib/cache';

const API = 'https://api.github.com';
const counts = new TtlCache<BadgeMetric>(10 * 60_000);
const details = new TtlCache<BadgeMetric>(60 * 60_000);

async function githubGet(path: string): Promise<Result<unknown, AppError>> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'FluxStats',
        ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return failure(AppError.external('Could not reach GitHub'));
  }
  if (response.status === 404) return failure(AppError.notFound('Repository or resource not found'));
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
    ? String(value) : undefined;
}

function invalid(): Result<BadgeMetric, AppError> {
  return failure(AppError.external('Unexpected GitHub response'));
}

async function load(owner: string, repo: string, kind: GitHubBadgeKind): Promise<Result<BadgeMetric, AppError>> {
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repository = await githubGet(base);
  if (repository.isFailure) return failure(repository.error);
  const data = repository.value as Record<string, unknown>;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return invalid();
  if (data.private !== false) return failure(AppError.notFound('Public repository not found'));

  if (kind === 'stars' || kind === 'forks') {
    const value = count(data[kind === 'stars' ? 'stargazers_count' : 'forks_count']);
    return value === undefined ? invalid() : success({ label: kind, value, icon: kind === 'stars' ? 'star' : 'fork' });
  }
  if (kind === 'license') {
    const license = data.license as Record<string, unknown> | null | undefined;
    const value = typeof license?.spdx_id === 'string' && license.spdx_id !== 'NOASSERTION'
      ? license.spdx_id : 'none';
    return success({ label: 'license', value: value.slice(0, 40), status: value === 'none' ? 'unknown' : undefined });
  }
  if (kind === 'release') {
    const release = await githubGet(`${base}/releases/latest`);
    if (release.isFailure && release.error.code === 'NOT_FOUND')
      return success({ label: 'release', value: 'none', status: 'unknown' });
    if (release.isFailure) return failure(release.error);
    const tag = (release.value as Record<string, unknown>)?.tag_name;
    return typeof tag === 'string' && tag.length > 0
      ? success({ label: 'release', value: tag.slice(0, 40) }) : invalid();
  }
  const query = new URLSearchParams({ q: `repo:${owner}/${repo} is:issue is:open`, per_page: '1' });
  const issues = await githubGet(`/search/issues?${query}`);
  if (issues.isFailure) return failure(issues.error);
  const value = count((issues.value as Record<string, unknown>)?.total_count);
  return value === undefined ? invalid() : success({ label: 'issues', value, icon: 'issue' });
}

export async function loadGitHubBadgeMetric(
  owner: string, repo: string, kind: GitHubBadgeKind,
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
