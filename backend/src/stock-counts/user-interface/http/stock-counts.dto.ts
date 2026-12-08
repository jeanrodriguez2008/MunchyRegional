import { z } from 'zod';
import { toUtcDate } from '../../../shared/application/date';

export const createStockCountSchema = z.object({
  date: z.union([z.string(), z.date()]).transform((value) => toUtcDate(value)),
  label: z.string().trim().min(1, 'La etiqueta es obligatoria').max(120),
  notes: z.string().trim().max(300).optional().nullable(),
  lines: z
    .array(
      z.object({
        productId: z.string().min(1),
        warehouseId: z.string().min(1),
        quantity: z.coerce.number().min(0),
        unit: z.string().trim().max(10).optional().default('MANGA'),
      }),
    )
    .min(1, 'Agrega al menos una línea'),
});

export type CreateStockCountDto = z.infer<typeof createStockCountSchema>;
