export const IMPORT_TYPES = [
  'ENTRIES',
  'INVOICES',
  'RETURNS',
  'STOCK_COUNTS',
  'OPENING_STOCKS',
  'SUPPLIER_INVOICES',
] as const;
export type ImportType = (typeof IMPORT_TYPES)[number];

export const IMPORT_TYPE_LABELS: Record<ImportType, string> = {
  ENTRIES: 'Despachos / Entradas',
  INVOICES: 'Facturación Regional',
  RETURNS: 'Devoluciones',
  STOCK_COUNTS: 'Inventario físico',
  OPENING_STOCKS: 'Inventario inicial',
  SUPPLIER_INVOICES: 'Corte de Facturación',
};

export function isImportType(value: string): value is ImportType {
  return (IMPORT_TYPES as readonly string[]).includes(value);
}

export interface RawExcelRow {
  rowNumber: number;
  values: unknown[];
}

export interface ParsedExcel {
  headers: string[];
  rows: RawExcelRow[];
}

export interface CatalogProduct {
  id: string;
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
  displayUnit: string;
}

export interface CatalogWarehouse {
  id: string;
  code: string;
  name: string;
}

export interface ImportCatalogs {
  productsByCode: Map<string, CatalogProduct>;
  warehousesByCode: Map<string, CatalogWarehouse>;
}

export interface RowIssue {
  field: string;
  message: string;
}

export interface PreviewColumn {
  key: string;
  label: string;
}

export interface ImportPreviewRow {
  rowNumber: number;
  status: 'VALID' | 'ERROR';
  values: Record<string, string | number | null>;
  errors: RowIssue[];
}

export interface NormalizedEntryRow {
  date: string;
  oc: string | null;
  productId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
  sourceWarehouseId: string | null;
  targetWarehouseId: string | null;
  route: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  driver: string | null;
  notes: string | null;
}

export interface NormalizedInvoiceRow {
  date: string;
  productId: string;
  unit: string;
  quantity: number;
  totalUnits: number;
  client: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  route: string | null;
  warehouseId: string | null;
  status: string;
  reason: string | null;
}

export interface NormalizedReturnRow {
  date: string;
  productId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
  sourceWarehouseId: string | null;
  targetWarehouseId: string | null;
  route: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  driver: string | null;
  reason: string | null;
}

export interface NormalizedStockRow {
  date: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export interface NormalizedOpeningRow {
  date: string;
  productId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

/** Línea del corte de facturación de Munchy: una factura agrupa varias O/C. */
export interface NormalizedSupplierInvoiceRow {
  date: string;
  supplier: string;
  number: string;
  periodFrom: string | null;
  periodTo: string | null;
  oc: string;
  productId: string;
  quantity: number; // unidades normalizadas
  unit: string;
  rawQuantity: number;
  amount: number; // monto USD de la línea
}

export type NormalizedRow =
  | NormalizedEntryRow
  | NormalizedInvoiceRow
  | NormalizedReturnRow
  | NormalizedStockRow
  | NormalizedOpeningRow
  | NormalizedSupplierInvoiceRow;

export interface ParseImportResult {
  type: ImportType;
  columns: PreviewColumn[];
  rows: ImportPreviewRow[];
  normalizedRows: NormalizedRow[];
  totalRows: number;
  validRows: number;
  errorRows: number;
}
