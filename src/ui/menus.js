// Screens, level cards, settings and the results slam.
import * as THREE from 'three';
import { LOOKS, BIT_COLOUR, SWAP_COLOUR } from '../hc/view.js';
import { ALL } from '../levels/index.js';
import { formatTime, slot } from '../save.js';
import { VEHICLES } from '../look/carModel.js';
import thumbs from '../thumbs.js';
import { COURSES } from '../hc/courses.js';
import { bestKey } from '../hc/game.js';

const $ = (id) => document.getElementById(id);
const FALLBACK = {
  sky: 'linear-gradient(170deg,#3f74c9,#ffc08a 62%,#a97f9f)',
  ocean: 'linear-gradient(180deg,#0d55a8,#b6dcee 52%,#0c5070 54%,#033a52)',
  space: 'radial-gradient(circle at 50% 135%,#1c6cd8 0 42%,#0b2a66 52%,#02030a 68%)',
};

export function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  document.body.classList.toggle('playing', id === null);
}

const ICON = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
/** base: where the mode's three tracks start in ALL. Puzzle has its own list of courses. */
export const MODE_LIST = [
  { id: 'puzzle', name: 'Puzzle', line: 'Obstacle courses', hint: 'Saws, lasers, crushers and loops, with instant retries. Hold Jump longer to jump further. Brake slows you down to wait for a gap.', icon: ICON('<circle cx="12" cy="12" r="5"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4M5.300 5.300l2.800 2.800M15.900 15.900l2.800 2.800M18.700 5.300l-2.800 2.800M8.100 15.900l-2.800 2.800"/>') },
  { id: 'hardcore', name: 'Hardcore', base: 3, line: 'Fast drift racing', hint: 'Hold Drift through the corners with arrow boards, then let go for a boost. Follow the painted line to build speed. Side roads are quicker. An S rank needs all three.', icon: ICON('<path d="M4 5l7 7-7 7M12.500 5l7 7-7 7"/>') },
  { id: 'relax', name: 'Relax', base: 0, line: 'Easy jumps, big air', hint: 'Steer with one thumb and jump with the other. Press any time the car is on green. In a flight, hold Jump to glide and let go to dive.', icon: ICON('<circle cx="12" cy="9" r="4"/><path d="M2.500 16.500c2.400-1.800 4.700-1.800 7.100 0s4.700 1.800 7.100 0 3.400-1.700 4.800-1M4 21c2-1.300 4-1.300 6 0s4 1.300 6 0 3-1.200 4-.7"/>') },
  { id: 'endless', name: 'Endless', base: 6, line: 'No timer, no finish', hint: 'Easy jumps and a road that never ends. If you fall, you are back on it within a couple of seconds.', icon: ICON('<path d="M12 12c-2-2.700-3.700-4-5.700-4a4 4 0 1 0 0 8c2 0 3.700-1.300 5.700-4s3.700-4 5.700-4a4 4 0 1 1 0 8c-2 0-3.700-1.300-5.700-4z"/>') },
];
export const modeOf = (id) => MODE_LIST.find((m) => m.id === id) || MODE_LIST[0];
export const distanceText = (m) => (m < 1000 ? `${Math.floor(m)} m` : `${(Math.floor(m / 10) / 100).toFixed(2)} km`);

/** The tracks of a mode, each with its best result so far. */
function tracksOf(mode, save) {
  const assist = save.settings.assist;
  if (mode.id === 'puzzle') return COURSES.map((c, i) => ({ i, name: c.name, level: c.difficulty, course: c, best: save.best[bestKey(c, assist)] }));
  return ALL.slice(mode.base, mode.base + 3).map((l, i) => ({ i, name: l.name, level: l.difficulty, theme: l.theme, pic: thumbs[l.id] || thumbs[l.theme], endless: !!l.endless, best: save.best[l.endless ? l.id : slot(l.id, assist)] }));
}

/** What the big button on the home screen starts: the last mode's next unbeaten track, or an easy first one. */
export function upNext(save) {
  const last = save.settings.last;
  const mode = modeOf(last?.mode || 'relax'), list = tracksOf(mode, save);
  const now = list[Math.min(list.length - 1, last?.i || 0)];
  const pick = !last || !now.best || mode.id === 'endless' ? now : list.find((t) => t.i > now.i && !t.best) || list.find((t) => !t.best) || now;
  return { mode, i: pick.i, name: pick.name, fresh: !last };
}

