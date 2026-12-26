// Maliit na interpreter ng firestore.rules, para sa `npm test` at `npm run try` lang.
// Sinusuportahan lang nito ang mga bahagi ng rules language na ginagamit sa firestore.rules.
// Ang totoong Firestore pa rin ang huling hukom: subukan ulit pagka-deploy ng rules.

export class Time { constructor(public ms: number) {} }
class Dur { constructor(public ms: number) {} }
type Data = Record<string, any>;
export type Read = (path: string) => Data | null;
export interface Req { auth: { uid: string } | null; now: number; before: Read; after: Read }
export type Op = 'get' | 'list' | 'create' | 'update' | 'delete';

type Node = any;
interface Fn { params: string[]; lets: [string, Node][]; ret: Node }
interface Match { segs: { name: string; wild: boolean }[]; allows: { ops: string[]; cond: Node }[]; kids: Match[] }

function lex(src: string) {
  const out: { t: string; v: string }[] = [];
  const re = /\s+|\/\/[^\n]*|'([^']*)'|(\d+)|([A-Za-z_]\w*)|(\$\(|==|!=|<=|>=|&&|\|\||[{}()[\].,:;?+\-*%<>!=/])/y;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex;
    const m = re.exec(src);
    if (!m) throw new Error(`rules: hindi mabasa sa ${src.slice(at, at + 30)}`);
    if (m[1] !== undefined) out.push({ t: 'str', v: m[1] });
    else if (m[2]) out.push({ t: 'num', v: m[2] });
    else if (m[3]) out.push({ t: 'id', v: m[3] });
    else if (m[4]) out.push({ t: 'op', v: m[4] });
  }
  out.push({ t: 'end', v: '' });
  return out;
}

const PREC: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, in: 4, is: 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

function parse(src: string) {
  const toks = lex(src); let i = 0;
  const fns: Record<string, Fn> = {};
  const peek = () => toks[i];
  const isOp = (v: string) => peek().v === v && peek().t !== 'str';
  const next = () => toks[i++];
  const eat = (v: string) => { const t = next(); if (t.v !== v || t.t === 'str') throw new Error(`rules: inaasahan ang ${v}, nakita ang ${t.v}`); return t; };
  const maybe = (v: string) => isOp(v) ? (i++, true) : false;
  const list = (end: string) => { const a: Node[] = []; while (!isOp(end)) { a.push(expr()); if (!maybe(',')) break; } eat(end); return a; };

  function expr(): Node {
    const c = bin(1);
    if (!maybe('?')) return c;
    const a = expr(); eat(':');
    return { k: 'if', c, a, b: expr() };
  }
  function bin(min: number): Node {
    let l = unary();
    while (peek().t !== 'str' && PREC[peek().v] >= min) { const op = next().v; l = { k: 'bin', op, l, r: op === 'is' ? next().v : bin(PREC[op] + 1) }; }
    return l;
  }
  function unary(): Node { return maybe('!') ? { k: 'not', e: unary() } : maybe('-') ? { k: 'neg', e: unary() } : post(); }
  function post(): Node {
    let e = atom();
    for (;;) {
      if (maybe('.')) { const name = next().v; e = maybe('(') ? { k: 'method', o: e, name, args: list(')') } : { k: 'prop', o: e, name }; }
      else if (maybe('[')) { const ix = expr(); eat(']'); e = { k: 'index', o: e, ix }; }
      else return e;
    }
  }
  function atom(): Node {
    const t = next();
    if (t.t === 'str') return { k: 'lit', v: t.v };
    if (t.t === 'num') return { k: 'lit', v: Number(t.v) };
    if (t.v === '(') { const e = expr(); eat(')'); return e; }
    if (t.v === '[') return { k: 'list', a: list(']') };
    if (t.v === '/') {
      const segs: Node[] = [];
      do { if (maybe('$(')) { segs.push(expr()); eat(')'); } else segs.push({ k: 'lit', v: next().v }); } while (maybe('/'));
      return { k: 'path', segs };
    }
    if (t.t === 'id') {
      if (t.v === 'true' || t.v === 'false') return { k: 'lit', v: t.v === 'true' };
      if (t.v === 'null') return { k: 'lit', v: null };
      return maybe('(') ? { k: 'call', name: t.v, args: list(')') } : { k: 'var', name: t.v };
    }
    throw new Error(`rules: hindi inaasahan ang ${t.v}`);
  }
  function block(): Match {
    eat('match');
    const m: Match = { segs: [], allows: [], kids: [] };
    while (maybe('/')) { const wild = maybe('{'); m.segs.push({ name: next().v, wild }); if (wild) eat('}'); }
    eat('{');
    while (!maybe('}')) {
      if (isOp('match')) m.kids.push(block());
      else if (maybe('allow')) {
        const ops: string[] = []; do ops.push(next().v); while (maybe(','));
        eat(':'); eat('if'); m.allows.push({ ops, cond: expr() }); eat(';');
      } else {
        eat('function'); const name = next().v; eat('(');
        const params: string[] = []; while (!isOp(')')) { params.push(next().v); maybe(','); } eat(')'); eat('{');
        const lets: [string, Node][] = [];
        while (maybe('let')) { const n = next().v; eat('='); lets.push([n, expr()]); eat(';'); }
        eat('return'); fns[name] = { params, lets, ret: expr() }; maybe(';'); eat('}');
      }
    }
    return m;
  }
  eat('rules_version'); eat('='); next(); eat(';'); eat('service'); eat('cloud'); eat('.'); eat('firestore'); eat('{');
  const root = block(); eat('}');
  return { root, fns };
}

