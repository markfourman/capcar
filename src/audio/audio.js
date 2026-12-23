// All music and sound is made in code, so the game is never silent. MP3 files can replace the music.
// The songs are in music.js and the car engines in engine.js.
import { Music } from './music.js';
import { CarSound } from './engine.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

const FRESH = {
  title: ['peak', 'cloud'],
  sky: ['gold', 'cloud', 'tide'], ocean: ['tide', 'gold', 'jungle'], space: ['cloud', 'peak', 'gold'],
  'sky-hard': ['snap', 'peak', 'chip'], 'ocean-hard': ['brim', 'jungle', 'snap'], 'space-hard': ['peak', 'brim', 'cloud'],
  'sky-endless': ['cloud', 'gold', 'jungle', 'tide'], 'ocean-endless': ['jungle', 'tide', 'gold'], 'space-endless': ['tide', 'cloud', 'peak'],
};
/** Each puzzle course starts on a different one of the newer songs. */
const COURSE_ORDER = ['peak', 'jungle', 'snap', 'brim', 'cloud', 'chip', 'gold', 'tide'];
const ORIGINAL = ['c-sky', 'c-ocean', 'c-space'];

/**
 * What to play. place: 'title', a track id, or 'course'. taste: 'classic' (the original songs), 'fresh' or 'mix'.
 * The originals run a little quicker in the fast modes, as they always did.
 */
export function songsFor(place, taste = 'classic', index = 0) {
  const fresh = place === 'course' ? COURSE_ORDER.map((_, k) => COURSE_ORDER[(index + k) % COURSE_ORDER.length]) : FRESH[place] || FRESH.title;
  if (taste === 'fresh') return { list: fresh, tempo: 1, loop: false };
  const first = `c-${['sky', 'ocean', 'space'].find((w) => place.startsWith(w)) || 'sky'}`;
  const tempo = place === 'course' ? 1.14 : place.endsWith('-hard') ? 1.08 : 1;
  if (taste === 'mix') return { list: [first, ...fresh], tempo: 1, loop: false };
  return { list: [first, ...ORIGINAL.filter((id) => id !== first)], tempo, loop: true };
}

export class AudioEngine {
  constructor(ctx) {
    this.ctx = ctx;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -12; out.ratio.value = 6; out.attack.value = 0.003; out.release.value = 0.18;
    // the very loudest moments are rounded off instead of crackling
    const guard = ctx.createWaveShaper(), curve = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1, m = Math.abs(x); curve[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.27 * Math.tanh((m - 0.7) / 0.27)); }
    guard.curve = curve;
    out.connect(guard); guard.connect(ctx.destination);
    this.master = g(0.9); this.master.connect(out);
    this.music = g(0.7); this.sfx = g(0.8);
    this.sfx.connect(this.master);
    // one-off sounds sit well above the music; the engine and wind loops do not
    this.shots = g(2.8); this.shots.connect(this.sfx);
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 12500; this.filter.Q.value = 0.6;
    this.lift = g(1);
    this.filter.connect(this.lift); this.lift.connect(this.music); this.music.connect(this.master);
    let seed = 12345;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = rand();

