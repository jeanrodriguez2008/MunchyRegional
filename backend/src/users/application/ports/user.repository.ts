import type { User } from '../../domain/user';

export interface CreateUserData {
  username: string;
  fullName: string;
  email: string | null;
  passwordHash: string;
  role: string;
  status: string;
  securityQuestion1Id: string;
  securityAnswer1Hash: string;
  securityQuestion2Id: string;
  securityAnswer2Hash: string;
}

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByUsername(username: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract list(): Promise<User[]>;
  abstract create(data: CreateUserData): Promise<User>;
  abstract updatePassword(id: string, passwordHash: string): Promise<void>;
  abstract updateStatus(id: string, status: string): Promise<void>;
  abstract updateRole(id: string, role: string): Promise<void>;
  abstract updateLastLogin(id: string, date: Date): Promise<void>;
  abstract remove(id: string): Promise<void>;
}
