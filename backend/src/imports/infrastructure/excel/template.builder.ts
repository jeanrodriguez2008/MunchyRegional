import ExcelJS from 'exceljs';
import type { ImportType } from '../../domain/import.types';
import { IMPORT_TYPE_LABELS } from '../../domain/import.types';

interface TemplateProduct {
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
  displayUnit: string;
}

interface TemplateWarehouse {
  code: string;
  name: string;
  kind: string;
}

interface TemplateColumn {
  header: string;
  width: number;
  kind: 'date' | 'text' | 'number' | 'code' | 'unit' | 'warehouse' | 'money';
}

const COLUMNS: Record<ImportType, TemplateColumn[]> = {
  ENTRIES: [
    { header: 'FECHA', width: 14, kind: 'date' },
    { header: 'CODIGO', width: 16, kind: 'code' },
    { header: 'DESCRIPCION DE ARTICULO', width: 48, kind: 'text' },
    { header: 'BUL/CJA', width: 12, kind: 'number' },
    { header: 'ALMACEN DE SALIDA', width: 20, kind: 'warehouse' },
    { header: 'ALMACEN DESTINO', width: 20, kind: 'warehouse' },
    { header: 'RUTA', width: 18, kind: 'text' },
    { header: 'N°. DOC', width: 18, kind: 'text' },
    { header: 'N° TRF', width: 18, kind: 'text' },
    { header: 'CHOFER', width: 26, kind: 'text' },
    { header: 'O/C', width: 16, kind: 'text' },
  ],
  INVOICES: [
    { header: 'FECHA', width: 14, kind: 'date' },
    { header: 'CODIGO', width: 16, kind: 'code' },
    { header: 'DESCRIPCION DE ARTICULO', width: 48, kind: 'text' },
    { header: 'MANGAS', width: 12, kind: 'number' },
    { header: 'ALMACEN DE SALIDA', width: 20, kind: 'warehouse' },
    { header: 'ALMACEN DESTINO', width: 20, kind: 'text' },
    { header: 'N°. DOC', width: 18, kind: 'text' },
    { header: 'N° TRF', width: 18, kind: 'text' },
    { header: 'RUTA', width: 18, kind: 'text' },
    { header: 'ESTADO CONTABILIZACION', width: 24, kind: 'text' },
  ],
  RETURNS: [
    { header: 'FECHA', width: 14, kind: 'date' },
    { header: 'CODIGO', width: 16, kind: 'code' },
    { header: 'DESCRIPCION DE ARTICULO', width: 48, kind: 'text' },
    { header: 'BUL/CJA', width: 12, kind: 'number' },
    { header: 'ALMACEN DE SALIDA', width: 20, kind: 'warehouse' },
    { header: 'ALMACEN DESTINO', width: 20, kind: 'warehouse' },
    { header: 'RUTA', width: 18, kind: 'text' },
    { header: 'N°. DOC', width: 18, kind: 'text' },
    { header: 'N° TRF', width: 18, kind: 'text' },
    { header: 'CHOFER', width: 26, kind: 'text' },
    { header: 'MOTIVO DEV', width: 28, kind: 'text' },
  ],
  STOCK_COUNTS: [
    { header: 'FECHA', width: 14, kind: 'date' },
    { header: 'CODIGO', width: 16, kind: 'code' },
    { header: 'DESCRIPCION DE ARTICULO', width: 48, kind: 'text' },
    { header: 'MANGAS CONTADAS', width: 16, kind: 'number' },
    { header: 'ALMACEN', width: 20, kind: 'warehouse' },
  ],
  OPENING_STOCKS: [
    { header: 'FECHA', width: 14, kind: 'date' },
    { header: 'CODIGO', width: 16, kind: 'code' },
    { header: 'DESCRIPCION DE ARTICULO', width: 48, kind: 'text' },
    { header: 'MANGAS INICIALES', width: 16, kind: 'number' },
  ],
  SUPPLIER_INVOICES: [
    { header: 'FECHA', width: 14, kind: 'date' },
    { header: 'N° FACTURA', width: 18, kind: 'text' },
    { header: 'O/C', width: 16, kind: 'text' },
    { header: 'CODIGO', width: 16, kind: 'code' },
    { header: 'DESCRIPCION DE ARTICULO', width: 48, kind: 'text' },
    { header: 'CANT.', width: 12, kind: 'number' },
    { header: 'U.M', width: 10, kind: 'unit' },
    { header: 'MONTO', width: 14, kind: 'money' },
    { header: 'PERIODO DESDE', width: 16, kind: 'date' },
    { header: 'PERIODO HASTA', width: 16, kind: 'date' },
  ],
};

