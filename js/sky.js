// Time of day and weather: what the sky looks like, how far one can see and how much the road grips.
import { RISE } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// hour, haze at the horizon, sky overhead, light on the land, how much of the night
const DAY = [
  [0, [0.045, 0.055, 0.1], [0.012, 0.018, 0.05], [0.2, 0.23, 0.36], 1],
  [5, [0.05, 0.06, 0.11], [0.015, 0.02, 0.06], [0.21, 0.24, 0.37], 1],
  [6, [0.45, 0.34, 0.38], [0.14, 0.18, 0.38], [0.48, 0.44, 0.55], 0.6],
  [7, [0.93, 0.72, 0.55], [0.35, 0.5, 0.75], [0.95, 0.82, 0.7], 0.05],
  [9, [0.78, 0.83, 0.86], [0.33, 0.55, 0.82], [1.04, 1, 0.93], 0],
  [16, [0.78, 0.83, 0.86], [0.33, 0.55, 0.82], [1.04, 1, 0.93], 0],
  [18.2, [0.96, 0.74, 0.5], [0.35, 0.47, 0.7], [1.02, 0.84, 0.66], 0],
  [19.3, [0.78, 0.42, 0.32], [0.17, 0.18, 0.38], [0.6, 0.47, 0.5], 0.5],
  [20.3, [0.12, 0.12, 0.22], [0.04, 0.05, 0.14], [0.27, 0.28, 0.42], 0.95],
  [21.5, [0.045, 0.055, 0.1], [0.012, 0.018, 0.05], [0.2, 0.23, 0.36], 1],
  [24, [0.045, 0.055, 0.1], [0.012, 0.018, 0.05], [0.2, 0.23, 0.36], 1],
];
const RISES = 6.2, SETS = 19.1;
export const HOURS = [6.5, 8, 10, 13, 16, 18, 19.2, 21, 23.5, 3];
export const WEATHERS = ['DEĞİŞKEN', 'AÇIK', 'BULUTLU', 'YAĞMURLU', 'SİSLİ', 'KIŞ'];
export const showHour = h => { const m = Math.floor(h * 60 + 1e-6) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

// line: real height in metres above which it snows instead of raining
const SKIES = {
  clear: { cloud: 0.22, rain: 0, mist: 0, line: 1000 }, cloudy: { cloud: 0.75, rain: 0, mist: 0.12, line: 1000 }, rain: { cloud: 1, rain: 0.8, mist: 0.32, line: 950 },
  fog: { cloud: 0.7, rain: 0, mist: 1, line: 1000 }, winter: { cloud: 0.95, rain: 0.6, mist: 0.28, line: 420 },
};
const FIXED = [null, 'clear', 'cloudy', 'rain', 'fog', 'winter'], LEG = 170; // seconds each spell of changeable weather lasts
const spell = n => { if (n < 1) return 'clear'; const v = Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5453) % 1; return v < 0.36 ? 'clear' : v < 0.62 ? 'cloudy' : v < 0.88 ? 'rain' : 'fog'; };

export class Weather {
  constructor(kind = 0) { this.time = 0; this.wind = 0; this.set(kind); }
  // Straight to the chosen weather, with the ground as it would be after some hours of it
  set(kind) {
    this.kind = kind; this.time = 0;
    Object.assign(this, this.goal());
    this.wet = this.rain > 0 ? 1 : 0; this.cover = kind === 5 ? 1 : 0;
  }
  goal() { return SKIES[FIXED[this.kind] || spell(Math.floor(this.time / LEG))]; }
  step(dt) {
    this.time += dt; this.wind += dt;
    const g = this.goal(), k = 1 - Math.exp(-dt / 9);
    for (const q of ['cloud', 'rain', 'mist', 'line']) this[q] += (g[q] - this[q]) * k;
    if (this.rain < 0.004) this.rain = 0;
    this.wet = clamp(this.wet + (this.rain > 0.1 ? dt / 25 * this.rain : -dt / 80), 0, 1);
    this.cover = clamp(this.cover + (this.kind === 5 || this.rain > 0.1 ? dt / 50 : -dt / 120), 0, 1);
  }
  // 0..1: how much of what falls at height y of the game world is snow, and how white the ground is
  snowAt(y) { return ease(this.line - 60, this.line + 60, y * RISE); }
  coverAt(y) { return this.cover * this.snowAt(y); }
  grip(y) { return 1 - 0.1 * this.wet * (1 - this.snowAt(y)) - 0.2 * this.coverAt(y); }
  temperature(hour, y) { return Math.round((this.kind === 5 ? 3 : 19) + 7 * Math.sin((hour - 9) / 24 * 2 * Math.PI) - y * RISE * 0.0065 - this.rain * 4); }

  // Everything the renderer needs. far: how many metres the picture settings allow
  look(hour, far) {
    const h = ((hour % 24) + 24) % 24, i = Math.max(1, DAY.findIndex(d => d[0] > h)), a = DAY[i - 1], b = DAY[i], t = (h - a[0]) / (b[0] - a[0]);
    let fog = blend(a[1], b[1], t), top = blend(a[2], b[2], t), light = blend(a[3], b[3], t);
    const night = mix(a[4], b[4], t), grey = clamp((this.cloud - 0.4) / 0.6, 0, 1), lum = v => v[0] * 0.3 + v[1] * 0.55 + v[2] * 0.15;
    const dull = [0.94, 0.98, 1.04].map(v => v * lum(fog) * mix(1, 0.82, this.rain));
    fog = blend(fog, dull, grey * 0.85); top = blend(blend(top, dull.map(v => v * 0.72), grey * 0.9), fog, ease(0.35, 1, this.mist) * 0.85);
    light = blend(light, [0.95, 0.98, 1.05].map(v => v * lum(light) * mix(0.8, 1.35, night)), grey * 0.85);
    // The sun by day, the moon by night, both from east over south to west
    const up = h > RISES && h < SETS, turn = (up ? (h - RISES) / (SETS - RISES) : ((h - SETS + 24) % 24) / (24 - SETS + RISES)) * Math.PI;
    const d = [Math.cos(turn), Math.sin(turn) * 0.95, 0.35 + Math.sin(turn) * 0.45], l = Math.hypot(...d);
    return {
      fog, top, light, night, far: far * mix(1, 0.075, Math.min(1, this.mist) ** 0.6) * mix(1, 0.9, this.rain), veil: 1 - ease(0.35, 1, this.mist), sun: d.map(v => v / l), moon: up ? 0 : 1, clear: 1 - grey,
      low: up ? 1 - ease(0.1, 0.5, d[1] / l) : 0, cloud: this.cloud, wind: this.wind, wet: this.wet, snow: [this.cover, this.line / RISE],
    };
  }
}
