export interface GitHubStats {
  totalStars: number;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  contributedTo: number;
  rank: string;
}

export interface GitHubStreak {
  currentStreak: number;
  longestStreak: number;
  totalContributions: number;
  firstContribution: string;
}

export interface SpotifyTrack {
  title: string;
  artist: string;
  album: string;
  albumArtUrl: string;
  isPlaying: boolean;
  progressMs?: number;
  durationMs?: number;
}

export interface ThemeConfig {
  bgColor: string;
  textColor: string;
  accentColor: string;
  iconColor: string;
  borderColor: string;
  backdropFilter?: string;
}
