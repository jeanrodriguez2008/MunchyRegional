import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { parseQuery } from '../../../shared/infrastructure/http/parse-query';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { InvoicesService } from '../../application/invoices.service';
import {
  bulkDeleteInvoicesSchema,
  createInvoiceSchema,
  listInvoicesSchema,
  type BulkDeleteInvoicesDto,
  type CreateInvoiceDto,
} from './invoices.dto';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.invoices.list(parseQuery(listInvoicesSchema, query));
  }

  @Post('bulk-delete')
  @Roles('ADMIN')
  removeMany(
    @Body(new ZodValidationPipe(bulkDeleteInvoicesSchema)) body: BulkDeleteInvoicesDto,
  ) {
    return this.invoices.removeMany(body.ids);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createInvoiceSchema)) body: CreateInvoiceDto) {
    return this.invoices.create(body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.invoices.remove(id);
  }
}
