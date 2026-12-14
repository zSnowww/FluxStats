import { describe, expect, it } from 'bun:test';
import {
  activityChartTotals,
  activityStats,
  renderActivityCard,
  renderCalendarCard,
} from '@/cards/contributions';
import { monthTicks, niceMax, shortDate } from '@/lib/chart';
import { resolveTheme } from '@/themes';
import { sampleCalendar } from '@tests/fixtures/contributions';

const opts = { theme: resolveTheme('graphite'), hideBorder: false, animate: true };

describe('chart helpers', () => {
  it('rounds the axis maximum up to an even, readable number', () => {
    expect(niceMax(0)).toBe(4);
    expect(niceMax(37)).toBe(40);
    expect(niceMax(130)).toBe(150);
    expect(niceMax(224)).toBe(250);
    expect(niceMax(57)).toBe(60);
  });

  it('formats dates without timezone drift', () => {
    expect(shortDate('2026-03-01')).toBe('Mar 1');
  });

  it('drops a month label that would collide with the next one', () => {
    const ticks = monthTicks([
      '2026-01-25',
      '2026-02-01',
      '2026-02-08',
      '2026-02-15',
      '2026-02-22',
      '2026-03-01',
    ]);
    expect(ticks.map((t) => t.label)).toEqual(['Feb', 'Mar']);
  });
});

describe('contribution cards', () => {
  const cal = sampleCalendar();

  it('calendar has one cell per day and a legend', () => {
    const svg = renderCalendarCard(cal, opts);
    const days = cal.weeks.flat().length;
    expect((svg.match(/<\/title>/g) ?? []).length).toBe(days + 1); // + card title
    expect(svg).toContain('Less');
    expect(svg).toContain('Busiest day');
  });

  it('activity chart marks the peak week and shows streaks', () => {
    const svg = renderActivityCard(cal, opts);
    expect(svg).toContain('Current streak');
    expect(svg).toContain('Longest streak');
    expect(svg).toContain('Week of');
    expect(svg).toContain('pathLength="1"');
  });

  it('handles an empty year', () => {
    const empty = {
      ...cal,
      total: 0,
      weeks: cal.weeks.map((w) => w.map((d) => ({ ...d, count: 0, level: 0 as const }))),
    };
    expect(renderCalendarCard(empty, opts)).not.toContain('Busiest day');
    expect(renderActivityCard(empty, opts)).not.toContain('Week of');
  });
});

describe('activity chart series', () => {
  const day = (date: string, weekday: number, count: number) => ({
    date,
    weekday,
    count,
    level: (count ? 1 : 0) as 0 | 1,
  });

  it('uses the trailing seven days for an incomplete final week', () => {
    const weeks = [
      [
        day('2026-12-06', 0, 1),
        day('2026-12-07', 1, 2),
        day('2026-12-08', 2, 3),
        day('2026-12-09', 3, 4),
        day('2026-12-10', 4, 5),
        day('2026-12-11', 5, 6),
        day('2026-12-12', 6, 7),
      ],
      [day('2026-12-13', 0, 8), day('2026-12-14', 1, 9)],
    ];
    expect(activityChartTotals(weeks)).toEqual([28, 42]);
    const svg = renderActivityCard(
      { login: 'test', total: 45, weeks },
      { ...opts, hideStats: true },
    );
    const line = svg.match(/<path class="draw"[^>]+d="([^"]+)"/)?.[1];
    expect(line).toEndWith('426.0,116.0');
  });

  it('keeps calendar-week values when the final week is complete', () => {
    const weeks = [
      [day('2026-12-06', 0, 3)],
      Array.from({ length: 7 }, (_, i) => day(`2026-12-${String(13 + i).padStart(2, '0')}`, i, 2)),
    ];
    expect(activityChartTotals(weeks)).toEqual([3, 14]);
  });

  it('labels a trailing-window peak as seven days instead of a calendar week', () => {
    const weeks = [
      Array.from({ length: 7 }, (_, i) => day(`2026-12-${String(6 + i).padStart(2, '0')}`, i, 2)),
      [day('2026-12-13', 0, 10), day('2026-12-14', 1, 10)],
    ];
    const peak = activityStats({ login: 'test', total: 34, weeks })[2]!;
    expect(peak.value).toBe(30);
    expect(peak.label).toBe('Peak 7 days');
  });

  it('draws a smooth activity curve through the weekly values', () => {
    const svg = renderActivityCard(sampleCalendar('2026-12-14'), opts);
    const line = svg.match(/<path class="draw"[^>]+d="([^"]+)"/)?.[1];
    expect(line).toMatch(/^M[^C]+C/);
  });
});

describe('activity card options', () => {
  const cal = sampleCalendar();
  const size = (svg: string) =>
    svg
      .match(/width="(\d+)" height="(\d+)"/)!
      .slice(1)
      .map(Number);

  it('renders at the requested width instead of being scaled', () => {
    const [w] = size(renderActivityCard(cal, { ...opts, width: 720 }));
    expect(w).toBe(720);
  });

  it('hide_stats drops the streak strip and shortens the card', () => {
    const full = renderActivityCard(cal, opts);
    const chart = renderActivityCard(cal, { ...opts, hideStats: true });
    expect(chart).not.toContain('Current streak');
    expect(size(chart)[1]!).toBeLessThan(size(full)[1]!);
  });
});
