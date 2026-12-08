import { BusinessRuleError } from '../../shared/domain/errors';
import { excelSerialToDate, toUtcDate } from '../../shared/application/date';
import { resolveUnitFactor } from '../../shared/domain/units';
import type {
  CatalogProduct,
  CatalogWarehouse,
  ImportCatalogs,
  ImportPreviewRow,
  ImportType,
  NormalizedEntryRow,
  NormalizedInvoiceRow,
  NormalizedOpeningRow,
  NormalizedReturnRow,
  NormalizedRow,
  NormalizedStockRow,
  NormalizedSupplierInvoiceRow,
  ParsedExcel,
  ParseImportResult,
  PreviewColumn,
  RowIssue,
} from './import.types';

const FIELDS = {
  date: ['FECHA', 'DATE', 'FECHA MOVIMIENTO'],
  code: ['CODIGO', 'CÓDIGO', 'COD', 'CODIGO ARTICULO', 'CÓDIGO ARTÍCULO'],
  description: [
    'DESCRIPCION DE ARTICULO',
    'DESCRIPCIÓN DE ARTÍCULO',
    'DESCRIPCION',
    'DESCRIPCIÓN',
    'ARTICULO',
    'PRODUCTO',
  ],
  oc: ['O/C', 'OC', 'ORDEN DE COMPRA', 'ORDEN COMPRA'],
  boxes: ['BUL/CJA', 'BUL', 'CJA', 'CAJAS', 'BULTOS', 'ENTRADA', 'CANTIDAD RECIBIDA'],
  unit: ['U.M', 'UM', 'UNIDAD DE MEDIDA', 'UNIDAD', 'U M'],
  invoiceQty: ['CANT.', 'CANT', 'CANTIDAD'],
  client: ['CLIENTE', 'RAZON SOCIAL', 'RAZÓN SOCIAL'],
  doc: ['N°. DOC', 'N° DOC', 'N DOC', 'NRO DOC', 'NRO DOCUMENTO', 'DOCUMENTO', 'FACTURA', 'N° FACTURA'],
  warehouse: ['ALMACEN', 'ALMACÉN', 'ALMACEN ORIGEN', 'ALMACÉN ORIGEN'],
  status: ['ESTADO CONTABILIZACION', 'ESTADO CONTABILIZACIÓN', 'ESTADO'],
  reason: ['MOTIVO', 'MOTIVO DEV', 'MOTIVO DEVOLUCION', 'MOTIVO DEVOLUCIÓN'],
  sourceWarehouse: ['ALMACEN DE SALIDA', 'ALMACÉN DE SALIDA', 'ALMACEN SALIDA', 'ALMACÉN SALIDA'],
  targetWarehouse: ['ALMACEN DESTINO', 'ALMACÉN DESTINO', 'ALMACEN DE DESTINO'],
  transferNumber: ['N° TRF', 'N TRF', 'NRO TRF', 'TRANSFERENCIA', 'N° TRANSFERENCIA'],
  driver: ['CHOFER', 'CONDUCTOR'],
  route: ['RUTA', 'RUTA DE DESPACHO'],
  stockQty: ['CANTIDAD INV', 'MANGAS CONTADAS', 'MANGAS', 'MANGA', 'CANTIDAD'],
  openingQty: ['MANGAS INICIALES', 'INV INICIAL', 'INVENTARIO INICIAL', 'MANGAS', 'CANTIDAD'],
  invoiceNumber: ['N° FACTURA', 'N FACTURA', 'NRO FACTURA', 'NUM FACTURA', 'FACTURA MUNCHY'],
  amount: ['MONTO', 'IMPORTE', 'MONTO USD', 'TOTAL USD', 'VALOR USD'],
  periodFrom: ['PERIODO DESDE', 'FECHA DESDE', 'DESDE'],
  periodTo: ['PERIODO HASTA', 'FECHA HASTA', 'HASTA'],
  supplier: ['PROVEEDOR', 'MUNCHY'],
};

