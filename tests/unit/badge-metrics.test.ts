import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import {
  loadGitHubBadgeMetric,
  loadGitHubCiMetric,
  loadGitHubCommitActivity,
} from '@/github/badge-metrics';
import { app } from '@/app';

const spies: Array<{ mockRestore(): void }> = [];
let originalToken: string | undefined;
beforeEach(() => {
  originalToken = process.env.GITHUB_TOKEN;
});
afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore();
  if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
  else process.env.GITHUB_TOKEN = originalToken;
});

const mockFetch = (body: unknown, status = 200) => {
  const fake = async () =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const spy = spyOn(globalThis, 'fetch').mockImplementation(fake as unknown as typeof fetch);
  spies.push(spy);
  return spy;
};

describe('GitHub repository badge metrics', () => {
  it('maps repository counts and license into badge values', async () => {
    mockFetch({
      private: false,
      stargazers_count: 12,
      forks_count: 3,
      license: { spdx_id: 'MIT' },
    });
    const stars = await loadGitHubBadgeMetric('octocat', 'metric-stars', 'stars');
    const forks = await loadGitHubBadgeMetric('octocat', 'metric-forks', 'forks');
    const license = await loadGitHubBadgeMetric('octocat', 'metric-license', 'license');
    expect(stars.isSuccess && stars.value.value).toBe('12');
    expect(forks.isSuccess && forks.value.value).toBe('3');
    expect(license.isSuccess && license.value.value).toBe('MIT');
  });

  it('uses the latest release tag and an issue count excluding pull requests', async () => {
    const fake = async (input: string | URL | Request) => {
      const url = String(input);
      return new Response(
        JSON.stringify(
          url.includes('/search/issues')
            ? { total_count: 5 }
            : url.endsWith('/releases/latest')
              ? { tag_name: 'v2.1.0' }
              : { private: false },
        ),
        { status: 200 },
      );
    };
    const spy = spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch);
    spies.push(spy);
    const release = await loadGitHubBadgeMetric('octocat', 'metric-release', 'release');
    const issues = await loadGitHubBadgeMetric('octocat', 'metric-issues', 'issues');
    expect(release.isSuccess && release.value.value).toBe('v2.1.0');
    expect(issues.isSuccess && issues.value.value).toBe('5');
  });

  it('maps missing repositories, missing releases, and rate limits without leaking headers', async () => {
    const fake = async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('metric-no-release') && !url.endsWith('/releases/latest'))
        return new Response(JSON.stringify({ private: false, name: 'metric-no-release' }), {
          status: 200,
        });
      if (url.includes('metric-limited')) return new Response('{}', { status: 429 });
      return new Response('{}', { status: 404 });
    };
    const spy = spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch);
    spies.push(spy);
    const missing = await loadGitHubBadgeMetric('octocat', 'metric-missing', 'stars');
    expect(missing.isFailure && missing.error.code).toBe('NOT_FOUND');
    const noRelease = await loadGitHubBadgeMetric('octocat', 'metric-no-release', 'release');
    expect(noRelease.isSuccess && noRelease.value.value).toBe('none');
    const limited = await loadGitHubBadgeMetric('octocat', 'metric-limited', 'forks');
    expect(limited.isFailure && limited.error.code).toBe('RATE_LIMITED');
  });

  it('does not disclose metrics from a private repository available to the server token', async () => {
    mockFetch({ private: true, stargazers_count: 900 });
    const result = await loadGitHubBadgeMetric('octocat', 'metric-private', 'stars');
    expect(result.isFailure && result.error.code).toBe('NOT_FOUND');
  });

  it('validates owner/repo and serves an SVG with metric-specific caching', async () => {
    mockFetch({ private: false, stargazers_count: 42 });
    const invalid = await app.request('/api/badges/github/stars?owner=%3Cbad%3E&repo=demo');
    expect(await invalid.text()).toContain('Could not render card');
    const ok = await app.request(
      '/api/badges/github/stars?owner=octocat&repo=route-stars&theme=xml-studio-light&style=editorial',
    );
    expect(ok.headers.get('Cache-Control')).toContain('max-age=600');
    expect(await ok.text()).toContain('42');
  });
});

