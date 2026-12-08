import { z } from 'zod';
import { toUtcDate } from '../../../shared/application/date';

const dateInput = z
  .union([z.string(), z.date()])
  .transform((value) => toUtcDate(value));

export const createEntrySchema = z.object({
  date: dateInput,
  oc: z.string().trim().max(60).optional().nullable(),
  productId: z.string().min(1, 'Selecciona un producto'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  unit: z.string().trim().max(10).optional().default('CJA'),
  sourceWarehouseId: z.string().trim().optional().nullable(),
  targetWarehouseId: z.string().trim().optional().nullable(),
  route: z.string().trim().max(60).optional().nullable(),
  docNumber: z.string().trim().max(60).optional().nullable(),
  transferNumber: z.string().trim().max(60).optional().nullable(),
  driver: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const listEntriesSchema = z.object({
  search: z.string().trim().max(100).optional(),
  productId: z.string().trim().min(1).optional(),
  from: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
  to: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(15),
});

export const bulkDeleteEntriesSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1).max(100),
});

export type CreateEntryDto = z.infer<typeof createEntrySchema>;
export type ListEntriesDto = z.infer<typeof listEntriesSchema>;
export type BulkDeleteEntriesDto = z.infer<typeof bulkDeleteEntriesSchema>;
