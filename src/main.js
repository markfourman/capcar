// Start-up and the game loop.
import './style.css';
import * as THREE from 'three';
import { TUNING, speedsFor, airTime } from './tuning.js';
import { ALL } from './levels/index.js';
import { Endless, buildStretches } from './endless.js';
import { buildTrack } from './track.js';
import { Run } from './sim.js';
import { botRun, makeBot, rankFor } from './bot.js';
import { InputFeed, Stepper } from './loop.js';
import { View, QUALITY } from './look/view.js';
import { VEHICLES } from './look/carModel.js';
import { vehiclePictures, draw as drawRides } from './ui/garage.js';
import { Online, cleanTag, randomTag } from './online.js';
import { BOARDS, boardFor } from './boards.js';
import { AudioEngine, songsFor } from './audio/audio.js';
import { makeControls } from './ui/controls.js';
import { show, renderHome, renderCards, bindSettings, showResults, distanceText, renderGarage, upNext, modeOf } from './ui/menus.js';
import { makeDebug } from './ui/debug.js';
import { loadSave, writeSave, slot, formatTime } from './save.js';
import { loadAssets } from './assets.js';
import { HcGame, bestKey } from './hc/game.js';
import { COURSES } from './hc/courses.js';
import { jumpCue } from './ui/prompt.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const save = loadSave();
const settings = save.settings;
const feed = new InputFeed();
const stepper = new Stepper(performance.now());
const BUTTON_PX = { S: 96, M: 112, L: 132 };

let view, run, track, road = null, botTime, controls, audio = null, assets = { textures: {}, sounds: {} };
let state = 'loading';      // title, levels, play, pause, results
let back = 'title';         // where Settings returns to
let levelIndex = -1, builtFor = '';
let recording = [], ghostData = null, finishedAt = 0, last = performance.now(), alpha = 0;
let frozen = false, debugTick = null, fps = 60, loading = true;
const bestTimes = new Map();
const stretches = new Map();   // endless road pieces, built once
let noted = 0;
let hc = null, hcOn = false;   // the Puzzle courses have their own rules and picture

const calm = () => settings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
const level = () => ALL[levelIndex];
const driven = () => Math.max(0, Math.floor(run.car.s - track.start.s));

/** A run from the start line. Endless lays a new road each time. */
function newRun() {
  if (!level().endless) { run.reset(); return; }
  road = new Endless(level(), stretches.get(level().id));
  track = road.track;
  run = new Run(track, { assist: settings.assist });
  view.useTrack(track);
}

/** Endless keeps the longest distance you have covered. */
function noteDistance() {
  if (!level()?.endless || !run) return;
  const d = driven(), key = level().id;
  if (d > (save.best[key]?.dist || 0)) { save.best[key] = { dist: d, car: settings.vehicle }; writeSave(save); }
}
const qualityName = () => (settings.quality === 'auto' ? save.autoQuality || 'high' : settings.quality);
const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
const nextPaint = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));

function botTimeFor(i, t) {
  const key = `${i}:${JSON.stringify(TUNING)}`;
  if (!bestTimes.has(key)) bestTimes.set(key, botRun(t).time);
  return bestTimes.get(key);
}

async function load(i, force = false) {
  const want = `${i}:${qualityName()}`;
  if (!force && builtFor === want) return;
  loading = true;
  $('loading').classList.add('on');
  await nextPaint();
  noteDistance();
  levelIndex = i;
  document.body.classList.toggle('endless', !!level().endless);
  if (level().endless) {
    if (!stretches.has(level().id)) stretches.set(level().id, buildStretches(level()));
    road = new Endless(level(), stretches.get(level().id));
    track = road.track;
  } else { road = null; track = buildTrack(level()); }
  view.setQuality(qualityName(), { ratioScale: view.ratioScale, retro: settings.retro });
  view.load(track, assets.textures, road ? stretches.get(level().id) : null);
  run = new Run(track, { assist: settings.assist });
  botTime = road ? 0 : botTimeFor(i, track);
  builtFor = want;
  applyCues();
  $('loading').classList.remove('on');
  loading = false;
  last = performance.now();
}

/** Jump prompts: the painted zones on the road and the words above the buttons. */
function applyCues() {
  const roads = view.kit ? view.kit.map((k) => k.road) : view.road ? [view.road] : [];
  for (const r of roads) for (const m of r.cues || []) m.visible = settings.cues;
}

/** Puzzle courses and tracks are two different engines behind one set of buttons. */
function setMode(puzzle) {
  hcOn = puzzle;
  const pixels = puzzle && settings.pixels;
  if (view.pixels !== pixels) { view.pixels = pixels; view.setQuality(view.quality.name, { ratioScale: view.ratioScale, retro: settings.retro }); }
  document.body.classList.toggle('hc', puzzle);
  document.body.classList.toggle('hard', !puzzle && !!track?.hard);
  $('drift').textContent = puzzle ? 'BRAKE' : 'DRIFT';
}

