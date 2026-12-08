import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { OpeningStocksService } from './application/opening-stocks.service';
import { OpeningStockRepository } from './application/ports/opening-stock.repository';
import { PrismaOpeningStockRepository } from './infrastructure/prisma-opening-stock.repository';
import { OpeningStocksController } from './user-interface/http/opening-stocks.controller';

@Module({
  imports: [ProductsModule],
  controllers: [OpeningStocksController],
  providers: [
    OpeningStocksService,
    { provide: OpeningStockRepository, useClass: PrismaOpeningStockRepository },
  ],
  exports: [OpeningStockRepository],
})
export class OpeningStocksModule {}
