import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../shared/domain/errors';
import { parseImport } from './import.parser';
import type { ImportCatalogs } from './import.types';

const catalogs: ImportCatalogs = {
  productsByCode: new Map([
    [
      '410111305',
      {
        id: 'p1',
        code: '410111305',
        description: 'KESITOS 25G 144 UND (12X12)',
        unitsPerBox: 144,
        mangasPerBox: 12,
        unitsPerManga: 12,
        displayUnit: 'MANGA',
      },
    ],
    [
      '430214114',
      {
        id: 'p2',
        code: '430214114',
        description: 'TOCINETIKAS ORIGINAL 40G 24 UND (4X6)',
        unitsPerBox: 24,
        mangasPerBox: 4,
        unitsPerManga: 6,
        displayUnit: 'MANGA',
      },
    ],
  ]),
  warehousesByCode: new Map([
    ['PT-REGIONA', { id: 'w1', code: 'PT-REGIONA', name: 'Depósito Regional' }],
    ['20-PT CCS', { id: 'w2', code: '20-PT CCS', name: 'Almacén Munchy Caracas' }],
  ]),
};

describe('parser de cargas masivas MunchyRegional', () => {
  it('convierte cajas despachadas a mangas y unidades', () => {
    const result = parseImport(
      'ENTRIES',
      {
        headers: [
          'FECHA',
          'CODIGO',
          'DESCRIPCION DE ARTICULO',
          'BUL/CJA',
          'ALMACEN DE SALIDA',
          'ALMACEN DESTINO',
          'RUTA',
          'N°. DOC',
          'N° TRF',
          'CHOFER',
        ],
        rows: [
          {
            rowNumber: 2,
            values: [
              '30/01/2026',
              '410111305',
              'KESITOS',
              2,
              '20-PT CCS',
              'PT-REGIONA',
              'C11-3001B',
              'NE002417',
              'TRF0000298474',
              'DOUGLAS GAUNA',
            ],
          },
        ],
      },
      catalogs,
    );

    expect(result.errorRows).toBe(0);
    expect(result.normalizedRows[0]).toMatchObject({
      productId: 'p1',
      quantity: 288,
      mangas: 24,
      unit: 'CJA',
      sourceWarehouseId: 'w2',
      targetWarehouseId: 'w1',
      docNumber: 'NE002417',
      transferNumber: 'TRF0000298474',
    });
  });

  it('interpreta la hoja FACTURACIÓN como mangas', () => {
    const result = parseImport(
      'INVOICES',
      {
        headers: [
          'FECHA',
          'CODIGO',
          'DESCRIPCION DE ARTICULO',
          'BUL/CJA',
          'ALMACEN DE SALIDA',
          'ALMACEN DESTINO',
          'N°. DOC',
          'N° TRF',
        ],
        rows: [
          {
            rowNumber: 2,
            values: ['05/02/2026', '410111305', 'KESITOS', 86, 'PT-REGIONA', 'FACT-REGIO', 'FACTURACION', 'TRF0000299357'],
          },
        ],
      },
      catalogs,
    );

    expect(result.errorRows).toBe(0);
    expect(result.normalizedRows[0]).toMatchObject({
      productId: 'p1',
      quantity: 86,
      totalUnits: 1032,
      unit: 'MANGA',
      warehouseId: 'w1',
      docNumber: 'FACTURACION',
      transferNumber: 'TRF0000299357',
    });
  });

  it('acepta la fecha serial de Excel', () => {
    const result = parseImport(
      'ENTRIES',
      {
        headers: ['FECHA', 'CODIGO', 'BUL/CJA'],
        rows: [{ rowNumber: 2, values: [46329, '410111305', 1] }],
      },
      catalogs,
    );
    expect(result.errorRows).toBe(0);
    expect(result.normalizedRows[0]).toMatchObject({ quantity: 144, mangas: 12 });
  });

  it('marca error si el producto no existe', () => {
    const result = parseImport(
      'ENTRIES',
      {
        headers: ['FECHA', 'CODIGO', 'BUL/CJA'],
        rows: [{ rowNumber: 2, values: ['03/11/2026', '999', 10] }],
      },
      catalogs,
    );
    expect(result.errorRows).toBe(1);
    expect(result.rows[0].errors[0].message).toContain('no existe');
  });

  it('convierte devoluciones en cajas a unidades y mangas', () => {
    const result = parseImport(
      'RETURNS',
      {
        headers: [
          'FECHA',
          'CODIGO',
          'DESCRIPCION DE ARTICULO',
          'BUL/CJA',
          'ALMACEN DE SALIDA',
          'ALMACEN DESTINO',
          'MOTIVO DEV',
        ],
        rows: [
          {
            rowNumber: 2,
            values: ['04/11/2026', '430214114', 'TOCINETIKAS', 3, 'PT-REGIONA', '20-PT CCS', 'PRODUCTO NO CODIFICADO'],
          },
        ],
      },
      catalogs,
    );
    expect(result.errorRows).toBe(0);
    expect(result.normalizedRows[0]).toMatchObject({
      quantity: 72,
      mangas: 12,
      unit: 'CJA',
      sourceWarehouseId: 'w1',
      targetWarehouseId: 'w2',
    });
  });

  it('carga el inventario inicial en mangas', () => {
    const result = parseImport(
      'OPENING_STOCKS',
      {
        headers: ['FECHA', 'CODIGO', 'DESCRIPCION DE ARTICULO', 'MANGAS INICIALES'],
        rows: [{ rowNumber: 2, values: ['27/01/2026', '410111305', 'KESITOS', 183] }],
      },
      catalogs,
    );
    expect(result.errorRows).toBe(0);
    expect(result.normalizedRows[0]).toMatchObject({
      quantity: 2196,
      mangas: 183,
      unit: 'MANGA',
    });
  });

  it('permite una toma de inventario sin fecha y usa PT-REGIONA por defecto', () => {
    const result = parseImport(
      'STOCK_COUNTS',
      {
        headers: ['CODIGO', 'MANGAS CONTADAS'],
        rows: [{ rowNumber: 2, values: ['410111305', 100] }],
      },
      catalogs,
    );
    expect(result.errorRows).toBe(0);
    expect(result.normalizedRows[0]).toMatchObject({
      quantity: 1200,
      mangas: 100,
      warehouseId: 'w1',
    });
  });

  it('exige las columnas mínimas de la plantilla', () => {
    expect(() =>
      parseImport(
        'STOCK_COUNTS',
        {
          headers: ['FECHA', 'CODIGO'],
          rows: [{ rowNumber: 2, values: ['03/11/2026', '410111305'] }],
        },
        catalogs,
      ),
    ).toThrow(BusinessRuleError);
  });
});
