import { z } from 'zod';
import { toUtcDate } from '../../../shared/application/date';

const dateInput = z.union([z.string(), z.date()]).transform((value) => toUtcDate(value));

export const createInvoiceSchema = z.object({
  date: dateInput,
  productId: z.string().min(1, 'Selecciona un producto'),
  unit: z.string().trim().max(10).optional().default('MANGA'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  client: z.string().trim().max(200).optional().nullable(),
  docNumber: z.string().trim().max(80).optional().nullable(),
  transferNumber: z.string().trim().max(80).optional().nullable(),
  route: z.string().trim().max(80).optional().nullable(),
  warehouseId: z.string().optional().nullable(),
  oc: z.string().trim().max(60).optional().nullable(),
  status: z.string().trim().max(40).optional().default('Contabilizado'),
  reason: z.string().trim().max(200).optional().nullable(),
});

export const listInvoicesSchema = z.object({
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

export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;
export type ListInvoicesDto = z.infer<typeof listInvoicesSchema>;

export const bulkDeleteInvoicesSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1).max(100),
});

export type BulkDeleteInvoicesDto = z.infer<typeof bulkDeleteInvoicesSchema>;