export const TYPE_COLUMNS: Record<ImportType, PreviewColumn[]> = {
  ENTRIES: [
    { key: 'fecha', label: 'Fecha' },
    { key: 'codigo', label: 'Código' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'cajas', label: 'Cajas' },
    { key: 'mangas', label: 'Mangas' },
    { key: 'totalUnidades', label: 'Total unds' },
    { key: 'almacenSalida', label: 'Almacén salida' },
    { key: 'almacenDestino', label: 'Almacén destino' },
    { key: 'ruta', label: 'Ruta' },
    { key: 'documento', label: 'N° Doc' },
    { key: 'transferencia', label: 'N° TRF' },
    { key: 'chofer', label: 'Chofer' },
  ],
  INVOICES: [
    { key: 'fecha', label: 'Fecha' },
    { key: 'codigo', label: 'Código' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'mangas', label: 'Mangas' },
    { key: 'totalUnidades', label: 'Total unds' },
    { key: 'documento', label: 'N° Doc' },
    { key: 'transferencia', label: 'N° TRF' },
    { key: 'ruta', label: 'Ruta' },
    { key: 'almacenDestino', label: 'Destino' },
  ],
  RETURNS: [
    { key: 'fecha', label: 'Fecha' },
    { key: 'codigo', label: 'Código' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'cajas', label: 'Cajas' },
    { key: 'mangas', label: 'Mangas' },
    { key: 'totalUnidades', label: 'Total unds' },
    { key: 'almacenSalida', label: 'Almacén salida' },
    { key: 'almacenDestino', label: 'Almacén destino' },
    { key: 'ruta', label: 'Ruta' },
    { key: 'documento', label: 'N° Doc' },
    { key: 'transferencia', label: 'N° TRF' },
    { key: 'chofer', label: 'Chofer' },
    { key: 'motivo', label: 'Motivo' },
  ],
  STOCK_COUNTS: [
    { key: 'fecha', label: 'Fecha' },
    { key: 'codigo', label: 'Código' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'mangas', label: 'Mangas' },
    { key: 'totalUnidades', label: 'Total unds' },
    { key: 'almacen', label: 'Almacén' },
  ],
  OPENING_STOCKS: [
    { key: 'fecha', label: 'Fecha' },
    { key: 'codigo', label: 'Código' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'mangas', label: 'Mangas' },
    { key: 'totalUnidades', label: 'Total unds' },
  ],
  SUPPLIER_INVOICES: [
    { key: 'fecha', label: 'Fecha' },
    { key: 'factura', label: 'N° Factura' },
    { key: 'oc', label: 'O/C' },
    { key: 'codigo', label: 'Código' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'cantidad', label: 'Cantidad' },
    { key: 'unidad', label: 'U.M' },
    { key: 'totalUnidades', label: 'Total unds' },
    { key: 'monto', label: 'Monto USD' },
    { key: 'periodo', label: 'Periodo' },
  ],
};

