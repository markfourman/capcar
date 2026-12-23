// The Puzzle courses. x is right, f is forward, y is up, all in metres.
import { course } from './build.js';

const firstCut = course('first-cut', 'First Cut', { difficulty: 'Hard', sky: 'sky', look: 'meadow', par: 10, note: 'Jumps, saws and two sharp corners.' }, (c) => {
  c.deck(-5, 5, 0, 34);
  c.deck(-6, 6, 44, 84);
  c.saw(-2.8, 58, 0.2, 2);
  c.saw(2.8, 72, 0.2, 2);
  c.deck(-5, 5, 96, 118);
  c.deck(-6, 30, 118, 134);
  c.saw(-3.5, 131, 0.4, 1.8, 'f');
  c.deck(41, 68, 118, 134);
  c.saw(54, 119, 0.3, 1.9, 'x', { f: 14, period: 2.4 });
  c.deck(68, 84, 118, 146);
  c.deck(70, 82, 158, 188);
  c.goal(70, 82, 178, 188);
  c.route([0, 34], [0, 46], [0, 84], [0, 98], [0, 118], [8, 126], [30, 126], [43, 126], [66, 126], [76, 132], [76, 146], [76, 160], [76, 182]);
});

const switchback = course('switchback', 'Switchback', { difficulty: 'Harder', sky: 'sky', look: 'candy', par: 8.4, note: 'Narrow beams, hairpins and a climb. Ease off before the corners.' }, (c) => {
  c.deck(-5, 5, 0, 22);
  c.deck(-1.8, 1.8, 22, 52);
  c.saw(0, 38, 0.3, 1.6, 'f', { x: 5.5, period: 2.4 });
  c.deck(-6, 8, 52, 64);
  c.deck(18, 36, 52, 64);
  c.saw(35, 63, 0.4, 1.8, 'x');
  c.deck(26, 36, 32, 52);
  c.crumble(26, 36, 8, 20, 0, 0.55);
  c.deck(45, 62, 6, 20);
  c.deck(50, 62, 29, 40, 1.6);
  c.deck(50, 62, 50, 62, 3.2);
  c.saw(56, 56, 3.5, 1.7, 'f', { x: 4.5, period: 2.4 });
  c.deck(48, 64, 74, 92, 4.8);
  c.goal(48, 64, 82, 92, 4.8);
  c.route([0, 22], [0, 50], [3, 58], [12, 58], [24, 58], [31, 50], [31, 34], [31, 15], [40, 13], [52, 14], [56, 22], [56, 34, 1.6], [56, 56, 3.2], [56, 80, 4.8], [56, 86, 4.8]);
});

const crumble = course('crumble', 'Crumble Run', { difficulty: 'Harder', sky: 'sky', look: 'sunset', par: 9.3, note: 'Tiles that fall. Tap for a short hop, hold for a long one.' }, (c) => {
  c.deck(-5, 5, 0, 30);
  c.crumble(2.5, 8.5, 38, 48);
  c.crumble(-8.5, -2.5, 55, 65);
  c.crumble(2.5, 8.5, 72, 82);
  c.crumble(-8, -2, 89, 99);
  c.deck(-5, 9, 108, 138);
  c.spikes(-5, 9, 119, 121);
  c.spikes(-5, 9, 131, 133);
  // a saw hangs over this gap: tap to stay under it
  c.saw(2, 143, 4.3, 1.7, 'f');
  c.deck(-4, 8, 147, 160);
  for (let i = 0; i < 6; i++) c.crumble(-0.5, 4.5, 160 + i * 6, 166 + i * 6, 0, 0.32);
  c.deck(-5, 9, 207, 232);
  c.goal(-5, 9, 220, 232);
  c.route([0, 30], [5.5, 43], [-5.5, 60], [5.5, 77], [-5, 94], [2, 112], [2, 136], [2, 150], [2, 168], [2, 195], [2, 212], [2, 226]);
});

