import 'reflect-metadata';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { BillingController } from '../../../billing/user-interface/http/billing.controller';
import { EntriesController } from '../../../entries/user-interface/http/entries.controller';
import { ImportsController } from '../../../imports/user-interface/http/imports.controller';
import { InvoicesController } from '../../../invoices/user-interface/http/invoices.controller';
import { ProductsController } from '../../../products/user-interface/http/products.controller';
import { ReturnsController } from '../../../returns/user-interface/http/returns.controller';
import { StockCountsController } from '../../../stock-counts/user-interface/http/stock-counts.controller';
import { SummaryController } from '../../../summary/user-interface/http/summary.controller';
import { UsersController } from '../../../users/user-interface/http/users.controller';
import { WarehousesController } from '../../../warehouses/user-interface/http/warehouses.controller';
import { RolesGuard } from './roles.guard';

const writeEndpoints: { label: string; controller: object; handler: object }[] = [
  { label: 'registrar entradas', controller: EntriesController, handler: EntriesController.prototype.create },
  { label: 'eliminar varias entradas', controller: EntriesController, handler: EntriesController.prototype.removeMany },
  { label: 'eliminar entradas', controller: EntriesController, handler: EntriesController.prototype.remove },
  { label: 'registrar salidas', controller: InvoicesController, handler: InvoicesController.prototype.create },
  { label: 'eliminar varias salidas', controller: InvoicesController, handler: InvoicesController.prototype.removeMany },
  { label: 'eliminar salidas', controller: InvoicesController, handler: InvoicesController.prototype.remove },
  { label: 'registrar devoluciones', controller: ReturnsController, handler: ReturnsController.prototype.create },
  { label: 'eliminar varias devoluciones', controller: ReturnsController, handler: ReturnsController.prototype.removeMany },
  { label: 'eliminar devoluciones', controller: ReturnsController, handler: ReturnsController.prototype.remove },
  { label: 'registrar inventario', controller: StockCountsController, handler: StockCountsController.prototype.create },
  { label: 'eliminar inventario', controller: StockCountsController, handler: StockCountsController.prototype.remove },
  { label: 'registrar facturas de REGIONAL', controller: BillingController, handler: BillingController.prototype.createInvoice },
  { label: 'anular facturas de REGIONAL', controller: BillingController, handler: BillingController.prototype.annulInvoice },
  { label: 'eliminar facturas de REGIONAL', controller: BillingController, handler: BillingController.prototype.removeInvoice },
  { label: 'cargar datos masivos', controller: ImportsController, handler: ImportsController.prototype.preview },
  { label: 'administrar usuarios', controller: UsersController, handler: UsersController.prototype.list },
  { label: 'modificar productos', controller: ProductsController, handler: ProductsController.prototype.update },
  { label: 'modificar almacenes', controller: WarehousesController, handler: WarehousesController.prototype.update },
];

function contextFor(
  controller: object,
  handler: object,
  role: 'ADMIN' | 'USER' | 'REGIONAL',
): ExecutionContext {
  return {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ user: { role } }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it.each(writeEndpoints)('rechaza a USER al $label', ({ controller, handler }) => {
    expect(() => guard.canActivate(contextFor(controller, handler, 'USER'))).toThrow(
      ForbiddenException,
    );
  });

  it('permite a USER consultar datos y conciliaciones', () => {
    const endpoints = [
      [EntriesController, EntriesController.prototype.list],
      [InvoicesController, InvoicesController.prototype.list],
      [ReturnsController, ReturnsController.prototype.list],
      [StockCountsController, StockCountsController.prototype.list],
      [BillingController, BillingController.prototype.reconciliation],
      [SummaryController, SummaryController.prototype.get],
    ] as const;

    for (const [controller, handler] of endpoints) {
      expect(guard.canActivate(contextFor(controller, handler, 'USER'))).toBe(true);
    }
  });

  it('permite a ADMIN registrar datos', () => {
    const endpoint = writeEndpoints[0];
    expect(
      guard.canActivate(contextFor(endpoint.controller, endpoint.handler, 'ADMIN')),
    ).toBe(true);
  });

  it('permite a REGIONAL escribir en Corte de Facturación', () => {
    const endpoints = [
      [BillingController, BillingController.prototype.createInvoice],
      [BillingController, BillingController.prototype.annulInvoice],
      [ImportsController, ImportsController.prototype.template],
      [ImportsController, ImportsController.prototype.preview],
      [ImportsController, ImportsController.prototype.commit],
      [ImportsController, ImportsController.prototype.discard],
    ] as const;

    for (const [controller, handler] of endpoints) {
      expect(guard.canActivate(contextFor(controller, handler, 'REGIONAL'))).toBe(true);
    }
  });

  it('no permite a REGIONAL eliminar facturas de REGIONAL', () => {
    expect(() =>
      guard.canActivate(
        contextFor(
          BillingController,
          BillingController.prototype.removeInvoice,
          'REGIONAL',
        ),
      ),
    ).toThrow(ForbiddenException);
  });

  it('mantiene a REGIONAL en solo lectura fuera de Corte de Facturación', () => {
    const endpoints = [
      [EntriesController, EntriesController.prototype.create],
      [InvoicesController, InvoicesController.prototype.create],
      [ReturnsController, ReturnsController.prototype.create],
      [StockCountsController, StockCountsController.prototype.create],
      [ImportsController, ImportsController.prototype.list],
      [UsersController, UsersController.prototype.list],
    ] as const;

    for (const [controller, handler] of endpoints) {
      expect(() => guard.canActivate(contextFor(controller, handler, 'REGIONAL'))).toThrow(
        ForbiddenException,
      );
    }
  });
});
