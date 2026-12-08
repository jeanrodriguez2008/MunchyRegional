import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { AuthService } from '../../application/auth.service';
import {
  clearedSessionCookieOptions,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './auth-cookie';
import {
  registerSchema,
  loginSchema,
  recoveryQuestionsSchema,
  resetPasswordSchema,
  type LoginDto,
  type RecoveryQuestionsDto,
  type RegisterDto,
  type ResetPasswordDto,
} from './auth.dto';
import { CurrentSessionToken, CurrentUser } from './current-user.decorator';
import { Public } from './public.decorator';
import type { User } from '../../../users/domain/user';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('security-questions')
  securityQuestions() {
    return this.auth.securityQuestions();
  }

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.register(body);
    response.cookie(SESSION_COOKIE, result.token, sessionCookieOptions());
    return { user: result.user };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(body);
    response.cookie(SESSION_COOKIE, result.token, sessionCookieOptions());
    return { user: result.user };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentSessionToken() token: string | null,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.logout(token);
    response.clearCookie(SESSION_COOKIE, clearedSessionCookieOptions());
    return { loggedOut: true };
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return this.auth.me(user);
  }

  @Public()
  @Post('recovery/questions')
  @HttpCode(HttpStatus.OK)
  recoveryQuestions(
    @Body(new ZodValidationPipe(recoveryQuestionsSchema)) body: RecoveryQuestionsDto,
  ) {
    return this.auth.recoveryQuestions(body.username);
  }

  @Public()
  @Post('recovery/reset')
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto,
  ) {
    return this.auth.resetPassword(body);
  }
}
