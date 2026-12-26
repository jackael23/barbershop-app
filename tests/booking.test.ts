import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryBackend } from '../src/dev/memory';
import { SERVER_TIME, useBackend, type Data } from '../src/lib/backend';
import { SlotFull, bookingId, createBooking, moveBooking, setStatus } from '../src/lib/booking';
import { daySlots, fmtDate, fmtTime, newCode, normalizePhone, today, weekday, type Booking, type Shop } from '../src/lib/slots';

const rules = readFileSync('firestore.rules', 'utf8');
const NOW = Date.parse('2027-01-04T01:10:00Z'); // Lunes 9:10 AM sa Pilipinas
const day = { open: true, from: 540, to: 720, barbers: 2 };
const shop: Shop = { name: 'Test', address: '', phone: '', messenger: '', slot: 30, maxDays: 14, hours: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, { ...day, open: d !== 7 }])) };
const service = { id: 's1', name: 'Barber cut', price: 150, photo: '', active: true, order: 0 };
const TUE = '2027-01-05';
const slot = (start: number) => ({ start, end: start + 30, left: 1 });
const book = (over: Partial<Parameters<typeof createBooking>[0]> = {}) => createBooking({ shop, service, date: TUE, slot: slot(600), name: 'Juan', phone: '09171234567', ...over });

let now = NOW; let be: ReturnType<typeof memoryBackend>;
const count = (col: string) => Object.keys(be.docs()).filter((p) => p.startsWith(`${col}/`)).length;
const as = (admin: boolean) => {
  const docs = be?.docs() ?? {};
  be = memoryBackend(rules, { now: () => now, user: admin ? { uid: 'boss', email: '' } : null });
  Object.entries(docs).forEach(([p, d]) => be.seed(p, d)); useBackend(be);
};
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' });

beforeEach(() => {
  now = NOW; be = memoryBackend(rules, { now: () => now }); useBackend(be);
  be.seed('settings/shop', shop); be.seed('services/s1', service); be.seed('admins/boss', { ok: true });
});

describe('slots', () => {
  it('tinatanggal ang lumipas na oras at binibilang ang bakante', () => {
    const s = daySlots(day, 30, '2027-01-04', [{ date: '2027-01-04', start: 600, end: 630 }, { date: '2027-01-04', start: 600, end: 630 }, { date: '2027-01-04', start: 630, end: 660 }], NOW);
    expect(s.map((x) => [x.start, x.left])).toEqual([[570, 2], [600, 0], [630, 1], [660, 2], [690, 2]]);
  });
  it('petsa, oras, number, code', () => {
    expect(today(Date.parse('2026-12-31T16:30:00Z'))).toBe('2027-01-01');
    expect([weekday('2027-01-04'), weekday('2027-01-10')]).toEqual([1, 7]);
    expect(fmtDate(TUE)).toBe('Martes, Enero 5');
    expect([fmtTime(0), fmtTime(720), fmtTime(810)]).toEqual(['12:00 AM', '12:00 PM', '1:30 PM']);
    for (const p of ['0917-123-4567', '+63 917 123 4567', '9171234567']) expect(normalizePhone(p)).toBe('09171234567');
    expect(normalizePhone('12345')).toBeNull();
    expect(newCode()).toMatch(/^[2-9A-Z]{8}$/);
  });
});

describe('booking', () => {
  it('nakakapag-book hanggang sa bilang ng barbero lang, kahit sabay-sabay', async () => {
    const r = await Promise.allSettled(Array.from({ length: 6 }, (_, i) => book({ phone: `0917123456${i}` })));
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(2);
    expect(r.filter((x) => x.status === 'rejected' && x.reason instanceof SlotFull)).toHaveLength(4);
    expect([count('bookings'), count('seats'), count('seatOwners')]).toEqual([2, 2, 2]);
  });
  it('cancel: nagbabakante ulit ang slot', async () => {
    const a = await book(); await book(); await setStatus(a, 'cancelled');
    expect(count('seats')).toBe(1);
    await book(); expect(count('seats')).toBe(2);
    await denied(setStatus(a, 'booked'));
  });
  it('ilipat: nabibitawan ang lumang slot', async () => {
    const a = await book(); await moveBooking(a, shop, '2027-01-06', slot(660));
    expect(Object.keys(be.docs()).filter((p) => p.startsWith('seats/'))).toEqual(['seats/2027-01-06_660_0']);
    expect(be.docs()[`bookings/${bookingId(a)}`]).toMatchObject({ date: '2027-01-06', start: 660, status: 'booked' });
  });
  it('sinusunod ang espesyal na araw', async () => {
    be.seed(`days/${TUE}`, { ...day, barbers: 1 }); await book(); await expect(book()).rejects.toBeInstanceOf(SlotFull);
    be.seed('days/2027-01-06', { ...day, open: false }); await denied(book({ date: '2027-01-06' }));
  });
});

