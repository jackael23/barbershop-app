import { Suspense, lazy, useEffect, useState, type MouseEvent } from 'react';
import { CalendarCheck, MessageCircle, Phone, Scissors } from 'lucide-react';
import { useDoc } from './lib/hooks';
import type { Shop } from './lib/slots';
import { Book } from './pages/Book';
import { MyBooking } from './pages/MyBooking';

const Admin = lazy(() => import('./pages/Admin'));

export function App() {
  const [path, setPath] = useState(location.pathname);
  const { data: shop, error } = useDoc<Shop>('settings/shop');
  useEffect(() => { const f = () => setPath(location.pathname); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  useEffect(() => { if (shop?.name) document.title = shop.name; }, [shop?.name]);
  const go = (to: string) => { history.pushState(null, '', to); setPath(to); dispatchEvent(new PopStateEvent('popstate', { state: null })); scrollTo(0, 0); };
  const link = (to: string) => ({ href: to, onClick: (e: MouseEvent) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(to); }, 'aria-current': path === to ? 'page' as const : undefined });
  const admin = path.startsWith('/admin');

  return (
    <>
      <header className={admin ? 'sign' : 'sign public'}>
        <div className="wrap">
          <a className="shop" {...link('/')}>{shop?.name || 'Barbershop'}</a>
          <nav>{admin ? <a {...link('/')}>Tingnan ang app</a> : <><a {...link('/')}>Mag-book</a><a {...link('/booking')}>Booking ko</a></>}</nav>
        </div>
      </header>
      <main className={admin ? 'page admin' : path === '/booking' ? 'page slim' : 'page'}>
        {admin ? <Suspense fallback={<Loading />}><Admin shop={shop} /></Suspense>
          : error ? <p className="note bad" role="alert">Hindi ma-load ang shop. I-check ang internet mo, tapos i-refresh ang page.</p>
          : shop === undefined ? <Loading />
          : shop === null ? <><h1>Malapit na kaming magbukas</h1><p>Inaayos pa ang online booking. Balik ka ulit mamaya.</p></>
          : path === '/booking' ? <MyBooking shop={shop} /> : <Book shop={shop} go={go} />}
      </main>
      {!admin && shop && <Contact shop={shop} />}
      {!admin && shop && <nav className="tabbar" aria-label="Menu">
        <a {...link('/')}><Scissors size={22} aria-hidden /> Mag-book</a>
        <a {...link('/booking')}><CalendarCheck size={22} aria-hidden /> Booking ko</a>
        {shop.phone && <a href={`tel:${shop.phone}`}><Phone size={22} aria-hidden /> Tawagan</a>}
      </nav>}
    </>
  );
}

export const Loading = () => <p className="muted" role="status">Sandali lang...</p>;

function Contact({ shop }: { shop: Shop }) {
  return (
    <footer>
      {shop.address && <p>{shop.address}</p>}
      <div className="row">
        {shop.phone && <a className="btn quiet call" href={`tel:${shop.phone}`}><Phone size={18} aria-hidden /> Tawagan ang shop</a>}
        {shop.messenger.startsWith('https://') && <a className="btn quiet" href={shop.messenger} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden /> Mag-message</a>}
      </div>
    </footer>
  );
}