async function startHc(i) {
  loading = true;
  $('loading').classList.add('on');
  await nextPaint();
  noteDistance();
  setMode(true);
  document.body.classList.remove('endless');
  view.setQuality(qualityName(), { ratioScale: view.ratioScale, retro: settings.retro });
  if (hc.index !== i) hc.load(i);
  settings.last = { mode: 'puzzle', i };
  writeSave(save);
  restartHc();
  $('loading').classList.remove('on');
  loading = false;
}

/** A fresh visit: the try count starts again. */
function restartHc() {
  controls.release();
  feed.clear();
  hc.start();
  stepper.reset(performance.now());
  last = performance.now();
  alpha = 0;
  state = 'play';
  show(null);
  $('jump').textContent = 'JUMP';
  $('cue').className = '';
  $('jump').classList.remove('go', 'hold');
  $('drift').classList.remove('go', 'hold', 'slide');
  audio?.setSong(hc.course.sky, songsFor('course', settings.songs, hc.index));
}

function hcWin(result) {
  state = 'results';
  controls.release();
  const next = `S rank: ${formatTime(result.par * 1.25)} · ${result.tries} ${result.tries === 1 ? 'try' : 'tries'}`;
  showResults({ time: result.time, best: result.best, rank: result.rank, record: result.record, assist: settings.assist, note: next }, () => audio?.play('slam'));
  if (result.record && !settings.assist) shareResult(`hc:${hc.course.id}`);
}

// ---- sound
function initAudio() {
  if (audio) { if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {}); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
    const ctx = new Ctx({ latencyHint: 'interactive' });
    audio = new AudioEngine(ctx);
    audio.startLoops();
    audio.volumes(settings);
    ctx.resume().catch(() => {});
    audio.player.onSong = (song) => { $('song-name').textContent = song.name; };
    audio.setCar(settings.vehicle, settings.engine);
    audio.setSong('title', songsFor('title', settings.songs));
    setInterval(() => audio.schedule(), 30);
    for (const [id, data] of Object.entries(assets.sounds)) {
      ctx.decodeAudioData(data.slice(0), (buffer) => {
        audio.files[id] = buffer;
        if (audio.asked?.[0] === id) audio.setSong(...audio.asked);
      }, () => {});
    }
  } catch { audio = null; }
}

// ---- race flow
function startRace() {
  if (hcOn) { restartHc(); return; }
  document.body.classList.toggle('hard', !!track.hard);
  controls.release();
  feed.clear();
  noteDistance();
  newRun();
  run.assist = settings.assist;
  view.reset();
  stepper.reset(performance.now());
  recording = [];
  ghostData = road ? null : save.ghost[slot(level().id, settings.assist)] || null;
  finishedAt = 0;
  alpha = 0;
  tally = freshTally();
  state = 'play';
  show(null);
  audio?.setSong(level().theme, songsFor(level().id, settings.songs));
}

function pause() {
  if (state !== 'play' || finishedAt) return;
  state = 'pause';
  controls.release();
  noteDistance();
  if (hcOn) {
    const best = save.best[bestKey(hc.course, settings.assist)];
    $('pause-note').textContent = `${hc.course.name}. ${hc.course.note}${best ? ` Best ${formatTime(best.time)}.` : ''}`;
  } else $('pause-note').textContent = road ? `${distanceText(driven())} this run. Longest ${distanceText(save.best[level().id]?.dist || 0)}.` : '';
  $('p-zoom').value = settings.zoom;
  show('paused');
}

function resume() {
  if (state !== 'pause') return;
  controls.release();
  feed.clear();
  stepper.reset(performance.now());
  state = 'play';
  show(null);
}

function toTitle() { noteDistance(); setMode(false); state = 'title'; newRun(); view.reset(); home(); }
function home() {
  renderHome(save, (mode) => { audio || initAudio(); audio?.play('click'); settings.mode = mode; writeSave(save); toLevels(); });
  show('title');
}
/** Starts track i of a mode, from any menu. */
async function go(mode, i) {
  if (mode === 'puzzle') { await startHc(i); return; }
  settings.last = { mode, i };
  writeSave(save);
  setMode(false);
  await load(modeOf(mode).base + i);
  startRace();
}