const grinder = course('grinder', 'Meat Grinder', { difficulty: 'Brutal', sky: 'ocean', look: 'teal', par: 8.9, note: 'Crushers, a spinning arm and a moving bridge. Brake is your friend.' }, (c) => {
  c.deck(-5, 5, 0, 30);
  c.deck(-4, 4, 30, 90);
  c.crusher(-5.2, 5.2, 44, 48, 2.4, 0);
  c.crusher(-5.2, 5.2, 60, 64, 2.4, 0.72);
  c.crusher(-5.2, 5.2, 76, 80, 2.4, 0.44);
  c.deck(-10, 10, 100, 124);
  c.sweeper(0, 112, 9.5, 3.6, 0);
  c.deck(-5, 5, 134, 150);
  c.deck(-4, 4, 152, 163, 0, { move: { f: 15, period: 4.8, hold: 0.18 }, thick: 1 });
  c.deck(-5, 5, 180, 212);
  c.saw(0, 194, 0.3, 1.9, 'f', { x: 3.4, period: 2.4 });
  c.saw(0, 194, 0.3, 1.9, 'f', { x: -3.4, period: 2.4 });
  c.goal(-5, 5, 202, 212);
  c.route([0, 30], [0, 54], [0, 70], [0, 92], [0, 103], [0, 122], [0, 136], [0, 148], [0, 172], [0, 184], [0, 206]);
});

const wallStreet = course('wall-street', 'Wall Street', { difficulty: 'Brutal', sky: 'sky', look: 'bluehour', par: 9, note: 'Jump at an orange wall to ride it. Press Jump again to kick off.' }, (c) => {
  c.deck(-5, 5, 0, 32);
  c.wall(5, 6.5, 24, 62);
  c.deck(-5, 5, 62, 90);
  c.wall(-7, -5.5, 80, 116);
  c.wall(5.5, 7, 110, 146);
  c.wall(-7, -5.5, 140, 172);
  c.deck(-5, 5, 172, 206, -1.5);
  c.saw(0, 188, -1.2, 1.9, 'f', { x: 3, period: 2.4 });
  c.goal(-5, 5, 196, 206, -1.5);
  c.route([0, 26], [4, 46, 1], [0, 70], [-4, 98, 1], [4, 126, 1], [-4, 156, 1], [0, 182, -1.5], [0, 200, -1.5]);
});

const lift = course('lift-off', 'Lift Off', { difficulty: 'Savage', sky: 'ocean', look: 'candy', par: 9, note: 'Launch pads, a lift and sliding blocks. Circle on the lift while it rises.' }, (c) => {
  c.deck(-5, 5, 0, 26);
  c.pad('jump', -5, 5, 20, 26);
  c.deck(-5, 5, 40, 62, 4);
  c.saw(0, 52, 4.3, 1.8, 'f', { x: 3.6, period: 2.4 });
  c.saw(0, 52, 4.3, 1.8, 'f', { x: -3.6, period: 2.4 });
  c.deck(-6, 6, 64, 76, 4, { move: { y: 6, period: 4.8, hold: 0.2, phase: 0.34 }, thick: 1 });
  c.deck(-5, 5, 79, 104, 10);
  c.spikes(-5, 5, 91, 93, 10);
  c.deck(-4, 4, 114, 124, 10, { move: { x: 8, period: 3.6, phase: 0, hold: 0.1 }, thick: 1 });
  c.deck(-4, 4, 134, 144, 10, { move: { x: -8, period: 3.6, phase: 0, hold: 0.1 }, thick: 1 });
  c.deck(-5, 5, 154, 178, 10);
  c.goal(-5, 5, 168, 178, 10);
  c.route([0, 18], [0, 44, 4], [0, 60, 4], [0, 70, 4], [0, 70, 10], [0, 83, 10], [0, 102, 10], [0, 119, 10], [0, 139, 10], [0, 158, 10], [0, 172, 10]);
});

