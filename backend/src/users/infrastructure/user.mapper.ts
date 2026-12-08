import type { User as PrismaUser } from '@prisma/client';
import { User } from '../domain/user';

export function toDomainUser(record: PrismaUser): User {
  return new User(record);
}