const same = (a: any, b: any): boolean => {
  if (a instanceof Time && b instanceof Time) return a.ms === b.ms;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
  }
  return a === b;
};
const bool = (v: any) => { if (typeof v !== 'boolean') throw new Error('hindi boolean'); return v; };
const UNIT: Record<string, number> = { s: 1e3, m: 6e4, h: 36e5, d: 864e5, w: 6048e5 };

export function compileRules(src: string) {
  const { root, fns } = parse(src);

  return function allowed(op: Op, path: string, req: Req, incoming?: Data | null): boolean {
    const [col, id, extra] = path.split('/');
    if (extra !== undefined) return false;
    const m = root.kids.find((k) => k.segs[0].name === col);
    if (!m) return false;
    const old = req.before(path);
    const globals: Data = {
      database: '(default)', [m.segs[1].name]: id,
      request: { auth: req.auth, time: new Time(req.now), resource: incoming ? { data: incoming } : null },
      resource: old ? { data: old } : null,
    };
    let calls = new Set<string>();
    const fetchDoc = (p: string, after: boolean) => {
      calls.add(p + after); if (calls.size > 10) throw new Error('sobra sa 10 ang document access calls');
      return (after ? req.after : req.before)(p);
    };

    function ev(n: Node, env: Data): any {
      switch (n.k) {
        case 'lit': return n.v;
        case 'list': return n.a.map((x: Node) => ev(x, env));
        case 'path': return n.segs.map((s: Node) => ev(s, env)).slice(3).join('/');
        case 'var': if (n.name in env) return env[n.name]; if (n.name in globals) return globals[n.name]; throw new Error(`walang ${n.name}`);
        case 'not': return !bool(ev(n.e, env));
        case 'neg': return -ev(n.e, env);
        case 'if': return bool(ev(n.c, env)) ? ev(n.a, env) : ev(n.b, env);
        case 'prop': case 'index': {
          const o = ev(n.o, env), key = n.k === 'prop' ? n.name : ev(n.ix, env);
          if (o === null || o === undefined || !Object.hasOwn(o, key)) throw new Error(`walang ${key}`);
          return o[key];
        }
        case 'bin': return binary(n, env);
        case 'call': return call(n.name, n.args.map((a: Node) => ev(a, env)));
        case 'method': return method(n, env);
      }
    }
    function binary(n: Node, env: Data): any {
      if (n.op === '&&' || n.op === '||') {
        const stop = n.op === '||';
        let err: unknown;
        try { if (bool(ev(n.l, env)) === stop) return stop; } catch (e) { err = e; }
        const r = bool(ev(n.r, env));
        if (r === stop) return stop;
        if (err) throw err;
        return r;
      }
      const a = ev(n.l, env);
      if (n.op === 'is') return n.r === 'int' ? Number.isInteger(a) : typeof a === n.r;
      const b = ev(n.r, env);
      if (n.op === '==') return same(a, b);
      if (n.op === '!=') return !same(a, b);
      if (n.op === 'in') return (b as any[]).some((x) => same(x, a));
      if (a instanceof Time || a instanceof Dur) {
        if (n.op === '+' && b instanceof Dur) return new Time(a.ms + b.ms);
        if (n.op === '-' && b instanceof Dur) return new Time(a.ms - b.ms);
        if (a.constructor !== b?.constructor) throw new Error('magkaibang uri');
        return cmp(n.op, a.ms, b.ms);
      }
      if (typeof a !== typeof b || a === null || b === null) throw new Error('magkaibang uri');
      switch (n.op) {
        case '+': return (a as any) + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return Math.trunc(a / b);
        case '%': return a % b;
        default: return cmp(n.op, a, b);
      }
    }
    const cmp = (op: string, a: any, b: any) => op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
    function call(name: string, a: any[]): any {
      const f = fns[name];
      if (f) {
        const env: Data = {}; f.params.forEach((p, i) => { env[p] = a[i]; });
        for (const [k, e] of f.lets) env[k] = ev(e, env);
        return ev(f.ret, env);
      }
      if (name === 'get' || name === 'getAfter') { const d = fetchDoc(a[0], name === 'getAfter'); return d ? { data: d } : null; }
      if (name === 'exists' || name === 'existsAfter') return !!fetchDoc(a[0], name === 'existsAfter');
      if (name === 'int') { const v = Number(a[0]); if (!Number.isInteger(v)) throw new Error('hindi int'); return v; }
      if (name === 'string') return String(a[0]);
      throw new Error(`hindi suportado: ${name}()`);
    }
    function method(n: Node, env: Data): any {
      const a = n.args.map((x: Node) => ev(x, env));
      if (n.o.k === 'var' && n.o.name === 'timestamp' && n.name === 'date') {
        const d = new Date(Date.UTC(a[0], a[1] - 1, a[2]));
        if (d.getUTCDate() !== a[2] || d.getUTCMonth() !== a[1] - 1) throw new Error('maling petsa');
        return new Time(d.getTime());
      }
      if (n.o.k === 'var' && n.o.name === 'duration' && n.name === 'value') return new Dur(a[0] * UNIT[a[1]]);
      const o = ev(n.o, env);
      if (o instanceof Time && n.name === 'dayOfWeek') return new Date(o.ms).getUTCDay() || 7;
      if (typeof o === 'string') {
        if (n.name === 'matches') return new RegExp(`^(?:${a[0]})$`).test(o);
        if (n.name === 'split') return o.split(new RegExp(a[0]));
        if (n.name === 'size') return o.length;
      }
      if (o && typeof o === 'object') {
        if (n.name === 'keys') return Object.keys(o);
        if (n.name === 'hasOnly') return (o as any[]).every((x) => a[0].includes(x));
        if (n.name === 'diff') return { diff: [o, a[0]] };
        if (n.name === 'affectedKeys') { const [x, y] = o.diff; return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => !same(x[k], y[k])); }
      }
      throw new Error(`hindi suportado: .${n.name}()`);
    }

    const names = op === 'get' || op === 'list' ? [op, 'read'] : [op, 'write'];
    return m.allows.filter((x) => x.ops.some((o) => names.includes(o))).some((x) => {
      calls = new Set();
      try { return bool(ev(x.cond, {})); } catch (e) {
        if (/suportado/.test(String(e))) throw e; // kulang ang interpreter, hindi maling request
        return false;
      }
    });
  };
}
