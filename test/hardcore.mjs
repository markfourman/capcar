// npm test, part two: the Puzzle rules behave, and every course can be finished with room to spare.
import { Course, HC, STEP, emptyInput, crusherHeight, popHeight, laserPower, offsetAt } from '../src/hc/sim.js';
import { COURSES } from '../src/hc/courses.js';
import { course } from '../src/hc/build.js';
import { solve, replay } from './solve.mjs';

let failed = 0, passed = 0;
const check = (ok, msg) => { if (ok) passed++; else { failed++; console.log('  FAIL', msg); } };

const flat = (make) => course('t', 'T', {}, (c) => { c.deck(-20, 20, 0, 400); c.goal(-20, 20, 390, 400); make?.(c); });
const run = (level, seconds, input, opts) => {
  const sim = new Course(level, opts);
  let prevHeld = false, peak = 0;
  for (let i = 0; i < seconds / STEP; i++) {
    const t = i * STEP, q = { ...emptyInput(), ...input(t, sim) };
    q.jumpPressed = q.jumpHeld && !prevHeld; prevHeld = q.jumpHeld;
    sim.step(q);
    peak = Math.max(peak, sim.car.y);
  }
  return { sim, peak };
};

console.log('\nPuzzle rules');
{
  const top = run(flat(), 2, () => ({})).sim.car.v;
  check(Math.abs(top - HC.speed) < 0.01, `top speed ${top}`);
  const hit = (make) => run(flat(make), 2.5, () => ({})).sim.car.why;
  // the new machines: each one gives fair warning, then kills, and is harmless in between
  const pop = { period: 2.4, phase: 0 }, beam = { period: 2.4, phase: 0 };
  check(popHeight(pop, 0.3) === 0 && popHeight(pop, 1.2) < 0.3 && popHeight(pop, 1.2) > 0 && popHeight(pop, 1.8) === 1, 'pop-up spikes: flat, peek, up');
  check(laserPower(beam, 0.3) === 0 && laserPower(beam, 1.2) > 0 && laserPower(beam, 1.2) < 1 && laserPower(beam, 1.8) === 1, 'laser: off, charging, firing');
  const at = 30 / HC.speed + 0.2;   // about when a flat-out car gets to 30 m
  const timed = (kind, off) => run(flat((c) => (kind === 'pop' ? c.pop(-20, 20, 29, 31, 2.4, off - at / 2.4) : c.laser(-20, 20, 30, 30, 2.4, off - at / 2.4))), 2.5, () => ({})).sim.car.why;
  check(timed('pop', 0.75) === 'spikes' && timed('pop', 0.12) === '', `pop-up spikes: up ${timed('pop', 0.75)}, flat ${timed('pop', 0.12)}`);
  check(timed('laser', 0.8) === 'laser' && timed('laser', 0.12) === '', `laser: on ${timed('laser', 0.8)}, off ${timed('laser', 0.12)}`);
  check(hit((c) => c.ball(0, 30, 1e6, 0)) === 'ball', 'wrecking ball kills');
  // a fan carries a car up to a platform it could never jump to
  const up = course('u', 'U', {}, (c) => { c.deck(-5, 5, 0, 30); c.fan(-5, 5, 31, 52, -6, 14); c.deck(-5, 5, 58, 120, 5); c.goal(-5, 5, 300, 310); });
  const rose = run(up, 3.6, () => ({})).sim.car;
  check(rose.mode === 'ground' && rose.y === 5, `fan lifts the car: ${rose.mode} at ${rose.y.toFixed(1)} m`);
  // moving hazards keep one rhythm, so a course never has to be guessed
  for (const L of COURSES) for (const m of [...L.saws, ...L.solids].map((h) => h.move).concat(L.crushers, L.sweepers, L.pops, L.lasers, L.balls)) if (m) check(Math.abs((m.period / 1.2) % 1) < 1e-9 || Math.abs((m.period / 1.2) % 1 - 1) < 1e-9, `${L.name}: a part runs off the beat (${m.period} s)`);
  // a saw never jumps: it speeds up and slows down smoothly
  const m = { rail: true, x: 10, period: 2.4 }; let worst = 0, was = null, wasV = 0;
  for (let t = 0; t < 4.8; t += STEP) { const x = offsetAt(m, t, {}).x; if (was !== null) { const v = (x - was) / STEP; worst = Math.max(worst, Math.abs(v - wasV) / STEP); wasV = v; } was = x; }
  check(worst < 90, `saw acceleration ${worst.toFixed(0)} m/s2`);
  const slow = run(flat(), 3, (t) => ({ drift: t > 1.5 })).sim.car;
  check(Math.abs(slow.v - HC.crawl) < 0.01 && slow.mode === 'ground', `Brake only slows to a crawl, got ${slow.v}`);
  const stopped = run(flat(), 3, (t) => ({ drift: t > 1.5 }), { assist: true }).sim.car;
  check(stopped.v === 0, 'with Assist, Brake can still stop');
  // a loop: flat out gets round, braking into it drops you out
  const ring = () => flat((c) => c.loop(0, 40, 0, 7, 10, 4));
  const round = run(ring(), 6, () => ({})).sim.car;
  check(round.mode === 'ground' && round.f > 80 && Math.abs(round.x - 4) < 0.1, `loop taken at speed: ${round.mode} x ${round.x.toFixed(2)} f ${round.f.toFixed(0)}`);
  check(run(ring(), 6, (t) => ({ drift: t > 1 })).sim.car.why === 'slow', 'braking into a loop drops you out');
  // hopping into the mouth of a loop lands on it, instead of dropping through
  for (const from of [26, 30, 34, 38]) {
    const c = run(ring(), 7, (t, sim) => ({ jumpHeld: sim.car.f > from && sim.car.f < from + 4 })).sim.car;
    check(c.mode === 'ground' && c.f > 80 && Math.abs(c.x - 4) < 0.6, `jump at ${from} m into a loop: ${c.mode} ${c.why} x ${c.x.toFixed(1)} f ${c.f.toFixed(0)}`);
  }
  // no loop can be skipped by jumping its gap, wherever you take off
  {
    const club = COURSES.find((l) => l.id === 'loop-club');
    let skipped = 0;
    for (const l of club.loops) {
      const under = club.solids.find((s) => Math.abs(s.f1 - l.f) < 0.01);
      for (let x = under.x0; x <= under.x1; x += 1) for (let back = 0.2; back < 9; back += 0.4) {
        const sim = new Course(club);
        Object.assign(sim.car, { x, f: l.f - back, v: HC.speed, on: under.id });
        sim.step({ ...emptyInput(), jumpHeld: true, jumpPressed: true });
        for (let i = 0; i < 240 && sim.car.mode === 'air'; i++) sim.step({ ...emptyInput(), jumpHeld: true });
        if (sim.car.mode === 'ground' && sim.car.f > l.f + l.len - 1) skipped++;
      }
    }
    check(skipped === 0, `${skipped} jumps get past a loop without riding it`);
  }
  // red and blue: each jump swaps which one holds you up
  const colours = course('s', 'S', {}, (c) => { c.deck(-5, 5, 0, 20); c.swap(-5, 5, 20, 60, 1); c.goal(-5, 5, 300, 310); });
  check(run(colours, 4, () => ({})).sim.car.why === 'fall', 'a blue block is not there until you jump');
  const hop = run(colours, 1.9, (t, sim) => ({ jumpHeld: sim.car.f > 14 && sim.car.f < 22 })).sim.car;
  check(hop.mode === 'ground' && hop.flip === 1 && hop.f > 30, `jumping brings the blue block in: ${hop.mode} at ${hop.f.toFixed(0)}`);
  // gates stay shut until the switch is pressed; bridges appear
  const shut = (withButton) => flat((c) => { c.gate(-20, 20, 60, 61.5, 1); if (withButton) c.button(0, 30, 1); });
  check(run(shut(false), 5, () => ({})).sim.car.f < 60, 'a shut gate blocks the way');
  check(run(shut(true), 5, () => ({})).sim.car.f > 80, 'the switch opens the gate');
  const span = (withButton) => course('b', 'B', {}, (c) => { c.deck(-5, 5, 0, 30); c.bridge(-5, 5, 30, 90, 2); c.deck(-5, 5, 90, 130); if (withButton) c.button(0, 20, 2); c.goal(-5, 5, 300, 310); });
  check(run(span(false), 4, () => ({})).sim.car.why === 'fall', 'no bridge without the switch');
  check(run(span(true), 4, () => ({})).sim.car.f > 90, 'the switch builds the bridge');
  // how far a jump goes, held or tapped
  const jump = (holdFor) => {
    let from = null, to = null;
    const r = run(flat(), 2.6, (t, sim) => {
      if (t >= 1 && from === null) from = sim.car.f;
      if (from !== null && to === null && t > 1.05 && sim.car.mode === 'ground') to = sim.car.f;
      return { jumpHeld: t >= 1 && t < 1 + holdFor };
    });
    return { dist: to - from, peak: r.peak };
  };
  const tap = jump(0.05), hold = jump(1);
  check(hold.dist > 15 && hold.dist < 18, `held jump ${hold.dist.toFixed(1)} m`);
  check(tap.dist > 8 && tap.dist < 12 && tap.peak < hold.peak - 0.8, `tap ${tap.dist.toFixed(1)} m, ${tap.peak.toFixed(2)} m high`);
  console.log(`  tap ${tap.dist.toFixed(1)} m, hold ${hold.dist.toFixed(1)} m`);
  // falling is deadly
  const drop = course('d', 'D', {}, (c) => { c.deck(-5, 5, 0, 20); c.goal(-5, 5, 300, 310); });
  check(run(drop, 3, () => ({})).sim.car.why === 'fall', 'falling off ends the try');
  // hazards
  check(hit((c) => c.saw(0, 30, 0.3, 2)) === 'saw', 'saw kills');
  check(hit((c) => c.spikes(-20, 20, 30, 32)) === 'spikes', 'spikes kill');
  check(hit((c) => c.sweeper(-4, 30, 9, 1000, 0)) === 'sweeper', 'sweeper kills');
  check(hit((c) => c.crusher(-20, 20, 30, 34, 1000, 0.6)) === 'crusher', 'shut crusher kills');
  check(crusherHeight({ period: 2, phase: 0, lift: 4 }, 0.2) === 4, 'open crusher is out of the way');
  // a tile drops after it is touched
  const tile = course('c', 'C', {}, (c) => { c.crumble(-5, 5, 0, 10, 0, 0.3); c.goal(-5, 5, 90, 99); });
  const fallen = run(tile, 2, () => ({ drift: true })).sim;
  check(fallen.car.why === 'fall', 'crumbling tile gives way');
  // wall: jump beside it, ride it, kick away
  const wall = course('w', 'W', {}, (c) => { c.deck(-5, 5, 0, 30); c.wall(5, 6.5, 20, 90); c.goal(-5, 5, 300, 310); });
  const sim = new Course(wall);
  sim.car.x = 3.6;
  let held = false, rode = false, kicked = false;
  for (let i = 0; i < 360 && sim.car.mode !== 'dead'; i++) {
    const want = (sim.car.f > 22 && !rode) || (rode && sim.t > rode + 0.25);
    const q = { ...emptyInput(), jumpHeld: want, jumpPressed: want && !held, steer: !rode && sim.car.f > 20 ? 0.5 : 0 };
    held = want;
    sim.step(q);
    if (sim.car.mode === 'wall' && !rode) { rode = sim.t; held = false; }
    if (sim.events.some((e) => e.type === 'kick')) { kicked = true; check(Math.sin(sim.car.yaw) < -0.2, 'kick goes away from the wall'); break; }
    sim.events.length = 0;
  }
  check(!!rode, 'car rides a wall');
  check(kicked, 'car kicks off a wall');
}

