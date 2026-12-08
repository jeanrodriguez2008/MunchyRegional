import type { Product, Warehouse } from '@/lib/types';

/** Misma regla de conversión que usa el backend. */
export function unitFactor(
  product: Product | undefined,
  unit: string,
): { factor: number; label: string } | null {
  if (!product) return null;
  const normalized = (unit || 'UND').trim().toUpperCase();
  if (['UND', 'UN', 'UNIDAD', 'UNIDADES'].includes(normalized)) {
    return { factor: 1, label: 'UND' };
  }
  if (['CAJA', 'CJA', 'BUL', 'BULTO'].includes(normalized)) {
    return { factor: product.unitsPerBox, label: 'CJA' };
  }
  if (
    ['EST', 'ESTUCHE', 'DISPLAY', 'MANGA', 'MANGAS'].includes(normalized) ||
    normalized === product.displayUnit?.toUpperCase()
  ) {
    if (!product.unitsPerManga) return null;
    return { factor: product.unitsPerManga, label: product.displayUnit || 'MANGA' };
  }
  return null;
}

/** Convierte la cantidad declarada a mangas. */
export function mangasFactor(
  product: Product | undefined,
  unit: string,
): { factor: number; label: string } | null {
  if (!product) return null;
  const normalized = (unit || 'MANGA').trim().toUpperCase();
  if (['CAJA', 'CJA', 'BUL', 'BULTO'].includes(normalized)) {
    return { factor: product.mangasPerBox, label: 'CJA' };
  }
  if (['UND', 'UN', 'UNIDAD', 'UNIDADES'].includes(normalized)) {
    return { factor: 1 / Math.max(1, product.unitsPerManga), label: 'UND' };
  }
  return { factor: 1, label: product.displayUnit || 'MANGA' };
}

export function productUnitOptions(product: Product | undefined) {
  const options = [{ value: 'MANGA', label: 'MANGA · mangas' }];
  if (product) {
    options.push({
      value: 'CJA',
      label: `CJA · ${product.mangasPerBox} mangas / ${product.unitsPerBox} und`,
    });
    options.push({
      value: 'UND',
      label: `UND · ${product.unitsPerManga} und por manga`,
    });
  }
  return options;
}

export function productLabel(product: Product | Warehouse) {
  if ('description' in product) {
    return `${product.code} · ${product.description}`;
  }
  return `${product.code} · ${product.name}`;
}