const kitchen = course('hells-kitchen', "Hell's Kitchen", { difficulty: 'Nightmare', sky: 'sky', look: 'lava', par: 13.1, note: 'Everything at once. No checkpoints.' }, (c) => {
  c.deck(-5, 5, 0, 30);
  c.crumble(-4, 4, 38, 47);
  c.crumble(-4, 4, 55, 64);
  c.deck(-5, 5, 72, 100);
  c.spikes(-5, 5, 80, 82);
  c.crusher(-6.2, 6.2, 88, 92, 2.4, 0.1);
  c.wall(5, 6.5, 94, 134);
  c.deck(-5, 5, 134, 152);
  c.deck(-5, 40, 152, 166);
  c.saw(12, 154, 0.3, 2, 'x', { f: 10, period: 2.4 });
  c.saw(22, 164, 0.3, 2, 'x', { f: -10, period: 2.4 });
  c.pad('jump', 34, 40, 152, 166);
  c.deck(54, 76, 150, 168, 3);
  c.sweeper(66, 159, 8, 3.6, 0.25, 3.75);
  for (let i = 0; i < 4; i++) c.crumble(84 + i * 12, 92 + i * 12, 155, 163, 3, 0.35);
  c.deck(134, 158, 150, 168, 3);
  c.goal(146, 158, 150, 168, 3);
  c.route([0, 30], [0, 43], [0, 60], [0, 76], [0, 96], [4, 114, 1], [0, 140], [0, 156], [10, 159], [28, 159], [38, 159], [58, 159, 3], [74, 159, 3], [88, 159, 3], [100, 159, 3], [112, 159, 3], [124, 159, 3], [138, 159, 3], [152, 159, 3]);
});

const loopClub = course('loop-club', 'Loop Club', { difficulty: 'Hard', sky: 'sky', look: 'sunset', par: 13, note: 'Line up with the arrows. Too wide to jump, and braking drops you out.' }, (c) => {
  c.deck(-6, 6, 0, 40);
  c.loop(-3, 40, 0, 7, 22, 6);
  c.deck(-3, 9, 62, 98);
  c.saw(2, 82, 0.3, 1.8, 'f', { x: 4, period: 2.4 });
  c.deck(-5, 7, 108, 136);
  c.spikes(-5, 7, 118, 120);
  c.loop(3, 136, 0, 8, 23, -6);
  c.deck(-9, 3, 159, 189);
  c.saw(-5, 174, 0.3, 1.9, 'f', { x: 4, period: 2.4 });
  c.deck(-9, 3, 199, 219);
  c.loop(-3, 219, 0, 7, 22, 6);
  c.deck(-3, 9, 241, 271);
  c.goal(-3, 9, 259, 271);
  c.route([-2, 26], [-3, 38], [3, 68], [2, 96], [1, 112], [3, 134], [-3, 165], [-3, 187], [-3, 203], [-3, 217], [3, 247], [3, 265]);
});

const colourSwap = course('colour-swap', 'Colour Swap', { difficulty: 'Harder', sky: 'sky', look: 'bluehour', par: 11.5, note: 'Every jump swaps red and blue. Sometimes you need an extra hop, sometimes none.' }, (c) => {
  c.deck(-5, 5, 0, 28);
  c.swap(-4, 4, 36, 46, 1);
  c.swap(-4, 4, 54, 64, 0);
  c.deck(-5, 5, 72, 98);
  // blue again, but one jump from here would turn it off: hop once on the spot first
  c.swap(-5, 5, 106, 150, 1);
  c.saw(-2.4, 122, 0.3, 1.9, 'f');
  c.saw(2.4, 137, 0.3, 1.9, 'f');
  c.deck(-5, 5, 158, 176);
  c.swap(-4, 4, 184, 194, 1);
  c.swap(-4, 4, 201, 211, 0);
  c.swap(-4, 4, 218, 228, 1);
  c.swap(-4, 4, 235, 245, 0);
  c.deck(-5, 5, 252, 276);
  c.goal(-5, 5, 264, 276);
  c.route([0, 28], [0, 42], [0, 60], [0, 76], [0, 94], [0, 112], [2.5, 122], [-2.5, 137], [0, 148], [0, 164], [0, 190], [0, 206], [0, 223], [0, 240], [0, 256], [0, 270]);
});

