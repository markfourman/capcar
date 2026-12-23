import sky from './sky.js';
import ocean from './ocean.js';
import space from './space.js';
import { skyHard, oceanHard, spaceHard } from './hard.js';
import { ENDLESS } from '../endless.js';

export const MODES = { relax: [sky, ocean, space], hardcore: [skyHard, oceanHard, spaceHard] };
export const LEVELS = [...MODES.relax, ...MODES.hardcore];
/** Every card in the menu, in order: three Relax, three Hardcore, three Endless. */
export const ALL = [...LEVELS, ...ENDLESS];
