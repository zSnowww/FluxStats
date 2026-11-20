import type { GitHubStats } from '@/domain/models';
import type { Theme } from '@/themes';
import { compactNumber, esc, truncate } from '@/lib/svg';
import { HEADER_BOTTOM, PADDING, renderFrame } from '@/cards/frame';
import { icons, type IconName } from '@/cards/icons';

export interface StatsCardOptions {
  theme: Theme;
  showIcons: boolean;
  hideBorder: boolean;
  animate: boolean;
}

const WIDTH = 450;
const ROW_HEIGHT = 24;
const FIRST_ROW_Y = HEADER_BOTTOM + 28;
const BAR_HEIGHT = 4;

export function renderGitHubStatsCard(stats: GitHubStats, o: StatsCardOptions): string {
  const rows: Array<{ icon: IconName; label: string; value: number }> = [
    { icon: 'star', label: 'Stars earned', value: stats.totalStars },
    { icon: 'commit', label: 'Commits (past year)', value: stats.totalCommits },
    { icon: 'pr', label: 'Pull requests', value: stats.totalPRs },
    { icon: 'issue', label: 'Issues', value: stats.totalIssues },
    { icon: 'repo', label: 'Contributed to', value: stats.contributedTo },
  ];

  const labelX = o.showIcons ? PADDING + 26 : PADDING;
  const rowsSvg = rows
    .map((row, i) => {
      const y = FIRST_ROW_Y + i * ROW_HEIGHT;
      const icon = o.showIcons
        ? `<g class="icon" transform="translate(${PADDING}, ${y - 12})">${icons[row.icon]}</g>`
        : '';
      return `<g class="row" style="animation-delay:${60 + i * 60}ms">
      ${icon}
      <text class="label" x="${labelX}" y="${y}">${esc(row.label)}</text>
      <text class="value" x="${WIDTH - PADDING}" y="${y}" text-anchor="end">${compactNumber(row.value)}</text>
    </g>`;
    })
    .join('\n');

  // Pie: rank + barra. La barra se llena según qué tan arriba está el usuario.
  const lastRowY = FIRST_ROW_Y + (rows.length - 1) * ROW_HEIGHT;
  const footerY = lastRowY + 34;
  const barY = footerY + 10;
  const barWidth = WIDTH - PADDING * 2;
  const progress = Math.max(0, Math.min(100, 100 - stats.rank.percentile)) / 100;
  const height = barY + BAR_HEIGHT + PADDING;

  const footer = `<g class="row" style="animation-delay:${60 + rows.length * 60}ms">
    <text class="small strong" x="${PADDING}" y="${footerY}">Rank ${esc(stats.rank.level)}</text>
    <text class="small" x="${WIDTH - PADDING}" y="${footerY}" text-anchor="end">Top ${formatPercentile(stats.rank.percentile)}</text>
  </g>
  <rect x="${PADDING}" y="${barY}" width="${barWidth}" height="${BAR_HEIGHT}" rx="${BAR_HEIGHT / 2}" fill="${o.theme.border}"/>
  <rect class="bar" x="${PADDING}" y="${barY}" width="${(barWidth * progress).toFixed(1)}" height="${BAR_HEIGHT}" rx="${BAR_HEIGHT / 2}" fill="${o.theme.accent}"/>`;

  return renderFrame({
    width: WIDTH,
    height,
    title: truncate(stats.name, 34),
    subtitle: `@${stats.login}`,
    theme: o.theme,
    hideBorder: o.hideBorder,
    animate: o.animate,
    body: `${rowsSvg}\n${footer}`,
  });
}

function formatPercentile(p: number): string {
  if (p < 1) return '1%';
  return `${p < 10 ? p.toFixed(1).replace(/\.0$/, '') : Math.round(p)}%`;
}
