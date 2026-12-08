'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { ApiError } from '@/lib/api';
import { authApi } from '@/lib/auth-api';
import { registerSchema, type RegisterValues } from '../_schemas/auth';

const emptyForm: RegisterValues = {
  fullName: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  securityQuestion1Id: '',
  securityAnswer1: '',
  securityQuestion2Id: '',
  securityAnswer2: '',
};

export function RegisterForm({ onLogin }: { onLogin: () => void }) {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = useState<RegisterValues>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const questionsQuery = useQuery({
    queryKey: ['security-questions'],
    queryFn: authApi.securityQuestions,
    staleTime: Infinity,
  });
  const questions = questionsQuery.data ?? [];

  useEffect(() => {
    if (!questions.length) return;
    setForm((current) => ({
      ...current,
      securityQuestion1Id:
        current.securityQuestion1Id || questions[0].id,
      securityQuestion2Id:
        current.securityQuestion2Id ||
        questions.find((question) => question.id !== questions[0].id)?.id ||
        questions[0].id,
    }));
  }, [questions]);

  function update(key: keyof RegisterValues, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setMessage(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        next[String(issue.path[0])] = issue.message;
      });
      setErrors(next);
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const { confirmPassword, ...payload } = parsed.data;
      void confirmPassword;
      const user = await register({
        ...payload,
        email: payload.email?.trim() ? payload.email.trim() : undefined,
      });
      toast.success(`Cuenta creada. Bienvenido, ${user.fullName}.`);
      router.replace('/');
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No se pudo crear la cuenta.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre completo">
          <Input
            value={form.fullName}
            onChange={(event) => update('fullName', event.target.value)}
            placeholder="Jean Rodríguez"
            autoComplete="name"
          />
          {errors.fullName ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.fullName}</p>
          ) : null}
        </Field>
        <Field label="Usuario">
          <Input
            value={form.username}
            onChange={(event) => update('username', event.target.value)}
            placeholder="jean.rodriguez"
            autoComplete="username"
          />
          {errors.username ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.username}</p>
          ) : null}
        </Field>
      </div>

      <Field label="Correo (opcional)" hint="Sirve como dato de contacto, no para iniciar sesión.">
        <Input
          type="email"
          value={form.email}
          onChange={(event) => update('email', event.target.value)}
          placeholder="correo@empresa.com"
          autoComplete="email"
        />
        {errors.email ? (
          <p className="mt-1 text-[11px] text-red-600">{errors.email}</p>
        ) : null}
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Contraseña" hint="Mínimo 8 caracteres, con letras y números.">
          <PasswordInput
            value={form.password}
            onChange={(event) => update('password', event.target.value)}
            placeholder="••••••••"
            autoComplete="new-password"
          />
          {errors.password ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.password}</p>
          ) : null}
        </Field>
        <Field label="Confirmar contraseña">
          <PasswordInput
            value={form.confirmPassword}
            onChange={(event) => update('confirmPassword', event.target.value)}
            placeholder="••••••••"
            autoComplete="new-password"
          />
          {errors.confirmPassword ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.confirmPassword}</p>
          ) : null}
        </Field>
      </div>

      <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3">
        <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold text-brand-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          Preguntas de seguridad para recuperar tu contraseña
        </p>
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
            <Field label="Pregunta 1">
              <Select
                value={form.securityQuestion1Id}
                onChange={(event) =>
                  update('securityQuestion1Id', event.target.value)
                }
                disabled={questionsQuery.isLoading}
              >
                {questions.map((question) => (
                  <option key={question.id} value={question.id}>
                    {question.text}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Respuesta 1">
              <Input
                value={form.securityAnswer1}
                onChange={(event) => update('securityAnswer1', event.target.value)}
                placeholder="Tu respuesta"
                autoComplete="off"
              />
            </Field>
          </div>
          {errors.securityAnswer1 ? (
            <p className="text-[11px] text-red-600">{errors.securityAnswer1}</p>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
            <Field label="Pregunta 2">
              <Select
                value={form.securityQuestion2Id}
                onChange={(event) =>
                  update('securityQuestion2Id', event.target.value)
                }
                disabled={questionsQuery.isLoading}
              >
                {questions.map((question) => (
                  <option key={question.id} value={question.id}>
                    {question.text}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Respuesta 2">
              <Input
                value={form.securityAnswer2}
                onChange={(event) => update('securityAnswer2', event.target.value)}
                placeholder="Tu respuesta"
                autoComplete="off"
              />
            </Field>
          </div>
          {errors.securityQuestion2Id ? (
            <p className="text-[11px] text-red-600">{errors.securityQuestion2Id}</p>
          ) : null}
          {errors.securityAnswer2 ? (
            <p className="text-[11px] text-red-600">{errors.securityAnswer2}</p>
          ) : null}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-brand-800/70">
          Las respuestas se guardan cifradas. No distinguen mayúsculas, tildes ni
          espacios extra, pero debes recordar el texto.
        </p>
      </div>

      {message ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700">
          {message}
        </div>
      ) : null}

      <Button type="submit" variant="brand" className="w-full" disabled={saving}>
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        Crear cuenta
      </Button>

      <button
        type="button"
        onClick={onLogin}
        className="block w-full text-center text-[11px] font-medium text-neutral-500 hover:text-neutral-800"
      >
        ¿Ya tienes cuenta? Inicia sesión
      </button>
    </form>
  );
}
