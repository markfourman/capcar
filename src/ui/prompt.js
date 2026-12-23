// Says when to press, hold and let go on the track modes. Pure maths, so tests can follow it.
import { TUNING, gravityFor, airTime } from '../tuning.js';
import { cornerAt } from '../track.js';

/** Returns null, or { kind: 'ready' | 'tap' | 'hold' | 'release', left: 0..1 }. */
export function jumpCue(run, track) {
  const c = run.car;
  if (c.mode === 'flight' && c.flight) {
    // where would the car come down if Jump were let go now?
    const g = gravityFor(track.theme), fl = c.flight, h = Math.max(0, c.z - fl.e);
    const fall = (c.vz + Math.sqrt(c.vz * c.vz + 2 * g * h)) / g;
    const down = c.s + c.v * fall, mid = (fl.land0 + fl.land1) / 2;
    if (c.gliding) return { kind: down < mid ? 'hold' : 'release' };
    if (down < fl.land0 + 4) return { kind: 'hold' };
    return null;
  }
  if (c.mode !== 'ground' && c.mode !== 'coyote') return null;
  const drift = track.hard ? driftCue(run, track) : null;
  const g0 = run.jumpG;
  for (const g of c.ref?.branch ? track.altGaps : track.gaps) {
    const v = track.hard ? Math.max(c.v, g.speed) : g.speed;
    const end = g.s0 + v * run.coyoteTime;
    if (c.s > end) continue;
    const start = g.s0 - v * (airTime(g0, g.rise) - (g.G - TUNING.edgeForgive) / v);
    if (c.s >= start) return { kind: 'tap', left: Math.max(0, (end - c.s) / (end - start)) };
    const lead = v * 0.6;
    if (c.s >= start - lead) return { kind: 'ready', left: Math.max(0, (start - c.s) / lead) };
    return drift;
  }
  return drift;
}

/** Hardcore corners: when to grab Drift, how far it has charged, and when to let go. */
function driftCue(run, track) {
  const c = run.car, k = cornerAt(track, c.s, c.v * 0.55);
  if (c.driftT > 0) {
    const left = Math.max(0, Math.min(1, (k ? k.s1 - c.s : 0) / 90));
    return { kind: k && c.s < k.s1 - c.v * 0.12 ? 'slide' : 'let', left, level: c.charge };
  }
  return k && c.s < k.s1 - 60 ? { kind: 'drift', left: Math.max(0, (k.s0 - c.s) / (c.v * 0.55)) } : null;
}
