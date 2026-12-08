import { Injectable } from '@nestjs/common';
import { BusinessRuleError, ConflictError } from '../../shared/domain/errors';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import {
  ImportRepository,
  type CreateImportBatchData,
  type ImportBatchRecord,
} from '../application/ports/import.repository';
import type {
  ImportType,
  NormalizedEntryRow,
  NormalizedInvoiceRow,
  NormalizedOpeningRow,
  NormalizedReturnRow,
  NormalizedRow,
  NormalizedStockRow,
  NormalizedSupplierInvoiceRow,
} from '../domain/import.types';
import { splitImportRows } from './import-row-merge';

const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

function documentLineKey(document: string | null, ...lineParts: (string | null)[]) {
  const normalizedDocument = document?.trim().toUpperCase();
  return normalizedDocument
    ? JSON.stringify([normalizedDocument, ...lineParts])
    : null;
}

function uniqueDocumentValues<T>(rows: T[], documentForRow: (row: T) => string | null) {
  return [...new Set(rows.map(documentForRow).filter((value): value is string => Boolean(value)))];
}

@Injectable()
export class PrismaImportRepository implements ImportRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateImportBatchData): Promise<ImportBatchRecord> {
    return this.prisma.importBatch.create({
      data: { ...data, status: 'VALIDATED' },
    });
  }

  findById(id: string): Promise<ImportBatchRecord | null> {
    return this.prisma.importBatch.findUnique({ where: { id } });
  }

  list(limit: number): Promise<ImportBatchRecord[]> {
    return this.prisma.importBatch.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async discard(id: string): Promise<void> {
    await this.prisma.importBatch.update({
      where: { id },
      data: { status: 'DISCARDED' },
    });
  }

  async commit(
    batchId: string,
    type: ImportType,
    rows: NormalizedRow[],
  ): Promise<{ created: number; updated: number }> {
    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.importBatch.findUnique({ where: { id: batchId } });
      if (!batch) throw new ConflictError('La carga no existe.');
      if (batch.status !== 'VALIDATED') {
        throw new ConflictError('Esta carga ya fue confirmada o descartada.');
      }
      if (batch.errorRows > 0) {
        throw new BusinessRuleError(
          'La carga tiene errores. Corrige el archivo y vuelve a subirlo.',
        );
      }
      if (rows.length === 0) {
        throw new BusinessRuleError('La carga no tiene filas válidas para confirmar.');
      }

      let created = 0;
      let updated = 0;

      if (type === 'ENTRIES') {
        const data = rows.map((row) => {
          const entry = row as NormalizedEntryRow;
          return {
            date: toDate(entry.date),
            oc: entry.oc,
            productId: entry.productId,
            quantity: entry.quantity,
            mangas: entry.mangas,
            unit: entry.unit,
            rawQuantity: entry.rawQuantity,
            sourceWarehouseId: entry.sourceWarehouseId,
            targetWarehouseId: entry.targetWarehouseId,
            route: entry.route,
            docNumber: entry.docNumber,
            transferNumber: entry.transferNumber,
            driver: entry.driver,
            notes: entry.notes,
            importBatchId: batchId,
          };
        });
        const documentNumbers = uniqueDocumentValues(data, (row) => row.transferNumber ?? row.docNumber);
        const existing = documentNumbers.length
          ? await tx.entry.findMany({
              where: {
                OR: [
                  { transferNumber: { in: documentNumbers } },
                  { docNumber: { in: documentNumbers } },
                ],
              },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            })
          : [];
        const changes = splitImportRows(
          data,
          existing.map((row) => ({
            id: row.id,
            key: documentLineKey(
              row.transferNumber ?? row.docNumber,
              row.productId,
              row.sourceWarehouseId,
              row.targetWarehouseId,
              row.unit,
            ),
          })),
          (row) =>
            documentLineKey(
              row.transferNumber ?? row.docNumber,
              row.productId,
              row.sourceWarehouseId,
              row.targetWarehouseId,
              row.unit,
            ),
        );
        await Promise.all(
          changes.updates.map(({ id, row }) =>
            tx.entry.update({ where: { id }, data: row }),
          ),
        );
        const result = changes.creates.length
          ? await tx.entry.createMany({ data: changes.creates })
          : { count: 0 };
        created = result.count;
        updated = changes.updates.length;
      }

      if (type === 'INVOICES') {
        const data = rows.map((row) => {
          const invoice = row as NormalizedInvoiceRow;
          return {
            date: toDate(invoice.date),
            productId: invoice.productId,
            unit: invoice.unit,
            quantity: invoice.quantity,
            totalUnits: invoice.totalUnits,
            client: invoice.client,
            docNumber: invoice.docNumber,
            transferNumber: invoice.transferNumber,
            route: invoice.route,
            warehouseId: invoice.warehouseId,
            status: invoice.status,
            reason: invoice.reason,
            importBatchId: batchId,
          };
        });
        const documentNumbers = uniqueDocumentValues(data, (row) => row.transferNumber ?? row.docNumber);
        const existing = documentNumbers.length
          ? await tx.invoiceLine.findMany({
              where: {
                OR: [
                  { transferNumber: { in: documentNumbers } },
                  { docNumber: { in: documentNumbers } },
                ],
              },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            })
          : [];
        const changes = splitImportRows(
          data,
          existing.map((row) => ({
            id: row.id,
            key: documentLineKey(
              row.transferNumber ?? row.docNumber,
              row.productId,
              row.warehouseId,
              row.unit,
            ),
          })),
          (row) =>
            documentLineKey(
              row.transferNumber ?? row.docNumber,
              row.productId,
              row.warehouseId,
              row.unit,
            ),
        );
        await Promise.all(
          changes.updates.map(({ id, row }) =>
            tx.invoiceLine.update({ where: { id }, data: row }),
          ),
        );
        const result = changes.creates.length
          ? await tx.invoiceLine.createMany({ data: changes.creates })
          : { count: 0 };
        created = result.count;
        updated = changes.updates.length;
      }

      if (type === 'RETURNS') {
        const data = rows.map((row) => {
          const item = row as NormalizedReturnRow;
          return {
            date: toDate(item.date),
            productId: item.productId,
            quantity: item.quantity,
            mangas: item.mangas,
            unit: item.unit,
            rawQuantity: item.rawQuantity,
            sourceWarehouseId: item.sourceWarehouseId,
            targetWarehouseId: item.targetWarehouseId,
            route: item.route,
            docNumber: item.docNumber,
            transferNumber: item.transferNumber,
            driver: item.driver,
            reason: item.reason,
            importBatchId: batchId,
          };
        });
        const documentNumbers = uniqueDocumentValues(data, (row) => row.transferNumber ?? row.docNumber);
        const existing = documentNumbers.length
          ? await tx.returnLine.findMany({
              where: {
                OR: [
                  { transferNumber: { in: documentNumbers } },
                  { docNumber: { in: documentNumbers } },
                ],
              },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            })
          : [];
        const changes = splitImportRows(
          data,
          existing.map((row) => ({
            id: row.id,
            key: documentLineKey(
              row.transferNumber ?? row.docNumber,
              row.productId,
              row.sourceWarehouseId,
              row.targetWarehouseId,
              row.unit,
            ),
          })),
          (row) =>
            documentLineKey(
              row.transferNumber ?? row.docNumber,
              row.productId,
              row.sourceWarehouseId,
              row.targetWarehouseId,
              row.unit,
            ),
        );
        await Promise.all(
          changes.updates.map(({ id, row }) =>
            tx.returnLine.update({ where: { id }, data: row }),
          ),
        );
        const result = changes.creates.length
          ? await tx.returnLine.createMany({ data: changes.creates })
          : { count: 0 };
        created = result.count;
        updated = changes.updates.length;
      }

      if (type === 'STOCK_COUNTS') {
        const stockRows = rows as NormalizedStockRow[];
        const combined = new Map<
          string,
          {
            productId: string;
            warehouseId: string;
            quantity: number;
            mangas: number;
            unit: string;
            rawQuantity: number;
          }
        >();
        let latestDate = toDate(stockRows[0].date);

        for (const row of stockRows) {
          const rowDate = toDate(row.date);
          if (rowDate > latestDate) latestDate = rowDate;
          const key = `${row.productId}:${row.warehouseId}`;
          const current = combined.get(key);
          if (current) {
            current.quantity += row.quantity;
            current.mangas += row.mangas;
            current.rawQuantity += row.rawQuantity;
          } else {
            combined.set(key, {
              productId: row.productId,
              warehouseId: row.warehouseId,
              quantity: row.quantity,
              mangas: row.mangas,
              unit: row.unit,
              rawQuantity: row.rawQuantity,
            });
          }
        }

        const stockCount = await tx.stockCount.create({
          data: {
            date: latestDate,
            label: `Carga: ${batch.fileName.replace(/\.xlsx$/i, '')}`,
            source: 'CARGA',
            notes: `Importado desde ${batch.fileName}`,
            importBatchId: batchId,
            lines: { createMany: { data: [...combined.values()] } },
          },
        });
        created = combined.size;
        void stockCount;
      }

      if (type === 'OPENING_STOCKS') {
        const openingRows = rows as NormalizedOpeningRow[];
        const combined = new Map<
          string,
          {
            productId: string;
            quantity: number;
            mangas: number;
            unit: string;
            rawQuantity: number;
          }
        >();
        let latestDate = toDate(openingRows[0].date);

        for (const row of openingRows) {
          const rowDate = toDate(row.date);
          if (rowDate > latestDate) latestDate = rowDate;
          const current = combined.get(row.productId);
          if (current) {
            current.quantity += row.quantity;
            current.mangas += row.mangas;
            current.rawQuantity += row.rawQuantity;
          } else {
            combined.set(row.productId, {
              productId: row.productId,
              quantity: row.quantity,
              mangas: row.mangas,
              unit: row.unit,
              rawQuantity: row.rawQuantity,
            });
          }
        }

        await tx.openingStock.create({
          data: {
            date: latestDate,
            label: `Carga: ${batch.fileName.replace(/\.xlsx$/i, '')}`,
            source: 'CARGA',
            notes: `Importado desde ${batch.fileName}`,
            importBatchId: batchId,
            lines: { createMany: { data: [...combined.values()] } },
          },
        });
        created = combined.size;
      }

      if (type === 'SUPPLIER_INVOICES') {
        const supplierRows = rows as NormalizedSupplierInvoiceRow[];
        const byInvoice = new Map<string, NormalizedSupplierInvoiceRow[]>();
        for (const row of supplierRows) {
          const key = `${row.supplier.trim().toUpperCase()}\u0000${row.number.trim().toUpperCase()}`;
          const group = byInvoice.get(key);
          if (group) group.push(row);
          else byInvoice.set(key, [row]);
        }

        for (const group of byInvoice.values()) {
          const first = group[0];
          const supplier = first.supplier.trim().toUpperCase() || 'MUNCHY';
          const number = first.number.trim();
          const lines = group.map((row) => ({
            oc: row.oc.trim(),
            productId: row.productId,
            unit: row.unit,
            quantity: row.quantity,
            rawQuantity: row.rawQuantity,
            amount: row.amount,
          }));

          // Solo se actualiza una factura ACTIVA. Si la única existente está
          // anulada, se crea una nueva para permitir la corrección con el
          // mismo número de factura.
          const existing = await tx.supplierInvoice.findFirst({
            where: {
              supplier,
              number,
              status: { notIn: ['ANULADA', 'Anulada', 'anulada'] },
            },
            orderBy: { createdAt: 'desc' },
          });

          if (existing) {
            // Re-cargar la misma factura reemplaza sus líneas (idempotente).
            await tx.supplierInvoice.update({
              where: { id: existing.id },
              data: {
                date: toDate(first.date),
                periodFrom: first.periodFrom ? toDate(first.periodFrom) : null,
                periodTo: first.periodTo ? toDate(first.periodTo) : null,
                importBatchId: batchId,
              },
            });
            await tx.supplierInvoiceLine.deleteMany({
              where: { supplierInvoiceId: existing.id },
            });
            await tx.supplierInvoiceLine.createMany({
              data: lines.map((line) => ({ ...line, supplierInvoiceId: existing.id })),
            });
            updated += lines.length;
          } else {
            await tx.supplierInvoice.create({
              data: {
                supplier,
                number,
                date: toDate(first.date),
                periodFrom: first.periodFrom ? toDate(first.periodFrom) : null,
                periodTo: first.periodTo ? toDate(first.periodTo) : null,
                status: 'ACTIVA',
                importBatchId: batchId,
                lines: { createMany: { data: lines } },
              },
            });
            created += lines.length;
          }
        }
      }

      await tx.importBatch.update({
        where: { id: batchId },
        data: { status: 'COMMITTED', committedAt: new Date() },
      });

      return { created, updated };
    });
  }
}
