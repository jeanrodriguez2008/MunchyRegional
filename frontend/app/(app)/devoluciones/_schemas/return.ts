import { z } from 'zod';

export const returnSchema = z.object({
  date: z.string().min(1, 'La fecha es obligatoria'),
  productId: z.string().min(1, 'Selecciona un producto'),
  unit: z.string().min(1),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  sourceWarehouseId: z.string().min(1, 'Indica el almacén de salida'),
  targetWarehouseId: z.string().optional(),
  transferNumber: z.string().max(60).optional(),
  driver: z.string().max(120).optional(),
  reason: z.string().max(200).optional(),
});

export type ReturnFormValues = z.infer<typeof returnSchema>;
