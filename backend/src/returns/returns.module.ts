import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { ReturnsService } from './application/returns.service';
import { ReturnRepository } from './application/ports/return.repository';
import { PrismaReturnRepository } from './infrastructure/prisma-return.repository';
import { ReturnsController } from './user-interface/http/returns.controller';

@Module({
  imports: [ProductsModule, WarehousesModule],
  controllers: [ReturnsController],
  providers: [
    ReturnsService,
    { provide: ReturnRepository, useClass: PrismaReturnRepository },
  ],
  exports: [ReturnRepository],
})
export class ReturnsModule {}
