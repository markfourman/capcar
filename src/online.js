// The online leaderboard. Talks straight to Firebase over the web, so there is no big library to download.
// Each player gets an anonymous id. All that is stored is: racer tag, time, car and date. Rules live in firestore.rules.
const ID = 'https://identitytoolkit.googleapis.com/v1/accounts';
const TOKEN = 'https://securetoken.googleapis.com/v1/token';
const STORE = 'https://firestore.googleapis.com/v1';
const TOP = 25, FRESH = 60000;

const RUDE = ['FUCK', 'SHIT', 'CUNT', 'NIGG', 'FAGG', 'RAPE', 'NAZI', 'HITLER', 'PORN', 'DICK', 'COCK', 'PUSSY', 'WHORE', 'SLUT', 'BITCH', 'PENIS', 'KKK', 'PEDO', 'TITS', 'CUM', 'ANUS', 'TWAT', 'WANK', 'SPIC', 'KIKE', 'CHINK', 'TRANNY', 'RETARD'];
const plain = (t) => t.replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S').replace(/7/g, 'T').replace(/8/g, 'B');

/** Racer tags: 3 to 8 capital letters and numbers. Returns the tag, or '' if it will not do. */
export function cleanTag(text) {
  const t = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (t.length < 3 || RUDE.some((w) => t.includes(w) || plain(t).includes(w))) return '';
  return t;
}
export const randomTag = () => `CAP${String(Math.floor(Math.random() * 90000) + 10000)}`;

export class Online {
  /** config: { apiKey, projectId }. save.online holds the player's id, tag and anything still to send. */
  constructor(config, save, write, fetcher = (...a) => fetch(...a)) {
    this.config = config || {};
    this.save = save; this.write = write; this.fetch = fetcher;
    this.mine = save.online || (save.online = { tag: '', joined: false, uid: '', refresh: '', sent: {}, waiting: {} });
    this.cache = new Map();
    this.token = ''; this.until = 0; this.busy = null;
  }

  get ready() { return !!(this.config.apiKey && this.config.projectId); }
  get joined() { return this.ready && this.mine.joined && !!this.mine.tag; }
  get root() { return `projects/${this.config.projectId}/databases/(default)/documents`; }

  async ask(url, options) {
    const stop = typeof AbortController === 'undefined' ? null : new AbortController(), timer = stop && setTimeout(() => stop.abort(), 9000);
    try {
      const r = await this.fetch(url, { ...options, signal: stop?.signal });
      const body = await r.json().catch(() => null);
      if (!r.ok) { const e = new Error(body?.error?.message || body?.[0]?.error?.message || `HTTP ${r.status}`); e.status = r.status; throw e; }
      return body;
    } finally { clearTimeout(timer); }
  }
  post(url, body, token) { return this.ask(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }); }

  /** A pass for this player: the one in hand, a renewed one, or a brand new anonymous player. */
  async pass() {
    if (this.token && Date.now() < this.until) return this.token;
    if (this.mine.refresh) {
      try {
        const r = await this.ask(`${TOKEN}?key=${this.config.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(this.mine.refresh)}` });
        this.token = r.id_token; this.until = Date.now() + (Number(r.expires_in) - 120) * 1000; this.mine.uid = r.user_id; this.mine.refresh = r.refresh_token; this.write();
        return this.token;
      } catch (e) { if (!e.status || e.status >= 500) throw e; /* the old player is gone: make a new one */ }
    }
    const r = await this.post(`${ID}:signUp?key=${this.config.apiKey}`, { returnSecureToken: true });
    this.token = r.idToken; this.until = Date.now() + (Number(r.expiresIn) - 120) * 1000;
    Object.assign(this.mine, { uid: r.localId, refresh: r.refreshToken, sent: {} });
    this.write();
    return this.token;
  }

  join(tag) { this.mine.tag = tag; this.mine.joined = true; this.write(); }

  /** Queue a score. Lower is always better: times in ms, distances as minus centimetres. */
  offer(board, value, car) {
    const v = Math.round(value), had = this.mine.sent[board], wait = this.mine.waiting[board];
    if ((had && had.v <= v && had.tag === this.mine.tag) || (wait && wait.v <= v)) return;
    this.mine.waiting[board] = { v: had ? Math.min(v, had.v) : v, car };
    this.write();
  }

  /** Sends whatever is waiting. Safe to call often; keeps scores for later when there is no connection. */
  async flush() {
    if (!this.joined || !Object.keys(this.mine.waiting).length) return;
    if (this.busy) return this.busy;
    this.busy = (async () => {
      const token = await this.pass();
      for (const [board, s] of Object.entries(this.mine.waiting)) {
        const name = `${this.root}/boards/${board}/scores/${this.mine.uid}`;
        try {
          await this.post(`${STORE}/${this.root}:commit`, { writes: [{
            update: { name, fields: { name: { stringValue: this.mine.tag }, v: { integerValue: String(s.v) }, car: { stringValue: s.car } } },
            updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
          }] }, token);
          this.mine.sent[board] = { v: s.v, tag: this.mine.tag };
          this.cache.delete(board);
        } catch (e) {
          // turned down by the rules: do not keep asking. Anything else: try again later
          if (e.status !== 403 && e.status !== 400) throw e;
        }
        if (this.mine.waiting[board] === s) delete this.mine.waiting[board];
        this.write();
      }
    })();
    try { await this.busy; } finally { this.busy = null; }
  }

  /** The top of a board: [{ name, v, car, me }]. */
  async top(board) {
    const had = this.cache.get(board);
    if (had && Date.now() - had.at < FRESH) return had.rows;
    const r = await this.post(`${STORE}/${this.root}/boards/${board}:runQuery?key=${this.config.apiKey}`, { structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'v' }, direction: 'ASCENDING' }], limit: TOP } });
    const rows = (r || []).filter((x) => x.document).map(({ document: d }) => ({ name: cleanTag(d.fields.name?.stringValue) || 'RACER', v: Number(d.fields.v?.integerValue), car: d.fields.car?.stringValue || '', me: d.name.endsWith(`/${this.mine.uid}`) && !!this.mine.uid }));
    this.cache.set(board, { at: Date.now(), rows });
    return rows;
  }

  /** Removes every score this player sent, and the anonymous player too. */
  async forget() {
    const boards = Object.keys(this.mine.sent);
    if (this.mine.refresh) {
      const token = await this.pass();
      if (boards.length) await this.post(`${STORE}/${this.root}:commit`, { writes: boards.map((b) => ({ delete: `${this.root}/boards/${b}/scores/${this.mine.uid}` })) }, token);
      await this.post(`${ID}:delete?key=${this.config.apiKey}`, { idToken: token });
    }
    this.token = ''; this.cache.clear();
    Object.assign(this.mine, { tag: '', joined: false, uid: '', refresh: '', sent: {}, waiting: {} });
    this.write();
  }
}
