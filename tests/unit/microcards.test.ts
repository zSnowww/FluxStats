import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { app } from '@/app';

const spies: Array<{ mockRestore(): void }> = [];
afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore();
});

describe('Flux Microcards', () => {
  it('renders bars, a sparkline, and a progress track as distinct SVG shapes', async () => {
    const urls = [
      '/api/microcards/static?label=ACTIVITY&value=%2B24&kind=bar&points=10,40,0,80',
      '/api/microcards/static?label=LATENCY&value=42ms&kind=sparkline&points=10,40,0,80',
      '/api/microcards/static?label=COVERAGE&value=87.5%25&kind=progress&percent=87.5',
    ];
    const outputs = await Promise.all(urls.map(async (url) => (await app.request(url)).text()));
    expect(outputs[0]).toContain('data-kind="bar"');
    expect(outputs[1]).toContain('data-kind="sparkline"');
    expect(outputs[2]).toContain('data-kind="progress"');
    expect(outputs[2]).toContain('data-percent="87.5"');
    expect(new Set(outputs).size).toBe(3);
  });

  it('rejects invalid series and escapes user text', async () => {
    for (const points of ['', '1', '1,,2', '0,NaN', '0,101', Array(31).fill('1').join(',')]) {
      const response = await app.request(
        `/api/microcards/static?label=x&kind=bar&points=${encodeURIComponent(points)}`,
      );
      expect(await response.text()).toContain('Could not render card');
    }
    const valid = await app.request(
      '/api/microcards/static?label=%3C%26&value=%22%3E&kind=progress&percent=50',
    );
    expect(await valid.text()).toContain('&lt;&amp;');
    expect(valid.headers.get('Cache-Control')).toContain('max-age=86400');
  });

  it('renders a GitHub commit activity series from the shared adapter with a 15-minute TTL', async () => {
    const clock = spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-09T12:00:00Z'));
    spies.push(clock);
    const fake = async (input: string | URL | Request) =>
      new Response(
        JSON.stringify(
          String(input).includes('/commits?')
            ? [
                { commit: { author: { date: '2026-12-07T10:00:00Z' } } },
                { commit: { author: { date: '2026-12-09T10:00:00Z' } } },
              ]
            : { private: false, default_branch: 'main' },
        ),
      );
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const response = await app.request(
      '/api/microcards/github/commits?owner=octocat&repo=micro-activity&days=3&theme=xml-studio-light',
    );
    const svg = await response.text();
    expect(response.headers.get('Cache-Control')).toContain('max-age=900');
    expect(svg).toContain('data-kind="bar"');
    expect(svg).toContain('>2</text>');
  });

  it('shows no data for an empty GitHub repository', async () => {
    const fake = async (input: string | URL | Request) =>
      String(input).includes('/commits?')
        ? new Response('{}', { status: 409 })
        : new Response(JSON.stringify({ private: false, default_branch: 'main' }));
    spies.push(spyOn(globalThis, 'fetch').mockImplementation(fake as typeof fetch));
    const response = await app.request(
      '/api/microcards/github/commits?owner=octocat&repo=micro-empty&days=7',
    );
    expect(await response.text()).toContain('no data');
  });

  it('keeps the activity chart visible when the count exceeds 1000', async () => {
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
    const response = await app.request(
      '/api/microcards/github/commits?owner=octocat&repo=micro-overflow&days=1',
    );
    const output = await response.text();
    expect(output).toContain('data-kind="bar"');
    expect(output).toContain('1000+');
    expect(output).not.toContain('no data');
  });
});
