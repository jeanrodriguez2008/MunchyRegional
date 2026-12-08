import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from '../../../auth/user-interface/http/current-user.decorator';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import { parseQuery } from '../../../shared/infrastructure/http/parse-query';
import type { User } from '../../../users/domain/user';
import { ImportsService } from '../../application/imports.service';
import {
  IMPORT_TYPES,
  isImportType,
  type ImportType,
} from '../../domain/import.types';
import { importTypeLabel, listImportsSchema } from './imports.dto';

function resolveType(value: string): ImportType {
  if (!isImportType(value)) {
    throw new BadRequestException({
      statusCode: 400,
      code: 'INVALID_IMPORT_TYPE',
      message: `Tipo de carga inválido. Usa: ${IMPORT_TYPES.join(', ')}.`,
    });
  }
  return value;
}

@Controller('imports')
@Roles('ADMIN')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Get('templates/:type')
  @Roles('ADMIN', 'REGIONAL')
  async template(
    @Param('type') type: string,
    @Res() response: Response,
    @CurrentUser() user: User,
  ) {
    const importType = resolveType(type);
    const buffer = await this.imports.template(importType, user.role);
    const slug = importTypeLabel[importType];

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="plantilla-${slug}.xlsx"`,
    );
    response.send(buffer);
  }

  @Get()
  list(@Query() query: unknown) {
    const { limit } = parseQuery(listImportsSchema, query);
    return this.imports.list(limit);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.imports.get(id);
  }

  @Post(':type/preview')
  @Roles('ADMIN', 'REGIONAL')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  preview(
    @Param('type') type: string,
    @CurrentUser() user: User,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.imports.preview(resolveType(type), file, user.role);
  }

  @Post(':id/commit')
  @Roles('ADMIN', 'REGIONAL')
  commit(@Param('id') id: string, @CurrentUser() user: User) {
    return this.imports.commit(id, user.role);
  }

  @Delete(':id')
  @Roles('ADMIN', 'REGIONAL')
  discard(@Param('id') id: string, @CurrentUser() user: User) {
    return this.imports.discard(id, user.role);
  }
}
