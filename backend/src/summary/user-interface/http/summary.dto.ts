import { z } from 'zod';
import { toUtcDate } from '../../../shared/application/date';

export const summaryQuerySchema = z.object({
  openingStockId: z.string().trim().optional(),
  stockCountId: z.string().trim().optional(),
  from: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
  to: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
});

export type SummaryQueryDto = z.infer<typeof summaryQuerySchema>;
