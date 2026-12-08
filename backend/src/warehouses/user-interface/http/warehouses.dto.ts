import { z } from 'zod';
import { WAREHOUSE_KINDS } from '../../domain/warehouse';

export const createWarehouseSchema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio').max(40),
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  kind: z.enum(WAREHOUSE_KINDS).default('OTRO'),
  active: z.boolean().optional().default(true),
});

export const updateWarehouseSchema = createWarehouseSchema.partial();

export type CreateWarehouseDto = z.infer<typeof createWarehouseSchema>;
export type UpdateWarehouseDto = z.infer<typeof updateWarehouseSchema>;
