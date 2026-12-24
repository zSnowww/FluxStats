import type { Theme } from '@/themes';
import { svgDocument } from '@/cards/frame';
import { esc } from '@/lib/svg';
import { monoWidth, MONO_FONT } from '@/lib/text';

export interface MicrocardRenderOptions {
  theme: Theme;
  label: string;
  value: string;
  kind: 'bar' | 'sparkline' | 'progress';
  points?: number[];
  percent?: number;
}

export function renderMicrocard(o: MicrocardRenderOptions): string {
  const displayLabel = o.label.toUpperCase();
  const labelWidth = monoWidth(displayLabel, 9);
  const width = Math.max(260, Math.ceil(36 + labelWidth + monoWidth(o.value, 10) + 100));
  const height = 38;
  const chartStart = 18 + labelWidth;
  const chartEnd = width - 16 - monoWidth(o.value, 10);
  const chartWidth = Math.max(40, chartEnd - chartStart - 16);
  const t = o.theme;
  let chart = '';
  if (o.kind === 'progress') {
    const percent = o.percent ?? 0;
    chart = `<rect x="${chartStart}" y="16" width="${chartWidth}" height="6" rx="3" fill="${t.border}"/>
      <rect data-percent="${percent}" x="${chartStart}" y="16" width="${((chartWidth * percent) / 100).toFixed(2)}" height="6" rx="3" fill="${t.accent}"/>`;
  } else if (o.kind === 'bar') {
    const points = o.points ?? [];
    const step = chartWidth / points.length;
    chart = points
      .map((point, i) => {
        const barHeight = Math.max(point > 0 ? 1 : 0, (point / 100) * 18);
        return `<rect x="${(chartStart + i * step).toFixed(2)}" y="${(28 - barHeight).toFixed(2)}" width="${Math.max(1, step - 2).toFixed(2)}" height="${barHeight.toFixed(2)}" rx="1" fill="${t.accent}"/>`;
      })
      .join('');
  } else {
    const points = o.points ?? [];
    const path = points
      .map(
        (point, i) =>
          `${i ? 'L' : 'M'}${(chartStart + (i * chartWidth) / (points.length - 1)).toFixed(2)} ${(28 - (point / 100) * 18).toFixed(2)}`,
      )
      .join(' ');
    chart = `<path d="${path}" fill="none" stroke="${t.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return svgDocument({
    width,
    height,
    title: `${o.label}: ${o.value}`,
    theme: t,
    animate: false,
    css: `.mono { font-family: ${MONO_FONT} }`,
    body: `<g data-kind="${o.kind}"><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="6" fill="${t.background}" stroke="${t.border}"/>
      <text class="mono" x="11" y="24" fill="${t.muted}" font-size="9" font-weight="600">${esc(displayLabel)}</text>
      ${chart}
      <text class="mono" x="${width - 11}" y="24" text-anchor="end" fill="${t.title}" font-size="10" font-weight="600">${esc(o.value)}</text></g>`,
  });
}