export function renderHome(save, choose) {
  const next = upNext(save), play = $('play');
  play.querySelector('small').textContent = next.fresh ? 'Start here' : 'Keep going';
  play.querySelector('b').textContent = `${next.mode.name}: ${next.name}`;
  const box = $('modes');
  box.textContent = '';
  for (const m of MODE_LIST) {
    const list = tracksOf(m, save), done = list.filter((t) => t.best).length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.dataset.mode = m.id;
    b.innerHTML = `${m.icon}<b></b><small></small>`;
    b.querySelector('b').textContent = m.name;
    b.querySelector('small').textContent = !done ? m.line : m.id === 'endless' ? `Longest ${distanceText(Math.max(...list.map((t) => t.best?.dist || 0)))}` : `${done} of ${list.length} finished`;
    b.addEventListener('click', () => choose(m.id));
    box.appendChild(b);
  }
}

/** pick(mode, i): starts track i of that mode. */
export function renderCards(save, pick, changed) {
  const mode = modeOf(save.settings.mode), tabs = $('tabs');
  tabs.textContent = '';
  for (const m of MODE_LIST) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.name;
    b.dataset.mode = m.id;
    b.classList.toggle('sel', m === mode);
    b.setAttribute('aria-pressed', m === mode);
    b.onclick = () => { save.settings.mode = m.id; changed(); renderCards(save, pick, changed); };
    tabs.appendChild(b);
  }
  $('mode-name').textContent = mode.name;
  $('mode-hint').textContent = mode.hint;
  const box = $('cards'), assist = save.settings.assist, list = tracksOf(mode, save);
  box.textContent = '';
  const next = list.findIndex((t) => !t.best);
  for (const t of list) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `card${t.course ? '' : ' big'}${t.i === next && next > 0 ? ' next' : ''}`;
    card.innerHTML = '<div class="pic"></div><div class="info"><b></b><small class="d"></small><small class="t"></small></div><span class="rank"></span>';
    card.querySelector('.pic').style.background = t.course ? `url(${courseMap(t.course)}) center/contain no-repeat ${mapBack(t.course)}` : t.pic ? `url(${t.pic}) center/cover` : FALLBACK[t.theme];
    card.querySelector('b').textContent = `${t.i + 1}. ${t.name}`;
    card.querySelector('.d').textContent = t.level;
    card.querySelector('.t').textContent = t.endless ? (t.best ? `Longest ${distanceText(t.best.dist)}` : 'Not driven yet') : t.best ? `Best ${formatTime(t.best.time)}${assist ? ' (assist)' : ''}` : 'Not finished yet';
    card.querySelector('.rank').textContent = (!t.endless && t.best?.rank) || '';
    card.addEventListener('click', () => pick(mode.id, t.i));
    box.appendChild(card);
  }
  // open on the first one you have not finished
  box.scrollLeft = 0;
  $('levels').scrollTop = 0;
  if (next > 0) requestAnimationFrame(() => {
    const card = box.children[next];
    if (!card) return;
    if (box.scrollWidth > box.clientWidth + 4) box.scrollLeft = card.offsetLeft - box.offsetLeft - (box.clientWidth - card.clientWidth) / 2;
    else if (next > 2) $('levels').scrollTop = card.offsetTop - $('levels').clientHeight / 2 + card.clientHeight / 2;
  });
}

const mapBack = (course) => `#${new THREE.Color((LOOKS[course.look] || LOOKS.meadow).zenith).multiplyScalar(0.45).getHexString()}`;

