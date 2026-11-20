import type { AppError } from '@/domain/AppError';
import type { ContributionCalendar, ContributionDay } from '@/domain/models';
import type { Result } from '@/domain/Result';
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
