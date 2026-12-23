// Every leaderboard in the game, in menu order. `low` is the best score anyone could plausibly send:
// firestore.rules is made from this list (npm run rules), so faked times below it are turned away.
import { ALL } from './levels/index.js';
import { COURSES } from './hc/courses.js';

export const BOARDS = [
  ...COURSES.map((c) => ({ id: `hc-${c.id}`, group: 'Puzzle', name: c.name, key: `hc:${c.id}`, low: Math.round(c.par * 620) })),
  ...ALL.map((l) => ({ id: `tr-${l.id}`, group: l.endless ? 'Endless' : l.hard ? 'Hardcore' : 'Relax', name: l.name, key: l.id, far: !!l.endless, low: l.endless ? -50000000 : null })),
];
export const boardFor = (key) => BOARDS.find((b) => b.key === key);
