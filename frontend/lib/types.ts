export interface Product {
  id: string;
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
  displayUnit: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  kind: 'REGIONAL' | 'MUNCHY' | 'OTRO' | string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Entry {
  id: string;
  date: string;
  oc: string | null;
  productId: string;
  productCode: string;
  productDescription: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
  sourceWarehouseId: string | null;
  sourceWarehouseCode: string | null;
  targetWarehouseId: string | null;
  targetWarehouseCode: string | null;
  route: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  driver: string | null;
  notes: string | null;
  createdAt: string;
}

export interface Invoice {
  id: string;
  date: string;
  productId: string;
  productCode: string;
  productDescription: string;
  unit: string;
  quantity: number;
  totalUnits: number;
  client: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  route: string | null;
  warehouseId: string | null;
  warehouseCode: string | null;
  oc: string | null;
  status: string;
  reason: string | null;
  createdAt: string;
}

export interface ReturnLine {
  id: string;
  date: string;
  productId: string;
  productCode: string;
  productDescription: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
  sourceWarehouseId: string | null;
  sourceWarehouseCode: string | null;
  targetWarehouseId: string | null;
  targetWarehouseCode: string | null;
  route: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  driver: string | null;
  reason: string | null;
  createdAt: string;
}

export interface StockCountSummary {
  id: string;
  date: string;
  label: string;
  source: string;
  notes: string | null;
  createdAt: string;
  importBatchId: string | null;
  totalUnits: number;
  totalLines: number;
  totalWarehouses: number;
}

export interface StockCountLine {
  id: string;
  productId: string;
  productCode: string;
  productDescription: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export interface StockCountDetail extends StockCountSummary {
  lines: StockCountLine[];
}

export interface OpeningStockSummary {
  id: string;
  date: string;
  label: string;
  source: string;
  notes: string | null;
  createdAt: string;
  importBatchId: string | null;
  totalUnits: number;
  totalMangas: number;
  totalLines: number;
}

export interface OpeningStockLine {
  id: string;
  productId: string;
  productCode: string;
  productDescription: string;
  unitsPerManga: number;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export interface OpeningStockDetail extends OpeningStockSummary {
  lines: OpeningStockLine[];
}

export interface SummaryRow {
  productId: string;
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
  invInicial: number;
  despachado: number;
  devoluciones: number;
  facturacion: number;
  inventarioFisico: number;
  inventarioTeorico: number;
  conciliacion: number;
  invInicialMangas: number;
  despachadoMangas: number;
  devolucionesMangas: number;
  facturacionMangas: number;
  inventarioFisicoMangas: number;
  inventarioTeoricoMangas: number;
  conciliacionMangas: number;
  inventarioCajas: number;
  conciliado: boolean;
}

export interface SummaryTotals {
  invInicial: number;
  despachado: number;
  devoluciones: number;
  facturacion: number;
  inventarioFisico: number;
  inventarioTeorico: number;
  conciliacion: number;
  invInicialMangas: number;
  despachadoMangas: number;
  devolucionesMangas: number;
  facturacionMangas: number;
  inventarioFisicoMangas: number;
  inventarioTeoricoMangas: number;
  conciliacionMangas: number;
  inventarioCajas: number;
  skus: number;
  skusConMovimiento: number;
  descuadrados: number;
}

export interface WarehouseStock {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  units: number;
  lines: number;
}

export interface SummaryResponse {
  range: { from: string | null; to: string | null };
  openingStock: {
    id: string;
    date: string;
    label: string;
    totalUnits: number;
    totalMangas: number;
    totalLines: number;
  } | null;
  stockCount: {
    id: string;
    date: string;
    label: string;
    totalUnits: number;
    totalLines: number;
    totalWarehouses: number;
  } | null;
  rows: SummaryRow[];
  totals: SummaryTotals;
  warehouses: WarehouseStock[];
  generatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type ImportType =
  | 'ENTRIES'
  | 'INVOICES'
  | 'RETURNS'
  | 'STOCK_COUNTS'
  | 'OPENING_STOCKS'
  | 'SUPPLIER_INVOICES';

export interface PreviewColumn {
  key: string;
  label: string;
}

export interface ImportPreviewRow {
  rowNumber: number;
  status: 'VALID' | 'ERROR';
  values: Record<string, string | number | null>;
  errors: { field: string; message: string }[];
}

export interface ImportPreview {
  batchId: string;
  type: ImportType;
  typeLabel: string;
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  columns: PreviewColumn[];
  rows: ImportPreviewRow[];
  truncated: boolean;
}

export interface ImportBatch {
  id: string;
  type: ImportType;
  typeLabel: string;
  fileName: string;
  status: 'VALIDATED' | 'COMMITTED' | 'DISCARDED';
  totalRows: number;
  validRows: number;
  errorRows: number;
  createdAt: string;
  committedAt: string | null;
}

export interface ImportBatchDetail extends ImportBatch {
  preview: { columns: PreviewColumn[]; rows: ImportPreviewRow[] };
  errors: { rowNumber: number; errors: { field: string; message: string }[] }[];
}

// ---------------------------------------------------------------------------
// Corte de facturación (consignación Munchy ↔ Regional)
// ---------------------------------------------------------------------------

export interface SupplierInvoiceLine {
  id: string;
  oc: string;
  productId: string;
  productCode: string;
  productDescription: string;
  quantity: number;
  unit: string;
  rawQuantity: number;
  amount: number;
}

export interface SupplierInvoice {
  id: string;
  supplier: string;
  number: string;
  date: string;
  periodFrom: string | null;
  periodTo: string | null;
  status: string;
  notes: string | null;
  annulReason: string | null;
  annulledAt: string | null;
  annulledBy: string | null;
  createdAt: string;
  updatedAt: string;
  lines: SupplierInvoiceLine[];
}

export type OcEstado = 'SIN_VENTA' | 'CUADRADA' | 'PENDIENTE' | 'EXCEDIDA';

export interface OcProductDetail {
  productId: string;
  productCode: string;
  productDescription: string;
  entradas: number;
  vendido: number;
  facturado: number;
  saldo: number;
  unitPrice: number | null;
  estimatedAmount: number | null;
}

export interface OcInvoiceRef {
  invoiceId: string;
  number: string;
  date: string;
  units: number;
  amount: number;
}

export interface OcSaleRef {
  saleId: string;
  date: string;
  productId: string;
  productCode: string;
  productDescription: string;
  units: number;
  source: 'MANUAL' | 'FIFO';
}

export interface OcReconciliationRow {
  oc: string;
  date: string | null;
  entradas: number;
  vendido: number;
  facturado: number;
  facturadoMonto: number;
  saldo: number;
  porVender: number;
  estimatedAmount: number;
  unpricedSaldoUnits: number;
  estado: OcEstado;
  invoices: OcInvoiceRef[];
  products: OcProductDetail[];
  sales: OcSaleRef[];
}

export interface ReconciliationTotals {
  ocs: number;
  entradas: number;
  vendido: number;
  facturado: number;
  facturadoMonto: number;
  saldo: number;
  porVender: number;
  estimatedAmount: number;
  unpricedSaldoUnits: number;
  cuadradas: number;
  pendientes: number;
  excedidas: number;
  sinVenta: number;
}

export interface UnassignedSale {
  saleId: string;
  date: string;
  productId: string;
  productCode: string;
  productDescription: string;
  units: number;
}

export interface ReconciliationResponse {
  rows: OcReconciliationRow[];
  totals: ReconciliationTotals;
  unassignedSales: UnassignedSale[];
  entriesWithoutOcUnits: number;
}

export interface PendingBillingItem {
  oc: string;
  date: string | null;
  productId: string;
  productCode: string;
  productDescription: string;
  vendido: number;
  facturado: number;
  saldo: number;
  unitPrice: number | null;
  estimatedAmount: number | null;
}

export interface PendingBillingResponse {
  items: PendingBillingItem[];
  totals: {
    lines: number;
    ocs: number;
    products: number;
    vendido: number;
    facturado: number;
    saldo: number;
    estimatedAmount: number;
    unpricedSaldoUnits: number;
  };
  filters: {
    oc: string | null;
    estado: string | null;
    from: string | null;
    to: string | null;
  };
  generatedAt: string;
}
