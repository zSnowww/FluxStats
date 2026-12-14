import { AppError } from '@/domain/AppError';
import type { BadgeMetric } from '@/domain/BadgeMetric';
import { failure, success, type Result } from '@/domain/Result';
import { TtlCache, cached } from '@/lib/cache';

export type NpmPeriod = 'last-week' | 'last-month';
const cache = new TtlCache<BadgeMetric>(60 * 60_000);
const packagePattern = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

export function validNpmPackage(name: string): boolean {
  return (
    name.length <= 214 &&
    packagePattern.test(name) &&
    !name.split('/').some((segment) => segment === '.' || segment === '..')
  );
}

export async function loadNpmDownloads(
  packageName: string,
  period: NpmPeriod,
): Promise<Result<BadgeMetric, AppError>> {
  if (!validNpmPackage(packageName)) return failure(AppError.badRequest('Invalid npm package'));
  if (period !== 'last-week' && period !== 'last-month')
    return failure(AppError.badRequest('Invalid download period'));
  return cached(cache, `${period}:${packageName}`, async () => {
    let response: Response;
    try {
      response = await fetch(
        `https://api.npmjs.org/downloads/point/${period}/${encodeURIComponent(packageName)}`,
        {
          headers: { Accept: 'application/json', 'User-Agent': 'FluxStats' },
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch {
      return failure(AppError.external('Could not reach npm'));
    }
    if (response.status === 404) return failure(AppError.notFound('Package not found'));
    if (response.status === 429)
      return failure(AppError.rateLimited('npm download API rate limited'));
    if (!response.ok) return failure(AppError.external(`npm responded ${response.status}`));
    try {
      const body = (await response.json()) as { downloads?: unknown };
      if (
        typeof body.downloads !== 'number' ||
        !Number.isSafeInteger(body.downloads) ||
        body.downloads < 0
      )
        return failure(AppError.external('Unexpected npm response'));
      return success({
        label: period === 'last-week' ? 'downloads/week' : 'downloads/month',
        value: body.downloads.toLocaleString('en-US'),
      });
    } catch {
      return failure(AppError.external('Unexpected npm response'));
    }
  });
}
