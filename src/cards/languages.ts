import type { LanguageShare } from '@/domain/models';
import type { Theme } from '@/themes';
import { esc } from '@/lib/svg';
import { formatPercent } from '@/lib/chart';
import { HEADER_BOTTOM, PADDING, renderFrame } from '@/cards/frame';

export type LanguagesLayout = 'bars' | 'compact';
export type LanguagesPalette = 'theme' | 'github';

export interface LanguagesCardOptions {
  theme: Theme;
  layout: LanguagesLayout;
  /** `theme`: tonos del acento (sobrio). `github`: colores oficiales de Linguist. */
  palette: LanguagesPalette;
  hideBorder: boolean;
  animate: boolean;
}

const WIDTH = 450;
const PLOT_WIDTH = WIDTH - PADDING * 2;
/** Escalones de opacidad del acento, del lenguaje más usado al menos usado. */
const STEPS = [1, 0.78, 0.6, 0.46, 0.36, 0.28, 0.22, 0.18, 0.15, 0.12];

interface Swatch {
  fill: string;
  opacity: number;
}

function swatch(
  lang: LanguageShare,
  index: number,
  o: LanguagesCardOptions,
  stepped: boolean,
): Swatch {
  if (lang.isOther) return { fill: o.theme.muted, opacity: 0.45 };
  if (o.palette === 'github' && lang.color) return { fill: lang.color, opacity: 1 };
  return { fill: o.theme.accent, opacity: stepped ? (STEPS[index] ?? 0.12) : 1 };
}

const paint = (s: Swatch) =>
  `fill="${s.fill}"${s.opacity < 1 ? ` fill-opacity="${s.opacity}"` : ''}`;

export function renderLanguagesCard(
  login: string,
  languages: LanguageShare[],
  o: LanguagesCardOptions,
): string {
  const frame = {
    width: WIDTH,
    title: 'Most used languages',
    subtitle: `@${login} · by code size in public repos`,
    theme: o.theme,
    hideBorder: o.hideBorder,
    animate: o.animate,
  };

  if (languages.length === 0) {
    return renderFrame({
      ...frame,
      height: HEADER_BOTTOM + 52,
      body: `<text class="label" x="${PADDING}" y="${HEADER_BOTTOM + 30}">No public code found</text>`,
    });
  }

  const { body, height } =
    o.layout === 'compact' ? compactLayout(languages, o) : barsLayout(languages, o);
  return renderFrame({ ...frame, height, body });
}

/** Una fila por lenguaje: nombre, porcentaje y una barra con su parte del total. */
function barsLayout(languages: LanguageShare[], o: LanguagesCardOptions) {
  const firstY = HEADER_BOTTOM + 30;
  const rowHeight = 34;

  const body = languages
    .map((lang, i) => {
      const y = firstY + i * rowHeight;
      const s = swatch(lang, i, o, false);
      const width = Math.max(2, PLOT_WIDTH * lang.share);
      return `<g class="row" style="animation-delay:${60 + i * 60}ms">
      <text class="label" x="${PADDING}" y="${y}">${esc(lang.name)}</text>
      <text class="value" x="${WIDTH - PADDING}" y="${y}" text-anchor="end">${formatPercent(lang.share)}</text>
    </g>
    <rect x="${PADDING}" y="${y + 8}" width="${PLOT_WIDTH}" height="4" rx="2" fill="${o.theme.border}"/>
    <rect class="bar" style="animation-delay:${300 + i * 60}ms" x="${PADDING}" y="${y + 8}" width="${width.toFixed(1)}" height="4" rx="2" ${paint(s)}/>`;
    })
    .join('\n');

  return { body, height: firstY + (languages.length - 1) * rowHeight + 12 + PADDING };
}

/** Una barra segmentada (con 2px de separación) y leyenda en dos columnas. */
function compactLayout(languages: LanguageShare[], o: LanguagesCardOptions) {
  const barY = HEADER_BOTTOM + 22;
  const barHeight = 8;
  const gap = 2;
  const usable = PLOT_WIDTH - gap * (languages.length - 1);

  let x = PADDING;
  const segments = languages
    .map((lang, i) => {
      const w = Math.max(1, usable * lang.share);
      const rect = `<rect x="${x.toFixed(1)}" y="${barY}" width="${w.toFixed(1)}" height="${barHeight}" ${paint(swatch(lang, i, o, true))}/>`;
      x += w + gap;
      return rect;
    })
    .join('');

  const colWidth = PLOT_WIDTH / 2;
  const legendY = barY + barHeight + 30;
  const legendRow = 24;
  const legend = languages
    .map((lang, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const lx = PADDING + col * (colWidth + (col ? 12 : 0));
      const ly = legendY + row * legendRow;
      const right = col ? WIDTH - PADDING : PADDING + colWidth - 12;
      return `<g class="row" style="animation-delay:${200 + i * 50}ms">
      <circle cx="${lx + 4}" cy="${ly - 4.5}" r="4" ${paint(swatch(lang, i, o, true))}/>
      <text class="label" x="${lx + 16}" y="${ly}">${esc(lang.name)}</text>
      <text class="value" x="${right}" y="${ly}" text-anchor="end">${formatPercent(lang.share)}</text>
    </g>`;
    })
    .join('\n');

  const rows = Math.ceil(languages.length / 2);
  return {
    body: `<defs><clipPath id="seg"><rect x="${PADDING}" y="${barY}" width="${PLOT_WIDTH}" height="${barHeight}" rx="${barHeight / 2}"/></clipPath></defs>
  <g class="bar" clip-path="url(#seg)">${segments}</g>
  ${legend}`,
    height: legendY + (rows - 1) * legendRow + PADDING - 2,
  };
}
