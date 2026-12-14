import { describe, expect, it } from 'bun:test';
import { app } from '@/app';
import { ICON_NAMES } from '@/cards/icons';
import {
  BADGE_PRESET_CATEGORIES,
  BADGE_PRESET_LINKS,
  BADGE_PRESET_NAMES,
  findPresetItem,
} from '@/domain/BadgePresetCatalog';

describe('badge presets', () => {
  it('renders an individual preset badge', async () => {
    const response = await app.request('/api/badges/preset/social/telegram?theme=xml-studio');
    const body = await response.text();
    expect(response.headers.get('content-type')).toContain('image/svg+xml');
    expect((body.match(/<svg /g) ?? []).length).toBe(1);
    expect(body).toContain('Telegram');
    expect(body).toContain('TELEGRAM');
  });

  it('renders the social strip as one SVG with independent badges', async () => {
    const socialCount =
      BADGE_PRESET_CATEGORIES.find((category) => category.id === 'social')?.items.length ?? 0;
    const response = await app.request(
      '/api/badges/preset/social?theme=xml-studio&height=24&padding=8&font_size=10',
    );
    const output = await response.text();
    expect(response.status).toBe(200);
    expect(output).toContain('Telegram: @zSnow_7');
    expect(output).toContain('data-icon="telegram"');
    expect((output.match(/<svg /g) ?? []).length).toBe(1 + socialCount);
  });

  it('filters a preset without making arbitrary SVG possible', async () => {
    const output = await (await app.request('/api/badges/preset/stack?items=React,Vite')).text();
    expect(output).toContain('React: 18.x');
    expect(output).toContain('Vite: 6.x');
    expect(output).not.toContain('Tailwind');
  });

  it('renders each selected badge once and keeps selection order', async () => {
    const response = await app.request('/api/badges/preset/stack?items=Vite,React,vite');
    const output = await response.text();
    expect(output.match(/<svg /g)).toHaveLength(3);
    expect(output).toContain('Vite: 6.x, React: 18.x');
  });

  it('rejects preset selections that exceed either input limit', async () => {
    const tooMany = Array.from({ length: 33 }, () => 'vite').join(',');
    const countError = await app.request(`/api/badges/preset/stack?items=${tooMany}`);
    expect(await countError.text()).toContain('Choose at most 32 preset items');
    const lengthError = await app.request(`/api/badges/preset/stack?items=${'a'.repeat(1025)}`);
    expect(await lengthError.text()).toContain('items:');
  });

  it('returns a readable SVG error for unknown presets or items', async () => {
    expect(await (await app.request('/api/badges/preset/nope')).text()).toContain(
      'Unknown badge preset',
    );
    expect(await (await app.request('/api/badges/preset/social?items=unknown')).text()).toContain(
      'No valid preset items',
    );
  });

  it('exposes 8 rich categories and preserves existing preset links', () => {
    expect(BADGE_PRESET_NAMES).toEqual([
      'social',
      'languages',
      'stack',
      'backend',
      'cloud',
      'project',
      'status',
      'ai',
    ]);
    const total = BADGE_PRESET_CATEGORIES.reduce((sum, category) => sum + category.items.length, 0);
    expect(total).toBeGreaterThanOrEqual(80);
    expect(BADGE_PRESET_LINKS.telegram).toBe('https://t.me/zSnow_7');
    expect(BADGE_PRESET_LINKS.github).toBe('https://github.com/zSnowww');
    expect(BADGE_PRESET_LINKS.email).toBe('mailto:contact@zsnow.dev');
  });

  it('supports lookup by id and label case-insensitively across routes and helpers', async () => {
    expect(findPresetItem('cloud', 'github-actions')?.label).toBe('GitHub Actions');
    expect(findPresetItem('cloud', 'github actions')?.id).toBe('github-actions');
    expect(findPresetItem('languages', 'csharp')?.label).toBe('C#');
    expect(findPresetItem('languages', 'c#')?.id).toBe('csharp');

    const byId = await (
      await app.request('/api/badges/preset/cloud/github-actions?theme=xml-studio')
    ).text();
    expect(byId).toContain('GITHUB ACTIONS');
    expect(byId).toContain('CI/CD');

    const byLabel = await (
      await app.request('/api/badges/preset/ai/AI%20SDK?theme=xml-studio')
    ).text();
    expect(byLabel).toContain('AI SDK');
    expect(byLabel).toContain('4.x');

    const stripByMixed = await (
      await app.request('/api/badges/preset/backend?items=hono,PostgreSQL,drizzle')
    ).text();
    expect(stripByMixed).toContain('Hono: 4.x');
    expect(stripByMixed).toContain('PostgreSQL: 17');
    expect(stripByMixed).toContain('Drizzle: ORM');
  });

  it('renders new preset categories cleanly', async () => {
    for (const [category, expectedText] of [
      ['languages', 'TypeScript: 5.x'],
      ['backend', 'PostgreSQL: 17'],
      ['cloud', 'Cloudflare: Workers'],
      ['ai', 'MCP: Compatible'],
    ] as const) {
      const res = await app.request(`/api/badges/preset/${category}?theme=xml-studio`);
      const body = await res.text();
      expect(res.status).toBe(200);
      expect(body).toContain(expectedText);
    }
  });

  it('renders every icon in ICON_NAMES as valid SVG badge output', async () => {
    const newIcons = [
      'x',
      'discord',
      'linkedin',
      'youtube',
      'twitch',
      'bluesky',
      'devto',
      'spotify',
      'terminal',
      'database',
      'cloud',
      'server',
      'container',
      'cpu',
      'layers',
      'package',
      'zap',
      'shield',
      'lock',
      'rocket',
      'bug',
      'wrench',
      'book',
      'flame',
      'activity',
      'trending',
      'download',
      'heart',
      'spark',
      'branch',
      'tag',
      'key',
    ];
    for (const name of newIcons) {
      expect(ICON_NAMES as readonly string[]).toContain(name);
    }
    for (const name of ICON_NAMES) {
      const res = await app.request(`/api/badges/static?label=Test&icon=${name}&theme=xml-studio`);
      const svg = await res.text();
      expect(res.status).toBe(200);
      expect(svg).toContain(`data-icon="${name}"`);
      expect(svg).toContain('</svg>');
      const iconMatch = svg.match(new RegExp(`<g data-icon="${name}"[^>]*>([\\s\\S]*?)</g>`));
      expect(iconMatch).not.toBeNull();
      expect(iconMatch?.[1]?.trim().length).toBeGreaterThan(0);
      expect(iconMatch?.[1]).toMatch(/<(path|circle|rect|polygon|ellipse)\b/);
    }
  });

  it('uses distinct authentic brand icons across language, stack, backend, cloud, and ai presets', async () => {
    const cases = [
      ['languages', 'python', 'python'],
      ['languages', 'typescript', 'typescript'],
      ['languages', 'rust', 'rust'],
      ['languages', 'java', 'java'],
      ['languages', 'csharp', 'csharp'],
      ['stack', 'react', 'react'],
      ['stack', 'vite', 'vite'],
      ['stack', 'tailwind', 'tailwind'],
      ['stack', 'nextjs', 'nextjs'],
      ['backend', 'postgresql', 'postgresql'],
      ['backend', 'hono', 'hono'],
      ['backend', 'drizzle', 'drizzle'],
      ['cloud', 'docker', 'docker'],
      ['cloud', 'cloudflare', 'cloudflare'],
      ['cloud', 'aws', 'aws'],
      ['cloud', 'github-actions', 'githubactions'],
      ['project', 'npm', 'npm'],
      ['status', 'lighthouse', 'lighthouse'],
      ['ai', 'mcp', 'mcp'],
      ['ai', 'ai-sdk', 'aisdk'],
      ['ai', 'openai', 'openai'],
      ['ai', 'gemini', 'gemini'],
      ['ai', 'claude', 'claude'],
      ['ai', 'ollama', 'ollama'],
      ['ai', 'langchain', 'langchain'],
    ] as const;

    for (const [category, presetId, expectedIcon] of cases) {
      const res = await app.request(`/api/badges/preset/${category}/${presetId}?theme=xml-studio`);
      const svg = await res.text();
      expect(res.status).toBe(200);
      expect(svg).toContain(`data-icon="${expectedIcon}"`);
    }

    const techCategories = ['languages', 'stack', 'backend', 'cloud', 'ai'];
    const genericIcons = new Set(['code', 'layers', 'database', 'spark', 'cloud']);
    for (const categoryId of techCategories) {
      const category = BADGE_PRESET_CATEGORIES.find((entry) => entry.id === categoryId);
      expect(category).toBeDefined();
      const iconsUsed = new Set<string>();
      for (const item of category!.items) {
        expect(item.icon).toBeDefined();
        expect(genericIcons.has(item.icon!)).toBe(false);
        expect(iconsUsed.has(item.icon!)).toBe(false);
        iconsUsed.add(item.icon!);
      }
    }
  });

  it('allows customizing value on individual preset badges while keeping label and icon from the catalog', async () => {
    const licenseRes = await app.request(
      '/api/badges/preset/project/license?value=Apache-2.0&theme=xml-studio',
    );
    const licenseSvg = await licenseRes.text();
    expect(licenseRes.status).toBe(200);
    expect(licenseSvg).toContain('LICENSE');
    expect(licenseSvg).toContain('Apache-2.0');
    expect(licenseSvg).toContain('<title id="t">License: Apache-2.0</title>');
    expect(licenseSvg).not.toContain('MIT');
    expect(licenseSvg).not.toContain('data-icon=');

    const openaiRes = await app.request('/api/badges/preset/ai/openai?value=o3&theme=xml-studio');
    const openaiSvg = await openaiRes.text();
    expect(openaiRes.status).toBe(200);
    expect(openaiSvg).toContain('OPENAI');
    expect(openaiSvg).toContain('>o3<');
    expect(openaiSvg).toContain('data-icon="openai"');
    expect(openaiSvg).not.toContain('GPT-4o');

    const typesRes = await app.request(
      '/api/badges/preset/status/types?value=Strictest&theme=xml-studio',
    );
    const typesSvg = await typesRes.text();
    expect(typesRes.status).toBe(200);
    expect(typesSvg).toContain('TYPES');
    expect(typesSvg).toContain('Strictest');
    expect(typesSvg).toContain('data-icon="shield"');
  });

  it('renders a label-only preset badge when value is empty', async () => {
    const res = await app.request('/api/badges/preset/languages/python?value=&theme=xml-studio');
    const svg = await res.text();
    expect(res.status).toBe(200);
    expect(svg).toContain('PYTHON');
    expect(svg).toContain('data-icon="python"');
    expect(svg).toContain('<title id="t">Python</title>');
    expect(svg).not.toContain('3.13');
    expect(svg).not.toContain('data-separator="true"');
  });

  it('ignores label and icon overrides on preset routes', async () => {
    const licenseSvg = await (
      await app.request('/api/badges/preset/project/license?label=Fake&icon=star&theme=xml-studio')
    ).text();
    expect(licenseSvg).toContain('LICENSE');
    expect(licenseSvg).toContain('MIT');
    expect(licenseSvg).not.toContain('Fake');
    expect(licenseSvg).not.toContain('FAKE');
    expect(licenseSvg).not.toContain('data-icon="star"');

    const openaiSvg = await (
      await app.request(
        '/api/badges/preset/ai/openai?label=Fake&icon=star&value=o3&theme=xml-studio',
      )
    ).text();
    expect(openaiSvg).toContain('OPENAI');
    expect(openaiSvg).toContain('>o3<');
    expect(openaiSvg).toContain('data-icon="openai"');
    expect(openaiSvg).not.toContain('Fake');
    expect(openaiSvg).not.toContain('FAKE');
    expect(openaiSvg).not.toContain('data-icon="star"');
  });

  it('returns an SVG error card when preset value exceeds 40 chars and strips XML control characters', async () => {
    const tooLong = 'a'.repeat(41);
    const errRes = await app.request(`/api/badges/preset/project/license?value=${tooLong}`);
    const errSvg = await errRes.text();
    expect(errRes.status).toBe(200);
    expect(errSvg).toContain('<title id="t">Could not render card</title>');

    const ctrlRes = await app.request('/api/badges/preset/project/license?value=Apache%002.0');
    const ctrlSvg = await ctrlRes.text();
    expect(ctrlRes.status).toBe(200);
    expect(ctrlSvg).not.toContain('\u0000');
    expect(ctrlSvg).toContain('Apache2.0');
  });
});
