// A stand-in for Firebase, for tests only. It reads the limits out of firestore.rules and applies the same checks in JavaScript.
// It cannot prove that Google reads the rules file the same way: publish the rules and try the game once for that.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
export const low = Object.fromEntries([...rules.matchAll(/'((?:hc|tr)-[a-z-]+)': (-?\d+)/g)].map((m) => [m[1], +m[2]]));
const tag = new RegExp(rules.match(/name\.matches\('([^']+)'\)/)[1]);
const car = new RegExp(rules.match(/d\.car\.matches\('([^']+)'\)/)[1]);
const most = +rules.match(/request\.query\.limit <= (\d+)/)[1];

export function mock() {
  const users = new Map(), docs = new Map(), log = [];
  let n = 0;
  const no = (status, message) => ({ status, body: { error: { code: status, message } } });
  const pass = (uid) => ({ localId: uid, user_id: uid, idToken: `t:${uid}`, id_token: `t:${uid}`, refreshToken: `r:${uid}`, refresh_token: `r:${uid}`, expiresIn: '3600', expires_in: '3600' });
  function handle(url, { body = '', headers = {} } = {}) {
    const u = new URL(url), auth = headers.Authorization || headers.authorization || '', who = auth.replace('Bearer t:', ''), uid = users.has(who) ? who : null;
    log.push(u.pathname);
    if (u.pathname.endsWith('accounts:signUp')) { if (!u.searchParams.get('key')) return no(400, 'API_KEY_INVALID'); const id = `player${++n}`; users.set(id, true); return { status: 200, body: pass(id) }; }
    if (u.pathname.endsWith('/token')) { const id = new URLSearchParams(body).get('refresh_token').slice(2); return users.has(id) ? { status: 200, body: pass(id) } : no(400, 'USER_NOT_FOUND'); }
    if (u.pathname.endsWith('accounts:delete')) { users.delete(JSON.parse(body).idToken.slice(2)); return { status: 200, body: {} }; }
    const q = JSON.parse(body);
    if (u.pathname.endsWith(':commit')) {
      const next = new Map(docs);
      for (const w of q.writes) {
        const name = w.delete || w.update.name, [, board, player] = name.match(/\/boards\/([^/]+)\/scores\/([^/]+)$/) || [];
        if (!uid || uid !== player) return no(403, 'PERMISSION_DENIED');
        if (w.delete) { next.delete(name); continue; }
        const f = w.update.fields, v = Number(f.v?.integerValue), at = w.updateTransforms?.[0], old = docs.get(name);
        const fits = Object.keys(f).sort().join() === 'car,name,v' && at?.fieldPath === 'at' && at.setToServerValue === 'REQUEST_TIME' && tag.test(f.name.stringValue) && Number.isInteger(v) && v >= low[board] && v < 3600000 && car.test(f.car.stringValue);
        if (!(board in low) || !fits || (old && v > Number(old.v.integerValue))) return no(403, 'PERMISSION_DENIED');
        next.set(name, { ...f, at: { timestampValue: new Date().toISOString() } });
      }
      docs.clear(); for (const [k, v] of next) docs.set(k, v);
      return { status: 200, body: { writeResults: q.writes.map(() => ({})) } };
    }
    if (u.pathname.endsWith(':runQuery')) {
      const s = q.structuredQuery, board = u.pathname.match(/boards\/([^:]+):runQuery/)[1];
      if (!(s.limit <= most)) return { status: 403, body: [{ error: { code: 403, message: 'PERMISSION_DENIED' } }] };
      const rows = [...docs].filter(([k]) => k.includes(`/boards/${board}/`)).sort((a, b) => a[1].v.integerValue - b[1].v.integerValue).slice(0, s.limit);
      return { status: 200, body: rows.length ? rows.map(([name, fields]) => ({ document: { name, fields } })) : [{ readTime: 'now' }] };
    }
    return no(404, 'NOT_FOUND');
  }
  const fetcher = async (url, o) => { const r = handle(url, o); return { ok: r.status < 300, status: r.status, json: async () => r.body }; };
  return { handle, fetcher, users, docs, log };
}

if (process.argv[1]?.endsWith('firebase-mock.mjs')) {
  const M = mock();
  // some company on the first board
  for (const [name, v, car] of [['ZOOMER', 11240, 'coupe'], ['BRIMJIM', 11980, 'cap'], ['VAN99', 12410, 'pickup'], ['LILTURBO', 13875, 'sedan'], ['SCOOT', 15120, 'scooter']]) {
    const id = `bot${name}`; M.users.set(id, true);
    M.docs.set(`projects/capcar-59e5a/databases/(default)/documents/boards/hc-first-cut/scores/${id}`, { name: { stringValue: name }, v: { integerValue: String(v) }, car: { stringValue: car } });
  }
  createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d)).on('end', () => {
      const r = M.handle(`https://${req.headers['x-host'] || 'x'}${req.url}`, { body, headers: req.headers });
      res.writeHead(r.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r.body));
    });
  }).listen(8799, '127.0.0.1');
}
