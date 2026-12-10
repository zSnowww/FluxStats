import { describe, expect, it } from 'bun:test';
import { app } from '@/app';
import { THEME_NAMES } from '@/themes';

describe('generator page', () => {
  it('provides a badge mode with its own fields and static endpoint config', async () => {
    const html = await (await app.request('/')).text();
    expect(html).toContain('value="badges"');
    for (const name of ['label', 'value', 'style', 'icon', 'radius', 'height']) {
      expect(html).toContain(`name="${name}"`);
    }
    const json = html.match(/<script type="application\/json" id="config">(.*?)<\/script>/s)?.[1];
    const config = JSON.parse(json ?? 'null');
    expect(config.badge.path).toBe('/api/badges/static');
    expect(config.badge.params).not.toContain('username');
  });

  it('offers repository badges with the existing GitHub metric routes', async () => {
    const html = await (await app.request('/')).text();
    for (const name of ['source', 'preset', 'metric', 'owner', 'repo', 'workflow', 'days']) {
      expect(html).toContain(`name="${name}"`);
    }
    for (const metric of ['stars', 'forks', 'release', 'license', 'issues', 'ci', 'commits']) {
      expect(html).toContain(`<option value="${metric}"`);
    }
    const json = html.match(/<script type="application\/json" id="config">(.*?)<\/script>/s)?.[1];
    const config = JSON.parse(json ?? 'null');
    expect(config.badge.github.path).toBe('/api/badges/github');
    expect(config.badge.github.metrics).toEqual(['stars', 'forks', 'release', 'license', 'issues', 'ci', 'commits']);
    expect(config.badge.presets.names).toEqual(['social', 'stack', 'project', 'status']);
  });

  it('renders six selectable badge style previews and an allowlisted icon catalogue', async () => {
    const html = await (await app.request('/')).text();
    for (const style of ['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial']) {
      expect(html).toContain(`data-badge-style="${style}"`);
    }
    expect(html).toContain('id="badge-style-gallery"');
    expect(html).toContain('<option value="link"');
    expect(html).not.toContain('<option value="custom-svg"');
  });

  it('marks the icon selector as unavailable for typographic editorial badges', async () => {
    const html = await (await app.request('/')).text();
    expect(html).toContain('data-badge-icon-control');
  });

  it('renders the form, every theme tile and the client config', async () => {
    const res = await app.request('/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('id="controls"');
    for (const name of THEME_NAMES) expect(html).toContain(`data-theme="${name}"`);

    const json = html.match(/<script type="application\/json" id="config">(.*?)<\/script>/s)?.[1];
    const config = JSON.parse(json ?? 'null');
    expect(config.cards.map((c: { id: string }) => c.id)).toEqual([
      'stats',
      'languages',
      'calendar',
      'activity',
      'streak',
      'repos',
      'building',
      'profile',
    ]);
    expect(config.themes).toHaveLength(THEME_NAMES.length);
  });

  it('serves its static assets from the local Bun server', async () => {
    const server = (await import('@/bun')).default;
    for (const path of ['/assets/generator.js', '/assets/generator.css', '/api/badges/static?label=Build']) {
      const res = await server.fetch(new Request(`http://localhost${path}`));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
  });
});
