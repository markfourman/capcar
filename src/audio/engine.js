// What each ride sounds like. "Realistic" builds short recordings of an engine by adding up its
// cylinder firings through an exhaust, then speeds them up and down with the revs. "Arcade" is a game-console buzz.

/** fire: when each cylinder fires in one engine cycle. bang: how hard. pipe: exhaust resonances [Hz, sharpness, level]. */
const even = (n) => Array.from({ length: n }, (_, i) => i / n);
export const ENGINES = {
  // an old family sedan: smooth, soft and a bit breathy
  cap: { name: 'family four', bite: 20, fire: even(4), bang: [1, 0.95, 0.98, 0.94], pipe: [[96, 4, 1], [215, 5, 0.6], [520, 4, 0.22], [1250, 3, 0.07]], decay: 0.0064, hiss: 0.09, drive: 1.2, low: 1900, red: 6300, level: 0.95, arcade: { a: 'square', b: 'triangle', ratio: 0.5, base: 58, top: 150, wob: 7 } },
  // the loud one: turbo, straight-through pipes, pops and bangs on every shift
  sedan: { name: 'turbo four, loud exhaust', bite: 20, fire: even(4), bang: [1, 0.86, 0.97, 0.84], pipe: [[104, 7, 1.15], [265, 8, 1], [610, 7, 0.62], [1500, 5, 0.3]], decay: 0.0054, hiss: 0.24, drive: 3, low: 6400, red: 6800, level: 1.7, turbo: true, pops: 9, arcade: { a: 'sawtooth', b: 'square', ratio: 1.003, base: 70, top: 200, wob: 9 } },
  pickup: { name: 'V8', bite: 30, fire: even(8), bang: [1, 0.5, 1, 0.96, 0.48, 1, 0.52, 0.46], pipe: [[68, 5, 1.2], [148, 6, 1], [330, 5, 0.42], [820, 4, 0.12]], decay: 0.0078, hiss: 0.1, drive: 1.8, low: 2300, red: 5600, level: 1.35, arcade: { a: 'sawtooth', b: 'square', ratio: 0.5, base: 40, top: 105, wob: 5 } },
  suv: { name: 'quiet four', bite: 22, fire: even(4), bang: [1, 0.97, 0.99, 0.96], pipe: [[100, 4, 1], [225, 4, 0.5], [480, 3, 0.16]], decay: 0.0068, hiss: 0.05, drive: 1.1, low: 1300, red: 6000, level: 0.95, arcade: { a: 'triangle', b: 'square', ratio: 2, base: 62, top: 160, wob: 2 } },
  // high revs, and a second, angrier voice when the cams change over
  integra: { name: 'high-revving four', bite: 14, fire: even(4), bang: [1, 0.95, 0.99, 0.93], pipe: [[138, 6, 0.9], [360, 7, 0.95], [860, 7, 0.55], [2050, 5, 0.24]], decay: 0.004, hiss: 0.17, drive: 2, low: 4300, red: 8200, level: 1, turbo: true, cam: 0.68, arcade: { a: 'sawtooth', b: 'triangle', ratio: 2, base: 84, top: 270, wob: 5 } },
  jimmy: { name: 'old V6', bite: 28, fire: even(6), bang: [1, 0.62, 0.92, 0.58, 0.97, 0.66], pipe: [[76, 5, 1.1], [172, 6, 0.95], [390, 5, 0.38], [940, 4, 0.12]], decay: 0.0074, hiss: 0.13, drive: 1.6, low: 2000, red: 5000, level: 2.1, arcade: { a: 'square', b: 'square', ratio: 0.505, base: 46, top: 118, wob: 6 } },
  scooter: { name: 'electric motor', electric: true, red: 9000, level: 0.8, arcade: { a: 'square', b: 'square', ratio: 2.01, base: 170, top: 620, wob: 12 } },
  // diesel clatter and a sigh of air brakes
  bus: { name: 'city diesel', bite: 34, fire: even(6), bang: [1, 0.84, 0.95, 0.8, 0.98, 0.86], pipe: [[58, 5, 1.2], [128, 5, 0.9], [410, 6, 0.4], [1350, 7, 0.26]], decay: 0.0062, hiss: 0.3, drive: 1.7, low: 2600, red: 2700, level: 1.75, turbo: true, air: true, arcade: { a: 'square', b: 'sawtooth', ratio: 0.5, base: 36, top: 84, wob: 3 } },
  // a motor hum that climbs in steps, over the clack of the rail joints
  subway: { name: 'motors and rails', electric: true, rail: true, red: 4000, level: 0.95, arcade: { a: 'triangle', b: 'square', ratio: 1.5, base: 90, top: 330, wob: 2 } },
};