// ---- what a run was made of, for the results and the pop-up words
const freshTally = () => ({ drifts: 0, best: 0, perfect: 0, jumps: 0, line: 0, road: 0, cuts: new Set(), press: null, late: -9 });
let tally = freshTally();
let judgeTimer = 0;
/** One short word in the middle of the screen: how the last jump went. */
function say(text, kind) {
  const el = $('judge');
  el.textContent = text;
  el.className = kind;
  void el.offsetWidth;
  el.classList.add('go');
  clearTimeout(judgeTimer);
  judgeTimer = setTimeout(() => { el.className = ''; el.textContent = ''; }, 1400);
}
function judgeJump({ timing, perfect }) {
  tally.jumps++;
  tally.press = { timing, t: run.t };
  if (!timing) return;
  if (perfect) { tally.perfect++; say('PERFECT', 'perfect'); audio?.play('nice'); } else if (Math.abs(timing.off) < timing.half * 0.55) say('GOOD', 'good');
  else if (Math.abs(timing.off) <= timing.half) say(timing.off < 0 ? 'A bit early' : 'A bit late', 'off');
}
/** After a missed jump: say which way it went wrong. */
function judgeFall() {
  const c = run.car, all = track.altGaps?.length ? track.gaps.concat(track.altGaps) : track.gaps;
  if (!all.some((g) => c.s > g.s0 - 4 && c.s < g.s1 + 9)) return;
  const p = tally.press && run.t - tally.press.t < 1.6 ? tally.press : null;
  if (p?.timing) say(p.timing.off < 0 ? 'TOO EARLY' : 'TOO LATE', 'miss');
  else say(run.t - tally.late < 0.7 ? 'TOO LATE' : 'JUMP ON GREEN', 'miss');
  audio?.play('miss');
}
/** Three ticks and a ping as the car crosses the count-in bars, so a jump can be felt as a beat. */
function countIn(was) {
  const c = run.car;
  if (!settings.cues || !audio || c.mode !== 'ground') return;
  const g = (c.ref?.branch ? track.altGaps : track.gaps).find((q) => q.s0 > was - 1);
  if (!g || g.s0 - c.s > g.speed * 2) return;
  const start = g.s0 - g.speed * (airTime(run.jumpG, g.rise) - (g.G - TUNING.edgeForgive) / g.speed);
  for (let k = 0; k <= 3; k++) { const s = start - g.speed * 0.2 * k; if (was < s && c.s >= s) audio.play(k ? 'tick' : 'go', 3 - k); }
}

// ---- the leaderboard
const online = new Online(window.CAPCAR_FIREBASE, save, () => writeSave(save));
let boardAt = 0, boardFrom = 'title', boardAsk = 0;
const scoreOf = (b) => { const best = save.best[b.key]; return best ? (b.far ? -Math.round(best.dist * 100) : Math.round(best.time * 1000)) : null; };
const scoreText = (b, v) => (b.far ? distanceText(-v / 100) : formatTime(v / 1000));

/** Offers every best score on this device, then sends what is new. */
async function shareScores() {
  if (!online.joined) return;
  for (const b of BOARDS) { const v = scoreOf(b); if (v !== null) online.offer(b.id, v, save.best[b.key].car || 'cap'); }
  await online.flush();
}
/** After a new best: send it, and say where it landed. */
async function shareResult(key) {
  const b = boardFor(key);
  if (!b || !online.joined) return;
  try {
    await shareScores();
    const place = (await online.top(b.id)).findIndex((r) => r.me) + 1;
    if (place && state === 'results') $('r-note').textContent += `${$('r-note').textContent ? ' · ' : ''}World #${place}`;
  } catch { /* no connection: it stays in the queue */ }
}
function openBoard(from, key) {
  boardFrom = from;
  if (key) boardAt = Math.max(0, BOARDS.findIndex((b) => b.key === key));
  if (from !== 'results') state = 'board';
  drawBoard();
  show('board');
}
async function drawBoard(say = '') {
  const b = BOARDS[boardAt], mine = scoreOf(b), ask = ++boardAsk;
  const own = mine === null ? 'You have no score here yet.' : `Your best: ${scoreText(b, mine)}`;
  const tell = (text) => { $('b-note').textContent = say || text; };
  $('b-group').textContent = b.group;
  $('b-name').textContent = b.name;
  $('b-join').hidden = $('b-privacy').hidden = !online.ready;
  $('b-forget').hidden = !online.joined;
  $('b-join').style.display = $('b-privacy').style.display = online.ready ? '' : 'none';
  $('b-forget').style.display = online.joined ? '' : 'none';
  $('b-save').textContent = online.joined ? 'Change' : 'Join';
  if (document.activeElement !== $('b-tag')) $('b-tag').value = online.mine.tag || $('b-tag').value || randomTag();
  const list = (rows) => {
    $('b-list').textContent = '';
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      li.classList.toggle('me', !!r.me);
      for (const [tag, text] of [['span', r.place ?? i + 1], ['span', r.name], ['small', VEHICLES.find((v) => v.id === r.car)?.name || ''], ['b', scoreText(b, r.v)]]) { const e = document.createElement(tag); e.textContent = text; li.appendChild(e); }
      $('b-list').appendChild(li);
    });
    $('b-list').querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  };
  list([]);
  if (!online.ready) { tell(`Online scores are not switched on in this copy. ${own}`); return; }
  tell('Loading…');
  try {
    await shareScores().catch(() => {});
    const rows = await online.top(b.id);
    if (ask !== boardAsk) return;
    list(rows);
    tell(!rows.length ? `Nobody is on this board yet. ${own}` : rows.some((r) => r.me) ? '' : `${own}${online.joined ? '' : ' Join to post it.'}`);
  } catch (e) {
    if (ask === boardAsk) tell(e.status === 403 ? 'The leaderboard turned this down. Check its rules are published.' : `Could not reach the leaderboard. ${own}`);
  }
}
function closeBoard() {
  if (boardFrom === 'levels') toLevels();
  else if (boardFrom === 'results') show('results');
  else { state = 'title'; home(); }
}

