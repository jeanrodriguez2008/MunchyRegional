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
import { EntriesService } from '../../application/entries.service';
import {
  createEntrySchema,
  bulkDeleteEntriesSchema,
  listEntriesSchema,
  type BulkDeleteEntriesDto,
  type CreateEntryDto,
  type ListEntriesDto,
} from './entries.dto';

@Controller('entries')
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.entries.list(parseQuery(listEntriesSchema, query) as ListEntriesDto);
  }

  @Post('bulk-delete')
  @Roles('ADMIN')
  removeMany(
    @Body(new ZodValidationPipe(bulkDeleteEntriesSchema)) body: BulkDeleteEntriesDto,
  ) {
    return this.entries.removeMany(body.ids);
  }

  @Post()
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createEntrySchema)) body: CreateEntryDto) {
    return this.entries.create(body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.entries.remove(id);
  }
}
