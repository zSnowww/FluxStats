import { describe, expect, it } from 'bun:test';
import { app } from '@/app';
import { renderBadge as legacyBadge } from '@/cards/decor';
import { resolveTheme } from '@/themes';

const svg = async (url: string) => (await app.request(url)).text();

describe('badge compositions', () => {
  it('keeps the undecorated legacy route byte-for-byte compatible', async () => {
    const before = legacyBadge({
      theme: resolveTheme('graphite'), label: 'Build', value: 'Passing',
      hideBorder: false, animate: false,
    });
    expect(await svg('/api/decor/badge?label=Build&value=Passing')).toBe(before);
  });

  it('renders six distinct styles from the public route', async () => {
    const outputs = await Promise.all(
      ['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial'].map((style) =>
        svg(`/api/badges/static?label=Build&value=Passing&style=${style}`),
      ),
    );
    expect(new Set(outputs).size).toBe(6);
    for (const output of outputs) {
      expect(output).toContain('<title id="t">Build: Passing</title>');
      expect(output).toContain('height="30"');
    }
    expect(outputs[0]).toContain('data-style="classic"');
    expect(outputs[1]).toContain('data-style="outline"');
  });

  it('reserves room for the terminal prompt and its text', async () => {
    const output = await svg('/api/badges/static?label=Build&value=Passing&style=terminal');
    const width = Number(output.match(/<svg[^>]+width="(\d+)"/)?.[1]);
    expect(width).toBeGreaterThan(140);
  });

  it('uses custom dimensions and escapes text', async () => {
    const output = await svg('/api/badges/static?label=%3C%26%E9%9B%AA&value=%22%3E&height=40&radius=8&padding=20');
    expect(output).toContain('height="40"');
    expect(output).toContain('&lt;&amp;雪');
    expect(output).toContain('&quot;&gt;');
    expect(output).not.toContain('<&雪');
  });

  it('supports no value, icon, separators and transparency', async () => {
    const output = await svg('/api/badges/static?label=Build&icon=dot&separator=false&transparent=true&style=minimal');
    expect(output).toContain('data-style="minimal"');
    expect(output).toContain('data-icon="dot"');
    expect(output).not.toContain('data-separator="true"');
    expect(output).not.toContain('data-background="true"');
  });

  it('keeps classic value text legible when a custom color lacks contrast', async () => {
    const output = await svg('/api/badges/static?label=Build&value=Passing&theme=xml-studio&style=classic&value_color=ffffff');
    expect(output).toContain('fill="#0a0b0d"');
    expect(output).not.toContain('fill="#ffffff" font-size="12" font-weight="600">Passing</text>');
  });

  it('preserves explicit text color when the badge is transparent', async () => {
    const output = await svg('/api/badges/static?label=Build&value=Passing&theme=xml-studio&style=minimal&transparent=true&value_color=ffffff');
    expect(output).toContain('fill="#ffffff" font-size="12" font-weight="600">Passing</text>');
  });

  it('renders editorial with its accent slash and stacked text', async () => {
    const output = await svg('/api/badges/static?label=BUILD&value=Passing&theme=xml-studio&style=editorial&height=40');
    expect(output).toMatch(/<text class="mono" x="21" y="35"[^>]*>Passing<\/text>/);
    expect(output).toContain('l6 -');
  });

  it('ignores icons requested for the editorial style', async () => {
    const output = await svg('/api/badges/static?label=CI&value=Passing&theme=xml-studio&style=editorial&icon=link');
    expect(output).toContain('data-style="editorial"');
    expect(output).not.toContain('data-icon=');
    expect(output).toContain('l6 -');
    expect(output).toMatch(/<text class="mono" x="21" y="25"[^>]*>Passing<\/text>/);
  });

  it('rejects icon names outside the local catalogue', async () => {
    const response = await app.request('/api/badges/static?label=Build&icon=custom-svg');
    expect((await response.text())).toContain('<title id="t">Could not render card</title>');
  });
});
