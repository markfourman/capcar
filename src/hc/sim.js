// Puzzle courses: a free-driving car, blocks and hazards, 120 steps a second.
// Pure maths with no graphics, so a solver can prove every course can be finished.
// Ground plane is (x = right, f = forward); y is height.

export const STEP = 1 / 120;
export const HC = {
  speed: 24, accel: 60, brake: 75,       // m/s and m/s²
  crawl: 9,                              // Brake cannot take the car below this (Assist can stop)
  loopMin: 18,                           // slower than this and the car falls out of a loop
  airAccel: 25, airBrake: 40, airMin: 9, // holding Brake in the air shortens a jump
  turn: 3.1, airTurn: 2.5,               // radians a second at full lock
  gravity: 40, jump: 13.5, cut: 5,       // letting go early caps the climb at `cut`
  coyote: 0.13, coyoteAssist: 0.2, buffer: 0.17,
  kickOut: 13, kickUp: 14, wallMin: 9, wallSlip: 0.12, wallMaxFall: 3,
  pad: 20, boost: 34, boostTime: 0.9,
  radius: 0.8, tall: 1.2,
  lift: 95, liftMax: 11,                 // how hard a fan pushes up, and the fastest it can lift
  grace: 0.55,                           // how far past an edge the car still counts as on it
  lip: 0.3,                              // how far below a ledge the car still climbs onto it
};

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => x * x * (3 - 2 * x);
const shape = (u) => u * (0.4 + 0.6 * Math.abs(u));

/** Ping-pong position from 0 to 1 with a rest at each end. */
export function swing(move, t) {
  const hold = move.hold ?? 0.15, span = 0.5 - hold;
  let u = (t / move.period + (move.phase || 0)) % 1;
  if (u < 0) u += 1;
  if (u < hold) return 0;
  if (u < 0.5) return smooth((u - hold) / span);
  if (u < 0.5 + hold) return 1;
  return 1 - smooth((u - 0.5 - hold) / span);
}

/** Everything that moves on a rail rests at each end, then travels: speeds up, holds, slows down. Like a machine, not a wobble. */
const travel = (x) => { const a = 0.22, top = 1 / (1 - a); return x < a ? (top * x * x) / (2 * a) : x > 1 - a ? 1 - (top * (1 - x) ** 2) / (2 * a) : top * (x - a / 2); };
export function shuttle(move, t) {
  const hold = move.hold ?? 0.12, span = 0.5 - hold;
  let u = (t / move.period + (move.phase || 0)) % 1;
  if (u < 0) u += 1;
  if (u < hold) return 0;
  if (u < 0.5) return travel((u - hold) / span);
  if (u < 0.5 + hold) return 1;
  return 1 - travel((u - 0.5 - hold) / span);
}

export function offsetAt(move, t, out) {
  if (!move) { out.x = out.y = out.f = 0; return out; }
  const k = move.rail ? shuttle(move, t) : swing(move, t);
  out.x = (move.x || 0) * k; out.y = (move.y || 0) * k; out.f = (move.f || 0) * k;
  return out;
}

/** Crusher: how far above the floor its underside is. It waits, slams, rests and lifts. */
export function crusherHeight(c, t) {
  let u = (t / c.period + c.phase) % 1;
  if (u < 0) u += 1;
  if (u < 0.5) return c.lift;                                  // open
  if (u < 0.56) return c.lift * (1 - (u - 0.5) / 0.06);        // slam
  if (u < 0.74) return 0;                                      // shut
  return c.lift * smooth((u - 0.74) / 0.26);                   // lift
}

/** Pop-up spikes: 0 flat, 1 fully out. They peek first (`warn`), then shoot up. */
export function popHeight(h, t) {
  let u = (t / h.period + h.phase) % 1;
  if (u < 0) u += 1;
  if (u < 0.34) return 0;
  if (u < 0.6) return 0.12;                             // peeking: about to go
  if (u < 0.63) return 0.12 + 0.88 * ((u - 0.6) / 0.03);
  if (u < 0.92) return 1;
  return 1 - (u - 0.92) / 0.08;
}

