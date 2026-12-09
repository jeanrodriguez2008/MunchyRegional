'use client';

import { useEffect, useState } from 'react';
import { ImportPanel } from '@/components/import-panel';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Label, Select } from '@/components/ui/field';
import type { ImportType } from '@/lib/types';

const UPLOAD_TYPES: { type: ImportType; label: string }[] = [
  { type: 'ENTRIES', label: 'Despachos / Entradas' },
  { type: 'INVOICES', label: 'Facturación Regional' },
  { type: 'RETURNS', label: 'Devoluciones' },
  { type: 'STOCK_COUNTS', label: 'Inventario físico' },
  { type: 'OPENING_STOCKS', label: 'Inventario inicial' },
  { type: 'SUPPLIER_INVOICES', label: 'Corte de facturación' },
];

export function BulkUploadDialog({
  open,
  onClose,
  initialType = 'ENTRIES',
}: {
  open: boolean;
  onClose: () => void;
  initialType?: ImportType;
}) {
  const [type, setType] = useState<ImportType>(initialType);

  useEffect(() => {
    if (open) setType(initialType);
  }, [open, initialType]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Carga masiva de archivos"
      description="Elige el tipo de carga, descarga la plantilla si la necesitas y sube tu Excel. Nada se aplica al inventario hasta que confirmes."
      size="xl"
      footer={
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="sm:max-w-sm">
          <Label htmlFor="import-type">Tipo de carga</Label>
          <Select
            id="import-type"
            value={type}
            onChange={(event) => setType(event.target.value as ImportType)}
          >
            {UPLOAD_TYPES.map((option) => (
              <option key={option.type} value={option.type}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <ImportPanel key={type} type={type} embedded onCommitted={onClose} />
      </div>
    </Dialog>
  );
}
