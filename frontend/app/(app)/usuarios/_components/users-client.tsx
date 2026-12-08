'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CheckCircle2,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { EmptyState } from '@/components/empty-state';
import { KpiCard } from '@/components/kpi-card';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Input, Select } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import type { AuthUser } from '@/lib/auth-types';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { usePagination } from '@/lib/use-pagination';
import { deleteUser, listUsers, setUserRole, setUserStatus } from '../_services/users';

const ROLE_LABELS: Record<AuthUser['role'], string> = {
  ADMIN: 'Administrador',
  USER: 'Usuario',
  REGIONAL: 'REGIONAL',
};

export function UsersClient() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [workingId, setWorkingId] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: listUsers,
    enabled: currentUser?.role === 'ADMIN',
  });

  const users = usersQuery.data ?? [];
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(term) ||
        user.fullName.toLowerCase().includes(term) ||
        (user.email ?? '').toLowerCase().includes(term),
    );
  }, [users, search]);

  const pagination = usePagination(rows);

  if (currentUser?.role !== 'ADMIN') {
    return (
      <div>
        <PageHeader
          eyebrow="Configuración"
          title="Gestión de usuarios"
          description="Solo los administradores pueden administrar las cuentas registradas."
          icon={UserCog}
        />
        <Card>
          <EmptyState
            icon={Lock}
            title="Acceso restringido"
            description="Esta sección está disponible únicamente para el rol Administrador."
          />
        </Card>
      </div>
    );
  }

  async function changeRole(
    user: AuthUser,
    nextRole: AuthUser['role'],
    select?: HTMLSelectElement,
  ) {
    const label = ROLE_LABELS[nextRole];
    const accepted = await confirm({
      title: 'Cambiar rol de usuario',
      message: `Vas a cambiar el rol de ${user.fullName} (${user.username}) a ${label}.`,
      detail:
        'Por seguridad se cerrarán sus sesiones activas. El usuario deberá iniciar sesión nuevamente para aplicar el nuevo rol.',
      confirmLabel: 'Cambiar rol',
      tone: 'warning',
      icon: ShieldCheck,
    });
    if (!accepted) {
      if (select) select.value = user.role; // revierte la selección visual
      return;
    }

    setWorkingId(user.id);
    try {
      await setUserRole(user.id, nextRole);
      toast.success(
        `Rol de ${user.username} actualizado a ${label}. El usuario debe iniciar sesión nuevamente.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (error) {
      if (select) select.value = user.role;
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo cambiar el rol.',
      );
    } finally {
      setWorkingId(null);
    }
  }

  async function changeStatus(user: AuthUser) {
    const nextStatus = user.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    const blocking = nextStatus === 'BLOCKED';
    const accepted = await confirm({
      title: blocking ? 'Bloquear usuario' : 'Reactivar usuario',
      message: blocking
        ? `Vas a bloquear a ${user.fullName} (${user.username}).`
        : `Vas a reactivar a ${user.fullName} (${user.username}).`,
      detail: blocking
        ? 'El usuario no podrá iniciar sesión ni realizar operaciones hasta que lo reactives.'
        : 'El usuario podrá volver a iniciar sesión con su contraseña actual.',
      confirmLabel: blocking ? 'Bloquear' : 'Reactivar',
      tone: blocking ? 'warning' : 'primary',
      icon: blocking ? Ban : CheckCircle2,
    });
    if (!accepted) return;

    setWorkingId(user.id);
    try {
      await setUserStatus(user.id, nextStatus);
      toast.success(
        nextStatus === 'BLOCKED'
          ? `Usuario ${user.username} bloqueado.`
          : `Usuario ${user.username} reactivado.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo actualizar el usuario.',
      );
    } finally {
      setWorkingId(null);
    }
  }

  async function remove(user: AuthUser) {
    const accepted = await confirm({
      title: 'Eliminar usuario',
      message: `Vas a eliminar definitivamente a ${user.fullName} (${user.username}).`,
      detail:
        'Esta acción no se puede deshacer. Se cerrarán sus sesiones y perderá el acceso al sistema.',
      confirmLabel: 'Eliminar usuario',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setWorkingId(user.id);
    try {
      await deleteUser(user.id);
      toast.success('Usuario eliminado.');
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar el usuario.',
      );
    } finally {
      setWorkingId(null);
    }
  }

  const active = users.filter((user) => user.status === 'ACTIVE').length;
  const blocked = users.filter((user) => user.status === 'BLOCKED').length;
  const protectedCount = users.filter(
    (user) => user.username === 'webmaster' || user.id === currentUser.id,
  ).length;

  return (
    <div>
      <PageHeader
        eyebrow="Configuración"
        title="Gestión de usuarios"
        description="Cambia el rol de cada cuenta (Usuario, REGIONAL o Administrador), bloquea o elimina usuarios. La cuenta principal webmaster está protegida."
        icon={UserCog}
        actions={
          <Badge variant="brand">
            <ShieldCheck className="h-3 w-3" /> Acceso de administrador
          </Badge>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Usuarios registrados"
          value={formatNumber(users.length)}
          hint="Todas las cuentas"
          icon={Users}
          tone="info"
        />
        <KpiCard
          label="Activos"
          value={formatNumber(active)}
          hint="Pueden iniciar sesión"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Bloqueados"
          value={formatNumber(blocked)}
          hint="Sesiones revocadas"
          icon={Ban}
          tone="danger"
        />
        <KpiCard
          label="Protegidos"
          value={formatNumber(protectedCount)}
          hint="No se pueden gestionar"
          icon={Lock}
          tone="brand"
        />
      </div>

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Cuentas registradas</CardTitle>
            <CardDescription>
              Bloquear un usuario cierra todas sus sesiones activas de inmediato.
            </CardDescription>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar usuario, nombre o correo"
              className="h-9 w-full pl-8 text-xs sm:w-[260px]"
            />
          </div>
        </CardHeader>

        {usersQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando usuarios…
          </div>
        ) : usersQuery.isError ? (
          <div className="px-5 py-10 text-center text-sm text-red-600">
            {usersQuery.error instanceof ApiError
              ? usersQuery.error.message
              : 'No se pudieron cargar los usuarios.'}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={Users}
            title="Sin usuarios"
            description="No hay cuentas que coincidan con la búsqueda."
          />
        ) : (
          <TableWrap className="rounded-none border-x-0 border-b-0">
            <Table>
              <THead>
                <TR>
                  <TH>Usuario</TH>
                  <TH>Nombre</TH>
                  <TH>Rol</TH>
                  <TH>Estado</TH>
                  <TH>Creado</TH>
                  <TH>Último acceso</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {pagination.items.map((user) => {
                  const isSelf = user.id === currentUser.id;
                  const isProtected = user.username === 'webmaster' || isSelf;
                  return (
                    <TR key={user.id}>
                      <TD>
                        <p className="font-mono text-xs font-medium text-neutral-800">
                          {user.username}
                        </p>
                        {isSelf ? (
                          <p className="text-[10px] text-brand-600">Tu cuenta</p>
                        ) : null}
                      </TD>
                      <TD className="max-w-[240px]">
                        <p className="truncate text-xs text-neutral-700">
                          {user.fullName}
                        </p>
                        <p className="truncate text-[10px] text-neutral-400">
                          {user.email ?? 'Sin correo'}
                        </p>
                      </TD>
                      <TD>
                        {isProtected ? (
                          <Badge
                            variant={
                              user.role === 'ADMIN'
                                ? 'brand'
                                : user.role === 'REGIONAL'
                                  ? 'info'
                                  : 'neutral'
                            }
                          >
                            {ROLE_LABELS[user.role]}
                          </Badge>
                        ) : (
                          <Select
                            value={user.role}
                            onChange={(event) =>
                              void changeRole(
                                user,
                                event.target.value as AuthUser['role'],
                                event.target,
                              )
                            }
                            disabled={workingId === user.id}
                            className="h-8 w-[156px] cursor-pointer text-xs"
                            aria-label={`Rol de ${user.username}`}
                          >
                            <option value="USER">Usuario</option>
                            <option value="REGIONAL">REGIONAL</option>
                            <option value="ADMIN">Administrador</option>
                          </Select>
                        )}
                      </TD>
                      <TD>
                        <Badge variant={user.status === 'ACTIVE' ? 'success' : 'danger'}>
                          {user.status === 'ACTIVE' ? 'Activo' : 'Bloqueado'}
                        </Badge>
                      </TD>
                      <TD className="whitespace-nowrap text-[11px] text-neutral-500">
                        {formatDate(user.createdAt)}
                      </TD>
                      <TD className="whitespace-nowrap text-[11px] text-neutral-500">
                        {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Nunca'}
                      </TD>
                      <TD>
                        {isProtected ? (
                          <span className="flex items-center justify-end gap-1 text-[10px] text-neutral-400">
                            <Lock className="h-3 w-3" /> Protegido
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void changeStatus(user)}
                              disabled={workingId === user.id}
                            >
                              {workingId === user.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : user.status === 'ACTIVE' ? (
                                <Ban className="h-3.5 w-3.5" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              {user.status === 'ACTIVE' ? 'Bloquear' : 'Reactivar'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void remove(user)}
                              disabled={workingId === user.id}
                              aria-label={`Eliminar ${user.username}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-neutral-400 hover:text-red-600" />
                            </Button>
                          </div>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </TableWrap>
        )}
        {rows.length > 0 ? (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onChange={pagination.setPage}
          />
        ) : null}
      </Card>

      <p className="mt-4 flex items-start gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-neutral-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        El administrador puede cambiar el rol de cualquier cuenta, salvo la suya
        propia y la cuenta principal webmaster. Los roles Usuario y REGIONAL solo ven
        el menú de Operación; REGIONAL también puede registrar facturas del corte de
        facturación. Los eliminados pierden el acceso permanentemente; si solo
        necesitas suspenderlo, usa «Bloquear».
      </p>
    </div>
  );
}
