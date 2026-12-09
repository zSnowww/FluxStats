import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { app } from '@/app';
import { fetchGitHubStats } from '@/github/stats';

/** Respuesta GraphQL falsa: lo que devuelve GitHub con un token de solo lectura. */
function mockGraphQL(user: unknown) {
  const fake = async () => Response.json({ data: { user } });
  return spyOn(globalThis, 'fetch').mockImplementation(fake as unknown as typeof fetch);
}

const statsUser = {
  login: 'octocat',
  name: null,
  followers: { totalCount: 3 },
  contributionsCollection: { totalCommitContributions: 10, restrictedContributionsCount: 0 },
  pullRequests: { totalCount: 1 },
  issues: { totalCount: 2 },
  repositoriesContributedTo: { totalCount: 0 },
  // Repos que el token no puede ver llegan como null.
  repositories: { nodes: [null, { stargazers: { totalCount: 5 } }, null] },
};

describe('GitHub responses with inaccessible repos', () => {
  const token = process.env.GITHUB_TOKEN;
  beforeEach(() => {
    process.env.GITHUB_TOKEN = 'test-token';
  });
  afterEach(() => {
    process.env.GITHUB_TOKEN = token;
  });

  it('stars are unknown, not zero, when GitHub hides repositories', async () => {
    const spy = mockGraphQL(statsUser);
    const result = await fetchGitHubStats(`null-nodes-${Date.now()}`);
    spy.mockRestore();
    expect(result.isSuccess).toBe(true);
    if (result.isSuccess) {
      expect(result.value.totalStars).toBeNull();
      expect(result.value.name).toBe('octocat');
      expect(result.value.totalPRs).toBe(1);
    }
  });

  it('stars are summed when every repository is visible', async () => {
    const spy = mockGraphQL({
      ...statsUser,
      repositories: {
        nodes: [{ stargazers: { totalCount: 5 } }, { stargazers: { totalCount: 7 } }],
      },
    });
    const result = await fetchGitHubStats(`all-visible-${Date.now()}`);
    spy.mockRestore();
    expect(result.isSuccess && result.value.totalStars).toBe(12);
  });

  it('the card shows a dash for unknown stars', async () => {
    const spy = mockGraphQL(statsUser);
    const res = await app.request(`/api/github/stats?username=dash-${Date.now()}`);
    spy.mockRestore();
    const svg = await res.text();
    expect(svg).toMatch(/Stars earned<\/text>\s*<text class="value"[^>]*>–<\/text>/);
    expect(svg).toContain('Contributions (past year)');
  });

  it('an unexpected error becomes an SVG error card, not a 500', async () => {
    const spy = mockGraphQL({ login: 'octocat' }); // forma inesperada: faltan campos
    const res = await app.request(`/api/github/stats?username=broken-${Date.now()}`);
    spy.mockRestore();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/svg+xml');
    expect(await res.text()).toContain('Something went wrong');
  });
});