/** Lasers: 0 off, between 0 and 1 charging up, 1 firing. */
export function laserPower(l, t) {
  let u = (t / l.period + l.phase) % 1;
  if (u < 0) u += 1;
  if (u < 0.32) return 0;
  if (u < 0.6) return 0.05 + 0.9 * ((u - 0.32) / 0.28);
  return 1;
}

/** Wrecking ball: swings side to side under a gantry like a real weight. */
export function ballAt(b, t, out) {
  const a = b.swing * Math.sin((t / b.period + b.phase) * Math.PI * 2);
  out.a = a; out.x = b.x + Math.sin(a) * b.len; out.y = b.y + b.r + 0.25 + b.len * (1 - Math.cos(a)); out.f = b.f;
  return out;
}

export const sweeperAngle = (w, t) => w.phase * Math.PI * 2 + (t / w.period) * Math.PI * 2;

/** 1 at the wide mouth of a loop, 0 once it has narrowed: the car is gathered to the middle. */
export const loopFlare = (k) => 1 - smooth(clamp(k / 0.14, 0, 1));

/** How fast (metres per whole loop) and which way the track runs at k. */
export function loopSlope(l, k, out = {}) {
  const a = k * Math.PI * 2, round = Math.PI * 2 * l.r;
  out.f = round * Math.cos(a) + l.len * (1 + Math.cos(a)); out.y = round * Math.sin(a); out.x = l.shift * 6 * k * (1 - k);
  out.len = Math.hypot(out.f, out.y, out.x);
  return out;
}

/** Where the car is, k of the way (0 to 1) round a loop. lx: how far off the middle line it drove in. */
export function loopPoint(l, k, lx, out) {
  const a = k * Math.PI * 2;
  out.x = l.x + lx * loopFlare(k) + l.shift * smooth(k);
  // the stretch is all in the way in and out, so the top stays properly round
  out.f = l.f + (l.r + l.len / (Math.PI * 2)) * Math.sin(a) + l.len * k;
  out.y = l.y + l.r * (1 - Math.cos(a));
  return out;
}

export const emptyInput = () => ({ steer: 0, drift: false, jumpHeld: false, jumpPressed: false });

const A = { x: 0, y: 0, f: 0 }, B = { x: 0, y: 0, f: 0 };

export class Course {
  /** pad: extra margin on hazards, used by tests to prove there is slack for a human. */
  constructor(level, { pad = 0, assist = false } = {}) {
    this.level = level;
    // Assist: smaller hazards and a longer grace after an edge
    this.pad = assist ? -0.15 : pad;
    this.coyote = assist ? HC.coyoteAssist : HC.coyote;
    this.crawl = assist ? 0 : HC.crawl;
    this.reset();
  }

  reset() {
    const s = this.level.start;
    this.t = 0;
    this.events = [];
    this.gone = {};    // crumbling tiles: id -> time first touched
    this.car = {
      x: s.x, y: s.y, f: s.f, yaw: s.yaw || 0, v: 0, vy: 0, u: 0, mode: 'ground', on: -1,
      coyote: 0, buffer: 0, cut: false, airT: 0, boostT: 0, noSteer: 0, wall: -1, nx: 0, nf: 0,
      wallCoyote: 0, noGrab: -1, noGrabT: 0, padHit: -1, why: '', deadT: 0,
      flip: 0, keys: 0, loop: -1, th: 0, lx: 0,   // swap colour, switches pressed, loop progress
    };
    this.prev = { ...this.car };
  }

  clone() {
    const c = Object.create(Course.prototype);
    c.level = this.level; c.pad = this.pad; c.coyote = this.coyote; c.crawl = this.crawl; c.t = this.t; c.events = [];
    c.gone = this.gone;   // copied only when it changes
    c.car = { ...this.car };
    c.prev = { ...this.car };   // its own copy: entering a loop compares where the car was with where it is
    return c;
  }

  emit(type, data) { this.events.push({ type, ...data }); }

  solidOn(s) {
    switch (s.kind) {
      case 'crumble': { const at = this.gone[s.id]; return at === undefined || this.t - at <= s.delay; }
      case 'swap': return this.car.flip === s.phase;                 // red and blue take turns
      case 'gate': return (this.car.keys & s.bit) === 0;             // a switch drops it
      case 'bridge': return (this.car.keys & s.bit) !== 0;           // a switch raises it
      default: return true;
    }
  }

