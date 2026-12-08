export interface ExistingImportLine {
  id: string;
  key: string | null;
}

export interface ImportRowChanges<T> {
  updates: { id: string; row: T }[];
  creates: T[];
}

export function splitImportRows<T>(
  rows: T[],
  existing: ExistingImportLine[],
  keyForRow: (row: T) => string | null,
): ImportRowChanges<T> {
  const existingByKey = new Map<string, string[]>();
  for (const line of existing) {
    if (line.key === null) continue;
    const ids = existingByKey.get(line.key) ?? [];
    ids.push(line.id);
    existingByKey.set(line.key, ids);
  }

  const updates: ImportRowChanges<T>['updates'] = [];
  const creates: T[] = [];

  for (const row of rows) {
    const key = keyForRow(row);
    const id = key ? existingByKey.get(key)?.shift() : undefined;
    if (id) {
      updates.push({ id, row });
    } else {
      creates.push(row);
    }
  }

  return { updates, creates };
}