const NOTES: Record<ImportType, string[]> = {
  ENTRIES: [
    'Carga los despachos de Munchy al depósito en consignación PT-REGIONA.',
    'La columna BUL/CJA se expresa en cajas; el sistema calcula mangas y unidades con el catálogo.',
    'La O/C es opcional y sirve para rastrear la orden de compra.',
  ],
  INVOICES: [
    'Carga el consumo/facturación de Regional. Cada fila resta inventario en consignación.',
    'La columna MANGAS se registra tal como aparece en la hoja FACTURACIÓN del Excel.',
    'El sistema calcula las unidades con las unidades por manga del catálogo.',
  ],
  RETURNS: [
    'Carga devoluciones de Regional hacia Munchy. En la conciliación RESTAN del inventario.',
    'Indica el almacén de salida (normalmente PT-REGIONA) y el almacén destino.',
    'La cantidad se expresa en cajas (BUL/CJA).',
  ],
  STOCK_COUNTS: [
    'Carga la toma física del inventario en PT-REGIONA. Esta foto se compara contra el inventario teórico.',
    'Cada fila es un producto en el depósito. Si repites producto y almacén, se suman las mangas.',
    'La fecha se toma de la fila con la fecha más reciente del archivo. Si no la indicas, se usa la fecha de la carga.',
  ],
  OPENING_STOCKS: [
    'Carga el inventario inicial de consignación (equivalente a la hoja Hoja7 del Excel).',
    'Cada fila es un producto con sus mangas iniciales. La toma más reciente es la que usa el resumen.',
    'Si no indicas fecha, se usa la fecha de la carga.',
  ],
  SUPPLIER_INVOICES: [
    'Corte de facturación: Munchy factura a Regional lo consumido en consignación.',
    'Cada fila es una línea de factura: N° FACTURA, O/C, producto, cantidad y MONTO en USD.',
    'Al seleccionar un CODIGO, la descripción del artículo se completa automáticamente desde el catálogo.',
    'Una factura puede cubrir varias O/C (repite el número en varias filas) y una O/C puede tener varias facturas.',
    'Las columnas de periodo son opcionales: sirven para indicar qué rango cubre el corte.',
  ],
};

