import { straight, curve, gap, boost, checkpoint, loop, flight, mark } from '../pieces.js';
import { gapFor } from '../tuning.js';

/** A jump with a press window this many milliseconds long. Relax keeps every one above half a second. */
const jump = (ms, { boosted = false, ...opts } = {}) => gap(gapFor(ms, 'sky', 1, { boosted, rise: opts.rise }), opts);

export default {
  id: 'sky',
  name: 'Sky',
  theme: 'sky',
  difficulty: 'Start here',
  width: 12,
  bpm: 172,
  paintStrips: 0,   // how many jumps show the launch strip
  pieces: [
    straight(80),
    jump(680),                                                  // jump 1
    straight(64),
    jump(660, { dx: 2 }),                                       // jump 2
    straight(28), curve(34, 120), straight(14), checkpoint(), straight(60),
    jump(650),                                                  // jump 3
    straight(64),
    jump(630, { rise: 0.6, dx: -2 }),                           // jump 4
    straight(28), curve(-66, 64), straight(16), checkpoint(), straight(10), boost(), straight(82),
    jump(610, { boosted: true }),                                                  // jump 5, boosted
    straight(40), mark('loop'), loop(18), straight(34), checkpoint(), straight(60),
    jump(590, { dx: 2 }),                                       // jump 6
    straight(64),
    jump(580, { rise: -0.5, dx: -2 }),                          // jump 7
    straight(28), curve(58, 66), straight(16), checkpoint(), straight(10), boost(), straight(82),
    jump(560, { boosted: true }),                                                  // jump 8, boosted
    straight(30), checkpoint(), mark('cloud'), straight(48),
    flight(130, 180, { scenery: 'cloud' }),
    mark('sunrise'),
    straight(72),
  ],
};
