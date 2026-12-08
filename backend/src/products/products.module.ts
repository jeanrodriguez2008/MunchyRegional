import { Module } from '@nestjs/common';
import { ProductsService } from './application/products.service';
import { ProductRepository } from './application/ports/product.repository';
import { PrismaProductRepository } from './infrastructure/prisma-product.repository';
import { ProductsController } from './user-interface/http/products.controller';

@Module({
  controllers: [ProductsController],
  providers: [
    ProductsService,
    { provide: ProductRepository, useClass: PrismaProductRepository },
  ],
  exports: [ProductRepository],
})
export class ProductsModule {}
