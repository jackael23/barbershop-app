import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import type { Row } from '../lib/backend';
import { SlotFull, bookingId, createBooking, errorText, saveId, saveMe, savedMe } from '../lib/booking';
import { useCol, useDoc, useEarliest, type Pick } from '../lib/hooks';
import { fmtDate, fmtTime, nearDate, normalizePhone, peso, type Booking, type Service, type Shop, type Slot } from '../lib/slots';
import { CutPhoto } from '../ui/CutArt';
import { Pole } from '../ui/Pole';
import { printTicket } from '../ui/motion';
import { SlotPicker } from '../ui/SlotPicker';
import { CalendarButtons, Ticket } from '../ui/Ticket';
import { smoothly } from '../ui/transition';

type Step = 'gupit' | 'oras' | 'detalye' | 'tapos';

export function Book({ shop, go }: { shop: Shop; go: (to: string) => void }) {
  const { rows, error } = useCol<Service>('services');
  const [step, setStep] = useState<Step>('gupit');
  const [service, setService] = useState<Row<Service> | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState(() => savedMe().name);
  const [phone, setPhone] = useState(() => savedMe().phone);
  const [bad, setBad] = useState<{ name?: string; phone?: string }>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) { title.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'instant' }); } moved.current = true; }, [step]);

  // Bawat hakbang ay nasa history, para gumana ang back button at swipe ng phone.
  const skipped = useRef(false);
  const forward = (to: Step) => { history.pushState({ step: to }, ''); setMsg(''); smoothly(() => setStep(to)); };
  const finished = useRef(false);
  useEffect(() => {
    // Burahin agad ang lumang mensahe, bago ang animation, para hindi mabura ang bagong mensahe.
    const f = (e: PopStateEvent) => { setMsg(''); smoothly(() => {
      if (finished.current || !e.state?.step) {
        if (finished.current) { finished.current = false; setDone(null); setService(null); setSlot(null); setDate(null); }
        setStep('gupit');
      } else setStep(e.state.step);
    }); };
    addEventListener('popstate', f); return () => removeEventListener('popstate', f);
  }, []);

  const finish = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (step === 'tapos' && finish.current) printTicket(finish.current); }, [step]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const tel = normalizePhone(phone);
    const errs = { name: name.trim().length < 2 ? 'Ilagay ang pangalan mo.' : undefined, phone: tel ? undefined : 'Dapat 11 digits, halimbawa 0917 123 4567.' };
    setBad(errs); setMsg('');
    if (errs.name || !tel) { document.getElementById(errs.name ? 'name' : 'phone')?.focus(); return; }
    setBusy(true);
    try {
      const b = await createBooking({ shop, service: service!, date: date!, slot: slot!, name, phone: tel });
      saveId(bookingId(b)); saveMe({ name: b.name, phone: tel }); finished.current = true; smoothly(() => { setDone(b); setStep('tapos'); });
    } catch (err) {
      if (err instanceof SlotFull) {
        if (skipped.current) { skipped.current = false; history.replaceState({ step: 'oras' }, ''); setStep('oras'); }
        else await new Promise<void>((ok) => { addEventListener('popstate', () => setTimeout(ok), { once: true }); history.back(); });
        setSlot(null);
      }
      setMsg(errorText(err));
    } finally { setBusy(false); }
  };

  const choose = (s: Row<Service>) => {
    // Pangalanan muna ang piniling litrato para siya ang gumalaw papunta sa susunod na screen.
    flushSync(() => setService(s));
    skipped.current = !!slot;
    forward(slot ? 'detalye' : 'oras');
  };
  const back = <button type="button" className="back" onClick={() => history.back()}><ArrowLeft size={18} aria-hidden /> Bumalik</button>;
  const alert = msg && <p className="note bad" role="alert">{msg}</p>;

  if (step === 'tapos' && done) return (
    <div className="finish" ref={finish}>
      <span className="tick" aria-hidden="true"><Check size={34} strokeWidth={3} /></span>
      <h1 ref={title} tabIndex={-1}>Naka-book ka na</h1>
      <Ticket b={done} />
      <p>I-screenshot mo ito. Kailangan ang code at number mo kapag ililipat o ika-cancel ang booking.</p>
      <div className="remind"><h2>Magpaalala sa calendar</h2><CalendarButtons b={done} shop={shop} /></div>
      <button className="btn quiet" type="button" onClick={() => go('/booking')}>Tingnan ang booking ko</button>
    </div>
  );

  if (step !== 'gupit' && service) return (
    <div className="flow">
      {back}
      <aside className="chosen">
        <CutPhoto name={service.name} photo={service.photo} />
        <div><b>{service.name}</b><span className="price">{peso(service.price)}</span>
          {slot && date ? <p>{fmtDate(date)}<i>, </i><br /><strong>{fmtTime(slot.start)}</strong></p> : <p>Wala pang napiling oras</p>}</div>
      </aside>
      <section>
        {step === 'oras' ? <>
          <h1 ref={title} tabIndex={-1}>Kailan ka pupunta?</h1>
          {alert}
          <SlotPicker shop={shop} date={date} slot={slot} onPick={(d, s) => { setDate(d); setSlot(s); setMsg(''); }} />
          {slot && date && <div className="bar"><span>{nearDate(date)}<b>{fmtTime(slot.start)}</b></span><button className="btn main" type="button" onClick={() => { skipped.current = false; forward('detalye'); }}>Ituloy</button></div>}
        </> : <>
          <h1 ref={title} tabIndex={-1}>Kanino ang booking?</h1>
          <form onSubmit={submit} noValidate>
            <Field id="name" label="Pangalan" value={name} set={setName} error={bad.name} autoComplete="name" maxLength={60} />
            <Field id="phone" label="Cellphone number" value={phone} set={setPhone} error={bad.phone} autoComplete="tel" type="tel" maxLength={20} hint="Shop lang ang makakakita nito." />
            {alert}
            <button className="btn main full" disabled={busy}>{busy ? 'Bino-book...' : 'I-book na'}</button>
            <p className="muted">Sa shop ka na magbabayad.</p>
          </form>
        </>}
      </section>
    </div>
  );

  const list = rows?.filter((s) => s.active).sort((a, b) => a.order - b.order);
  return (
    <>
      <Hero shop={shop} pick={slot && date ? { date, slot } : null} onPick={(p) => { setDate(p.date); setSlot(p.slot); document.getElementById('gupit')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} />
      <section id="gupit" className="cuts-wrap">
        <div className="cuts-head"><h2 ref={title} tabIndex={-1}>Pumili ng gupit</h2>
          {slot && date && <p className="picked">Oras mo: <b>{nearDate(date)}, {fmtTime(slot.start)}</b><button type="button" aria-label="Alisin ang napiling oras" onClick={() => { setSlot(null); setDate(null); }}><X size={18} aria-hidden /></button></p>}</div>
        {error ? <p className="note bad" role="alert">Hindi ma-load ang mga gupit. I-refresh ang page.</p>
          : !list ? <p className="muted" role="status">Sandali lang...</p>
          : !list.length ? <p className="note">Wala pang nakalistang gupit. Tawagan muna ang shop.</p>
          : <ul className="cuts">{list.map((s) => (
            <li key={s.id}><button type="button" className={s.id === service?.id ? 'on' : ''} onClick={() => choose(s)}>
              <CutPhoto name={s.name} photo={s.photo} /><span className="cut">{s.name}</span><span className="price">{peso(s.price)}</span>
            </button></li>))}</ul>}
      </section>
    </>
  );
}