// ---- the garage
let garageFrom = 'title';
function openGarage(from) {
  garageFrom = from;
  state = 'garage';
  renderGarage(vehiclePictures(), settings.vehicle, pickVehicle);
  show('garage');
}
function pickVehicle(id) {
  settings.vehicle = id;
  writeSave(save);
  view.setVehicle(id);
  hc.view.setCar(id);
  audio?.setCar(id, settings.engine);
  audio?.play('click');
  revUntil = performance.now() + 1500;
  renderGarage(vehiclePictures(), id, pickVehicle);
}
function closeGarage() {
  if (garageFrom === 'levels') toLevels();
  else { state = 'title'; home(); }
}
function toLevels() {
  controls.release();
  feed.clear();
  noteDistance();
  setMode(false);
  state = 'levels';
  newRun();
  view.reset();
  renderCards(save, (mode, i) => { audio?.play('click'); go(mode, i); }, () => writeSave(save));
  const chip = $('levels-garage'), ride = VEHICLES.find((v) => v.id === settings.vehicle) || VEHICLES[0];
  chip.querySelector('span').textContent = 'Ride';
  chip.setAttribute('aria-label', `Change ride. Now: ${ride.name}`);
  setTimeout(() => { chip.querySelector('img').src = vehiclePictures()[ride.id] || ''; }, 60);   // the first time takes a moment
  show('levels');
}

function finishRace() {
  const key = slot(level().id, run.assist);
  const time = run.t;
  let rank = rankFor(time, botTime, track.hard);
  if (run.assist && rank === 'S') rank = 'A';
  const old = save.best[key];
  const record = !old || time < old.time;
  if (record) { save.best[key] = { time, rank, car: settings.vehicle }; save.ghost[key] = recording; writeSave(save); }
  state = 'results';
  controls.release();
  let note = '';
  if (track.hard) {
    const corners = track.corners.filter((c) => c.k > TUNING.bendK).length;
    note = `Drift boosts ${tally.drifts} of ${corners} · On the line ${Math.round((100 * tally.line) / Math.max(1, tally.road))}% · Shortcuts ${tally.cuts.size} of ${track.forks.length}`;
    if (rank !== 'S') note += ` · S rank: ${formatTime(botTime * 1.035)}`;
  } else if (tally.perfect) note = `${tally.perfect} perfect ${tally.perfect === 1 ? 'jump' : 'jumps'}`;
  showResults({ time, best: record ? time : old.time, rank, record, assist: run.assist, note }, () => audio?.play('slam'));
  if (record && !run.assist) shareResult(key);
}

function onEvent(ev) {
  view.event(ev, run);
  if (ev.type === 'fall') { noteDistance(); judgeFall(); }
  if (ev.type === 'jump') { judgeJump(ev); vibrate(10); }
  if (ev.type === 'driftBoost') { tally.drifts++; vibrate(15 + 10 * (ev.level || 0)); }
  if (road && ev.type === 'checkpoint') return;   // endless saves your place without a fuss
  if (ev.type === 'finish') finishedAt = performance.now();
  if (ev.type === 'land') vibrate(12);
  if (ev.type === 'boost') vibrate(30);
  if (ev.type === 'fall') vibrate(60);
  if (!audio) return;
  if (ev.type === 'land') audio.play('land', ev.impact);
  else if (ev.type === 'ring') audio.play('ring', ev.ring);
  else if (ev.type === 'hop') audio.play('jump');
  else if (ev.type === 'jump') audio.play('jump', ev.perfect ? 1 : 0);
  else if (ev.type === 'charge' || ev.type === 'driftBoost') audio.play(ev.type, ev.level);
  else if (ev.type === 'bonk') audio.play('crash');
  else if (ev.type === 'fall') { if (track.theme !== 'space') audio.play('fall'); }
  else if (['boost', 'checkpoint', 'perfect', 'launch', 'finish'].includes(ev.type)) audio.play(ev.type);
}

