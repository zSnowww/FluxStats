import type { AppError } from '@/domain/AppError';
import type { ContributionCalendar, ContributionDay, ContributionHistory } from '@/domain/models';
import { failure, type Result } from '@/domain/Result';
import { TtlCache, cached } from '@/lib/cache';
import { queryUser } from '@/github/graphql';

const QUERY = /* GraphQL */ `
  query ($login: String!) {
    user(login: $login) {
      login
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              weekday
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

type Level = 'NONE' | 'FIRST_QUARTILE' | 'SECOND_QUARTILE' | 'THIRD_QUARTILE' | 'FOURTH_QUARTILE';

interface CalendarUser {
  login: string;
  contributionsCollection: {
    contributionCalendar: {
      totalContributions: number;
      weeks: Array<{
        contributionDays: Array<{
          date: string;
          weekday: number;
          contributionCount: number;
          contributionLevel: Level;
        }>;
      }>;
    };
  };
}

const LEVELS: Record<Level, ContributionDay['level']> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const cache = new TtlCache<ContributionCalendar>(30 * 60 * 1000);

export const fetchContributions = (
  username: string,
): Promise<Result<ContributionCalendar, AppError>> =>
  cached(cache, username.toLowerCase(), async () =>
    (await queryUser<CalendarUser>(QUERY, username)).map((user) => {
      const cal = user.contributionsCollection.contributionCalendar;
      return {
        login: user.login,
        total: cal.totalContributions,
        weeks: cal.weeks.map((w) =>
          w.contributionDays.map((d) => ({
            date: d.date,
            weekday: d.weekday,
            count: d.contributionCount,
            level: LEVELS[d.contributionLevel],
          })),
        ),
      };
    }),
  );

// ── Historial completo ──
// GitHub limita cada contributionsCollection a un año, así que se piden todos
// los años en una sola query usando un alias por año.

const YEARS_QUERY = /* GraphQL */ `
  query ($login: String!) {
    user(login: $login) {
      login
      contributionsCollection {
        contributionYears
      }
    }
  }
`;

interface YearsUser {
  login: string;
  contributionsCollection: { contributionYears: number[] };
}

type DayNode =
  CalendarUser['contributionsCollection']['contributionCalendar']['weeks'][number]['contributionDays'][number];

interface HistoryUser {
  login: string;
  [alias: `y${number}`]: {
    contributionCalendar: { weeks: Array<{ contributionDays: DayNode[] }> };
  };
}

export function historyQuery(years: number[], now = new Date()): string {
  const thisYear = now.getUTCFullYear();
  const blocks = years.map((year) => {
    const from = `${year}-01-01T00:00:00Z`;
    // El año en curso termina "ahora": así no entran días futuros vacíos que romperían la racha.
    const to = year === thisYear ? now.toISOString() : `${year}-12-31T23:59:59Z`;
    return `y${year}: contributionsCollection(from: "${from}", to: "${to}") {
        contributionCalendar { weeks { contributionDays { date weekday contributionCount contributionLevel } } }
      }`;
  });
  return `query ($login: String!) { user(login: $login) { login ${blocks.join('\n')} } }`;
}

const historyCache = new TtlCache<ContributionHistory>(60 * 60 * 1000);

export const fetchContributionHistory = (
  username: string,
): Promise<Result<ContributionHistory, AppError>> =>
  cached(historyCache, username.toLowerCase(), async () => {
    const yearsResult = await queryUser<YearsUser>(YEARS_QUERY, username);
    if (yearsResult.isFailure) return failure(yearsResult.error);
    const years = [...yearsResult.value.contributionsCollection.contributionYears].sort();

    const today = new Date().toISOString().slice(0, 10);
    const result = await queryUser<HistoryUser>(historyQuery(years), username);
    return result.map((user) => {
      // Un Map por fecha: las semanas del borde de cada año se pueden repetir.
      const byDate = new Map<string, ContributionDay>();
      for (const year of years) {
        for (const week of user[`y${year}`]?.contributionCalendar.weeks ?? []) {
          for (const d of week.contributionDays) {
            if (d.date > today) continue;
            byDate.set(d.date, {
              date: d.date,
              weekday: d.weekday,
              count: d.contributionCount,
              level: LEVELS[d.contributionLevel],
            });
          }
        }
      }
      const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
      return {
        login: user.login,
        firstYear: years[0] ?? new Date().getUTCFullYear(),
        total: days.reduce((acc, d) => acc + d.count, 0),
        days,
      };
    });
  });
