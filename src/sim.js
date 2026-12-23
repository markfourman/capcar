// The car and the race. Fixed 120 steps a second, no physics engine, no graphics.
import { TUNING, gravityFor, glideFor, speedsFor, jumpGravity, coyoteFor, airTime } from './tuning.js';
import { frameAt, segmentAt, deckHeight, lineAt, cornerAt } from './track.js';

export const STEP = 1 / 120;
const NOSE = 2.5, CAR_TALL = 1.4, SLAB = 1.95;   // metres: room for the nose, the car's height, the road's thickness
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function shapeSteer(u) {
  const a = Math.abs(u), k = TUNING.steerLinear;
  return Math.sign(u) * (k * a + (1 - k) * a * a);
}
export function unshapeSteer(y) {
  const a = Math.min(1, Math.abs(y)), k = TUNING.steerLinear;
  const v = k >= 0.999 ? a : (-k + Math.sqrt(k * k + 4 * (1 - k) * a)) / (2 * (1 - k));
  return Math.sign(y) * v;
}

export const emptyInput = () => ({ steer: 0, drift: false, jumpHeld: false, jumpPressed: false });

export class Run {
  constructor(track, { assist = false } = {}) {
    this.track = track;
    this.assist = assist;
    this.frame = {};
    this.reset();
  }

  reset() {
    const tr = this.track;
    this.t = 0;
    this.finished = false;
    this.events = [];
    this.settled = new Map();
    this.checkpoint = -1;
    this.falls = 0;
    this.ringsHit = new Set();
    this.lastJump = null;
    this.car = this.freshCar(tr.start.s, 0);
    this.prev = { ...this.car };
  }

  freshCar(s, v) {
    const seg = segmentAt(this.track, s) || this.track.segments[0];
    const e = deckHeight(seg, this.t || 0, this.settled?.get(seg.platform));
    return {
      s, x: seg.off, z: e, vz: 0, v, u: 0, lat: 0, mode: 'ground', deck: e, offSide: false,
      coyoteT: 0, bufferT: 0, boostT: 0, easeT: 0, padHeld: false,
      driftT: 0, driftBoostT: 0, drifting: false, airT: 0, fallT: 0, flight: null, flightT: 0,
      gliding: false, seg: seg.platform, ref: seg, missed: -1,
      flow: 0, onLine: false, charge: 0, driftGain: 0, perfect: false, corner: 0,
    };
  }

  emit(type, data) { this.events.push({ type, ...data }); }

  get gravity() { return gravityFor(this.track.theme); }
  get jumpG() { return jumpGravity(this.track.theme, this.track.pace); }
  get speeds() { return speedsFor(this.track.pace); }
  get coyoteTime() { return coyoteFor(this.track.pace) + (this.assist ? TUNING.coyoteAssist : 0); }

  /** The gap whose run-up the car is in, if any. */
  zoneAt(s) {
    for (const g of this.track.gaps) if (s >= g.zoneStart && s < g.s0 + 4) return g;
    return null;
  }

  nextGap(s = this.car.s) { return this.track.gaps.find((g) => g.s1 > s) || null; }