/** One seamless loop of an engine held at `rpm`. */
function record(ctx, noise, E, rpm, load) {
  const sr = ctx.sampleRate, cycle = (120 / rpm) * sr, cycles = Math.max(6, Math.round((sr * 0.9) / cycle)), n = Math.round(cycle * cycles);
  const raw = new Float32Array(n), nd = noise.getChannelData(0);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const decay = E.decay * sr * (0.75 + 0.5 * (3000 / (rpm + 1500)));
  for (let c = 0; c < cycles; c++) for (let k = 0; k < E.fire.length; k++) {
    const at = Math.round((c + E.fire[k] + (rnd() - 0.5) * 0.006) * cycle), amp = E.bang[k] * (0.92 + rnd() * 0.16), len = Math.min(n, Math.floor(decay * 6)), off = Math.floor(rnd() * 40000);
    for (let i = 0; i < len; i++) {
      const e = Math.exp(-i / decay) * (1 - Math.exp(-i / (decay * 0.07)));
      raw[(((at + i) % n) + n) % n] += amp * e * (1 + E.hiss * load * 3 * nd[(off + i) % nd.length]);
    }
  }
  let mean = 0;
  for (let i = 0; i < n; i++) mean += raw[i];
  mean /= n;
  // the exhaust: a few ringing resonances. Run twice round the loop so the join is silent
  const out = new Float32Array(n);
  for (const [hz, q, level] of E.pipe) {
    const w = (2 * Math.PI * hz) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const x = raw[i] - mean, y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (pass) out[i] += y * level * q; }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) out[i] += (raw[i] - mean) * 0.35;
  // bite: small speakers cannot play the low part, so lift the crackle above it
  for (let i = n - 1, first = out[n - 1]; i >= 0; i--) out[i] += E.bite * (out[i] - (i ? out[i - 1] : first));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += out[i] * out[i];
  const norm = 0.32 / Math.sqrt(sum / n || 1);
  for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i] * norm * E.drive * 1.6); peak = Math.max(peak, Math.abs(out[i])); }
  const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  sum = 0; for (let i = 0; i < n; i++) sum += out[i] * out[i];
  const even = 0.26 / Math.sqrt(sum / n || 1);
  for (let i = 0; i < n; i++) d[i] = out[i] * Math.min(even, 0.98 / peak);
  return b;
}

const GEARS = [0, 0.15, 0.3, 0.46, 0.64, 0.82, 1.3];

export class CarSound {
  constructor(ctx, out, noise) {
    this.ctx = ctx; this.noise = noise;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(out);
    this.shots = ctx.createGain(); this.shots.gain.value = 1; this.shots.connect(out);
    this.cache = new Map();
    this.kind = ''; this.style = ''; this.parts = []; this.rpm = 0.2; this.gear = 0; this.last = 0; this.was = {};
  }

