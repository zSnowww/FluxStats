import { describe, expect, it } from 'bun:test';
import { app } from '@/app';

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
      const response = await app.request(`/api/microcards/static?label=x&kind=bar&points=${encodeURIComponent(points)}`);
      expect(await response.text()).toContain('Could not render card');
    }
    const valid = await app.request('/api/microcards/static?label=%3C%26&value=%22%3E&kind=progress&percent=50');
    expect(await valid.text()).toContain('&lt;&amp;');
    expect(valid.headers.get('Cache-Control')).toContain('max-age=86400');
  });
});
