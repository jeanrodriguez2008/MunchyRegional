import { Body, Controller, Delete, Get, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../../auth/user-interface/http/current-user.decorator';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { parseQuery } from '../../../shared/infrastructure/http/parse-query';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import type { User } from '../../../users/domain/user';
import { BillingService } from '../../application/billing.service';
import { buildPendingBillingWorkbook } from '../../infrastructure/excel/pending-billing.exporter';
import {
  annulSupplierInvoiceSchema,
  createSupplierInvoiceSchema,
  listSupplierInvoicesSchema,
  reconciliationSchema,
  type AnnulSupplierInvoiceDto,
  type CreateSupplierInvoiceDto,
} from './billing.dto';

@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('invoices')
  listInvoices(@Query() query: unknown) {
    return this.billing.listInvoices(parseQuery(listSupplierInvoicesSchema, query));
  }

  @Get('invoices/:id')
  getInvoice(@Param('id') id: string) {
    return this.billing.getInvoice(id);
  }

  @Post('invoices')
  @Roles('ADMIN', 'REGIONAL')
  createInvoice(
    @Body(new ZodValidationPipe(createSupplierInvoiceSchema)) body: CreateSupplierInvoiceDto,
  ) {
    return this.billing.createInvoice(body);
  }

  @Post('invoices/:id/annul')
  @Roles('ADMIN', 'REGIONAL')
  annulInvoice(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(annulSupplierInvoiceSchema))
    body: AnnulSupplierInvoiceDto,
    @CurrentUser() user: User,
  ) {
    return this.billing.annulInvoice(id, body.reason, user.username);
  }

  @Delete('invoices/:id')
  @Roles('ADMIN')
  removeInvoice(@Param('id') id: string, @CurrentUser() user: User) {
    return this.billing.removeInvoice(id, user);
  }

  @Get('reconciliation')
  reconciliation(@Query() query: unknown) {
    return this.billing.reconciliation(parseQuery(reconciliationSchema, query));
  }

  @Get('reconciliation/pending')
  pendingBilling(@Query() query: unknown) {
    return this.billing.pendingBilling(parseQuery(reconciliationSchema, query));
  }

  @Get('reconciliation/pending/export')
  async exportPendingBilling(@Query() query: unknown, @Res() response: Response) {
    const filters = parseQuery(reconciliationSchema, query);
    const pending = await this.billing.pendingBilling(filters);
    const workbook = await buildPendingBillingWorkbook(pending);
    const date = new Date().toISOString().slice(0, 10);

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="saldo-por-facturar-${date}.xlsx"`,
    );
    response.send(workbook);
  }

  @Get('oc-options')
  ocOptions() {
    return this.billing.ocOptions();
  }
}
