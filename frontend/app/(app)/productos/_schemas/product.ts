import { z } from 'zod';

export const productSchema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio').max(40),
  description: z.string().trim().min(1, 'La descripción es obligatoria').max(200),
  unitsPerBox: z.coerce.number().int().min(1, 'Debe ser mayor que cero'),
  mangasPerBox: z.coerce.number().int().min(1, 'Debe ser mayor que cero'),
  unitsPerManga: z.coerce.number().int().min(1, 'Debe ser mayor que cero'),
  displayUnit: z.string().trim().min(1).max(10),
  active: z.boolean(),
});

export type ProductFormValues = z.infer<typeof productSchema>;
