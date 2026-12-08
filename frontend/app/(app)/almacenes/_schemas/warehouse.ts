import { z } from 'zod';

export const warehouseSchema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio').max(40),
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  kind: z.enum(['REGIONAL', 'MUNCHY', 'OTRO']),
  active: z.boolean(),
});

export type WarehouseFormValues = z.infer<typeof warehouseSchema>;
