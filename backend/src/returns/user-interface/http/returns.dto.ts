import { z } from 'zod';
import { toUtcDate } from '../../../shared/application/date';

const dateInput = z.union([z.string(), z.date()]).transform((value) => toUtcDate(value));

export const createReturnSchema = z.object({
  date: dateInput,
  productId: z.string().min(1, 'Selecciona un producto'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  unit: z.string().trim().max(10).optional().default('CJA'),
  sourceWarehouseId: z.string().optional().nullable(),
  targetWarehouseId: z.string().optional().nullable(),
  route: z.string().trim().max(60).optional().nullable(),
  docNumber: z.string().trim().max(60).optional().nullable(),
  transferNumber: z.string().trim().max(60).optional().nullable(),
  driver: z.string().trim().max(120).optional().nullable(),
  reason: z.string().trim().max(200).optional().nullable(),
});

export const listReturnsSchema = z.object({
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

export type CreateReturnDto = z.infer<typeof createReturnSchema>;
export type ListReturnsDto = z.infer<typeof listReturnsSchema>;

export const bulkDeleteReturnsSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1).max(100),
});

export type BulkDeleteReturnsDto = z.infer<typeof bulkDeleteReturnsSchema>;
