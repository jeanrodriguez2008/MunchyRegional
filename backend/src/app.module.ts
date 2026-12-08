import { Module } from '@nestjs/common';
import { PrismaModule } from './shared/infrastructure/prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { WarehousesModule } from './warehouses/warehouses.module';
import { EntriesModule } from './entries/entries.module';
import { InvoicesModule } from './invoices/invoices.module';
import { ReturnsModule } from './returns/returns.module';
import { StockCountsModule } from './stock-counts/stock-counts.module';
import { OpeningStocksModule } from './opening-stocks/opening-stocks.module';
import { SummaryModule } from './summary/summary.module';
import { ImportsModule } from './imports/imports.module';
import { BillingModule } from './billing/billing.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    PrismaModule,
    UsersModule,
    AuthModule,
    ProductsModule,
    WarehousesModule,
    EntriesModule,
    InvoicesModule,
    ReturnsModule,
    StockCountsModule,
    OpeningStocksModule,
    SummaryModule,
    ImportsModule,
    BillingModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
