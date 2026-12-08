import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import { User, type UserProps } from '../domain/user';
import { UsersService } from './users.service';
import type { UserRepository } from './ports/user.repository';
import type { SessionRepository } from '../../sessions/application/ports/session.repository';

function makeUser(overrides: Partial<UserProps> = {}) {
  return new User({
    id: 'u1',
    username: 'juan',
    fullName: 'Juan',
    email: null,
    passwordHash: 'x',
    role: 'USER',
    status: 'ACTIVE',
    securityQuestion1Id: 'q1',
    securityAnswer1Hash: 'a1',
    securityQuestion2Id: 'q2',
    securityAnswer2Hash: 'a2',
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

function makeService(users: User[]) {
  const byId = new Map(users.map((user) => [user.id, user]));
  const roles = new Map<string, string>();

  const userRepository = {
    findById: async (id: string) => byId.get(id) ?? null,
    list: async () => [...byId.values()],
    updateRole: async (id: string, role: string) => {
      roles.set(id, role);
      const current = byId.get(id);
      if (current) {
        const json = current.toPublicJSON();
        byId.set(
          id,
          new User({
            id: json.id,
            username: json.username,
            fullName: json.fullName,
            email: json.email,
            passwordHash: current.passwordHash,
            role,
            status: json.status,
            securityQuestion1Id: current.securityQuestion1Id,
            securityAnswer1Hash: current.securityAnswer1Hash,
            securityQuestion2Id: current.securityQuestion2Id,
            securityAnswer2Hash: current.securityAnswer2Hash,
            lastLoginAt: json.lastLoginAt,
            createdAt: json.createdAt,
            updatedAt: json.updatedAt,
          }),
        );
      }
    },
    updateStatus: async () => undefined,
    remove: async () => undefined,
  } as unknown as UserRepository;

  const revokedSessions: string[] = [];
  const sessions = {
    deleteByUserId: async (id: string) => {
      revokedSessions.push(id);
    },
  } as unknown as SessionRepository;

  return {
    service: new UsersService(userRepository, sessions),
    roles,
    revokedSessions,
  };
}

describe('UsersService.setRole', () => {
  const admin = makeUser({ id: 'admin', username: 'ana', role: 'ADMIN' });
  const target = makeUser({ id: 'target', username: 'luis', role: 'USER' });
  const superAccount = makeUser({ id: 'root', username: 'webmaster', role: 'ADMIN' });

  it('cambia el rol de un usuario y lo devuelve actualizado', async () => {
    const { service, roles } = makeService([admin, target]);

    const updated = await service.setRole('target', 'ADMIN', admin);

    expect(updated.role).toBe('ADMIN');
    expect(roles.get('target')).toBe('ADMIN');
  });

  it('permite asignar el rol REGIONAL a un usuario', async () => {
    const { service, roles } = makeService([admin, target]);

    const updated = await service.setRole('target', 'REGIONAL', admin);

    expect(updated.role).toBe('REGIONAL');
    expect(roles.get('target')).toBe('REGIONAL');
  });

  it('revoca las sesiones del usuario al cambiarle el rol', async () => {
    const { service, revokedSessions } = makeService([admin, target]);

    await service.setRole('target', 'REGIONAL', admin);

    expect(revokedSessions).toContain('target');
  });

  it('normaliza roles legados escritos en minúsculas', () => {
    const legacy = makeUser({ id: 'legacy', username: 'legacy', role: ' REGIONAL ' });

    expect(legacy.role).toBe('REGIONAL');
  });

  it('reconoce el rol ADMIN como administrador y la cuenta webmaster como protegida', () => {
    expect(admin.isAdmin).toBe(true);
    expect(target.isAdmin).toBe(false);
    expect(admin.isSuperAccount).toBe(false);
    expect(superAccount.isSuperAccount).toBe(true);
  });

  it('no deja que un usuario cambie su propio rol', async () => {
    const { service } = makeService([admin, target]);

    await expect(service.setRole('admin', 'USER', admin)).rejects.toBeInstanceOf(
      BusinessRuleError,
    );
  });

  it('no deja tocar la cuenta principal webmaster', async () => {
    const { service } = makeService([admin, superAccount]);

    await expect(service.setRole('root', 'USER', admin)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('devuelve 404 si el usuario no existe', async () => {
    const { service } = makeService([admin]);

    await expect(service.setRole('nope', 'ADMIN', admin)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('permite que un administrador gestione a otro administrador', async () => {
    const other = makeUser({ id: 'other', username: 'pedro', role: 'ADMIN' });
    const { service, roles } = makeService([admin, other]);

    const updated = await service.setRole('other', 'USER', admin);

    expect(updated.role).toBe('USER');
    expect(roles.get('other')).toBe('USER');
  });
});
