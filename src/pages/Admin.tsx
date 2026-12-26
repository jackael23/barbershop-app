import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Minus, Phone, Plus } from 'lucide-react';
import { Loading } from '../App';
import { db, type Data, type Row, type User } from '../lib/backend';
import { bookingId, errorText, setStatus } from '../lib/booking';
import { useCol, useDoc } from '../lib/hooks';
import { shrinkPhoto } from '../lib/photo';
import { WEEKDAYS, addDays, dayConfig, fmtDate, fmtTime, fromInput, newCode, peso, toInput, today, type Booking, type DayConfig, type Service, type Shop, type Status } from '../lib/slots';
import { CutPhoto } from '../ui/CutArt';
import { STATUS } from '../ui/Ticket';
import { Field } from './Book';

const write = (path: string, d: Data | null) => db.transact(async (t) => { if (d) t.set(path, d); else t.del(path); });
const DEFAULT_SHOP: Shop = {
  name: '', address: '', phone: '', messenger: '', slot: 30, maxDays: 14,
  hours: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, { open: d !== 7, from: 540, to: 1140, barbers: 2 }])),
};
type Tab = 'bookings' | 'gupit' | 'shop';

export default function Admin({ shop }: { shop: Shop | null | undefined }) {
  const [user, setUser] = useState<User | null>();
  const [msg, setMsg] = useState('');
  useEffect(() => db.onUser(setUser), []);
  if (user === undefined || shop === undefined) return <Loading />;
  if (!user) return (
    <><h1>Para sa may-ari</h1><p>Mag-login para makita ang mga booking at maayos ang shop.</p>
      {msg && <p className="note bad" role="alert">{msg}</p>}
      <button className="btn main" type="button" onClick={() => db.signIn().catch(() => setMsg('Hindi natuloy ang login. Subukan ulit.'))}>Mag-login gamit ang Google</button></>
  );
  return <Gate user={user} shop={shop} />;
}

function Gate({ user, shop }: { user: User; shop: Shop | null }) {
  const { data: admin, error } = useDoc<Data>(`admins/${user.uid}`);
  const [tab, setTab] = useState<Tab>(shop ? 'bookings' : 'shop');
  const out = <button className="btn quiet" type="button" onClick={() => db.signOut()}>Mag-logout</button>;
  if (error) return <><p className="note bad" role="alert">Hindi ma-check ang account. I-refresh ang page.</p>{out}</>;
  if (admin === undefined) return <Loading />;
  if (!admin) return (
    <><h1>Hindi pa admin ang account na ito</h1>
      <p>Sa Firebase Console, buksan ang Firestore, gumawa ng collection na <code>admins</code>, at gamitin ito bilang Document ID:</p>
      <p className="uid"><code>{user.uid}</code></p>{out}</>
  );
  const tabs: [Tab, string][] = [['bookings', 'Bookings'], ['gupit', 'Mga gupit'], ['shop', 'Oras at shop']];
  return (
    <>
      <div className="tabs">{tabs.map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === 'bookings' ? (shop ? <Bookings shop={shop} /> : <p className="note">I-set muna ang oras ng shop.</p>) : tab === 'gupit' ? <Services /> : <ShopForm shop={shop} />}
      <div className="logout">{out}</div>
    </>
  );
}

