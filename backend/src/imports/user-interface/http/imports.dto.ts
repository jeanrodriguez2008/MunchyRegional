import { z } from 'zod';
import { parseQuery } from '../../../shared/infrastructure/http/parse-query';

export const listImportsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const importTypeLabel: Record<string, string> = {
  ENTRIES: 'entradas',
  INVOICES: 'salidas-facturacion',
  RETURNS: 'devoluciones',
  STOCK_COUNTS: 'inventario',
};

export { parseQuery };
