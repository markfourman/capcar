// The original soundtrack, note for note: one song per world. It is the default.
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export const CLASSICS = [
  {
    id: 'c-sky', name: 'First Flight', bpm: 172, classic: true,
    // Am9, Fmaj7, Cmaj7, G6: two bars each
    chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64, 69], [55, 59, 60, 64, 67], [55, 59, 62, 64, 71]],
    roots: [33, 29, 36, 31],
    kick: [0, 10], snare: [4, 12], ghost: [7, 15], hat: [0, 2, 4, 6, 8, 10, 11, 12, 14],
    bass: [[0, 5], [7, 2], [10, 4]], bassType: 'sine',
    keys: [[0, 2], [3, 3], [6, 1], [10, 4], [12, 2]], keysType: 'triangle',
    lead: [76, null, 74, null, 72, null, 71, 72, null, null, 69, null, 71, null, 72, 74],
  },
  {
    id: 'c-ocean', name: 'Deep Blue', bpm: 140, classic: true,
    // Dm9, Bbmaj7, Gm9, A7
    chords: [[50, 53, 57, 60, 64], [46, 50, 53, 57, 62], [43, 46, 50, 53, 57], [45, 49, 52, 55, 61]],
    roots: [26, 34, 31, 33],
    kick: [0, 3, 10], snare: [4, 12], ghost: [7, 9, 15], hat: [0, 2, 3, 6, 8, 10, 11, 14],
    bass: [[0, 7], [8, 3], [11, 3]], bassType: 'sine',
    keys: [[2, 4], [5, 2], [8, 3], [11, 1], [14, 2]], keysType: 'sine',
    lead: [74, null, null, 77, null, 76, null, 72, null, null, 69, null, 72, null, 74, null],
  },
  {
    id: 'c-space', name: 'Far Side', bpm: 174, classic: true, thin: true,
    // Em, C, Am, B
    chords: [[52, 55, 59, 64, 67], [48, 52, 55, 59, 64], [45, 52, 57, 60, 64], [47, 51, 54, 59, 63]],
    roots: [28, 36, 33, 35],
    kick: [0, 10, 11], snare: [4, 12], ghost: [14], hat: [2, 6, 8, 10, 14],
    bass: [[0, 6], [6, 4], [11, 5]], bassType: 'reese',
    keys: [[0, 0], [1, 2], [2, 4], [3, 1], [4, 3], [5, 0], [6, 2], [7, 4], [8, 1], [9, 3], [10, 0], [11, 2], [12, 4], [13, 1], [14, 3], [15, 2]], keysType: 'square',
    lead: [76, null, null, null, 79, null, null, 78, null, null, 71, null, null, null, 74, null],
  },
];

