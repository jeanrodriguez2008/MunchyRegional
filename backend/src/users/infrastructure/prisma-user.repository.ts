import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { UserRepository, type CreateUserData } from '../application/ports/user.repository';
import type { User } from '../domain/user';
import { toDomainUser } from './user.mapper';

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { id } });
    return record ? toDomainUser(record) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { username: username.trim().toLowerCase() },
    });
    return record ? toDomainUser(record) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    return record ? toDomainUser(record) : null;
  }

  async list(): Promise<User[]> {
    const records = await this.prisma.user.findMany({
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });
    return records.map(toDomainUser);
  }

  async create(data: CreateUserData): Promise<User> {
    const record = await this.prisma.user.create({ data });
    return toDomainUser(record);
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash },
    });
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { status },
    });
  }

  async updateRole(id: string, role: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { role },
    });
  }

  async updateLastLogin(id: string, date: Date): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { lastLoginAt: date },
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }
}
