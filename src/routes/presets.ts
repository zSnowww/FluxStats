import { Hono } from 'hono';
import { z } from 'zod';
import { BadgeQuerySchema } from '@/domain/StatsSchema';
import {
  BADGE_PRESET_CATEGORIES,
  BADGE_PRESET_NAMES,
  findPresetItem,
  type PresetCatalogItem,
} from '@/domain/BadgePresetCatalog';
import { renderBadge } from '@/cards/badge';
import { renderBadgeStrip, type BadgeStripItem } from '@/cards/badge-strip';
import { renderErrorCard } from '@/cards/error';
import { DEFAULT_THEME, resolveTheme, themes, type ThemeName } from '@/themes';

export const presets = new Hono();

const categoriesById = new Map(
  BADGE_PRESET_CATEGORIES.map((category) => [category.id, category.items]),
);
const MAX_ITEMS_LENGTH = 1024;
const MAX_ITEMS = 32;

const query = z.object({
  ...BadgeQuerySchema.shape,
  label: z.string().optional(),
  value: z
    .string()
    .trim()
    .max(40)
    .transform((v) => v.replace(/[\u0000-\u001f]/g, '').trim())
    .optional(),
  icon: z.string().optional(),
  items: z.string().max(MAX_ITEMS_LENGTH).optional(),
});

const svg = (body: string, ttl: number) =>
  new Response(body, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}`,
    },
  });

function renderPreset(c: any, presetName: string, item?: string) {
  const input = c.req.query();
  const fallback = themes[input.theme as ThemeName] ?? themes[DEFAULT_THEME];
  const parsed = query.safeParse(input);
  if (!parsed.success)
    return svg(
      renderErrorCard(
        `${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}`,
        fallback,
      ),
      60,
    );
  const defaults = categoriesById.get(presetName);
  if (!defaults) return svg(renderErrorCard(`Unknown badge preset: ${presetName}`, fallback), 60);
  if (item) {
    const selected = findPresetItem(presetName, item);
    if (!selected)
      return svg(renderErrorCard(`Unknown ${presetName} badge: ${item}`, fallback), 60);
    const theme = resolveTheme(parsed.data.theme, parsed.data);
    const value = parsed.data.value !== undefined ? parsed.data.value : selected.value;
    return svg(
      renderBadge({
        theme,
        label: selected.label,
        value,
        icon: selected.icon,
        hideBorder: parsed.data.hide_border ?? false,
        style: parsed.data.style ?? 'classic',
        radius: parsed.data.radius,
        height: parsed.data.height,
        padding: parsed.data.padding,
        fontSize: parsed.data.font_size,
        fontWeight: parsed.data.font_weight,
        separator: parsed.data.separator,
        uppercase: parsed.data.uppercase,
        transparent: parsed.data.transparent,
        iconColor: parsed.data.icon_color,
        labelColor: parsed.data.label_color,
        valueColor: parsed.data.value_color,
      }),
      86400,
    );
  }
  const selected: BadgeStripItem[] = [];
  if (parsed.data.items) {
    const keys = parsed.data.items.split(',');
    if (keys.length > MAX_ITEMS)
      return svg(renderErrorCard(`Choose at most ${MAX_ITEMS} preset items`, fallback), 60);

    const unique = new Set<PresetCatalogItem>();
    for (const key of keys) {
      const entry = findPresetItem(presetName, key);
      if (entry) unique.add(entry);
    }
    selected.push(...unique);
  } else {
    selected.push(...defaults);
  }
  if (selected.length === 0) return svg(renderErrorCard('No valid preset items', fallback), 60);
  const theme = resolveTheme(parsed.data.theme, parsed.data);
  return svg(
    renderBadgeStrip(selected, {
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
      hideBorder: parsed.data.hide_border ?? false,
      iconColor: parsed.data.icon_color,
      labelColor: parsed.data.label_color,
      valueColor: parsed.data.value_color,
    }),
    86400,
  );
}

presets.get('/:preset/:item', (c) => renderPreset(c, c.req.param('preset'), c.req.param('item')));
presets.get('/:preset', (c) => renderPreset(c, c.req.param('preset')));

export { BADGE_PRESET_NAMES };
