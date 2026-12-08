import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Escribe tu usuario'),
  password: z.string().min(1, 'Escribe tu contraseña'),
});

const password = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  .max(100)
  .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), {
    message: 'Debe incluir letras y números',
  });

const username = z
  .string()
  .trim()
  .min(3, 'Mínimo 3 caracteres')
  .max(30)
  .regex(/^[A-Za-z0-9._-]+$/, 'Solo letras, números, puntos, guiones o guion bajo');

const answer = z.string().trim().min(2, 'Respuesta demasiado corta').max(120);

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(3, 'Escribe tu nombre completo').max(120),
    username,
    email: z
      .union([z.string().trim().email('Correo no válido'), z.literal('')])
      .optional(),
    password,
    confirmPassword: z.string().min(1, 'Confirma la contraseña'),
    securityQuestion1Id: z.string().min(1, 'Selecciona una pregunta'),
    securityAnswer1: answer,
    securityQuestion2Id: z.string().min(1, 'Selecciona una pregunta'),
    securityAnswer2: answer,
  })
  .superRefine((data, context) => {
    if (data.password !== data.confirmPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Las contraseñas no coinciden',
      });
    }
    if (data.securityQuestion1Id === data.securityQuestion2Id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['securityQuestion2Id'],
        message: 'Elige una pregunta diferente',
      });
    }
  });

export const recoveryUsernameSchema = z.object({
  username: z.string().trim().min(1, 'Escribe tu usuario'),
});

export const recoveryResetSchema = z
  .object({
    securityAnswer1: answer,
    securityAnswer2: answer,
    newPassword: password,
    confirmPassword: z.string().min(1, 'Confirma la contraseña'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden',
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type RecoveryResetValues = z.infer<typeof recoveryResetSchema>;
