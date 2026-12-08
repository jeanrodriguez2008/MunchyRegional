import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SessionRepository } from '../../../sessions/application/ports/session.repository';
import { UserRepository } from '../../../users/application/ports/user.repository';
import type { User } from '../../../users/domain/user';
import { hashSessionToken } from '../../domain/session-token';
import { readSessionToken } from './auth-cookie';
import { IS_PUBLIC_KEY } from './public.decorator';

type AuthenticatedRequest = Request & {
  user?: User;
  sessionToken?: string | null;
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionRepository,
    private readonly users: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.method === 'OPTIONS') return true;

    const token = readSessionToken(request);
    if (!token) {
      throw new UnauthorizedException('Inicia sesión para continuar.');
    }

    const session = await this.sessions.findValidByTokenHash(hashSessionToken(token));
    if (!session) {
      throw new UnauthorizedException('Tu sesión expiró. Inicia sesión nuevamente.');
    }

    const user = await this.users.findById(session.userId);
    if (!user) {
      throw new UnauthorizedException('La cuenta asociada a esta sesión no existe.');
    }
    if (!user.isActive) {
      throw new ForbiddenException(
        'Tu cuenta está bloqueada. Contacta al administrador para solicitar acceso.',
      );
    }

    request.user = user;
    request.sessionToken = token;
    return true;
  }
}
