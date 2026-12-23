// npm test: proves every jump is possible, matches the plan and behaves the same at any frame rate.
import { LEVELS } from '../src/levels/index.js';
import { TUNING, windowMs, airTime, jumpGravity, coyoteFor, speedsFor } from '../src/tuning.js';
import { buildTrack, flightPath, segmentAt, deckHeight } from '../src/track.js';
import { Run, STEP, emptyInput } from '../src/sim.js';
import { makeBot, botRun, rankFor } from '../src/bot.js';
import { InputFeed, Stepper } from '../src/loop.js';
import { ENDLESS, buildStretches, Endless } from '../src/endless.js';

/** How many jumps each track has, and the shortest press window it may have, in milliseconds. */
const PLAN = { sky: [8, 550], ocean: [10, 530], space: [12, 510], 'sky-hard': [7, 230], 'ocean-hard': [7, 220], 'space-hard': [7, 200] };
let failed = 0, passed = 0;
const check = (ok, msg) => { if (ok) passed++; else { failed++; console.log('  FAIL', msg); } };

/** Puts a car on the road before a gap, presses Jump `before` seconds ahead of the edge. */
function tryJump(track, g, before, { assist = false, v = g.speed } = {}) {
  const run = new Run(track, { assist });
  const near = (a, b) => Math.abs(a - b) < 0.05;
  const from = g.branch ? track.branches.find((b) => near(b.s1, g.s0)) : track.segments.find((s) => s.platform === g.from);
  const lead = 30;
  const s = g.s0 - v * before - v * STEP * lead;
  Object.assign(run.car, { s, v, x: from.off, z: from.e, deck: from.e, boostT: g.boost ? 5 : 0, mode: 'ground', ref: from, driftBoostT: v > g.speed ? 9 : 0, driftGain: v / g.speed - 1 });
  if (from.bob) run.settled.set(from.platform, -10);
  const to = g.branch ? track.branches.find((b) => near(b.s0, g.s1)) : track.segments.find((q) => q.platform === g.to);
  if (to.bob) {
    // start the clock so the landing platform is at its highest when the car arrives
    const tLand = STEP * lead + airTime(run.jumpG, g.rise);
    const tPeak = 2 * (((0.25 - to.phase) % 1) + 1);
    run.t = tPeak - tLand;
  }
  for (let i = 0; i < 600; i++) {
    const input = emptyInput();
    if (i === lead - 1) input.jumpPressed = true;
    run.step(input);
    if (run.car.mode === 'fall') return false;
    if (run.car.mode === 'ground' && run.car.seg === to.platform) return true;
  }
  return false;
}
function edgeOf(fn, good, bad) {
  for (let i = 0; i < 24; i++) { const m = (good + bad) / 2; if (fn(m)) good = m; else bad = m; }
  return good;
}

