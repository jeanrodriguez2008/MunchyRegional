import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { StockCountsService } from './application/stock-counts.service';
import { StockCountRepository } from './application/ports/stock-count.repository';
import { PrismaStockCountRepository } from './infrastructure/prisma-stock-count.repository';
import { StockCountsController } from './user-interface/http/stock-counts.controller';

@Module({
  imports: [ProductsModule, WarehousesModule],
  controllers: [StockCountsController],
  providers: [
    StockCountsService,
    { provide: StockCountRepository, useClass: PrismaStockCountRepository },
  ],
  exports: [StockCountRepository],
})
export class StockCountsModule {}
