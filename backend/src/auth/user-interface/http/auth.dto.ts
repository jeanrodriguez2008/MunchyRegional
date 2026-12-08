import { z } from 'zod';

const username = z
  .string()
  .trim()
  .min(3, 'El usuario debe tener al menos 3 caracteres')
  .max(30, 'El usuario no puede superar 30 caracteres')
  .regex(
    /^[A-Za-z0-9._-]+$/,
    'Usa solo letras, números, puntos, guiones o guion bajo',
  );

const password = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(100, 'La contraseña es demasiado larga')
  .refine((value) => /[A-Za-z]/.test(value) && /[0-9]/.test(value), {
    message: 'La contraseña debe incluir letras y números',
  });

const email = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().email('El correo no es válido').max(120).optional(),
);

const answer = z
  .string()
  .trim()
  .min(2, 'La respuesta es demasiado corta')
  .max(120, 'La respuesta es demasiado larga');

export const registerSchema = z
  .object({
    username,
    fullName: z
      .string()
      .trim()
      .min(3, 'Escribe tu nombre completo')
      .max(120, 'El nombre es demasiado largo'),
    email,
    password,
    securityQuestion1Id: z.string().min(1, 'Selecciona la primera pregunta'),
    securityAnswer1: answer,
    securityQuestion2Id: z.string().min(1, 'Selecciona la segunda pregunta'),
    securityAnswer2: answer,
  })
  .superRefine((data, context) => {
    if (data.securityQuestion1Id === data.securityQuestion2Id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['securityQuestion2Id'],
        message: 'Selecciona una pregunta diferente a la primera',
      });
    }
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Escribe tu usuario'),
  password: z.string().min(1, 'Escribe tu contraseña'),
});

export const recoveryQuestionsSchema = z.object({
  username: z.string().trim().min(1, 'Escribe tu usuario'),
});

export const resetPasswordSchema = z.object({
  username: z.string().trim().min(1),
  securityAnswer1: answer,
  securityAnswer2: answer,
  newPassword: password,
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type RecoveryQuestionsDto = z.infer<typeof recoveryQuestionsSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
