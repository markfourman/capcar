import { straight, curve, slope, gap, boost, checkpoint, loop, flight, mark } from '../pieces.js';
import { gapFor } from '../tuning.js';

/** A jump with a press window this many milliseconds long. Relax keeps every one above half a second. */
const jump = (ms, { boosted = false, ...opts } = {}) => gap(gapFor(ms, 'ocean', 1, { boosted, rise: opts.rise }), opts);

export default {
  id: 'ocean',
  name: 'Ocean',
  theme: 'ocean',
  difficulty: 'Breezy',
  width: 11,
  bpm: 140,
  paintStrips: 0,
  seaLevel: -9,
  pieces: [
    straight(80),
    jump(640),                                                  // jump 1
    straight(64),
    jump(630, { rise: 0.4, bob: true }),                        // jump 2
    straight(28), curve(40, 100), straight(14), checkpoint(), straight(60),
    jump(620, { dx: 2 }),                                       // jump 3
    straight(64),
    jump(610, { rise: 0.4, bob: true, dx: -2 }),                // jump 4
    straight(36), checkpoint(), straight(10), boost(), straight(82),
    jump(600, { boosted: true }),                                                  // jump 5, boosted
    straight(30), mark('dive'), slope(50, -12.6), loop(18), slope(50, 12.6), straight(20), checkpoint(), straight(62),
    jump(580, { rise: 0.8, bob: true }),                        // jump 6
    straight(64),
    jump(570),                                                  // jump 7
    straight(26), slope(46, -5), straight(16), checkpoint(), mark('skim'), straight(56),
    flight(130, 180, { scenery: 'waves' }),
    straight(30), slope(46, 5), curve(-56, 66), straight(64),
    jump(560, { rise: 0.4, bob: true, dx: 2 }),                 // jump 8
    straight(36), checkpoint(), straight(10), boost(), straight(82),
    jump(550, { boosted: true }),                                                  // jump 9, boosted
    straight(64),
    jump(540, { rise: 0.4, bob: true, dx: -2 }),                // jump 10
    straight(30), checkpoint(), straight(54),
    mark('ship'),
    flight(130, 180, { scenery: 'ship', on: 'ship' }),
    mark('deck'),
    straight(90),
  ],
};