function step(input) {
  const was = run.car.s, mode = run.car.mode;
  if (input.jumpPressed && (mode === 'air' || mode === 'fall')) tally.late = run.t;
  run.step(input);
  countIn(was);
  if (track.hard && run.car.mode === 'ground') {
    tally.road++;
    if (run.car.onLine) tally.line++;
    if (run.car.ref?.branch && !run.car.ref.joined) { const f = track.forks.findIndex((q) => run.car.s > q.s0 && run.car.s < q.s1); if (f >= 0) tally.cuts.add(f); }
  }
  if (road) road.ensure(run.car.s);
  else if (!run.finished) {
    const c = run.car;
    while (recording.length <= Math.floor(run.t * 20)) recording.push([Math.round(c.s * 10), Math.round(c.x * 10), Math.round(c.z * 10)]);
  }
  for (const ev of run.events) onEvent(ev);
  run.events.length = 0;
}

function ghostAt(t) {
  if (!ghostData || state !== 'play') return null;
  const k = t * 20, i = Math.floor(k);
  const a = ghostData[i], b = ghostData[i + 1];
  if (!a || !b) return null;
  const f = Math.abs(b[0] - a[0]) > 100 ? 0 : k - i;   // do not slide across a respawn
  return { s: (a[0] + (b[0] - a[0]) * f) / 10, x: (a[1] + (b[1] - a[1]) * f) / 10, z: (a[2] + (b[2] - a[2]) * f) / 10 };
}

// ---- keeping the frame rate
let sample = 0, frames = 0, warm = 1.2, splashWas = 0;
function watchFrameRate(dt) {
  if (dt > 0) fps += (1 / dt - fps) * 0.05;
  if (settings.quality !== 'auto' || settings.retro || view.pixels || document.hidden || frozen) return;
  const testing = state === 'title' && !save.autoQuality;   // first launch
  if (state !== 'play' && !testing) return;
  if (warm > 0) { warm -= dt; return; }
  sample += dt; frames++;
  if (sample < 2) return;
  const average = sample / frames;
  sample = 0; frames = 0; warm = 0.5;
  if (average <= 0.018) { if (testing) { save.autoQuality = view.quality.name; writeSave(save); } return; }
  // sharpness goes first, then one quality level
  const ratio = view.renderer.getPixelRatio();
  if (view.ratioScale > 0.8 && ratio > 1.15) view.setQuality(view.quality.name, { ratioScale: view.ratioScale * 0.78 });
  else if (view.quality.name !== 'low') {
    const next = view.quality.name === 'high' ? 'medium' : 'low';
    view.setQuality(next, { ratioScale: 1 });
    save.autoQuality = next;
    writeSave(save);
    if (testing) load(levelIndex, true);
  } else if (testing) { save.autoQuality = 'low'; writeSave(save); }
}

function draw(dt) {
  const idle = state === 'title' || state === 'levels' || state === 'garage' || state === 'board' || (state === 'settings' && back === 'title');
  view.idle = idle;
  view.frame(run, alpha, dt, { ghost: ghostAt(run.t), reducedMotion: calm(), idle });
  view.render({ reducedMotion: calm() });
}

function hud() {
  if (state !== 'play') return;
  if (road) {
    $('timer').textContent = distanceText(driven());
    if (run.t < noted || run.t - noted > 5) { noted = run.t; noteDistance(); }
  } else {
    $('timer').textContent = formatTime(run.t);
    $('progress').firstElementChild.style.width = `${Math.min(100, (run.car.s / track.finishS) * 100)}%`;
  }
  const label = run.car.mode === 'flight' ? 'GLIDE' : 'JUMP';
  if ($('jump').textContent !== label) $('jump').textContent = label;
  if (track.hard) {
    const c = run.car, kmh = Math.round(c.v * 3.6);
    if ($('speed').firstElementChild.textContent !== String(kmh)) $('speed').firstElementChild.textContent = kmh;
    $('speed').querySelector('i').style.transform = `scaleX(${c.flow.toFixed(3)})`;
    $('speed').classList.toggle('full', c.flow > 0.98);
  }
  const cue = settings.cues && !finishedAt ? jumpCue(run, track) : null;
  const kind = cue?.kind || '';
  if ($('cue').className !== kind) {
    $('cue').className = kind;
    $('cue').firstElementChild.textContent = { ready: 'READY', tap: 'JUMP!', hold: 'HOLD JUMP', release: 'LET GO', drift: 'HOLD DRIFT', slide: 'KEEP SLIDING', let: 'LET GO!' }[kind] || '';
    $('jump').classList.toggle('go', kind === 'tap' || kind === 'hold');
    $('jump').classList.toggle('hold', kind === 'release');
    $('drift').classList.toggle('go', kind === 'drift');
    $('drift').classList.toggle('slide', kind === 'slide');
    $('drift').classList.toggle('hold', kind === 'let');
  }
  if (cue?.kind === 'slide') $('cue').dataset.level = cue.level || 0;
  if (cue) $('cue').lastElementChild.style.transform = `scaleX(${cue.left ?? 1})`;
}