export class Classic {
  /** voices: { tone, hiss } shared with the sound effects. */
  constructor(ctx, out, noise, voices) {
    this.tone = voices.tone; this.hiss = voices.hiss;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 6500; this.filter.Q.value = 0.6;
    const level = g(1.75);   // as loud as the newer songs
    this.filter.connect(level); level.connect(out);
    this.drums = g(1); this.bass = g(1); this.pads = g(1); this.keys = g(1); this.lead = g(0.8);
    for (const b of [this.drums, this.bass, this.pads, this.keys, this.lead]) b.connect(this.filter);
    const echo = ctx.createDelay(1), back = g(0.34);
    echo.delayTime.value = 0.26; echo.connect(back); back.connect(echo); echo.connect(this.filter);
    this.echo = g(0.35); this.echo.connect(echo);
    const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate), src = noise.getChannelData(0);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = src[(i * (c ? 1 : 3) + c * 977) % src.length] * Math.pow(1 - i / len, 3); }
    const room = ctx.createConvolver(), wet = g(0.22);
    room.buffer = ir; room.connect(wet); wet.connect(this.filter);
    this.room = g(1); this.room.connect(room);
  }

  /** In the air the drums drop out and the melody comes forward. */
  mood(flying, boost, t) {
    if (flying !== this.flying) {
      this.drums.gain.setTargetAtTime(flying ? 0 : 1, t, flying ? 0.09 : 0.004);
      this.lead.gain.setTargetAtTime(flying ? 1.7 : 0.8, t, 0.1);
      this.pads.gain.setTargetAtTime(flying ? 1.7 : 1, t, 0.15);
      this.flying = flying;
    }
    this.filter.frequency.setTargetAtTime(boost || flying ? 17000 : 6500, t, 0.15);
  }

  playStep(S, step, at, len) {
    const s = step % 16, bar = Math.floor(step / 16), chordIndex = Math.floor(bar / 2) % 4;
    const chord = S.chords[chordIndex], root = S.roots[chordIndex];
    const part = bar % 32;                 // 0-7 opening, 8-23 full, 24-31 with melody and breakdown
    const full = part >= 4, breakdown = part >= 24 && part < 28;

    if (s === 0 && bar % 2 === 0) {
      for (const [i, n] of chord.slice(0, 4).entries()) {
        for (const d of [-9, 9]) this.tone(this.pads, 'sawtooth', NOTE(n), at, len * 31, 0.022, { attack: 0.18, cutoff: S.thin ? 900 : 1500, detune: d + i, send: this.room });
      }
    }
    if (!breakdown) {
      if (S.kick.includes(s)) this.tone(this.drums, 'sine', 150, at, 0.16, 0.75, { slide: 44, attack: 0.002 });
      if (S.snare.includes(s)) {
        this.tone(this.drums, 'triangle', 210, at, 0.11, 0.28, { slide: 150 });
        this.hiss(this.drums, at, 0.15, 0.3, { type: 'bandpass', freq: 2100, q: 0.6 });
      }
      if (full && S.ghost.includes(s) && bar % 2 === 1) this.hiss(this.drums, at, 0.06, 0.09, { type: 'bandpass', freq: 2500 });
      if (S.hat.includes(s)) this.hiss(this.drums, at, s % 4 === 2 ? 0.07 : 0.035, s % 4 === 2 ? 0.11 : 0.07, { freq: 8200 });
      if (s === 0 && bar % 8 === 0) this.hiss(this.drums, at, 1.1, 0.13, { freq: 4500 });
    } else if (s % 4 === 0) this.hiss(this.drums, at, 0.05, 0.05, { freq: 9000 });

    for (const [when, steps] of S.bass) {
      if (s !== when) continue;
      const f = NOTE(root + (when === 10 && bar % 2 ? 12 : 0));
      if (S.bassType === 'reese') {
        for (const d of [-14, 14]) this.tone(this.bass, 'sawtooth', f * 2, at, len * steps, 0.12, { detune: d, cutoff: 380 + 260 * ((bar % 4) / 3) });
        this.tone(this.bass, 'sine', f, at, len * steps, 0.32);
      } else {
        this.tone(this.bass, 'sine', f * 2, at, len * steps, 0.36, { slide: f * 2 * (when === 11 ? 0.94 : 1) });
        this.tone(this.bass, 'sawtooth', f * 2, at, len * steps * 0.8, 0.06, { cutoff: 320 });
      }
    }

    for (const [when, note] of S.keys) {
      if (s !== when || (!full && when % 2)) continue;
      const f = NOTE(chord[(note + (bar % 4 === 3 ? 1 : 0)) % chord.length] + 12);
      this.tone(this.keys, S.keysType, f, at, S.thin ? len * 1.6 : len * 4, S.thin ? 0.032 : 0.11, { send: this.echo, cutoff: S.thin ? 2600 : 0 });
      if (!S.thin) this.tone(this.keys, 'sine', f * 2, at, len * 2, 0.03);
    }

    // the melody only takes the front when you fly
    const m = S.lead[s];
    if (m && (part >= 8 || this.flying) && bar % 2 === 0) {
      this.tone(this.lead, 'sawtooth', NOTE(m + (bar % 4 === 2 ? -2 : 0)), at, len * 3.4, 0.05, { cutoff: 3200, send: this.echo, attack: 0.02 });
      this.tone(this.lead, 'square', NOTE(m - 12), at, len * 3, 0.025, { cutoff: 1800, send: this.room });
    }
  }
}
