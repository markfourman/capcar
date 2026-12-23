import { straight, curve, gap, boost, checkpoint, corkscrew, flight, mark } from '../pieces.js';
import { gapFor } from '../tuning.js';

/** A jump with a press window this many milliseconds long. Relax keeps every one above half a second. */
const jump = (ms, { boosted = false, ...opts } = {}) => gap(gapFor(ms, 'space', 1, { boosted, rise: opts.rise }), opts);

export default {
  id: 'space',
  name: 'Space',
  theme: 'space',
  difficulty: 'Floaty',
  width: 10,
  bpm: 174,
  paintStrips: 0,
  pieces: [
    straight(80),
    jump(620),                                                  // jump 1
    straight(62),
    jump(610, { dx: 2 }),                                       // jump 2
    straight(34), checkpoint(), straight(10), boost(), straight(82),
    jump(600, { boosted: true }),                                                  // jump 3, boosted
    straight(28), curve(-50, 90), straight(14), checkpoint(), straight(60),
    jump(590, { rise: 1.5 }),                                   // jump 4
    straight(30), mark('corkscrew'), corkscrew(130), straight(14), checkpoint(), straight(62),
    jump(580),                                                  // jump 5
    straight(62),
    jump(570, { rise: -1.0, dx: -2 }),                          // jump 6
    straight(30), checkpoint(), straight(50),
    flight(170, 220, { scenery: 'rocks' }),
    straight(28), curve(56, 68), straight(14), checkpoint(), straight(10), boost(), straight(82),
    jump(570, { boosted: true }),                                                  // jump 7, boosted
    straight(62),
    jump(560),                                                  // jump 8
    straight(30), checkpoint(), straight(50),
    flight(170, 220, { scenery: 'planet' }),
    straight(20), checkpoint(), straight(62),
    jump(550, { rise: 1.5, dx: 2 }),                            // jump 9
    straight(34), boost(), straight(82),
    jump(540, { boosted: true }),                                                  // jump 10, boosted
    straight(20), checkpoint(), straight(62),
    jump(530),                                                  // jump 11
    straight(62),
    jump(520, { dx: -2 }),                                      // jump 12
    straight(30), checkpoint(), mark('station'), straight(50),
    flight(170, 220, { scenery: 'station' }),
    straight(70),
  ],
};