  /** Highest block top under a point, no higher than `max`. */
  groundBelow(x, f, max, grace = HC.grace) {
    let best = -Infinity, hit = null;
    for (const s of this.level.solids) {
      offsetAt(s.move, this.t, A);
      const top = s.y1 + A.y;
      if (top > max || top <= best) continue;
      if (x < s.x0 + A.x - grace || x > s.x1 + A.x + grace || f < s.f0 + A.f - grace || f > s.f1 + A.f + grace) continue;
      if (!this.solidOn(s)) continue;
      best = top; hit = s;
    }
    return hit ? { y: best, solid: hit } : null;
  }

  step(input) {
    const c = this.car, dt = STEP;
    Object.assign(this.prev, c);
    if (c.mode === 'dead' || c.mode === 'won') { c.deadT += dt; return; }
    const before = this.t;
    this.t += dt;
    const level = this.level, braking = !!input.drift;
    if (c.mode === 'loop') { this.looping(dt); return; }

    // ride a moving block
    if (c.mode === 'ground' && c.on >= 0) {
      const s = level.solids[c.on];
      if (s.move) {
        offsetAt(s.move, before, A); offsetAt(s.move, this.t, B);
        c.x += B.x - A.x; c.f += B.f - A.f; c.y += B.y - A.y;
      }
    }

    // steering
    c.u += (clamp(input.steer, -1, 1) - c.u) * (1 - Math.exp(-dt / 0.035));
    if (input.steer === 0 && Math.abs(c.u) < 0.05) c.u = 0;
    if (c.noSteer > 0) c.noSteer -= dt;
    else if (c.mode !== 'wall') c.yaw += shape(c.u) * (c.mode === 'ground' ? HC.turn : HC.airTurn) * dt;

    // speed
    if (c.boostT > 0) c.boostT -= dt;
    if (c.mode === 'ground') {
      const goal = braking ? this.crawl : c.boostT > 0 ? HC.boost : HC.speed;
      if (c.v < goal) c.v = Math.min(goal, c.v + HC.accel * dt);
      else c.v = Math.max(goal, c.v - (braking ? HC.brake : 24) * dt);
    } else if (c.mode === 'air') {
      if (braking) c.v = Math.max(Math.min(c.v, HC.airMin), c.v - HC.airBrake * dt);
      else if (c.v < HC.speed) c.v = Math.min(HC.speed, c.v + HC.airAccel * dt);
    }

    c.x += Math.sin(c.yaw) * c.v * dt;
    c.f += Math.cos(c.yaw) * c.v * dt;

    this.sides();
    this.jumping(input, dt);
    this.vertical(dt);
    this.pads();
    this.switches();
    this.loopEntry();
    if (c.on >= 0 && c.mode === 'ground') {
      const s = level.solids[c.on];
      if (s.kind === 'crumble' && this.gone[s.id] === undefined) {
        this.gone = { ...this.gone, [s.id]: this.t };
        this.emit('crack', { id: s.id });
      }
    }
    this.hazards();
  }

