// Drum and bass, written as notes and played by the browser. Eight songs, each with its own drums, bass and lead.
import { CLASSICS, Classic } from './classic.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10];

/**
 * Songs. root: midi note of the bass. chords: scale steps, one per two bars, for part A and part B.
 * Drum lines are 16 steps a bar, two bars. X loud, x normal, o soft ghost.
 * bass and lead: [step, scale step, length] over two bars (lead: four). 7 is an octave.
 */
export const SONGS = [
  {
    id: 'peak', name: 'Peak Cap', bpm: 174, root: 33, scale: MINOR,
    a: [[0, 2, 4, 6], [5, 7, 9, 11], [2, 4, 6, 8], [6, 8, 10, 11]], b: [[5, 7, 9, 11], [6, 8, 10, 12], [0, 2, 4, 6], [4, 6, 8, 9]],
    kick: 'X.........x.....|X.........x..x..', snare: '....X.......X...|....X..o....X.oo', hat: 'x.x.x.x.x.xxx.x.', ride: 'x.x.x.x.x.x.x.x.',
    bass: { kind: 'reese', a: [[0, 0, 6], [7, 0, 2], [10, 4, 4], [16, 0, 5], [22, 6, 2], [26, 4, 5]], b: [[0, 0, 3], [4, 0, 2], [7, 7, 2], [10, 4, 3], [14, 6, 2], [16, 0, 3], [20, 0, 2], [23, 7, 2], [26, 9, 2], [29, 6, 3]] },
    pad: 'saw', keys: { kind: 'pluck', steps: [0, 3, 6, 10, 12, 15], order: [0, 2, 3, 1, 2, 3] },
    lead: { kind: 'super', notes: [[0, 14, 6], [6, 16, 4], [10, 18, 6], [16, 17, 6], [22, 16, 4], [26, 14, 6], [32, 13, 6], [38, 14, 4], [42, 16, 6], [48, 18, 4], [52, 16, 4], [56, 14, 8]] },
  },
  {
    id: 'gold', name: 'Liquid Gold', bpm: 172, root: 29, scale: MAJOR,
    a: [[0, 2, 4, 6], [5, 7, 9, 11], [3, 5, 7, 9], [4, 6, 8, 10]], b: [[3, 5, 7, 9], [4, 6, 8, 10], [5, 7, 9, 11], [4, 6, 8, 9]],
    kick: 'X.........x.....|X..x......x.....', snare: '....X..o....X..o|....X..o.o..X...', hat: 'x.xxx.x.x.xxx.x.', shaker: true,
    bass: { kind: 'sub', a: [[0, 0, 7], [8, 0, 2], [11, 4, 4], [16, 0, 6], [24, 2, 3], [28, 4, 3]], b: [[0, 0, 4], [6, 7, 2], [10, 4, 5], [16, 0, 4], [22, 2, 3], [26, 4, 5]] },
    pad: 'warm', keys: { kind: 'ep', steps: [0, 3, 8, 11, 14], order: [0, 1, 2, 3, 2], chord: true },
    lead: { kind: 'bell', notes: [[0, 16, 4], [4, 18, 4], [10, 21, 6], [18, 20, 4], [22, 18, 8], [32, 16, 4], [36, 18, 4], [42, 23, 6], [50, 21, 4], [54, 18, 8]] },
  },
  {
    id: 'brim', name: 'Brim Reaper', bpm: 175, root: 28, scale: PHRYG,
    a: [[0, 2, 4, 7], [0, 2, 4, 7], [1, 3, 5, 8], [0, 2, 4, 7]], b: [[0, 2, 4, 7], [5, 7, 9, 12], [1, 3, 5, 8], [4, 6, 8, 11]],
    kick: 'X.....x...x.....|X.....x...x...x.', snare: '....X.......X...|....X.......X..o', hat: '..x...x...x...x.', ride: 'x...x...x...x...',
    bass: { kind: 'neuro', a: [[0, 0, 2], [3, 0, 1], [5, 1, 2], [8, 0, 3], [12, 7, 1], [14, 5, 2], [16, 0, 2], [19, 0, 1], [21, 1, 2], [24, 3, 3], [28, 1, 3]], b: [[0, 0, 1], [2, 0, 1], [4, 7, 2], [8, 0, 1], [10, 1, 2], [13, 0, 2], [16, 0, 1], [18, 0, 1], [20, 8, 2], [24, 7, 1], [26, 5, 2], [29, 1, 2]] },
    pad: 'dark', keys: { kind: 'stab', steps: [6, 22], order: [0, 0], chord: true },
    lead: { kind: 'square', notes: [[0, 14, 2], [3, 14, 2], [6, 15, 3], [12, 12, 3], [16, 14, 2], [19, 14, 2], [22, 17, 3], [28, 15, 3], [32, 14, 2], [35, 14, 2], [38, 15, 3], [44, 19, 3], [48, 17, 3], [54, 15, 4], [60, 12, 3]] },
  },
  {
    id: 'jungle', name: 'Night Bus', bpm: 168, root: 26, scale: DORIAN,
    a: [[0, 2, 4, 6], [3, 5, 7, 9], [0, 2, 4, 6], [6, 8, 10, 12]], b: [[2, 4, 6, 8], [3, 5, 7, 9], [0, 2, 4, 6], [4, 6, 8, 10]],
    kick: 'X.x.......xx....|X.x.......x.....', snare: '....X..o.o..X..o|....X..o.o....X.', hat: 'x.x.x.x.x.x.x.x.', brk: true,
    bass: { kind: 'sub', a: [[0, 0, 3], [3, 0, 3], [8, 4, 2], [11, 3, 4], [16, 0, 6], [24, 6, 2], [27, 7, 4]], b: [[0, 0, 2], [3, 7, 2], [6, 4, 2], [10, 3, 5], [16, 0, 2], [19, 7, 2], [22, 9, 2], [26, 6, 5]] },
    pad: 'warm', keys: { kind: 'stab', steps: [3, 6, 19, 22, 28], order: [0, 0, 0, 0, 0], chord: true },
    lead: { kind: 'flute', notes: [[0, 14, 3], [4, 16, 3], [8, 18, 8], [18, 17, 3], [22, 16, 3], [26, 14, 6], [36, 16, 3], [40, 18, 3], [44, 20, 8], [54, 18, 8]] },
  },
  {
    id: 'snap', name: 'Snapback', bpm: 176, root: 31, scale: MINOR,
    a: [[0, 2, 4, 7], [0, 2, 4, 7], [5, 7, 9, 12], [6, 8, 10, 13]], b: [[0, 2, 4, 7], [3, 5, 7, 10], [5, 7, 9, 12], [4, 6, 8, 11]],
    kick: 'X.....x...x.....|X..x..x...x.....', snare: '....X.......X...|....X.......X.xx', hat: 'xoxoxoxoxoxoxoxo',
    bass: { kind: 'wobble', a: [[0, 0, 4], [4, 0, 2], [8, 3, 4], [12, 2, 4], [16, 0, 4], [20, 0, 2], [24, 5, 4], [28, 4, 4]], b: [[0, 0, 2], [2, 7, 2], [6, 0, 2], [8, 3, 3], [12, 2, 2], [16, 0, 2], [18, 7, 2], [22, 0, 2], [24, 5, 3], [28, 6, 4]] },
    pad: 'none', keys: { kind: 'stab', steps: [2, 10, 18, 26], order: [0, 0, 0, 0], chord: true },
    lead: { kind: 'square', notes: [[0, 14, 2], [2, 16, 2], [4, 18, 3], [8, 14, 2], [10, 16, 2], [12, 21, 4], [18, 20, 3], [22, 18, 3], [26, 16, 5], [32, 14, 2], [34, 16, 2], [36, 18, 3], [40, 14, 2], [42, 16, 2], [44, 23, 4], [50, 21, 3], [54, 18, 8]] },
  },
  {
    id: 'cloud', name: 'Cloud Nine', bpm: 174, root: 36, scale: MAJOR,
    a: [[5, 7, 9, 11], [3, 5, 7, 9], [0, 2, 4, 7], [4, 6, 8, 11]], b: [[3, 5, 7, 9], [4, 6, 8, 11], [5, 7, 9, 12], [0, 2, 4, 7]],
    kick: 'X.........x.....|X.........x.....', snare: '....X.......X...|....X.......X.x.', hat: 'x.x.x.x.x.x.x.x.', ride: 'x.x.x.x.x.x.x.x.', clap: true,
    bass: { kind: 'reese', a: [[0, 0, 7], [8, 0, 3], [12, 0, 3], [16, 0, 7], [24, 0, 3], [28, 4, 3]], b: [[0, 0, 4], [4, 0, 3], [8, 7, 3], [12, 4, 4], [16, 0, 4], [20, 0, 3], [24, 7, 3], [28, 4, 4]] },
    pad: 'saw', keys: { kind: 'piano', steps: [0, 3, 6, 8, 11, 14], order: [0, 0, 0, 0, 0, 0], chord: true },
    lead: { kind: 'super', notes: [[0, 18, 3], [4, 18, 3], [8, 16, 3], [12, 18, 4], [18, 21, 6], [26, 20, 5], [32, 18, 3], [36, 18, 3], [40, 16, 3], [44, 14, 4], [50, 16, 6], [58, 18, 6]] },
  },
  {
    id: 'tide', name: 'Tidal', bpm: 170, root: 30, scale: MINOR,
    a: [[0, 2, 4, 8], [5, 7, 9, 11], [3, 5, 7, 11], [4, 6, 8, 10]], b: [[2, 4, 6, 8], [6, 8, 10, 12], [5, 7, 9, 11], [4, 6, 8, 11]],
    kick: 'X.........x.....|X.....x...x.....', snare: '........X.......|........X.....o.', hat: 'x..x..x.x..x..x.', shaker: true, half: true,
    bass: { kind: 'eight', a: [[0, 0, 7], [10, 0, 5], [16, 0, 6], [22, 4, 3], [26, 6, 5]], b: [[0, 0, 5], [6, 7, 3], [10, 4, 5], [16, 0, 5], [22, 2, 3], [26, 4, 5]] },
    pad: 'warm', keys: { kind: 'bell', steps: [0, 2, 4, 6, 8, 10, 12, 14], order: [0, 2, 1, 3, 2, 1, 3, 2] },
    lead: { kind: 'flute', notes: [[0, 14, 8], [10, 16, 5], [16, 18, 10], [28, 17, 3], [32, 16, 8], [42, 14, 5], [48, 13, 6], [56, 14, 8]] },
  },
  {
    id: 'chip', name: '8-Bit Brim', bpm: 178, root: 33, scale: MINOR,
    a: [[0, 2, 4, 7], [6, 8, 10, 13], [5, 7, 9, 12], [6, 8, 10, 13]], b: [[3, 5, 7, 10], [6, 8, 10, 13], [0, 2, 4, 7], [4, 6, 8, 11]],
    kick: 'X.........x.....|X.....x...x.....', snare: '....X.......X...|....X.......X.xx', hat: 'x.xxx.xxx.xxx.xx',
    bass: { kind: 'chip', a: [[0, 0, 2], [2, 7, 1], [4, 0, 2], [6, 7, 1], [8, 0, 2], [10, 7, 1], [12, 0, 2], [14, 7, 1], [16, 0, 2], [18, 7, 1], [20, 0, 2], [22, 7, 1], [24, 0, 2], [26, 7, 1], [28, 4, 2], [30, 6, 1]], b: [[0, 0, 1], [1, 7, 1], [3, 0, 1], [4, 7, 1], [6, 0, 2], [8, 0, 1], [9, 7, 1], [11, 0, 1], [12, 4, 2], [14, 6, 2], [16, 0, 1], [17, 7, 1], [19, 0, 1], [20, 7, 1], [22, 0, 2], [24, 9, 2], [26, 7, 2], [28, 6, 2], [30, 4, 2]] },
    pad: 'none', keys: { kind: 'chip', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], order: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 3, 2, 1, 0] },
    lead: { kind: 'chip', notes: [[0, 14, 3], [4, 16, 2], [6, 18, 2], [8, 21, 4], [14, 20, 2], [16, 18, 4], [22, 16, 2], [24, 17, 3], [28, 16, 3], [32, 14, 3], [36, 16, 2], [38, 18, 2], [40, 23, 4], [46, 21, 2], [48, 20, 4], [54, 18, 2], [56, 21, 6]] },
  },
];

