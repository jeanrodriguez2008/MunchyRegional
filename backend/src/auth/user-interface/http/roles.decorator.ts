import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../../users/domain/user';

export const ROLES_KEY = 'sci:roles';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