export function normalizeHeader(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9/ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCode(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(Math.trunc(value));
  const text = String(value).trim();
  return text.endsWith('.0') ? text.slice(0, -2) : text;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
}

function parseDateCell(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return toUtcDate(value);
  if (typeof value === 'number' && value > 20000 && value < 80000) {
    return excelSerialToDate(value);
  }
  const text = String(value).trim();
  if (!text) return null;
  // El Excel de Regional trae fechas como 27/07/026 (año incompleto).
  const shortYear = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,3})$/);
  if (shortYear) {
    const [, day, month, year] = shortYear;
    const normalized = String(2000 + Number(year.slice(-2)));
    try {
      return toUtcDate(`${normalized}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
    } catch {
      return null;
    }
  }
  try {
    return toUtcDate(text);
  } catch {
    return null;
  }
}

export function parseNumberCell(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  let text = String(value).trim().replace(/\s/g, '').replace(/[^\d.,-]/g, '');
  if (!text) return null;

  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      text = text.replace(/\./g, '').replace(',', '.');
    } else {
      text = text.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(text)) {
      text = text.replace(/,/g, '');
    } else {
      text = text.replace(',', '.');
    }
  }

  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function indexOf(headers: string[], aliases: string[]): number | null {
  for (const alias of aliases) {
    const index = headers.indexOf(normalizeHeader(alias));
    if (index >= 0) return index;
  }
  return null;
}

function valueAt(row: unknown[], index: number | null): unknown {
  if (index === null) return null;
  return row[index] ?? null;
}

function requireColumn(index: number | null, label: string): number {
  if (index === null) {
    throw new BusinessRuleError(
      `La plantilla no tiene la columna "${label}". Descarga la plantilla oficial y conserva los encabezados.`,
    );
  }
  return index;
}

function emptyRow(row: unknown[]): boolean {
  return row.every(
    (value) => value === null || value === undefined || String(value).trim() === '',
  );
}

function lookupProduct(catalogs: ImportCatalogs, code: string): CatalogProduct | null {
  return catalogs.productsByCode.get(code) ?? null;
}

const WAREHOUSE_ALIASES: Record<string, string> = {
  '20-PTBTO': '20-PT BTO',
  '20-PT-BTO': '20-PT BTO',
  '20-PT-CCS': '20-PT CCS',
  'GAL-MORII': 'GAL-MORIII',
};

function lookupWarehouse(
  catalogs: ImportCatalogs,
  code: string,
): CatalogWarehouse | null {
  if (!code) return null;
  const normalized = code.trim().toUpperCase();
  const canonical = WAREHOUSE_ALIASES[normalized] ?? normalized;
  return catalogs.warehousesByCode.get(canonical) ?? null;
}

function factorFor(
  product: CatalogProduct,
  unit: string,
  errors: RowIssue[],
): { unit: string; factor: number } {
  try {
    return resolveUnitFactor(unit, product);
  } catch (error) {
    errors.push({
      field: 'U.M',
      message: error instanceof Error ? error.message : 'Unidad no válida.',
    });
    return { unit: 'UND', factor: 1 };
  }
}

function mangasFor(
  product: CatalogProduct,
  unit: string,
  rawQuantity: number,
  quantity: number,
): number {
  const normalized = unit.toUpperCase();
  if (normalized === 'CJA') return Math.round(rawQuantity * Math.max(1, product.mangasPerBox));
  if (normalized === 'UND') return Math.round(quantity / Math.max(1, product.unitsPerManga));
  return Math.round(rawQuantity);
}

function validDate(
  value: unknown,
  errors: RowIssue[],
): Date | null {
  const date = parseDateCell(value);
  if (!date) {
    errors.push({ field: 'Fecha', message: 'La fecha está vacía o no es válida.' });
    return null;
  }
  const year = date.getUTCFullYear();
  if (year < 2000 || year > 2100) {
    errors.push({ field: 'Fecha', message: 'La fecha está fuera del rango esperado.' });
    return null;
  }
  return date;
}

function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function basePreview(
  date: Date | null,
  code: string,
  description: string,
): Record<string, string | number | null> {
  return {
    fecha: date ? date.toISOString().slice(0, 10) : '',
    codigo: code,
    descripcion: description,
  };
}

export function parseImport(
  type: ImportType,
  excel: ParsedExcel,
  catalogs: ImportCatalogs,
): ParseImportResult {
  const headers = excel.headers.map(normalizeHeader);
  const rows = excel.rows.filter((row) => !emptyRow(row.values));

  if (rows.length === 0) {
    throw new BusinessRuleError(
      'El archivo no contiene filas de datos. Revisa que llenaste la hoja de la plantilla.',
    );
  }

  switch (type) {
    case 'ENTRIES':
      return parseEntries(headers, rows, catalogs);
    case 'INVOICES':
      return parseInvoices(headers, rows, catalogs);
    case 'RETURNS':
      return parseReturns(headers, rows, catalogs);
    case 'STOCK_COUNTS':
      return parseStockCounts(headers, rows, catalogs);
    case 'OPENING_STOCKS':
      return parseOpeningStocks(headers, rows, catalogs);
    case 'SUPPLIER_INVOICES':
      return parseSupplierInvoices(headers, rows, catalogs);
  }
}

function parseEntries(
  headers: string[],
  rows: { rowNumber: number; values: unknown[] }[],
  catalogs: ImportCatalogs,
): ParseImportResult {
  const dateIdx = requireColumn(indexOf(headers, FIELDS.date), 'FECHA');
  const codeIdx = requireColumn(indexOf(headers, FIELDS.code), 'CODIGO');
  const boxesIdx = indexOf(headers, FIELDS.boxes);
  const qtyIdx = requireColumn(boxesIdx, 'BUL/CJA');
  const hasBoxesHeader = boxesIdx !== null && headers[boxesIdx] === normalizeHeader('BUL/CJA');
  const ocIdx = indexOf(headers, FIELDS.oc);
  const unitIdx = indexOf(headers, FIELDS.unit);
  const descIdx = indexOf(headers, FIELDS.description);
  const sourceIdx = indexOf(headers, FIELDS.sourceWarehouse);
  const targetIdx = indexOf(headers, FIELDS.targetWarehouse);
  const routeIdx = indexOf(headers, FIELDS.route);
  const docIdx = indexOf(headers, FIELDS.doc);
  const transferIdx = indexOf(headers, FIELDS.transferNumber);
  const driverIdx = indexOf(headers, FIELDS.driver);

  const previewRows: ImportPreviewRow[] = [];
  const normalizedRows: NormalizedEntryRow[] = [];

  for (const row of rows) {
    if (
      !normalizeCode(valueAt(row.values, codeIdx)) &&
      parseNumberCell(valueAt(row.values, qtyIdx)) === null
    ) {
      continue;
    }
    const errors: RowIssue[] = [];
    const date = validDate(valueAt(row.values, dateIdx), errors);
    const code = normalizeCode(valueAt(row.values, codeIdx));
    if (!code) errors.push({ field: 'Código', message: 'El código es obligatorio.' });

    const product = lookupProduct(catalogs, code);
    if (code && !product) {
      errors.push({ field: 'Código', message: `El producto ${code} no existe en el catálogo.` });
    }

    const rawQuantity = parseNumberCell(valueAt(row.values, qtyIdx));
    // Las líneas en cero no afectan la conciliación (el Excel también las suma).
    if (rawQuantity === 0) continue;
    if (rawQuantity === null || rawQuantity <= 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad debe ser mayor que cero.' });
    }

    const unitInput =
      cellText(valueAt(row.values, unitIdx)) || (hasBoxesHeader ? 'CJA' : 'UND');
    const { unit, factor } = product
      ? factorFor(product, unitInput, errors)
      : { unit: 'UND', factor: 1 };
    const quantity = rawQuantity && rawQuantity > 0 ? Math.round(rawQuantity * factor) : 0;
    const mangas =
      product && rawQuantity && rawQuantity > 0
        ? mangasFor(product, unit, rawQuantity, quantity)
        : 0;

    const sourceCode = cellText(valueAt(row.values, sourceIdx));
    const source = lookupWarehouse(catalogs, sourceCode);
    if (sourceCode && !source) {
      errors.push({
        field: 'Almacén salida',
        message: `El almacén ${sourceCode} no existe en el catálogo.`,
      });
    }
    const targetCode = cellText(valueAt(row.values, targetIdx));
    const target = lookupWarehouse(catalogs, targetCode);
    if (targetCode && !target) {
      errors.push({
        field: 'Almacén destino',
        message: `El almacén ${targetCode} no existe en el catálogo.`,
      });
    }

    const description =
      product?.description ?? (cellText(valueAt(row.values, descIdx)) || '');
    const preview = {
      ...basePreview(date, code, description),
      cajas: rawQuantity,
      mangas,
      totalUnidades: quantity,
      almacenSalida: source?.code ?? (sourceCode || null),
      almacenDestino: target?.code ?? (targetCode || null),
      ruta: cellText(valueAt(row.values, routeIdx)) || null,
      documento: cellText(valueAt(row.values, docIdx)) || null,
      transferencia: cellText(valueAt(row.values, transferIdx)) || null,
      chofer: cellText(valueAt(row.values, driverIdx)) || null,
    };
    previewRows.push({
      rowNumber: row.rowNumber,
      status: errors.length ? 'ERROR' : 'VALID',
      values: preview,
      errors,
    });

    if (!errors.length && product && date) {
      normalizedRows.push({
        date: date.toISOString().slice(0, 10),
        oc: cellText(valueAt(row.values, ocIdx)) || null,
        productId: product.id,
        quantity,
        mangas,
        unit,
        rawQuantity: rawQuantity as number,
        sourceWarehouseId: source?.id ?? null,
        targetWarehouseId: target?.id ?? null,
        route: cellText(valueAt(row.values, routeIdx)) || null,
        docNumber: cellText(valueAt(row.values, docIdx)) || null,
        transferNumber: cellText(valueAt(row.values, transferIdx)) || null,
        driver: cellText(valueAt(row.values, driverIdx)) || null,
        notes: null,
      });
    }
  }

  return finishPreview('ENTRIES', previewRows, normalizedRows);
}

function parseInvoices(
  headers: string[],
  rows: { rowNumber: number; values: unknown[] }[],
  catalogs: ImportCatalogs,
): ParseImportResult {
  const dateIdx = requireColumn(indexOf(headers, FIELDS.date), 'FECHA');
  const codeIdx = requireColumn(indexOf(headers, FIELDS.code), 'CODIGO');
  const invoiceQtyIdx = indexOf(headers, FIELDS.invoiceQty);
  const boxesIdx = indexOf(headers, FIELDS.boxes);
  const qtyIdx = requireColumn(invoiceQtyIdx ?? boxesIdx, 'CANT. / BUL/CJA');
  const hasInvoiceQty = invoiceQtyIdx !== null;
  const unitIdx = indexOf(headers, FIELDS.unit);
  const clientIdx = indexOf(headers, FIELDS.client);
  const docIdx = indexOf(headers, FIELDS.doc);
  const transferIdx = indexOf(headers, FIELDS.transferNumber);
  const routeIdx = indexOf(headers, FIELDS.route);
  const warehouseIdx = indexOf(headers, FIELDS.sourceWarehouse) ?? indexOf(headers, FIELDS.warehouse);
  const targetIdx = indexOf(headers, FIELDS.targetWarehouse);
  const statusIdx = indexOf(headers, FIELDS.status);
  const reasonIdx = indexOf(headers, FIELDS.reason);
  const descIdx = indexOf(headers, FIELDS.description);

  const previewRows: ImportPreviewRow[] = [];
  const normalizedRows: NormalizedInvoiceRow[] = [];

  for (const row of rows) {
    if (
      !normalizeCode(valueAt(row.values, codeIdx)) &&
      parseNumberCell(valueAt(row.values, qtyIdx)) === null
    ) {
      continue;
    }
    const errors: RowIssue[] = [];
    const date = validDate(valueAt(row.values, dateIdx), errors);
    const code = normalizeCode(valueAt(row.values, codeIdx));
    if (!code) errors.push({ field: 'Código', message: 'El código es obligatorio.' });

    const product = lookupProduct(catalogs, code);
    if (code && !product) {
      errors.push({ field: 'Código', message: `El producto ${code} no existe en el catálogo.` });
    }

    const rawQuantity = parseNumberCell(valueAt(row.values, qtyIdx));
    if (rawQuantity === null || rawQuantity <= 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad debe ser mayor que cero.' });
    }

    // En la hoja FACTURACIÓN de Regional la cantidad ya viene en mangas.
    const unitInput =
      cellText(valueAt(row.values, unitIdx)) || (hasInvoiceQty ? 'UND' : 'MANGA');
    const { unit, factor } = product
      ? factorFor(product, unitInput, errors)
      : { unit: 'UND', factor: 1 };
    const totalUnits = rawQuantity && rawQuantity > 0 ? Math.round(rawQuantity * factor) : 0;

    const warehouseCode = cellText(valueAt(row.values, warehouseIdx));
    const warehouse = lookupWarehouse(catalogs, warehouseCode);
    if (warehouseCode && !warehouse) {
      errors.push({
        field: 'Almacén',
        message: `El almacén ${warehouseCode} no existe en el catálogo.`,
      });
    }

    const targetCode = cellText(valueAt(row.values, targetIdx));
    const description =
      product?.description ?? (cellText(valueAt(row.values, descIdx)) || '');
    const status = cellText(valueAt(row.values, statusIdx)) || 'Contabilizado';
    const preview = {
      ...basePreview(date, code, description),
      mangas: rawQuantity,
      totalUnidades: totalUnits,
      documento: cellText(valueAt(row.values, docIdx)) || null,
      transferencia: cellText(valueAt(row.values, transferIdx)) || null,
      ruta: cellText(valueAt(row.values, routeIdx)) || null,
      almacenDestino: targetCode || null,
    };
    previewRows.push({
      rowNumber: row.rowNumber,
      status: errors.length ? 'ERROR' : 'VALID',
      values: preview,
      errors,
    });

    if (!errors.length && product && date) {
      normalizedRows.push({
        date: date.toISOString().slice(0, 10),
        productId: product.id,
        unit,
        quantity: rawQuantity as number,
        totalUnits,
        client: cellText(valueAt(row.values, clientIdx)) || targetCode || null,
        docNumber: cellText(valueAt(row.values, docIdx)) || null,
        transferNumber: cellText(valueAt(row.values, transferIdx)) || null,
        route: cellText(valueAt(row.values, routeIdx)) || null,
        warehouseId: warehouse?.id ?? null,
        status,
        reason: cellText(valueAt(row.values, reasonIdx)) || null,
      });
    }
  }

  return finishPreview('INVOICES', previewRows, normalizedRows);
}

function parseReturns(
  headers: string[],
  rows: { rowNumber: number; values: unknown[] }[],
  catalogs: ImportCatalogs,
): ParseImportResult {
  const dateIdx = requireColumn(indexOf(headers, FIELDS.date), 'FECHA');
  const codeIdx = requireColumn(indexOf(headers, FIELDS.code), 'CODIGO');
  const qtyIdx = requireColumn(indexOf(headers, FIELDS.boxes), 'BUL/CJA');
  const unitIdx = indexOf(headers, FIELDS.unit);
  const sourceIdx = indexOf(headers, FIELDS.sourceWarehouse);
  const targetIdx = indexOf(headers, FIELDS.targetWarehouse);
  const routeIdx = indexOf(headers, FIELDS.route);
  const docIdx = indexOf(headers, FIELDS.doc);
  const transferIdx = indexOf(headers, FIELDS.transferNumber);
  const driverIdx = indexOf(headers, FIELDS.driver);
  const reasonIdx = indexOf(headers, FIELDS.reason);
  const descIdx = indexOf(headers, FIELDS.description);

  const previewRows: ImportPreviewRow[] = [];
  const normalizedRows: NormalizedReturnRow[] = [];

  for (const row of rows) {
    if (
      !normalizeCode(valueAt(row.values, codeIdx)) &&
      parseNumberCell(valueAt(row.values, qtyIdx)) === null
    ) {
      continue;
    }
    const errors: RowIssue[] = [];
    const date = validDate(valueAt(row.values, dateIdx), errors);
    const code = normalizeCode(valueAt(row.values, codeIdx));
    if (!code) errors.push({ field: 'Código', message: 'El código es obligatorio.' });

    const product = lookupProduct(catalogs, code);
    if (code && !product) {
      errors.push({ field: 'Código', message: `El producto ${code} no existe en el catálogo.` });
    }

    const rawQuantity = parseNumberCell(valueAt(row.values, qtyIdx));
    if (rawQuantity === null || rawQuantity <= 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad debe ser mayor que cero.' });
    }

    const unitInput = cellText(valueAt(row.values, unitIdx)) || 'CJA';
    const { unit, factor } = product
      ? factorFor(product, unitInput, errors)
      : { unit: 'UND', factor: 1 };
    const quantity = rawQuantity && rawQuantity > 0 ? Math.round(rawQuantity * factor) : 0;
    const mangas =
      product && rawQuantity && rawQuantity > 0
        ? mangasFor(product, unit, rawQuantity, quantity)
        : 0;

    const sourceCode = cellText(valueAt(row.values, sourceIdx));
    const source = lookupWarehouse(catalogs, sourceCode);
    if (!sourceCode) {
      errors.push({ field: 'Almacén salida', message: 'El almacén de salida es obligatorio.' });
    } else if (!source) {
      errors.push({
        field: 'Almacén salida',
        message: `El almacén ${sourceCode} no existe en el catálogo.`,
      });
    }

    const targetCode = cellText(valueAt(row.values, targetIdx));
    const target = lookupWarehouse(catalogs, targetCode);
    if (targetCode && !target) {
      errors.push({
        field: 'Almacén destino',
        message: `El almacén ${targetCode} no existe en el catálogo.`,
      });
    }

    const description =
      product?.description ?? (cellText(valueAt(row.values, descIdx)) || '');
    const preview = {
      ...basePreview(date, code, description),
      cajas: rawQuantity,
      mangas,
      totalUnidades: quantity,
      almacenSalida: source?.code ?? (sourceCode || null),
      almacenDestino: target?.code ?? (targetCode || null),
      ruta: cellText(valueAt(row.values, routeIdx)) || null,
      documento: cellText(valueAt(row.values, docIdx)) || null,
      transferencia: cellText(valueAt(row.values, transferIdx)) || null,
      chofer: cellText(valueAt(row.values, driverIdx)) || null,
      motivo: cellText(valueAt(row.values, reasonIdx)) || null,
    };
    previewRows.push({
      rowNumber: row.rowNumber,
      status: errors.length ? 'ERROR' : 'VALID',
      values: preview,
      errors,
    });

    if (!errors.length && product && date) {
      normalizedRows.push({
        date: date.toISOString().slice(0, 10),
        productId: product.id,
        quantity,
        mangas,
        unit,
        rawQuantity: rawQuantity as number,
        sourceWarehouseId: source?.id ?? null,
        targetWarehouseId: target?.id ?? null,
        route: cellText(valueAt(row.values, routeIdx)) || null,
        docNumber: cellText(valueAt(row.values, docIdx)) || null,
        transferNumber: cellText(valueAt(row.values, transferIdx)) || null,
        driver: cellText(valueAt(row.values, driverIdx)) || null,
        reason: cellText(valueAt(row.values, reasonIdx)) || null,
      });
    }
  }

  return finishPreview('RETURNS', previewRows, normalizedRows);
}

function defaultRegionalWarehouse(catalogs: ImportCatalogs): CatalogWarehouse | null {
  return catalogs.warehousesByCode.get('PT-REGIONA') ?? null;
}

function parseStockCounts(
  headers: string[],
  rows: { rowNumber: number; values: unknown[] }[],
  catalogs: ImportCatalogs,
): ParseImportResult {
  const dateIdx = indexOf(headers, FIELDS.date);
  const codeIdx = requireColumn(indexOf(headers, FIELDS.code), 'CODIGO');
  const qtyIdx = requireColumn(indexOf(headers, FIELDS.stockQty), 'MANGAS');
  const warehouseIdx = indexOf(headers, FIELDS.warehouse);
  const unitIdx = indexOf(headers, FIELDS.unit);
  const descIdx = indexOf(headers, FIELDS.description);
  const hasMangasHeader = ['MANGAS', 'MANGAS CONTADAS'].some(
    (label) => headers.includes(normalizeHeader(label)),
  );

  const previewRows: ImportPreviewRow[] = [];
  const normalizedRows: NormalizedStockRow[] = [];

  for (const row of rows) {
    if (
      !normalizeCode(valueAt(row.values, codeIdx)) &&
      parseNumberCell(valueAt(row.values, qtyIdx)) === null
    ) {
      continue;
    }
    const errors: RowIssue[] = [];
    const rawDate = valueAt(row.values, dateIdx);
    const hasDate =
      rawDate !== null && rawDate !== undefined && String(rawDate).trim() !== '';
    const date = hasDate ? validDate(rawDate, errors) : todayUtc();
    const code = normalizeCode(valueAt(row.values, codeIdx));
    if (!code) errors.push({ field: 'Código', message: 'El código es obligatorio.' });

    const product = lookupProduct(catalogs, code);
    if (code && !product) {
      errors.push({ field: 'Código', message: `El producto ${code} no existe en el catálogo.` });
    }

    const rawQuantity = parseNumberCell(valueAt(row.values, qtyIdx));
    if (rawQuantity === null || rawQuantity < 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad debe ser cero o mayor.' });
    }

    const unitInput = cellText(valueAt(row.values, unitIdx)) || (hasMangasHeader ? 'MANGA' : 'UND');
    const { unit, factor } = product
      ? factorFor(product, unitInput, errors)
      : { unit: 'UND', factor: 1 };
    const quantity =
      rawQuantity !== null && rawQuantity >= 0 ? Math.round(rawQuantity * factor) : 0;
    const mangas =
      product && rawQuantity !== null && rawQuantity >= 0
        ? mangasFor(product, unit, rawQuantity, quantity)
        : 0;

    const warehouseCode = cellText(valueAt(row.values, warehouseIdx));
    const warehouse = warehouseCode
      ? lookupWarehouse(catalogs, warehouseCode)
      : defaultRegionalWarehouse(catalogs);
    if (warehouseCode && !warehouse) {
      errors.push({
        field: 'Almacén',
        message: `El almacén ${warehouseCode} no existe en el catálogo.`,
      });
    }
    if (!warehouse) {
      errors.push({
        field: 'Almacén',
        message: 'No existe el almacén PT-REGIONA en el catálogo.',
      });
    }

    const description =
      product?.description ?? (cellText(valueAt(row.values, descIdx)) || '');
    const preview = {
      ...basePreview(date, code, description),
      mangas,
      totalUnidades: quantity,
      almacen: warehouse?.code ?? (warehouseCode || null),
    };
    previewRows.push({
      rowNumber: row.rowNumber,
      status: errors.length ? 'ERROR' : 'VALID',
      values: preview,
      errors,
    });

    if (!errors.length && product && warehouse && date) {
      normalizedRows.push({
        date: date.toISOString().slice(0, 10),
        productId: product.id,
        warehouseId: warehouse.id,
        quantity,
        mangas,
        unit,
        rawQuantity: rawQuantity as number,
      });
    }
  }

  return finishPreview('STOCK_COUNTS', previewRows, normalizedRows);
}

function parseOpeningStocks(
  headers: string[],
  rows: { rowNumber: number; values: unknown[] }[],
  catalogs: ImportCatalogs,
): ParseImportResult {
  const dateIdx = indexOf(headers, FIELDS.date);
  const codeIdx = requireColumn(indexOf(headers, FIELDS.code), 'CODIGO');
  const qtyIdx = requireColumn(indexOf(headers, FIELDS.openingQty), 'MANGAS INICIALES');
  const unitIdx = indexOf(headers, FIELDS.unit);
  const descIdx = indexOf(headers, FIELDS.description);
  const hasMangasHeader = headers.includes(normalizeHeader('MANGAS')) ||
    headers.includes(normalizeHeader('MANGAS INICIALES'));

  const previewRows: ImportPreviewRow[] = [];
  const normalizedRows: NormalizedOpeningRow[] = [];

  for (const row of rows) {
    if (
      !normalizeCode(valueAt(row.values, codeIdx)) &&
      parseNumberCell(valueAt(row.values, qtyIdx)) === null
    ) {
      continue;
    }
    const errors: RowIssue[] = [];
    const rawDate = valueAt(row.values, dateIdx);
    const hasDate =
      rawDate !== null && rawDate !== undefined && String(rawDate).trim() !== '';
    const date = hasDate ? validDate(rawDate, errors) : todayUtc();
    const code = normalizeCode(valueAt(row.values, codeIdx));
    if (!code) errors.push({ field: 'Código', message: 'El código es obligatorio.' });

    const product = lookupProduct(catalogs, code);
    if (code && !product) {
      errors.push({ field: 'Código', message: `El producto ${code} no existe en el catálogo.` });
    }

    const rawQuantity = parseNumberCell(valueAt(row.values, qtyIdx));
    // Filas de nota al pie de la Hoja7 ("INVENTARIO INICIAL", "MARTES 27/01/2026").
    if (rawQuantity === null && !/^\d+$/.test(code)) continue;
    if (rawQuantity === null || rawQuantity < 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad debe ser cero o mayor.' });
    }

    const unitInput = cellText(valueAt(row.values, unitIdx)) || (hasMangasHeader ? 'MANGA' : 'UND');
    const { unit, factor } = product
      ? factorFor(product, unitInput, errors)
      : { unit: 'UND', factor: 1 };
    const quantity =
      rawQuantity !== null && rawQuantity >= 0 ? Math.round(rawQuantity * factor) : 0;
    const mangas =
      product && rawQuantity !== null && rawQuantity >= 0
        ? mangasFor(product, unit, rawQuantity, quantity)
        : 0;

    const description =
      product?.description ?? (cellText(valueAt(row.values, descIdx)) || '');
    const preview = {
      ...basePreview(date, code, description),
      mangas,
      totalUnidades: quantity,
    };
    previewRows.push({
      rowNumber: row.rowNumber,
      status: errors.length ? 'ERROR' : 'VALID',
      values: preview,
      errors,
    });

    if (!errors.length && product && date) {
      normalizedRows.push({
        date: date.toISOString().slice(0, 10),
        productId: product.id,
        quantity,
        mangas,
        unit,
        rawQuantity: rawQuantity as number,
      });
    }
  }

  return finishPreview('OPENING_STOCKS', previewRows, normalizedRows);
}

function optionalPeriodDate(value: unknown, label: string, errors: RowIssue[]): Date | null {
  if (value === null || value === undefined || cellText(value) === '') return null;
  const date = parseDateCell(value);
  if (!date) {
    errors.push({ field: label, message: `El ${label.toLowerCase()} no es una fecha válida.` });
    return null;
  }
  return date;
}

function formatPeriod(from: Date | null, to: Date | null): string | null {
  if (!from && !to) return null;
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  if (from && to) return `${iso(from)} al ${iso(to)}`;
  if (from) return `desde ${iso(from)}`;
  if (to) return `hasta ${iso(to)}`;
  return null;
}

/** Corte de facturación: factura de Munchy con líneas por producto y por O/C. */
function parseSupplierInvoices(
  headers: string[],
  rows: { rowNumber: number; values: unknown[] }[],
  catalogs: ImportCatalogs,
): ParseImportResult {
  const dateIdx = requireColumn(indexOf(headers, FIELDS.date), 'FECHA');
  const numberIdx = requireColumn(indexOf(headers, FIELDS.invoiceNumber), 'N° FACTURA');
  const ocIdx = requireColumn(indexOf(headers, FIELDS.oc), 'O/C');
  const codeIdx = requireColumn(indexOf(headers, FIELDS.code), 'CODIGO');
  const qtyIdx = requireColumn(indexOf(headers, FIELDS.invoiceQty), 'CANT.');
  const amountIdx = requireColumn(indexOf(headers, FIELDS.amount), 'MONTO');
  const unitIdx = indexOf(headers, FIELDS.unit);
  const descIdx = indexOf(headers, FIELDS.description);
  const supplierIdx = indexOf(headers, FIELDS.supplier);
  const periodFromIdx = indexOf(headers, FIELDS.periodFrom);
  const periodToIdx = indexOf(headers, FIELDS.periodTo);

  const previewRows: ImportPreviewRow[] = [];
  const normalizedRows: NormalizedSupplierInvoiceRow[] = [];

  for (const row of rows) {
    const number = cellText(valueAt(row.values, numberIdx));
    const oc = cellText(valueAt(row.values, ocIdx));
    const code = normalizeCode(valueAt(row.values, codeIdx));
    const rawQuantity = parseNumberCell(valueAt(row.values, qtyIdx));
    const rawAmount = parseNumberCell(valueAt(row.values, amountIdx));
    if (!number && !oc && !code && rawQuantity === null && rawAmount === null) continue;

    const errors: RowIssue[] = [];
    const date = validDate(valueAt(row.values, dateIdx), errors);

    if (!number) {
      errors.push({ field: 'N° Factura', message: 'El número de factura es obligatorio.' });
    }
    if (!oc) {
      errors.push({ field: 'O/C', message: 'La O/C es obligatoria: cada línea debe indicar la orden de compra.' });
    }
    if (!code) errors.push({ field: 'Código', message: 'El código es obligatorio.' });

    const product = lookupProduct(catalogs, code);
    if (code && !product) {
      errors.push({ field: 'Código', message: `El producto ${code} no existe en el catálogo.` });
    }

    if (rawQuantity === null || rawQuantity <= 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad debe ser mayor que cero.' });
    }

    const unitInput = cellText(valueAt(row.values, unitIdx)) || 'UND';
    const { unit, factor } = product
      ? factorFor(product, unitInput, errors)
      : { unit: 'UND', factor: 1 };
    const quantity = rawQuantity && rawQuantity > 0 ? Math.round(rawQuantity * factor) : 0;
    if (rawQuantity && rawQuantity > 0 && quantity <= 0) {
      errors.push({ field: 'Cantidad', message: 'La cantidad en unidades debe ser mayor que cero.' });
    }

    if (rawAmount === null || rawAmount <= 0) {
      errors.push({ field: 'Monto', message: 'El monto debe ser mayor que cero.' });
    }
    const amount = rawAmount && rawAmount > 0 ? Math.round(rawAmount * 100) / 100 : 0;

    const periodFrom = optionalPeriodDate(valueAt(row.values, periodFromIdx), 'Periodo desde', errors);
    const periodTo = optionalPeriodDate(valueAt(row.values, periodToIdx), 'Periodo hasta', errors);
    if (periodFrom && periodTo && periodFrom > periodTo) {
      errors.push({ field: 'Periodo', message: 'El periodo inicial no puede ser posterior al final.' });
    }

    const description =
      product?.description ?? (cellText(valueAt(row.values, descIdx)) || '');
    const supplier = (cellText(valueAt(row.values, supplierIdx)) || 'MUNCHY').toUpperCase();

    const preview = {
      ...basePreview(date, code, description),
      factura: number || null,
      oc: oc || null,
      cantidad: rawQuantity,
      unidad: unit,
      totalUnidades: quantity,
      monto: amount || null,
      periodo: formatPeriod(periodFrom, periodTo),
    };
    previewRows.push({
      rowNumber: row.rowNumber,
      status: errors.length ? 'ERROR' : 'VALID',
      values: preview,
      errors,
    });

    if (!errors.length && product && date) {
      normalizedRows.push({
        date: date.toISOString().slice(0, 10),
        supplier,
        number,
        periodFrom: periodFrom ? periodFrom.toISOString().slice(0, 10) : null,
        periodTo: periodTo ? periodTo.toISOString().slice(0, 10) : null,
        oc,
        productId: product.id,
        quantity,
        unit,
        rawQuantity: rawQuantity as number,
        amount,
      });
    }
  }

  return finishPreview('SUPPLIER_INVOICES', previewRows, normalizedRows);
}

function finishPreview(
  type: ImportType,
  rows: ImportPreviewRow[],
  normalizedRows: NormalizedRow[],
): ParseImportResult {
  const errorRows = rows.filter((row) => row.errors.length > 0).length;
  return {
    type,
    columns: TYPE_COLUMNS[type],
    rows,
    normalizedRows,
    totalRows: rows.length,
    validRows: rows.length - errorRows,
    errorRows,
  };
}
