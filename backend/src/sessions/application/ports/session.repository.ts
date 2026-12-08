import type { SessionRecord } from '../../domain/session';

export abstract class SessionRepository {
  abstract create(data: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }): Promise<SessionRecord>;
  abstract findValidByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  abstract deleteByTokenHash(tokenHash: string): Promise<void>;
  abstract deleteByUserId(userId: string): Promise<void>;
}
