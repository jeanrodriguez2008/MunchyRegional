import { Module } from '@nestjs/common';
import { SessionRepository } from './application/ports/session.repository';
import { PrismaSessionRepository } from './infrastructure/prisma-session.repository';

@Module({
  providers: [{ provide: SessionRepository, useClass: PrismaSessionRepository }],
  exports: [SessionRepository],
})
export class SessionsModule {}
