import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
} from '@nestjs/common';
import { ZodValidationPipe } from '../../../shared/infrastructure/http/zod-validation.pipe';
import { CurrentUser } from '../../../auth/user-interface/http/current-user.decorator';
import { Roles } from '../../../auth/user-interface/http/roles.decorator';
import type { User } from '../../domain/user';
import { UsersService } from '../../application/users.service';
import {
  updateUserRoleSchema,
  updateUserStatusSchema,
  type UpdateUserRoleDto,
  type UpdateUserStatusDto,
} from './users.dto';

@Controller('users')
@Roles('ADMIN')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserStatusSchema)) body: UpdateUserStatusDto,
    @CurrentUser() actor: User,
  ) {
    return this.users.setStatus(id, body.status, actor);
  }

  @Patch(':id/role')
  @HttpCode(HttpStatus.OK)
  setRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserRoleSchema)) body: UpdateUserRoleDto,
    @CurrentUser() actor: User,
  ) {
    return this.users.setRole(id, body.role, actor);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() actor: User) {
    return this.users.remove(id, actor);
  }
}
