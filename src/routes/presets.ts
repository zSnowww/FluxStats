import { Hono } from 'hono';
import { z } from 'zod';
import { BadgeQuerySchema } from '@/domain/StatsSchema';
import { renderBadge } from '@/cards/badge';
import { renderBadgeStrip, type BadgeStripItem } from '@/cards/badge-strip';
import { renderErrorCard } from '@/cards/error';
import { DEFAULT_THEME, resolveTheme, themes, type ThemeName } from '@/themes';

export const presets = new Hono();

const catalog: Record<string, BadgeStripItem[]> = {
  social: [
    { label: 'Telegram', value: '@zSnow_7', icon: 'telegram' },
    { label: 'GitHub', value: 'zSnowww', icon: 'github' },
    { label: 'Email', value: 'contact', icon: 'mail' },
  ],
  stack: [
    { label: 'React', value: '18.x', icon: 'code' },
    { label: 'Vite', value: '6.x', icon: 'code' },
    { label: 'Tailwind', value: '3.4', icon: 'code' },
  ],
  project: [
    { label: 'License', value: 'MIT' },
    { label: 'Stars', value: '128', icon: 'star' },
    { label: 'Release', value: 'v1.0.0' },
  ],
  status: [
    { label: 'Build', value: 'Passing', icon: 'check' },
    { label: 'Coverage', value: '87.5%' },
    { label: 'Uptime', value: '99.9%' },
  ],
};

const presetItem = (category: string, item: string) => catalog[category]?.find(
  (entry) => entry.label.toLowerCase() === item.toLowerCase(),
);

const query = z.object({
  ...BadgeQuerySchema.shape,
  label: z.string().optional(),
  value: z.string().optional(),
  icon: z.string().optional(),
  items: z.string().optional(),
});

const svg = (body: string, ttl: number) => new Response(body, {
  headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}` },
});

function renderPreset(c: any, presetName: string, item?: string) {
  const input = c.req.query();
  const fallback = themes[input.theme as ThemeName] ?? themes[DEFAULT_THEME];
  const parsed = query.safeParse(input);
  if (!parsed.success) return svg(renderErrorCard(`${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}`, fallback), 60);
  const defaults = catalog[presetName];
  if (!defaults) return svg(renderErrorCard(`Unknown badge preset: ${presetName}`, fallback), 60);
  if (item) {
    const selected = presetItem(presetName, item);
    if (!selected) return svg(renderErrorCard(`Unknown ${presetName} badge: ${item}`, fallback), 60);
    const theme = resolveTheme(parsed.data.theme, parsed.data);
    return svg(renderBadge({
      theme, label: selected.label, value: selected.value, icon: selected.icon,
      hideBorder: parsed.data.hide_border ?? false,
      style: parsed.data.style ?? 'classic', radius: parsed.data.radius,
      height: parsed.data.height, padding: parsed.data.padding, fontSize: parsed.data.font_size,
      fontWeight: parsed.data.font_weight, separator: parsed.data.separator, uppercase: parsed.data.uppercase,
      transparent: parsed.data.transparent,
      iconColor: parsed.data.icon_color, labelColor: parsed.data.label_color, valueColor: parsed.data.value_color,
    }), 86400);
  }
  const selected = parsed.data.items
    ? parsed.data.items.split(',').map((key) => defaults.find((item) => item.label.toLowerCase() === key.trim().toLowerCase())).filter((item): item is BadgeStripItem => Boolean(item))
    : defaults;
  if (selected.length === 0) return svg(renderErrorCard('No valid preset items', fallback), 60);
  const theme = resolveTheme(parsed.data.theme, parsed.data);
  const { theme: _theme, items: _items, ...rest } = parsed.data;
  return svg(renderBadgeStrip(selected, {
    theme,
    style: parsed.data.style ?? 'classic',
    radius: parsed.data.radius,
    height: parsed.data.height,
    padding: parsed.data.padding,
    fontSize: parsed.data.font_size,
    fontWeight: parsed.data.font_weight,
    separator: parsed.data.separator,
    uppercase: parsed.data.uppercase,
    transparent: parsed.data.transparent,
    hideBorder: parsed.data.hide_border,
    iconColor: parsed.data.icon_color,
    labelColor: parsed.data.label_color,
    valueColor: parsed.data.value_color,
  }), 86400);
}

presets.get('/:preset/:item', (c) => renderPreset(c, c.req.param('preset'), c.req.param('item')));
presets.get('/:preset', (c) => renderPreset(c, c.req.param('preset')));

export const BADGE_PRESET_NAMES = Object.keys(catalog);