function Bookings({ shop }: { shop: Shop }) {
  const [date, setDate] = useState(today);
  const { rows, error } = useCol<Booking>('bookings', 'date', date);
  const { data: override } = useDoc<DayConfig>(`days/${date}`);
  const [msg, setMsg] = useState('');
  const [ask, setAsk] = useState('');
  const cfg = dayConfig(shop, override ?? null, date);
  const list = rows?.slice().sort((a, b) => a.start - b.start || a.seat - b.seat);
  const live = list?.filter((b) => b.status !== 'cancelled') ?? [];
  const peak = Math.max(0, ...live.map((b) => live.filter((x) => x.start === b.start).length));
  const run = (p: Promise<unknown>) => { setMsg(''); setAsk(''); p.catch((e) => setMsg(errorText(e))); };
  const setDay = (d: Partial<DayConfig>) => run(write(`days/${date}`, { open: cfg.open, from: cfg.from, to: cfg.to, barbers: cfg.barbers, ...d }));
  const mark = (b: Booking, s: Status) => run(setStatus(b, b.status === s ? 'booked' : s));
  return (
    <>
      <div className="daynav">
        <button className="btn icon" type="button" aria-label="Nakaraang araw" onClick={() => setDate(addDays(date, -1))}><ChevronLeft aria-hidden /></button>
        <h1>{fmtDate(date)}</h1>
        <button className="btn icon" type="button" aria-label="Susunod na araw" onClick={() => setDate(addDays(date, 1))}><ChevronRight aria-hidden /></button>
        {date !== today() && <button className="btn quiet" type="button" onClick={() => setDate(today())}>Ngayon</button>}
      </div>
      {override !== undefined && <div className="dayset">
        {cfg.open ? <>
          <span>Bukas {fmtTime(cfg.from)} hanggang {fmtTime(cfg.to)}</span>
          <span className="stepper"><button className="btn icon" type="button" aria-label="Bawasan ang barbero" disabled={cfg.barbers <= 1} onClick={() => setDay({ barbers: cfg.barbers - 1 })}><Minus size={18} aria-hidden /></button>
            <b>{cfg.barbers} barbero</b><button className="btn icon" type="button" aria-label="Dagdagan ang barbero" disabled={cfg.barbers >= 20} onClick={() => setDay({ barbers: cfg.barbers + 1 })}><Plus size={18} aria-hidden /></button></span>
          <button className="btn quiet" type="button" onClick={() => setDay({ open: false })}>Isara ang araw na ito</button>
        </> : <><span><b>Sarado</b> sa araw na ito</span><button className="btn quiet" type="button" onClick={() => setDay({ open: true })}>Buksan</button></>}
        {override && <button className="btn quiet" type="button" onClick={() => run(write(`days/${date}`, null))}>Ibalik sa karaniwan</button>}
      </div>}
      {live.length > 0 && !cfg.open && <p className="note bad">May {live.length} booking pa sa araw na ito. Tawagan sila para mailipat o ma-cancel.</p>}
      {cfg.open && peak > cfg.barbers && <p className="note bad">May oras na {peak} ang naka-book pero {cfg.barbers} lang ang barbero. Tawagan ang sosobra.</p>}
      {msg && <p className="note bad" role="alert">{msg}</p>}
      {error ? <p className="note bad" role="alert">Hindi ma-load ang bookings. I-refresh ang page.</p> : !list ? <Loading /> : !list.length ? <p className="note">Wala pang naka-book sa araw na ito.</p> : <>
        <p className="muted">{live.length} booking, {live.filter((b) => b.status === 'done').length} tapos na</p>
        <ul className="bookings">{list.map((b) => { const id = bookingId(b); return (
          <li key={id} className={b.status}>
            <b className="time">{fmtTime(b.start)}</b>
            <div className="who"><b>{b.name}</b><span>{b.serviceName}, {peso(b.price)}</span><a href={`tel:${b.phone}`}><Phone size={15} aria-hidden /> {b.phone}</a></div>
            {b.status === 'cancelled' ? <span className="muted">{STATUS.cancelled}</span>
              : ask === id ? <div className="marks"><span>I-cancel ang booking?</span><button className="btn danger" type="button" onClick={() => run(setStatus(b, 'cancelled'))}>Oo, i-cancel</button><button className="btn" type="button" onClick={() => setAsk('')}>Huwag na lang</button></div>
              : <div className="marks">{(['arrived', 'done', 'noshow'] as const).map((s) => <button key={s} type="button" className="btn" aria-pressed={b.status === s} onClick={() => mark(b, s)}>{STATUS[s]}</button>)}<button type="button" className="btn quiet" onClick={() => setAsk(id)}>I-cancel</button></div>}
          </li>); })}</ul></>}
    </>
  );
}

