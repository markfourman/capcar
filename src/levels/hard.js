// The Hardcore tracks: twice the speed. Corners want a drift, the painted line builds speed,
// and side roads are quicker if you can take their jumps. The S rank needs all three.
import { straight, curve, slope, gap, boost, checkpoint, loop, corkscrew, flight, mark, fork, merge } from '../pieces.js';
import { gapFor } from '../tuning.js';

const PACE = 2;
/** A jump with a press window this many milliseconds long. */
const jumps = (theme) => (ms, { boosted = false, ...opts } = {}) => gap(gapFor(ms, theme, PACE, { boosted, rise: opts.rise }), opts);
/** A corner tight enough to need a drift. + is right. */
const drift = (angle, radius = 112) => curve(angle, radius);
const save = [straight(34), checkpoint(), straight(116)];

const sky = jumps('sky');
export const skyHard = {
  id: 'sky-hard', name: 'Sky', theme: 'sky', pace: PACE, hard: true, difficulty: 'Fast', width: 14, bpm: 172, paintStrips: 0,
  pieces: [
    straight(170),
    sky(300),                                                   // jump 1
    straight(90), drift(75), straight(90), drift(-75), ...save,
    sky(290, { dx: 3 }),                                        // jump 2
    straight(80), checkpoint(), straight(20),
    fork(1), straight(250), curve(-26, 420), straight(190), merge(),
    straight(90), drift(-100), straight(60), drift(100), ...save,
    sky(270, { rise: 0.8, dx: -3 }),                            // jump 3
    straight(90), mark('loop'), loop(32), straight(80), drift(82), ...save,
    sky(260),                                                   // jump 4
    straight(70), drift(-120, 118), straight(60), checkpoint(), straight(30), boost(), straight(165),
    sky(260, { boosted: true }),                                // jump 5
    straight(100),
    fork(-1), straight(300), curve(24, 420), straight(180), merge(),
    straight(60), checkpoint(), mark('cloud'), straight(110),
    flight(270, 350, { scenery: 'cloud' }),
    mark('sunrise'),
    straight(80), checkpoint(), straight(60), drift(70, 104), straight(26), drift(-140, 104), straight(26), drift(70, 104), ...save,
    sky(250, { dx: 3 }),                                        // jump 6
    straight(90),
    sky(240, { dx: -4 }),                                       // jump 7
    straight(200),
  ],
};

const sea = jumps('ocean');
export const oceanHard = {
  id: 'ocean-hard', name: 'Ocean', theme: 'ocean', pace: PACE, hard: true, difficulty: 'Faster', width: 13, bpm: 140, paintStrips: 0, seaLevel: -9,
  pieces: [
    straight(170),
    sea(280),                                                   // jump 1
    straight(90), drift(-88), ...save,
    sea(270, { rise: 0.6, bob: true }),                         // jump 2
    straight(80), drift(110, 116), straight(60), drift(-90), straight(60), checkpoint(), straight(30),
    fork(-1), straight(260), curve(-24, 440), straight(190), merge(),
    straight(110),
    sea(260, { dx: 3 }),                                        // jump 3
    straight(60), mark('dive'), slope(90, -14), loop(30), slope(90, 14), straight(40), checkpoint(), straight(60),
    drift(95), straight(28), drift(-95), ...save,
    sea(250, { rise: 1.0, bob: true }),                         // jump 4
    straight(80), slope(90, -5), straight(40), checkpoint(), mark('skim'), straight(110),
    flight(270, 350, { scenery: 'waves' }),
    straight(60), slope(90, 5), straight(30), drift(-128, 118), straight(60), checkpoint(), straight(30), boost(), straight(165),
    sea(250, { boosted: true }),                                // jump 5
    straight(110),
    fork(1), straight(280), curve(26, 420), straight(180), merge(),
    straight(60), checkpoint(), straight(50), drift(64, 104), straight(24), drift(-128, 104), straight(24), drift(128, 104), ...save,
    sea(240, { dx: 4 }),                                        // jump 6
    straight(90),
    sea(230, { rise: 0.8, bob: true, dx: -4 }),                 // jump 7
    straight(50), checkpoint(), straight(110),
    mark('ship'),
    flight(270, 350, { scenery: 'ship', on: 'ship' }),
    mark('deck'),
    straight(140),
  ],
};

const moon = jumps('space');
export const spaceHard = {
  id: 'space-hard', name: 'Space', theme: 'space', pace: PACE, hard: true, difficulty: 'Brutal', width: 12, bpm: 174, paintStrips: 0,
  pieces: [
    straight(170),
    moon(260),                                                  // jump 1
    straight(80), drift(100), straight(24), drift(-100), ...save,
    moon(250, { dx: 3 }),                                       // jump 2
    straight(80), checkpoint(), straight(20),
    fork(-1), straight(330), curve(-20, 500), straight(300), merge(),
    straight(60), drift(130, 114), ...save,
    moon(240, { rise: 2 }),                                     // jump 3
    straight(80), mark('corkscrew'), corkscrew(260, 14), straight(60), drift(-115, 108), ...save,
    moon(240, { dx: -3 }),                                      // jump 4
    straight(60), checkpoint(), straight(110),
    flight(365, 440, { scenery: 'rocks' }),
    straight(60), drift(75, 102), straight(20), drift(-150, 102), straight(20), drift(75, 102), straight(60), checkpoint(), straight(30), boost(), straight(165),
    moon(230, { boosted: true }),                               // jump 5
    straight(110),
    fork(1), straight(360), curve(22, 460), straight(280), merge(),
    straight(60), checkpoint(), straight(110),
    flight(365, 440, { scenery: 'planet' }),
    straight(60), drift(-90, 100), straight(20), drift(90, 100), ...save,
    moon(220, { rise: 2, dx: 3 }),                              // jump 6
    straight(80),
    moon(210, { dx: -4 }),                                      // jump 7
    straight(60), checkpoint(), mark('station'), straight(110),
    flight(365, 440, { scenery: 'station' }),
    straight(140),
  ],
};