let revUntil = 0;   // picking a ride in the garage gives its engine a blip
function sound() {
  if (!audio) return;
  if (state !== 'play' && state !== 'results' && performance.now() < revUntil) {
    const k = 1 - (revUntil - performance.now()) / 1500;
    audio.drive({ speed: 40 * Math.sin(Math.min(1, k * 1.5) * Math.PI) * 0.8, top: 40, mode: 'air', on: true });
    return;
  }
  const live = state === 'play' || state === 'results';
  if (hcOn) {
    const h = hc.sim.car;
    audio.drive({ speed: h.v, top: 24, mode: h.mode === 'ground' || h.mode === 'loop' ? 'ground' : 'air', boost: h.boostT > 0, drift: false, lift: !!hc.braking, on: live && h.mode !== 'dead' && !hc.won });
    audio.mood({ flying: false, boost: false, under: false });
    return;
  }
  const c = run.car;
  audio.drive({ speed: c.v, top: speedsFor(track.pace).cruise, mode: c.mode, boost: c.boostT > 0 || c.driftBoostT > 0, drift: c.drifting, charge: c.charge || 0, on: live });
  // under the sea, and drifting away in space, the music goes distant
  audio.mood({ flying: live && c.mode === 'flight', boost: live && c.boostT > 0, under: live && (view.underwater === 1 || (track.theme === 'space' && c.mode === 'fall')) });
  if ((view.splashes || 0) !== splashWas) { splashWas = view.splashes; audio.play('splash', c.mode === 'fall' ? 1 : 0.85); }
}

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (loading || frozen) return;
  controls.poll();
  const running = state === 'play' || state === 'results';
  const still = state === 'pause' || (state === 'settings' && back === 'pause');
  if (hcOn) {
    if (running) alpha = stepper.advance(now, feed, (input) => hc.step(input));
    hc.draw(alpha, still ? 0 : dt, calm());
    if (state === 'play') hc.hud();
  } else {
    if (running) alpha = stepper.advance(now, feed, step);
    if (state === 'play' && finishedAt && now - finishedAt > 1300) finishRace();
    draw(still ? 0 : dt);
    hud();
  }
  sound();
  watchFrameRate(dt);
  debugTick?.();
}

// ---- settings
function applyLook() {
  document.body.classList.toggle('lefty', settings.lefty);
  document.documentElement.style.setProperty('--btn', `min(${BUTTON_PX[settings.buttons] || 112}px, 30vmin)`);
  // never smaller than the 96 px the plan asks for, unless the screen is tiny
  if (Math.min(innerWidth, innerHeight) >= 320) document.documentElement.style.setProperty('--btn', `${BUTTON_PX[settings.buttons] || 112}px`);
}

function settingChanged(key) {
  writeSave(save);
  if (key === 'engine') { audio?.setCar(settings.vehicle, settings.engine); revUntil = performance.now() + 1500; }
  if (key === 'music' || key === 'sfx' || key === 'mute') audio?.volumes(settings);
  if (key === 'lefty' || key === 'buttons') applyLook();
  if (key === 'songs' && audio) {
    const [place, i] = hcOn ? ['course', hc.index] : back === 'pause' ? [level().id, 0] : ['title', 0];
    audio.setSong(audio.asked[0], songsFor(place, settings.songs, i));
  }
  if (key === 'cues') { applyCues(); $('cue').className = ''; $('jump').classList.remove('go', 'hold'); $('drift').classList.remove('go', 'hold', 'slide'); }
  if (key === 'retro') view.setQuality(view.quality.name, { retro: settings.retro });
  if (key === 'pixels') { view.pixels = hcOn && settings.pixels; view.setQuality(view.quality.name, { ratioScale: view.ratioScale, retro: settings.retro }); }
  if (key === 'zoom') { view.chase.zoom = settings.zoom; view.chase.fresh = true; hc.view.zoom = settings.zoom; }
  if (key === 'quality') { view.setQuality(qualityName(), { ratioScale: 1 }); warm = 1; }
  // turning Assist on part way through a run marks that run as assisted
  if (key === 'assist' && settings.assist && run) run.assist = true;
  // a Puzzle try cannot change its rules part way, so it starts over
  if (key === 'assist' && hcOn) hc.retry(false);
}

function openSettings(from) {
  back = from;
  state = 'settings';
  bindSettings(settings, settingChanged);
  show('settings');
}
async function closeSettings() {
  state = back === 'pause' ? 'pause' : 'title';
  if (back === 'pause') show('paused'); else home();
  if (state === 'title') await load(levelIndex);
}

