import type { IconName } from '@/cards/icons';

export interface BadgeMetric {
  label: string;
  value: string;
  icon?: IconName;
  status?: 'success' | 'failure' | 'pending' | 'unknown';
}

export type GitHubBadgeKind = 'stars' | 'forks' | 'release' | 'license' | 'issues';
