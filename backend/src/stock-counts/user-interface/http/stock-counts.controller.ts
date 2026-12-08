import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { StockCountsService } from '../../application/stock-counts.service';
import { createStockCountSchema, type CreateStockCountDto } from './stock-counts.dto';

@Controller('stock-counts')
export class StockCountsController {
  constructor(private readonly counts: StockCountsService) {}

  @Get()
  list() {
    return this.counts.list();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.counts.get(id);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createStockCountSchema)) body: CreateStockCountDto) {
    return this.counts.create(body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.counts.remove(id);
  }
}
