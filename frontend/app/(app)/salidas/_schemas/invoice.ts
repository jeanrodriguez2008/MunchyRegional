import { z } from 'zod';

export const invoiceSchema = z.object({
  date: z.string().min(1, 'La fecha es obligatoria'),
  productId: z.string().min(1, 'Selecciona un producto'),
  unit: z.string().min(1),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  client: z.string().max(200).optional(),
  docNumber: z.string().max(80).optional(),
  warehouseId: z.string().optional(),
  oc: z.string().max(60).optional(),
  status: z.string().max(40).optional(),
  reason: z.string().max(200).optional(),
});

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;
