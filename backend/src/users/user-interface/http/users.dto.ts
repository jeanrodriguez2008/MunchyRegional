import { z } from 'zod';

export const updateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'BLOCKED']),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['ADMIN', 'USER', 'REGIONAL']),
});

export type UpdateUserStatusDto = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRoleDto = z.infer<typeof updateUserRoleSchema>;
