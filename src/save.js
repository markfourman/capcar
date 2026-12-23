// Best times, ghosts and settings stay on the device. The game still runs if storage is blocked.
const KEY = 'capcar-v1', OLD = 'coyote-drift-v1';

/** Goes up when tracks or names change, so old saves can be put right. */
const VERSION = 2;

const fresh = () => ({
  v: VERSION,
  settings: { music: 0.7, sfx: 0.8, mute: false, assist: false, retro: false, pixels: false, reducedMotion: null, quality: 'auto', lefty: false, buttons: 'M', vehicle: 'cap', engine: 'real', songs: 'classic', zoom: 1, mode: 'puzzle', last: null, cues: true },
  autoQuality: null,
  best: {},
  ghost: {},
  online: null,
});

export function loadSave() {
  const data = fresh();
  try {
    let raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) {
      // from the game's old name: keep track times and controls. Puzzle times go, because those courses run differently now
      const old = JSON.parse(localStorage.getItem(OLD) || 'null');
      if (old && typeof old === 'object') {
        const { vehicle, pixels, mode, ...keep } = old.settings || {};
        raw = { settings: keep, autoQuality: old.autoQuality, ghost: old.ghost, best: Object.fromEntries(Object.entries(old.best || {}).filter(([k]) => !k.startsWith('hc:'))) };
      }
    }
    if (raw && typeof raw === 'object' && (raw.v || 1) < 2) {
      // 'hardcore' used to mean the puzzle courses, 'turbo' is now Hardcore, and the timed tracks were rebuilt
      const s = raw.settings || {};
      raw.settings = { ...s, mode: { hardcore: 'puzzle', turbo: 'hardcore' }[s.mode] || s.mode || 'puzzle', vehicle: s.vehicle === 'coupe' ? 'cap' : s.vehicle || 'cap' };
      raw.best = Object.fromEntries(Object.entries(raw.best || {}).filter(([k]) => k.startsWith('hc:') || k.endsWith('-endless')));
      raw.ghost = {};
      raw.v = 2;
    }
    if (raw && typeof raw === 'object') {
      Object.assign(data.settings, raw.settings);
      data.autoQuality = raw.autoQuality ?? null;
      Object.assign(data.best, raw.best);
      Object.assign(data.ghost, raw.ghost);
      data.online = raw.online || null;
    }
  } catch { /* blocked or damaged: start fresh */ }
  return data;
}

export function writeSave(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* blocked or full: keep playing */ }
}

export const slot = (level, assist) => (assist ? `${level}:assist` : level);

export function formatTime(t) {
  if (t === undefined || t === null) return '--:--.--';
  const c = Math.round(t * 100);
  return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`;
}
