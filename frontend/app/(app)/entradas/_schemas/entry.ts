import { z } from 'zod';

export const entrySchema = z.object({
  date: z.string().min(1, 'La fecha es obligatoria'),
  oc: z.string().max(60).optional(),
  productId: z.string().min(1, 'Selecciona un producto'),
  unit: z.string().min(1),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor que cero'),
  notes: z.string().max(300).optional(),
});

export const entryBatchSchema = z.object({
  date: entrySchema.shape.date,
  oc: entrySchema.shape.oc,
  notes: entrySchema.shape.notes,
  items: z
    .array(entrySchema.pick({ productId: true, unit: true, quantity: true }))
    .min(1, 'Agrega al menos un artículo'),
});

export type EntryFormValues = z.infer<typeof entrySchema>;
