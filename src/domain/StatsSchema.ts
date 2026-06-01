import { z } from 'zod';

export const ThemeSchema = z.enum(['dark', 'light', 'cyberpunk', 'glassmorphism']).default('glassmorphism');

export const CardTypeSchema = z.enum(['github-stats', 'github-streak', 'spotify-now-playing', 'spotify-top-tracks']);

export const StatsQuerySchema = z.object({
  username: z.string().min(1, 'Username is required'),
  type: CardTypeSchema,
  theme: ThemeSchema,
  show_icons: z.coerce.boolean().default(true),
  hide_border: z.coerce.boolean().default(false),
  bg_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color').optional(),
});

export type StatsQuery = z.infer<typeof StatsQuerySchema>;
export type Theme = z.infer<typeof ThemeSchema>;
export type CardType = z.infer<typeof CardTypeSchema>;
