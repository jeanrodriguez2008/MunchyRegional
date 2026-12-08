import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { parseQuery } from '../../../shared/infrastructure/http/parse-query';
import { SummaryService } from '../../application/summary.service';
import { buildSummaryWorkbook } from '../../infrastructure/excel/summary.exporter';
import { summaryQuerySchema } from './summary.dto';

@Controller('summary')
export class SummaryController {
  constructor(private readonly summary: SummaryService) {}

  @Get()
  get(@Query() query: unknown) {
    return this.summary.get(parseQuery(summaryQuerySchema, query));
  }

  @Get('export')
  async export(@Query() query: unknown, @Res() response: Response) {
    const filters = parseQuery(summaryQuerySchema, query);
    const summary = await this.summary.get(filters);
    const workbook = await buildSummaryWorkbook(summary);
    const date = new Date().toISOString().slice(0, 10);

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="conciliacion-inventario-${date}.xlsx"`,
    );
    response.send(workbook);
  }
}
