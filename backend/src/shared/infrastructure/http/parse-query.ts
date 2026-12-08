import { BadRequestException } from '@nestjs/common';
import type { z, ZodTypeAny } from 'zod';

/** Valida query params (llegan como strings) y devuelve datos tipados. */
export function parseQuery<TSchema extends ZodTypeAny>(
  schema: TSchema,
  value: unknown,
): z.infer<TSchema> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Los parámetros de la consulta no son válidos.',
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}