const lockAndKey = course('lock-and-key', 'Lock and Key', { difficulty: 'Brutal', sky: 'sky', look: 'meadow', par: 10, note: 'Yellow switch opens the yellow gate. Purple switch builds the purple bridge.' }, (c) => {
  c.deck(-6, 6, 0, 90);
  c.deck(13, 33, 20, 58);
  c.button(23, 40, 1);
  c.gate(-6, 6, 62, 63.5, 1);
  c.deck(-33, -13, 64, 98);
  c.button(-23, 81, 2);
  c.sweeper(-23, 81, 7.5, 3.6, 0.1);
  c.bridge(-3, 3, 90, 130, 2);
  c.saw(0, 110, 0.3, 1.5, 'f', { y: 5, period: 2.4 });
  c.deck(-6, 6, 130, 176);
  c.spikes(-6, 6, 144, 146);
  c.saw(-3, 160, 0.3, 2, 'f', { x: 6, period: 2.4 });
  c.goal(-6, 6, 166, 176);
  c.route([0, 24], [10, 34], [23, 40, 0, 1], [16, 48], [3, 52], [0, 58], [0, 70, 0, 1], [-9, 74], [-23, 81, 0, 3], [-9, 86], [0, 88], [0, 100], [0, 128], [0, 140], [0, 154], [0, 172]);
});

const popQuiz = course('pop-quiz', 'Pop Quiz', { difficulty: 'Hard', sky: 'sky', look: 'desert', par: 7.8, note: 'Spikes peek out before they shoot up. Go while they are flat, or jump.' }, (c) => {
  c.deck(-6, 6, 0, 60);
  c.pop(-6, 6, 34, 38, 2.4, 0.5);
  c.pop(-6, 6, 50, 54, 2.4, 0.2);
  c.deck(-6, 6, 70, 120);
  // left, right, left: weave between the ones that are up
  c.pop(-6, 0, 78, 84, 2.4, 0);
  c.pop(0, 6, 78, 84, 2.4, 0.5);
  c.pop(-6, 0, 92, 98, 2.4, 0.5);
  c.pop(0, 6, 92, 98, 2.4, 0);
  c.pop(-6, 6, 108, 112, 2.4, 0.3);
  c.deck(-6, 26, 130, 146);
  c.pop(6, 10, 130, 146, 2.4, 0.4);
  c.pop(17, 21, 130, 146, 2.4, 0.9);
  c.deck(36, 60, 130, 146);
  c.saw(42, 131.5, 0.3, 1.8, 'x', { f: 13, period: 2.4 });
  c.goal(48, 60, 130, 146);
  c.route([0, 30], [0, 44], [0, 58], [0, 74], [-1, 88], [0, 104], [0, 118], [2, 136], [13, 138], [24, 138], [39, 138], [54, 138]);
});

const lightShow = course('light-show', 'Light Show', { difficulty: 'Hard', sky: 'sky', look: 'neon', par: 8, note: 'Beams glow thin before they fire. Hop over, or slip through while they charge.' }, (c) => {
  c.deck(-5, 5, 0, 74);
  c.laser(-5, 5, 34, 34, 2.4, 0.1);
  c.laser(-5, 5, 48, 48, 2.4, 0.6);
  c.laser(-5, 5, 62, 62, 2.4, 0.3);
  c.crumble(-3, 3, 82, 92);
  c.laser(-3, 3, 87, 87, 2.4, 0.55);
  c.deck(-5, 5, 100, 116);
  c.deck(-24, 5, 116, 130);
  c.laser(-6, -6, 116, 130, 2.4, 0.2);
  c.laser(-14, -14, 116, 130, 2.4, 0.7);
  c.deck(-24, -12, 140, 186);
  // two heights: too tall to hop, so wait for the dark
  c.laser(-24, -12, 156, 156, 2.4, 0.35);
  c.laser(-24, -12, 156, 156, 2.4, 0.35, 2.4);
  c.laser(-24, -12, 170, 170, 2.4, 0.8);
  c.goal(-24, -12, 176, 186);
  c.route([0, 30], [0, 44], [0, 58], [0, 72], [0, 88], [0, 104], [-2, 122], [-10, 123], [-18, 124], [-18, 144], [-18, 162], [-18, 181]);
});

