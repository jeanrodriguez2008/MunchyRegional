import { z } from 'zod';

export const supplierInvoiceLineSchema = z.object({
  oc: z.string().trim().min(1, 'La O/C es obligatoria').max(60),
  productId: z.string().min(1, 'Selecciona un producto'),
  unit: z.string().min(1),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  amount: z.coerce.number().positive('El monto debe ser mayor que cero'),
});

export const supplierInvoiceSchema = z.object({
  supplier: z.string().max(80).optional(),
  number: z.string().trim().min(1, 'El número de factura es obligatorio').max(60),
  date: z.string().min(1, 'La fecha es obligatoria'),
  periodFrom: z.string().optional(),
  periodTo: z.string().optional(),
  notes: z.string().max(500).optional(),
  lines: z.array(supplierInvoiceLineSchema).min(1, 'Agrega al menos una línea a la factura'),
});

export type SupplierInvoiceFormValues = z.infer<typeof supplierInvoiceSchema>;
export type SupplierInvoiceLineFormValues = z.infer<typeof supplierInvoiceLineSchema>;
