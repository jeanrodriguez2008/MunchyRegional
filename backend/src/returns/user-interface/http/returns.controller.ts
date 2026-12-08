import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { parseQuery } from '../../../shared/infrastructure/http/parse-query';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { ReturnsService } from '../../application/returns.service';
import {
  bulkDeleteReturnsSchema,
  createReturnSchema,
  listReturnsSchema,
  type BulkDeleteReturnsDto,
  type CreateReturnDto,
} from './returns.dto';

@Controller('returns')
export class ReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.returns.list(parseQuery(listReturnsSchema, query));
  }

  @Post('bulk-delete')
  @Roles('ADMIN')
  removeMany(
    @Body(new ZodValidationPipe(bulkDeleteReturnsSchema)) body: BulkDeleteReturnsDto,
  ) {
    return this.returns.removeMany(body.ids);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createReturnSchema)) body: CreateReturnDto) {
    return this.returns.create(body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.returns.remove(id);
  }
}