const wreckingYard = course('wrecking-yard', 'Wrecking Yard', { difficulty: 'Harder', sky: 'sky', look: 'sunset', par: 8.2, note: 'Wrecking balls keep perfect time. The painted arc shows where they reach.' }, (c) => {
  c.deck(-6, 6, 0, 84);
  c.ball(0, 36, 2.4, 0);
  c.ball(0, 52, 2.4, 0.25);
  c.ball(0, 68, 2.4, 0.5);
  c.deck(-1.9, 1.9, 84, 116);
  c.ball(0, 94, 2.4, 0.1, { r: 1.7 });
  c.ball(0, 108, 2.4, 0.6, { r: 1.7 });
  c.deck(-8, 8, 126, 158);
  c.ball(-4, 142, 2.4, 0, { swing: 0.45 });
  c.ball(4, 142, 2.4, 0.5, { swing: 0.45 });
  c.deck(-5, 5, 168, 196);
  c.ball(0, 180, 2.4, 0.3);
  c.goal(-5, 5, 186, 196);
  c.route([0, 30], [0, 44], [0, 60], [0, 78], [0, 101], [0, 115], [0, 130], [0, 156], [0, 172], [0, 191]);
});

const hotAir = course('hot-air', 'Hot Air', { difficulty: 'Harder', sky: 'sky', look: 'meadow', par: 8.6, note: 'Drive into rising air and it carries you up. Steer while you float.' }, (c) => {
  c.deck(-5, 5, 0, 30);
  c.fan(-5, 5, 32, 52, -7, 14);
  c.deck(-5, 5, 60, 80, 5);
  c.spikes(-5, 5, 69, 71, 5);
  c.fan(-5, 5, 83, 97, -4, 15);
  c.fan(5, 17, 97, 113, -2, 16);
  c.saw(11, 105, 5.5, 1.8, 'f', { x: 5, period: 2.4 });
  c.deck(4, 18, 120, 142, 9);
  c.pop(4, 18, 130, 134, 2.4, 0.4, 9);
  c.fan(4, 18, 146, 176, 0, 14);
  c.saw(8, 156, 10, 1.9, 'f', { y: 6, period: 2.4 });
  c.saw(14, 168, 16, 1.9, 'f', { y: -6, period: 2.4 });
  c.deck(4, 18, 184, 206, 9);
  c.goal(4, 18, 194, 206, 9);
  c.route([0, 28], [0, 48, 3], [0, 63, 5], [0, 78, 5], [1, 95, 8], [9, 111, 9], [11, 124, 9], [11, 140, 9], [11, 160, 9], [11, 176, 10], [11, 188, 9], [11, 200, 9]);
});

const fullSend = course('full-send', 'Full Send', { difficulty: 'Brutal', sky: 'sky', look: 'candy', par: 8.6, note: 'Blue pads fire you off. Jump at the very end for the longest gaps.' }, (c) => {
  c.deck(-5, 5, 0, 40);
  c.pad('boost', -5, 5, 24, 32);
  c.deck(-5, 5, 61, 96);
  c.saw(-2.6, 74, 0.2, 2);
  c.pad('boost', -5, 5, 80, 88);
  c.deck(-6, 6, 117, 150);
  c.crusher(-7, 7, 128, 132, 2.4, 0.2);
  c.pad('boost', -6, 6, 136, 142);
  c.wall(6, 7.5, 154, 194);
  c.deck(-8, 4, 198, 236);
  c.laser(-8, 4, 210, 210, 2.4, 0.5);
  c.pad('boost', -8, 4, 218, 226);
  c.deck(-9, 5, 257, 284);
  c.goal(-9, 5, 268, 284);
  c.route([0, 28], [0, 39], [0, 64], [1, 84], [0, 95], [0, 121], [0, 134], [1, 149], [5, 174, 1], [-2, 203], [-2, 222], [-2, 235], [-2, 261], [-2, 276]);
});

