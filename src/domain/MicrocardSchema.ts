import { z } from 'zod';
import { CardOptionsSchema } from '@/domain/StatsSchema';

const points = z
  .string()
  .refine((value) => value.split(',').every((part) => part.trim().length > 0))
  .transform((value) => value.split(',').map(Number))
  .pipe(z.array(z.number().finite().min(0).max(100)).min(2).max(30));

export const MicrocardQuerySchema = CardOptionsSchema.extend({
  label: z.string().min(1).max(24),
  value: z.string().max(20).default(''),
  kind: z.enum(['bar', 'sparkline', 'progress']).default('bar'),
  points: points.optional(),
  percent: z.string().min(1).transform(Number).pipe(z.number().finite().min(0).max(100)).optional(),
}).refine((q) => (q.kind === 'progress' ? q.percent !== undefined : q.points !== undefined), {
  path: ['points'],
  message: 'Provide points or percent for this chart',
});
