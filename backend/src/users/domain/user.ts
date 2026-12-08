import { BusinessRuleError } from '../../shared/domain/errors';

export type UserRole = 'ADMIN' | 'USER' | 'REGIONAL';
export type UserStatus = 'ACTIVE' | 'BLOCKED';

export interface UserProps {
  id: string;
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
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class User {
  constructor(private readonly props: UserProps) {
    if (!props.username?.trim()) {
      throw new BusinessRuleError('El usuario es obligatorio.');
    }
  }

  get id() {
    return this.props.id;
  }
  get username() {
    return this.props.username;
  }
  get fullName() {
    return this.props.fullName;
  }
  get email() {
    return this.props.email;
  }
  get passwordHash() {
    return this.props.passwordHash;
  }
  get role() {
    // Normaliza el rol: evita que un valor legado como "REGIONAL" o " REGIONAL "
    // pierda permisos frente a las comparaciones exactas (ADMIN | USER | REGIONAL).
    return String(this.props.role ?? 'USER').trim().toUpperCase() as UserRole;
  }
  get status() {
    return this.props.status as UserStatus;
  }
  get securityQuestion1Id() {
    return this.props.securityQuestion1Id;
  }
  get securityAnswer1Hash() {
    return this.props.securityAnswer1Hash;
  }
  get securityQuestion2Id() {
    return this.props.securityQuestion2Id;
  }
  get securityAnswer2Hash() {
    return this.props.securityAnswer2Hash;
  }
  get lastLoginAt() {
    return this.props.lastLoginAt;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  get isAdmin() {
    return this.role === 'ADMIN';
  }

  /** Cuenta principal creada por el seed: siempre ADMIN y no se puede gestionar. */
  get isSuperAccount() {
    return this.props.username === 'webmaster';
  }

  get isActive() {
    return this.status === 'ACTIVE';
  }

  /** Datos seguros para enviar al cliente: nunca incluye hashes. */
  toPublicJSON() {
    return {
      id: this.props.id,
      username: this.props.username,
      fullName: this.props.fullName,
      email: this.props.email,
      role: this.role,
      status: this.status,
      lastLoginAt: this.props.lastLoginAt,
      createdAt: this.props.createdAt,
      updatedAt: this.props.updatedAt,
    };
  }
}
