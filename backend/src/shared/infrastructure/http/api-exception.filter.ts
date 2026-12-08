import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { DomainError } from '../../domain/errors';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof DomainError) {
      return response.status(exception.status).json({
        statusCode: exception.status,
        code: exception.code,
        message: exception.message,
      });
    }

    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      const body = typeof payload === 'string' ? { message: payload } : payload;
      return response.status(exception.getStatus()).json(body);
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return response.status(HttpStatus.CONFLICT).json({
          statusCode: HttpStatus.CONFLICT,
          code: 'DUPLICATE',
          message: 'Ya existe un registro con esos datos únicos.',
        });
      }
      if (exception.code === 'P2003' || exception.code === 'P2014') {
        return response.status(HttpStatus.CONFLICT).json({
          statusCode: HttpStatus.CONFLICT,
          code: 'IN_USE',
          message: 'El registro está siendo usado por movimientos existentes.',
        });
      }
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Ocurrió un error inesperado. Revisa los logs del servidor.',
    });
  }
}
