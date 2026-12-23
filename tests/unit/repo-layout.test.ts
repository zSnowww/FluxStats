import { expect, it } from 'bun:test';
import { renderReposCard } from '@/cards/repos';
import { resolveTheme } from '@/themes';

it('bounds repository names and descriptions to avoid overlapping counters and languages', () => {
  const svg = renderReposCard(
    'test',
    [
      {
        name: 'W'.repeat(30),
        description: 'W'.repeat(52) + '<x>',
        stars: 100000,
        forks: 100000,
        language: { name: 'JavaScript', color: null },
        isArchived: false,
      },
    ],
    { theme: resolveTheme('graphite'), palette: 'theme', hideBorder: false, animate: false },
  );
  expect(svg).toContain('width="306" height="22" overflow="hidden"');
  expect(svg).toContain('width="282" height="20" overflow="hidden"');
  expect(svg).toContain('&lt;x&gt;</title>');
});