for (const level of LEVELS) {
  const track = buildTrack(level);
  const sp = speedsFor(level.pace);
  console.log(`\n${level.name}: ${track.length.toFixed(0)} m, ${track.gaps.length} jumps, ${track.flights.length} flights`);
  const [jumps, least] = PLAN[level.id];
  check(track.gaps.length === jumps, 'jump count');
  const g0 = jumpGravity(level.theme, level.pace), coyote = coyoteFor(level.pace);
  const rows = [];
  for (const g of [...track.gaps, ...track.altGaps]) {
    const calc = windowMs(g.G, g.speed, g0, g.rise, coyote);
    const mid = (airTime(g0, g.rise) - (g.G - TUNING.edgeForgive) / g.speed - coyote) / 2;
    check(tryJump(track, g, mid), `jump ${g.index}: centre press does not land`);
    const early = edgeOf((b) => tryJump(track, g, b), mid, 2);
    const late = edgeOf((b) => tryJump(track, g, b), mid, -0.4);
    const sim = (early - late) * 1000;
    rows.push(`${g.index}${g.boost ? 'B' : ''}:${calc.toFixed(0)}/${sim.toFixed(0)}`);
    // on the racing line the car is a little quicker than the plan, which only makes the window longer
    check(sim - calc >= -15 && sim - calc <= (level.hard ? 35 : 15), `jump ${g.index}: simulated ${sim.toFixed(0)} ms, formula ${calc.toFixed(0)}`);
    check(sim >= least, `jump ${g.index}: only ${sim.toFixed(0)} ms to press, plan ${least}`);
    // at full tilt (line, drift boost and all) the same press must still come down on the next piece
    if (level.hard) for (const k of [1.1, 1.3, 1.5]) check(tryJump(track, g, mid, { v: g.speed * k }), `jump ${g.index}: misses at ${k} times the speed`);
    if (g.branch) continue;
    check(g.straightRun >= Math.max(sp.runUp, (track.pace > 1 ? 1 : 1.5) * g.speed), `jump ${g.index}: only ${g.straightRun.toFixed(0)} m of straight before it`);
    check(!track.bends.some(([a, b]) => a < g.s1 + (level.hard ? 60 : 25) && b > g.s1), `jump ${g.index}: bend close after landing`);
    // assist only adds late grace
    check(edgeOf((b) => tryJump(track, g, b, { assist: true }), mid, -0.4) <= late - 0.06, `jump ${g.index}: assist adds no grace`);
    // entering the run-up too fast or too slow must not change the take-off speed
    for (const v of [35 * track.pace, 46 * track.pace]) {
      if (g.boost || level.hard) break;
      const run = new Run(track);
      const from = track.segments.find((s) => s.platform === g.from);
      Object.assign(run.car, { s: g.zoneStart, v, x: from.off, z: from.e, deck: from.e, driftBoostT: v > sp.cruise ? 0.5 : 0 });
      const input = { ...emptyInput(), drift: v < sp.cruise, steer: v < sp.cruise ? 0.5 : 0 };
      while (run.car.s < g.s0 - g.speed * early) { run.car.x = from.off; run.step(input); }
      check(Math.abs(run.car.v - g.speed) < 1e-9, `jump ${g.index}: take-off speed ${run.car.v} after entering at ${v}`);
    }
  }
  console.log('  window ms (formula/simulated):', rows.join(' '));

  // checkpoints every two or three jumps, and each one can be finished from
  const marks = [0, ...track.checkpoints.map((c) => c.gapsBefore), track.gaps.length];
  for (let i = 1; i < marks.length; i++) check(marks[i] - marks[i - 1] <= 3, `more than 3 jumps between checkpoints (${marks})`);
  track.checkpoints.forEach((cp, i) => {
    const run = new Run(track);
    run.checkpoint = i;
    run.respawn();
    run.events.length = 0;
    const next = track.gaps.find((g) => g.s0 > cp.s);
    if (next) check((next.s0 - cp.s) / next.speed >= 1.45, `checkpoint ${i}: only ${((next.s0 - cp.s) / next.speed).toFixed(2)} s before jump ${next.index}`);
    if (next && next.boost) check(track.boosts.some((b) => b.s > cp.s && b.s < next.s0), `checkpoint ${i} sits past the boost pad`);
    const drive = makeBot(run);
    for (let k = 0; k < 120 * 200 && !run.finished && !run.falls; k++) run.step(drive());
    check(run.finished && run.falls === 0, `cannot finish from checkpoint ${i} (falls ${run.falls} at ${run.car.s.toFixed(0)} m)`);
  });

  // flights
  for (const fl of track.flights) {
    const target0 = fl.land0 - fl.launch - TUNING.edgeForgive, target1 = fl.land1 - fl.launch;
    const d = (hold) => flightPath(level.theme, hold, fl.speed).at(-1).d;
    check(d(0) < target0 - 20, `flight ${fl.index}: never holding should fall short (${d(0).toFixed(0)} m)`);
    check(d(9) > target1 + 5, `flight ${fl.index}: holding all the way should overshoot (${d(9).toFixed(0)} m)`);
    check(d(9) < fl.cont - fl.launch - 5, `flight ${fl.index}: overshoot would reach the next road`);
    const fly = (hold) => {
      const run = new Run(track);
      Object.assign(run.car, { s: fl.launch - 2, v: fl.speed, x: fl.off, z: fl.e, deck: fl.e });
      let landed = false;
      for (let i = 0; i < 1200; i++) {
        const c = run.car;
        const input = { ...emptyInput(), jumpHeld: c.mode === 'flight' && c.flightT < hold - 1e-9 };
        run.step(input);
        if (run.events.some((e) => e.type === 'land' && e.flying)) landed = true;
        run.events.length = 0;
        if (run.car.mode === 'fall' || run.falls) return 'fall';
        if (run.car.s > fl.cont + 20 * track.pace) return landed ? 'ok' : 'overshot';
      }
      return 'stuck';
    };
    check(fly(0) === 'fall', `flight ${fl.index}: no hold gave ${fly(0)}`);
    check(fly(9) !== 'ok', `flight ${fl.index}: full hold landed`);
    check(fly(fl.idealHold) === 'ok', `flight ${fl.index}: ideal hold gave ${fly(fl.idealHold)}`);
    const lo = edgeOf((h) => fly(h) === 'ok', fl.idealHold, 0);
    const hi = edgeOf((h) => fly(h) === 'ok', fl.idealHold, 5);
    const want = level.theme === 'space' ? [1.0, 2.55] : [0.97, 2.45];
    if (track.pace > 1) check(hi - lo > 0.6 && hi - lo < 1.4, `flight ${fl.index}: hold window ${lo.toFixed(2)} to ${hi.toFixed(2)} s`);
    else check(Math.abs(lo - want[0]) < 0.05 && Math.abs(hi - want[1]) < 0.05, `flight ${fl.index}: hold window ${lo.toFixed(2)} to ${hi.toFixed(2)} s, plan ${want}`);
    console.log(`  flight ${fl.index}: never ${d(0).toFixed(0)} m, full ${d(9).toFixed(0)} m, one hold ${lo.toFixed(2)}-${hi.toFixed(2)} s`);
  }

  // the bot finishes, takes off at exact speed and hits every ring
  const takeoffs = [];
  const bot = botRun(track);
  check(bot.finished && bot.falls === 0, `bot did not finish cleanly (falls ${bot.falls})`);
  check(bot.log.filter((e) => e.type === 'ring').length === 5 * track.flights.length, 'bot missed rings');
  if (level.hard) {
    // what the S rank asks for: leave out any one of the three and it is out of reach
    const rank = (o) => { const r = botRun(track, o); check(r.finished && !r.falls, `driver ${JSON.stringify(o)} fell`); return [rankFor(r.time, bot.time, true), r.time / bot.time]; };
    const rows = { drifts: rank({ drifts: false }), line: rank({ line: false }), shortcuts: rank({ shortcuts: false }) };
    check('BC'.includes(rows.drifts[0]), `without drifting the best rank should be B, got ${rows.drifts[0]}`);
    for (const [k, [r]] of Object.entries(rows)) check(r !== 'S', `an S rank without ${k}`);
    for (const ms of [-70, 70]) check(rank({ offsetMs: ms })[0] === 'S', `presses ${ms} ms off should still allow an S`);
    check(track.forks.length >= 2 && track.corners.filter((c) => c.k > TUNING.bendK).length >= 8, 'enough corners and side roads');
    console.log('  time without', Object.entries(rows).map(([k, [r, t]]) => `${k} +${((t - 1) * 100).toFixed(1)}% (${r})`).join(', '));
  }
  {
    const run = new Run(track), drive = makeBot(run);
    while (!run.finished && !run.falls && run.t < 200) {
      const input = drive();
      run.step(input);
      if (run.events.some((e) => e.type === 'jump')) takeoffs.push(run.car.v);
      run.events.length = 0;
    }
    if (!level.hard) check(takeoffs.every((v) => Math.abs(v - sp.cruise) < 1e-9 || Math.abs(v - sp.boost) < 1e-9), `take-off speeds ${takeoffs}`);
  }
  console.log(`  bot time ${bot.time.toFixed(2)} s`);

  // same inputs, same result, whatever the frame rate
  const recording = [];
  {
    const run = new Run(track), drive = makeBot(run);
    let t = 0;
    while (!run.finished && run.t < 200) {
      const input = drive();
      t += STEP * 1000;
      recording.push([t - 0.01, { steer: input.steer, drift: input.drift, jumpHeld: input.jumpHeld, press: input.jumpPressed }]);
      run.step(input);
      run.events.length = 0;
    }
  }
  const times = [30, 60, 90, 120, 47].map((fps) => {
    const run = new Run(track), feed = new InputFeed(), stepper = new Stepper(0);
    let now = 0, i = 0;
    while (!run.finished && now < 200000) {
      now += 1000 / fps;
      while (i < recording.length && recording[i][0] <= now) feed.push(...recording[i++]);
      stepper.advance(now, feed, (input) => { run.step(input); run.events.length = 0; });
    }
    return run.t.toFixed(4);
  });
  check(new Set(times).size === 1, `finish time changes with frame rate: ${times}`);
}