async function boot() {
  try {
    view = new View($('view'));
  } catch {
    $('loading').textContent = 'This game needs WebGL 2. Try an up-to-date Chrome or Safari.';
    $('loading').classList.add('on');
    return;
  }
  view.chase.zoom = settings.zoom;
  view.vehicle = settings.vehicle;
  hc = new HcGame({ view, save, sound: (name, value) => audio?.play(name, value), vibrate, onWin: hcWin });
  const size = () => { view.resize(innerWidth, innerHeight); applyLook(); if (frozen) draw(0); };
  addEventListener('resize', size);
  size();
  assets = await loadAssets();

  controls = makeControls({
    feed, pad: $('pad'), jumpButton: $('jump'), driftButton: $('drift'), stick: $('stick'), knob: $('stick').firstElementChild,
    dragPx: () => TUNING.dragPx, lefty: () => settings.lefty,
    active: () => state === 'play',
    onPause: () => (state === 'pause' ? resume() : pause()),
    onRestart: () => {
      // in Puzzle, R is the instant retry and keeps counting your tries
      if (hcOn && state === 'play') hc.retry();
      else if (state === 'play' || state === 'pause' || state === 'results') startRace();
    },
  });

  const click = (id, fn) => $(id).addEventListener('click', () => { initAudio(); audio?.play('click'); fn(); });
  click('play', () => { const n = upNext(save); settings.mode = n.mode.id; go(n.mode.id, n.i); });
  click('open-board', () => openBoard('title'));
  click('levels-board', () => openBoard('levels', settings.mode === 'puzzle' ? `hc:${COURSES[0].id}` : BOARDS.find((b) => b.group.toLowerCase() === settings.mode)?.key));
  click('r-board', () => openBoard('results', hcOn ? `hc:${hc.course.id}` : level().id));
  click('b-back', closeBoard);
  click('b-prev', () => { boardAt = (boardAt + BOARDS.length - 1) % BOARDS.length; drawBoard(); });
  click('b-next', () => { boardAt = (boardAt + 1) % BOARDS.length; drawBoard(); });
  $('b-join').addEventListener('submit', (e) => {
    e.preventDefault();
    const tag = cleanTag($('b-tag').value);
    if (!tag) { drawBoard('Tags need 3 to 8 letters or numbers, and some words are not allowed.'); return; }
    $('b-tag').blur(); $('b-tag').value = tag;
    online.join(tag);
    drawBoard();
  });
  let sure = 0;
  click('b-forget', async () => {
    if (performance.now() - sure > 4000) { sure = performance.now(); $('b-forget').textContent = 'Tap again to delete'; setTimeout(() => { $('b-forget').textContent = 'Delete my scores'; }, 4000); return; }
    sure = 0;
    try { await online.forget(); drawBoard('Your online scores are deleted. The times on this device are still here.'); } catch { drawBoard('Could not reach the leaderboard, so nothing was deleted. Try again later.'); }
  });
  addEventListener('online', () => shareScores().catch(() => {}));
  shareScores().catch(() => {});
  click('open-garage', () => openGarage('title'));
  click('levels-garage', () => openGarage('levels'));
  click('garage-done', closeGarage);
  click('garage-back', closeGarage);
  click('open-settings', () => openSettings('title'));
  click('settings-done', closeSettings);
  click('settings-back', closeSettings);
  click('resume', resume);
  click('restart', startRace);
  click('pause-settings', () => openSettings('pause'));
  click('quit', toLevels);
  click('next-song', () => audio?.player.skip());
  click('retry', startRace);
  // the next track of the same kind
  click('next', async () => {
    if (hcOn) { await startHc((hc.index + 1) % COURSES.length); return; }
    const mode = track.hard ? 'hardcore' : road ? 'endless' : 'relax';
    await go(mode, (levelIndex + 1) % 3);
  });
  $('retry-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); if (hcOn && state === 'play') { feed.clear(); hc.retry(); } });
  $('p-zoom').addEventListener('input', (e) => { settings.zoom = +e.target.value; settingChanged('zoom'); });
  addEventListener('keydown', (e) => {
    const step = e.key === '-' ? 0.1 : e.key === '=' || e.key === '+' ? -0.1 : 0;   // - zooms out, = zooms in
    if (!step) return;
    settings.zoom = Math.round(Math.min(1.8, Math.max(0.7, settings.zoom + step)) * 100) / 100;
    $('p-zoom').value = $('s-zoom').value = settings.zoom;
    settingChanged('zoom');
  });
  click('r-tracks', toLevels);
  $('pause-btn').addEventListener('click', pause);
  document.querySelector('[data-go="title"]').addEventListener('click', toTitle);

  // the Android app: the Back button steps out one screen at a time
  const app = window.Capacitor?.Plugins?.App;
  if (app) {
    app.addListener('backButton', () => {
      if (document.querySelector('#board.on')) closeBoard();
      else if (state === 'play') pause();
      else if (state === 'pause' || state === 'results') toLevels();
      else if (state === 'settings') closeSettings();
      else if (state === 'garage') closeGarage();
      else if (state === 'levels') toTitle();
      else app.exitApp();
    });
    document.querySelector('#b-privacy a').href = 'https://markfourman.github.io/capcar/privacy.html';
  }

  for (const type of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  // stop the page scrolling or zooming under a thumb
  for (const type of ['touchstart', 'touchmove']) $('pad').addEventListener(type, (e) => e.preventDefault(), { passive: false });
  addEventListener('keydown', initAudio, { once: true });
  addEventListener('pointerup', () => { if (audio && audio.ctx.state !== 'running' && !document.hidden) audio.ctx.resume().catch(() => {}); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); audio?.ctx.suspend().catch(() => {}); } else { audio?.ctx.resume().catch(() => {}); last = performance.now(); }
  });
  addEventListener('blur', () => controls.release());
  addEventListener('pagehide', noteDistance);
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); });
  $('view').addEventListener('webglcontextrestored', () => load(levelIndex, true));

  await load(0);
  state = 'title';
  home();
  if (params.has('debug')) {
    debugTick = makeDebug(() => run, async () => {
      await load(levelIndex, true);
      if (!hcOn && (state === 'play' || state === 'pause')) startRace();
    }, () => ({ ...view.stats(), fps, quality: view.quality.name }));
  }
  if (params.has('test')) exposeForTests();
  requestAnimationFrame(frame);
}