function Hero({ shop, pick, onPick }: { shop: Shop; pick: Pick | null; onPick: (p: Pick) => void }) {
  const early = useEarliest(shop);
  const { data: cover } = useDoc<{ photo: string }>('settings/cover');
  return (
    <section className={cover?.photo ? 'hero photo' : 'hero'}>
      {cover?.photo && <img className="cover" src={cover.photo} alt={`Loob ng ${shop.name}`} />}
      <div className="hero-in">
        <h1>Magpagupit nang walang pila</h1>
        <p className="lead">Piliin ang gupit at oras. May nakalaan nang upuan pagdating mo.</p>
        {early === null ? <p>Puno pa ang mga susunod na araw. Tawagan muna ang shop.</p>
          : <button type="button" className="early" disabled={!early} onClick={() => early && onPick(early)}>
            <span>Pinakamaagang bakante</span>
            <b>{early ? `${nearDate(early.date)}, ${fmtTime(early.slot.start)}` : 'Hinahanap...'}</b>
            {early && <em>{pick?.date === early.date && pick.slot.start === early.slot.start ? 'Napili na' : 'Kunin ang oras na ito'}</em>}
          </button>}
      </div>
      <Pole />
    </section>
  );
}

interface FieldProps { id: string; label: string; value: string; set: (v: string) => void; error?: string; hint?: string; type?: string; autoComplete?: string; maxLength?: number }
export function Field({ id, label, value, set, error, hint, ...rest }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} value={value} onChange={(e) => set(e.target.value)} aria-invalid={!!error} aria-describedby={`${id}-msg`} {...rest} />
      <small id={`${id}-msg`} className={error ? 'err' : ''}>{error || hint}</small>
    </div>
  );
}
