import type { Theme } from '@/themes';
import { esc } from '@/lib/svg';
import { MONO_FONT, monoWidth } from '@/lib/text';
import { svgDocument } from '@/cards/frame';
import { icons, type IconName } from '@/cards/icons';

export type BadgeStyle =
  'legacy' | 'classic' | 'outline' | 'terminal' | 'soft' | 'minimal' | 'editorial';

export interface BadgeRenderOptions {
  theme: Theme;
  label: string;
  value?: string;
  icon?: IconName;
  hideBorder: boolean;
  style: BadgeStyle;
  radius: number;
  height: number;
  padding: number;
  fontSize: number;
  fontWeight: number;
  separator: boolean;
  uppercase: boolean;
  transparent: boolean;
  iconColor?: string;
  labelColor?: string;
  valueColor?: string;
}

const MONO_CSS = `.mono { font-family: ${MONO_FONT} }`;

function rgb(hex: string): [number, number, number] {
  const raw = hex.slice(1);
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function readable(
  requested: string,
  background: string,
  preferred: string,
  transparent: boolean,
): string {
  if (transparent || contrast(requested, background) >= 4.5) return requested;
  if (contrast(preferred, background) >= 4.5) return preferred;
  return contrast('#000000', background) >= contrast('#ffffff', background) ? '#000000' : '#ffffff';
}

/** The original renderer is deliberately kept byte-for-byte for existing README URLs. */
function renderLegacyBadge(o: BadgeRenderOptions): string {
  const t = o.theme;
  const height = 30;
  const fontSize = 12;
  const pad = 11;
  const iconW = o.icon ? 14 + 8 : 0;
  const label = o.label.toUpperCase();
  const labelW = monoWidth(label, fontSize - 1) + 1;
  const leftW = pad + iconW + labelW + pad;
  const valueW = o.value ? monoWidth(o.value, fontSize) : 0;
  const width = Math.ceil(leftW + (o.value ? 1 + pad + valueW + pad : 0));
  const y = height / 2 + 4;

  const icon = o.icon
    ? `<g class="icon" transform="translate(${pad}, ${height / 2 - 7}) scale(.875)">${icons[o.icon]}</g>`
    : '';
  const value = o.value
    ? `<rect x="${leftW}" y="7" width="1" height="${height - 14}" fill="${t.border}"/>
  <text class="mono" x="${leftW + 1 + pad}" y="${y}" fill="${t.title}" font-size="${fontSize}" font-weight="600">${esc(o.value)}</text>`
    : '';

  return svgDocument({
    width,
    height,
    title: o.value ? `${o.label}: ${o.value}` : o.label,
    theme: t,
    animate: false,
    css: MONO_CSS,
    body: `<rect x="0.5" y="0.5" rx="6" width="${width - 1}" height="${height - 1}" fill="${t.background}" stroke="${t.border}" stroke-opacity="${o.hideBorder ? 0 : 1}"/>
  ${icon}
  <text class="mono" x="${pad + iconW}" y="${y}" fill="${t.muted}" font-size="${fontSize - 1}" letter-spacing=".04em">${esc(label)}</text>
  ${value}`,
  });
}

export function renderBadge(o: BadgeRenderOptions): string {
  if (o.style === 'legacy') return renderLegacyBadge(o);
  const t = o.theme;
  const height = o.height;
  const pad = o.padding;
  const fontSize = Math.min(o.fontSize, height - 8);
  const label = o.uppercase ? o.label.toUpperCase() : o.label;
  const labelW = monoWidth(label, fontSize);
  const valueW = o.value ? monoWidth(o.value, fontSize) : 0;
  const activeIcon = o.style === 'editorial' ? undefined : o.icon;
  const iconW = activeIcon ? Math.min(14, height - 8) + 6 : 0;
  const separatorW = o.value && o.separator ? 1 : 0;
  const leftW = pad + iconW + labelW + pad;
  const width = Math.ceil(
    o.style === 'editorial'
      ? pad * 2 + Math.max(labelW, valueW + 10, 24)
      : o.style === 'terminal'
        ? leftW + fontSize + (o.value ? separatorW + pad + valueW + pad + fontSize : 0)
        : leftW + (o.value ? separatorW + pad + valueW + pad : 0),
  );
  const y = height / 2 + fontSize * 0.35;
  const radius = Math.min(o.radius, height / 2);
  const labelColor = readable(
    o.labelColor ?? (o.style === 'classic' ? t.text : t.muted),
    t.background,
    t.title,
    o.transparent,
  );
  const valueBackground =
    o.style === 'classic' && o.value && !o.transparent ? t.accent : t.background;
  const valueColor = readable(
    o.valueColor ?? (valueBackground === t.accent ? t.background : t.title),
    valueBackground,
    valueBackground === t.accent ? t.background : t.title,
    o.transparent,
  );
  const iconColor = o.iconColor ?? t.accent;
  const drawIcon = (x: number) =>
    activeIcon
      ? `<g data-icon="${activeIcon}" class="icon" transform="translate(${x}, ${height / 2 - 7}) scale(.875)" style="stroke:${iconColor};color:${iconColor}">${icons[activeIcon]}</g>`
      : '';
  const icon = drawIcon(pad);
  const labelX = pad + iconW;
  const valueX = leftW + separatorW + pad;
  const labelText = `<text class="mono" x="${labelX}" y="${y}" fill="${labelColor}" font-size="${fontSize}" font-weight="${o.fontWeight}">${esc(label)}</text>`;
  const valueText = o.value
    ? `<text class="mono" x="${valueX}" y="${y}" fill="${valueColor}" font-size="${fontSize}" font-weight="${o.fontWeight}">${esc(o.value)}</text>`
    : '';
  const border = o.hideBorder ? 'none' : t.border;
  const full = (fill: string, stroke = border) =>
    `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${radius}" fill="${fill}" stroke="${stroke}"/>`;
  const base = o.transparent ? '' : full(t.background);
  const rule =
    o.value && o.separator
      ? `<rect data-separator="true" x="${leftW}" y="${Math.max(4, height * 0.23)}" width="1" height="${height * 0.54}" fill="${t.border}"/>`
      : '';

  let body: string;
  switch (o.style) {
    case 'classic':
      body = `${base}<clipPath id="badgeClip"><rect width="${width}" height="${height}" rx="${radius}"/></clipPath>
        ${o.value && !o.transparent ? `<rect x="${leftW}" width="${width - leftW}" height="${height}" fill="${t.accent}" clip-path="url(#badgeClip)"/>` : ''}
        ${icon}${labelText}${valueText}`;
      break;
    case 'outline':
      body = `${o.transparent ? '' : full(t.background, t.accent)}${o.transparent ? full('none', t.accent) : ''}
        ${icon}${labelText}${rule}${valueText}`;
      break;
    case 'terminal':
      body = `${base}<text class="mono" x="${pad}" y="${y}" fill="${t.accent}" font-size="${fontSize}">›</text>
        ${drawIcon(pad + fontSize)}
        <text class="mono" x="${labelX + fontSize}" y="${y}" fill="${labelColor}" font-size="${fontSize}">${esc(label.toLowerCase())}:</text>
        ${o.value ? `<text class="mono" x="${valueX + fontSize}" y="${y}" fill="${valueColor}" font-size="${fontSize}">${esc(o.value.toLowerCase())}</text>` : ''}`;
      break;
    case 'soft':
      body = `${o.transparent ? '' : full(t.background, 'none')}
        ${o.transparent ? '' : `<rect width="${width}" height="${height}" rx="${radius}" fill="${t.accent}" opacity=".12"/>`}
        ${icon}${labelText}${valueText}`;
      break;
    case 'minimal':
      body = `${base}${icon}${labelText}${rule}${valueText}`;
      break;
    case 'editorial': {
      const small = Math.min(9, Math.max(6, height * 0.23));
      const lower = Math.min(fontSize, height * 0.38);
      body = `${base}<path d="M${pad} ${height - 5}l6 -${Math.min(10, height / 3)}" stroke="${t.accent}" stroke-width="2"/>
        <text class="mono" x="${pad}" y="${Math.max(8, height * 0.37)}" fill="${labelColor}" font-size="${small}">${esc(label)}</text>
        ${o.value ? `<text class="mono" x="${pad + 10}" y="${height - 5}" fill="${valueColor}" font-size="${lower}" font-weight="${o.fontWeight}">${esc(o.value)}</text>` : ''}`;
      break;
    }
  }
  return svgDocument({
    width,
    height,
    title: o.value ? `${o.label}: ${o.value}` : o.label,
    theme: t,
    animate: false,
    css: MONO_CSS,
    body: `<g data-style="${o.style}" data-background="${!o.transparent}">${body}</g>`,
  });
}
