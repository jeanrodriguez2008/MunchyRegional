import ExcelJS from 'exceljs';
import type { SummaryService } from '../../application/summary.service';

type SummaryPayload = Awaited<ReturnType<SummaryService['get']>>;

export async function buildSummaryWorkbook(summary: SummaryPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MunchyRegional · Conciliador de Inventario';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('RESUMEN', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  sheet.mergeCells('A1:M1');
  const title = sheet.getCell('A1');
  title.value = 'MUNCHYREGIONAL · CONCILIACIÓN DE INVENTARIO EN CONSIGNACIÓN';
  title.font = { bold: true, size: 16, color: { argb: 'FF111827' } };
  title.alignment = { vertical: 'middle' };

  sheet.mergeCells('A2:M2');
  const subtitle = sheet.getCell('A2');
  subtitle.value = summary.stockCount
    ? `Resumen consolidado · Inventario físico: ${summary.stockCount.label} (${formatDate(summary.stockCount.date)})`
    : 'Resumen consolidado · Sin toma de inventario físico cargada';
  subtitle.font = { size: 10, color: { argb: 'FF6B7280' } };

  sheet.mergeCells('A3:M3');
  const range = sheet.getCell('A3');
  range.value = `Movimientos del ${summary.range.from ?? 'inicio'} al ${summary.range.to ?? 'hoy'} · Inventario inicial: ${
    summary.openingStock ? summary.openingStock.label : 'sin cargar'
  } · Generado ${formatDate(summary.generatedAt)}`;
  range.font = { size: 10, color: { argb: 'FF6B7280' } };

  const headerRow = sheet.getRow(5);
  headerRow.values = [
    'CÓDIGO',
    'DESCRIPCIÓN DE ARTÍCULO',
    'INV. INICIAL (MANGAS)',
    'DESPACHADO (MANGAS)',
    'DEVOLUCIONES (MANGAS)',
    'FACTURACIÓN (MANGAS)',
    'INV. TEÓRICO (MANGAS)',
    'INV. FÍSICO (MANGAS)',
    'DIFERENCIA (MANGAS)',
    'UND / MANGA',
    'INV. FÍSICO (UND)',
    'DIFERENCIA (UND)',
    'ESTADO',
  ];
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1A1A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF6B1515' } },
      bottom: { style: 'thin', color: { argb: 'FF6B1515' } },
      left: { style: 'thin', color: { argb: 'FF6B1515' } },
      right: { style: 'thin', color: { argb: 'FF6B1515' } },
    };
  });
  headerRow.height = 42;

  summary.rows.forEach((row, index) => {
    const excelRow = sheet.addRow([
      row.code,
      row.description,
      Number(row.invInicialMangas.toFixed(2)),
      Number(row.despachadoMangas.toFixed(2)),
      Number(row.devolucionesMangas.toFixed(2)),
      Number(row.facturacionMangas.toFixed(2)),
      Number(row.inventarioTeoricoMangas.toFixed(2)),
      Number(row.inventarioFisicoMangas.toFixed(2)),
      Number(row.conciliacionMangas.toFixed(2)),
      row.unitsPerManga,
      row.inventarioFisico,
      row.conciliacion,
      row.conciliado ? 'CUADRADO' : 'DESCUADRE',
    ]);
    excelRow.getCell(13).font = {
      bold: true,
      color: { argb: row.conciliado ? 'FF047857' : 'FFB91C1C' },
    };
    if (!row.conciliado) {
      [9, 12].forEach((column) => {
        excelRow.getCell(column).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFEE2E2' },
        };
      });
    }
    if (index % 2 === 1) {
      [1, 2, 3, 4, 5, 6, 7, 8, 10, 11].forEach((column) => {
        excelRow.getCell(column).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF9FAFB' },
        };
      });
    }
  });

  const totalRow = sheet.addRow([
    'TOTAL',
    `${summary.totals.skus} SKU · ${summary.totals.descuadrados} descuadre(s)`,
    Number(summary.totals.invInicialMangas.toFixed(2)),
    Number(summary.totals.despachadoMangas.toFixed(2)),
    Number(summary.totals.devolucionesMangas.toFixed(2)),
    Number(summary.totals.facturacionMangas.toFixed(2)),
    Number(summary.totals.inventarioTeoricoMangas.toFixed(2)),
    Number(summary.totals.inventarioFisicoMangas.toFixed(2)),
    Number(summary.totals.conciliacionMangas.toFixed(2)),
    '',
    summary.totals.inventarioFisico,
    summary.totals.conciliacion,
    summary.totals.conciliacion === 0 ? 'CUADRADO' : 'DESCUADRE',
  ]);
  totalRow.font = { bold: true };
  totalRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFF7CC' },
  };

  sheet.getColumn(1).width = 14;
  sheet.getColumn(2).width = 48;
  [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].forEach((column) => {
    sheet.getColumn(column).width = 16;
  });
  [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach((column) => {
    sheet.getColumn(column).numFmt = '#,##0.00';
  });

  const warehouseSheet = workbook.addWorksheet('INVENTARIO POR ALMACÉN');
  warehouseSheet.addRow(['ALMACÉN', 'NOMBRE', 'UND EN INVENTARIO', 'LÍNEAS']);
  warehouseSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  warehouseSheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF8B1A1A' },
  };
  summary.warehouses.forEach((warehouse) => {
    warehouseSheet.addRow([
      warehouse.warehouseCode,
      warehouse.warehouseName,
      warehouse.units,
      warehouse.lines,
    ]);
  });
  warehouseSheet.getColumn(1).width = 20;
  warehouseSheet.getColumn(2).width = 34;
  warehouseSheet.getColumn(3).width = 18;
  warehouseSheet.getColumn(4).width = 10;

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleDateString('es-VE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}
