import { CalendarPlus, Download } from 'lucide-react';
import { fmtDate, fmtTime, googleCalendarUrl, icsFile, peso, type Booking, type Shop, type Status } from '../lib/slots';

export const STATUS: Record<Status, string> = { booked: 'Naka-book', arrived: 'Dumating na', done: 'Tapos na', noshow: 'Hindi sumipot', cancelled: 'Kinansela' };

export function Ticket({ b }: { b: Booking }) {
  return (
    <article className={`ticket ${b.status}`}>
      <div className="when"><span>{fmtDate(b.date)}</span><b>{fmtTime(b.start)}</b></div>
      <dl>
        <div><dt>Gupit</dt><dd>{b.serviceName}</dd></div>
        <div><dt>Bayad sa shop</dt><dd>{peso(b.price)}</dd></div>
        <div><dt>Pangalan</dt><dd>{b.name}</dd></div>
        <div><dt>Status</dt><dd>{STATUS[b.status]}</dd></div>
      </dl>
      <p className="code"><span>Booking code</span><b aria-label={b.code.split('').join(' ')}>{b.code.split('').map((c, i) => <span key={i}>{c}</span>)}</b></p>
    </article>
  );
}

export function CalendarButtons({ b, shop }: { b: Booking; shop: Shop }) {
  const save = () => {
    const url = URL.createObjectURL(new Blob([icsFile(b, shop)], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = `gupit-${b.date}.ics`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="row cal">
      <a className="btn" href={googleCalendarUrl(b, shop)} target="_blank" rel="noreferrer"><CalendarPlus size={18} aria-hidden /> Google Calendar</a>
      <button className="btn" type="button" onClick={save}><Download size={18} aria-hidden /> Ibang calendar</button>
    </div>
  );
}
