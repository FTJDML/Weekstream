import { z } from "zod";

/** Kleine helpers om FormData veilig naar getypeerde waarden te lezen. */

export function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (v === null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

export function reqStr(fd: FormData, key: string, label = key): string {
  const s = str(fd, key);
  if (!s) throw new Error(`Verplicht veld ontbreekt: ${label}`);
  return s;
}

export function num(fd: FormData, key: string): number | null {
  const s = str(fd, key);
  if (s === null) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function int(fd: FormData, key: string): number | null {
  const n = num(fd, key);
  return n === null ? null : Math.round(n);
}

export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

export function date(fd: FormData, key: string): Date | null {
  const s = str(fd, key);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Valideert een enum-waarde; ongeldige waarden worden null. */
export function enumVal<T extends readonly [string, ...string[]]>(
  fd: FormData,
  key: string,
  values: T,
): T[number] | null {
  const s = str(fd, key);
  if (!s) return null;
  const parsed = z.enum(values).safeParse(s);
  return parsed.success ? parsed.data : null;
}

export function reqEnum<T extends readonly [string, ...string[]]>(
  fd: FormData,
  key: string,
  values: T,
  fallback: T[number],
): T[number] {
  return enumVal(fd, key, values) ?? fallback;
}

/**
 * Leest herhaalbare kaarten uit één formulier. Velden heten
 * `<prefix>[<index>].<field>`; verwijderde kaarten sturen `__deleted`.
 */
export function rows(
  fd: FormData,
  prefix: string,
): { index: string; get: (field: string) => string | null; raw: FormData }[] {
  const indices = new Set<string>();
  const re = new RegExp(`^${prefix}\\[([^\\]]+)\\]\\.`);
  for (const key of fd.keys()) {
    const m = key.match(re);
    if (m) indices.add(m[1]);
  }
  return [...indices]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((index) => ({
      index,
      raw: fd,
      get: (field: string) => {
        const v = fd.get(`${prefix}[${index}].${field}`);
        if (v === null) return null;
        const s = String(v).trim();
        return s.length ? s : null;
      },
    }));
}

export function rowBool(
  row: { get: (f: string) => string | null },
  field: string,
): boolean {
  const v = row.get(field);
  return v === "on" || v === "true" || v === "1";
}

export function rowInt(
  row: { get: (f: string) => string | null },
  field: string,
): number | null {
  const v = row.get(field);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}
