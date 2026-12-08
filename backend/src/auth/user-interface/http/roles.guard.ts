import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { User, UserRole } from '../../../users/domain/user';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: User }>();
    if (!request.user) {
      throw new UnauthorizedException('Inicia sesión para continuar.');
    }
    const userRole = String(request.user.role ?? '').trim().toUpperCase();
    const allowedRoles = roles.map((role) => role.trim().toUpperCase());
    if (!allowedRoles.includes(userRole)) {
      throw new ForbiddenException('No tienes permisos para realizar esta acción.');
    }
    return true;
  }
}
