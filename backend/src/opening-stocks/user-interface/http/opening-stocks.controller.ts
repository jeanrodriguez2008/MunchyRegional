import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { OpeningStocksService } from '../../application/opening-stocks.service';
import { createOpeningStockSchema, type CreateOpeningStockDto } from './opening-stocks.dto';

@Controller('opening-stocks')
export class OpeningStocksController {
  constructor(private readonly stocks: OpeningStocksService) {}

  @Get()
  list() {
    return this.stocks.list();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.stocks.get(id);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createOpeningStockSchema)) body: CreateOpeningStockDto) {
    return this.stocks.create(body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.stocks.remove(id);
  }
}
