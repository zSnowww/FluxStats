import { describe, expect, it } from 'bun:test';
import { app } from '@/app';
import { BADGE_PRESET_CATEGORIES } from '@/domain/BadgePresetCatalog';
import { THEME_GROUPS, THEME_NAMES, themes } from '@/themes';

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
    expect(config.badge.github.metrics).toEqual([
      'stars',
      'forks',
      'release',
      'license',
      'issues',
      'ci',
      'commits',
    ]);
    expect(config.badge.presets.names).toEqual([
      'social',
      'languages',
      'stack',
      'backend',
      'cloud',
      'project',
      'status',
      'ai',
    ]);
    expect(config.badge.presets.items).toHaveLength(89);
    expect(config.badge.presets.items[0]).toEqual({
      id: 'telegram',
      label: 'Telegram',
      value: '@zSnow_7',
      category: 'social',
    });
    for (const item of config.badge.presets.items) {
      expect(typeof item.value).toBe('string');
    }
    expect(config.badge.presets.links.discord).toBe('https://discord.gg/invite');
    for (const id of ['typescript', 'nextjs', 'docker', 'postgresql', 'mcp', 'discord']) {
      expect(html).toContain(`value="${id}"`);
    }
    for (const category of ['languages', 'backend', 'cloud', 'ai']) {
      expect(html).toContain(`value="${category}"`);
    }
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
    expect(Object.keys(config.themeSwatches)).toEqual(THEME_NAMES);
    for (const name of THEME_NAMES) {
      expect(config.themeSwatches[name]).toEqual([
        themes[name].background,
        themes[name].accent,
        themes[name].text,
      ]);
    }
  });

  it('renders the flat XML-Studio shell, stage hooks, and filterable Theme Library', async () => {
    const html = await (await app.request('/')).text();

    // Fonts, favicon, brand logo, skip link, and topbar
    expect(html).toContain('rel="icon"');
    expect(html).toContain('href="/assets/logo.svg"');
    expect(html).toContain('class="brand-wrap"');
    expect(html).toContain('class="brand-logo" src="/assets/logo.svg"');
    expect(html).toContain('Plus+Jakarta+Sans');
    expect(html).toContain('JetBrains+Mono');
    expect(html).toContain('class="skip-link" href="#main-stage"');
    expect(html).toContain('class="topbar"');
    expect(html).toContain('class="topbar-actions"');
    expect(html).toContain('id="active-summary"');
    expect(html).toContain('id="theme-drawer-open"');
    expect(html).toContain('aria-controls="theme-drawer"');
    expect(html).toContain('id="theme-trigger-swatch"');
    expect(html).toContain('id="theme-trigger-name"');
    expect(html).toContain('data-open-theme-drawer');

    // Flat hairline shell without nested .panel card boxes, with divider spacing on .badge-repository
    expect(html).toContain('class="app-shell"');
    expect(html).toContain('<aside class="rail"');
    expect(html).toContain('<main id="main-stage" class="workspace"');
    expect(html).not.toContain('class="panel"');
    expect(html).toContain('class="options-grid badge-repository"');

    // Stage and embed snippets
    expect(html).toContain('class="stage-bar"');
    expect(html).toContain('id="stage-endpoint"');
    expect(html).toContain('fetchpriority="high"');
    expect(html).toContain('class="embed-grid"');
    expect(html).toContain('id="markdown"');
    expect(html).toContain('id="html"');

    // Workspace Card templates gallery
    expect(html).toContain('id="card-gallery"');
    expect(html).toContain('id="card-grid"');
    expect(html).toContain('8 cards');
    for (const cardId of [
      'stats',
      'languages',
      'calendar',
      'activity',
      'streak',
      'repos',
      'building',
      'profile',
    ]) {
      expect(html).toContain(`data-card-pick="${cardId}"`);
    }

    // Workspace Badges & Presets gallery (89 presets)
    expect(html).toContain('id="preset-gallery"');
    expect(html).toContain('id="preset-count" role="status"');
    expect(html).toContain('89 presets');
    expect(html).toContain('id="copy-preset-strip"');
    expect(html).toContain('data-preset-filter="all"');
    for (const cat of BADGE_PRESET_CATEGORIES) {
      expect(html).toContain(`data-preset-filter="${cat.id}"`);
    }
    expect(html).toContain('id="preset-search"');
    expect(html).toContain('id="preset-grid"');
    expect(html.match(/class="preset-card"/g) ?? []).toHaveLength(89);
    expect(html.match(/class="preset-select"/g) ?? []).toHaveLength(89);
    expect(html.match(/class="preset-copy"/g) ?? []).toHaveLength(89);
    expect(html).toContain('id="preset-search-empty"');
    expect(html).toContain('id="preset-reset-filter"');

    // Slide-over Theme Library drawer
    expect(html).toContain('id="theme-drawer-backdrop"');
    expect(html).toContain('id="theme-drawer"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('id="theme-drawer-close"');
    expect(html).toContain('id="theme-gallery"');
    expect(html).toContain('id="gallery-title"');
    expect(html).toContain('id="theme-count" role="status"');
    expect(html).toContain(`${THEME_NAMES.length} themes`);
    expect(html).toContain('class="theme-filters"');
    expect(html).toContain('data-theme-filter="all"');
    for (const group of THEME_GROUPS) {
      expect(html).toContain(`data-theme-filter="${group.label.toLowerCase()}"`);
    }
    expect(html).toContain('id="theme-search"');
    expect(html).toContain('class="gallery-frame"');
    expect(html).toContain('id="theme-grid"');
    expect(html).toContain('class="tile-stage"');
    expect(html).toContain('class="tile-meta"');
    expect(html).toContain('class="tile-group"');
    expect(html).toContain('data-theme-group=');
    expect(html).toContain('data-theme-search=');
    expect(html).toContain('id="theme-search-empty"');
    expect(html).toContain('id="theme-reset-filter"');

    // Anti-slop copy guard: zero em dashes
    expect(html).not.toContain('\u2014');
  });

  it('serves its static assets from the local Bun server', async () => {
    const server = (await import('@/bun')).default;
    for (const path of [
      '/assets/generator.js',
      '/assets/badge-snippets.js',
      '/assets/generator.css',
      '/api/badges/static?label=Build',
    ]) {
      const res = await server.fetch(new Request(`http://localhost${path}`));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
  });
});
