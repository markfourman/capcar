// Little helpers that turn a course description into the lists the rules and the view read.

export function course(id, name, info, make) {
  const L = {
    id, name, ...info, floor: -9,
    start: { x: 0, f: 4, y: 0, yaw: 0 },
    solids: [], saws: [], spikes: [], sweepers: [], crushers: [], pads: [], buttons: [], loops: [], pops: [], lasers: [], balls: [], fans: [], goal: null, route: [],
  };
  const solid = (kind, x0, x1, f0, f1, y0, y1, extra = {}) => {
    const s = { id: L.solids.length, kind, x0, x1, f0, f1, y0, y1, move: null, ...extra };
    L.solids.push(s);
    return s;
  };
  make({
    start: (x, f, y = 0, yaw = 0) => { L.start = { x, f, y, yaw }; },
    /** A block you can drive on; y is its top. */
    deck: (x0, x1, f0, f1, y = 0, extra = {}) => solid(extra.move ? 'move' : 'deck', x0, x1, f0, f1, y - (extra.thick || 2.4), y, extra),
    /** A tile that drops away a moment after you touch it. */
    crumble: (x0, x1, f0, f1, y = 0, delay = 0.4) => solid('crumble', x0, x1, f0, f1, y - 1, y, { delay }),
    /** An orange wall you can ride in the air and kick off. */
    wall: (x0, x1, f0, f1, y0 = -4, y1 = 5.5) => solid('wall', x0, x1, f0, f1, y0, y1),
    saw: (x, f, y, r, axis = 'f', move = null) => L.saws.push({ x, f, y, r, axis, move: move && { rail: true, ...move } }),
    /** Spikes that peek out, then shoot up. */
    pop: (x0, x1, f0, f1, period, phase = 0, y = 0) => L.pops.push({ x0, x1, f0, f1, y, period, phase }),
    /** A beam across the road that charges, then fires. Jump it or wait. Along x if f0 === f1, along f if x0 === x1. */
    laser: (x0, x1, f0, f1, period, phase = 0, y = 0.8) => L.lasers.push({ x0, x1, f0, f1, y, period, phase }),
    /** A wrecking ball swinging left and right over (x, f). */
    ball: (x, f, period, phase = 0, { r = 1.9, len = 9, swing = 0.62, y = 0 } = {}) => L.balls.push({ x, f, y, r, len, swing, period, phase }),
    /** A column of rising air. */
    fan: (x0, x1, f0, f1, y, h) => L.fans.push({ x0, x1, f0, f1, y, h }),
    spikes: (x0, x1, f0, f1, y = 0) => L.spikes.push({ x0, x1, f0, f1, y }),
    sweeper: (x, f, len, period, phase = 0, y = 0.75) => L.sweepers.push({ x, f, y, len, period, phase }),
    crusher: (x0, x1, f0, f1, period, phase, y = 0) => L.crushers.push({ x0, x1, f0, f1, y, period, phase, lift: 4.2, size: 3 }),
    pad: (kind, x0, x1, f0, f1, y = 0) => L.pads.push({ id: L.pads.length, kind, x0, x1, f0, f1, y }),
    /** A red (0) or blue (1) block. Every jump swaps which colour is solid; red starts solid. */
    swap: (x0, x1, f0, f1, phase, y = 0) => solid('swap', x0, x1, f0, f1, y - 1, y, { phase }),
    /** A tall barrier that drops when the switch of the same colour is pressed. */
    gate: (x0, x1, f0, f1, bit, y = 0, h = 4.5) => solid('gate', x0, x1, f0, f1, y, y + h, { bit }),
    /** Floor that only exists once the switch of the same colour is pressed. */
    bridge: (x0, x1, f0, f1, bit, y = 0) => solid('bridge', x0, x1, f0, f1, y - 1, y, { bit }),
    button: (x, f, bit, y = 0, r = 1.9) => L.buttons.push({ id: L.buttons.length, x, f, y, bit, x0: x - r, x1: x + r, f0: f - r, f1: f + r }),
    /** A loop the loop starting at (x, f): radius r, ending len further on and shift to the side. w: half width of the mouth. */
    loop: (x, f, y, r, len, shift, w = 2.6) => L.loops.push({ id: L.loops.length, x, f, y, r, len, shift, w }),
    goal: (x0, x1, f0, f1, y = 0) => { L.goal = { x0, x1, f0, f1, y }; },
    /** Points the course runs through, for the tests and the finish line arrow. */
    route: (...points) => { L.route = points.map(([x, f, y = 0, need = 0]) => ({ x, f, y, need })); },
  });
  return L;
}
