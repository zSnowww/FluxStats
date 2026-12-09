import { describe, expect, it } from 'bun:test';
import { BadgeQuerySchema, GitHubStatsQuerySchema } from '@/domain/StatsSchema';

describe('GitHubStatsQuerySchema', () => {
  it('applies defaults', () => {
    const q = GitHubStatsQuerySchema.parse({ username: 'octocat' });
    expect(q.theme).toBe('graphite');
    expect(q.show_icons).toBe(true);
    expect(q.hide_border).toBe(false);
  });

  it('parses "false" as false (z.coerce.boolean would not)', () => {
    const q = GitHubStatsQuerySchema.parse({ username: 'octocat', show_icons: 'false' });
    expect(q.show_icons).toBe(false);
  });

  it('normalises hex colors without #', () => {
    const q = GitHubStatsQuerySchema.parse({ username: 'octocat', bg_color: '0d1117' });
    expect(q.bg_color).toBe('#0d1117');
  });

  it('rejects invalid usernames and themes', () => {
    expect(GitHubStatsQuerySchema.safeParse({ username: '<script>' }).success).toBe(false);
    expect(GitHubStatsQuerySchema.safeParse({ username: 'a', theme: 'nope' }).success).toBe(false);
  });
});

describe('BadgeQuerySchema', () => {
  it('normalizes customization defaults and boolean query values', () => {
    const q = BadgeQuerySchema.parse({ label: 'Build', separator: 'false', uppercase: '0' });
    expect(q.style).toBeUndefined();
    expect(q.radius).toBe(6);
    expect(q.height).toBe(30);
    expect(q.padding).toBe(11);
    expect(q.font_size).toBe(12);
    expect(q.font_weight).toBe(600);
    expect(q.separator).toBe(false);
    expect(q.uppercase).toBe(false);
    expect(q.transparent).toBe(false);
  });

  it('accepts six styles and bounded geometry', () => {
    for (const style of ['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial'] as const) {
      expect(BadgeQuerySchema.parse({ label: 'x', style }).style).toBe(style);
    }
    for (const input of [
      { height: '19' }, { height: '65' }, { radius: '33' },
      { height: '30', radius: '16' }, { padding: '3' }, { padding: '33' },
      { font_size: '8' }, { font_size: '25' }, { font_weight: '300' },
      { style: 'unknown' }, { icon_color: 'ggg' },
    ]) expect(BadgeQuerySchema.safeParse({ label: 'x', ...input }).success).toBe(false);
  });
});