console.log('\nPuzzle courses (test player decides 7 times a second, hazards 25 cm bigger than real)');
for (const level of COURSES) {
  let r = solve(level, { every: 0.15, pad: 0.25, width: 500, seconds: 45 });
  if (!r.ok) r = solve(level, { every: 0.15, pad: 0.25, width: 1100, seconds: 45 });   // look a little wider before giving up
  check(r.ok, `${level.name}: no way through (got to point ${r.wp} of ${level.route.length})`);
  if (!r.ok) continue;
  // the same thumbs on the real hazards give the same run
  const again = replay(level, r.path, r.steps);
  check(again.car.mode === 'won' && Math.abs(again.t - r.time) < 1e-6, `${level.name}: replay differs`);
  // doing nothing, or only holding Jump, must not finish a course
  for (const lazy of [() => ({}), () => ({ jumpHeld: true })]) check(run(level, 25, lazy).sim.car.mode !== 'won', `${level.name}: finishes without steering`);
  check(level.par > 5 && level.par * 1.25 > r.time * 0.85, `${level.name}: S time ${(level.par * 1.25).toFixed(1)} s against ${r.time.toFixed(1)} s`);
  console.log(`  ${level.name}: finished in ${r.time.toFixed(2)} s, S-rank at ${(level.par * 1.25).toFixed(2)} s`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
