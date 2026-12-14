import type { Theme } from '@/themes';
import { svgDocument } from '@/cards/frame';
import { renderBadge, type BadgeRenderOptions } from '@/cards/badge';

export interface BadgeStripItem {
  label: string;
  value: string;
  icon?: BadgeRenderOptions['icon'];
}

export function renderBadgeStrip(
  items: BadgeStripItem[],
  options: Omit<BadgeRenderOptions, 'label' | 'value' | 'icon'>,
): string {
  const badges = items.map((item) => renderBadge({ ...options, ...item }));
  const widths = badges.map((badge) => Number(badge.match(/<svg[^>]+width="(\d+)"/)?.[1] ?? 0));
  const gap = 4;
  const width =
    widths.reduce((sum, current) => sum + current, 0) + Math.max(0, items.length - 1) * gap;
  const height = options.height;
  let x = 0;
  const body = badges
    .map((badge, index) => {
      const rendered = badge.replace(/^<svg /, `<svg x="${x}" y="0" `);
      x += widths[index]! + gap;
      return rendered;
    })
    .join('');
  return svgDocument({
    width,
    height,
    title: items.map((item) => `${item.label}: ${item.value}`).join(', '),
    theme: options.theme,
    animate: false,
    body,
  });
}