  step(input) {
    const tr = this.track, c = this.car, dt = STEP;
    Object.assign(this.prev, c);
    if (this.finished) { this.coast(dt); return; }
    this.t += dt;

    // steering follows the thumb almost instantly, and stops when the thumb does
    const target = clamp(input.steer, -1, 1);
    c.u += (target - c.u) * (1 - Math.exp(-dt / TUNING.steerTau));
    if (target === 0 && Math.abs(c.u) < 0.05) c.u = 0;

    if (c.mode === 'fall') { this.stepFall(dt); return; }

    const sp = this.speeds;
    const zone = this.zoneAt(c.s);
    const inFlight = c.mode === 'flight';
    const grounded = c.mode === 'ground';

    // drift
    const driftingNow = input.drift && grounded && Math.abs(c.u) > 0.2;
    if (tr.hard) this.chargeDrift(input, driftingNow, dt);
    else if (driftingNow) c.driftT += dt;
    if (!tr.hard && !input.drift) {
      if (c.driftT >= TUNING.driftHold && !zone) { c.driftBoostT = TUNING.driftBoostTime; this.emit('driftBoost'); }
      c.driftT = 0;
    }
    c.drifting = driftingNow;

    // speed
    let goal = sp.cruise, rate = sp.accel;
    if (tr.hard && !inFlight) {
      this.followLine(dt);
      goal = sp.cruise * (1 + TUNING.flowGain * c.flow);
      rate = sp.accel * 1.6;
      if ((zone && zone.boost) || c.boostT > 0) {
        goal = Math.max(goal, sp.boost); rate = sp.boostAccel;
        if (zone?.boost) { c.boostT = Math.max(c.boostT, 0.4); c.easeT = 0; }
        else if (grounded) c.boostT = Math.max(0, c.boostT - dt);
      } else if (c.driftBoostT > 0) { goal *= 1 + c.driftGain; rate = sp.boostAccel; if (grounded) c.driftBoostT -= dt; }
    } else if (inFlight) goal = sp.launch;
    else if (zone && zone.boost) { goal = sp.boost; rate = sp.boostAccel; c.boostT = Math.max(c.boostT, 0.4); c.easeT = 0; }
    else if (zone) { c.boostT = 0; c.easeT = 0; c.driftBoostT = 0; rate = sp.accel * 1.6; }
    else if (c.boostT > 0) {
      goal = sp.boost; rate = sp.boostAccel;
      if (c.mode === 'ground') { c.boostT -= dt; if (c.boostT <= 0) { c.boostT = 0; c.easeT = TUNING.boostEase; } }
    } else if (c.easeT > 0) {
      c.easeT = Math.max(0, c.easeT - dt);
      goal = sp.cruise + (sp.boost - sp.cruise) * (c.easeT / TUNING.boostEase);
    } else if (c.driftBoostT > 0) { goal = sp.driftBoost; rate = sp.accel * 2; c.driftBoostT -= dt; }
    else if (driftingNow) goal = sp.drift;
    if (c.v < goal) c.v = Math.min(goal, c.v + rate * dt);
    else if (c.v > goal && (c.mode === 'ground' || (zone && !tr.hard))) c.v = Math.max(goal, c.v - sp.brake * (tr.hard ? 0.5 : 1) * dt);

    // move
    const sPrev = c.s;
    c.s += c.v * dt;
    let lat = shapeSteer(c.u) * (inFlight ? sp.flightSteer : sp.steer * (driftingNow ? TUNING.driftTurn : 1));
    // extra speed never makes a bend impossible: the push stops growing at cruising speed
    const pushV = tr.hard ? Math.min(c.v, sp.cruise) : c.v;
    if (grounded) lat -= sp.push * pushV * pushV * frameAt(tr, c.s, this.frame).k;
    c.lat = lat;
    c.x += lat * dt;
    if (inFlight) c.x = clamp(c.x, c.flight.off - sp.flightHalf, c.flight.off + sp.flightHalf);

    // the jump press is remembered for a moment in case it came just before landing
    if (input.jumpPressed && !inFlight) c.bufferT = tr.pace > 1 ? TUNING.jumpBufferHard : TUNING.jumpBuffer;
    else c.bufferT = Math.max(0, c.bufferT - dt);
    if (input.jumpPressed) {
      const g = this.nextGap(c.s - 3);
      if (g && g.s0 - c.s < 70 * tr.pace) this.lastJump = { gap: g.index, beforeEdgeMs: ((g.s0 - c.s) / c.v) * 1000 };
    }

    this.stepVertical(input, sPrev, dt);
    this.passThings(sPrev);
  }

  /** Hardcore: time spent sliding through a corner turns into speed when the button is let go. */
  chargeDrift(input, sliding, dt) {
    const c = this.car;
    if (sliding && cornerAt(this.track, c.s)) {
      c.driftT += dt; c.corner = 0.6;
      const level = TUNING.charge.filter(([t]) => c.driftT >= t).length;
      if (level > c.charge) { c.charge = level; this.emit('charge', { level }); }
    } else if (c.driftT > 0) c.corner -= dt;
    if (!input.drift || c.corner <= 0) {
      if (c.charge) {
        const [, gain, time] = TUNING.charge[c.charge - 1];
        c.driftGain = gain; c.driftBoostT = time;
        this.emit('driftBoost', { level: c.charge });
      }
      c.driftT = c.charge = 0;
    }
  }

  /** Hardcore: staying on the painted line builds flow, and flow is speed. */
  followLine(dt) {
    const c = this.car;
    if (c.mode !== 'ground') return;
    const branch = c.ref?.branch, want = branch ? c.ref.off : lineAt(this.track, c.s);
    c.onLine = Math.abs(c.x - want) <= (branch ? 3 : TUNING.lineHalf);
    c.flow = clamp(c.flow + (c.onLine ? dt / TUNING.flowTime : -dt / 1.4), 0, 1);
  }

