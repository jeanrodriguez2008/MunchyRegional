/** Normaliza fechas a medianoche UTC para evitar corrimientos por zona horaria. */
export function toUtcDate(value: string | Date): Date {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new Error('Fecha inválida');
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }

  const trimmed = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) {
    return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }

  const latin = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (latin) {
    return new Date(Date.UTC(Number(latin[3]), Number(latin[2]) - 1, Number(latin[1])));
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Fecha inválida: ${value}`);
  return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
}

/** Serial de Excel (días desde 1899-12-30) a fecha UTC. */
export function excelSerialToDate(serial: number): Date {
  const epoch = Date.UTC(1899, 11, 30);
  return new Date(epoch + Math.round(serial) * 86_400_000);
}

export function formatIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function dateRange(from?: Date, to?: Date) {
  if (!from && !to) return undefined;
  const exclusiveTo = to ? new Date(to) : undefined;
  if (exclusiveTo) exclusiveTo.setUTCDate(exclusiveTo.getUTCDate() + 1);
  return {
    ...(from ? { gte: from } : {}),
    ...(exclusiveTo ? { lt: exclusiveTo } : {}),
  };
}
