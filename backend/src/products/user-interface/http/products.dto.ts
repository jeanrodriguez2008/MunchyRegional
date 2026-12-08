import { z } from 'zod';

export const createProductSchema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio').max(40),
  description: z.string().trim().min(1, 'La descripción es obligatoria').max(200),
  unitsPerBox: z.coerce.number().int().min(1, 'Debe ser mayor que cero'),
  mangasPerBox: z.coerce.number().int().min(1).default(1),
  unitsPerManga: z.coerce.number().int().min(1).default(1),
  displayUnit: z.string().trim().min(1).max(10).default('MANGA'),
  active: z.boolean().optional().default(true),
});

export const updateProductSchema = createProductSchema.partial();

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
