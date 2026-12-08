import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../../../users/domain/user';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User => {
    const request = context.switchToHttp().getRequest<Request & { user?: User }>();
    return request.user as User;
  },
);

export const CurrentSessionToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | null => {
    const request = context
      .switchToHttp()
      .getRequest<Request & { sessionToken?: string | null }>();
    return request.sessionToken ?? null;
  },
);
