import { BusinessRuleError } from './errors';

export interface Packaging {
  unitsPerBox: number;
  unitsPerManga: number;
  displayUnit: string;
}

const UNIT_UND = ['UND', 'UN', 'UNIDAD', 'UNIDADES', 'U'];
const UNIT_BOX = ['CAJA', 'CAJAS', 'CJA', 'BUL', 'BULTO', 'BULTOS', 'BX'];
const UNIT_MANGA = ['EST', 'ESTUCHE', 'ESTUCHES', 'DISPLAY', 'MANGA', 'MANGAS'];

export interface ResolvedUnit {
  unit: string;
  factor: number;
}

/**
 * Convierte una unidad declarada (UND, MANGA, CJA...) al factor de unidades base.
 * El catálogo del producto define cuántas unidades trae una caja o una manga.
 */
export function resolveUnitFactor(unit: string | null | undefined, packaging: Packaging): ResolvedUnit {
  const normalized = (unit ?? 'UND').trim().toUpperCase();

  if (!normalized) return { unit: 'UND', factor: 1 };

  if (UNIT_UND.includes(normalized)) return { unit: 'UND', factor: 1 };

  if (UNIT_BOX.includes(normalized)) {
    if (!packaging.unitsPerBox || packaging.unitsPerBox < 1) {
      throw new BusinessRuleError('El producto no tiene unidades por caja configuradas.');
    }
    return { unit: 'CJA', factor: packaging.unitsPerBox };
  }

  const displayUnit = packaging.displayUnit?.trim().toUpperCase();
  if ((displayUnit && normalized === displayUnit) || UNIT_MANGA.includes(normalized)) {
    if (!packaging.unitsPerManga || packaging.unitsPerManga < 1) {
      throw new BusinessRuleError(
        'El producto no tiene unidades por manga configuradas. Usa UND o configura la equivalencia.',
      );
    }
    return { unit: displayUnit || 'MANGA', factor: packaging.unitsPerManga };
  }

  throw new BusinessRuleError(
    `Unidad "${unit}" no reconocida. Usa UND, CJA o MANGA.`,
  );
}

/** Convierte cajas a mangas usando la equivalencia del catálogo. */
export function boxesToMangas(boxes: number, mangasPerBox: number): number {
  return Math.round(boxes * Math.max(1, mangasPerBox));
}
