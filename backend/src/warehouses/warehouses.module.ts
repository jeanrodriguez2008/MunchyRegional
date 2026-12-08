import { Module } from '@nestjs/common';
import { WarehousesService } from './application/warehouses.service';
import { WarehouseRepository } from './application/ports/warehouse.repository';
import { PrismaWarehouseRepository } from './infrastructure/prisma-warehouse.repository';
import { WarehousesController } from './user-interface/http/warehouses.controller';

@Module({
  controllers: [WarehousesController],
  providers: [
    WarehousesService,
    { provide: WarehouseRepository, useClass: PrismaWarehouseRepository },
  ],
  exports: [WarehouseRepository],
})
export class WarehousesModule {}