    this.player = new Music(ctx, this.filter, this.noise, { tone: this.tone.bind(this), hiss: this.hiss.bind(this) });
    this.files = {}; this.fileSource = null; this.loops = null;
  }

  // ---- building blocks
  tone(bus, type, freq, at, dur, vol, { attack = 0.004, slide = 0, send = null, cutoff = 0, detune = 0 } = {}) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.detune.value = detune;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let tail = o;
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); tail = f; }
    tail.connect(g); g.connect(bus);
    if (send) g.connect(send);
    o.start(at); o.stop(at + dur + 0.02);
  }

  hiss(bus, at, dur, vol, { type = 'highpass', freq = 6000, to = 0, q = 0.7, attack = 0.002 } = {}) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, at); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(at, (at * 7.13) % 1.5); src.stop(at + dur + 0.02);
  }

  // ---- music
  /** theme: whose MP3 to use if there is one. songs: what songsFor() says to play otherwise. */
  setSong(theme, songs) {
    const buf = this.files[theme];
    if (buf && this.fileTheme === theme) return;
    this.fileSource?.stop(); this.fileSource = null; this.fileTheme = null;
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true; src.connect(this.filter); src.start();
      this.fileSource = src; this.fileTheme = theme;
      this.player.stop();
    } else this.player.play(songs.list, songs);
    this.asked = [theme, songs];
  }

  /** Writes notes a little ahead of time. Call often. */
  schedule(until = this.ctx.currentTime + 0.14) { if (!this.fileSource) this.player.schedule(until); }

  /** How the music bends to what the car is doing. */
  mood({ flying, boost, under }) {
    const t = this.ctx.currentTime;
    const P = this.player;
    if (flying !== this.flying) {
      P.flying = flying;
      P.drums.gain.setTargetAtTime(flying ? 0.12 : 1, t, flying ? 0.09 : 0.004);
      P.lead.gain.setTargetAtTime(flying ? 2.6 : 1.7, t, 0.1);
      P.pads.gain.setTargetAtTime(flying ? 2.4 : 1.7, t, 0.15);
      if (!flying && this.flying !== undefined && P.song) this.hiss(this.music, t, 0.9, 0.16, { freq: 3800 });
      this.flying = flying;
    }
    P.classic.mood(flying, boost, t);
    this.filter.frequency.setTargetAtTime(under ? 420 : boost || flying ? 19000 : 12500, t, under ? 0.05 : 0.15);
    this.lift.gain.setTargetAtTime(boost ? 1.28 : 1, t, 0.1);
  }

  volumes({ music, sfx, mute }) {
    const t = this.ctx.currentTime;
    for (const [node, v] of [[this.music, music], [this.sfx, sfx]]) {
      // before anything has played, set it outright so muted really is silent
      if (t < 0.05) node.gain.value = mute ? 0 : v;
      else node.gain.setTargetAtTime(mute ? 0 : v, t, 0.02);
    }
  }

  // ---- engine, wind and tyres run all the time and only change volume
  startLoops() {
    if (this.loops) return;
    const ctx = this.ctx;
    const g = () => { const n = ctx.createGain(); n.gain.value = 0; n.connect(this.sfx); return n; };
    const filt = (type, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
    this.car = new CarSound(ctx, this.sfx, this.noise);
    if (this.ride) this.car.set(...this.ride);
    const noisy = (filter) => {
      const src = ctx.createBufferSource(), gain = g();
      src.buffer = this.noise; src.loop = true; src.connect(filter); filter.connect(gain); src.start();
      return { gain, filter };
    };
    this.loops = { wind: noisy(filt('bandpass', 900, 0.5)), road: noisy(filt('lowpass', 260)), skid: noisy(filt('bandpass', 2300, 7)) };
  }

  /** Which ride is on the road, and whether it sounds real or like a console game. */
  setCar(kind, style) { this.ride = [kind, style]; this.car?.set(kind, style); }

  drive({ speed = 0, top = 40, mode = 'ground', boost = false, drift = false, charge = 0, lift = false, on = false }) {
    if (!this.loops) return;
    const L = this.loops, t = this.ctx.currentTime;
    const flying = mode === 'flight', ground = mode === 'ground';
    this.car.drive({ pace: speed / top, air: !ground, lift, boost, slide: drift, on: on && mode !== 'fall', quiet: flying ? 0.4 : 1 });
    L.wind.gain.gain.setTargetAtTime(on ? (flying ? 0.34 : boost ? 0.2 : 0.02 * (speed / 40)) : 0, t, 0.12);
    L.wind.filter.frequency.setTargetAtTime(flying ? 700 + speed * 8 : 1300, t, 0.2);
    L.road.gain.gain.setTargetAtTime(on && ground ? 0.16 * Math.min(1, speed / 40) : 0, t, 0.03);
    L.skid.gain.gain.setTargetAtTime(on && drift ? 0.13 + charge * 0.03 : 0, t, 0.02);
    L.skid.filter.frequency.setTargetAtTime(2100 + charge * 700, t, 0.05);
  }

  /** The jump: a springy, cartoon hop with a chirp of tyre. value above 0 pitches it up a little. */
  hop(at, value = 0) {
    const ctx = this.ctx, up = 1 + value * 0.12;
    const o = ctx.createOscillator(), b = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), bg = ctx.createGain();
    o.type = 'square'; b.type = 'triangle'; bg.gain.value = 1.3;
    for (const [osc, m] of [[o, 1], [b, 2]]) {
      osc.frequency.setValueAtTime(235 * up * m, at);
      osc.frequency.exponentialRampToValueAtTime(690 * up * m, at + 0.085);
      osc.frequency.exponentialRampToValueAtTime(520 * up * m, at + 0.125);   // the spring settles
      osc.frequency.exponentialRampToValueAtTime(860 * up * m, at + 0.21);
    }
    f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(1100, at); f.frequency.exponentialRampToValueAtTime(3600, at + 0.12);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.115, at + 0.006); g.gain.setValueAtTime(0.115, at + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.23);
    o.connect(f); b.connect(bg); bg.connect(f); f.connect(g); g.connect(this.shots);
    o.start(at); b.start(at); o.stop(at + 0.25); b.stop(at + 0.25);
    this.hiss(this.shots, at, 0.07, 0.12, { type: 'bandpass', freq: 1900, to: 2700, q: 6 });
    this.tone(this.shots, 'sine', 150, at, 0.09, 0.26, { slide: 70 });
  }

  // ---- one-off sounds
  play(name, value = 0) {
    const t = this.ctx.currentTime + 0.005, bus = this.shots;
    const beep = (f, at, dur, vol, type = 'sine', opts) => this.tone(bus, type, f, at, dur, vol, opts);
    switch (name) {
      case 'jump': this.hop(t, value); break;
      case 'tick': beep(NOTE(74 + value * 2), t, 0.07, 0.26, 'square', { cutoff: 2600 }); break;
      case 'go': beep(NOTE(86), t, 0.14, 0.26, 'square', { cutoff: 4200 }); beep(NOTE(74), t, 0.14, 0.22, 'triangle'); break;
      case 'nice': beep(NOTE(83), t + 0.03, 0.2, 0.13, 'triangle'); beep(NOTE(90), t + 0.09, 0.32, 0.13, 'triangle'); beep(NOTE(95), t + 0.15, 0.4, 0.07); break;
      case 'miss': beep(NOTE(62), t, 0.16, 0.14, 'square', { cutoff: 1300 }); beep(NOTE(57), t + 0.12, 0.28, 0.14, 'square', { cutoff: 1100 }); break;
      case 'charge': beep(NOTE(64 + value * 5), t, 0.18, 0.27, 'square', { slide: NOTE(76 + value * 5), cutoff: 3600 }); this.hiss(bus, t, 0.12, 0.06 + value * 0.03, { type: 'bandpass', freq: 3000 + value * 900, q: 2 }); break;
      case 'land': beep(120, t, 0.18, Math.min(0.7, 0.4 + value * 0.016), 'sine', { slide: 45 }); this.hiss(bus, t, 0.12, 0.2, { type: 'lowpass', freq: 1100 }); this.hiss(bus, t + 0.01, 0.09, 0.07, { type: 'bandpass', freq: 2300, to: 1700, q: 7 }); break;
      case 'boost': beep(110, t, 0.7, 0.16, 'sawtooth', { slide: 660, cutoff: 2400 }); this.hiss(bus, t, 0.8, 0.28, { type: 'bandpass', freq: 500, to: 5000, attack: 0.05 }); break;
      case 'driftBoost': {
        const n = Math.max(1, value);
        beep(280 + n * 60, t, 0.24 + n * 0.12, 0.13 + n * 0.02, 'square', { slide: 800 + n * 420, cutoff: 2200 + n * 700 });
        this.hiss(bus, t, 0.3 + n * 0.2, 0.1 + n * 0.07, { type: 'bandpass', freq: 600, to: 3000 + n * 900, attack: 0.03 });
        break;
      }
      case 'checkpoint': beep(NOTE(79), t, 0.25, 0.14); beep(NOTE(86), t + 0.09, 0.35, 0.14); break;
      case 'ring': beep(NOTE(76 + [0, 2, 4, 7, 9][value]), t, 0.45, 0.2, 'triangle'); beep(NOTE(88 + [0, 2, 4, 7, 9][value]), t, 0.25, 0.07); break;
      case 'perfect': [0, 4, 7, 12, 16].forEach((n, i) => beep(NOTE(72 + n), t + i * 0.05, 0.3, 0.12, 'triangle')); break;
      case 'launch': this.hiss(bus, t, 1.2, 0.3, { type: 'bandpass', freq: 300, to: 3200, attack: 0.08 }); beep(160, t, 0.5, 0.16, 'sawtooth', { slide: 640, cutoff: 1800 }); break;
      case 'fall': beep(420, t, 0.55, 0.18, 'triangle', { slide: 80 }); break;
      case 'crash': this.hiss(bus, t, 0.45, 0.5, { type: 'lowpass', freq: 3200, to: 200 }); beep(150, t, 0.3, 0.35, 'sawtooth', { slide: 40, cutoff: 1400 }); break;
      case 'splash': {
        // the slap, the plume going up, the rain coming down, then bubbles
        const k = value || 1;
        beep(170, t, 0.34, 0.55 * k, 'sine', { slide: 42 });
        this.hiss(bus, t, 0.16, 0.5 * k, { type: 'lowpass', freq: 5200, to: 900 });
        this.hiss(bus, t + 0.03, 0.75, 0.3 * k, { type: 'bandpass', freq: 750, to: 2600, q: 0.5, attack: 0.09 });
        this.hiss(bus, t + 0.4, 0.95, 0.12 * k, { type: 'highpass', freq: 3400, attack: 0.22 });
        for (let i = 0; i < 9; i++) { const f = 300 + ((i * 271) % 520); beep(f, t + 0.16 + i * 0.07 + ((i * 37) % 11) * 0.004, 0.07, 0.07 * k, 'sine', { slide: f * 1.9 }); }
        break;
      }
      case 'finish': [0, 4, 7, 12].forEach((n, i) => beep(NOTE(67 + n), t + i * 0.09, 0.9, 0.16, 'sawtooth', { cutoff: 3000 })); break;
      case 'slam': beep(90, t, 0.25, 0.5, 'sine', { slide: 40 }); this.hiss(bus, t, 0.1, 0.2, { type: 'bandpass', freq: 1500 }); break;
      case 'zap': this.hiss(bus, t, 0.22, 0.2 * value, { type: 'bandpass', freq: 3200, to: 900, q: 2 }); beep(880, t, 0.2, 0.1 * value, 'sawtooth', { slide: 180, cutoff: 3200 }); break;
      case 'thud': beep(95, t, 0.28, 0.5 * value, 'sine', { slide: 38 }); this.hiss(bus, t, 0.16, 0.26 * value, { type: 'lowpass', freq: 1400, to: 200 }); break;
      case 'snick': this.hiss(bus, t, 0.09, 0.24 * value, { type: 'highpass', freq: 3800 }); beep(1900, t, 0.07, 0.07 * value, 'triangle', { slide: 2600 }); break;
      case 'click': beep(660, t, 0.07, 0.1, 'square', { cutoff: 2200 }); break;
    }
  }
}