  /** How a press compared with the middle of the window: ms, minus is early. Null away from any jump. */
  judge() {
    const c = this.car, tr = this.track;
    const all = tr.altGaps?.length ? tr.gaps.concat(tr.altGaps) : tr.gaps;
    const g = all.find((q) => c.s > q.s0 - q.speed * 1.4 && c.s < q.s0 + q.speed * 0.3 && (!q.branch || c.ref?.branch) && (q.branch || !c.ref?.branch));
    if (!g) return null;
    const v = Math.max(c.v, g.speed), early = airTime(this.jumpG, g.rise) - (g.G - TUNING.edgeForgive) / v, late = -this.coyoteTime;
    const before = (g.s0 - c.s) / v;
    return { off: ((early + late) / 2 - before) * 1000, half: ((early - late) / 2) * 1000 };
  }

  jump() {
    const c = this.car;
    const timing = this.judge();
    c.perfect = !!timing && Math.abs(timing.off) <= Math.min(TUNING.perfectMs, timing.half * 0.4);
    c.mode = 'air';
    c.vz = TUNING.jumpSpeed;
    c.airT = 0;
    c.bufferT = 0;
    this.emit('jump', { timing, perfect: c.perfect });
  }

  stepVertical(input, sPrev, dt) {
    const tr = this.track, c = this.car;
    if (c.mode === 'ground') {
      const seg = segmentAt(tr, c.s, 0, c.x);
      const off = !seg || Math.abs(c.x - seg.off) > seg.width / 2 + 0.6;
      if (off && (!seg || (c.ref && c.s >= c.ref.s1))) {
        // grace runs from the edge itself, not from the step that noticed it
        c.mode = 'coyote';
        c.coyoteT = this.coyoteTime - (c.ref && c.s >= c.ref.s1 ? (c.s - c.ref.s1) / c.v : 0);
      } else {
        c.seg = seg.platform; c.ref = seg;
        c.z = c.deck = deckHeight(seg, this.t, this.settled.get(seg.platform));
        if (Math.abs(c.x - seg.off) > seg.width / 2 + 0.6) { c.mode = 'air'; c.vz = 0; c.airT = 0; c.offSide = true; return; }
        if (c.bufferT > 0) this.jump();
        return;
      }
    }
    if (c.mode === 'coyote') {
      if (c.bufferT > 0 && c.coyoteT >= -1e-9) { this.jump(); return; }
      c.coyoteT -= dt;
      if (c.coyoteT < -1e-9) { c.mode = 'air'; c.vz = 0; c.airT = 0; }
      return;
    }

    // airborne
    const flying = c.mode === 'flight';
    c.gliding = flying && input.jumpHeld;
    const g = flying ? (input.jumpHeld ? glideFor(tr.theme) : this.gravity) : this.jumpG;
    const zPrev = c.z;
    c.z += c.vz * dt - 0.5 * g * dt * dt;
    c.vz -= g * dt;
    c.airT += dt;
    if (flying) { c.flightT += dt; this.checkRings(sPrev); }

    const seg = segmentAt(tr, c.s, TUNING.edgeForgive, c.x);
    if (seg && Math.abs(c.x - seg.off) <= seg.width / 2 + 0.6) {
      const e = deckHeight(seg, this.t, this.settled.get(seg.platform));
      // judge the far edge at the exact point the car crosses it
      const lip = seg.s0 - TUNING.edgeForgive;
      if (sPrev < lip && zPrev + (c.z - zPrev) * ((lip - sPrev) / (c.s - sPrev)) < e - 0.002) {
        c.missed = seg.platform;
        if (c.z + CAR_TALL > e - SLAB) { this.bonk(seg); return; }
      }
      if (c.z <= e && c.vz <= 0 && c.missed !== seg.platform && zPrev >= e - 0.06) { this.land(seg, e); return; }
    }
    this.clearSide();
    if (c.z < c.deck - (flying ? 7 : 5)) this.fall();
  }

  /** Too low: the nose hits the end of the platform and the car drops away from it. */
  bonk(seg) {
    const c = this.car;
    c.s = Math.min(c.s, seg.s0 - NOSE);
    this.prev.s = Math.min(this.prev.s, c.s);
    c.vz = Math.min(c.vz, -2);
    this.emit('bonk');
    this.fall();
    c.v = -12;
  }

  /** Beside or below the road, the car slides out past the edge and never through it. */
  clearSide() {
    const c = this.car, seg = segmentAt(this.track, c.s, 0, c.x);
    if (!seg) return;
    const low = deckHeight(seg, this.t, this.settled.get(seg.platform)) - c.z;
    if (low <= 0 || low > SLAB + CAR_TALL) return;
    const from = c.x - seg.off, out = seg.width / 2 + 0.6 + Math.min(c.mode === 'fall' ? 1.8 : 0.7, low * 1.5);
    if (Math.abs(from) < out) c.x = seg.off + (from < 0 ? -out : out);
  }