const pinball = course('pinball', 'Pinball Alley', { difficulty: 'Brutal', sky: 'sky', look: 'neon', par: 10.6, note: 'Kick from wall to wall. There is no floor.' }, (c) => {
  c.deck(-5, 5, 0, 30);
  c.wall(5.5, 7, 28, 62);
  c.wall(-7, -5.5, 56, 92);
  c.wall(5.5, 7, 86, 122);
  c.deck(-5, 5, 124, 146);
  c.ball(0, 136, 2.4, 0.2);
  c.wall(-7, -5.5, 142, 178);
  c.wall(5.5, 7, 172, 206);
  c.deck(-5, 5, 208, 222);
  c.sweeper(0, 215, 5.5, 3.6, 0);
  c.crumble(-3, 3, 230, 240);
  c.deck(-5, 5, 248, 264);
  c.goal(-5, 5, 254, 264);
  c.route([1, 26], [4, 46, 1], [-4, 74, 1], [4, 104, 1], [0, 128], [-1, 144], [-4, 160, 1], [4, 190, 1], [0, 210], [0, 221], [0, 235], [0, 251], [0, 260]);
});

const doubleCross = course('double-cross', 'Double Cross', { difficulty: 'Savage', sky: 'sky', look: 'bluehour', par: 10, note: 'Red and blue swap with every jump, even the ones you did not want.' }, (c) => {
  c.deck(-5, 5, 0, 26);
  c.swap(-5, 5, 34, 58, 1);
  c.laser(-5, 5, 46, 46, 2.4, 0.4);
  c.swap(-5, 5, 66, 90, 0);
  c.pop(-5, 5, 76, 80, 2.4, 0.1);
  c.deck(-5, 5, 98, 124);
  c.deck(14, 30, 100, 124);
  c.button(22, 113, 1);
  c.gate(-5, 5, 122, 123.5, 1);
  c.swap(-4, 4, 132, 142, 1);
  c.swap(-4, 4, 149, 159, 0);
  c.swap(-4, 4, 166, 176, 1);
  c.saw(0, 171, 3.6, 1.5, 'f', { x: 4, period: 2.4 });
  c.deck(-5, 5, 184, 212);
  c.ball(0, 196, 2.4, 0.4);
  c.goal(-5, 5, 202, 212);
  c.route([0, 26], [0, 40], [0, 56], [0, 70], [0, 88], [0, 102], [12, 108], [22, 113, 0, 1], [14, 117], [2, 118, 0, 1], [0, 126], [0, 138], [0, 155], [0, 171], [0, 188], [0, 207]);
});

const clockwork = course('clockwork', 'Clockwork', { difficulty: 'Savage', sky: 'ocean', look: 'teal', par: 9.3, note: 'Every part runs on the same beat. Learn it once and it never changes.' }, (c) => {
  c.deck(-5, 5, 0, 30);
  c.deck(-4, 4, 38, 48, 0, { move: { x: 7, period: 4.8, hold: 0.14 }, thick: 1 });
  c.deck(-9, 9, 58, 80);
  c.sweeper(0, 69, 8.5, 3.6, 0.1);
  c.deck(-4, 4, 90, 100, 0, { move: { f: 14, period: 4.8, hold: 0.16, phase: 0.4 }, thick: 1 });
  c.deck(-5, 5, 122, 164);
  c.crusher(-6.2, 6.2, 130, 134, 2.4, 0);
  c.crusher(-6.2, 6.2, 142, 146, 2.4, 0.5);
  c.crusher(-6.2, 6.2, 154, 158, 2.4, 0);
  c.deck(-4, 4, 173, 183, 0, { move: { y: 5, period: 4.8, hold: 0.16, phase: 0.6 }, thick: 1 });
  c.deck(-6, 6, 191, 218, 4);
  c.saw(-4, 202, 4.3, 1.8, 'f', { x: 8, period: 2.4 });
  c.goal(-6, 6, 208, 218, 4);
  c.route([0, 29], [2, 43], [0, 61], [0, 79], [0, 95], [0, 110], [0, 126], [0, 138], [0, 150], [0, 163], [0, 178], [0, 194, 4], [0, 213, 4]);
});

