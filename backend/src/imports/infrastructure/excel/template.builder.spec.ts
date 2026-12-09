import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildImportTemplate } from './template.builder';

const products = [
  {
    code: '410111305',
    description: 'Artículo de prueba',
    unitsPerBox: 144,
    mangasPerBox: 12,
    unitsPerManga: 12,
    displayUnit: 'MANGA',
  },
];

describe('buildImportTemplate', () => {
  it('fills supplier invoice descriptions from the selected product code', async () => {
    const buffer = await buildImportTemplate('SUPPLIER_INVOICES', products, []);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    const sheet = workbook.getWorksheet('PLANTILLA');
    expect(sheet?.getCell('E2').value).toMatchObject({
      formula: 'IFERROR(VLOOKUP(D2,\'CATALOGO\'!$A$4:$B$4,2,FALSE),"")',
    });
    expect(sheet?.getCell('E501').value).toMatchObject({
      formula: 'IFERROR(VLOOKUP(D501,\'CATALOGO\'!$A$4:$B$4,2,FALSE),"")',
    });
  });

  it('does not add lookup formulas to other template types', async () => {
    const buffer = await buildImportTemplate('ENTRIES', products, []);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(workbook.getWorksheet('PLANTILLA')?.getCell('E2').value).toBeNull();
  });

  it('omits the O/C column from entries and invoices templates', async () => {
    for (const type of ['ENTRIES', 'INVOICES'] as const) {
      const buffer = await buildImportTemplate(type, products, []);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

      const sheet = workbook.getWorksheet('PLANTILLA');
      const header: unknown[] = [];
      sheet?.getRow(1).eachCell((cell) => header.push(cell.value));
      expect(header).not.toContain('O/C');
    }
  });
});
