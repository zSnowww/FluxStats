import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { loadNpmDownloads } from '@/npm/downloads';
import { app } from '@/app';

const spies: Array<{ mockRestore(): void }> = [];
afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore();
});

describe('npm download badge', () => {
  it('loads a scoped package with a bounded period and renders a badge', async () => {
    let requested = '';
    const fake = async (input: string | URL | Request) => {
      requested = String(input);
      return new Response(JSON.stringify({ downloads: 1234, package: '@scope/pkg' }));
    };
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const metric = await loadNpmDownloads('@scope/pkg', 'last-week');
    expect(metric.isSuccess && metric.value.value).toBe('1,234');
    expect(requested).toContain('last-week/%40scope%2Fpkg');
    const response = await app.request(
      '/api/badges/npm/downloads?package=%40scope%2Fpkg&period=last-week&style=editorial',
    );
    expect(response.headers.get('Cache-Control')).toContain('max-age=3600');
    expect(await response.text()).toContain('1,234');
  });

  it('returns a short-lived error image for missing or invalid packages', async () => {
    const fake = async () => new Response('{}', { status: 404 });
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as unknown as typeof fetch));
    const missing = await app.request('/api/badges/npm/downloads?package=missing-package');
    expect(missing.headers.get('Cache-Control')).toContain('max-age=60');
    expect(await missing.text()).toContain('Could not render card');
    const invalid = await app.request('/api/badges/npm/downloads?package=..%2Fsecret');
    expect(await invalid.text()).toContain('Invalid npm package');
  });

  it('handles network failures and malformed npm responses', async () => {
    const failed = async () => {
      throw new Error('timeout');
    };
    const failedSpy = spyOn(globalThis, 'fetch').mockImplementation(
      failed as unknown as typeof fetch,
    );
    const timeout = await loadNpmDownloads('timeout-example', 'last-month');
    expect(timeout.isFailure && timeout.error.code).toBe('EXTERNAL_SERVICE_ERROR');
    failedSpy.mockRestore();
    const malformed = async () => new Response(JSON.stringify({ downloads: 'many' }));
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(malformed as unknown as typeof fetch));
    const invalid = await loadNpmDownloads('malformed-example', 'last-week');
    expect(invalid.isFailure && invalid.error.code).toBe('EXTERNAL_SERVICE_ERROR');
  });
});
