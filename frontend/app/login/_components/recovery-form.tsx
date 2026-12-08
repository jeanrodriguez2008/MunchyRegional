'use client';

import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Search,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { ApiError } from '@/lib/api';
import { authApi, type RecoveryQuestions } from '@/lib/auth-api';
import {
  recoveryResetSchema,
  recoveryUsernameSchema,
  type RecoveryResetValues,
} from '../_schemas/auth';

export function RecoveryForm({ onLogin }: { onLogin: () => void }) {
  const [stage, setStage] = useState<'username' | 'questions' | 'done'>('username');
  const [username, setUsername] = useState('');
  const [recovery, setRecovery] = useState<RecoveryQuestions | null>(null);
  const [form, setForm] = useState<RecoveryResetValues>({
    securityAnswer1: '',
    securityAnswer2: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function findQuestions(event: React.FormEvent) {
    event.preventDefault();
    const parsed = recoveryUsernameSchema.safeParse({ username });
    if (!parsed.success) {
      setErrors({ username: parsed.error.issues[0]?.message ?? 'Revisa el usuario' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const result = await authApi.recoveryQuestions(parsed.data.username);
      setRecovery(result);
      setStage('questions');
      setErrors({});
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No se pudo buscar el usuario.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function reset(event: React.FormEvent) {
    event.preventDefault();
    if (!recovery) return;
    const parsed = recoveryResetSchema.safeParse(form);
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
      await authApi.resetPassword({
        username: recovery.username,
        securityAnswer1: parsed.data.securityAnswer1,
        securityAnswer2: parsed.data.securityAnswer2,
        newPassword: parsed.data.newPassword,
      });
      toast.success('Contraseña actualizada. Ya puedes iniciar sesión.');
      setStage('done');
      setErrors({});
    } catch (error) {
      setMessage(
        error instanceof ApiError
          ? error.message
          : 'No se pudo actualizar la contraseña.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (stage === 'done') {
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-neutral-900">
            Contraseña actualizada
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500">
            Por seguridad cerramos todas las sesiones anteriores. Inicia sesión con tu
            nueva contraseña.
          </p>
        </div>
        <Button variant="brand" className="w-full" onClick={onLogin}>
          <KeyRound className="h-4 w-4" /> Ir a iniciar sesión
        </Button>
      </div>
    );
  }

  if (stage === 'questions' && recovery) {
    return (
      <form onSubmit={reset} className="space-y-4">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] text-neutral-600">
          Recuperando la cuenta <strong>{recovery.username}</strong>. Responde tus
          preguntas de seguridad y define una nueva contraseña.
        </div>

        <Field label={recovery.questions[0].text}>
          <Input
            value={form.securityAnswer1}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                securityAnswer1: event.target.value,
              }))
            }
            placeholder="Tu respuesta"
            autoComplete="off"
            autoFocus
          />
          {errors.securityAnswer1 ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.securityAnswer1}</p>
          ) : null}
        </Field>

        <Field label={recovery.questions[1].text}>
          <Input
            value={form.securityAnswer2}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                securityAnswer2: event.target.value,
              }))
            }
            placeholder="Tu respuesta"
            autoComplete="off"
          />
          {errors.securityAnswer2 ? (
            <p className="mt-1 text-[11px] text-red-600">{errors.securityAnswer2}</p>
          ) : null}
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nueva contraseña" hint="Mínimo 8, letras y números.">
            <PasswordInput
              value={form.newPassword}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  newPassword: event.target.value,
                }))
              }
              placeholder="••••••••"
              autoComplete="new-password"
            />
            {errors.newPassword ? (
              <p className="mt-1 text-[11px] text-red-600">{errors.newPassword}</p>
            ) : null}
          </Field>
          <Field label="Confirmar contraseña">
            <PasswordInput
              value={form.confirmPassword}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  confirmPassword: event.target.value,
                }))
              }
              placeholder="••••••••"
              autoComplete="new-password"
            />
            {errors.confirmPassword ? (
              <p className="mt-1 text-[11px] text-red-600">{errors.confirmPassword}</p>
            ) : null}
          </Field>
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
            <KeyRound className="h-4 w-4" />
          )}
          Cambiar contraseña
        </Button>

        <button
          type="button"
          onClick={() => {
            setStage('username');
            setRecovery(null);
            setMessage(null);
          }}
          className="flex w-full items-center justify-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-800"
        >
          <ArrowLeft className="h-3 w-3" /> Usar otro usuario
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={findQuestions} className="space-y-4">
      <Field
        label="Usuario"
        hint="Escribe el nombre con el que te registraste; te mostraremos tus preguntas."
      >
        <Input
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            setErrors({});
            setMessage(null);
          }}
          placeholder="tu.usuario"
          autoComplete="username"
          autoFocus
        />
        {errors.username ? (
          <p className="mt-1 text-[11px] text-red-600">{errors.username}</p>
        ) : null}
      </Field>

      {message ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700">
          {message}
        </div>
      ) : null}

      <Button type="submit" variant="brand" className="w-full" disabled={saving}>
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Search className="h-4 w-4" />
        )}
        Buscar mis preguntas
      </Button>

      <button
        type="button"
        onClick={onLogin}
        className="flex w-full items-center justify-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-800"
      >
        <ArrowLeft className="h-3 w-3" /> Volver a iniciar sesión
      </button>
    </form>
  );
}