describe('GitHub CI and commit activity', () => {
  it('shows the latest run on the default branch, including a run in progress', async () => {
    const seen: string[] = [];
    const fake = async (input: string | URL | Request) => {
      const url = String(input);
      seen.push(url);
      return new Response(
        JSON.stringify(
          url.includes('/actions/workflows/')
            ? { workflow_runs: [{ status: 'in_progress', conclusion: null }] }
            : { private: false, default_branch: 'main' },
        ),
        { status: 200 },
      );
    };
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const result = await loadGitHubCiMetric('octocat', 'ci-pending', 'ci.yml');
    expect(result.isSuccess && result.value.value).toBe('pending');
    expect(seen.some((url) => url.includes('branch=main'))).toBe(true);
  });

  it('returns unknown when a workflow has no runs', async () => {
    const fake = async (input: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(input).includes('/actions/workflows/')
            ? { workflow_runs: [] }
            : { private: false, default_branch: 'main' },
        ),
      );
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const result = await loadGitHubCiMetric('octocat', 'ci-empty', 'ci.yml');
    expect(result.isSuccess && result.value.value).toBe('unknown');
  });

  it('distinguishes a failed run from a successful one', async () => {
    const fake = async (input: string | URL | Request) => {
      const url = String(input);
      const conclusion = url.includes('ci-failed') ? 'failure' : 'success';
      return new Response(
        JSON.stringify(
          url.includes('/actions/workflows/')
            ? { workflow_runs: [{ status: 'completed', conclusion }] }
            : { private: false, default_branch: 'main' },
        ),
      );
    };
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const failed = await loadGitHubCiMetric('octocat', 'ci-failed', 'ci.yml');
    const passed = await loadGitHubCiMetric('octocat', 'ci-passed', 'ci.yml');
    expect(failed.isSuccess && failed.value.status).toBe('failure');
    expect(passed.isSuccess && passed.value.status).toBe('success');
  });

  it('aggregates commit dates in UTC and includes days with no commits', async () => {
    const clock = spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-09T12:00:00Z'));
    spies.push(clock);
    const fake = async (input: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(input).includes('/commits?')
            ? [
                { commit: { author: { date: '2026-12-07T23:50:00Z' } } },
                { commit: { author: { date: '2026-12-09T01:00:00Z' } } },
              ]
            : { private: false, default_branch: 'main' },
        ),
      );
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const result = await loadGitHubCommitActivity('octocat', 'commit-window', 3);
    expect(result.isSuccess && result.value.total).toBe(2);
    expect(result.isSuccess && result.value.days.map((day) => day.count)).toEqual([1, 0, 1]);
  });

  it('keeps the total equal to the visible daily series when author dates are outside the query window', async () => {
    const clock = spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-09T12:00:00Z'));
    spies.push(clock);
    const fake = async (input: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(input).includes('/commits?')
            ? [
                { commit: { author: { date: '2026-12-08T10:00:00Z' } } },
                { commit: { author: { date: '2026-12-01T10:00:00Z' } } },
              ]
            : { private: false, default_branch: 'main' },
        ),
      );
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const result = await loadGitHubCommitActivity('octocat', 'commit-author-outside', 3);
    expect(result.isSuccess && result.value.days.reduce((sum, day) => sum + day.count, 0)).toBe(1);
    expect(result.isSuccess && result.value.total).toBe(1);
  });

  it('reports a bounded commit total as unavailable when more than 1000 match', async () => {
    const clock = spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-09T12:00:00Z'));
    spies.push(clock);
    const commit = { commit: { author: { date: '2026-12-09T01:00:00Z' } } };
    const fake = async (input: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(input).includes('/commits?')
            ? Array.from({ length: 100 }, () => commit)
            : { private: false, default_branch: 'main' },
        ),
      );
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const result = await loadGitHubCommitActivity('octocat', 'commit-overflow', 1);
    expect(result.isSuccess && result.value.total).toBeNull();
    expect(result.isSuccess && result.value.days[0]?.count).toBe(1000);
  });

  it('serves CI and commit badges with their own refresh windows', async () => {
    const fake = async (input: string | URL | Request) => {
      const url = String(input);
      const body = url.includes('/actions/workflows/')
        ? { workflow_runs: [{ status: 'completed', conclusion: 'success' }] }
        : url.includes('/commits?')
          ? [{ commit: { author: { date: new Date().toISOString() } } }]
          : { private: false, default_branch: 'main' };
      return new Response(JSON.stringify(body));
    };
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const ci = await app.request(
      '/api/badges/github/ci?owner=octocat&repo=route-ci&workflow=ci.yml',
    );
    expect(ci.headers.get('Cache-Control')).toContain('max-age=120');
    expect(await ci.text()).toContain('passing');
    const commits = await app.request(
      '/api/badges/github/commits?owner=octocat&repo=route-commits&days=7',
    );
    expect(commits.headers.get('Cache-Control')).toContain('max-age=900');
    expect(await commits.text()).toContain('>1</text>');
  });

  it('shares the upstream budget across routes and serves cache hits when it runs out', async () => {
    process.env.GITHUB_TOKEN = 'fixture-token';
    const fake = async (input: string | URL | Request) =>
      Response.json(
        new URL(String(input)).pathname.endsWith('/commits')
          ? []
          : { private: false, default_branch: 'main' },
      );
    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch);
    spies.push(fetchSpy);
    const clock = spyOn(performance, 'now').mockReturnValue(performance.now() + 3_600_000);
    spies.push(clock);
    const badge = '/api/badges/github/commits?owner=octocat&repo=budget-fixture';
    const microcard = '/api/microcards/github/commits?owner=octocat&repo=budget-fixture';
    for (let days = 1; days <= 32; days++) {
      const route = days % 2 === 0 ? microcard : badge;
      const response = await app.request(`${route}&days=${days}`);
      expect(response.headers.get('Cache-Control')).toContain('max-age=900');
    }
    expect(fetchSpy).toHaveBeenCalledTimes(64);

    const rejected = await app.request(`${microcard}&days=33`);
    expect(await rejected.text()).toContain('GitHub commit activity is busy');
    const cached = await app.request(`${microcard}&days=1`);
    expect(await cached.text()).toContain('no data');
    expect(fetchSpy).toHaveBeenCalledTimes(64);

    clock.mockReturnValue(performance.now() + 3_600_000);
    const retried = await app.request(`${microcard}&days=33`);
    expect(retried.headers.get('Cache-Control')).toContain('max-age=900');
    expect(fetchSpy).toHaveBeenCalledTimes(66);
  });

  it('preserves remaining GitHub quota for other cards until the upstream reset', async () => {
    process.env.GITHUB_TOKEN = 'fixture-token';
    const now = Date.now() - 120_000;
    const clock = spyOn(Date, 'now').mockReturnValue(now);
    spies.push(clock);
    const reset = Math.ceil((now + 60_000) / 1000);
    const fake = async (input: string | URL | Request) => {
      if (new URL(String(input)).pathname.endsWith('/commits')) return Response.json([]);
      return Response.json(
        { private: false, default_branch: 'main', stargazers_count: 7 },
        { headers: { 'x-ratelimit-remaining': '12', 'x-ratelimit-reset': String(reset) } },
      );
    };
    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch);
    spies.push(fetchSpy);
    const activity = await loadGitHubCommitActivity('octocat', 'quota-floor-first', 7);
    expect(activity.isFailure && activity.error.code).toBe('RATE_LIMITED');
    const blocked = await loadGitHubCommitActivity('octocat', 'quota-floor-second', 7);
    expect(blocked.isFailure && blocked.error.code).toBe('RATE_LIMITED');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const stars = await loadGitHubBadgeMetric('octocat', 'quota-floor-stars', 'stars');
    expect(stars.isSuccess && stars.value.value).toBe('7');
    clock.mockReturnValue(reset * 1000);
    const retried = await loadGitHubCommitActivity('octocat', 'quota-floor-second', 7);
    expect(retried.isSuccess).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });
});
