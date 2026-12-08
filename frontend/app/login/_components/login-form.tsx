'use client';

import { Loader2, LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { ApiError } from '@/lib/api';
import { loginSchema, type LoginValues } from '../_schemas/auth';

export function LoginForm({ onRecovery }: { onRecovery: () => void }) {
  const router = useRouter();
  const { login } = useAuth();
  const [form, setForm] = useState<LoginValues>({ username: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function update(key: keyof LoginValues, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setMessage(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = loginSchema.safeParse(form);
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
      const user = await login(parsed.data);
      toast.success(`Bienvenido, ${user.fullName}.`);
      router.replace('/');
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No se pudo iniciar sesión.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Usuario">
        <Input
          value={form.username}
          onChange={(event) => update('username', event.target.value)}
          placeholder="tu.usuario"
          autoComplete="username"
          autoFocus
        />
        {errors.username ? (
          <p className="mt-1 text-[11px] text-red-600">{errors.username}</p>
        ) : null}
      </Field>

      <Field label="Contraseña">
        <PasswordInput
          value={form.password}
          onChange={(event) => update('password', event.target.value)}
          placeholder="••••••••"
          autoComplete="current-password"
        />
        {errors.password ? (
          <p className="mt-1 text-[11px] text-red-600">{errors.password}</p>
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
          <LogIn className="h-4 w-4" />
        )}
        Iniciar sesión
      </Button>

      <button
        type="button"
        onClick={onRecovery}
        className="block w-full text-center text-[11px] font-medium text-brand-700 hover:text-brand-800"
      >
        ¿Olvidaste tu contraseña?
      </button>
    </form>
  );
}
