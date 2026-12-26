import { useEffect, useState } from 'react';
import { db, type Data, type Row } from './backend';
import { addDays, dayConfig, daySlots, today, type DayConfig, type Seat, type Shop, type Slot } from './slots';

/** undefined = naglo-load pa, null = wala. */
export function useDoc<T>(path: string | null): { data: T | null | undefined; error: boolean } {
  const [s, set] = useState<{ path: string | null; data?: T | null; error: boolean }>({ path, error: false });
  useEffect(() => path ? db.watchDoc(path, (d) => set({ path, data: d as T | null, error: false }), () => set({ path, error: true })) : undefined, [path]);
  return s.path === path ? { data: s.data, error: s.error } : { data: undefined, error: false };
}
export function useCol<T>(col: string, field?: string, value?: string): { rows: Row<T>[] | undefined; error: boolean } {
  const key = `${col}|${field}|${value}`;
  const [s, set] = useState<{ key: string; rows?: Row<T>[]; error: boolean }>({ key, error: false });
  useEffect(() => db.watchCol(col, field ? [field, value!] : null, (r: Row<Data>[]) => set({ key, rows: r as unknown as Row<T>[], error: false }), () => set({ key, error: true })), [key]);
  return s.key === key ? { rows: s.rows, error: s.error } : { rows: undefined, error: false };
}
/** Nagre-render bawat minuto para mawala ang mga lumipas na oras. */
export function useNow() {
  const [now, set] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => set(Date.now()), 30_000); return () => clearInterval(t); }, []);
  return now;
}

export interface Pick { date: string; slot: Slot }
/** Ang pinakamaagang bakanteng oras. undefined = hinahanap pa, null = wala. */
export function useEarliest(shop: Shop): Pick | null | undefined {
  const now = useNow();
  const { rows: overrides } = useCol<DayConfig>('days');
  const [skip, setSkip] = useState(0);
  const first = today(now);
  const cfg = (d: string) => dayConfig(shop, overrides?.find((o) => o.id === d) ?? null, d);
  const open = overrides && Array.from({ length: shop.maxDays }, (_, i) => addDays(first, i)).filter((d) => daySlots(cfg(d), shop.slot, d, [], now).some((s) => s.left));
  const date = open?.[skip];
  const { rows: seats } = useCol<Seat>('seats', 'date', date ?? '-');
  const slot = date && seats ? daySlots(cfg(date), shop.slot, date, seats, now).find((s) => s.left) : undefined;
  const full = !!date && !!seats && !slot;
  useEffect(() => { if (full) setSkip((n) => n + 1); }, [full, date]);
  if (!open) return undefined;
  if (!date) return null;
  return slot ? { date, slot } : undefined;
}