/** Hooks for automated screenshots and checks (?test=1). */
function exposeForTests() {
  let drive = null;
  window.__capcar = {
    get state() { return state; }, get run() { return run; }, get track() { return track; }, get audio() { return audio; }, get fps() { return fps; }, view, feed, settings, save, QUALITY, AudioEngine,
    freeze(on = true) { frozen = on; last = performance.now(); },
    async start(i, quality) { if (quality) settings.quality = quality; setMode(false); await load(i); startRace(); drive = makeBot(run); },
    /** Lets the bot drive until the car reaches distance s (or for `seconds`), then draws one frame. */
    drive({ to = Infinity, seconds = 60, hold = null, render = true } = {}) {
      drive ||= makeBot(run);
      let n = 0;
      const max = Math.round(seconds * 120);
      while (run.car.s < to && n < max && !run.finished) {
        const input = drive();
        if (hold) Object.assign(input, hold);
        step(input);
        n++;
        // keep particles, camera and springs moving as if frames were being drawn
        if (n % 4 === 0) { alpha = 1; view.frame(run, 1, 1 / 30, { reducedMotion: calm() }); }
      }
      alpha = 1;
      if (render) { view.idle = false; view.frame(run, 1, 1 / 60, { reducedMotion: calm() }); for (let i = 0; i < 12; i++) view.render({ reducedMotion: calm() }); hud(); }
      return { s: run.car.s, mode: run.car.mode, t: run.t, falls: run.falls, ...view.stats() };
    },
    get hc() { return hc; },
    /** How far the wheels and nose are inside what is drawn, in metres. Negative means clear of it. */
    probe() {
      const V = hcOn ? hc.view : view, ride = V.car, root = ride.group, ray = new THREE.Raycaster();
      V.scene.updateMatrixWorld(true);
      const solid = hcOn ? [...V.blocks.filter((b) => b.mesh.visible && !b.fade?.some((m) => m.opacity < 1)).map((b) => b.mesh), ...(V.loopMeshes || [])] : [];
      if (!hcOn) for (const r of V.kit ? V.kit.filter((k) => k.root.visible).map((k) => k.road) : [V.road]) r.root.traverseVisible((o) => { if (o.isMesh && o.material.map && !o.material.transparent && !o.material.isMeshBasicMaterial && o.receiveShadow) solid.push(o); });
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(ride.wheels[0].steer.parent.getWorldQuaternion(new THREE.Quaternion()));
      const depth = (p) => {
        ray.set(p.clone().addScaledVector(up, 1), up.clone().negate()); ray.far = 1.6;
        for (const o of solid) for (const m of [o.material].flat()) { m.sideWas = m.side; m.side = THREE.DoubleSide; }
        const hit = ray.intersectObjects(solid, false)[0];
        for (const o of solid) for (const m of [o.material].flat()) if (m.sideWas !== undefined) m.side = m.sideWas;
        return hit ? 1 - hit.distance : -9;
      };
      const wheels = ride.wheels.map((w) => depth(w.steer.getWorldPosition(new THREE.Vector3()).addScaledVector(up, -w.radius * root.scale.x)));
      const box = [[0, 0.5, -2.05], [0, 0.5, 2.05]].map((q) => depth(new THREE.Vector3(...q).applyMatrix4(root.matrixWorld)));
      return { wheel: Math.max(...wheels), end: Math.max(...box) };
    },
    startHc, drawRides,
    draw() { if (hcOn) hc.draw(1, 1 / 60, false); else draw(1 / 60); return view.stats(); },
    finish() { finishRace(); },
  };
}

boot();
