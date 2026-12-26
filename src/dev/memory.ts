// Lokal na database para sa `npm run try` at mga test. Hindi ito kasama sa production build.
import { SERVER_TIME, type Backend, type Data, type Tx, type User } from '../lib/backend';
import { Time, compileRules } from './rules';

const KEY = 'barbershop-try';
const deny = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });

/** Sa phone (hindi localhost), may laman na agad para masilip ang app nang hindi dumadaan sa admin. */
function fresh(): Record<string, Data> {
  const base: Record<string, Data> = { 'admins/try-admin': { note: 'local' } };
  if (location.hostname === 'localhost') return base;
  const day = { from: 540, to: 1140, barbers: 2 };
  base['settings/shop'] = { name: 'Barbershop', address: '', phone: '', messenger: '', slot: 30, maxDays: 14, hours: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, { ...day, open: d !== 7 }])) };
  [['Barber cut', 150], ['Skin fade', 220], ['Gupit pambata', 120], ['Gupit at balbas', 280]].forEach(([name, price], order) => { base[`services/s${order}`] = { name, price, photo: '', active: true, order }; });
  return base;
}

export function memoryBackend(rules: string, opts: { persist?: boolean; now?: () => number; user?: User | null } = {}): Backend & { seed(path: string, d: Data): void; docs(): Record<string, Data> } {
  const allowed = compileRules(rules);
  const now = opts.now ?? Date.now;
  let docs: Record<string, Data> = {};
  let user: User | null = opts.user ?? null;
  const revive = (s: string) => JSON.parse(s, (_, v) => v && typeof v === 'object' && Object.keys(v).join() === 'ms' ? new Time(v.ms) : v);
  const load = () => { if (opts.persist) docs = revive(localStorage.getItem(KEY) ?? JSON.stringify(fresh())); };
  load();
  if (opts.persist && sessionStorage.getItem(KEY)) user = { uid: 'try-admin', email: 'try@local' };

  const subs = new Set<() => void>(); const userSubs = new Set<(u: User | null) => void>();
  const notify = () => subs.forEach((f) => f());
  if (opts.persist) addEventListener('storage', (e) => { if (e.key === KEY) { load(); notify(); } });
  const req = (after = docs, t = now()) => ({ auth: user && { uid: user.uid }, now: t, before: (p: string) => docs[p] ?? null, after: (p: string) => after[p] ?? null });
  const need = (ok: boolean) => { if (!ok) throw deny(); };
  const sub = (run: () => void, fail?: (e: Error) => void) => {
    const f = () => { try { run(); } catch (e) { subs.delete(f); fail?.(e as Error); } };
    subs.add(f); queueMicrotask(f); return () => { subs.delete(f); };
  };

  return {
    seed: (p, d) => { docs = { ...docs, [p]: d }; },
    docs: () => docs,
    get: async (p) => { load(); need(allowed('get', p, req())); return docs[p] ?? null; },
    watchDoc: (p, cb, fail) => sub(() => { need(allowed('get', p, req())); cb(docs[p] ?? null); }, fail),
    watchCol: (c, w, cb, fail) => sub(() => {
      need(allowed('list', `${c}/_`, req()));
      cb(Object.entries(docs).filter(([p, d]) => p.startsWith(`${c}/`) && (!w || d[w[0]] === w[1])).map(([p, d]) => ({ ...d, id: p.slice(c.length + 1) })));
    }, fail),
    async transact(fn) {
      for (let tries = 0; ; tries++) {
        load();
        const seen: Record<string, Data | undefined> = {}; const writes: [string, 'set' | 'update' | 'del', Data | null][] = [];
        const tx: Tx = {
          get: async (p) => { need(allowed('get', p, req())); await Promise.resolve(); return (seen[p] = docs[p]) ?? null; },
          set: (p, d) => { writes.push([p, 'set', d]); }, update: (p, d) => { writes.push([p, 'update', d]); }, del: (p) => { writes.push([p, 'del', null]); },
        };
        const result = await fn(tx);
        if (Object.keys(seen).some((p) => docs[p] !== seen[p])) { if (tries < 5) continue; throw new Error('contention'); }
        const t = now(); const after = { ...docs };
        const stamp = (d: Data) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v === SERVER_TIME ? new Time(t) : v]));
        for (const [p, k, d] of writes) {
          if (k === 'del') delete after[p];
          else { if (k === 'update' && !docs[p]) throw new Error('not-found'); after[p] = k === 'set' ? stamp(d!) : { ...docs[p], ...stamp(d!) }; }
        }
        for (const [p, k] of writes) {
          if (k === 'del' && !docs[p]) continue;
          need(allowed(k === 'del' ? 'delete' : docs[p] ? 'update' : 'create', p, req(after, t), after[p]));
        }
        docs = after;
        if (opts.persist) localStorage.setItem(KEY, JSON.stringify(docs));
        notify();
        return result;
      }
    },
    onUser: (cb) => { userSubs.add(cb); queueMicrotask(() => cb(user)); return () => { userSubs.delete(cb); }; },
    signIn: async () => { user = { uid: 'try-admin', email: 'try@local' }; sessionStorage.setItem(KEY, '1'); userSubs.forEach((f) => f(user)); },
    signOut: async () => { user = null; sessionStorage.removeItem(KEY); userSubs.forEach((f) => f(null)); },
  };
}