function Services() {
  const { rows, error } = useCol<Service>('services');
  const [edit, setEdit] = useState<Row<Service> | null>(null);
  const list = rows?.slice().sort((a, b) => a.order - b.order);
  if (edit) return <ServiceForm key={edit.id} s={edit} done={() => setEdit(null)} />;
  const add = () => setEdit({ id: newCode(), name: '', price: 0, photo: '', active: true, order: Math.max(0, ...(rows ?? []).map((s) => s.order)) + 1 });
  return (
    <>
      <h1>Mga gupit</h1>
      {error ? <p className="note bad" role="alert">Hindi ma-load. I-refresh ang page.</p> : !list ? <Loading /> : <>
        {!list.length && <p className="note">Wala pang gupit. Magdagdag ng una para makapag-book na ang mga customer.</p>}
        <ul className="bookings">{list.map((s) => <li key={s.id} className={s.active ? '' : 'cancelled'}>
          <CutPhoto name={s.name} photo={s.photo} />
          <div className="who"><b>{s.name}</b><span>{peso(s.price)}{!s.active && ', nakatago'}</span></div>
          <button className="btn" type="button" aria-label={`I-edit ang ${s.name}`} onClick={() => setEdit(s)}>I-edit</button></li>)}</ul>
        <button className="btn main" type="button" onClick={add}><Plus size={18} aria-hidden /> Magdagdag ng gupit</button></>}
    </>
  );
}

function ServiceForm({ s, done }: { s: Row<Service>; done: () => void }) {
  const [name, setName] = useState(s.name);
  const [price, setPrice] = useState(s.price ? String(s.price) : '');
  const [photo, setPhoto] = useState(s.photo);
  const [active, setActive] = useState(s.active);
  const [msg, setMsg] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const p = Number(price);
    if (name.trim().length < 2) return setMsg('Ilagay ang pangalan ng gupit.');
    if (!Number.isInteger(p) || p < 1) return setMsg('Ilagay ang presyo na buong piso, halimbawa 150.');
    try { await write(`services/${s.id}`, { name: name.trim(), price: p, photo, active, order: s.order }); done(); } catch (err) { setMsg(errorText(err)); }
  };
  const pick = async (f?: File) => { if (f) try { setPhoto(await shrinkPhoto(f)); setMsg(''); } catch { setMsg('Hindi mabasa ang litrato. Subukan ang JPG o PNG.'); } };
  return (
    <form onSubmit={save} noValidate>
      <h1>{s.name ? `I-edit: ${s.name}` : 'Bagong gupit'}</h1>
      <Field id="sname" label="Pangalan ng gupit" value={name} set={setName} maxLength={60} />
      <Field id="sprice" label="Presyo (₱)" value={price} set={setPrice} type="number" />
      <div className="field"><label htmlFor="sphoto">Litrato</label><small>Kapag walang litrato, drawing na bagay sa pangalan ng gupit ang lalabas.</small>{photo && <img src={photo} alt="Litrato ng gupit" width={120} height={120} />}
        <input id="sphoto" type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />{photo && <button className="btn quiet" type="button" onClick={() => setPhoto('')}>Tanggalin ang litrato</button>}</div>
      <label className="check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Ipakita sa mga customer</label>
      {msg && <p className="note bad" role="alert">{msg}</p>}
      <div className="row"><button className="btn main">I-save</button><button className="btn" type="button" onClick={done}>Bumalik</button></div>
    </form>
  );
}

