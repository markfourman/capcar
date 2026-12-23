// npm test, part three: the leaderboard client, against a stand-in for Firebase.
import { Online, cleanTag, randomTag } from '../src/online.js';
import { BOARDS } from '../src/boards.js';
import { mock, low } from './firebase-mock.mjs';

let passed = 0, failed = 0;
const check = (ok, msg) => { if (ok) passed++; else { failed++; console.log('  FAIL', msg); } };
const config = { apiKey: 'k', projectId: 'p' };
const player = (M, save = {}, net = M.fetcher) => new Online(config, save, () => {}, net);

console.log('\nLeaderboard');
check(BOARDS.every((b) => b.id in low) && Object.keys(low).length === BOARDS.length, 'every board is in firestore.rules (run: npm run rules)');
check(cleanTag('mark!') === 'MARK' && cleanTag('ab') === '' && cleanTag('toolongname') === 'TOOLONGN' && cleanTag('sh1thead') === '', 'racer tags are tidied and checked');
for (let i = 0; i < 200; i++) check(cleanTag(randomTag()).length >= 3, 'random tags are allowed');
{
  const off = new Online({ apiKey: '', projectId: 'p' }, {}, () => {}, () => { throw new Error('should not call'); });
  off.offer('hc-first-cut', 9000, 'cap'); await off.flush();
  check(!off.ready && !off.joined, 'without a key nothing is sent');
}
{
  const M = mock(), a = player(M), b = player(M);
  a.offer('hc-first-cut', 12345.4, 'cap'); await a.flush();
  check(M.log.length === 0, 'nothing leaves the device before joining');
  a.join('ALPHA'); await a.flush();
  let rows = await a.top('hc-first-cut');
  check(rows.length === 1 && rows[0].name === 'ALPHA' && rows[0].v === 12345 && rows[0].me && rows[0].car === 'cap', `first score: ${JSON.stringify(rows)}`);
  b.join('BRAVO'); b.offer('hc-first-cut', 11000, 'suv'); await b.flush();
  b.offer('hc-first-cut', 11500, 'suv'); check(!Object.keys(b.mine.waiting).length, 'a slower time is not sent');
  rows = await b.top('hc-first-cut');
  check(rows.map((r) => r.name).join() === 'BRAVO,ALPHA' && rows[0].me && !rows[1].me, 'fastest first, and I know which is me');
  a.offer('hc-first-cut', 10500, 'subway'); await a.flush();
  check((await a.top('hc-first-cut'))[0].name === 'ALPHA', 'a better time moves up');
  a.offer('hc-first-cut', 100, 'cap'); await a.flush();
  check((await a.top('hc-first-cut'))[0].v === 10500 && !Object.keys(a.mine.waiting).length, 'an impossible time is refused and dropped');
  a.offer('tr-sky-endless', -123456, 'cap'); await a.flush(); b.offer('tr-sky-endless', -223456, 'cap'); await b.flush();
  check((await a.top('tr-sky-endless')).map((r) => r.v).join() === '-223456,-123456', 'longest distance first');
  // a new name goes on every board
  a.join('ACE1'); for (const [id, s] of Object.entries({ ...a.mine.sent })) a.offer(id, s.v, 'cap'); await a.flush(); a.cache.clear();
  check((await a.top('hc-first-cut'))[0].name === 'ACE1' && (await a.top('tr-sky-endless'))[1].name === 'ACE1', 'changing tag renames old scores');
  // someone else's row cannot be touched
  const token = await b.pass();
  const r = M.handle('https://firestore.googleapis.com/v1/x:commit', { headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ writes: [{ delete: `projects/p/databases/(default)/documents/boards/hc-first-cut/scores/${a.mine.uid}` }] }) });
  check(r.status === 403, 'one player cannot delete another');
  await a.forget();
  check(!a.joined && !M.users.has('player1') && (await b.top('tr-sky-endless')).length >= 1 && ![...M.docs.keys()].some((k) => k.endsWith('/player1')), 'deleting removes every score and the player');
}
{
  // no signal, then back; and a pass that has run out
  const M = mock(), save = {}; let down = true;
  const net = async (...a) => { if (down) throw new TypeError('no network'); return M.fetcher(...a); };
  const a = player(M, save, net); a.join('OFFLINE'); a.offer('hc-crumble', 9999, 'cap');
  let threw = false; await a.flush().catch(() => { threw = true; });
  check(threw && a.mine.waiting['hc-crumble'], 'a score waits when there is no connection');
  down = false;
  const again = player(M, JSON.parse(JSON.stringify(save)), net); await again.flush();
  check((await again.top('hc-crumble'))[0]?.v === 9999, 'and is sent next time');
  again.until = 0; again.offer('hc-crumble', 9000, 'cap'); await again.flush();
  check(M.users.size === 1 && (await again.top('hc-crumble'))[0].v === 9000, 'an old pass is renewed, not replaced');
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
