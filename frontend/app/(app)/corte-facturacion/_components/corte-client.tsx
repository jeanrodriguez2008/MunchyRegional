'use client';

import { Scale } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { ImportPanel } from '@/components/import-panel';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { canManageBilling } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { InvoicesTab } from './invoices-tab';
import { ReconciliationTab } from './reconciliation-tab';

const TABS = [
  { id: 'conciliacion', label: 'Conciliación por OC' },
  { id: 'facturas', label: 'Facturas Munchy → Regional' },
] as const;

type TabId = (typeof TABS)[number]['id'];

/**
 * Corte de facturación: en consignación, Regional paga a Munchy solo lo que
 * vende. Cruza O/C (entradas) + ventas + facturas de Munchy en dos vistas.
 */
export function CorteClient() {
  const { user } = useAuth();
  const canManage = canManageBilling(user);
  const [tab, setTab] = useState<TabId>('conciliacion');

  return (
    <div>
      <PageHeader
        eyebrow="Operación"
        title="Corte de Facturación"
        description="Consignación: Regional paga a Munchy únicamente lo vendido. Cada factura se cruza contra las O/C para ver qué falta facturar."
        icon={Scale}
        actions={<Badge variant="info">Regional paga solo lo vendido</Badge>}
      />

      <div className="mb-4 flex gap-1 rounded-xl border border-neutral-200 bg-neutral-50 p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              'flex-1 rounded-lg px-4 py-2 text-xs font-medium transition-colors',
              tab === item.id
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-500 hover:text-neutral-700',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'conciliacion' ? <ReconciliationTab /> : <InvoicesTab />}

      {canManage ? (
        <div className="mt-4">
          <ImportPanel type="SUPPLIER_INVOICES" />
        </div>
      ) : null}
    </div>
  );
}