  land(seg, e) {
    const c = this.car;
    const impact = -c.vz;
    const flying = c.mode === 'flight';
    const airT = c.airT;
    c.mode = 'ground';
    c.missed = -1;
    c.z = c.deck = e;
    c.vz = 0;
    c.seg = seg.platform;
    c.ref = seg;
    c.offSide = false;
    c.gliding = false;
    if (seg.bob && !this.settled.has(seg.platform)) this.settled.set(seg.platform, this.t);
    if (flying) {
      const fl = c.flight;
      const all = fl.rings.every((_, i) => this.ringsHit.has(`${fl.index}:${i}`));
      if (all) { c.boostT = TUNING.boostTime; this.emit('perfect'); }
      c.flight = null;
    }
    this.emit('land', { impact, airT, flying, perfect: c.perfect });
    if (c.perfect && this.track.hard && c.driftBoostT <= 0) { c.driftGain = TUNING.charge[0][1]; c.driftBoostT = TUNING.charge[0][2]; }
    c.perfect = false;
    if (c.bufferT > 0) this.jump();
  }

  checkRings(sPrev) {
    const c = this.car, fl = c.flight;
    fl.rings.forEach((r, i) => {
      if (sPrev < r.s && c.s >= r.s && Math.hypot(c.x - r.x, c.z + 0.6 - r.h) < 4) {
        this.ringsHit.add(`${fl.index}:${i}`);
        this.emit('ring', { flight: fl.index, ring: i });
      }
    });
  }

  passThings(sPrev) {
    const tr = this.track, c = this.car;
    if (c.mode === 'fall') return;
    for (const pad of tr.boosts) {
      if (sPrev < pad.s && c.s >= pad.s && Math.abs(c.z - c.deck) < 9 && (pad.off === undefined || Math.abs(c.x - pad.off) <= pad.width / 2 + 1)) {
        c.boostT = TUNING.boostTime; c.easeT = 0; this.emit('boost');
      }
    }
    for (const fl of tr.flights) {
      if (sPrev < fl.launch && c.s >= fl.launch && c.mode !== 'flight') {
        c.mode = 'flight'; c.flight = fl; c.flightT = 0; c.airT = 0;
        c.z = c.deck = fl.e; c.vz = TUNING.launchUp; c.v = this.speeds.launch;
        c.boostT = 0; c.easeT = 0; c.bufferT = 0; c.drifting = false;
        for (let i = 0; i < 5; i++) this.ringsHit.delete(`${fl.index}:${i}`);
        this.emit('launch');
      }
    }
    for (const h of tr.hops) {
      if (sPrev < h.s && c.s >= h.s && (c.mode === 'ground' || c.mode === 'coyote')) {
        c.mode = 'air'; c.vz = h.vz; c.airT = 0; c.v = Math.max(c.v, this.speeds.launch); c.boostT = 0.5; this.emit('hop');
      }
    }
    for (let i = this.checkpoint + 1; i < tr.checkpoints.length; i++) {
      if (c.s >= tr.checkpoints[i].s) { this.checkpoint = i; this.emit('checkpoint', { n: i }); }
    }
    if (c.s >= tr.finishS && !this.finished) { this.finished = true; this.emit('finish', { time: this.t }); }
  }

  fall() {
    const c = this.car;
    if (c.mode === 'fall') return;
    c.mode = 'fall';
    c.fallT = 0;
    c.gliding = false;
    c.drifting = false;
    this.falls++;
    this.emit('fall');
  }

  stepFall(dt) {
    const c = this.car;
    c.fallT += dt;
    c.s += c.v * dt * 0.4;
    c.z += c.vz * dt;
    c.vz -= this.gravity * dt * 0.6;
    this.clearSide();
    if (c.fallT >= TUNING.respawnTime + (this.track.theme === 'ocean' ? TUNING.splashTime : 0) - 1e-9) this.respawn();
  }

  respawn() {
    const tr = this.track;
    const cp = tr.checkpoints[this.checkpoint];
    const s = cp ? cp.s : tr.start.s;
    for (const seg of tr.segments) if (seg.s0 > s) this.settled.delete(seg.platform);
    const here = segmentAt(tr, s);
    if (here) this.settled.set(here.platform, -10);
    const u = this.car.u;
    this.car = this.freshCar(s, cp ? this.speeds.cruise : 0);
    this.car.u = u;
    Object.assign(this.prev, this.car);
    this.emit('respawn');
  }

  coast(dt) {
    const c = this.car;
    c.v = Math.max(0, c.v - 18 * this.track.pace ** 2 * dt);
    c.s = Math.min(this.track.length - 3, c.s + c.v * dt);
    const seg = segmentAt(this.track, c.s);
    if (seg) { c.z = c.deck = seg.e; c.mode = 'ground'; c.x += (seg.off - c.x) * 2 * dt; }
    c.u *= 0.9; c.lat = 0;
  }
}
