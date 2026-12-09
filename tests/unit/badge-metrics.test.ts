import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { loadGitHubBadgeMetric } from '@/github/badge-metrics';
import { app } from '@/app';

const spies: Array<{ mockRestore(): void }> = [];
afterEach(() => { for (const spy of spies.splice(0)) spy.mockRestore(); });

const mockFetch = (body: unknown, status = 200) => {
  const fake = async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const spy = spyOn(globalThis, 'fetch').mockImplementation(fake as unknown as typeof fetch);
  spies.push(spy);
  return spy;
};

describe('GitHub repository badge metrics', () => {
  it('maps repository counts and license into badge values', async () => {
    mockFetch({ private: false, stargazers_count: 12, forks_count: 3, license: { spdx_id: 'MIT' } });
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
      return new Response(JSON.stringify(url.includes('/search/issues') ? { total_count: 5 } : url.endsWith('/releases/latest') ? { tag_name: 'v2.1.0' } : { private: false }), { status: 200 });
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
        return new Response(JSON.stringify({ private: false, name: 'metric-no-release' }), { status: 200 });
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
    const ok = await app.request('/api/badges/github/stars?owner=octocat&repo=route-stars&theme=xml-studio-light&style=editorial');
    expect(ok.headers.get('Cache-Control')).toContain('max-age=600');
    expect(await ok.text()).toContain('42');
  });
});
