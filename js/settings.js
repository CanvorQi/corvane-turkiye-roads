// Player preferences, kept separately from the car and the starting town.
import { LEVELS } from './traffic.js';

const KEY = 'corvane-turkiye.settings';
const DEFAULTS = { music: 5, effects: 8, radio: 6, traffic: 1, flow: 1, pixels: 3, look: 2, sense: 5 };
// What the mouse does while driving
export const LOOKING = ['SABİT', 'SERBEST', 'SERBEST, KENDİ DÖNER'];
// near and far: how many metres of detailed and of distant land are drawn
export const PIXELS = [
  { name: 'İRİ', rows: 180, near: 420, far: 2200 }, { name: 'KLASİK', rows: 240, near: 480, far: 2600 },
  { name: 'İNCE', rows: 400, near: 560, far: 3000 }, { name: 'ULTRA', rows: 1080, clean: true, near: 640, far: 3600 },
];

export function loadSettings() {
  const s = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k of Object.keys(DEFAULTS)) if (typeof saved[k] === typeof DEFAULTS[k]) s[k] = saved[k];
  } catch { /* unreadable settings: use the defaults */ }
  const int = (v, max) => Math.max(0, Math.min(max, Math.round(v) || 0));
  s.music = int(s.music, 10); s.effects = int(s.effects, 10); s.radio = int(s.radio, 10); s.flow = int(s.flow, 1);
  s.look = int(s.look, LOOKING.length - 1); s.sense = Math.max(1, int(s.sense, 10));
  s.traffic = int(s.traffic, LEVELS.length - 1); s.pixels = int(s.pixels, PIXELS.length - 1);
  return s;
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage may be blocked */ }
}

// Menu rows; adj(+1 / -1) changes the value and applied() pushes it into the game
export function settingsItems(s, applied) {
  const range = (key, max) => d => { s[key] = (s[key] + d + max + 1) % (max + 1); saveSettings(s); applied(); };
  const items = [
    { label: 'MENÜ MÜZİĞİ', value: () => s.music, part: () => s.music / 10, adj: range('music', 10) },
    { label: 'EFEKTLER', value: () => s.effects, part: () => s.effects / 10, adj: range('effects', 10) },
    { label: 'RADYO SESİ', value: () => s.radio, part: () => s.radio / 10, adj: range('radio', 10) },
    { label: 'FAREYLE BAKIŞ', value: () => LOOKING[s.look], adj: range('look', LOOKING.length - 1) },
    { label: 'FARE HIZI', value: () => s.sense, part: () => s.sense / 10, adj: d => { s.sense = (s.sense - 1 + d + 10) % 10 + 1; saveSettings(s); } },
    { label: 'ZAMAN', value: () => (s.flow ? 'AKAR' : 'DURUR'), adj: range('flow', 1) },
    { label: 'TRAFİK', value: () => LEVELS[s.traffic].name, adj: range('traffic', LEVELS.length - 1) },
    { label: 'GÖRÜNTÜ', value: () => PIXELS[s.pixels].name, adj: range('pixels', PIXELS.length - 1) },
  ];
  if (document.fullscreenEnabled) {
    items.push({
      label: 'TAM EKRAN', value: () => (document.fullscreenElement ? 'AÇIK' : 'KAPALI'),
      adj: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); },
    });
  }
  return items;
}
