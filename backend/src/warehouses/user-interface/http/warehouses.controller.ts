import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { WarehousesService } from '../../application/warehouses.service';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  type CreateWarehouseDto,
  type UpdateWarehouseDto,
} from './warehouses.dto';

@Controller('warehouses')
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  @Get()
  list(@Query('search') search?: string) {
    return this.warehouses.list(search);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createWarehouseSchema)) body: CreateWarehouseDto) {
    return this.warehouses.create(body);
  }

  @Patch(':id')
  @Roles('ADMIN')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateWarehouseSchema)) body: UpdateWarehouseDto,
  ) {
    return this.warehouses.update(id, body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.warehouses.remove(id);
  }
}