/** A little map of each course: blocks, walls and saws, start on the left. */
function courseMap(course) {
  const c = document.createElement('canvas');
  c.width = 420; c.height = 200;
  const g = c.getContext('2d');
  const look = LOOKS[course.look] || LOOKS.meadow;
  g.fillStyle = mapBack(course);
  g.fillRect(0, 0, c.width, c.height);
  const all = course.solids;
  const x0 = Math.min(...all.map((s) => s.x0)), x1 = Math.max(...all.map((s) => s.x1));
  const f0 = Math.min(...all.map((s) => s.f0)), f1 = Math.max(...all.map((s) => s.f1));
  // forward runs left to right
  const k = Math.min((c.width - 24) / (f1 - f0), (c.height - 24) / (x1 - x0));
  const ox = (c.width - (f1 - f0) * k) / 2, oy = (c.height - (x1 - x0) * k) / 2;
  const box = (s, fill) => { g.fillStyle = fill; g.fillRect(ox + (s.f0 - f0) * k, oy + (s.x0 - x0) * k, (s.f1 - s.f0) * k, Math.max(3, (s.x1 - s.x0) * k)); };
  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  for (const s of all) box(s, { deck: look.a, crumble: '#ffc266', move: '#4f86ff', wall: '#ff7a1a', swap: SWAP_COLOUR[s.phase], gate: hex(BIT_COLOUR[s.bit] || 0), bridge: hex(BIT_COLOUR[s.bit] || 0) }[s.kind]);
  for (const b of course.buttons) { g.fillStyle = hex(BIT_COLOUR[b.bit]); g.beginPath(); g.arc(ox + (b.f - f0) * k, oy + (b.x - x0) * k, Math.max(5, 2.4 * k), 0, 7); g.fill(); }
  // a loop: a ring where it stands
  for (const l of course.loops) { g.strokeStyle = '#ffe14a'; g.lineWidth = 4; g.beginPath(); g.arc(ox + (l.f + l.len / 2 - f0) * k, oy + (l.x + l.shift / 2 - x0) * k, Math.max(8, l.r * k), 0, 7); g.stroke(); }
  g.fillStyle = '#ff3b3b';
  const dot = (x, f, r) => { g.beginPath(); g.arc(ox + (f - f0) * k, oy + (x - x0) * k, Math.max(3, r * k), 0, 7); g.fill(); };
  for (const h of course.saws) dot(h.x, h.f, h.r);
  for (const h of course.spikes) box(h, '#f4f4f4');
  for (const h of [...course.crushers, ...course.pops]) box(h, '#ff3b3b');
  for (const l of course.lasers) box({ x0: l.x0, x1: l.x1 + (l.x0 === l.x1 ? 1 : 0), f0: l.f0, f1: l.f1 + (l.f0 === l.f1 ? 1 : 0) }, '#ff3b3b');
  for (const b of course.balls) dot(b.x, b.f, b.r + 1);
  g.globalAlpha = 0.55;
  for (const w of course.fans) box(w, '#7af4ff');
  g.globalAlpha = 1;
  for (const w of course.sweepers) { g.strokeStyle = '#ff3b3b'; g.lineWidth = 3; g.beginPath(); g.arc(ox + (w.f - f0) * k, oy + (w.x - x0) * k, w.len * k, 0, 7); g.stroke(); }
  box(course.goal, '#ffffff');
  return c.toDataURL();
}

/** One card per ride. pictures: id -> image address. */
export function renderGarage(pictures, chosen, pick) {
  const box = $('rides');
  box.textContent = '';
  for (const v of VEHICLES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ride';
    card.classList.toggle('sel', v.id === chosen);
    card.setAttribute('aria-pressed', v.id === chosen);
    const img = document.createElement('img');
    img.alt = '';
    if (pictures[v.id]) img.src = pictures[v.id];
    const name = document.createElement('b');
    name.textContent = v.name;
    const note = document.createElement('small');
    note.textContent = v.note;
    card.append(img, name, note);
    card.addEventListener('click', () => pick(v.id));
    box.appendChild(card);
  }
}

export function bindSettings(settings, changed) {
  const range = (id, key) => { $(id).value = settings[key]; $(id).oninput = (e) => { settings[key] = +e.target.value; changed(key); }; };
  const check = (id, key, value = settings[key]) => { $(id).checked = !!value; $(id).onchange = (e) => { settings[key] = e.target.checked; changed(key); }; };
  const seg = (id, key, options) => {
    const box = $(id);
    box.textContent = '';
    for (const [value, label] of options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.classList.toggle('sel', settings[key] === value);
      b.setAttribute('aria-pressed', settings[key] === value);
      b.onclick = () => { settings[key] = value; for (const c of box.children) { c.classList.toggle('sel', c === b); c.setAttribute('aria-pressed', c === b); } changed(key); };
      box.appendChild(b);
    }
  };
  range('s-music', 'music');
  range('s-sfx', 'sfx');
  range('s-zoom', 'zoom');
  check('s-mute', 'mute');
  check('s-assist', 'assist');
  check('s-cues', 'cues');
  check('s-retro', 'retro');
  check('s-pixels', 'pixels');
  check('s-motion', 'reducedMotion', settings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches);
  check('s-lefty', 'lefty');
  seg('s-quality', 'quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Mid'], ['high', 'High']]);
  seg('s-engine', 'engine', [['real', 'Realistic'], ['arcade', 'Arcade'], ['off', 'Off']]);
  seg('s-buttons', 'buttons', [['S', 'Small'], ['M', 'Medium'], ['L', 'Large']]);
  seg('s-songs', 'songs', [['classic', 'Original'], ['fresh', 'New'], ['mix', 'Mix']]);
}

export function showResults({ time, best, rank, record, assist, note = '' }, onSlam) {
  $('r-note').textContent = note;
  $('r-time').textContent = formatTime(time);
  $('r-best').textContent = record ? (assist ? 'New best (assist)' : 'New best!') : `Best ${formatTime(best)}`;
  $('r-rank').textContent = rank;
  for (const [i, id] of ['r-time', 'r-best', 'r-rank'].entries()) {
    const el = $(id);
    el.classList.remove('slam');
    void el.offsetWidth; // restart the animation
    el.classList.add('slam');
    setTimeout(() => onSlam?.(), i * 400);
  }
  show('results');
}
