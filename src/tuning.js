// Every handling number lives here. Open the game with ?debug=1 to tune them live.
export const TUNING = {
  // speed (m/s)
  cruise: 40,
  boostSpeed: 60,
  boostTime: 1.2,
  boostEase: 0.8,
  accel: 25,
  boostAccel: 90,
  // jumping
  jumpSpeed: 14,
  gravityRoad: 35,      // Sky and Ocean
  gravitySpace: 22,
  floatRoad: 28,        // Relax and Endless jumps hang longer
  floatSpace: 18,
  coyote: 0.16,         // Relax and Endless: how late a press can come after the edge
  coyoteHard: 0.08,
  coyoteAssist: 0.08,   // Assist adds this much more
  jumpBuffer: 0.18,
  jumpBufferHard: 0.12,
  edgeForgive: 0.4,
  runUp: 32,
  // steering
  steerTau: 0.03,       // smoothing: 90% of the thumb in about 70 ms
  steerLinear: 0.35,    // 0 = very soft near the middle, 1 = straight line
  steerSpeed: 14,       // sideways m/s at full lock
  flightSteerSpeed: 18,
  flightHalfWidth: 14,
  curvePush: 0.7,       // how hard bends push the car outward
  dragPx: 60,           // thumb travel for full lock
  // drift
  driftSpeed: 35,
  driftTurn: 1.6,
  driftHold: 0.5,
  driftBoostSpeed: 46,
  driftBoostTime: 0.5,
  // Hardcore: hold a drift through a bend to charge it. [seconds held, speed gain, seconds it lasts]
  charge: [[0.4, 0.14, 0.7], [0.95, 0.26, 1.1], [1.55, 0.4, 1.6]],
  bendK: 0.0045,        // tighter than this counts as a drift corner
  flowGain: 0.14,       // extra speed for staying on the racing line
  flowTime: 1.8,        // seconds on the line to get all of it
  lineHalf: 1.7,        // how far off the line still counts
  perfectMs: 45,        // a jump this close to the middle of its window is perfect
  // flight
  launchSpeed: 60,
  launchUp: 22,
  glideRoad: 14,
  glideSpace: 11,
  // respawn
  respawnTime: 0.6,
  splashTime: 0.45,     // Ocean falls wait a little longer, so the splash can be seen
  // camera
  camHeight: 3.5,
  camDist: 8,
  camDistBoost: 11,
  camDistFlight: 10,
  camLookAhead: 20,
  camLag: 0.12,
  fovRoad: 65,
  fovBoost: 85,
  fovFlight: 95,
};

/** Hardcore tracks run at pace 2: twice as fast along the road, and quicker to steer. */
export function speedsFor(pace = 1) {
  const quick = pace > 1;
  return {
    cruise: TUNING.cruise * pace, boost: TUNING.boostSpeed * pace, accel: TUNING.accel * pace, boostAccel: TUNING.boostAccel * pace,
    drift: TUNING.driftSpeed * pace, driftBoost: TUNING.driftBoostSpeed * pace, launch: TUNING.launchSpeed * pace,
    runUp: TUNING.runUp * pace, brake: 40 * pace,
    steer: TUNING.steerSpeed * (quick ? 1.5 : 1), flightSteer: TUNING.flightSteerSpeed * (quick ? 1.5 : 1),
    flightHalf: TUNING.flightHalfWidth * (quick ? 1.3 : 1),
    push: TUNING.curvePush / (quick ? 1.8 : 1),
  };
}

/** Jumps on the road. Flights use gravityFor. */
export const jumpGravity = (theme, pace = 1) => (pace > 1 ? gravityFor(theme) : theme === 'space' ? TUNING.floatSpace : TUNING.floatRoad);
export const coyoteFor = (pace = 1) => (pace > 1 ? TUNING.coyoteHard : TUNING.coyote);

export const gravityFor = (theme) => (theme === 'space' ? TUNING.gravitySpace : TUNING.gravityRoad);
export const glideFor = (theme) => (theme === 'space' ? TUNING.glideSpace : TUNING.glideRoad);

/** Seconds in the air for a jump that lands h metres higher than it left. */
export function airTime(g, h = 0, up = TUNING.jumpSpeed) {
  return (up + Math.sqrt(Math.max(0, up * up - 2 * g * h))) / g;
}

/** How long the player has to press Jump and still make it, in milliseconds. */
export function windowMs(gap, speed, g, rise = 0, coyote = TUNING.coyote) {
  return 1000 * (airTime(g, rise) - (gap - TUNING.edgeForgive) / speed + coyote);
}
/** The other way round: write how long the window should be, get the gap. */
export function gapFor(ms, theme, pace = 1, { boosted = false, rise = 0 } = {}) {
  const sp = speedsFor(pace), v = boosted ? sp.boost : sp.cruise;
  return Math.round((v * (airTime(jumpGravity(theme, pace), rise) + coyoteFor(pace) - ms / 1000) + TUNING.edgeForgive) * 10) / 10;
}
