import type { Rank } from '@/domain/models';

interface RankInput {
  commits: number;
  prs: number;
  issues: number;
  /** `null` si se desconoce: el rango se calcula con las demás métricas. */
  stars: number | null;
  followers: number;
}

// Cada métrica se normaliza contra una mediana aproximada de usuarios de GitHub
// y se pondera. El resultado es un percentil estimado (menor = mejor).
const WEIGHTS = {
  commits: { median: 250, weight: 2 },
  prs: { median: 50, weight: 3 },
  issues: { median: 25, weight: 1 },
  stars: { median: 50, weight: 4 },
  followers: { median: 10, weight: 1 },
} as const;

const LEVELS: Array<[threshold: number, level: string]> = [
  [1, 'S'],
  [12.5, 'A+'],
  [25, 'A'],
  [37.5, 'A-'],
  [50, 'B+'],
  [62.5, 'B'],
  [75, 'B-'],
  [87.5, 'C+'],
  [100, 'C'],
];

const exponentialCdf = (x: number) => 1 - 2 ** -x;
const logNormalCdf = (x: number) => x / (1 + x);

export function calculateRank(input: RankInput): Rank {
  const starsKnown = input.stars !== null;
  const total =
    Object.values(WEIGHTS).reduce((acc, w) => acc + w.weight, 0) -
    (starsKnown ? 0 : WEIGHTS.stars.weight);
  const score =
    WEIGHTS.commits.weight * exponentialCdf(input.commits / WEIGHTS.commits.median) +
    WEIGHTS.prs.weight * exponentialCdf(input.prs / WEIGHTS.prs.median) +
    WEIGHTS.issues.weight * exponentialCdf(input.issues / WEIGHTS.issues.median) +
    (starsKnown
      ? WEIGHTS.stars.weight * logNormalCdf((input.stars ?? 0) / WEIGHTS.stars.median)
      : 0) +
    WEIGHTS.followers.weight * logNormalCdf(input.followers / WEIGHTS.followers.median);

  const percentile = (1 - score / total) * 100;
  const level = LEVELS.find(([t]) => percentile <= t)?.[1] ?? 'C';
  return { level, percentile };
}
