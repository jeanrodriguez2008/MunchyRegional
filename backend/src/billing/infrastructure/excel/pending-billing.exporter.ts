import ExcelJS from 'exceljs';
import type { BillingService } from '../../application/billing.service';

type PendingBillingPayload = Awaited<ReturnType<BillingService['pendingBilling']>>;

const HEADER_FILL = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF111827' } };
const HEADER_BORDER = {
  top: { style: 'thin' as const, color: { argb: 'FF374151' } },
  bottom: { style: 'thin' as const, color: { argb: 'FF374151' } },
  left: { style: 'thin' as const, color: { argb: 'FF374151' } },
  right: { style: 'thin' as const, color: { argb: 'FF374151' } },
};

/** Workbook del desglose «Saldo por facturar» con su total a facturar. */
export async function buildPendingBillingWorkbook(
  pending: PendingBillingPayload,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MunchyRegional · Conciliador de Inventario';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('SALDO POR FACTURAR', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  sheet.mergeCells('A1:I1');
  const title = sheet.getCell('A1');
  title.value = 'SALDO POR FACTURAR · MONTO ESTIMADO';
  title.font = { bold: true, size: 16, color: { argb: 'FF111827' } };
  title.alignment = { vertical: 'middle' };

  sheet.mergeCells('A2:I2');
  const subtitle = sheet.getCell('A2');
  subtitle.value =
    `${describeFilters(pending.filters)} · Precio de referencia: factura activa más reciente por producto`;
  subtitle.font = { size: 10, color: { argb: 'FF6B7280' } };

  sheet.mergeCells('A3:I3');
  const summary = sheet.getCell('A3');
  summary.value =
    `${pending.totals.lines} línea(s) · ${pending.totals.ocs} O/C · ` +
    `${pending.totals.products} producto(s) · ` +
    `saldo total: ${formatUnits(pending.totals.saldo)} UND · ` +
    `estimado: ${formatMoney(pending.totals.estimatedAmount)} · ` +
    `sin precio: ${formatUnits(pending.totals.unpricedSaldoUnits)} UND · ` +
    `generado ${formatDate(pending.generatedAt)}`;
  summary.font = { size: 10, color: { argb: 'FF6B7280' } };

  const headerRow = sheet.getRow(5);
  headerRow.values = [
    'O/C',
    'FECHA O/C',
    'CÓDIGO',
    'PRODUCTO',
    'VENDIDO (UND)',
    'FACTURADO (UND)',
    'SALDO POR FACTURAR (UND)',
    'PRECIO UNITARIO REF. (USD/UND)',
    'MONTO ESTIMADO (USD)',
  ];
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = HEADER_FILL;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = HEADER_BORDER;
  });
  headerRow.height = 32;

  pending.items.forEach((item, index) => {
    const row = sheet.addRow([
      item.oc,
      item.date ?? '',
      item.productCode,
      item.productDescription,
      item.vendido,
      item.facturado,
      item.saldo,
      item.unitPrice ?? '',
      item.estimatedAmount ?? '',
    ]);

    if (item.date) row.getCell(2).numFmt = 'dd/mm/yyyy';
    if (index % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
      });
    }
    row.getCell(7).font = { bold: true, color: { argb: 'FFB45309' } };
    row.getCell(9).font = { bold: true, color: { argb: 'FF047857' } };
  });

  const totalRow = sheet.addRow([
    'TOTAL A FACTURAR',
    '',
    '',
    `${pending.totals.lines} línea(s) en ${pending.totals.ocs} O/C`,
    pending.totals.vendido,
    pending.totals.facturado,
    pending.totals.saldo,
    '',
    pending.totals.estimatedAmount,
  ]);
  totalRow.font = { bold: true };
  totalRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFF7CC' },
  };
  totalRow.getCell(1).alignment = { horizontal: 'left' };
  totalRow.getCell(7).font = { bold: true, color: { argb: 'FFB45309' } };
  totalRow.getCell(9).font = { bold: true, color: { argb: 'FF047857' } };

  sheet.getColumn(1).width = 16;
  sheet.getColumn(2).width = 14;
  sheet.getColumn(3).width = 14;
  sheet.getColumn(4).width = 48;
  sheet.getColumn(5).width = 16;
  sheet.getColumn(6).width = 17;
  sheet.getColumn(7).width = 24;
  sheet.getColumn(8).width = 24;
  sheet.getColumn(9).width = 22;
  [5, 6, 7].forEach((column) => {
    sheet.getColumn(column).numFmt = '#,##0';
  });
  [8, 9].forEach((column) => {
    sheet.getColumn(column).numFmt = '$#,##0.0000';
  });
  sheet.getColumn(9).numFmt = '$#,##0.00';
  sheet.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5 + pending.items.length, column: 9 },
  };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function describeFilters(filters: PendingBillingPayload['filters']): string {
  const parts = [
    filters.oc ? `O/C: ${filters.oc}` : 'Todas las O/C',
    filters.estado ? `estado: ${filters.estado}` : null,
    filters.from || filters.to
      ? `fechas: ${filters.from ? formatDate(filters.from) : 'inicio'} a ${
          filters.to ? formatDate(filters.to) : 'hoy'
        }`
      : null,
  ].filter(Boolean);
  return `Detalle de unidades pendientes de facturar · ${parts.join(' · ')}`;
}

function formatUnits(value: number): string {
  return value.toLocaleString('es-VE', { maximumFractionDigits: 0 });
}

function formatMoney(value: number): string {
  return value.toLocaleString('es-VE', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleDateString('es-VE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}