// how a song unfolds, in bars. After the last part the next song starts.
const FORM = [['in', 2], ['a', 16], ['b', 16], ['break', 8], ['build', 4], ['a2', 16], ['b2', 16], ['out', 4]];
const TOTAL = FORM.reduce((n, [, bars]) => n + bars, 0);

/** Every song there is, originals first. */
export const ALL_SONGS = [...CLASSICS, ...SONGS];

export class Music {
  /** out: where the music goes. noise: a shared buffer of noise. voices: the simple synth the originals use. */
  constructor(ctx, out, noise, voices) {
    this.classic = new Classic(ctx, out, noise, voices);
    this.ctx = ctx; this.noise = noise;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const mix = g(0.7); mix.connect(out);
    this.drums = g(1); this.drums.connect(mix);
    this.pump = g(1); this.pump.connect(mix);              // everything that ducks under the kick and snare
    this.bass = g(0.6); this.pads = g(1.7); this.keys = g(2.1); this.lead = g(1.7);
    for (const b of [this.bass, this.pads, this.keys, this.lead]) b.connect(this.pump);
    const echo = ctx.createDelay(1), back = g(0.36), damp = ctx.createBiquadFilter();
    damp.type = 'lowpass'; damp.frequency.value = 3600;
    echo.connect(damp); damp.connect(back); back.connect(echo); damp.connect(this.pump);
    this.echo = g(0.32); this.echo.connect(echo); this.delay = echo;
    const len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate), src = noise.getChannelData(0);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = src[(i * (c ? 1 : 3) + c * 977) % src.length] * Math.pow(1 - i / len, 3.2); }
    const room = ctx.createConvolver(), wet = g(0.24);
    room.buffer = ir; room.connect(wet); wet.connect(this.pump);
    this.room = g(1); this.room.connect(room);
    // gentle overdrive for the heavy basses
    this.drive = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; curve[i] = Math.tanh(x * 2.6) * 0.82; }
    this.drive.curve = curve; this.drive.connect(this.bass);
    this.kit = this.makeKit();
    this.song = null; this.step = 0; this.next = 0;
  }

  // ---- drums, drawn once into short recordings
  makeKit() {
    const sr = this.ctx.sampleRate, noise = this.noise.getChannelData(0);
    const draw = (sec, fn) => { const n = Math.floor(sec * sr), b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0); fn(d, n); return b; };
    const soft = (x, k) => Math.tanh(x * k) / Math.tanh(k);
    const high = (d, a) => { let px = 0, py = 0; for (let i = 0; i < d.length; i++) { const y = a * (py + d[i] - px); px = d[i]; py = y; d[i] = y; } };
    const tail = (d) => { const m = Math.min(200, d.length); for (let i = 0; i < m; i++) d[d.length - 1 - i] *= i / m; };
    const kick = draw(0.3, (d) => {
      let ph = 0;
      for (let i = 0; i < d.length; i++) { const t = i / sr, f = 48 + 150 * Math.exp(-t / 0.018) + 60 * Math.exp(-t / 0.05); ph += (f / sr) * Math.PI * 2; d[i] = soft(Math.sin(ph) * Math.exp(-t / 0.105) * 1.1 + noise[i] * Math.exp(-t / 0.0035) * 0.5, 1.9) * 0.95; }
      tail(d);
    });
    const snareOf = (tone, bright, long, crack) => draw(0.34, (d) => {
      let a = 0, b = 0, lp = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr; a += ((tone * (1 + 0.6 * Math.exp(-t / 0.012))) / sr) * Math.PI * 2; b += ((tone * 1.72) / sr) * Math.PI * 2;
        lp += (noise[(i * 1 + 4000) % noise.length] - lp) * bright;
        d[i] = soft((Math.sin(a) * 0.75 + Math.sin(b) * 0.35) * Math.exp(-t / 0.05) + lp * (Math.exp(-t / long) * 0.95 + Math.exp(-t / 0.006) * crack), 1.7) * 0.8;
      }
      high(d, 0.955); for (let i = 0; i < d.length; i++) d[i] *= 1.35; tail(d);
    });
    const hatOf = (sec, decay) => draw(sec, (d) => {
      const f = [3170, 4231, 5417, 6533, 7919, 9241];
      for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; for (const q of f) s += Math.sign(Math.sin(q * t * Math.PI * 2)); d[i] = (s / 6 * 0.6 + noise[(i * 2) % noise.length] * 0.7) * Math.exp(-t / decay); }
      high(d, 0.62); high(d, 0.62); tail(d);
    });
    return {
      kick, snare: snareOf(196, 0.9, 0.095, 1.4), crackle: snareOf(232, 0.6, 0.07, 1.7), ghost: snareOf(260, 0.5, 0.03, 0.3),
      hat: hatOf(0.07, 0.016), open: hatOf(0.26, 0.075), ride: hatOf(0.5, 0.14),
      shaker: draw(0.09, (d) => { for (let i = 0; i < d.length; i++) { const t = i / d.length; d[i] = noise[i] * Math.sin(t * Math.PI) ** 2 * 0.6; } high(d, 0.55); }),
      clap: draw(0.26, (d) => { for (let i = 0; i < d.length; i++) { const t = i / sr; let e = 0; for (const o of [0, 0.011, 0.021]) if (t >= o) e = Math.max(e, Math.exp(-(t - o) / (o === 0.021 ? 0.06 : 0.006))); d[i] = noise[(i + 900) % noise.length] * e; } high(d, 0.86); tail(d); }),
      crash: draw(1.9, (d) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = noise[(i * 3) % noise.length] * Math.exp(-t / 0.5) * 0.6; } high(d, 0.6); tail(d); }),
      tom: draw(0.32, (d) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; ph += ((95 + 70 * Math.exp(-t / 0.04)) / sr) * Math.PI * 2; d[i] = Math.sin(ph) * Math.exp(-t / 0.1) * 0.9; } tail(d); }),
    };
  }

  hit(name, at, vol, rate = 1, pan = 0) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.kit[name]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g);
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.drums); } else g.connect(this.drums);
    s.start(Math.max(at, this.ctx.currentTime));
  }

  duck(at, depth) {
    const g = this.pump.gain;
    g.setValueAtTime(depth, at); g.linearRampToValueAtTime(1, at + 0.13);
  }

  // ---- voices
  voice(bus, waves, freq, at, dur, vol, { attack = 0.004, hold = 0, cut = 0, cutTo = 0, q = 0.7, type = 'lowpass', send = null, sweep = 0, lfo = 0, lfoDepth = 0, slide = 0 } = {}) {
    const ctx = this.ctx, g = ctx.createGain(), end = at + dur;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
    if (hold) g.gain.setValueAtTime(vol, at + Math.max(attack, dur * hold));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    let into = g;
    if (cut) {
      const f = ctx.createBiquadFilter();
      f.type = type; f.Q.value = q; f.frequency.setValueAtTime(cut, at);
      if (cutTo) f.frequency.exponentialRampToValueAtTime(cutTo, at + (sweep || dur));
      if (lfo) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = lfo; a.gain.value = lfoDepth; o.connect(a); a.connect(f.frequency); o.start(at); o.stop(end + 0.02); }
      f.connect(g); into = f;
    }
    for (const [type2, ratio, cents, level] of waves) {
      const o = ctx.createOscillator();
      o.type = type2; o.frequency.setValueAtTime(freq * ratio, at); o.detune.value = cents;
      if (slide) o.frequency.exponentialRampToValueAtTime(freq * ratio * slide, end);
      if (level !== 1) { const v = ctx.createGain(); v.gain.value = level; o.connect(v); v.connect(into); } else o.connect(into);
      o.start(at); o.stop(end + 0.02);
    }
    g.connect(bus);
    if (send) g.connect(send);
  }

  /** Bell and electric piano: one tone bending another. */
  fm(bus, freq, at, dur, vol, ratio, depth, send) {
    const ctx = this.ctx, c = ctx.createOscillator(), m = ctx.createOscillator(), a = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = freq; m.frequency.value = freq * ratio;
    a.gain.setValueAtTime(freq * depth, at); a.gain.exponentialRampToValueAtTime(freq * 0.02, at + dur * 0.6);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    m.connect(a); a.connect(c.frequency); c.connect(g); g.connect(bus); if (send) g.connect(send);
    c.start(at); m.start(at); c.stop(at + dur + 0.02); m.stop(at + dur + 0.02);
  }

  sweep(at, dur, from, to, vol) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.95); g.gain.linearRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(this.drums); s.start(at); s.stop(at + dur + 0.05);
  }

  bassNote(kind, f, at, dur, bar, len) {
    const sub = (v) => this.voice(this.bass, [['sine', 1, 0, 1]], f, at, dur, v, { hold: 0.7, attack: 0.006 });
    if (kind === 'reese') {
      sub(0.42);
      this.voice(this.drive, [['sawtooth', 2, -16, 1], ['sawtooth', 2, 15, 1], ['sawtooth', 1, 5, 0.7]], f, at, dur, 0.17, { hold: 0.75, cut: 300 + 420 * ((bar % 4) / 3), cutTo: 520 + 700 * ((bar % 4) / 3), q: 1.2 });
    } else if (kind === 'sub') {
      this.voice(this.bass, [['sine', 1, 0, 1], ['triangle', 2, 0, 0.32]], f, at, dur, 0.5, { hold: 0.6, attack: 0.008 });
      this.voice(this.bass, [['sawtooth', 2, 0, 1]], f, at, dur * 0.7, 0.06, { cut: 700, cutTo: 200 });
    } else if (kind === 'neuro') {
      sub(0.4);
      this.voice(this.drive, [['sawtooth', 2, -22, 1], ['square', 2, 19, 0.8], ['sawtooth', 4, 7, 0.45]], f, at, dur, 0.2, { hold: 0.8, cut: 420, cutTo: 2600, q: 6, sweep: dur * 0.55 });
    } else if (kind === 'wobble') {
      sub(0.38);
      const rate = [2, 3, 4, 6][bar % 4] / (len * 4);
      this.voice(this.drive, [['sawtooth', 2, -9, 1], ['square', 1, 8, 0.8]], f, at, dur, 0.22, { hold: 0.85, cut: 900, q: 7, lfo: rate, lfoDepth: 720 });
    } else if (kind === 'eight') {
      this.voice(this.bass, [['sine', 1, 0, 1], ['sine', 2, 0, 0.25]], f, at, dur * 1.25, 0.6, { attack: 0.004, hold: 0.3, slide: 0.97 });
      this.voice(this.drive, [['triangle', 2, 0, 1]], f, at, dur * 0.6, 0.12, { cut: 1100, cutTo: 260 });
    } else this.voice(this.bass, [['square', 2, 0, 1]], f, at, dur * 0.92, 0.15, { hold: 0.9, cut: 2400 });
  }

  note(kind, bus, f, at, dur, vol) {
    const send = this.echo;
    switch (kind) {
      case 'super': this.voice(bus, [['sawtooth', 1, -13, 1], ['sawtooth', 1, 0, 1], ['sawtooth', 1, 14, 1], ['square', 0.5, 0, 0.5]], f, at, dur, vol * 0.5, { attack: 0.012, hold: 0.6, cut: 4200, cutTo: 2200, send }); break;
      case 'pluck': this.voice(bus, [['sawtooth', 1, -6, 1], ['sawtooth', 1, 7, 1]], f, at, 0.24, vol * 0.6, { cut: 4200, cutTo: 420, q: 3, sweep: 0.13, send }); break;
      case 'bell': this.fm(bus, f, at, Math.max(0.5, dur), vol, 3.5, 1.6, send); break;
      case 'ep': this.fm(bus, f, at, Math.max(0.45, dur), vol * 0.8, 1, 1.3, this.room); break;
      case 'piano': this.voice(bus, [['triangle', 1, 0, 1], ['sawtooth', 1, 4, 0.4]], f, at, 0.32, vol * 0.8, { cut: 5200, cutTo: 900, send: this.room }); break;
      case 'stab': this.voice(bus, [['sawtooth', 1, -11, 1], ['sawtooth', 1, 11, 1]], f, at, 0.2, vol * 0.62, { cut: 3000, cutTo: 700, q: 2, send }); break;
      case 'flute': this.voice(bus, [['triangle', 1, 0, 1], ['sine', 2, 0, 0.3], ['sine', 1, 9, 0.6]], f, at, dur, vol * 1.1, { attack: 0.03, hold: 0.65, send }); break;
      case 'square': this.voice(bus, [['square', 1, -5, 1], ['square', 1.005, 6, 0.8]], f, at, dur, vol * 0.42, { hold: 0.5, cut: 3200, cutTo: 1100, q: 2, send }); break;
      default: this.voice(bus, [['square', 1, 0, 1]], f, at, dur * 0.9, vol * 0.42, { hold: 0.8, send });
    }
  }

  pad(kind, notes, at, dur) {
    if (kind === 'none') return;
    const S = { saw: [['sawtooth', -10, 10], 0.028, 1300, 2400], warm: [['triangle', -7, 8], 0.05, 1800, 1200], dark: [['sawtooth', -18, 16], 0.03, 420, 800] }[kind];
    for (const f of notes) this.voice(this.pads, [[S[0][0], 1, S[0][1], 1], [S[0][0], 1, S[0][2], 1]], f, at, dur, S[1], { attack: 0.22, hold: 0.7, cut: S[2], cutTo: S[3], send: this.room });
  }

  // ---- the player
  /** list: song ids in playing order. Asking for the same list again (a retry) leaves the music alone. */
  play(list, { tempo = 1, loop = false } = {}) {
    const key = list.join();
    this.tempo = tempo; this.loop = loop;
    if (this.song && this.key === key) return;
    // the same first song from another list: carry on playing it
    if (this.song?.id === list[0]) { this.key = key; this.list = list; return; }
    this.key = key; this.list = list;
    this.start(list[0]);
  }

  start(id) {
    this.song = ALL_SONGS.find((s) => s.id === id) || ALL_SONGS[0];
    this.step = 0;
    this.next = this.ctx.currentTime + 0.06;
    const beat = 60 / (this.song.bpm * (this.tempo || 1));
    this.delay.delayTime.setTargetAtTime(Math.min(0.95, beat * 0.75), this.ctx.currentTime, 0.02);
    this.onSong?.(this.song);
  }

  skip() {
    if (!this.song) return;
    const i = this.list.indexOf(this.song.id);
    // past the mode's own list, wander through all of them
    const all = ALL_SONGS.map((s) => s.id), at = all.indexOf(this.song.id);
    this.start(i >= 0 && i + 1 < this.list.length ? this.list[i + 1] : all[(at + 1) % all.length]);
  }

  stop() { this.song = null; this.key = null; }

  schedule(until) {
    if (!this.song) return;
    if (this.next < this.ctx.currentTime - 0.2) this.next = this.ctx.currentTime + 0.02;
    while (this.next < until) {
      const len = 60 / (this.song.bpm * (this.tempo || 1)) / 4;
      this.playStep(this.step++, this.next, len);
      this.next += len;
      // a looped song goes round for ever; the originals are built to
      if (this.step >= (this.song.classic ? 64 : TOTAL) * 16 && !(this.loop && this.song.classic)) this.skip2();
    }
  }

  /** End of a song: straight into the next one, on the beat. */
  skip2() { const at = this.next; this.skip(); this.next = at; }

  playStep(step, at, len) {
    const S = this.song, bar = Math.floor(step / 16), s = step % 16;
    if (S.classic) { this.classic.playStep(S, step, at, len); return; }
    let part = 'a', inPart = bar, bars = 16;
    for (const [name, n] of FORM) { if (inPart < n) { part = name; bars = n; break; } inPart -= n; }
    const two = inPart % 2, s32 = s + two * 16, last = inPart === bars - 1, main = 'aba2b2'.includes(part) && part !== 'in';
    const isB = part[0] === 'b' && part !== 'break' && part !== 'build', big = part === 'b2' || part === 'a2';
    const swing = s % 2 ? len * (S.brk ? 0.14 : 0.06) : 0, t = at + swing;
    const chords = isB ? S.b : S.a, chord = chords[Math.floor(inPart / 2) % 4];
    const f = (deg, oct = 0) => { const k = S.scale.length, d = ((deg % k) + k) % k; return NOTE(S.root + 24 + oct * 12 + S.scale[d] + 12 * Math.floor(deg / k)); };
    const line = (str) => (str.includes('|') ? str.split('|')[two][s] : str[s]);
    const vol = { X: 1, x: 0.72, o: 0.26 };

    // ---- drums
    const fill = last && main && s >= 8;
    if (main || part === 'in' || part === 'out') {
      const k = line(S.kick), n = line(S.snare), h = line(S.hat);
      const quiet = part === 'in' && inPart === 0;
      if (k !== '.' && !quiet && !(fill && s > 10)) { this.hit('kick', t, 0.72 * vol[k]); this.duck(t, 0.5); }
      if (n !== '.' && !quiet) {
        if (n === 'o') this.hit('ghost', t, 0.3, 1 + (s % 3) * 0.06);
        else { this.hit(S.brk ? 'crackle' : 'snare', t, 0.92 * vol[n], S.brk && two ? 0.97 : 1); if (S.clap || big) this.hit('clap', t, 0.36); this.duck(t, 0.62); }
      }
      if (h !== '.') this.hit('hat', t, (s % 4 === 0 ? 0.62 : 0.44) * vol[h], 1 + ((step * 7) % 5) * 0.012, s % 8 === 2 ? -0.25 : s % 8 === 6 ? 0.25 : 0);
      if (main && s % 8 === 2 && inPart >= 4) this.hit('open', t, 0.34, 1, 0.15);
      if (S.shaker || big) this.hit('shaker', t, s % 4 === 2 ? 0.34 : 0.17, 1.1, -0.3);
      if (isB && S.ride && line(S.ride) !== '.') this.hit('ride', t, 0.3, 1, 0.3);
      if (fill) {
        // a different way out of every section
        const kind = (bar >> 3) % 3;
        if (kind === 0 && s % 2 === 0) this.hit('snare', t, 0.35 + (s - 8) * 0.05, 1 + (s - 8) * 0.02);
        if (kind === 1) this.hit('tom', t, 0.5, 1.7 - (s - 8) * 0.12, (s - 11) / 8);
        if (kind === 2 && [8, 9, 11, 12, 14, 15].includes(s)) this.hit('crackle', t, 0.5, 0.9 + ((s * 5) % 4) * 0.07);
      }
      if (s === 0 && inPart === 0) this.hit('crash', t, 0.34);
      if (s === 0 && inPart === 8) this.hit('crash', t, 0.2, 1.15);
    } else if (part === 'break') {
      if (s % 4 === 2) this.hit('hat', t, 0.14);
      if (inPart >= 4 && s % 2 === 0) this.hit('shaker', t, 0.12);
      if (inPart >= 4 && s === 12) this.hit('clap', t, 0.2);
    } else if (part === 'build') {
      // the roll gets twice as quick, and a riser climbs into the drop
      if (inPart === 0 && s === 0) this.sweep(t, len * 64, 300, 7000, 0.2);
      const every = [4, 4, 2, 1][inPart];
      if (s % every === 0 && !(last && s >= 12)) this.hit('snare', t, 0.22 + 0.13 * inPart + s * 0.006, 1 + (inPart * 16 + s) * 0.006);
      if (s % 8 === 0 && inPart < 3) this.hit('kick', t, 0.6);
    }

    // ---- bass
    if (main || part === 'out') {
      const root = chord[0];
      for (const [when, deg, dur] of isB ? S.bass.b : S.bass.a) if (when === s32) this.bassNote(S.bass.kind, f(root + deg, -2 + (root > 4 ? -1 : 0)), t, len * dur * 0.98, bar, len);
    } else if (part === 'break' && s32 === 0) this.voice(this.bass, [['sine', 1, 0, 1]], f(chord[0], -2 + (chord[0] > 4 ? -1 : 0)), t, len * 30, 0.32, { hold: 0.7, attack: 0.03 });

    // ---- chords
    if (s === 0 && two === 0 && part !== 'in') {
      const soft = part === 'break' || part === 'build';
      this.pad(soft && S.pad === 'none' ? 'warm' : S.pad, chord.map((d) => f(d, 0)), t, len * 31);
    }
    const K = S.keys, wide = Math.max(...K.steps) > 15, ki = K.steps.indexOf(wide ? s32 : s);
    if (ki >= 0 && part !== 'in' && !(part === 'a' && inPart < 4)) {
      const vol2 = part === 'break' || part === 'build' ? 0.12 : 0.1;
      if (K.chord) for (const d of chord) this.note(K.kind, this.keys, f(d, 1), t, len * 3, vol2 * 0.62);
      else this.note(K.kind, this.keys, f(chord[K.order[ki] % chord.length], 1), t, len * 1.8, vol2);
    }

    // ---- lead: over part B, the breakdown, and whenever the car is flying
    if (isB || part === 'break' || this.flying || (part === 'a2' && inPart >= 8)) {
      const s64 = s + (inPart % 4) * 16;
      for (const [when, deg, dur] of S.lead.notes) if (when === s64) this.note(S.lead.kind, this.lead, f(deg - 7 + (part === 'b2' && inPart >= 8 && S.lead.kind !== 'super' ? 7 : 0), 1), t, len * dur * 0.96, 0.11);
    }
  }
}
