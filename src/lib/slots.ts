export interface DayConfig { open: boolean; from: number; to: number; barbers: number }
export interface Shop {
  name: string; address: string; phone: string; messenger: string;
  slot: number; maxDays: number; hours: Record<string, DayConfig>;
}
export interface Service { name: string; price: number; photo: string; active: boolean; order: number }
export type Status = 'booked' | 'arrived' | 'done' | 'noshow' | 'cancelled';
export interface Booking {
  code: string; name: string; phone: string; serviceId: string; serviceName: string; price: number;
  date: string; start: number; end: number; seat: number; status: Status;
}
export interface Seat { date: string; start: number; end: number }

const PH = 8 * 36e5;
const DAY = 864e5;
const MONTHS = ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'];
export const WEEKDAYS = ['Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado', 'Linggo'];

const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const addDays = (date: string, n: number) => new Date(utc(date) + n * DAY).toISOString().slice(0, 10);
/** Petsa ngayon sa Pilipinas, kahit iba ang timezone ng phone. */
export const today = (now = Date.now()) => new Date(now + PH).toISOString().slice(0, 10);
/** 1 = Lunes ... 7 = Linggo, kapareho ng dayOfWeek() sa Firestore rules. */
export const weekday = (date: string) => new Date(utc(date)).getUTCDay() || 7;
export const startsAt = (b: { date: string; start: number }) => utc(b.date) + b.start * 6e4 - PH;

export const dayConfig = (shop: Shop, override: DayConfig | null, date: string): DayConfig => override ?? shop.hours[weekday(date)];

export interface Slot { start: number; end: number; left: number }
export function daySlots(cfg: DayConfig, slot: number, date: string, seats: Seat[], now = Date.now()): Slot[] {
  if (!cfg.open || slot <= 0) return [];
  const out: Slot[] = [];
  for (let start = cfg.from; start + slot <= cfg.to; start += slot) {
    if (startsAt({ date, start }) <= now) continue;
    const taken = seats.filter((s) => s.date === date && s.start < start + slot && s.end > start).length;
    out.push({ start, end: start + slot, left: Math.max(0, cfg.barbers - taken) });
  }
  return out;
}

export const fmtTime = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
export const toInput = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fromInput = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const fmtDate = (date: string) => { const [, m, d] = date.split('-').map(Number); return `${WEEKDAYS[weekday(date) - 1]}, ${MONTHS[m - 1]} ${d}`; };
/** Maikli: Ngayon, Bukas, o ang buong petsa. */
export const nearDate = (date: string, now = Date.now()) => date === today(now) ? 'Ngayon' : date === addDays(today(now), 1) ? 'Bukas' : fmtDate(date);
export const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;

/** Tinatanggap ang 0917..., 917..., +63917..., may gitling o espasyo. Null kapag mali. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '').replace(/^63(?=9\d{9}$)/, '0').replace(/^9(?=\d{9}$)/, '09');
  return /^09\d{9}$/.test(d) ? d : null;
}

// Walang 0/O, 1/I/L para hindi malito kapag binasa.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function newCode(): string {
  let out = '';
  while (out.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && out.length < 8) out += ALPHABET[b % 31];
  return out;
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
export function googleCalendarUrl(b: Booking, shop: Shop) {
  const s = startsAt(b), e = s + (b.end - b.start) * 6e4;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `Gupit sa ${shop.name}`, dates: `${stamp(s)}/${stamp(e)}`, details: `${b.serviceName}. Booking code: ${b.code}`, location: shop.address })}`;
}
export function icsFile(b: Booking, shop: Shop) {
  const s = startsAt(b), e = s + (b.end - b.start) * 6e4;
  const esc = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, ' ');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//barbershop-app//PH', 'BEGIN:VEVENT', `UID:${b.code}@barbershop-app`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(s)}`, `DTEND:${stamp(e)}`, `SUMMARY:${esc(`Gupit sa ${shop.name}`)}`, `DESCRIPTION:${esc(`${b.serviceName}. Booking code: ${b.code}`)}`, `LOCATION:${esc(shop.address)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Malapit na ang gupit mo', 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
