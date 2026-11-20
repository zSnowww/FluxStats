import { z } from 'zod';
import { DEFAULT_THEME, THEME_NAMES } from '@/themes';

// z.coerce.boolean() trata "false" como true; los query params necesitan esto.
const queryBoolean = (fallback: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === 'true' || v === '1' || v === ''));

const hexColor = z
  .string()
  .regex(/^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/, 'Must be a valid hex color')
  .transform((v) => (v.startsWith('#') ? v : `#${v}`));

export const ThemeNameSchema = z
  .enum(THEME_NAMES, { errorMap: () => ({ message: 'Unknown theme' }) })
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

const username = z
  .string()
  .min(1, 'Username is required')
  .max(39)
  .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, 'Invalid GitHub username');

export const GitHubStatsQuerySchema = CardOptionsSchema.extend({ username });

export const LanguagesQuerySchema = CardOptionsSchema.extend({
  username,
  langs_count: z.coerce.number().int().min(1).max(10).default(6),
  /** Lista separada por comas: `hide=html,css` */
  hide: z
    .string()
    .optional()
    .transform((v) =>
      v
        ? v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
    ),
  layout: z.enum(['bars', 'compact']).default('bars'),
  palette: z.enum(['theme', 'github']).default('theme'),
});

export const ContributionsQuerySchema = CardOptionsSchema.extend({
  username,
  type: z.enum(['calendar', 'activity']).default('calendar'),
});

export type CardOptions = z.infer<typeof CardOptionsSchema>;
export type GitHubStatsQuery = z.infer<typeof GitHubStatsQuerySchema>;
export type LanguagesQuery = z.infer<typeof LanguagesQuerySchema>;
export type ContributionsQuery = z.infer<typeof ContributionsQuerySchema>;
