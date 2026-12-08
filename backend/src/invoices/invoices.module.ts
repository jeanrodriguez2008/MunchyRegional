import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { InvoicesService } from './application/invoices.service';
import { InvoiceRepository } from './application/ports/invoice.repository';
import { PrismaInvoiceRepository } from './infrastructure/prisma-invoice.repository';
import { InvoicesController } from './user-interface/http/invoices.controller';

@Module({
  imports: [ProductsModule, WarehousesModule],
  controllers: [InvoicesController],
  providers: [
    InvoicesService,
    { provide: InvoiceRepository, useClass: PrismaInvoiceRepository },
  ],
  exports: [InvoiceRepository],
})
export class InvoicesModule {}
