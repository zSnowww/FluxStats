import { describe, expect, it } from 'bun:test';
import { app } from '@/app';

describe('badge presets', () => {
  it('renders the social strip as one SVG with independent badges', async () => {
    const response = await app.request('/api/badges/preset/social?theme=xml-studio&height=24&padding=8&font_size=10');
    const output = await response.text();
    expect(response.status).toBe(200);
    expect(output).toContain('Telegram: @zSnow_7');
    expect(output).toContain('data-icon="telegram"');
    expect((output.match(/<svg /g) ?? []).length).toBe(4);
  });

  it('filters a preset without making arbitrary SVG possible', async () => {
    const output = await (await app.request('/api/badges/preset/stack?items=React,Vite')).text();
    expect(output).toContain('React: 18.x');
    expect(output).toContain('Vite: 6.x');
    expect(output).not.toContain('Tailwind');
  });

  it('returns a readable SVG error for unknown presets or items', async () => {
    expect(await (await app.request('/api/badges/preset/nope')).text()).toContain('Unknown badge preset');
    expect(await (await app.request('/api/badges/preset/social?items=unknown')).text()).toContain('No valid preset items');
  });
});