export async function buildImportTemplate(
  type: ImportType,
  products: TemplateProduct[],
  warehouses: TemplateWarehouse[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MunchyRegional · Conciliador de Inventario';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('PLANTILLA', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  const columns = COLUMNS[type];

  sheet.columns = columns.map((column) => ({ width: column.width }));
  const header = sheet.getRow(1);
  header.values = columns.map((column) => column.header);
  header.height = 30;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111827' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF374151' } },
      bottom: { style: 'thin', color: { argb: 'FF374151' } },
      left: { style: 'thin', color: { argb: 'FF374151' } },
      right: { style: 'thin', color: { argb: 'FF374151' } },
    };
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  const lastDataRow = 501;
  for (let rowNumber = 2; rowNumber <= lastDataRow; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    row.height = 18;
    columns.forEach((column, index) => {
      const cell = row.getCell(index + 1);
      cell.border = {
        bottom: { style: 'hair', color: { argb: 'FFE5E7EB' } },
      };
      if (column.kind === 'date') cell.numFmt = 'dd/mm/yyyy';
      if (column.kind === 'number') cell.numFmt = '#,##0';
      if (column.kind === 'money') cell.numFmt = '$#,##0.00';
    });
  }

  const catalog = workbook.addWorksheet('CATALOGO');

  const productStart = 4;
  const productEnd = productStart + Math.max(products.length - 1, 0);
  catalog.getCell('A1').value = 'CATÁLOGO DE PRODUCTOS';
  catalog.getCell('A1').font = { bold: true, size: 13 };
  catalog.getRow(3).values = [
    'CODIGO',
    'DESCRIPCION',
    'UND / CAJA',
    'MANGAS / CAJA',
    'UND / MANGA',
  ];
  catalog.getRow(3).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  catalog.getRow(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111827' } };
  products.forEach((product, index) => {
    catalog.getRow(productStart + index).values = [
      product.code,
      product.description,
      product.unitsPerBox,
      product.mangasPerBox,
      product.unitsPerManga,
    ];
  });

  const warehouseHeaderRow = 3;
  const warehouseEnd = warehouseHeaderRow + Math.max(warehouses.length, 1);
  catalog.getCell('H1').value = 'CATÁLOGO DE ALMACENES';
  catalog.getCell('H1').font = { bold: true, size: 13 };
  ['CODIGO', 'NOMBRE', 'TIPO'].forEach((value, index) => {
    const cell = catalog.getRow(warehouseHeaderRow).getCell(8 + index);
    cell.value = value;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111827' } };
  });
  warehouses.forEach((warehouse, index) => {
    const row = catalog.getRow(warehouseHeaderRow + 1 + index);
    row.getCell(8).value = warehouse.code;
    row.getCell(9).value = warehouse.name;
    row.getCell(10).value = warehouse.kind;
  });

  catalog.getColumn('A').width = 16;
  catalog.getColumn('B').width = 52;
  catalog.getColumn('C').width = 12;
  catalog.getColumn('D').width = 14;
  catalog.getColumn('E').width = 16;
  catalog.getColumn('H').width = 20;
  catalog.getColumn('I').width = 34;
  catalog.getColumn('J').width = 14;

  const codeColumn = columns.findIndex((column) => column.kind === 'code');
  if (type === 'SUPPLIER_INVOICES' && codeColumn >= 0 && products.length > 0) {
    const descriptionColumn = columns.findIndex(
      (column) => column.header === 'DESCRIPCION DE ARTICULO',
    );
    if (descriptionColumn >= 0) {
      const codeLetter = columnLetter(codeColumn + 1);
      const productRange = `'CATALOGO'!$A$${productStart}:$B$${productEnd}`;
      for (let rowNumber = 2; rowNumber <= lastDataRow; rowNumber += 1) {
        sheet.getCell(rowNumber, descriptionColumn + 1).value = {
          formula: `IFERROR(VLOOKUP(${codeLetter}${rowNumber},${productRange},2,FALSE),"")`,
        };
      }
      workbook.calcProperties = { fullCalcOnLoad: true };
    }
  }

  if (codeColumn >= 0 && products.length > 0) {
    addValidation(sheet, `${columnLetter(codeColumn + 1)}2:${columnLetter(codeColumn + 1)}${lastDataRow}`, {
      type: 'list',
      allowBlank: false,
      formulae: [`'CATALOGO'!$A$${productStart}:$A$${productEnd}`],
      showErrorMessage: true,
      errorTitle: 'Producto no encontrado',
      error: 'Selecciona un código del catálogo.',
      showInputMessage: true,
      promptTitle: 'Código de producto',
      prompt: 'Elige un código del catálogo o escríbelo exactamente igual.',
    });
  }

  const unitColumn = columns.findIndex((column) => column.kind === 'unit');
  if (unitColumn >= 0) {
    addValidation(sheet, `${columnLetter(unitColumn + 1)}2:${columnLetter(unitColumn + 1)}${lastDataRow}`, {
      type: 'list',
      allowBlank: true,
      formulae: ['"UND,MANGA,CJA"'],
      showErrorMessage: true,
      errorTitle: 'Unidad inválida',
      error: 'Usa UND (unidades), MANGA o CJA (caja).',
    });
  }

  columns.forEach((column, index) => {
    if (column.kind !== 'warehouse') return;
    const letter = columnLetter(index + 1);
    addValidation(sheet, `${letter}2:${letter}${lastDataRow}`, {
      type: 'list',
      allowBlank: column.header === 'ALMACEN DESTINO',
      formulae: [`'CATALOGO'!$H$${warehouseHeaderRow + 1}:$H$${warehouseEnd}`],
      showErrorMessage: true,
      errorTitle: 'Almacén no encontrado',
      error: 'Selecciona un código del catálogo de almacenes.',
    });
  });

  const instructions = workbook.addWorksheet('INSTRUCCIONES');
  instructions.getColumn('A').width = 110;
  instructions.getCell('A1').value = `PLANTILLA DE CARGA MASIVA · ${IMPORT_TYPE_LABELS[type].toUpperCase()}`;
  instructions.getCell('A1').font = { bold: true, size: 16 };

  const rows: (string | number)[][] = [
    [''],
    ['Cómo usar esta plantilla'],
    ['1. Llena la hoja PLANTILLA. No cambies la fila de encabezados.'],
    ['2. Descarga el catálogo de productos y almacenes de la hoja CATALOGO.'],
    ['3. Sube el archivo desde el módulo correspondiente del sistema.'],
    ['4. Revisa la previsualización: el sistema marca errores antes de confirmar.'],
    ['5. Confirma la carga. Si hay errores, corrige el Excel y vuelve a subirlo.'],
    [''],
    ['Reglas de esta plantilla'],
    ...NOTES[type].map((note) => [`• ${note}`]),
    [''],
    ['Formato de datos'],
    ['• Fechas: dd/mm/aaaa (también se acepta la fecha serial de Excel).'],
    ['• U.M: UND = unidades, CJA = caja completa, MANGA = manga. Si se omite, se asume la unidad de la hoja.'],
    ['• Las columnas de descripción son informativas: el sistema usa el catálogo por código.'],
    ['• No agregues columnas de totales; el sistema calcula las unidades base.'],
    [''],
    ['Columnas de la hoja PLANTILLA'],
    ...COLUMNS[type].map((column, index) => [`${index + 1}. ${column.header}`]),
  ];
  rows.forEach((row, index) => {
    instructions.getRow(index + 2).values = row;
  });
  instructions.getCell('A4').font = { bold: true, size: 12 };
  instructions.getCell('A10').font = { bold: true, size: 12 };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

type ValidationOptions = Record<string, unknown> & { type: string };

function addValidation(sheet: ExcelJS.Worksheet, range: string, options: ValidationOptions) {
  (
    sheet as unknown as {
      dataValidations: {
        add: (range: string, validation: ValidationOptions) => void;
      };
    }
  ).dataValidations.add(range, options);
}

function columnLetter(column: number): string {
  let letter = '';
  let current = column;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    letter = String.fromCharCode(65 + remainder) + letter;
    current = Math.floor((current - 1) / 26);
  }
  return letter;
}
