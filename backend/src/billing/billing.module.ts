import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { BillingService } from './application/billing.service';
import { BillingRepository } from './application/ports/billing.repository';
import { PrismaBillingRepository } from './infrastructure/prisma-billing.repository';
import { BillingController } from './user-interface/http/billing.controller';

@Module({
  imports: [ProductsModule],
  controllers: [BillingController],
  providers: [
    BillingService,
    { provide: BillingRepository, useClass: PrismaBillingRepository },
  ],
  exports: [BillingRepository],
})
export class BillingModule {}
