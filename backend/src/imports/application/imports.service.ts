import { ForbiddenException, Injectable } from '@nestjs/common';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../shared/domain/errors';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { WarehouseRepository } from '../../warehouses/application/ports/warehouse.repository';
import type { UserRole } from '../../users/domain/user';
import { ExcelReader } from '../infrastructure/excel/excel.reader';
import { buildImportTemplate } from '../infrastructure/excel/template.builder';
import { parseImport } from '../domain/import.parser';
import {
  IMPORT_TYPE_LABELS,
  isImportType,
  type ImportCatalogs,
  type ImportType,
  type NormalizedRow,
} from '../domain/import.types';
import { ImportRepository } from './ports/import.repository';

@Injectable()
export class ImportsService {
  constructor(
    private readonly imports: ImportRepository,
    private readonly products: ProductRepository,
    private readonly warehouses: WarehouseRepository,
    private readonly reader: ExcelReader,
  ) {}

  async template(type: ImportType, role: UserRole): Promise<Buffer> {
    this.assertCanManageImportType(role, type);
    const [products, warehouses] = await Promise.all([
      this.products.findAll(),
      this.warehouses.findAll(),
    ]);
    return buildImportTemplate(
      type,
      products.map((product) => ({
        code: product.code,
        description: product.description,
        unitsPerBox: product.unitsPerBox,
        mangasPerBox: product.mangasPerBox,
        unitsPerManga: product.unitsPerManga,
        displayUnit: product.displayUnit,
      })),
      warehouses.map((warehouse) => ({
        code: warehouse.code,
        name: warehouse.name,
        kind: warehouse.kind,
      })),
    );
  }

  async preview(type: ImportType, file: Express.Multer.File | undefined, role: UserRole) {
    this.assertCanManageImportType(role, type);
    if (!file) {
      throw new BusinessRuleError('Selecciona un archivo Excel (.xlsx).');
    }
    if (!/\.xlsx$/i.test(file.originalname)) {
      throw new BusinessRuleError('El archivo debe ser Excel con extensión .xlsx.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BusinessRuleError('El archivo supera el máximo de 10 MB.');
    }

    const parsed = await this.reader.read(file.buffer, type);
    const catalogs = await this.loadCatalogs();
    const result = parseImport(type, parsed, catalogs);

    const errors = result.rows
      .filter((row) => row.errors.length > 0)
      .map((row) => ({ rowNumber: row.rowNumber, errors: row.errors }));

    const batch = await this.imports.create({
      type,
      fileName: file.originalname,
      totalRows: result.totalRows,
      validRows: result.validRows,
      errorRows: result.errorRows,
      rowsJson: JSON.stringify(result.normalizedRows),
      errorsJson: JSON.stringify(errors),
      previewJson: JSON.stringify({
        columns: result.columns,
        rows: result.rows.slice(0, 300),
      }),
    });

    return {
      batchId: batch.id,
      type,
      typeLabel: IMPORT_TYPE_LABELS[type],
      fileName: batch.fileName,
      totalRows: result.totalRows,
      validRows: result.validRows,
      errorRows: result.errorRows,
      columns: result.columns,
      rows: result.rows.slice(0, 300),
      truncated: result.rows.length > 300,
    };
  }

  async commit(id: string, role: UserRole) {
    const batch = await this.imports.findById(id);
    if (!batch) throw new NotFoundError('La carga no existe.');
    if (!isImportType(batch.type)) {
      throw new BusinessRuleError('El tipo de carga no es válido.');
    }
    this.assertCanManageImportType(role, batch.type);
    if (batch.status === 'COMMITTED') {
      throw new ConflictError('Esta carga ya fue confirmada.');
    }
    if (batch.status === 'DISCARDED') {
      throw new ConflictError('Esta carga fue descartada. Sube el archivo nuevamente.');
    }
    if (batch.errorRows > 0) {
      throw new BusinessRuleError(
        'La carga tiene filas con error. Corrige el archivo y vuelve a subirlo.',
      );
    }

    const rows = JSON.parse(batch.rowsJson) as NormalizedRow[];
    const result = await this.imports.commit(id, batch.type, rows);

    return {
      batchId: id,
      type: batch.type,
      typeLabel: IMPORT_TYPE_LABELS[batch.type],
      created: result.created,
      status: 'COMMITTED',
    };
  }

  async discard(id: string, role: UserRole) {
    const batch = await this.imports.findById(id);
    if (!batch) throw new NotFoundError('La carga no existe.');
    this.assertCanManageImportType(role, batch.type);
    if (batch.status === 'COMMITTED') {
      throw new ConflictError('Una carga confirmada no se puede descartar.');
    }
    if (batch.status === 'DISCARDED') {
      return { discarded: true };
    }
    await this.imports.discard(id);
    return { discarded: true };
  }

  async list(limit: number) {
    const batches = await this.imports.list(limit);
    return batches.map((batch) => this.toSummary(batch));
  }

  async get(id: string) {
    const batch = await this.imports.findById(id);
    if (!batch) throw new NotFoundError('La carga no existe.');
    return {
      ...this.toSummary(batch),
      preview: safeParse(batch.previewJson, { columns: [], rows: [] }),
      errors: safeParse(batch.errorsJson, []),
    };
  }

  private toSummary(batch: {
    id: string;
    type: string;
    fileName: string;
    status: string;
    totalRows: number;
    validRows: number;
    errorRows: number;
    createdAt: Date;
    committedAt: Date | null;
  }) {
    return {
      id: batch.id,
      type: batch.type,
      typeLabel: isImportType(batch.type)
        ? IMPORT_TYPE_LABELS[batch.type]
        : batch.type,
      fileName: batch.fileName,
      status: batch.status,
      totalRows: batch.totalRows,
      validRows: batch.validRows,
      errorRows: batch.errorRows,
      createdAt: batch.createdAt,
      committedAt: batch.committedAt,
    };
  }

  private async loadCatalogs(): Promise<ImportCatalogs> {
    const [products, warehouses] = await Promise.all([
      this.products.findAll(),
      this.warehouses.findAll(),
    ]);

    return {
      productsByCode: new Map(
        products.map((product) => [
          product.code.trim(),
          {
            id: product.id,
            code: product.code,
            description: product.description,
            unitsPerBox: product.unitsPerBox,
            mangasPerBox: product.mangasPerBox,
            unitsPerManga: product.unitsPerManga,
            displayUnit: product.displayUnit,
          },
        ]),
      ),
      warehousesByCode: new Map(
        warehouses.map((warehouse) => [
          warehouse.code.trim().toUpperCase(),
          { id: warehouse.id, code: warehouse.code, name: warehouse.name },
        ]),
      ),
    };
  }

  private assertCanManageImportType(role: UserRole, type: string) {
    if (role === 'ADMIN' || (role === 'REGIONAL' && type === 'SUPPLIER_INVOICES')) return;
    throw new ForbiddenException('No tienes permisos para gestionar este tipo de carga.');
  }
}

function safeParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