describe('rules', () => {
  it('bawal ang maling oras, saradong araw, lumipas, sobrang layo', async () => {
    await denied(book({ slot: slot(615) }));
    await denied(book({ slot: slot(510) }));
    await denied(book({ slot: slot(720) }));
    await denied(book({ date: '2027-01-10' }));
    await denied(book({ date: '2027-01-04', slot: slot(540) }));
    await denied(book({ date: '2027-01-25' }));
    await book({ date: '2027-01-16' });
  });
  it('bawal ang pekeng presyo, maling number, maikling pangalan', async () => {
    await denied(book({ service: { ...service, price: 1 } }));
    await denied(book({ phone: '123' }));
    await denied(book({ name: 'J' }));
  });
  it('bawal kumuha o magtanggal ng upuan nang walang booking', async () => {
    const b = await book();
    const put = (w: Record<string, Data | null>) => be.transact(async (t) => { for (const [p, d] of Object.entries(w)) d ? t.set(p, d) : t.del(p); });
    await denied(put({ [`seats/${TUE}_630_0`]: { date: TUE, start: 630, end: 660 } }));
    await denied(put({ [`seats/${TUE}_600_0`]: null, [`seatOwners/${TUE}_600_0`]: null }));
    await denied(put({ [`seatOwners/${TUE}_600_0`]: { booking: 'x' } }));
    // booking na walang upuan, at booking na nakikisakay sa upuan ng iba
    const fake = { ...b, code: 'AAAAAAAA', createdAt: SERVER_TIME, updatedAt: SERVER_TIME };
    await denied(put({ [`bookings/${bookingId(fake)}`]: fake }));
    await denied(put({ [`bookings/${bookingId(fake)}`]: { ...fake, seat: 7 }, [`seats/${TUE}_600_7`]: { date: TUE, start: 600, end: 630 }, [`seatOwners/${TUE}_600_7`]: { booking: bookingId(fake) } }));
    // cancel na hindi binibitawan ang upuan
    await denied(be.transact(async (t) => t.update(`bookings/${bookingId(b)}`, { status: 'cancelled', updatedAt: SERVER_TIME })));
  });
  it('customer: bawal mag-mark, mag-edit ng presyo, o mag-cancel kapag lumipas na', async () => {
    const b = await book();
    await denied(setStatus(b, 'done'));
    await denied(be.transact(async (t) => t.update(`bookings/${bookingId(b)}`, { price: 1, updatedAt: SERVER_TIME })));
    now = Date.parse('2027-01-05T03:00:00Z');
    await denied(setStatus(b, 'cancelled'));
    await denied(moveBooking(b, shop, '2027-01-06', slot(600)));
  });
  it('admin lang ang nakakakita ng listahan at nakakapagbago ng shop', async () => {
    const b = await book();
    const list = () => new Promise((ok, no) => be.watchCol('bookings', ['date', TUE], ok, no));
    const save = () => be.transact(async (t) => t.set('settings/shop', shop));
    await denied(list()); await denied(save()); await denied(be.get('seatOwners/x')); await denied(be.get('admins/boss'));
    await denied(be.transact(async (t) => t.set('admins/me', { ok: true })));
    as(true);
    expect(await list()).toHaveLength(1); await save();
    now = Date.parse('2027-01-05T03:00:00Z');
    for (const s of ['arrived', 'done', 'noshow', 'booked', 'cancelled'] as const) await setStatus(b, s);
    expect(count('seats')).toBe(0);
    const cur = be.docs()[`bookings/${bookingId(b)}`] as Booking; expect(cur.status).toBe('cancelled');
  });
});
