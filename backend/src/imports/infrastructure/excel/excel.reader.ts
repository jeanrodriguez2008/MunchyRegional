import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { BusinessRuleError } from '../../../shared/domain/errors';
import { normalizeHeader } from '../../domain/import.parser';
import type { ImportType, ParsedExcel, RawExcelRow } from '../../domain/import.types';

function cleanCellValue(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'object') {
    if ('result' in value) return cleanCellValue(value.result as ExcelJS.CellValue);
    if ('formula' in value || 'sharedFormula' in value) return null;
    if ('richText' in value) {
      return value.richText.map((part) => part.text).join('');
    }
    if ('text' in value && typeof value.text === 'string') return value.text;
    if ('error' in value) return null;
  }
  return value;
}

interface SheetInspection {
  sheet: ExcelJS.Worksheet;
  headerRowNumber: number;
  headers: string[];
}

function inspectSheet(sheet: ExcelJS.Worksheet): SheetInspection | null {
  const maxScan = Math.min(sheet.rowCount, 15);
  for (let rowNumber = 1; rowNumber <= maxScan; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const values: string[] = [];
    for (let column = 1; column <= Math.max(sheet.columnCount, 1); column += 1) {
      values.push(String(cleanCellValue(row.getCell(column).value) ?? '').trim());
    }
    const normalized = values.map(normalizeHeader);
    if (normalized.includes('CODIGO')) {
      return { sheet, headerRowNumber: rowNumber, headers: values };
    }
  }
  return null;
}

/** Reconoce la hoja correcta dentro de un libro con varias pestañas (como el Excel original). */
function matchesType(headers: string[], type: ImportType): boolean {
  const normalized = headers.map(normalizeHeader);
  const has = (token: string) => normalized.includes(normalizeHeader(token));

  switch (type) {
    case 'ENTRIES':
      // Hoja ENTRADAS/despachos: cajas + almacén de salida + chofer y sin motivo de devolución.
      return (
        (has('BUL/CJA') || has('ENTRADA')) &&
        has('ALMACEN DE SALIDA') &&
        has('CHOFER') &&
        !has('MOTIVO DEV')
      );
    case 'INVOICES':
      // Hoja FACTURACIÓN: mangas, N° TRF, sin chofer ni motivo de devolución.
      return (
        (has('CANT.') || has('BUL/CJA')) &&
        has('N° TRF') &&
        !has('CHOFER') &&
        !has('MOTIVO DEV')
      );
    case 'RETURNS':
      return has('MOTIVO DEV') && has('ALMACEN DE SALIDA');
    case 'STOCK_COUNTS':
      return has('CANTIDAD INV') || has('MANGAS CONTADAS');
    case 'OPENING_STOCKS':
      return (
        has('MANGAS INICIALES') ||
        has('INV INICIAL') ||
        (has('MANGAS') && !has('ALMACEN') && !has('BUL/CJA'))
      );
    case 'SUPPLIER_INVOICES':
      return has('N° FACTURA') && has('O/C') && has('MONTO');
  }
}

@Injectable()
export class ExcelReader {
  async read(buffer: Buffer, type: ImportType): Promise<ParsedExcel> {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    } catch {
      throw new BusinessRuleError(
        'No se pudo leer el archivo. Usa un Excel .xlsx generado desde la plantilla.',
      );
    }

    if (!workbook.worksheets.length) {
      throw new BusinessRuleError('El archivo no contiene hojas.');
    }

    const inspections = workbook.worksheets
      .map((sheet) => inspectSheet(sheet))
      .filter((inspection): inspection is SheetInspection => inspection !== null);

    if (!inspections.length) {
      throw new BusinessRuleError(
        'No se encontró la fila de encabezados. Debe incluir la columna CODIGO.',
      );
    }

    const chosen =
      inspections.find((inspection) => matchesType(inspection.headers, type)) ??
      inspections[0];

    const { sheet, headerRowNumber, headers } = chosen;
    const rows: RawExcelRow[] = [];
    const lastRow = Math.min(sheet.rowCount, 20_000);
    for (let rowNumber = headerRowNumber + 1; rowNumber <= lastRow; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const values: unknown[] = [];
      for (let column = 1; column <= headers.length; column += 1) {
        values.push(cleanCellValue(row.getCell(column).value));
      }
      const isEmpty = values.every(
        (value) => value === null || value === undefined || String(value).trim() === '',
      );
      if (!isEmpty) rows.push({ rowNumber, values });
    }

    return { headers, rows };
  }
}
