import { SERVER_TIME, db, type Row, type Tx } from './backend';
import { newCode, type Booking, type DayConfig, type Seat, type Service, type Shop, type Slot, type Status, dayConfig } from './slots';

export class SlotFull extends Error { constructor() { super('Naunahan ka sa oras na iyan. Pumili ng iba.'); } }
export const bookingId = (b: { code: string; phone: string }) => `${b.code}_${b.phone}`;
const seatKey = (b: { date: string; start: number; seat: number }) => `${b.date}_${b.start}_${b.seat}`;

/** Hanapin ang unang bakanteng upuan. Kapag may sumabay, inuulit ng transaction. */
async function freeSeat(tx: Tx, shop: Shop, date: string, start: number) {
  const cfg = dayConfig(shop, (await tx.get(`days/${date}`)) as DayConfig | null, date);
  for (let seat = 0; seat < cfg.barbers; seat++) if (!(await tx.get(`seats/${seatKey({ date, start, seat })}`))) return seat;
  throw new SlotFull();
}
function takeSeat(tx: Tx, id: string, b: { date: string; start: number; end: number; seat: number }) {
  tx.set(`seats/${seatKey(b)}`, { date: b.date, start: b.start, end: b.end } satisfies Seat);
  tx.set(`seatOwners/${seatKey(b)}`, { booking: id });
}
function dropSeat(tx: Tx, b: Booking) {
  tx.del(`seats/${seatKey(b)}`);
  tx.del(`seatOwners/${seatKey(b)}`);
}

export interface NewBooking { shop: Shop; service: Row<Service>; date: string; slot: Slot; name: string; phone: string }
export async function createBooking({ shop, service, date, slot, name, phone }: NewBooking): Promise<Booking> {
  const code = newCode();
  return db.transact(async (tx) => {
    const seat = await freeSeat(tx, shop, date, slot.start);
    const b: Booking = { code, name: name.trim(), phone, serviceId: service.id, serviceName: service.name, price: service.price, date, start: slot.start, end: slot.end, seat, status: 'booked' };
    const id = bookingId(b);
    takeSeat(tx, id, b);
    tx.set(`bookings/${id}`, { ...b, createdAt: SERVER_TIME, updatedAt: SERVER_TIME });
    return b;
  });
}

export async function moveBooking(old: Booking, shop: Shop, date: string, slot: Slot) {
  const id = bookingId(old);
  await db.transact(async (tx) => {
    const cur = (await tx.get(`bookings/${id}`)) as Booking;
    const seat = await freeSeat(tx, shop, date, slot.start);
    const to = { date, start: slot.start, end: slot.end, seat };
    dropSeat(tx, cur);
    takeSeat(tx, id, to);
    tx.update(`bookings/${id}`, { ...to, updatedAt: SERVER_TIME });
  });
}

export async function setStatus(b: Booking, status: Status) {
  const id = bookingId(b);
  await db.transact(async (tx) => {
    const cur = (await tx.get(`bookings/${id}`)) as Booking;
    if (status === 'cancelled') dropSeat(tx, cur);
    tx.update(`bookings/${id}`, { status, updatedAt: SERVER_TIME });
  });
}

export const errorText = (e: unknown) => {
  if (e instanceof SlotFull) return e.message;
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('unavailable') || !navigator.onLine) return 'Walang internet. Subukan ulit kapag may signal na.';
  if (code.includes('permission-denied')) return 'Hindi natuloy. Baka nagbago ang schedule o lumipas na ang oras. I-refresh ang page at subukan ulit.';
  return 'May problema. Subukan ulit.';
};

const ME = 'my-details';
/** Pangalan at number na huling ginamit sa phone na ito, para hindi na i-type ulit. */
export function savedMe(): { name: string; phone: string } {
  try { return { name: '', phone: '', ...JSON.parse(localStorage.getItem(ME) ?? '{}') }; } catch { return { name: '', phone: '' }; }
}
export function saveMe(me: { name: string; phone: string }) {
  try { localStorage.setItem(ME, JSON.stringify(me)); } catch { /* private mode */ }
}

const KEY = 'my-bookings';
export function savedIds(): string[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}
export function saveId(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify([id, ...savedIds().filter((x) => x !== id)].slice(0, 10))); } catch { /* private mode */ }
}