// endless: long drives in several random orders, gentle jumps everywhere, and every checkpoint can be driven on from
for (const level of ENDLESS) {
  const stretches = buildStretches(level);
  for (const first of [7, 1234, 99991]) {
    let seed = first;
    const road = new Endless(level, stretches, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const run = new Run(road.track), drive = makeBot(run);
    while (run.car.s < 15000 && !run.falls) { run.step(drive()); run.events.length = 0; road.ensure(run.car.s); }
    check(!run.falls, `${level.id} seed ${first}: fell at ${run.car.s.toFixed(0)} m`);
  }
  let seed = 5;
  const road = new Endless(level, stretches, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  road.ensure(0, 12000);
  const track = road.track, g0 = jumpGravity(level.theme, 1);
  check(track.samples.every((q, i) => !i || q.s > track.samples[i - 1].s), `${level.id}: road distances must only grow`);
  check(track.segments.every((q, i) => !i || q.s0 >= track.segments[i - 1].s1 - 1e-6), `${level.id}: platforms overlap`);
  const tightest = Math.min(...track.gaps.map((g) => windowMs(g.G, g.speed, g0, g.rise)));
  check(tightest >= 580, `${level.id}: a jump with only ${tightest.toFixed(0)} ms`);
  let stuck = 0;
  track.checkpoints.slice(0, 80).forEach((cp, i) => {
    const run = new Run(track);
    run.checkpoint = i;
    run.respawn();
    const drive = makeBot(run);
    for (let k = 0; k < 120 * 30 && run.car.s < cp.s + 400 && !run.falls; k++) { run.step(drive()); run.events.length = 0; }
    if (run.falls || run.car.s < cp.s + 400) stuck++;
  });
  check(!stuck, `${level.id}: ${stuck} checkpoints cannot be driven on from`);
  console.log(`\n${level.name} endless: ${track.gaps.length} jumps in ${(track.length / 1000).toFixed(1)} km, tightest ${tightest.toFixed(0)} ms`);
}

// steering feel
{
  const track = buildTrack(LEVELS[0]);
  const run = new Run(track);
  let t = 0;
  while (run.car.u < 0.9 && t < 1) { run.step({ ...emptyInput(), steer: 1 }); t += STEP; }
  check(t <= 0.08 + 1e-9, `steering takes ${(t * 1000).toFixed(0)} ms to reach 90%`);
  for (let i = 0; i < 30; i++) run.step({ ...emptyInput(), steer: 1 });
  let stop = 0;
  do { run.step(emptyInput()); stop += STEP; } while (run.car.lat !== 0 && stop < 1);
  check(stop <= 0.1 + 1e-9, `sideways motion takes ${(stop * 1000).toFixed(0)} ms to stop`);
  console.log(`\nSteering: 90% in ${(t * 1000).toFixed(0)} ms, stops in ${(stop * 1000).toFixed(0)} ms`);
  // drifting for half a second gives a boost on release
  const r2 = new Run(track);
  Object.assign(r2.car, { v: 40, s: 190 });
  for (let i = 0; i < 72; i++) r2.step({ ...emptyInput(), steer: 0.3, drift: true });
  check(Math.abs(r2.car.v - 35) < 0.01, `drift speed ${r2.car.v}`);
  for (let i = 0; i < 40; i++) r2.step(emptyInput());
  check(r2.car.v > 45.9, `drift boost speed ${r2.car.v}`);
  // restart is immediate
  r2.reset();
  check(r2.t === 0 && r2.car.s === track.start.s && !r2.finished, 'restart state');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
