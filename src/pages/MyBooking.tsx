import { useState, type FormEvent } from 'react';
import { db } from '../lib/backend';
import { errorText, moveBooking, saveId, savedIds, setStatus } from '../lib/booking';
import { useDoc, useNow } from '../lib/hooks';
import { fmtDate, fmtTime, normalizePhone, startsAt, type Booking, type Shop, type Slot } from '../lib/slots';
import { SlotPicker } from '../ui/SlotPicker';
import { CalendarButtons, Ticket } from '../ui/Ticket';
import { Field } from './Book';

export function MyBooking({ shop }: { shop: Shop }) {
  const [ids, setIds] = useState(savedIds);
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const find = async (e: FormEvent) => {
    e.preventDefault(); setMsg('');
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, ''), tel = normalizePhone(phone);
    if (c.length !== 8 || !tel) { setMsg('Ilagay ang 8-character na code at ang 11-digit na number na ginamit mo.'); return; }
    setBusy(true);
    try {
      const id = `${c}_${tel}`;
      if (await db.get(`bookings/${id}`)) { saveId(id); setIds(savedIds()); setCode(''); setPhone(''); }
      else setMsg('Walang nahanap. I-check kung tama ang code at number.');
    } catch (err) { setMsg(errorText(err)); } finally { setBusy(false); }
  };

  return (
    <>
      <h1>Booking ko</h1>
      {ids.map((id) => <One key={id} id={id} shop={shop} />)}
      <form onSubmit={find} noValidate className="find">
        <h2>{ids.length ? 'Maghanap ng ibang booking' : 'Hanapin ang booking mo'}</h2>
        <Field id="code" label="Booking code" value={code} set={setCode} autoComplete="off" maxLength={12} />
        <Field id="tel" label="Cellphone number" value={phone} set={setPhone} type="tel" autoComplete="tel" maxLength={20} />
        {msg && <p className="note bad" role="alert">{msg}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Hinahanap...' : 'Hanapin'}</button>
      </form>
    </>
  );
}

function One({ id, shop }: { id: string; shop: Shop }) {
  const { data: b, error } = useDoc<Booking>(`bookings/${id}`);
  const now = useNow();
  const [mode, setMode] = useState<'' | 'move' | 'cancel'>('');
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (error) return <p className="note bad" role="alert">Hindi ma-load ang booking. I-refresh ang page.</p>;
  if (!b) return null;
  const run = async (f: () => Promise<void>) => {
    setBusy(true); setMsg('');
    try { await f(); setMode(''); } catch (e) { setMsg(errorText(e)); } finally { setSlot(null); setBusy(false); }
  };
  const canChange = b.status === 'booked' && startsAt(b) > now;
  const same = slot && date === b.date && slot.start === b.start;
  return (
    <section className="mine">
      <Ticket b={b} />
      {msg && <p className="note bad" role="alert">{msg}</p>}
      {canChange && mode === '' && <>
        <div className="row"><button className="btn" type="button" onClick={() => setMode('move')}>Ilipat ang oras</button><button className="btn danger" type="button" onClick={() => setMode('cancel')}>I-cancel</button></div>
        <details><summary>Ilagay sa calendar</summary><CalendarButtons b={b} shop={shop} /></details>
      </>}
      {mode === 'cancel' && <div className="note"><p>Sigurado kang ika-cancel ang booking na ito?</p><div className="row">
        <button className="btn danger" type="button" disabled={busy} onClick={() => run(() => setStatus(b, 'cancelled'))}>{busy ? 'Kinakansela...' : 'Oo, i-cancel'}</button>
        <button className="btn" type="button" onClick={() => setMode('')}>Huwag na lang</button></div></div>}
      {mode === 'move' && <div className="move"><h2>Pumili ng bagong oras</h2>
        <SlotPicker shop={shop} date={date} slot={slot} onPick={(d, s) => { setDate(d); setSlot(s); }} />
        {same && <p className="note">Ito na ang oras mo ngayon. Pumili ng iba.</p>}
        <div className="row"><button className="btn main" type="button" disabled={!slot || !!same || busy} onClick={() => run(() => moveBooking(b, shop, date!, slot!))}>
          {busy ? 'Inililipat...' : slot && date && !same ? `Ilipat sa ${fmtDate(date)}, ${fmtTime(slot.start)}` : 'Ilipat'}</button>
          <button className="btn" type="button" onClick={() => { setMode(''); setSlot(null); }}>Huwag na lang</button></div></div>}
    </section>
  );
}
