import { z } from 'zod';
import { toUtcDate } from '../../../shared/application/date';

const dateInput = z.union([z.string(), z.date()]).transform((value) => toUtcDate(value));

/** Acepta vacío / null / undefined como "sin fecha". */
const optionalDate = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : value),
  dateInput.optional(),
);

const supplierInvoiceLineSchema = z.object({
  oc: z.string().trim().min(1, 'La O/C es obligatoria').max(60),
  productId: z.string().min(1, 'Selecciona un producto'),
  unit: z.string().trim().max(10).optional().default('UND'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  amount: z.coerce.number().positive('El monto debe ser mayor que cero'),
});

export const createSupplierInvoiceSchema = z.object({
  supplier: z.string().trim().max(80).optional().default('Munchy'),
  number: z.string().trim().min(1, 'El número de factura es obligatorio').max(60),
  date: dateInput,
  periodFrom: optionalDate,
  periodTo: optionalDate,
  notes: z.string().trim().max(500).optional().nullable(),
  lines: z
    .array(supplierInvoiceLineSchema)
    .min(1, 'Agrega al menos una línea a la factura'),
});

export const annulSupplierInvoiceSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Indica el motivo de la anulación (mínimo 5 caracteres).')
    .max(500, 'El motivo no puede superar 500 caracteres.'),
});

export const listSupplierInvoicesSchema = z.object({
  search: z.string().trim().max(100).optional(),
  from: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
  to: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
  status: z.enum(['ACTIVA', 'ANULADA']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export const reconciliationSchema = z.object({
  oc: z.string().trim().max(60).optional(),
  estado: z.enum(['SIN_VENTA', 'CUADRADA', 'PENDIENTE', 'EXCEDIDA']).optional(),
  from: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
  to: z
    .string()
    .optional()
    .transform((value) => (value ? toUtcDate(value) : undefined)),
});

export type CreateSupplierInvoiceDto = z.infer<typeof createSupplierInvoiceSchema>;
export type AnnulSupplierInvoiceDto = z.infer<typeof annulSupplierInvoiceSchema>;
export type ListSupplierInvoicesDto = z.infer<typeof listSupplierInvoicesSchema>;
export type ReconciliationDto = z.infer<typeof reconciliationSchema>;
