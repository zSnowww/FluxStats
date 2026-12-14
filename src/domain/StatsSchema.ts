import { extractPlaylistId } from '@/spotify/config';
import { z } from 'zod';
import { DEFAULT_THEME, THEME_NAMES } from '@/themes';
import { ICON_NAMES } from '@/cards/icons';

// z.coerce.boolean() treats "false" as true; query params need this instead.
const queryBoolean = (fallback: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''], { error: 'Must be true or false' })
    .optional()
    .transform((v) => (v === undefined ? fallback : v === 'true' || v === '1' || v === ''));

/** Card-sized message for a missing parameter; other issues keep zod's message. */
const requiredString = (message = 'Required') =>
  z.string({ error: (issue) => (issue.input === undefined ? message : undefined) });

const hexColor = z
  .string()
  .regex(/^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/, 'Must be a valid hex color')
  .transform((v) => (v.startsWith('#') ? v : `#${v}`));

const opaqueHexColor = z
  .string()
  .regex(/^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/, 'Must be an opaque hex color')
  .transform((v) => (v.startsWith('#') ? v : `#${v}`));

export const ThemeNameSchema = z
  .enum(THEME_NAMES, { error: 'Unknown theme' })
  .default(DEFAULT_THEME);

export const CardOptionsSchema = z.object({
  theme: ThemeNameSchema,
  show_icons: queryBoolean(true),
  hide_border: queryBoolean(false),
  animate: queryBoolean(true),
  bg_color: hexColor.optional(),
  title_color: hexColor.optional(),
  text_color: hexColor.optional(),
  accent_color: hexColor.optional(),
  border_color: hexColor.optional(),
});

const username = requiredString('Username is required')
  .min(1, 'Username is required')
  .max(39)
  .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, 'Invalid GitHub username');

export const GitHubStatsQuerySchema = CardOptionsSchema.extend({ username });

/** Comma-separated list: `hide=html,css` → ['html', 'css'] */
const csvList = z
  .string()
  .optional()
  .transform((v) =>
    v
      ? v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
  );

const palette = z.enum(['theme', 'github']).default('theme');
const langsCount = z.coerce.number().int().min(1).max(10).default(6);

export const LanguagesQuerySchema = CardOptionsSchema.extend({
  username,
  langs_count: langsCount,
  hide: csvList,
  layout: z.enum(['bars', 'compact']).default('bars'),
  palette,
});

export const ContributionsQuerySchema = CardOptionsSchema.extend({
  username,
  type: z.enum(['calendar', 'activity']).default('calendar'),
  /** Only for `activity`. */
  width: z.coerce.number().int().min(360).max(900).default(450),
  hide_stats: queryBoolean(false),
});

export const ReposQuerySchema = CardOptionsSchema.extend({
  username,
  repos_count: z.coerce.number().int().min(1).max(10).default(5),
  exclude: csvList,
  hide_archived: queryBoolean(false),
  palette,
});

export const BuildingQuerySchema = CardOptionsSchema.extend({
  username,
  repos_count: z.coerce.number().int().min(1).max(10).default(5),
});

export const StreakQuerySchema = CardOptionsSchema.extend({ username });

export const ProfileQuerySchema = CardOptionsSchema.extend({
  username,
  langs_count: langsCount,
  hide: csvList,
  palette,
});

export type CardOptions = z.infer<typeof CardOptionsSchema>;
export type GitHubStatsQuery = z.infer<typeof GitHubStatsQuerySchema>;
export type LanguagesQuery = z.infer<typeof LanguagesQuerySchema>;
export type ContributionsQuery = z.infer<typeof ContributionsQuerySchema>;

// ── Decoration (does not query GitHub) ──

const shortText = (max: number) => requiredString().trim().min(1).max(max);

export const TerminalQuerySchema = CardOptionsSchema.extend({
  /** Lines separated by `;` */
  lines: requiredString()
    .transform((v) =>
      v
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().max(80)).min(1, 'At least one line is required').max(8)),
  prompt: shortText(40).default('~ $'),
  title: shortText(60).optional(),
  width: z.coerce.number().int().min(320).max(1000).default(720),
});

export const BadgeQuerySchema = CardOptionsSchema.extend({
  bg_color: opaqueHexColor.optional(),
  title_color: opaqueHexColor.optional(),
  text_color: opaqueHexColor.optional(),
  accent_color: opaqueHexColor.optional(),
  border_color: opaqueHexColor.optional(),
  label: shortText(30),
  value: shortText(40).optional(),
  icon: z.enum(ICON_NAMES).optional(),
  style: z.enum(['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial']).optional(),
  radius: z.coerce.number().int().min(0).max(32).default(6),
  height: z.coerce.number().int().min(20).max(64).default(30),
  padding: z.coerce.number().int().min(4).max(32).default(11),
  font_size: z.coerce.number().int().min(9).max(24).default(12),
  font_weight: z.coerce
    .number()
    .int()
    .refine((v) => [400, 500, 600, 700].includes(v))
    .default(600),
  separator: queryBoolean(true),
  uppercase: queryBoolean(true),
  transparent: queryBoolean(false),
  icon_color: opaqueHexColor.optional(),
  label_color: opaqueHexColor.optional(),
  value_color: opaqueHexColor.optional(),
}).refine((q) => q.radius <= q.height / 2, {
  path: ['radius'],
  message: 'Radius must be at most half the height',
});

export const DividerQuerySchema = CardOptionsSchema.extend({
  label: shortText(20).optional(),
  width: z.coerce.number().int().min(200).max(1200).default(800),
});

// ── Spotify (solo la cuenta del dueño de la instancia) ──

const RANGE_ALIASES = { short: 'short_term', medium: 'medium_term', long: 'long_term' } as const;

const SpotifyCardQuerySchema = CardOptionsSchema.extend({
  style: z.enum(['classic', 'editorial', 'compact', 'mixtape']).default('classic'),
});

export type SpotifyCardStyle = z.output<typeof SpotifyCardQuerySchema>['style'];

export const TopTracksQuerySchema = SpotifyCardQuerySchema.extend({
  /** short ≈ 4 semanas, medium ≈ 6 meses, long ≈ 1 año */
  range: z
    .enum(['short', 'medium', 'long'])
    .default('short')
    .transform((r) => RANGE_ALIASES[r]),
  count: z.coerce.number().int().min(1).max(10).default(5),
});

export const PlaylistQuerySchema = SpotifyCardQuerySchema.extend({
  /** ID o URL de la playlist (open.spotify.com/playlist/…) */
  id: requiredString()
    .trim()
    .transform(extractPlaylistId)
    .pipe(z.string().regex(/^[A-Za-z0-9]{22}$/, 'Invalid Spotify playlist ID')),
  count: z.coerce.number().int().min(1).max(10).default(5),
  order: z.enum(['recent', 'playlist']).default('recent'),
});
