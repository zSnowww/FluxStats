export interface GitHubStats {
  login: string;
  name: string;
  /** `null` si GitHub ocultó repos al token: la suma estaría mal. */
  totalStars: number | null;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  contributedTo: number;
  followers: number;
  rank: Rank;
}

export interface Rank {
  level: string;
  /** Percentil 0-100: menor es mejor (1 = top 1%). */
  percentile: number;
}

export interface StreakRange {
  /** Días seguidos con al menos una contribución. */
  length: number;
  /** YYYY-MM-DD, null si la racha es 0. */
  start: string | null;
  end: string | null;
}

export interface GitHubStreak {
  current: StreakRange;
  /** La más larga dentro del último año (lo que cubre el calendario). */
  longest: StreakRange;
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

export interface LanguageStat {
  name: string;
  /** Color oficial de GitHub Linguist (puede faltar). */
  color: string | null;
  bytes: number;
}

export interface LanguageShare extends LanguageStat {
  /** Fracción 0-1 del total visible. */
  share: number;
  /** Agrupa los lenguajes fuera del top N. */
  isOther: boolean;
}

export interface UserLanguages {
  login: string;
  languages: LanguageStat[];
}

export interface ContributionDay {
  /** YYYY-MM-DD */
  date: string;
  /** 0 = domingo */
  weekday: number;
  count: number;
  /** Cuartil que asigna GitHub: 0 (nada) a 4. */
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionCalendar {
  login: string;
  total: number;
  weeks: ContributionDay[][];
}

export interface RepoSummary {
  name: string;
  description: string | null;
  stars: number;
  forks: number;
  language: { name: string; color: string | null } | null;
  isArchived: boolean;
}

export interface UserRepos {
  login: string;
  repos: RepoSummary[];
}

/** Todas las contribuciones desde el primer año con actividad. */
export interface ContributionHistory {
  login: string;
  firstYear: number;
  total: number;
  /** Días en orden cronológico, hasta hoy. */
  days: ContributionDay[];
}

export interface CurrentBuilding {
  login: string;
  from: string;
  to: string;
  total: number;
  repos: Array<{
    name: string;
    commits: number;
    description: string | null;
    language: { name: string; color: string | null } | null;
  }>;
}
