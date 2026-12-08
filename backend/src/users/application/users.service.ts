import { ForbiddenException, Injectable } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import type { User, UserRole } from '../domain/user';
import { UserRepository } from './ports/user.repository';
import { SessionRepository } from '../../sessions/application/ports/session.repository';

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
  ) {}

  async list() {
    const users = await this.users.list();
    return users.map((user) => user.toPublicJSON());
  }

  async setStatus(id: string, status: 'ACTIVE' | 'BLOCKED', actor: User) {
    const target = await this.users.findById(id);
    if (!target) throw new NotFoundError('El usuario no existe.');
    this.assertCanManage(target, actor);

    if (target.status === status) {
      return target.toPublicJSON();
    }

    await this.users.updateStatus(target.id, status);
    if (status === 'BLOCKED') {
      await this.sessions.deleteByUserId(target.id);
    }

    return (await this.users.findById(target.id))!.toPublicJSON();
  }

  async remove(id: string, actor: User) {
    const target = await this.users.findById(id);
    if (!target) throw new NotFoundError('El usuario no existe.');
    this.assertCanManage(target, actor);

    await this.users.remove(target.id);
    return { deleted: true };
  }

  /** Cambia el rol de un usuario. Solo lo hace un administrador. */
  async setRole(id: string, role: UserRole, actor: User) {
    const target = await this.users.findById(id);
    if (!target) throw new NotFoundError('El usuario no existe.');
    this.assertCanManage(target, actor);

    if (target.role === role) {
      return target.toPublicJSON();
    }

    await this.users.updateRole(target.id, role);
    // El rol cambia capacidades en toda la app. Cerramos las sesiones abiertas
    // del usuario para que el frontend no siga mostrando el menú y los botones
    // del rol anterior (por ejemplo, un USER promovido a REGIONAL).
    await this.sessions.deleteByUserId(target.id);

    return (await this.users.findById(target.id))!.toPublicJSON();
  }

  private assertCanManage(target: User, actor: User) {
    if (target.id === actor.id) {
      throw new BusinessRuleError('No puedes cambiar el rol ni gestionar tu propia cuenta.');
    }
    if (target.isSuperAccount) {
      throw new ForbiddenException('La cuenta principal webmaster no se puede gestionar.');
    }
  }
}