const iceBreaker = course('ice-breaker', 'Ice Breaker', { difficulty: 'Savage', sky: 'ocean', look: 'ice', par: 12.2, note: 'Thin ice, a loop and a long climb. Keep moving.' }, (c) => {
  c.deck(-6, 6, 0, 32);
  for (let i = 0; i < 5; i++) c.crumble(i % 2 ? -7 : 0, i % 2 ? 0 : 7, 38 + i * 13, 46 + i * 13, 0, 0.35);
  c.deck(-6, 6, 104, 132);
  c.pop(-6, 6, 114, 118, 2.4, 0.6);
  c.loop(-2, 132, 0, 7, 22, 5);
  c.deck(-3, 9, 154, 180);
  c.saw(-1, 166, 0.3, 1.8, 'f', { x: 8, period: 2.4 });
  c.deck(-2, 8, 189, 199, 1.7);
  c.deck(-2, 8, 208, 218, 3.4);
  c.laser(-2, 8, 213, 213, 2.4, 0.2, 4.2);
  c.fan(-2, 8, 220, 236, -2, 15);
  c.deck(-3, 9, 242, 264, 8);
  c.goal(-3, 9, 252, 264, 8);
  c.route([1, 30], [3, 42], [-3, 55], [3, 68], [-3, 81], [3, 94], [0, 108], [-2, 130], [3, 160], [3, 178], [3, 194, 1.7], [3, 215, 3.4], [3, 232, 6], [3, 246, 8], [3, 258, 8]);
});

const capItOff = course('cap-it-off', 'Cap It Off', { difficulty: 'Nightmare', sky: 'sky', look: 'lava', par: 13.5, note: 'The last one. Everything you have learned, once.' }, (c) => {
  c.deck(-5, 5, 0, 44);
  c.pop(-5, 5, 30, 34, 2.4, 0.4);
  c.swap(-4, 4, 52, 64, 1);
  c.deck(-5, 5, 72, 104);
  c.ball(0, 84, 2.4, 0.1);
  c.laser(-5, 5, 95, 95, 2.4, 0.5);
  c.wall(5, 6.5, 102, 140);
  c.deck(-6, 6, 142, 168);
  c.crusher(-7, 7, 152, 156, 2.4, 0.3);
  c.loop(-2, 168, 0, 7, 22, 5);
  c.deck(-4, 10, 190, 214);
  c.pad('boost', -4, 10, 200, 208);
  c.deck(-4, 10, 236, 256);
  c.sweeper(3, 246, 6.5, 3.6, 0.4);
  c.crumble(-1, 7, 264, 273, 0, 0.35);
  c.fan(-2, 8, 276, 292, -4, 15);
  c.deck(-4, 10, 298, 330, 6);
  c.saw(-1, 312, 6.3, 1.9, 'f', { x: 8, period: 2.4 });
  c.goal(-4, 10, 318, 330, 6);
  c.route([0, 26], [0, 42], [0, 58], [0, 76], [0, 90], [1, 102], [4, 122, 1], [0, 146], [-2, 166], [3, 194], [3, 212], [3, 240], [3, 254], [3, 268], [3, 288, 5], [3, 302, 6], [3, 324, 6]);
});

export const COURSES = [firstCut, popQuiz, loopClub, lightShow, colourSwap, wreckingYard, switchback, hotAir, crumble, lockAndKey, grinder, fullSend, wallStreet, pinball, lift, doubleCross, clockwork, iceBreaker, kitchen, capItOff];
