import { useLayoutEffect, useMemo, useRef } from 'react';
import { useCol, useNow } from '../lib/hooks';
import { WEEKDAYS, addDays, dayConfig, daySlots, fmtDate, fmtTime, today, weekday, type DayConfig, type Seat, type Shop, type Slot } from '../lib/slots';

import { dealSlots, press } from './motion';

interface Props { shop: Shop; date: string | null; slot: Slot | null; onPick: (date: string, slot: Slot | null) => void }

export function SlotPicker({ shop, date, slot, onPick }: Props) {
  const now = useNow();
  const first = today(now);
  const { rows: overrides } = useCol<DayConfig>('days');
  const special = useMemo(() => new Map(overrides?.map((d) => [d.id, d])), [overrides]);
  const days = Array.from({ length: shop.maxDays }, (_, i) => addDays(first, i));
  const cfg = (d: string) => dayConfig(shop, special.get(d) ?? null, d);
  const usable = (d: string) => daySlots(cfg(d), shop.slot, d, [], now).some((s) => s.left > 0);
  const day = date ?? (overrides && days.find(usable)) ?? null;
  const { rows: seats, error } = useCol<Seat>('seats', 'date', day ?? '-');

  const box = useRef<HTMLDivElement>(null);
  const loaded = !!seats;
  useLayoutEffect(() => { if (loaded && box.current) dealSlots(box.current); }, [day, loaded]);

  if (!overrides) return <p className="muted" role="status">Sandali lang...</p>;
  if (!day) return <p className="note">Wala pang bukas na araw sa ngayon. Tawagan muna ang shop.</p>;
  const slots = seats && daySlots(cfg(day), shop.slot, day, seats, now);
  const group = (title: string, list: Slot[]) => list.length > 0 && (
    <div role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className="slots">
        {list.map((s) => (
          <button key={s.start} type="button" className="slot" disabled={!s.left} aria-pressed={slot?.start === s.start} onClick={(e) => { press(e.currentTarget); onPick(day, s); }}>
            <b>{fmtTime(s.start)}</b>
            {!s.left ? <small>Puno na</small> : s.left === 1 && cfg(day).barbers > 1 && <small>Huling slot</small>}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <>
      <div className="days" role="group" aria-label="Araw">
        {days.map((d, i) => {
          const ok = usable(d);
          return (
            <button key={d} type="button" className="day" disabled={!ok} aria-pressed={d === day} aria-label={`${fmtDate(d)}${ok ? '' : ', sarado'}`} onClick={(e) => { press(e.currentTarget); onPick(d, null); }}>
              <small>{i === 0 ? 'Ngayon' : i === 1 ? 'Bukas' : WEEKDAYS[weekday(d) - 1].slice(0, 3)}</small>
              <b>{Number(d.slice(8))}</b>
              {!ok && <small>Sarado</small>}
            </button>
          );
        })}
      </div>
      <h2 className="dayname">{fmtDate(day)}</h2>
      {error ? <p className="note bad" role="alert">Hindi ma-load ang mga oras. I-refresh ang page.</p>
        : !slots ? <p className="muted" role="status">Sandali lang...</p>
        : !slots.some((s) => s.left) ? <p className="note">Puno na sa araw na ito. Pumili ng ibang araw.</p>
        : <div ref={box}>{group('Umaga', slots.filter((s) => s.start < 720))}{group('Hapon', slots.filter((s) => s.start >= 720 && s.start < 1080))}{group('Gabi', slots.filter((s) => s.start >= 1080))}</div>}
    </>
  );
}