  /** kind: which ride. style: 'real', 'arcade' or 'off'. */
  set(kind, style) {
    if (kind === this.kind && style === this.style) return;
    this.kind = kind; this.style = style;
    for (const p of this.parts) { try { p.src.stop(); } catch { /* already stopped */ } p.src.disconnect(); p.gain?.disconnect(); }
    this.parts = [];
    this.tone?.disconnect();
    const ctx = this.ctx, E = (this.E = ENGINES[kind] || ENGINES.cap);
    if (style === 'off') return;
    const tone = (this.tone = ctx.createBiquadFilter());
    tone.type = 'lowpass'; tone.Q.value = 0.5; tone.connect(this.out);
    const osc = (type, level) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = level; o.connect(g); g.connect(tone); o.start(); const p = { src: o, gain: g }; this.parts.push(p); return p; };
    if (style === 'arcade') { this.a = osc(E.arcade.a, 0.3); this.b = osc(E.arcade.b, 0.22); return; }
    if (E.electric) { this.hum = [osc('sine', 0.3), osc('triangle', 0.16), osc('sine', 0.05), osc('sawtooth', 0.035)]; return; }
    if (!this.cache.has(kind)) this.cache.set(kind, [0.24, 0.5, 0.86].map((k) => ({ at: k, buffer: record(ctx, this.noise, E, E.red * k, k) })));
    this.layers = this.cache.get(kind).map(({ at, buffer }) => {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buffer; src.loop = true; gain.gain.value = 0;
      src.connect(gain); gain.connect(tone); src.start();
      const p = { src, gain, at }; this.parts.push(p);
      return p;
    });
    if (E.turbo) { this.spool = osc('sine', 0); this.spool.gain.disconnect(); this.spool.gain.connect(this.out); }
  }

  pop(at, vol) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 900; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05 + Math.random() * 0.03);
    s.connect(f); f.connect(g); g.connect(this.shots); s.start(at, Math.random()); s.stop(at + 0.1);
  }

  sigh(at) {   // air brakes
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.setValueAtTime(5200, at); f.frequency.exponentialRampToValueAtTime(2400, at + 0.35);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    s.connect(f); f.connect(g); g.connect(this.shots); s.start(at, Math.random()); s.stop(at + 0.45);
  }

  clack(at) {   // a wheel crossing a rail joint
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 780; f.Q.value = 3.2;
    g.gain.setValueAtTime(0.42, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    s.connect(f); f.connect(g); g.connect(this.shots); s.start(at, Math.random()); s.stop(at + 0.06);
  }

  whoosh(at) {   // the turbo letting go
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(5200, at); f.frequency.exponentialRampToValueAtTime(1500, at + 0.24);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.13, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
    s.connect(f); f.connect(g); g.connect(this.shots); s.start(at, Math.random()); s.stop(at + 0.3);
  }

  /** pace: 1 is flat out in this mode. air: wheels off the ground. lift: off the throttle. */
  drive({ pace = 0, air = false, lift = false, boost = false, slide = false, on = false, quiet = 1 }) {
    if (!this.parts.length) return;
    const ctx = this.ctx, t = ctx.currentTime, E = this.E, dt = Math.min(0.1, t - this.last);
    this.last = t;
    // gears: the revs climb, drop and climb again
    const p = Math.max(0, Math.min(1.6, pace));
    let up = false;
    if (this.gear < 5 && p > GEARS[this.gear + 1] + 0.01) { this.gear++; up = true; }
    else if (this.gear > 0 && p < GEARS[this.gear] - 0.03) this.gear--;
    const lo = GEARS[this.gear], hi = GEARS[this.gear + 1];
    let want = E.electric ? 0.12 + 0.7 * p : 0.34 + (this.gear === 5 ? 0.5 : 0.62) * ((p - lo) / (hi - lo));
    if (p < 0.03) want = 0.13;
    if (air) want = Math.min(1.02, want + 0.22);            // wheels spin up with nothing to push
    if (slide) want += 0.07 + 0.03 * Math.sin(t * 31);
    if (boost) want = Math.min(1.05, want + 0.14);
    if (lift) want = Math.max(0.16, want - 0.12);
    this.rpm += (Math.min(1.06, want) - this.rpm) * (1 - Math.exp(-dt / (up ? 0.03 : air ? 0.12 : 0.07)));
    const r = this.rpm, load = lift ? 0.45 : air ? 0.7 : 1;
    if (on) {
      if (up && pace > 0.2) { if (E.turbo && this.style === 'real') this.whoosh(t); }
      if (E.pops && this.style === 'real' && ((lift && !this.was.lift) || (slide && !this.was.slide) || up)) for (let i = 0; i < E.pops; i++) this.pop(t + 0.03 + i * 0.042 + Math.random() * 0.03, 0.3 + Math.random() * 0.34);
      if (E.air && this.style === 'real' && lift && !this.was.lift) this.sigh(t);
      if (E.rail && !air && p > 0.08 && t > (this.joint || 0)) { this.joint = t + Math.max(0.16, 0.34 / Math.max(0.35, p)); this.clack(t); this.clack(t + 0.055); }
    }
    this.was = { lift, air, slide };
    const level = (this.style === 'arcade' ? 0.5 : 0.62 * E.level) * quiet * (0.62 + 0.38 * load) * (up ? 0.6 : 1) * (E.cam && r > E.cam ? 1.2 : 1);
    this.out.gain.setTargetAtTime(on ? level : 0, t, on ? 0.03 : 0.05);
    if (this.style === 'arcade') {
      const A = E.arcade, f = (A.base + (A.top - A.base) * r) * (1 + 0.012 * Math.sin(t * A.wob * 6));
      this.a.src.frequency.setTargetAtTime(f, t, 0.02); this.b.src.frequency.setTargetAtTime(f * A.ratio, t, 0.02);
      this.tone.frequency.setTargetAtTime(700 + 2600 * r, t, 0.05);
      return;
    }
    if (E.electric) {
      const f = E.rail ? 62 + 90 * Math.floor(r * 4) + 210 * (r * 4 % 1) * 0.6 : 90 + 760 * r;
      [f, f * 2.02, f * 6.1, f * 0.5].forEach((q, i) => this.hum[i].src.frequency.setTargetAtTime(q, t, 0.04));
      this.tone.frequency.setTargetAtTime(1500 + 4200 * r, t, 0.05);
      return;
    }
    const L = this.layers;
    for (const [i, p2] of L.entries()) {
      const before = L[i - 1]?.at, after = L[i + 1]?.at;
      let g = 1;
      if (before !== undefined && r < p2.at) g = Math.max(0, (r - before) / (p2.at - before));
      if (after !== undefined && r > p2.at) g = Math.max(0, 1 - (r - p2.at) / (after - p2.at));
      p2.gain.gain.setTargetAtTime(Math.sin((g * Math.PI) / 2), t, 0.03);
      p2.src.playbackRate.setTargetAtTime(Math.max(0.3, r / p2.at), t, 0.02);
    }
    const cam = E.cam && r > E.cam ? 1.7 : 1;
    this.tone.frequency.setTargetAtTime(E.low * cam * (0.45 + 0.75 * load * Math.min(1, 0.4 + r)), t, 0.05);
    if (this.spool) { this.spool.src.frequency.setTargetAtTime(2600 + 5200 * r, t, 0.12); this.spool.gain.gain.setTargetAtTime(on && !lift ? 0.012 * r : 0, t, 0.1); }
  }
}
