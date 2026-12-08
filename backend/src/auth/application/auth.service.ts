import {
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../shared/domain/errors';
import { UserRepository } from '../../users/application/ports/user.repository';
import type { User } from '../../users/domain/user';
import {
  hashPassword,
  hashSecurityAnswer,
  verifyPassword,
  verifySecurityAnswer,
} from '../domain/password';
import {
  SECURITY_QUESTIONS,
  securityQuestionById,
} from '../domain/security-questions';
import { createSessionToken, hashSessionToken } from '../domain/session-token';
import { SessionRepository } from '../../sessions/application/ports/session.repository';

export interface RegisterCommand {
  username: string;
  fullName: string;
  email?: string | null;
  password: string;
  securityQuestion1Id: string;
  securityQuestion2Id: string;
  securityAnswer1: string;
  securityAnswer2: string;
}

export interface LoginCommand {
  username: string;
  password: string;
}

export interface ResetPasswordCommand {
  username: string;
  securityAnswer1: string;
  securityAnswer2: string;
  newPassword: string;
}

interface AttemptTracker {
  count: number;
  firstAt: number;
}

const SESSION_DAYS = Math.max(1, Number(process.env.SESSION_TTL_DAYS ?? 7));
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly attempts = new Map<string, AttemptTracker>();

  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
  ) {}

  securityQuestions() {
    return SECURITY_QUESTIONS;
  }

  async register(command: RegisterCommand) {
    const username = normalizeUsername(command.username);
    const email = command.email?.trim().toLowerCase() || null;
    const question1 = securityQuestionById(command.securityQuestion1Id);
    const question2 = securityQuestionById(command.securityQuestion2Id);

    if (!question1 || !question2) {
      throw new BusinessRuleError('Selecciona dos preguntas de seguridad válidas.');
    }
    if (question1.id === question2.id) {
      throw new BusinessRuleError('Las preguntas de seguridad deben ser diferentes.');
    }
    if (!command.securityAnswer1.trim() || !command.securityAnswer2.trim()) {
      throw new BusinessRuleError('Las respuestas de seguridad son obligatorias.');
    }
    assertPasswordPolicy(command.password);

    if (await this.users.findByUsername(username)) {
      throw new ConflictError('Ese nombre de usuario ya está registrado.');
    }
    if (email && (await this.users.findByEmail(email))) {
      throw new ConflictError('Ese correo ya está registrado.');
    }

    const user = await this.users.create({
      username,
      fullName: command.fullName.trim(),
      email,
      passwordHash: await hashPassword(command.password),
      role: 'USER',
      status: 'ACTIVE',
      securityQuestion1Id: question1.id,
      securityAnswer1Hash: await hashSecurityAnswer(command.securityAnswer1),
      securityQuestion2Id: question2.id,
      securityAnswer2Hash: await hashSecurityAnswer(command.securityAnswer2),
    });

    const token = await this.createSession(user.id);
    return { user: user.toPublicJSON(), token };
  }

  async login(command: LoginCommand) {
    const username = normalizeUsername(command.username);
    const attemptKey = `login:${username}`;
    this.assertAttempts(attemptKey);

    const user = await this.users.findByUsername(username);
    if (!user) {
      this.recordFailure(attemptKey);
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const valid = await verifyPassword(command.password, user.passwordHash);
    if (!valid) {
      this.recordFailure(attemptKey);
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    if (!user.isActive) {
      throw new ForbiddenException(
        'Tu cuenta está bloqueada. Contacta al administrador para solicitar acceso.',
      );
    }

    this.attempts.delete(attemptKey);
    const now = new Date();
    await this.users.updateLastLogin(user.id, now);
    const token = await this.createSession(user.id);

    return { user: user.toPublicJSON(), token };
  }

  async logout(token: string | null) {
    if (token) {
      await this.sessions.deleteByTokenHash(hashSessionToken(token));
    }
    return { loggedOut: true };
  }

  me(user: User) {
    return user.toPublicJSON();
  }

  async recoveryQuestions(usernameInput: string) {
    const username = normalizeUsername(usernameInput);
    const user = await this.users.findByUsername(username);
    if (!user) {
      throw new NotFoundError('No encontramos un usuario con ese nombre.');
    }
    if (!user.isActive) {
      throw new ForbiddenException(
        'La cuenta está bloqueada. Contacta al administrador para recuperar el acceso.',
      );
    }

    return {
      username: user.username,
      questions: [
        {
          id: user.securityQuestion1Id,
          text:
            securityQuestionById(user.securityQuestion1Id)?.text ??
            'Pregunta de seguridad 1',
        },
        {
          id: user.securityQuestion2Id,
          text:
            securityQuestionById(user.securityQuestion2Id)?.text ??
            'Pregunta de seguridad 2',
        },
      ],
    };
  }

  async resetPassword(command: ResetPasswordCommand) {
    const username = normalizeUsername(command.username);
    const attemptKey = `reset:${username}`;
    this.assertAttempts(attemptKey);
    assertPasswordPolicy(command.newPassword);

    const user = await this.users.findByUsername(username);
    if (!user) {
      throw new NotFoundError('No encontramos un usuario con ese nombre.');
    }
    if (!user.isActive) {
      throw new ForbiddenException(
        'La cuenta está bloqueada. Contacta al administrador para recuperar el acceso.',
      );
    }

    const answer1Valid = await verifySecurityAnswer(
      command.securityAnswer1,
      user.securityAnswer1Hash,
    );
    const answer2Valid = await verifySecurityAnswer(
      command.securityAnswer2,
      user.securityAnswer2Hash,
    );

    if (!answer1Valid || !answer2Valid) {
      this.recordFailure(attemptKey);
      throw new BusinessRuleError('Las respuestas de seguridad no son correctas.');
    }

    this.attempts.delete(attemptKey);
    await this.users.updatePassword(user.id, await hashPassword(command.newPassword));
    await this.sessions.deleteByUserId(user.id);

    return { reset: true };
  }

  private async createSession(userId: string): Promise<string> {
    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await this.sessions.create({
      tokenHash: hashSessionToken(token),
      userId,
      expiresAt,
    });
    return token;
  }

  private assertAttempts(key: string) {
    const tracker = this.attempts.get(key);
    if (!tracker) return;
    if (Date.now() - tracker.firstAt > ATTEMPT_WINDOW_MS) {
      this.attempts.delete(key);
      return;
    }
    if (tracker.count >= MAX_ATTEMPTS) {
      throw new HttpException(
        {
          statusCode: 429,
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Demasiados intentos. Espera 15 minutos y vuelve a intentarlo.',
        },
        429,
      );
    }
  }

  private recordFailure(key: string) {
    const tracker = this.attempts.get(key);
    if (!tracker || Date.now() - tracker.firstAt > ATTEMPT_WINDOW_MS) {
      this.attempts.set(key, { count: 1, firstAt: Date.now() });
      return;
    }
    tracker.count += 1;
  }
}

function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

function assertPasswordPolicy(password: string) {
  if (password.length < 8) {
    throw new BusinessRuleError('La contraseña debe tener al menos 8 caracteres.');
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new BusinessRuleError('La contraseña debe incluir letras y números.');
  }
}
