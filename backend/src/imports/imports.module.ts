import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { ImportsService } from './application/imports.service';
import { ImportRepository } from './application/ports/import.repository';
import { PrismaImportRepository } from './infrastructure/prisma-import.repository';
import { ExcelReader } from './infrastructure/excel/excel.reader';
import { ImportsController } from './user-interface/http/imports.controller';

@Module({
  imports: [ProductsModule, WarehousesModule],
  controllers: [ImportsController],
  providers: [
    ImportsService,
    ExcelReader,
    { provide: ImportRepository, useClass: PrismaImportRepository },
  ],
})
export class ImportsModule {}
