import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { EntriesModule } from '../entries/entries.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { ReturnsModule } from '../returns/returns.module';
import { StockCountsModule } from '../stock-counts/stock-counts.module';
import { OpeningStocksModule } from '../opening-stocks/opening-stocks.module';
import { SummaryService } from './application/summary.service';
import { SummaryController } from './user-interface/http/summary.controller';

@Module({
  imports: [
    ProductsModule,
    EntriesModule,
    InvoicesModule,
    ReturnsModule,
    StockCountsModule,
    OpeningStocksModule,
  ],
  controllers: [SummaryController],
  providers: [SummaryService],
})
export class SummaryModule {}