  /** Blocks push the car out sideways. In the air, a ride wall catches it. */
  sides() {
    const c = this.car, R = HC.radius;
    let touching = false;
    for (const s of this.level.solids) {
      offsetAt(s.move, this.t, A);
      if (c.y + HC.lip >= s.y1 + A.y || c.y + HC.tall <= s.y0 + A.y) continue;
      const x0 = s.x0 + A.x, x1 = s.x1 + A.x, f0 = s.f0 + A.f, f1 = s.f1 + A.f;
      const reach = c.mode === 'wall' && c.wall === s.id ? R + 0.05 : R;
      const dx = c.x - clamp(c.x, x0, x1), df = c.f - clamp(c.f, f0, f1);
      const d2 = dx * dx + df * df;
      if (d2 > reach * reach || !this.solidOn(s)) continue;
      let nx, nf, push;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        nx = dx / d; nf = df / d; push = R - d;
      } else {
        const l = c.x - x0, r = x1 - c.x, b = c.f - f0, t = f1 - c.f, m = Math.min(l, r, b, t);
        nx = m === l ? -1 : m === r ? 1 : 0;
        nf = m === b ? -1 : m === t ? 1 : 0;
        push = m + R;
      }
      if (push > 0) { c.x += nx * push; c.f += nf * push; }
      let vx = Math.sin(c.yaw) * c.v, vf = Math.cos(c.yaw) * c.v;
      const into = vx * nx + vf * nf;
      vx -= Math.min(0, into) * nx; vf -= Math.min(0, into) * nf;
      const along = Math.hypot(vx, vf);
      if (c.mode === 'wall' && c.wall === s.id) { touching = true; continue; }
      if (s.kind === 'wall' && c.mode === 'air' && along >= HC.wallMin && !(c.noGrab === s.id && c.noGrabT > 0) && (nx === 0 || nf === 0)) {
        c.mode = 'wall'; c.wall = s.id; c.nx = nx; c.nf = nf; c.cut = false; c.on = -1;
        c.yaw = Math.atan2(vx, vf); c.v = Math.max(along, 18); c.vy = clamp(c.vy, -1, 8);
        touching = true;
        this.emit('grab');
      } else if (into < 0) {
        // slide along the face; only the speed that still points the car's way is kept
        c.v = Math.max(0, vx * Math.sin(c.yaw) + vf * Math.cos(c.yaw));
      }
    }
    if (c.mode === 'wall' && !touching) { c.mode = 'air'; c.wallCoyote = this.coyote; }
  }

  jumping(input, dt) {
    const c = this.car;
    if (input.jumpPressed) c.buffer = HC.buffer;
    else if (c.buffer > 0) c.buffer -= dt;
    if (c.noGrabT > 0) c.noGrabT -= dt;
    if (c.buffer > 0) {
      if (c.mode === 'ground' || (c.mode === 'air' && c.coyote > 0)) this.leap(HC.jump, true, 'jump');
      else if (c.mode === 'wall' || (c.mode === 'air' && c.wallCoyote > 0)) this.kick();
    }
    if (c.mode === 'air') { c.coyote -= dt; c.wallCoyote -= dt; }
    if (c.cut && c.vy > HC.cut && !input.jumpHeld) { c.vy = HC.cut; c.cut = false; }
  }

  leap(up, cut, type) {
    const c = this.car;
    c.mode = 'air'; c.vy = up; c.cut = cut; c.airT = 0; c.coyote = 0; c.buffer = 0; c.wallCoyote = 0; c.on = -1;
    if (type !== 'pad') c.flip ^= 1;   // every jump swaps the red and blue blocks
    this.emit(type);
  }

  kick() {
    const c = this.car;
    const vx = Math.sin(c.yaw) * c.v + c.nx * HC.kickOut, vf = Math.cos(c.yaw) * c.v + c.nf * HC.kickOut;
    c.v = Math.min(27, Math.hypot(vx, vf));
    c.yaw = Math.atan2(vx, vf);
    c.noSteer = 0.14; c.noGrab = c.wall; c.noGrabT = 0.3;
    this.leap(HC.kickUp, true, 'kick');
  }

  vertical(dt) {
    const c = this.car;
    if (c.mode === 'ground') {
      const g = this.groundBelow(c.x, c.f, c.y + HC.lip);
      if (g && g.y >= c.y - 0.35) { c.y = g.y; c.on = g.solid.id; return; }
      c.mode = 'air'; c.vy = 0; c.on = -1; c.coyote = this.coyote; c.airT = 0; c.cut = false;
      return;
    }
    const y0 = c.y;
    if (c.mode === 'wall') {
      c.vy = c.vy > 0 ? c.vy - HC.gravity * dt : Math.max(-HC.wallMaxFall, c.vy - HC.gravity * HC.wallSlip * dt);
      c.y += c.vy * dt;
    } else {
      const fan = this.fanAt(c);
      if (fan) {
        c.vy = Math.min(HC.liftMax, c.vy + (HC.lift - HC.gravity) * dt * (c.y > fan.y + fan.h - 2 ? 0.45 : 1));
        c.y += c.vy * dt; c.cut = false;
      } else {
        c.y += c.vy * dt - 0.5 * HC.gravity * dt * dt;
        c.vy -= HC.gravity * dt;
      }
      c.airT += dt;
    }
    if (c.vy <= 0) {
      const g = this.groundBelow(c.x, c.f, y0 + HC.lip);
      if (g && c.y <= g.y) {
        const impact = -c.vy;
        c.y = g.y; c.vy = 0; c.mode = 'ground'; c.on = g.solid.id; c.cut = false; c.noGrab = -1;
        this.emit('land', { impact, airT: c.airT });
        if (c.buffer > 0) this.leap(HC.jump, true, 'jump');
      }
    }
  }

  /** The column of rising air the car is in, if any. */
  fanAt(c) {
    for (const w of this.level.fans) if (c.x > w.x0 && c.x < w.x1 && c.f > w.f0 && c.f < w.f1 && c.y > w.y && c.y < w.y + w.h) return w;
    return null;
  }

  pads() {
    const c = this.car;
    let on = -1;
    if (c.mode === 'ground') {
      for (const p of this.level.pads) {
        if (c.x < p.x0 || c.x > p.x1 || c.f < p.f0 || c.f > p.f1 || Math.abs(c.y - p.y) > 0.3) continue;
        on = p.id;
        if (c.padHit === p.id) break;
        if (p.kind === 'jump') this.leap(HC.pad, false, 'pad');
        else { c.boostT = HC.boostTime; c.v = Math.max(c.v, HC.boost); this.emit('boost'); }
        break;
      }
    }
    c.padHit = on >= 0 ? on : c.mode === 'ground' ? -1 : c.padHit;
  }

  switches() {
    const c = this.car;
    if (c.mode !== 'ground') return;
    for (const b of this.level.buttons) {
      if (c.keys & b.bit || c.x < b.x0 || c.x > b.x1 || c.f < b.f0 || c.f > b.f1 || Math.abs(c.y - b.y) > 0.3) continue;
      c.keys |= b.bit;
      this.emit('switch', { bit: b.bit });
    }
  }

  /** Driving forward into the mouth of a loop puts the car on its rails. */
  loopEntry() {
    const c = this.car;
    if (Math.cos(c.yaw) < 0.75) return;
    if (c.mode === 'air') { this.loopCatch(); return; }
    if (c.mode !== 'ground') return;
    for (const l of this.level.loops) {
      if (!(this.prev.f < l.f && c.f >= l.f) || Math.abs(c.x - l.x) > l.w + 1.1 || Math.abs(c.y - l.y) > 0.6) continue;
      c.mode = 'loop'; c.loop = l.id; c.th = 0; c.lx = c.x - l.x; c.on = -1; c.vy = 0; c.buffer = 0;
      this.emit('loop');
    }
  }

  /** A car that jumps into the mouth lands on the way in and carries on round. */
  loopCatch() {
    const c = this.car;
    for (const l of this.level.loops) {
      if (c.f <= l.f || c.f > l.f + l.r + l.len * 0.3 || c.y < l.y - 1 || c.y > l.y + l.r) continue;
      let lo = 0, hi = 0.16;
      for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (loopPoint(l, m, 0, A).f < c.f) lo = m; else hi = m; }
      const k = loopPoint(l, lo, 0, A) && lo, wide = 1.4 + (l.w - 0.3) * loopFlare(k);
      if (k > 0.159 || c.y > A.y || c.y < A.y - 1 || Math.abs(c.x - A.x) > wide) continue;
      c.lx = clamp((c.x - A.x) / Math.max(0.35, loopFlare(k)), -l.w - 1.1, l.w + 1.1);
      c.mode = 'loop'; c.loop = l.id; c.th = k * Math.PI * 2; c.on = -1; c.vy = 0; c.buffer = 0; c.cut = false;
      this.emit('loop');
      return;
    }
  }

  looping(dt) {
    const c = this.car, l = this.level.loops[c.loop];
    c.th += (c.v / loopSlope(l, c.th / (Math.PI * 2)).len) * Math.PI * 2 * dt;
    c.yaw *= Math.exp(-dt / 0.05);
    if (c.v < HC.loopMin && c.th > 1.3) return this.die('slow');
    const k = Math.min(1, c.th / (Math.PI * 2));
    loopPoint(l, k, c.lx, c);
    if (k >= 1) {
      c.mode = 'ground'; c.loop = -1; c.th = 0; c.yaw = 0; c.y = l.y; c.f = l.f + l.len + 0.02;
      this.emit('loopOut');
    }
  }

  die(why) {
    const c = this.car;
    c.mode = 'dead'; c.why = why; c.deadT = 0;
    this.emit('die', { why });
  }

  hazards() {
    const c = this.car, L = this.level, pad = this.pad, t = this.t;
    if (c.y < L.floor) return this.die('fall');
    const cy = c.y + 0.6;
    for (const h of L.saws) {
      offsetAt(h.move, t, A);
      const dx = c.x - (h.x + A.x), dy = cy - (h.y + A.y), df = c.f - (h.f + A.f);
      if (Math.abs(dx) > h.r + 1.5 || Math.abs(df) > h.r + 1.5 || Math.abs(dy) > h.r + 1.5) continue;
      const flat = h.axis === 'x' ? dx : h.axis === 'y' ? dy : df;
      const radial = Math.sqrt(Math.max(0, dx * dx + dy * dy + df * df - flat * flat));
      const over = Math.max(0, radial - h.r);
      if (over * over + flat * flat < (0.72 + pad) ** 2) return this.die('saw');
    }
    for (const h of L.spikes) {
      if (c.x > h.x0 - pad && c.x < h.x1 + pad && c.f > h.f0 - pad && c.f < h.f1 + pad && c.y < h.y + 0.45 + pad * 0.5 && c.y > h.y - 1) return this.die('spikes');
    }
    for (const h of L.pops) {
      if (c.x < h.x0 - pad || c.x > h.x1 + pad || c.f < h.f0 - pad || c.f > h.f1 + pad || c.y < h.y - 1) continue;
      const up = popHeight(h, t);
      if (up > 0.3 && c.y < h.y + 0.9 * up + pad * 0.5) return this.die('spikes');
    }
    for (const l of L.lasers) {
      if (laserPower(l, t) < 1) continue;
      const near = l.x0 === l.x1 ? Math.abs(c.x - l.x0) : Math.abs(c.f - l.f0);
      const inside = l.x0 === l.x1 ? c.f > l.f0 && c.f < l.f1 : c.x > l.x0 && c.x < l.x1;
      if (inside && near < 0.75 + pad && c.y < l.y + 0.12 + pad * 0.5 && c.y + HC.tall > l.y - 0.12) return this.die('laser');
    }
    for (const b of L.balls) {
      if (Math.abs(c.f - b.f) > b.r + 1.5) continue;
      ballAt(b, t, A);
      if (Math.hypot(c.x - A.x, cy - A.y, c.f - A.f) < b.r + 0.72 + pad) return this.die('ball');
    }
    for (const w of L.sweepers) {
      if (c.y > w.y + 0.2 + pad * 0.5 || c.y + HC.tall < w.y - 0.2) continue;
      const a = sweeperAngle(w, t), ex = Math.cos(a) * w.len, ef = Math.sin(a) * w.len;
      const px = c.x - w.x, pf = c.f - w.f;
      const k = clamp((px * ex + pf * ef) / (w.len * w.len), 0, 1);
      if (Math.hypot(px - ex * k, pf - ef * k) < 0.85 + pad) return this.die('sweeper');
    }
    for (const q of L.crushers) {
      const m = 0.55 + pad;
      if (c.x < q.x0 - m || c.x > q.x1 + m || c.f < q.f0 - m || c.f > q.f1 + m) continue;
      const bottom = q.y + crusherHeight(q, t);
      if (c.y + 1 > bottom - pad * 0.5 && c.y < bottom + q.size) return this.die('crusher');
    }
    const g = L.goal;
    if (c.x > g.x0 && c.x < g.x1 && c.f > g.f0 && c.f < g.f1 && c.y > g.y - 0.5 && c.y < g.y + 5) {
      c.mode = 'won'; c.deadT = 0;
      this.emit('finish', { time: t });
    }
  }
}