function ShopForm({ shop }: { shop: Shop | null }) {
  const [f, setF] = useState<Shop>(shop ?? DEFAULT_SHOP);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const { data: cover } = useDoc<{ photo: string }>('settings/cover');
  const [coverMsg, setCoverMsg] = useState('');
  const pickCover = async (file?: File) => {
    if (!file) return;
    let photo: string;
    try { photo = await shrinkPhoto(file, true); } catch { return setCoverMsg('Hindi mabasa ang litrato. Subukan ang JPG o PNG.'); }
    try { await write('settings/cover', { photo }); setCoverMsg('Na-save na ang litrato.'); } catch (e) { setCoverMsg(errorText(e)); }
  };
  const set = (d: Partial<Shop>) => { setF({ ...f, ...d }); setMsg(null); };
  const hour = (d: number, c: Partial<DayConfig>) => set({ hours: { ...f.hours, [d]: { ...f.hours[d], ...c } } });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const bad = (t: string) => setMsg({ ok: false, t });
    if (f.name.trim().length < 2) return bad('Ilagay ang pangalan ng shop.');
    if (f.messenger && !f.messenger.startsWith('https://')) return bad('Dapat nagsisimula sa https:// ang Messenger link.');
    if (!Number.isInteger(f.maxDays) || f.maxDays < 1 || f.maxDays > 60) return bad('Dapat 1 hanggang 60 araw ang puwedeng i-book.');
    for (let d = 1; d <= 7; d++) {
      const h = f.hours[d];
      if (!h.open) continue;
      if (!Number.isInteger(h.from) || !Number.isInteger(h.to) || h.to - h.from < f.slot) return bad(`I-check ang oras sa ${WEEKDAYS[d - 1]}.`);
      if (!Number.isInteger(h.barbers) || h.barbers < 1 || h.barbers > 20) return bad(`Dapat 1 hanggang 20 ang barbero sa ${WEEKDAYS[d - 1]}.`);
    }
    try { await write('settings/shop', { ...f, name: f.name.trim() }); setMsg({ ok: true, t: 'Na-save na.' }); } catch (err) { bad(errorText(err)); }
  };
  return (
    <form onSubmit={save} noValidate>
      <h1>Oras at shop</h1>
      <Field id="shname" label="Pangalan ng shop" value={f.name} set={(v) => set({ name: v })} maxLength={60} />
      <Field id="shaddr" label="Address" value={f.address} set={(v) => set({ address: v })} maxLength={160} />
      <Field id="shtel" label="Number ng shop" value={f.phone} set={(v) => set({ phone: v })} type="tel" maxLength={20} />
      <Field id="shmsg" label="Messenger link" value={f.messenger} set={(v) => set({ messenger: v })} type="url" hint="Halimbawa: https://m.me/pangalan-ng-page" />
      <div className="field"><label htmlFor="cover">Litrato ng shop</label><small>Ito ang malaking litrato sa unang page. Mas maganda kung pahalang.</small>
        {cover?.photo && <img className="coverthumb" src={cover.photo} alt="Litrato ng shop" />}
        <input id="cover" type="file" accept="image/*" onChange={(e) => pickCover(e.target.files?.[0])} />
        {cover?.photo && <button className="btn quiet" type="button" onClick={() => write('settings/cover', null).then(() => setCoverMsg('Natanggal na.'), (e) => setCoverMsg(errorText(e)))}>Tanggalin ang litrato</button>}
        {coverMsg && <small role="status">{coverMsg}</small>}</div>
      <h2>Oras bawat araw</h2>
      <ul className="week">{WEEKDAYS.map((w, i) => { const d = i + 1, h = f.hours[d]; return (
        <li key={w}>
          <label className="check"><input type="checkbox" checked={h.open} onChange={(e) => hour(d, { open: e.target.checked })} /> <b>{w}</b></label>
          {h.open ? <div className="hours">
            <label>Bukas <input type="time" aria-label={`${w}, oras ng bukas`} value={toInput(h.from || 0)} onChange={(e) => hour(d, { from: fromInput(e.target.value) })} /></label>
            <label>Sara <input type="time" aria-label={`${w}, oras ng sara`} value={toInput(h.to || 0)} onChange={(e) => hour(d, { to: fromInput(e.target.value) })} /></label>
            <label>Barbero <input type="number" min={1} max={20} aria-label={`${w}, bilang ng barbero`} value={h.barbers || ''} onChange={(e) => hour(d, { barbers: Number(e.target.value) })} /></label>
          </div> : <span className="muted">Sarado</span>}
        </li>); })}</ul>
      <div className="field"><label htmlFor="slot">Haba ng bawat slot</label>
        <select id="slot" value={f.slot} onChange={(e) => set({ slot: Number(e.target.value) })}>{[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minuto</option>)}</select>
        {shop && f.slot !== shop.slot && <small className="err">Baka magkapatong ang mga dating booking. Mas mabuting palitan ito kapag wala pang naka-book.</small>}</div>
      <Field id="max" label="Ilang araw pauna puwedeng mag-book" value={f.maxDays ? String(f.maxDays) : ''} set={(v) => set({ maxDays: Number(v) })} type="number" />
      {msg && <p className={msg.ok ? 'note good' : 'note bad'} role="alert">{msg.t}</p>}
      <button className="btn main">I-save</button>
    </form>
  );
}
