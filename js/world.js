// The land and the road through it: heights, surfaces, what stands beside the road and what a car can hit.
// x runs east, z runs south, s is the distance along a road, lat the distance to the right of its middle.
// Every road has its own stretch of s with a wide empty gap before the next, so s alone says which road is meant.
import { KINDS, LAND, LINKS, NUMBERS, PLACES, RISE, ROADS, SCALE, SIGHTS, SPANS, STEP, VILLAGES } from './mapdata.js';
import { makeRng } from './rng.js';

export { PLACES, RISE, SCALE, SPANS, STEP };
export const LAND_CELL = LAND.cell;
const hypot = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot takes several times as long
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- Road ----------
export const road = []; // points of all roads, with holes in the gaps
export const RUNS = ROADS.map(({ first, pts }, id) => {
  const last = first + pts.length - 1;
  pts.forEach(([x, z, h], i) => {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]);
    road[first + i] = { x, z, y: h / RISE, dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l, grade: (q[2] - p[2]) / RISE / l, lean: 0 };
  });
  return { id, first, last, from: first * STEP, to: last * STEP };
});
// The mouth of a road lies in the slope of the road it meets; lean: rise per metre to the right
for (const l of LINKS) { const m = road[l.s / STEP]; for (let j = 0; j < 6; j++) { const p = road[l.end / STEP + l.out * j]; p.lean = m.grade * (p.dx * m.dz - p.dz * m.dx) * (1 - ease(1, 6, j)); } }
export const N = road.length, LENGTH = RUNS[0].to; // LENGTH: the main road, Izmir to Egirdir
// Where a road ends without meeting another: { s, dir }, dir the way that leads there
export const TIPS = RUNS.flatMap(r => [{ s: r.from, dir: -1 }, { s: r.to, dir: 1 }]).filter(t => !LINKS.some(l => l.end === t.s));
// Looked up by road point, as this is asked all the time; half of each gap goes to the road before it
const OWNER = new Uint8Array(N);
for (const r of RUNS) OWNER.fill(r.id, r.id ? Math.ceil((RUNS[r.id - 1].last + r.first) / 2) : 0);
export const runOf = s => RUNS[OWNER[Math.floor(s / STEP)] ?? (s > 0 ? RUNS.length - 1 : 0)];
// The same points as plain numbers, for the searches below
const PX = new Float64Array(N).fill(Infinity), PZ = new Float64Array(N).fill(Infinity);
road.forEach((p, i) => { PX[i] = p.x; PZ[i] = p.z; });
// The nearest s that is really on a road
export const fix = s => { const r = runOf(s); return s < r.from ? r.from : s > r.to ? r.to : s; };
const P = i => road[fix(i * STEP) / STEP];
const place = s => { const r = runOf(s), f = clamp(s, r.from, r.to) / STEP, i = Math.min(Math.floor(f), r.last - 1); return [i, f - i]; };
// 0 where the road is divided, 1 where both directions share it, and a gradual change between them
const THIN = [];
for (const r of RUNS) { const kinds = KINDS.filter(([s]) => runOf(s) === r); for (let i = r.first; i <= r.last; i++) THIN[i] = kinds.reduce((v, [from, wide], k) => (k ? mix(v, 1 - wide, ease(from - 45, from + 45, i * STEP)) : 1 - wide), 0); }
export const narrow = s => { const [i, t] = place(s); return mix(THIN[i], THIN[i + 1], t); };
export const numberAt = s => NUMBERS.findLast(([from]) => s >= from)[1];

// ---------- Settlements ----------
// Each keeps its distance along the road; neighbours meet halfway
const REACH = [0, 130, 230, 560];
export const TOWNS = PLACES.map((p, i) => {
  const run = runOf(p.s), near = q => q && runOf(q.s) === run && q, a = near(PLACES[i - 1]), b = near(PLACES[i + 1]), r = REACH[p.size] * (p.s < 1 || ['ANKARA', 'İSTANBUL'].includes(p.name) ? 1.6 : 1);
  return { name: p.name, size: p.size, city: p.size === 3, s: p.s, from: Math.max(run.from, p.s - r, a ? (a.s + p.s) / 2 + 20 : 0), to: Math.min(run.to, p.s + r, b ? (b.s + p.s) / 2 - 20 : Infinity) };
});
// Looked up in stretches of 256 m, as this is asked for every point of every road
const TOWNS_BY = new Map();
for (const t of TOWNS) for (let k = Math.floor(t.from / 256); k <= t.to / 256; k++) { if (!TOWNS_BY.has(k)) TOWNS_BY.set(k, []); TOWNS_BY.get(k).push(t); }
export const townAt = s => TOWNS_BY.get(Math.floor(s / 256))?.find(t => s >= t.from && s < t.to);
// Places along each road, and beyond an end that meets another road the town that waits there; that one has no s of its own
export const STOPS = RUNS.map(run => {
  const list = TOWNS.filter(t => runOf(t.s) === run);
  for (const l of LINKS) if (runOf(l.end) === run && !list.some(t => Math.abs(t.s - l.end) < 300)) {
    const t = TOWNS.filter(q => q.size > 1 && runOf(q.s) === runOf(l.s)).sort((a, b) => Math.abs(a.s - l.s) - Math.abs(b.s - l.s))[0];
    list.push({ ...t, s: l.end - l.out * Math.abs(t.s - l.s), beyond: true });
  }
  return list;
});
// What a direction sign names: the next district and, unless that is a province already, the next province; d is how far
export function goals(s, dir) {
  const all = STOPS[runOf(s).id].filter(t => t.size > 1 && (t.s - s) * dir > 0).sort((a, b) => (a.s - b.s) * dir), out = all.filter(t => t.beyond || s < t.from || s > t.to), list = out.length ? out : all, [a] = list, b = list.find(t => t !== a && (a.size > 2 || t.size > 2));
  return [a, b].filter(Boolean).map(t => ({ name: t.name, d: Math.abs(t.s - s) }));
}
// Metres by road between two places near each other
export function apart(a, b) {
  const p = runOf(a), q = runOf(b);
  if (p === q) return Math.abs(a - b);
  return FORKS.reduce((d, l) => { const m = runOf(l.s), o = runOf(l.end); return p === m && q === o ? Math.min(d, Math.abs(a - l.s) + Math.abs(b - l.end)) : p === o && q === m ? Math.min(d, Math.abs(a - l.end) + Math.abs(b - l.s)) : d; }, Infinity);
}
// Road points closer than r to any of these places
const within = (list, r) => { const near = new Uint8Array(N); for (const s of list) for (let i = Math.max(0, Math.floor((s - r) / STEP)); i <= (s + r) / STEP; i++) if (Math.abs(s - i * STEP) < r) near[i] = 1; return near; };
// On a bridge over the sea
const SPANNED = new Uint8Array(N);
for (const q of SPANS) SPANNED.fill(1, q.from / STEP, q.to / STEP);
export const spanAt = s => !!SPANNED[Math.floor(s / STEP)];
// Stretches of broken tarmac, out in the country
const JOINED = within(LINKS.flatMap(l => [l.s, l.end]), 60);
const BAD = road.map((_, i) => !SPANNED[i] && !townAt(i * STEP) && !JOINED[i] && (THIN[i] > 0.9 || hash(Math.floor(i / 70), 77) > 0.87));
export const worn = s => BAD[place(s)[0]];

// Edges of one side of the road, from the middle outwards: verge, inner line, lane, dashes, lane, outer line, shoulder
export function columns(s) {
  const t = narrow(s), sizes = [mix(2, 0, t), mix(0.5, 0, t), mix(0.15, 0.08, t), 3.4, mix(0.15, 0, t), mix(3.4, 0, t), 0.15, mix(1.9, 0.9, t)];
  let at = 0;
  return sizes.map(w => (at += w));
}
export const halfWidth = s => mix(11.65, 4.53, narrow(s));
// Middle of the lane to drive in; dir 1 with rising s, -1 against it
export const lane = (s, dir) => dir * mix(7.9, 1.78, narrow(s));
export const OVERTAKE = 4.35;                // middle of the left-hand lane of a divided road

export const heading = (s, dir = 1) => { const p = P(Math.round(s / STEP)); return Math.atan2(p.dx * dir, -p.dz * dir); };
export function point(s, lat) {
  const [i, t] = place(s), p = road[i], q = road[i + 1];
  const dx = mix(p.dx, q.dx, t), dz = mix(p.dz, q.dz, t);
  return { x: mix(p.x, q.x, t) - dz * lat, z: mix(p.z, q.z, t) + dx * lat, y: mix(p.y, q.y, t) + mix(p.lean, q.lean, t) * lat };
}

const HASH = 64, near = new Map(), key = (i, j) => (i + 5000) * 10000 + j + 5000;
road.forEach((p, i) => { const k = key(Math.floor(p.x / HASH), Math.floor(p.z / HASH)); if (!near.has(k)) near.set(k, []); near.get(k).push(i); });

// Road points in a hash cell and its neighbours, a list for each road there, gathered once
const zones = new Map(), NOBODY = [];
function zone(ci, cj) {
  const k = key(ci, cj);
  let list = zones.get(k);
  if (!list) {
    const by = [];
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const n of near.get(key(i, j)) || NOBODY) (by[runOf(n * STEP).id] ??= []).push(n);
    zones.set(k, list = by.length ? by.filter(Boolean) : NOBODY);
  }
  return list;
}

function onto(list, x, z) {
  let best = -1, d2 = HASH * HASH;
  for (const k of list) {
    const u = PX[k] - x, v = PZ[k] - z, d = u * u + v * v;
    if (d < d2) { d2 = d; best = k; }
  }
  if (best < 0) return null;
  const p = road[best], t = clamp(((x - p.x) * p.dx + (z - p.z) * p.dz) / STEP, -1, 1), r = runOf(best * STEP), s = clamp((best + t) * STEP, r.from, r.to);
  const [i, u] = place(s), a = road[i], b = road[i + 1];
  const px = mix(a.x, b.x, u), pz = mix(a.z, b.z, u), side = a.dx * (z - pz) - a.dz * (x - px) < 0 ? -1 : 1, lat = hypot(x - px, z - pz) * side;
  return { s, i, lat, y: mix(a.y, b.y, u) + mix(a.lean, b.lean, u) * clamp(lat, -9, 9), grade: mix(a.grade, b.grade, u) };
}
// Nearest place on each road within a hash cell's reach
function projects(x, z) { return zone(Math.floor(x / HASH), Math.floor(z / HASH)).map(l => onto(l, x, z)).filter(Boolean); }
// Nearest place on a road, or null when it is further than a hash cell away. Where two roads meet, the main one comes first
export function project(x, z) {
  const lists = zone(Math.floor(x / HASH), Math.floor(z / HASH));
  if (lists.length < 2) return lists.length ? onto(lists[0], x, z) : null;
  let best = null, least = Infinity;
  for (const l of lists) {
    const p = onto(l, x, z), out = p ? Math.abs(p.lat) - halfWidth(p.s) : Infinity;
    if (out <= 0) return p;
    if (out < least) { least = out; best = p; }
  }
  return best;
}
// Whether a road other than the one at s runs within r of here
const crossed = (x, z, s, r) => { const own = runOf(s); return projects(x, z).some(p => runOf(p.s) !== own && Math.abs(p.lat) < halfWidth(p.s) + r); };
// Where roads meet: s on the main one, side of it, end on the other, out the way along that leads off; half is the width of the mouth
export const FORKS = LINKS.map(l => ({ ...l, half: halfWidth(l.end) }));
export const forkNear = (s, d) => FORKS.some(l => Math.abs(l.s - s) < d || Math.abs(l.end - s) < d);
// The same without a limit, for finding the way back
export function closest(x, z) {
  let best = 0, d2 = Infinity;
  for (let k = 0; k < N; k++) { const u = PX[k] - x, v = PZ[k] - z, d = u * u + v * v; if (d < d2) { d2 = d; best = k; } }
  return { s: best * STEP, d: Math.sqrt(d2) };
}

// ---------- Land ----------
function hash(i, j) { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}
const WET = 9000, BYTES = Uint8Array.fromBase64 ? Uint8Array.fromBase64(LAND.data) : Uint8Array.from(atob(LAND.data), c => c.charCodeAt(0));
const RAW = new Int16Array(BYTES.buffer);
// Open water: the sea and the lakes
export function water(x, z) {
  const i = Math.round((x - LAND.x) / LAND.cell), j = Math.round((z - LAND.z) / LAND.cell);
  return i >= 0 && j >= 0 && i < LAND.cols && j < LAND.rows && RAW[j * LAND.cols + i] >= WET;
}
export const LAND_BOX = { x: LAND.x, z: LAND.z, w: LAND.cols * LAND.cell, h: LAND.rows * LAND.cell };
export function relief(x, z) {
  const i = Math.round((x - LAND.x) / LAND.cell), j = Math.round((z - LAND.z) / LAND.cell);
  if (i < 0 || j < 0 || i >= LAND.cols || j >= LAND.rows) return null;
  const h = RAW[j * LAND.cols + i];
  return h >= WET ? -1 : h;
}
function natural(x, z) {
  const fx = clamp((x - LAND.x) / LAND.cell, 0, LAND.cols - 1.001), fz = clamp((z - LAND.z) / LAND.cell, 0, LAND.rows - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  let wet = 0;
  const at = (a, b) => { const h = RAW[(j + b) * LAND.cols + i + a]; if (h < WET) return h; wet++; return h - 10000; };
  const h = mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v) / RISE;
  return h + (noise(x / 47, z / 47) * 1.6 + noise(x / 17, z / 17) * 0.5) * (1 - wet / 4);
}
// ---------- Filling stations and rest areas ----------
// Level tarmac bays along the shoulder: { kind, name, s, from, to, side }
export const BAY = 34;                       // how far a bay reaches out from the shoulder
export const BAYS = [];
const BAYS_BY = new Map(), baysNear = s => BAYS_BY.get(Math.floor(s / 128)) || NOBODY; // those within 60 m, looked up in stretches of 128 m
export const bayAt = (s, side) => baysNear(s).find(b => b.side === side && s >= b.from && s < b.to);
{
  const FUEL = ['ÇINAR PETROL', 'DEFNE PETROL', 'ÜÇ İNCİR PETROL', 'EGE YILDIZI PETROL'], REST = ['MENDERES DİNLENME TESİSİ', 'YÖRÜK DİNLENME TESİSİ', 'GÖL DİNLENME TESİSİ', 'GÜL DİNLENME TESİSİ'], HIGHLAND = ['HAŞHAŞ DİNLENME TESİSİ', 'SUCUK LOKUM KONAĞI', 'KALE DİNLENME TESİSİ'], PLAIN = ['OVA DİNLENME TESİSİ', 'ETLİEKMEK KONAĞI', 'BEYŞEHİR DİNLENME TESİSİ'], TAURUS = ['TOROS DİNLENME TESİSİ', 'ELMA BAHÇESİ DİNLENME TESİSİ', 'HÖYÜK DİNLENME TESİSİ'], COAST = ['EGE DİNLENME TESİSİ', 'ZEYTİNLİK DİNLENME TESİSİ', 'İMBAT DİNLENME TESİSİ'], SHORE = ['PORTAKAL DİNLENME TESİSİ', 'AKDENİZ DİNLENME TESİSİ', 'ÇAM GÖLGESİ DİNLENME TESİSİ'], HONEY = ['ÇAM BALI DİNLENME TESİSİ', 'YAYLA DİNLENME TESİSİ', 'ZEYBEK DİNLENME TESİSİ'], VINEYARD = ['BAĞ EVİ DİNLENME TESİSİ', 'ÜZÜM KONAĞI', 'GEDİZ DİNLENME TESİSİ'];
  const NEWER = [['YAYLA DİNLENME TESİSİ', 'ELMA BAHÇESİ DİNLENME TESİSİ', 'YÖRÜK DİNLENME TESİSİ'], HIGHLAND, ['ÇİNİ KONAĞI', 'BOZKIR DİNLENME TESİSİ', 'BAŞAK DİNLENME TESİSİ'], ['HÖŞMERİM KONAĞI', 'ÇAMLIK DİNLENME TESİSİ', 'ZEYTİNLİK DİNLENME TESİSİ'], ['MERMER DİNLENME TESİSİ', 'KAYMAK KONAĞI', 'KİLİM DİNLENME TESİSİ'], ['TUZ GÖLÜ DİNLENME TESİSİ', 'BOZKIR DİNLENME TESİSİ', 'KULU DİNLENME TESİSİ'],
    ['KESTANE ŞEKERİ KONAĞI', 'KÖRFEZ DİNLENME TESİSİ', 'PİŞMANİYE KONAĞI'], ['SUSURLUK AYRANI KONAĞI', 'MARMARA DİNLENME TESİSİ', 'KUŞ CENNETİ DİNLENME TESİSİ'], ['MANYAS DİNLENME TESİSİ', 'ULUABAT DİNLENME TESİSİ', 'OVA DİNLENME TESİSİ'], ['BOLU DAĞI DİNLENME TESİSİ', 'ABANT DİNLENME TESİSİ', 'ÇAM KOKUSU DİNLENME TESİSİ'],
    ['AYÇİÇEĞİ DİNLENME TESİSİ', 'TRAKYA DİNLENME TESİSİ', 'BADEM EZMESİ KONAĞI'], ['BOĞAZ RÜZGÂRI DİNLENME TESİSİ', 'PEYNİR HELVASI KONAĞI', 'KAZ DAĞI DİNLENME TESİSİ'], ['ERGENE DİNLENME TESİSİ', 'PİRİNÇ TARLASI DİNLENME TESİSİ', 'AYÇİÇEĞİ DİNLENME TESİSİ'], ['ISTRANCA DİNLENME TESİSİ', 'HARDALİYE KONAĞI', 'TRAKYA DİNLENME TESİSİ'], ['ÇİFTLİK DİNLENME TESİSİ', 'OVA DİNLENME TESİSİ', 'MARMARA DİNLENME TESİSİ'], ['YARIMADA DİNLENME TESİSİ', 'ÇAMLIK DİNLENME TESİSİ', 'SARDALYA KONAĞI']]; // from road 14 on
  const fits = (s, side) => {
    for (let d = -90; d <= 90; d += 10) {
      const i = Math.round((s + d) / STEP), p = road[i], q = road[i + 3];
      if (!q || spanAt(s + d) || townAt(s + d) || THIN[i] || Math.abs(p.grade) > 0.022 || Math.abs(p.dx * q.dz - p.dz * q.dx) > 0.05) return false;
      if (VILLAGES.some(v => Math.abs(v.s - s) < 130)) return false;
      const e = point(s + d, side * 48);
      if (water(e.x, e.z) || Math.abs(natural(e.x, e.z) - p.y) > 7) return false;
    }
    return true;
  };
  for (const r of RUNS) for (let last = -2000, s = r.from + (r.id ? 400 : 1200); s < r.to - 400; s += 40) {
    if (s - last < 1900 || forkNear(s, 260)) continue;
    const n = BAYS.length, side = [1, -1, -1, 1][n % 4], kind = n % 3 === 2 ? 'rest' : 'fuel', list = kind === 'fuel' ? FUEL : r.id > 13 ? NEWER[r.id - 14] : r.id === 13 ? VINEYARD : r.id === 11 ? HONEY : r.id > 9 ? SHORE : r.id > 5 ? COAST : r.id > 4 ? TAURUS : r.id > 3 ? PLAIN : r.id > 1 ? HIGHLAND : REST;
    if (fits(s, side)) { const b = { kind, side, s, from: s - 36, to: s + 36, name: list[Math.floor(n / 3 + (kind === 'rest' ? 0 : n % 3)) % list.length] }; BAYS.push(b); for (let k = Math.floor((s - 60) / 128); k <= Math.floor((s + 60) / 128); k++) BAYS_BY.set(k, [...BAYS_BY.get(k) || [], b]); last = s; }
  }
}

// Land cut and filled to carry the road, before it is turned into triangles
function carried(x, z) {
  const every = projects(x, z), all = every.filter(p => !spanAt(p.s)), y = raised(all, x, z);
  // Under a bridge the land stays as it is, and clear of the deck
  return every.length === all.length ? y : every.reduce((v, p) => (spanAt(p.s) ? Math.min(v, p.y - 1.6 + Math.max(0, Math.abs(p.lat) - halfWidth(p.s) - 6) * 0.4) : v), y);
}
function raised(all, x, z) {
  const wild = natural(x, z);
  let free = 1, sum = 0, y = 0;
  for (const p of all) {
    const w = halfWidth(p.s), d = Math.abs(p.lat);
    // A bay fades in over a few metres, or the land would stand up like a wall at its ends
    let bay = 0;
    for (const b of baysNear(p.s)) if (Math.abs(p.s - b.s) < 60 && b.side === Math.sign(p.lat)) bay = Math.max(bay, 1 - ease(36, 60, Math.abs(p.s - b.s)));
    const loose = ease(mix(w + 7, w + BAY + 4, bay), HASH - 1, d);
    if (all.length < 2) return mix(p.y - 0.35, wild, loose);
    // Between two roads the nearer has more say, and on the tarmac of the main one only that one counts
    const say = (1 - loose) / (loose + (d < w + 1 ? 1e-6 : 1e-3));
    free *= loose; sum += say; y += say * (p.y - 0.35);
  }
  return sum ? mix(y / sum, wild, free) : wild;
}

// ---------- Side roads ----------
// Old single-track lanes from the road to a village: { name, s, side, pts: [{ x, z, y, dx, dz, grade }] }
export const SIDE_HALF = 2.7, STREET_HALF = 3.9;
const sideNear = new Map();
export const SIDES = [];
// Heights for a lane that starts level with the road at s; null when a car could not climb it
function graded(pts, level) {
  let ys = pts.map(p => carried(p.x, p.z) + 0.35);
  for (let k = 0; k < 160; k++) ys = ys.map((y, i) => (i < 4 ? level : i === ys.length - 1 ? y : (ys[i - 1] + y * 2 + ys[i + 1]) / 4));
  return ys.some((y, i) => i && Math.abs(y - ys[i - 1]) > 0.18 * STEP) ? null : ys;
}
function addSide(o, ys, list = SIDES) {
  const { pts, half } = o;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = hypot(b.x - a.x, b.z - a.z);
    Object.assign(p, { half, y: ys[i], dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, grade: (ys[Math.min(ys.length - 1, i + 1)] - ys[Math.max(0, i - 1)]) / l });
    // Listed in every cell that it can be reached from, so that a search has to look into one only
    for (let u = Math.floor((p.x - 32) / 32); u <= Math.floor((p.x + 32) / 32); u++) for (let v = Math.floor((p.z - 32) / 32); v <= Math.floor((p.z + 32) / 32); v++) { const k = key(u, v), q = sideNear.get(k); if (q) q.push(p); else sideNear.set(k, [p]); }
    p.of = o; p.m = i ? a.m + hypot(p.x - a.x, p.z - a.z) : 0; // metres from the start
  });
  pts.forEach((p, i) => { p.next = pts[i + 1]; p.prev = pts[i - 1]; });
  list.push(o);
}
// ---------- Streets ----------
// Every town has avenues and streets behind its main road: columns cross it, rows run beside it. All of them lie on one smooth
// surface, so that they meet level. off is the distance from the edge of the main road
export const WALK = 2.2, LANE_HALF = 3;       // width of a pavement; half of a back street
export const JUNCTIONS = [];                  // with traffic lights: { s, name }. Two in every city, one in a district town
export const STREETS = [];                    // rows: { name, s, side, pts, half, street, grid, knots }
export const CORNERS = [];                    // rounded corners where two streets cross
export const GRIDS = [];                      // { town, side, cols: [{ s, half, reach }], rows: [{ off, half }], cell(i, r) }
const ROW1 = 46, ROW2 = 92, ARM = 112;
// Landmarks of Thrace and the Dardanelles: town, from and to beyond its limits, metres off the road, what
const THRACE = [['EDİRNE', 150, 0, 40, { kind: 'selimiye', w: 46, d: 38 }], ['UZUNKÖPRÜ', -700, 700, 46, { kind: 'arches', w: 78, d: 6 }], ['ÇANAKKALE', 200, 0, 17, { kind: 'horse', w: 12, d: 6 }], ['ÇANAKKALE', 420, 0, 11, { kind: 'clock', w: 6, d: 6 }], ['ECEABAT', 0, 1200, 42, { kind: 'keep', w: 44, d: 44 }]];
// Ground kept free for the landmarks that are put up further down
const RESERVED = [];
const nearMevlana = () => {
  const avenue = runOf(TOWNS.find(q => q.name === 'KONYA').s), away = i => hypot(road[i].x - SIGHTS.mevlana[0], road[i].z - SIGHTS.mevlana[1]);
  let i = avenue.first; for (let k = i; k <= avenue.last; k++) if (away(k) < away(i)) i = k;
  const s = i * STEP + 36, o = point(s, 0), h = road[Math.round(s / STEP)], side = (SIGHTS.mevlana[0] - o.x) * -h.dz + (SIGHTS.mevlana[1] - o.z) * h.dx > 0 ? 1 : -1;
  return { s, side };
};
const nearCastle = () => { const c = closest(...SIGHTS.karahisar), e = project(...SIGHTS.karahisar) || { s: c.s, lat: 1 }; return { s: e.s, side: Math.sign(e.lat || 1) }; };
const keepFree = (s, lat, r) => { const p = point(s, lat); RESERVED.push({ x: p.x, z: p.z, r }); };
// The first place in reach with room for something w by d, out metres from the road
function room(from, to, out, w, d, test = () => true) {
  const r = hypot(w, d) / 2;
  for (let s = from; s < to; s += 12) for (const k of [1, -1]) {
    const lat = k * (halfWidth(s) + out), p = point(s, lat);
    if (bayAt(s, k) || spanAt(s) || forkNear(s, 90) || Math.abs(natural(p.x, p.z) - point(s, 0).y) >= 9 || water(p.x, p.z)) continue;
    const q = project(p.x, p.z), v = sideAt(p.x, p.z);
    if (q && Math.abs(q.lat) < halfWidth(q.s) + r + 3 || v && v.d < v.half + r + 1 || !test(p, r)) continue;
    return { s, k, p, r };
  }
}
{
  const t = name => TOWNS.find(q => q.name === name), c = closest(...SIGHTS.castle).s, k = nearCastle(), m = nearMevlana();
  keepFree(c, 74, 40); keepFree(townAt(c).to + 45, 46, 26); keepFree(k.s, k.side * 58, 46); keepFree(m.s, m.side * 60, 34); keepFree(m.s, m.side * 28, 26);
  for (const [name, a, b, out, w, d] of [['KARAMAN', 50, 0, 42, 44, 44], ['ÇEŞME', 40, 0, 42, 44, 44], ['SİDE', 20, 200, 34, 22, 14], ['MANİSA', 60, 0, 26, 30, 24], ['FETHİYE', 0, 400, 34, 42, 12], ['DEMRE', -300, 400, 34, 42, 12], ['KAŞ', 0, 0, 10, 4, 3], ['KALKAN', 0, 0, 10, 4, 3], ['ANKARA', 60, 0, 44, 48, 40], ['KÜTAHYA', 200, 0, 11, 6, 6], ['BALIKESİR', 200, 0, 11, 6, 6], ['BURSA', 150, 0, 32, 40, 30], ...THRACE.map(([name, a, b, out, o]) => [name, a, b, out, o.w, o.d])]) {
    const q = t(name), spot = room(q.from + a, q.to + b, out, w, d);
    if (spot) RESERVED.push({ ...spot.p, r: spot.r + 3 });
  }
  for (const [name, a, b, out, w, d] of [['ANTALYA', -60, 0, 22, 26, 6], ['AKŞEHİR', -60, 300, 9, 5, 4]]) { const q = t(name), spot = room(q.s + a, q.to + b, out, w, d); if (spot) RESERVED.push({ ...spot.p, r: spot.r + 3 }); }
  { const q = t('ALAÇATI'); for (let n = 0, s = q.s - 40; n < 3; n++) { const spot = room(s, q.to + 200, 20, 9, 9); if (!spot) break; RESERVED.push({ ...spot.p, r: 11 }); s = spot.s + 26; } }
}
for (const t of TOWNS) if (t.size > 1 && t.to - t.from > 120) {
  const own = runOf(t.s), rows = t.city ? [{ off: ROW1, half: STREET_HALF }, { off: ROW2, half: LANE_HALF }] : [{ off: ROW1, half: LANE_HALF }, { off: ROW2, half: LANE_HALF }], last = rows.at(-1).off;
  // The surface, on a grid of 16 by 14 metres
  const U = 16, V = 14, n = Math.ceil((t.to - t.from) / U) + 1, m = Math.ceil((ARM + 4) / V) + 1;
  const sheet = [1, -1].map(side => {
    let h = [];
    for (let i = 0; i < n; i++) { const s = t.from + i * U, w = halfWidth(s), at = point(s, side * w).y; for (let j = 0; j < m; j++) { const p = point(s, side * (w + j * V)); h.push(j ? mix(at, carried(p.x, p.z) + 0.35, ease(0, 50, j * V)) : at); } }
    for (let k = 0; k < 14; k++) h = h.map((v, q) => { const i = Math.floor(q / m), j = q % m, get = (a, b) => h[clamp(a, 0, n - 1) * m + clamp(b, 0, m - 1)]; return j ? (get(i - 1, j) + get(i + 1, j) + get(i, j - 1) + get(i, j + 1) + 2 * v) / 6 : v; });
    // On a hillside the streets are cut into the slope or banked up, so that a car can climb them
    for (let i = 0; i < n; i++) for (let j = 1; j < m; j++) { const q = h[i * m + j - 1], most = V * (j < 2 ? 0.085 : 0.12); h[i * m + j] = clamp(h[i * m + j], q - most, q + most); }
    return h;
  });
  const level = (s, side, off) => {
    const h = sheet[side > 0 ? 0 : 1], a = clamp((s - t.from) / U, 0, n - 1.001), b = clamp(off / V, 0, m - 1.001), i = Math.floor(a), j = Math.floor(b), v = b - j;
    if (!j) return mix(point(s, side * halfWidth(s)).y, mix(h[i * m + 1], h[(i + 1) * m + 1], a - i), v);
    return mix(mix(h[i * m + j], h[(i + 1) * m + j], a - i), mix(h[i * m + j + 1], h[(i + 1) * m + j + 1], a - i), v);
  };
  const place3 = (s, side, off) => { const p = point(s, side * (halfWidth(s) + off)); return { x: p.x, z: p.z, y: level(s, side, off) }; };
  // Room for a street of this half width here
  const clear = (s, side, off, half) => {
    const { x, y, z } = place3(s, side, off), lat = halfWidth(s) + off;
    if (spanAt(s) || water(x, z) || Math.abs(y - carried(x, z)) > 6 || RESERVED.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + half + WALK) ** 2)) return false;
    if (off > 8 && projects(x, z).some(q => (runOf(q.s) === own ? Math.abs(q.lat) < Math.min(lat, 60) - 8 : Math.abs(q.lat) < halfWidth(q.s) + half + 14))) return false;
    const v = sideAt(x, z);
    return !v || v.d > v.half + half + 12;
  };
  const along = (s, side) => { let y = null; for (let off = 0; off <= last; off += 4) { const p = place3(s, side, off); if (y !== null && Math.abs(p.y - y) > (off < 13 ? 0.1 : 0.17) * 4 || !clear(s, side, off, LANE_HALF)) return off; y = p.y; } return ARM; };
  const free = s => Math.abs(road[s / STEP].grade) < 0.085 && s > t.from + 26 && s < t.to - 26 && !forkNear(s, 64) && !FORKS.some(l => Math.abs(Math.abs(l.s - s) - 130) < 9 || Math.abs(Math.abs(l.end - s) - 75) < 9); // nor where the boards before a fork stand
  // Lights first
  const lit = [];
  for (const f of t.city ? [0.3, 0.72] : [0.5]) for (const nudge of [0, 40, -40, 80, -80, ...(t.city ? [120, -120, 160, -160, 200, -200] : [])]) {
    const s = Math.round((t.from + (t.to - t.from) * f + nudge) / STEP) * STEP, i = s / STEP;
    if (s < t.from + 50 || s > t.to - 50 || narrow(s) || forkNear(s, 150) || Math.abs(road[i].grade) > 0.045 || JUNCTIONS.some(j => Math.abs(j.s - s) < 130)) continue;
    if ([1, -1].some(side => { if (along(s, side) < ARM) return true; for (let off = 0; off < ARM - 11; off += 4) if (!clear(s, side, off, STREET_HALF) || Math.abs(level(s, side, off + 4) - level(s, side, off)) > (off < 9 ? 0.1 : 0.18) * 4) return true; return false; })) continue;
    lit.push(s); JUNCTIONS.push({ s, name: t.name });
    break;
  }
  lit.sort((a, b) => a - b);
  // and the other columns evenly between them
  const stops = [t.from + 28, ...lit, t.to - 28], spots = [];
  stops.forEach((b, k) => { if (!k) return; const a = stops[k - 1], c = Math.max(1, Math.round((b - a) / 66)); for (let q = k > 1 ? 1 : 0; q < c + (k === stops.length - 1 ? 1 : 0); q++) spots.push(Math.round((a + (b - a) * q / c) / STEP) * STEP); });
  const list = [...new Set([...lit, ...spots])].sort((a, b) => a - b).filter((s, k, all) => lit.includes(s) || free(s) && !lit.some(q => Math.abs(q - s) < 40) && !(all[k - 1] > s - 36 && !lit.includes(all[k - 1])));
  for (const side of [1, -1]) {
    // A district town has its second row only round the lights
    let cols = list.map(s => { const light = lit.includes(s), far = light ? ARM : along(s, side), reach = far >= ARM ? rows.length : rows.filter(r => r.off + 6 < far).length; return { s, light, half: light ? STREET_HALF : LANE_HALF, reach: t.city || lit.some(q => Math.abs(q - s) < 150) ? reach : Math.min(reach, 1) }; }).filter(c => c.reach);
    // A row runs from one column to the next where the land allows it
    const link = () => rows.map((r, k) => cols.map((c, i) => {
      const d = cols[i + 1];
      if (!d || c.reach <= k || d.reach <= k || d.s - c.s > 150) return false;
      let was = null;
      for (let s = c.s; s <= d.s; s += STEP) { const p = place3(s, side, r.off); if (!clear(s, side, r.off, r.half)) return false; if (was) { const l = hypot(p.x - was.x, p.z - was.z); if (l < 1.4 || l > 9 || Math.abs(p.y - was.y) > (Math.min(s - c.s, d.s - s) < 10 ? 0.09 : 0.17) * l) return false; } was = p; }
      return true;
    }));
    // A back street that no row crosses would lead nowhere; without it its neighbours may reach each other
    let runs = link();
    for (let n = 0; n !== cols.length;) { n = cols.length; cols = cols.filter((c, i) => c.light || runs.some(r => r[i] || r[i - 1])); if (cols.length < n) runs = link(); }
    const grid = { town: t, side, cols, rows, linked: (i, r) => i >= 0 && !!runs[r]?.[i], place: (s, off) => place3(s, side, off) };
    if (!cols.length) continue;
    GRIDS.push(grid);
    const meets = (i, r) => grid.linked(i, r) || grid.linked(i - 1, r);
    cols.forEach((c, i) => {
      // A street ends at the last row that crosses it; only the one at the lights may go on alone
      const crossings = rows.map((r, k) => ({ r, k })).filter(({ k }) => k < c.reach && meets(i, k)), final = crossings.at(-1), alone = c.light && final?.k !== rows.length - 1, end = alone ? ARM - halfWidth(c.s) : final.r.off + final.r.half, pts = [], corners = [];
      for (let off = -0.3; off < end + (alone ? 0 : STEP); off += STEP) pts.push(place3(c.s, side, Math.min(off, end)));
      if (hypot(pts.at(-1).x - pts.at(-2).x, pts.at(-1).z - pts.at(-2).z) < 0.5) pts.pop();
      const o = { s: c.s, side, pts, half: c.half, street: true, grid, light: c.light, col: i, knots: [], corners };
      addSide(o, pts.map(p => p.y));
      c.street = o;
      for (const { r, k } of crossings) o.knots.push({ m: r.off + 0.3, half: r.half, sides: [grid.linked(i - 1, k), grid.linked(i, k)], ends: r.off >= end - 4 ? 1 : 0 });
    });
    rows.forEach((r, k) => {
      for (let i = 0; i < cols.length; i++) {
        if (!grid.linked(i, k)) continue;
        const from = i, pts = [], o = { side, half: r.half, street: true, grid, row: k, knots: [] };
        while (grid.linked(i, k)) i++;
        for (let s = cols[from].s; s <= cols[i].s; s += STEP) pts.push(place3(s, side, r.off));
        o.s = cols[from].s; o.pts = pts;
        addSide(o, pts.map(p => p.y), STREETS);
        for (let q = from; q <= i; q++) o.knots.push({ m: pts[(cols[q].s - o.s) / STEP].m, half: cols[q].half, sides: [true, cols[q].street.pts.at(-1).m > r.off + 4], ends: q === from ? -1 : q === i ? 1 : 0, col: cols[q].street });
      }
    });
    // Corners
    const R = 4;
    cols.forEach((c, i) => rows.forEach((r, k) => {
      if (k >= c.reach || !meets(i, k)) return;
      const o = place3(c.s, side, r.off), h = road[c.s / STEP], tx = h.dx, tz = h.dz, nx = -h.dz * side, nz = h.dx * side, e = place3(c.s + 4, side, r.off), w = place3(c.s - 4, side, r.off), wide = hypot(e.x - w.x, e.z - w.z), gs = (e.y - w.y) / wide, go = (level(c.s, side, r.off + 4) - level(c.s, side, r.off - 4)) / 8, beyond = c.street.pts.at(-1).m > r.off + 4;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        if (!grid.linked(a < 0 ? i - 1 : i, k) || b > 0 && !beyond) continue;
        const at = (u, v) => { const p = a * (c.half + u), q = b * (r.half + v); return { x: o.x + tx * p + nx * q, z: o.z + tz * p + nz * q, y: o.y + gs * p + go * q }; }, cells = [];
        for (let u = 0; u <= 6; u++) { const x = R * u / 6, reach = R - Math.sqrt(R * R - (R - x) ** 2); cells.push(Array.from({ length: 4 }, (_, v) => at(x, v ? reach * v / 3 : -0.5))); }
        const p = at(0, 0);
        CORNERS.push({ grid: cells, x: p.x, z: p.z, street: true }); c.street.corners.push(CORNERS.at(-1));
      }
    }));
  }
}
for (const v of VILLAGES) {
  const e = project(v.x, v.z) || closest(v.x, v.z), o = point(e.s, 0), h = road[Math.round(e.s / STEP)], side = (v.x - o.x) * -h.dz + (v.z - o.z) * h.dx > 0 ? 1 : -1;
  const from = point(e.s, side * (halfWidth(e.s) - 0.3)), bow = point(e.s, side * 75), pts = [];
  // Leaves at a right angle and bends towards the village
  let last = null;
  for (let t = 0; t <= 1.0001; t += 0.004) {
    const x = (1 - t) ** 2 * from.x + 2 * t * (1 - t) * bow.x + t * t * v.x, z = (1 - t) ** 2 * from.z + 2 * t * (1 - t) * bow.z + t * t * v.z;
    if (!last || hypot(x - last.x, z - last.z) >= STEP) pts.push(last = { x, z });
  }
  // Where the road is this steep, a level mouth would leave a step
  if (townAt(e.s) || Math.abs(h.grade) > 0.1 || pts.some((p, i) => { const q = project(p.x, p.z); return water(p.x, p.z) || i > 8 && q && Math.abs(q.lat) < halfWidth(q.s) + 12; })) continue;
  const ys = graded(pts, project(from.x, from.z).y);
  if (ys) addSide({ name: v.name, s: e.s, side, pts, half: SIDE_HALF }, ys);
}
// Where a side road joins, the strip between the carriageways is paved over
const OPEN = new Set();
const MOUTHS = [...SIDES, ...FORKS];
for (const { s, half } of MOUTHS.filter(m => !m.grid || m.light)) for (let i = Math.floor((s - half - 8) / STEP); i <= (s + half + 8) / STEP; i++) if (Math.abs(i * STEP + STEP / 2 - s) < half + 5) OPEN.add(i);
// Rounded corners where one road joins another, so that a car can turn without leaving the tarmac. Each is a grid of points,
// u along the road that is met and v along the one that joins, both from the corner between them; the last v of each u lies on the curve
const BLANK = [new Set(), new Set()], flareNear = new Map();
// ENDS: where a branch meets its road; at(v, lat) is the place v from that road's edge, grid the tarmac laid between a narrow road and the branch's first point
export const FLARES = [], ENDS = [], blankAt = (i, side) => BLANK[side > 0 ? 1 : 0].has(i); // whether the edge line is left out there
for (const m of MOUTHS) {
  const R = m.pts ? (m.street ? (m.light ? 8.1 : 5) : 6) : 11, U = 8, V = 6;
  const met = (u, v = 0) => point(m.s + u, m.side * (halfWidth(m.s + u) + v)); // the road may be growing narrower here
  const far = (p, q) => hypot(p.x - q.x, p.z - q.z), gap = m.pts ? 0 : far(met(0), point(m.end, 0));
  const same = !m.pts && far(met(1), point(m.end, 1)) < far(met(-1), point(m.end, 1)) ? 1 : -1;
  const lay = o => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = key(Math.floor(o.x / 32) + i, Math.floor(o.z / 32) + j); if (!flareNear.has(q)) flareNear.set(q, []); flareNear.get(q).push(o); } };
  const joins = (v, lat) => {
    if (!m.pts) {
      if (v >= gap || gap < 0.3) return point(m.end + m.out * (gap < 0.3 ? v : v - gap), lat);
      const p = met(same * lat), q = point(m.end, lat), t = v / gap;
      return { x: mix(p.x, q.x, t), z: mix(p.z, q.z, t), y: mix(p.y, q.y, t) };
    }
    const f = Math.max(0, (v + 0.3) / STEP), i = Math.min(Math.floor(f), m.pts.length - 2), t = f - i, p = m.pts[i], q = m.pts[i + 1];
    return { x: mix(p.x - p.dz * lat, q.x - q.dz * lat, t), z: mix(p.z + p.dx * lat, q.z + q.dx * lat, t), y: mix(p.y, q.y, t) };
  };
  if (!m.pts) {
    const o = { s: m.s, end: m.end, out: m.out, side: m.side, at: joins, grid: [], ...joins(gap / 2, 0) };
    if (gap >= 0.3) { o.grid = [-1, -0.5, 0, 0.5, 1].map(q => [0, 0.5, 1].map(t => joins(gap * t, q * m.half))); lay(o); }
    ENDS.push(o);
  }
  for (const e of [-1, 1]) {
    const c = met(e * m.half), k = far(joins(0, m.half), c) < far(joins(0, -m.half), c) ? m.half : -m.half, b0 = joins(0, k), grid = [];
    for (let i = 0; i <= U; i++) {
      const u = R * i / U, a = met(e * (m.half + u)), reach = R - Math.sqrt(R * R - (R - u) ** 2);
      grid.push(Array.from({ length: V + 1 }, (_, j) => { const v = reach * j / V, b = joins(v, k), t = v / (u + v || 1); return { x: a.x + b.x - b0.x + (b0.x - c.x) * t, z: a.z + b.z - b0.z + (b0.z - c.z) * t, y: a.y + b.y - b0.y + (b0.y - c.y) * t }; }));
    }
    const o = { s: m.s, grid, x: c.x, z: c.z, street: m.street };
    FLARES.push(o); lay(o);
  }
  for (let i = Math.floor((m.s - m.half - R) / STEP); i < (m.s + m.half + R) / STEP; i++) BLANK[m.side > 0 ? 1 : 0].add(i);
  if (!m.pts) for (let n = 0; n < (R - (gap < 0.3 ? 0 : gap)) / STEP; n++) for (const b of BLANK) b.add(m.end / STEP + (m.out > 0 ? n : -n - 1));
}
for (const o of CORNERS) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = key(Math.floor(o.x / 32) + i, Math.floor(o.z / 32) + j); if (!flareNear.has(q)) flareNear.set(q, []); flareNear.get(q).push(o); }
// Height of the rounded corner here, or null
function flareAt(x, z) {
  for (const { grid, x: cx, z: cz } of flareNear.get(key(Math.floor(x / 32), Math.floor(z / 32))) || []) {
    if ((x - cx) ** 2 + (z - cz) ** 2 > 200) continue;
    for (let i = 1; i < grid.length; i++) for (let j = 1; j < grid[i].length; j++) for (const [a, b, c] of [[grid[i - 1][j - 1], grid[i][j - 1], grid[i][j]], [grid[i - 1][j - 1], grid[i][j], grid[i - 1][j]]]) {
      const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(d) < 1e-6) continue;
      const p = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, q = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
      if (p >= -1e-3 && q >= -1e-3 && p + q <= 1.001) return p * a.y + q * b.y + (1 - p - q) * c.y;
    }
    // The sliver that a bend leaves between the ends of the two roads
    if ((x - cx) ** 2 + (z - cz) ** 2 < 2.25) return grid[0][0].y;
  }
  return null;
}
const flareWithin = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([u, v]) => flareAt(x + u, z + v) !== null);
export const openAt = s => OPEN.has(Math.floor(s / STEP));
// Nearest place on a side road within 32 m: distance from its middle and height there
export function sideAt(x, z) {
  const ci = Math.floor(x / 32), cj = Math.floor(z / 32);
  let best = null, least = 32;
  for (const p of sideNear.get(key(ci, cj)) || NOBODY) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < 1024) { const e = Math.sqrt(d) - p.half; if (e < least) { least = e; best = p; } } }
  if (!best) return null;
  let a = best, b = best.next, along = (x - a.x) * a.dx + (z - a.z) * a.dz;
  if (along < 0 && best.prev || !b) { a = best.prev; b = best; }
  const ux = b.x - a.x, uz = b.z - a.z, t = clamp(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz), 0, 1);
  return { d: hypot(a.x + ux * t - x, a.z + uz * t - z), y: mix(a.y, b.y, t), dx: a.dx, dz: a.dz, grade: a.grade, half: a.half, of: a.of, m: a.m + (b.m - a.m) * t };
}
function shaped(x, z) {
  const y = carried(x, z), q = sideAt(x, z);
  if (!q) return y;
  const p = project(x, z), clear = p ? ease(halfWidth(p.s) + 3, halfWidth(p.s) + 14, Math.abs(p.lat)) : 1;
  const h = mix(y, q.y - (q.of.grid ? 0.42 : 0.35), (1 - ease(q.half + (q.of.grid ? 14 : 7), 30, q.d)) * clear);
  return q.of.grid && q.d < q.half + 13 ? Math.min(h, q.y - 0.42) : h;
}

export const CELL = 8, CHUNK = 160;
const heights = new Map();
// Height at a corner of the land grid
export function corner(i, j) {
  const k = (i + 5000) * 20000 + j + 5000;
  let h = heights.get(k);
  if (heights.size > 600000) heights.clear(); // a long drive must not fill the memory
  if (h === undefined) heights.set(k, h = shaped(i * CELL, j * CELL));
  return h;
}
// Height of the drawn triangles, so wheels meet what the eye sees
export function terrain(x, z) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL), u = x / CELL - i, v = z / CELL - j;
  const a = corner(i, j), c = corner(i + 1, j + 1);
  if (u > v) { const b = corner(i + 1, j); return a + (b - a) * u + (c - b) * v; }
  const d = corner(i, j + 1);
  return a + (c - d) * u + (d - a) * v;
}

const KERB = 0.13;
export const SKIRT = 3, DROP = 0.6;
// Whether a pavement runs along this side of the main road
export const pavedAt = (s, side) => { const t = townAt(s); return (!!t && t.size > 1 || spanAt(s)) && !blankAt(Math.floor(s / STEP), side); };
function base(x, z) {
  const p = project(x, z);
  if (p) {
    const d = Math.abs(p.lat), w = halfWidth(p.s), verge = columns(p.s)[0];
    if (d < w) return p.y + (verge > 0.4 && !openAt(p.s) ? KERB * (1 - ease(verge - 0.25, verge, d)) : 0);
    const q = sideAt(x, z);
    // A street that leaves on a slope is level across and the road is not: the first metres lead from one to the other
    const meet = y => (d < w + 4 ? p.y + (y - p.y) * ease(0, 4, d - w) : y);
    if (q && q.d < q.half) return meet(q.y);
    const turn = flareAt(x, z);
    if (turn !== null) return meet(turn);
    if (d < w + BAY && bayAt(p.s, Math.sign(p.lat))) return p.y;
    if (d < w + SKIRT) return pavedAt(p.s, p.lat) ? p.y + KERB : Math.max(p.y - DROP * (d - w) / SKIRT, terrain(x, z));
  }
  const q = sideAt(x, z);
  if (q && q.of.grid && q.d >= q.half) { const turn = flareAt(x, z); if (turn !== null) return turn; if (q.d < q.half + WALK) return q.y + KERB; }
  if (q && q.d < q.half + 1.5) return Math.max(q.y - 0.4 * Math.max(0, q.d - q.half) / 1.5, terrain(x, z));
  return terrain(x, z);
}

// How much of a town the ground here is, from 0 in the fields to 1 between the houses
export function urban(x, z) {
  if (nearby(x, z, q => (q.kind === 'flats' || q.kind === 'house') && (q.x - x) ** 2 + (q.z - z) ** 2 < ((q.w + q.d) / 4 + 11) ** 2)) return 1;
  const p = project(x, z), t = p && townAt(p.s);
  if (!t) return 0;
  const wide = halfWidth(p.s) + (t.city ? 128 : t.size > 1 ? 92 : 44) + noise(x / 37, z / 37) * 16;
  return clamp((wide - Math.abs(p.lat)) / 10, 0, 1) * ease(0, 30, Math.min(p.s - t.from, t.to - p.s) + 12);
}

const PAVED = { grip: 0.95, drag: 0.002, rough: 0.2, name: 'paved' }, TARMAC = { grip: 1, drag: 0, rough: 0.05, name: 'asphalt' }, BROKEN = { grip: 0.9, drag: 0.004, rough: 0.45, name: 'worn' }, SOIL = { grip: 0.62, drag: 0.055, rough: 1, name: 'soil' };
export function surface(x, z) {
  const p = project(x, z), d = p ? Math.abs(p.lat) : Infinity;
  if (p && d <= halfWidth(p.s)) return d < columns(p.s)[0] - 0.2 && !openAt(p.s) ? SOIL : worn(p.s) ? BROKEN : TARMAC;
  const q = sideAt(x, z);
  if (q && q.d < q.half) return q.half > SIDE_HALF ? TARMAC : BROKEN;
  return p && d < halfWidth(p.s) + BAY && bayAt(p.s, Math.sign(p.lat)) || (p || q?.of.grid) && flareAt(x, z) !== null ? TARMAC : q?.of.grid && q.d < q.half + WALK ? PAVED : SOIL;
}
// Ground under a wheel, with the unevenness of its surface
export function ground(x, z) {
  const r = surface(x, z).rough;
  return base(x, z) + noise(x / 1.4, z / 1.4) * 0.035 * r + (r === BROKEN.rough ? Math.min(0, noise(x / 2.6 + 90, z / 2.6) + 0.45) * 0.09 : 0);
}
// Rise per metre to the east and to the south
export function slope(x, z) {
  const p = project(x, z);
  if (p && Math.abs(p.lat) < halfWidth(p.s)) return [road[p.i].dx * p.grade, road[p.i].dz * p.grade];
  const q = sideAt(x, z), e = 2;
  if (q && q.d < q.half) return [q.dx * q.grade, q.dz * q.grade];
  return [(base(x + e, z) - base(x - e, z)) / (2 * e), (base(x, z + e) - base(x, z - e)) / (2 * e)];
}

// ---------- Beside the road ----------
// What each bend allows, found once from the shape of the road and marked a little before it begins
const CALM = [[300, 110], [160, 90], [95, 70], [0, 50]];
const BEND = road.map((p, i) => { const a = P(i - 5), b = P(i + 5), r = 10 * STEP / (Math.abs(a.dx * b.dz - a.dz * b.dx) || 1e-9); return CALM.find(q => r > q[0])[1]; });
const MEETS = within(LINKS.map(l => l.end), 100), PASSES = within(LINKS.map(l => l.s), 130);
const LIMIT = road.map((_, i) => {
  const s = i * STEP, t = townAt(s);
  let v = t ? (t.city ? 50 : 70) : narrow(s) > 0.5 ? 90 : 110;
  for (let k = i - 20; k <= i + 20; k++) if (road[k]) v = Math.min(v, BEND[k]);
  if (MEETS[i]) v = Math.min(v, 50); // about to meet the main road
  if (PASSES[i]) v = Math.min(v, 70);
  return v;
});
export const limitAt = s => LIMIT[Math.round(fix(s) / STEP)];
// Country by country: what grows where. The main road runs east all the way, so x tells most regions apart
const placeX = name => PLACES.find(p => p.name === name).x;
const FIGS = placeX('ORTAKLAR'), COTTON = placeX('NAZİLLİ'), VINES = placeX('SARAYKÖY'), STEPPE = placeX('BOZKURT'), ROSES = placeX('KEÇİBORLU') - 500, APPLES = placeX('ISPARTA') + 450, SOUTH = PLACES.find(p => p.name === 'BURDUR').z - 250;
// North of the rose country: orchards by the lakes, and poppies on the high plain around Afyonkarahisar
const POPPIES = [placeX('DİNAR') - 600, PLACES.find(p => p.name === 'SENİRKENT').z - 450], CHERRIES = [placeX('ULUBORLU') - 900, PLACES.find(p => p.name === 'ULUBORLU').z + 300, placeX('ULUBORLU') + 350];
// Further east: wheat on the plain of Konya, cherries at Aksehir, bare hills round the lake of Beysehir
const WHEAT = placeX('ILGIN') - 500, AKSEHIR = [placeX('AKŞEHİR') - 1500, PLACES.find(p => p.name === 'AKŞEHİR').z + 800], LAKES = placeX('GELENDOST') + 900;
// South of it: the apples of Karaman, and vineyards on the hills of Bozkir
const KARAMAN = PLACES.find(p => p.name === 'KARAMAN'), BOZKIR = PLACES.find(p => p.name === 'BOZKIR'), GRAPES = placeX('GÜNEYSINIR') - 300;
// Oranges on the plain of Antalya
const ANTALYA = PLACES.find(p => p.name === 'ANTALYA'), ORANGES = ANTALYA.z - 2300;
// Pines on the mountains of Mugla and all along the coast from Antalya to Gokova, and the grapes of the plain of the Gediz
const PINES = [placeX('TAVAS') + 300, PLACES.find(p => p.name === 'YATAĞAN').z - 800], GEDIZ = [placeX('MANİSA') - 300, placeX('SARIGÖL') + 700, PLACES.find(p => p.name === 'SARIGÖL').z + 600];
// The north: olives from Akhisar to Balikesir, the forests of Dursunbey, poppies from Kula to Kutahya, then the wheat of the plateau; and the orchards of Korkuteli
const at = name => PLACES.find(p => p.name === name), NORTH = at('AKHİSAR').z + 1200, FOREST = [at('KEPSUT').x, at('TAVŞANLI').x - 600], PLATEAU = at('ESKİŞEHİR').x + 600, KULA = at('KULA'), KORKUTELI = at('KORKUTELİ');
// Marmara and the Black Sea side: olives round the gulfs, then forest as far as Kizilcahamam. lush: how green the land is there, 0 to 1
const BURSA = at('BURSA'), OLIVES = at('GEMLİK').x + 900, FIR = at('KIZILCAHAMAM').x + 400, BOZUYUK = at('BOZÜYÜK');
// Thrace, the plain in Europe: sunflowers and wheat. Its green is paler
const PLAIN = at('GELİBOLU').z - 1400, EUROPE = at('SİLİVRİ').x + 2200, thrace = (x, z) => z < PLAIN && x < EUROPE;
export const lush = (x, z) => (1 - 0.75 * ease(PLAIN + 600, PLAIN - 600, z) * ease(EUROPE + 600, EUROPE - 600, x)) * ease(BURSA.z + 3200, BURSA.z + 800, z) * (1 - ease(FIR - 1500, FIR + 500, x));
const northern = (x, z) => (thrace(x, z) ? 'sunflower' : z < BURSA.z + 1500 && x < FIR ? (x < OLIVES ? 'olive' : 'pine') : z < BOZUYUK.z + 900 && x < BOZUYUK.x + 900 && x > BURSA.x ? 'pine' : z < NORTH ? (x < FOREST[0] ? 'olive' : x < FOREST[1] ? 'pine' : x < PLATEAU ? 'poppy' : 'wheat') : z < KULA.z + 600 && x > KULA.x - 1200 && x < POPPIES[0] ? 'poppy' : Math.abs(x - KORKUTELI.x) < 2500 && Math.abs(z - KORKUTELI.z) < 1200 ? 'apple' : null);
export const regionAt = (x, z = 0) => northern(x, z) || (z > ORANGES && x < ANTALYA.x - 3500 || z > ANTALYA.z + 100 && x < ANTALYA.x ? 'lycia' : z > PINES[1] && z <= ORANGES && x < PINES[0] ? 'pine' : z < GEDIZ[2] && x > GEDIZ[0] && x < GEDIZ[1] ? 'grape' : z > ORANGES ? 'orange' : x > KARAMAN.x - 1800 && z > KARAMAN.z - 700 ? 'apple' : x > BOZKIR.x - 1500 && x < GRAPES && z > BOZKIR.z - 1100 ? 'vine' : x > WHEAT ? 'wheat' : x > AKSEHIR[0] && z < AKSEHIR[1] ? 'cherry' : x > LAKES && z > POPPIES[1] ? 'steppe' : x > POPPIES[0] && z < POPPIES[1] ? 'poppy' : x > CHERRIES[0] && z < CHERRIES[1] ? (x < CHERRIES[2] ? 'cherry' : 'apple') : x > ROSES && z > SOUTH ? 'steppe' : x > APPLES ? 'apple' : x < FIGS ? 'olive' : x < COTTON ? 'fig' : x < VINES ? 'cotton' : x < STEPPE ? 'vine' : x < ROSES ? 'steppe' : 'rose');

// Guard rails where the ground falls away: [first, last, side] in road points
export const RAILS = [];
const TURNS = [new Set(), new Set()]; // road points on this side where another road joins
for (const r of MOUTHS) for (let i = Math.floor((r.s - r.half - 15) / STEP); i <= (r.s + r.half + 15) / STEP; i++) if (Math.abs(r.s - i * STEP) < r.half + 15) TURNS[r.side > 0 ? 1 : 0].add(i);
for (const run of RUNS) for (const side of [-1, 1]) {
  let from = -1;
  for (let i = run.first; i <= run.last + 1; i++) {
    const s = i * STEP, q = i <= run.last && point(s, side * (halfWidth(s) + 30));
    const steep = q && spanAt(s) || q && !townAt(s) && (!narrow(s) || run.id) && !FORKS.some(l => Math.abs(l.end - s) < 60) && !TURNS[side > 0 ? 1 : 0].has(i) && road[i].y - terrain(q.x, q.z) > 2.2;
    if (steep && from < 0) from = i;
    if (!steep && from >= 0) { if (i - from > 8) RAILS.push([from, i - 1, side]); from = -1; }
  }
}
const FLATS = [[0.93, 0.88, 0.78], [0.86, 0.72, 0.6], [0.9, 0.9, 0.88], [0.78, 0.84, 0.86], [0.92, 0.8, 0.62], [0.8, 0.68, 0.66]];
const HOUSES = [[0.95, 0.93, 0.88], [0.9, 0.82, 0.7], [0.82, 0.86, 0.8], [0.88, 0.74, 0.62]], CUT = [[0.93, 0.88, 0.76], [0.89, 0.82, 0.68], [0.97, 0.96, 0.93]], LIME = [[0.98, 0.98, 0.96], [0.96, 0.95, 0.91]]; // CUT: the pale stone of Alacati, LIME: whitewash
const OLD = [[0.86, 0.68, 0.44], [0.93, 0.9, 0.82], [0.62, 0.7, 0.78], [0.8, 0.5, 0.4]]; // the painted old houses of Kula
const LOOKS = { ALAÇATI: CUT, MUĞLA: LIME, AKYAKA: LIME, KALKAN: LIME, KAŞ: LIME, KULA: OLD }; // towns with houses of their own kind
export const RAIL = 0.35;  // how far outside the shoulder the rail stands
const railAt = (i, side) => RAILS.some(([a, b, k]) => k === side && i >= a && i <= b);

// Whether a telephone pole stands at s; the wires skip the gaps
export const poleAt = s => { const p = point(s, halfWidth(s) + 9), q = sideAt(p.x, p.z); return !spanAt(s) && !spanAt(s + 34) && !water(p.x, p.z) && !townAt(s)?.city && !bayAt(s, 1) && !(q && q.d < q.half + 1) && !crossed(p.x, p.z, s, 3) && !flareWithin(p.x, p.z, 3); };

// Things standing on the land, by chunk: { kind, x, z, y, h, r, ... }; r is what a car runs into
export const chunkKey = (x, z) => key(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
const standing = new Map();
const spot = k => { if (!standing.has(k)) standing.set(k, []); return standing.get(k); };
export const SPRINGS = []; // where steam rises
export const PARKS = [];   // green squares in the towns: { x, z, r }
const stand = o => spot(chunkKey(o.x, o.z)).push(o);
// The height of the ground under them is only looked up for those that are asked for, as that takes longer than all the rest
const level = list => { for (const o of list) o.y ??= base(o.x, o.z) + (o.lift || 0); return list; };
const nearby = (x, z, test) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (standing.get(chunkKey(x + i * CHUNK, z + j * CHUNK))?.some(test)) return true; return false; };
const around = (x, z) => { const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...standing.get(chunkKey(x + i * CHUNK, z + j * CHUNK)) || []); return out; };
{
  const rng = makeRng(20), pick = a => a[Math.floor(rng() * a.length)];
  const build = (o, s) => {
    const p = project(o.x, o.z), r = hypot(o.w, o.d) / 2;
    const v = sideAt(o.x, o.z);
    if (p && Math.abs(p.lat) < halfWidth(p.s) + r + 3 || v && v.d < v.half + r + 1 || water(o.x, o.z) || PARKS.some(q => hypot(q.x - o.x, q.z - o.z) < q.r + r) || nearby(o.x, o.z, q => q.w && (q.x - o.x) ** 2 + (q.z - o.z) ** 2 < ((q.lift || q.kind === 'karahisar') ? 105 : r + hypot(q.w, q.d) / 2 + 1) ** 2)) return false;
    stand({ ...o, s, r: 0 });
    return true;
  };
  // The castle stands above Selcuk. Ephesus really lies 2 km off the road, behind a hill; here it is moved to where a driver can see it
  {
    const c = closest(...SIGHTS.castle).s, t = townAt(c).to + 45;
    for (const [kind, s, lat, w, d, lift] of [['castle', c, 74, 44, 44, 12], ['ruins', t, 46, 34, 16, 0]]) { const p = point(s, lat); stand({ kind, x: p.x, z: p.z, h: heading(s) + (lift ? 0 : Math.PI / 2), w, d, r: 0, lift }); }
  }
  // The black rock of Afyonkarahisar with its fort, over the town. Only low houses stand on its side of the road, so that it shows
  const squares = [], bends = s => { const i = Math.round(s / STEP), a = road[i - 5], b = road[i + 5]; return Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.06; };
  let fort;
  {
    const e = project(...SIGHTS.karahisar) || closest(...SIGHTS.karahisar), p = point(e.s, Math.sign(e.lat || 1) * 58);
    stand({ kind: 'karahisar', x: p.x, z: p.z, h: heading(e.s), w: 60, d: 60, r: 0 });
    fort = { s: e.s, side: Math.sign(e.lat || 1) };
  }
  // Istanbul: the Maiden's Tower on its rock off Uskudar
  stand({ kind: 'maiden', x: SIGHTS.maiden[0], z: SIGHTS.maiden[1], h: 0, w: 14, d: 14, r: 0 });
  // The bridges over the Bosphorus and the Dardanelles: two towers each, and the cables in lengths of 40 m. They stand beside the deck, where no car comes
  for (const q of SPANS) {
    const mid = (q.from + q.to) / 2, half = q.kind === 'bosphorus' ? 54 : 101;
    for (const e of [-1, 1]) { const s = mid + e * half, p = point(s, halfWidth(s) + SKIRT + 2); stand({ kind: 'pylon', x: p.x, z: p.z, h: heading(s), w: 2, d: 2, r: 0, span: q, s }); }
    for (let s = q.from; s < q.to; s += 40) { const p = point(s + 20, halfWidth(s) + SKIRT + 2); stand({ kind: 'cable', x: p.x, z: p.z, h: heading(s), w: 0.4, d: 0.4, r: 0, span: q, s }); }
  }
  // Hot springs at Sandikli and a marble quarry between Afyonkarahisar and Suhut, at the first place with room
  const roomFor = (from, to, out, o) => { for (let s = from; s < to; s += 12) for (const k of [1, -1]) { const lat = k * (halfWidth(s) + out), p = point(s, lat); if (!bayAt(s, k) && !spanAt(s) && !forkNear(s, 90) && Math.abs(natural(p.x, p.z) - point(s, 0).y) < 9 && build({ ...o, x: p.x, z: p.z, h: heading(s) + k * Math.PI / 2 }, s)) { const q = standing.get(chunkKey(p.x, p.z)).at(-1); return q; } } };
  // Konya: the green dome of the Mevlana stands a little nearer to the road than in truth, with an open square before it, and a tram waits in the avenue.
  // Two roads pass it: it belongs to the one from Afyonkarahisar, and stands clear of the one to Karaman
  {
    const avenue = runOf(TOWNS.find(q => q.name === 'KONYA').s), away = i => hypot(road[i].x - SIGHTS.mevlana[0], road[i].z - SIGHTS.mevlana[1]);
    let i = avenue.first; for (let k = i; k <= avenue.last; k++) if (away(k) < away(i)) i = k;
    const e = { s: i * STEP + 36 }, o = point(e.s, 0), h = road[Math.round(e.s / STEP)], side = (SIGHTS.mevlana[0] - o.x) * -h.dz + (SIGHTS.mevlana[1] - o.z) * h.dx > 0 ? 1 : -1, p = point(e.s, side * 60);
    stand({ kind: 'mevlana', x: p.x, z: p.z, h: heading(e.s) - side * Math.PI / 2, w: 40, d: 30, r: 0 });
    squares.push({ s: e.s, side, reach: 62 });
    const t = TOWNS.find(q => q.name === 'KONYA'), k = -side;
    for (let s = t.from + 60; s < t.to - 60; s += 20) { const p = point(s, k * (halfWidth(s) + 12)); if (JUNCTIONS.some(j => Math.abs(j.s - s) < 60) || forkNear(s, 80) || bends(s) || GRIDS.some(g => g.side === k && g.cols.some(c => Math.abs(c.s - s) < 26))) continue; stand({ kind: 'tram', x: p.x, z: p.z, h: heading(s) - k * Math.PI / 2, w: 30, d: 2.6, r: 0 }); break; }
  }
  // Beysehir: the old stone bridge at the edge of the lake, and nothing built in front of it
  {
    const t = TOWNS.find(q => q.name === 'BEYŞEHİR');
    let best = null;
    for (let s = t.from; s < t.to + 300; s += 12) for (const k of [1, -1]) for (let lat = 50; lat < 320; lat += 6) {
      const p = point(s, k * lat);
      if (!water(p.x, p.z)) continue;
      const q = project(p.x, p.z);
      if (!(q && Math.abs(q.lat) < 45) && !sideAt(p.x, p.z) && (!best || lat < best.lat)) best = { s, k, lat, p };
      break;
    }
    if (best) { stand({ kind: 'bridge', x: best.p.x, z: best.p.z, h: heading(best.s) - best.k * Math.PI / 2, w: 66, d: 7, r: 0 }); squares.push({ s: best.s, side: best.k, reach: 48 }); }
  }
  const town = name => TOWNS.find(t => t.name === name && t.size > 1) || TOWNS.find(t => t.name === name), spring = roomFor(town('SANDIKLI').to + 60, town('SANDIKLI').to + 900, 24, { kind: 'thermal', w: 30, d: 16 });
  if (spring) SPRINGS.push(...level([spring]));
  roomFor(town('AFYONKARAHİSAR').to + 250, town('ŞUHUT').from, 46, { kind: 'quarry', w: 56, d: 44 });
  roomFor(town('AKŞEHİR').s - 60, town('AKŞEHİR').to + 300, 9, { kind: 'hoca', w: 5, d: 4 });
  for (const [a, b] of [['ILGIN', 'KADINHANI'], ['KADINHANI', 'ERTUĞRUL'], ['ERTUĞRUL', 'DOKUZ'], ['DOKUZ', 'KONYA']]) roomFor(town(a).to + 200, town(b).from - 100, 40, { kind: 'silo', w: 34, d: 14 });
  // The mound of Catalhoyuk under its shelter, moved from 10 km north of Cumra to the road; a church of Binbirkilise under the Karadag; the castle of Karaman; the smelter of Seydisehir
  roomFor(town('ÇUMRA').to + 120, town('ARIKÖREN').from, 48, { kind: 'mound', w: 60, d: 44 });
  roomFor(town('KİSECİK').to + 100, town('KILBASAN').from - 100, 30, { kind: 'church', w: 26, d: 16 });
  const keep = roomFor(town('KARAMAN').from + 50, town('KARAMAN').to, 42, { kind: 'keep', w: 44, d: 44 });
  if (keep) squares.push({ s: keep.s, side: Math.sign(project(keep.x, keep.z).lat), reach: 44 });
  roomFor(town('GÖKHÜYÜK').to + 60, town('SEYDİŞEHİR').from + 100, 62, { kind: 'smelter', w: 84, d: 40 });
  // The coast: wind turbines on the way to Alacati, its old windmills, and the castle of Cesme by the harbour
  for (let k = 0, s = town('UZUNKUYU').to + 80; k < 5; k++) s = (roomFor(s, town('ALAÇATI').from - 60, 58, { kind: 'turbine', w: 5, d: 5 })?.s ?? s) + 130;
  for (let k = 0, s = town('ALAÇATI').s - 40; k < 3; k++) { const mill = roomFor(s, town('ALAÇATI').to + 200, 20, { kind: 'windmill', w: 9, d: 9 }); if (mill) { squares.push({ s: mill.s, side: Math.sign(project(mill.x, mill.z).lat), reach: 34 }); s = mill.s + 26; } }
  const fortress = roomFor(town('ÇEŞME').from + 40, town('ÇEŞME').to, 42, { kind: 'keep', w: 44, d: 44 });
  if (fortress) squares.push({ s: fortress.s, side: Math.sign(project(fortress.x, fortress.z).lat), reach: 44 });
  // The south: the temple at Side, the aqueduct of Aspendos before Serik, the gate of Hadrian in Antalya, and greenhouses on the plain
  for (const [from, to, room, o] of [[town('SİDE').from + 20, town('SİDE').to + 200, 34, { kind: 'temple', w: 22, d: 14 }], [town('SERİK').from - 900, town('SERİK').from, 46, { kind: 'aqueduct', w: 72, d: 6 }], [town('ANTALYA').s - 60, town('ANTALYA').to, 22, { kind: 'gate', w: 26, d: 6 }]]) {
    const q = roomFor(from, to, room, o);
    if (q) squares.push({ s: q.s, side: Math.sign(project(q.x, q.z)?.lat ?? 1), reach: o.w / 2 + 22 });
  }
  for (const [a, b] of [['MANAVGAT', 'SERİK'], ['SERİK', 'AKSU'], ['AKSU', 'ANTALYA']]) for (let k = 0, s = town(a).to + 60; k < 5; k++) s = (roomFor(s, town(b).from - 40, 27, { kind: 'greenhouse', w: 38, d: 20 })?.s ?? s) + 60;
  // Manisa: the mosque of Murat, and the marble court of Sardes before Salihli. Mugla: the chimneys of Yatagan. Lycia: tombs cut into the rock at Demre and Fethiye, stone coffins at Kas and Kalkan, greenhouses on the plains
  for (const [from, to, room, o] of [[town('MANİSA').from + 60, town('MANİSA').to, 26, { kind: 'muradiye', w: 30, d: 24 }], [town('AHMETLİ').to + 200, town('SALİHLİ').from, 26, { kind: 'sardes', w: 38, d: 12 }], [town('YATAĞAN').to + 60, town('PAŞAPINARI').from, 58, { kind: 'plant', w: 84, d: 40 }],
    [town('DEMRE').from - 300, town('DEMRE').to + 400, 34, { kind: 'tombs', w: 42, d: 12 }], [town('FETHİYE').from, town('FETHİYE').to + 400, 34, { kind: 'tombs', w: 42, d: 12 }], [town('KAŞ').from, town('KAŞ').to, 10, { kind: 'lahit', w: 4, d: 3 }], [town('KALKAN').from, town('KALKAN').to, 10, { kind: 'lahit', w: 4, d: 3 }],
    // The north: Anitkabir in Ankara, the great tile vase of Kutahya, the clock tower of Balikesir
    [town('ANKARA').from + 60, town('ANKARA').to, 44, { kind: 'anitkabir', w: 48, d: 40 }], [town('KÜTAHYA').from + 200, town('KÜTAHYA').to, 11, { kind: 'vase', w: 6, d: 6 }], [town('BALIKESİR').from + 200, town('BALIKESİR').to, 11, { kind: 'clock', w: 6, d: 6 }],
    [town('BURSA').from + 150, town('BURSA').to, 32, { kind: 'ulucami', w: 40, d: 30 }],
    // Thrace and the Dardanelles: the Selimiye, the long bridge of Uzunkopru, the wooden horse and the clock tower of Canakkale, the castle of Kilitbahir, the Martyrs' Memorial
    ...THRACE.map(([name, a, b, out, o]) => [town(name).from + a, town(name).to + b, out, o])]) {
    const q = roomFor(from, to, room, o);
    if (q) squares.push({ s: q.s, side: Math.sign(project(q.x, q.z)?.lat ?? 1), reach: o.w / 2 + 20 });
  }
  for (const [a, b] of [['KUMLUCA', 'FİNİKE'], ['FİNİKE', 'DEMRE']]) for (let k = 0, s = town(a).to + 40; k < 5; k++) s = (roomFor(s, town(b).from - 40, 27, { kind: 'greenhouse', w: 38, d: 20 })?.s ?? s) + 60;
  // The Memorial stands where the road ends, and turbines turn on the windy hills of Thrace
  { const tip = TIPS.find(t => runOf(t.s) === runOf(town('ECEABAT').s)), o = roomFor(tip.s - 150, tip.s, 42, { kind: 'abide', w: 30, d: 30 }); if (o) squares.push({ s: o.s, side: Math.sign(project(o.x, o.z)?.lat ?? 1), reach: 60 }); }
  for (const [a, b] of [['MALKARA', 'KEŞAN'], ['KEŞAN', 'GELİBOLU'], ['EZİNE', 'AYVACIK']]) for (let k = 0, s = town(a).to + 300; k < 6; k++) s = (roomFor(s, town(b).from - 60, 58, { kind: 'turbine', w: 5, d: 5 })?.s ?? s) + 130;
  // Stalls by the road out in the country, with whatever grows there
  const SOLD = { orange: 'PORTAKAL', lycia: 'PORTAKAL', olive: 'KARPUZ', fig: 'KARPUZ', cotton: 'KARPUZ', pine: 'KARPUZ', grape: 'KARPUZ', apple: 'ELMA', sunflower: 'KARPUZ' };
  for (const run of RUNS) for (let s = run.from + 600, last = -1e9; s < run.to - 300; s += 40) {
    const p = road[Math.round(s / STEP)], name = SOLD[regionAt(p.x, p.z)];
    if (s - last < 2600 || !name || Math.abs(p.grade) > 0.04 || bends(s) || [-90, 0, 90].some(d => townAt(s + d))) continue;
    if (roomFor(s, s + 1, 7, { kind: 'stall', w: 6, d: 3, name })) last = s;
  }
  // Nor may the houses of another road fill the open ground in front of a landmark
  const open = squares.map(q => ({ ...point(q.s, q.side * (halfWidth(q.s) + 26)), reach: q.reach }));
  // ---------- Blocks between the streets ----------
  const sat = (a, b) => { // whether two footprints overlap
    const box = o => { const c = Math.cos(o.h), s = Math.sin(o.h), W = o.w / 2 - 0.2, D = o.d / 2 - 0.2; return [[-W, -D], [W, -D], [W, D], [-W, D]].map(([u, v]) => [o.x + c * u - s * v, o.z + s * u + c * v]); }, p = box(a), q = box(b);
    return [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2].every(h => { const c = Math.cos(h), s = Math.sin(h), on = k => k.map(([x, z]) => x * c + z * s), u = on(p), v = on(q); return Math.max(...u) > Math.min(...v) && Math.max(...v) > Math.min(...u); });
  };
  const erect = (o, s) => {
    const c = Math.cos(o.h), n = Math.sin(o.h);
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) {
      const x = o.x + c * u * o.w / 2 - n * v * o.d / 2, z = o.z + n * u * o.w / 2 + c * v * o.d / 2, q = sideAt(x, z);
      if (water(x, z) || q && q.d < q.half + (q.of.grid ? WALK : 2) || projects(x, z).some(p => Math.abs(p.lat) < halfWidth(p.s) + 3.4) || open.some(p => hypot(p.x - x, p.z - z) < p.reach * 0.8)) return false;
    }
    if (RESERVED.some(q => hypot(q.x - o.x, q.z - o.z) < q.r + Math.min(o.w, o.d) / 2) || nearby(o.x, o.z, q => q.w && hypot(q.x - o.x, q.z - o.z) < (q.w + q.d + o.w + o.d) / 2 && sat(o, { ...q, h: q.h || 0 }))) return false;
    stand({ ...o, s, r: 0 });
    return true;
  };
  const TRADES = ['ECZANE', 'BERBER', 'FIRIN', 'MARKET', 'LOKANTA', 'KAFE', 'KUYUMCU', 'ÇAY EVİ', 'MOBİLYA', 'KIRTASİYE', 'PASTANE', 'MANAV', 'KASAP', 'TERZİ', 'OPTİK', 'EMLAK', 'KEBAP', 'ÇİÇEKÇİ', 'NALBUR', 'GÖZLEME', 'TUHAFİYE', 'KİTABEVİ', 'BAKLAVA', 'HALI'];
  const AVENUES = ['CUMHURİYET', 'İSTASYON', 'GAZİ', 'HÜRRİYET', 'İNÖNÜ', 'ZAFER', 'MİMAR SİNAN', 'YUNUS EMRE', 'KURTULUŞ', 'BARIŞ'], LANES = ['LALE', 'ÇINAR', 'GÜL', 'PINAR', 'KARANFİL', 'ZEYTİN', 'BAHAR', 'NERGİS', 'ÇAMLIK', 'YILDIZ', 'OKUL', 'DERE', 'FIRIN', 'SÜMBÜL', 'AKASYA', 'ÇEŞME', 'KONAK', 'PAPATYA'];
  const QUARTERS = ['BAHÇELİEVLER', 'CUMHURİYET', 'YENİ', 'FATİH', 'HÜRRİYET', 'İSTİKLAL', 'ZAFER', 'KURTULUŞ', 'GÜLTEPE', 'YEŞİLYURT', 'ÇAMLIK', 'KARŞIYAKA', 'MERKEZ', 'YILDIZTEPE', 'GAZİ', 'BARBAROS', 'MİMAR SİNAN', 'YUNUS EMRE', 'ESENTEPE', 'AYDINLIKEVLER', 'ÇİÇEK', 'KONAK', 'PINARBAŞI', 'ULUS', 'SELÇUKLU', 'ZEYTİNLİK', 'BAĞLAR', 'KALE', 'DOĞANCI', 'SANAYİ'];
  const praying = new Set();
  for (const g of GRIDS) {
    const { town: t, side, cols, rows } = g, away = s => Math.abs(s - (t.from + t.to) / 2) / (t.to - t.from) * 2, plain = LOOKS[t.name] && !t.city;
    // A row of houses wall to wall from s0 to s1, their fronts at off, their backs d further out (or in)
    const front = (s0, s1, off, d, busy) => {
      const a = g.place(s0, off), c = g.place((s0 + s1) / 2, off), e = g.place(s1, off), long = hypot(a.x - c.x, a.z - c.z) + hypot(e.x - c.x, e.z - c.z);
      for (let m = 0; long - m > 8;) {
        let w = plain ? 8 + rng() * 3 : 11 + rng() * 6;
        if (long - m - w < 8) w = Math.min(long - m, 19);
        const s = s0 + (s1 - s0) * (m + w / 2) / long, D = plain ? 8.5 : 10.5 + rng() * 1.5, p = g.place(s, off + d * D / 2), h = heading(s) + (side * d > 0 ? 1 : -1) * Math.PI / 2;
        m += w + (rng() < (t.city ? 0.18 : 0.4) ? 2.5 + rng() * 2 : 0);
        if (squares.some(q => q.side === side && Math.abs(q.s - s) < q.reach)) continue;
        const low = side === fort.side && Math.abs(s - fort.s) < 420, high = low ? 2 : t.city ? 4 + Math.round((1 - away(s)) * 3 + rng() * 2) : 2 + Math.round((1 - away(s)) * 1.5 + rng() * 1.4);
        if (plain || !t.city && rng() < 0.22) { erect({ kind: 'house', x: p.x, z: p.z, h, w: w - 0.3, d: Math.min(D, 9), floors: rng() < 0.6 ? 2 : 1, paint: pick(LOOKS[t.name] || HOUSES) }, s); continue; }
        const office = busy && t.city && !low && rng() < 0.14;
        erect({ kind: 'flats', x: p.x, z: p.z, h, w, d: D, floors: high + (office ? 2 : 0), paint: office ? [0.86, 0.88, 0.9] : pick(FLATS), town: true, office, shop: busy && rng() < 0.92 ? [pick(TRADES), pick(TRADES)] : null, roof: rng() < 0.45, seed: Math.floor(rng() * 1000) }, s);
      }
    };
    const wide = cols.map((c, i) => cols[i + 1] && Math.abs(cols[i + 1].s - c.s));
    // One block for the mosque and one for a park, near the middle of the town
    const choice = cols.map((c, i) => i).filter(i => g.linked(i, 0) && wide[i] > 40 && !squares.some(q => q.side === side && q.s > cols[i].s - 20 && q.s < cols[i + 1].s + 20)).sort((a, b) => away(cols[a].s) - away(cols[b].s)), used = new Map();
    if (!praying.has(t) && choice.length) { used.set(choice[0], 'mosque'); praying.add(t); }
    if (choice.length > 2) used.set(choice[choice.length > 3 ? 2 : 1], 'park');
    cols.forEach((c, i) => {
      const d = cols[i + 1];
      if (!d) return;
      const s0 = c.s + c.half + WALK + 0.6, s1 = d.s - d.half - WALK - 0.6, mid = (s0 + s1) / 2, what = used.get(i);
      if (what) {
        const p = g.place(mid, 23), h = heading(mid) + side * Math.PI / 2;
        if (what === 'mosque') { if (!erect({ kind: 'mosque', x: p.x, z: p.z, h, w: 15, d: 15 }, mid)) praying.delete(t); }
        else { PARKS.push({ x: p.x, z: p.z, r: 26 }); stand({ kind: 'fountain', x: p.x, z: p.z, h, r: 3.2 }); }
        for (let k = 0; k < 14; k++) { const s = s0 + (s1 - s0) * (k % 7 + 0.5) / 7, q = g.place(s, k < 7 ? 12.5 : rows[0].off - 9); if (hypot(q.x - p.x, q.z - p.z) > 12) stand({ kind: 'plane', x: q.x, z: q.z, h: rng() * 6, size: 1 + rng() * 0.4, r: 0.3 }); }
        if (what === 'park') for (let k = 0; k < 6; k++) { const a = k / 6 * 6.2832, x = p.x + Math.cos(a) * 6.5, z = p.z + Math.sin(a) * 6.5; stand({ kind: 'bench', x, z, h: Math.atan2(Math.cos(a), -Math.sin(a)), r: 0.6 }); }
      } else {
        front(s0, s1, SKIRT + 1, 1, true);
        if (g.linked(i, 0)) front(s0, s1, rows[0].off - rows[0].half - WALK - 0.8, -1, t.city && rng() < 0.6);
      }
      rows.forEach((r, k) => {
        if (!g.linked(i, k)) return;
        front(s0, s1, r.off + r.half + WALK + 0.8, 1, k === 0 && rng() < (t.city ? 0.7 : 0.3));
        if (rows[k + 1] && g.linked(i, k + 1)) front(s0, s1, rows[k + 1].off - rows[k + 1].half - WALK - 0.8, -1, false);
      });
    });
    // Neighbourhoods of some 250 m, no name twice in a town
    {
      const taken = new Set(GRIDS.filter(q => q.town.name === t.name && q.quarters).flatMap(q => q.quarters.map(n => n.name))), a = Math.max(t.from + 6, cols[0].s - 30), e = Math.min(t.to - 6, cols.at(-1).s + 30), n = Math.max(1, Math.round((e - a) / 250));
      g.quarters = Array.from({ length: n }, (_, k) => { let i = Math.floor(rng() * QUARTERS.length); while (taken.has(QUARTERS[i]) && taken.size < QUARTERS.length) i = (i + 1) % QUARTERS.length; taken.add(QUARTERS[i]); return { name: QUARTERS[i], from: a + (e - a) * k / n, to: a + (e - a) * (k + 1) / n }; });
    }
    // Names and one-way streets; what stands on the pavements
    const label = (o, names, end) => { o.name = names[Math.floor(hash(Math.round(o.s), side * 7 + (o.row ?? 5)) * names.length)] + end; };
    const ours = [...cols.map(c => c.street), ...STREETS.filter(q => q.grid === g)], ends = ours.flatMap(q => [q.pts[0], q.pts.at(-1)]);
    for (const o of ours) {
      const column = !!o.corners, avenue = o.half > LANE_HALF, long = o.pts.at(-1).m;
      label(o, avenue ? AVENUES : LANES, avenue ? ' CAD.' : ' SOK.');
      if (!avenue) o.way = (column ? o.col : o.row) % 2 ? 1 : -1;
      const clearOf = (m, r) => m > (column ? 14 : 0) + r - 4 && m < long - r && !o.knots.some(k => Math.abs(k.m - m) < k.half + 4 + r);
      const at = (m, lat) => { let i = 1; while (i < o.pts.length - 1 && o.pts[i].m < m) i++; const p = o.pts[i - 1], q = o.pts[i], u = (m - p.m) / (q.m - p.m), dx = mix(p.dx, q.dx, u), dz = mix(p.dz, q.dz, u); return { x: mix(p.x, q.x, u) - dz * lat, z: mix(p.z, q.z, u) + dx * lat, h: Math.atan2(dx, -dz) }; };
      const taken = (p, r) => { const other = sideAt(p.x, p.z); return other && other.of !== o && other.d < other.half + r; }; // two streets that run into each other at their ends
      const reaches = p => (sideNear.get(key(Math.floor(p.x / 32), Math.floor(p.z / 32))) || NOBODY).some(q => q.of !== o && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (q.half + 2.8) ** 2); // the same, where this one is still the nearer
      for (let m = 4; m < long; m += 6.2) if (clearOf(m, 3) && rng() < (t.city ? 0.6 : 0.35)) { const p = at(m, o.half - 1); if (!taken(p, 3.5) && !reaches(p) && !ends.some(e => e.of !== o && hypot(e.x - p.x, e.z - p.z) < 6)) stand({ kind: 'car', ...p, h: p.h + (avenue || o.way > 0 ? 0 : Math.PI), w: 1.75, d: 4.3, r: 0, model: pick(['serce', 'avrupa', 'imbat', 'imbat', 'lodos', 'lodos', 'talya', 'elize', 'lorient', 'hatch', 'boram', 'hikawa', 'prisma', 'korsar', 'mistral', 'yara', 'site', 'sahra', 'birke', 'forum', 'aster', 'poyraz', 'kaptan', 'duman', 'kasgar', 'massif', 'spora', 'turan', 'bozkir', 'pazar', 'altay', 'meridyen', 'dalga', 'kumsal', 'cadde', 'safir', 'city', 'van']), paint: Math.floor(rng() * 7) }); }
      for (let m = 9, n = 0; m < long; m += 13, n++) for (const e of [-1, 1]) if (clearOf(m, 1) && clearOf(m + (e > 0 ? 3 : 0), 1)) {
        const p = at(m + (e > 0 ? 3 : 0), e * (o.half + 0.6));
        if (taken(p, 0.5)) continue;
        if (n % 3 === 1 && e < 0) stand({ kind: 'lamp', ...p, h: p.h + Math.PI / 2, r: 0.15, small: !avenue });
        else if (avenue && rng() < 0.75) stand({ kind: 'plane', ...p, h: rng() * 6, size: 0.7 + rng() * 0.2, r: 0.18 });
      }
    }
  }
  for (const t of TOWNS) {
    const mid = (t.from + t.to) / 2, side = rng() < 0.5 ? -1 : 1, m = point(mid, side * (halfWidth(mid) + 30));
    if (!praying.has(t)) build({ kind: 'mosque', x: m.x, z: m.z, h: heading(mid), w: 15, d: 15 }, mid);
    const grids = GRIDS.filter(g => g.town === t);
    for (const k of [-1, 1]) for (let row = 0; row < (t.city ? 4 : 3); row++) {
      for (let s = t.from + 10; s < t.to - 10; s += (t.city ? 22 : 19) + rng() * 9) {
        const lat = k * (halfWidth(s) + (t.city ? 17 : 14) + row * (t.city ? 27 : 23) + rng() * 5), p = point(s, lat), h = heading(s) + (k > 0 ? 1 : -1) * Math.PI / 2;
        if (rng() < 0.12 || grids.some(g => g.side === k && (!row && s > g.cols[0].s && s < g.cols.at(-1).s || g.cols.some((c, i) => g.linked(i, 0) && s > c.s - 9 && s < g.cols[i + 1].s + 9))) || RESERVED.some(q => hypot(q.x - p.x, q.z - p.z) < q.r + 8) || squares.some(q => q.side === k && Math.abs(q.s - s) < q.reach) || open.some(q => hypot(q.x - p.x, q.z - p.z) < q.reach)) continue;
        const flat = (t.city ? rng() < 0.92 : rng() < 0.22) && (!LOOKS[t.name] || t.city) && !(k === fort.side && Math.abs(s - fort.s) < 420);
        build(flat ? { kind: 'flats', x: p.x, z: p.z, h, w: 13 + rng() * 5, d: 11 + rng() * 3, floors: t.city ? 4 + Math.floor(rng() * 5) : 3, paint: pick(FLATS) }
          : { kind: 'house', x: p.x, z: p.z, h: h + (rng() - 0.5) * 0.3, w: 8 + rng() * 4, d: 7 + rng() * 2, floors: rng() < 0.45 ? 2 : 1, paint: pick(LOOKS[t.name] || HOUSES) }, s);
      }
    }
  }
  // Villages at the end of the side roads
  for (const { pts, street } of SIDES) {
    if (street) continue;
    const end = pts.at(-1), h = Math.atan2(end.dx, -end.dz);
    build({ kind: 'mosque', x: end.x + end.dx * 20, z: end.z + end.dz * 20, h, w: 15, d: 15 }, 0);
    for (let i = Math.max(12, pts.length - 28); i < pts.length; i += 4) for (const k of [-1, 1]) for (const row of [0, 1]) {
      if (rng() < 0.2) continue;
      const q = pts[i], lat = k * (SIDE_HALF + 10 + row * 17 + rng() * 5);
      build({ kind: 'house', x: q.x - q.dz * lat, z: q.z + q.dx * lat, h: Math.atan2(q.dx, -q.dz) - k * Math.PI / 2 + (rng() - 0.5) * 0.4, w: 8 + rng() * 3, d: 7 + rng() * 2, floors: rng() < 0.3 ? 2 : 1, paint: pick(HOUSES) }, 0);
    }
  }
  const onSide = (x, z, r) => { const q = sideAt(x, z); return q && q.d < q.half + r || flareWithin(x, z, r); };
  // Filling stations and rest areas
  for (const b of BAYS) {
    const at = (kind, along, out, w, d, turn = 0, more = {}) => { const s = b.s + along * b.side, p = point(s, b.side * (halfWidth(s) + out)); stand({ kind, x: p.x, z: p.z, h: heading(b.s, b.side) - Math.PI / 2 + turn, w, d, r: 0, name: b.name, ...more }); };
    if (b.kind === 'fuel') {
      at('canopy', 0, 14, 0, 0); at('shop', 0, 28, 16, 7, Math.PI);
      for (const u of [-5, 5]) at('pump', u, 14, 0, 0, 0, { r: 0.9 });
      at('totem', 31, 3.5, 0, 0, 0, { r: 0.4 });
      if (rng() < 0.7) at('parked', -24, 25, 2, 4.6, 0, { model: 'hatch', paint: 3 });
    } else {
      at('inn', 0, 27, 26, 9, Math.PI); at('totem', 31, 3.5, 0, 0, 0, { r: 0.4 });
      for (const u of [-9, -3, 3, 9]) at('table', u, 18, 0, 0, 0, { r: 0.6 });
      at('parked', -25, 16, 2.6, 12.2, 0, { model: 'coach', paint: 1 }); at('parked', 24, 17, 2.6, 9, 0, { model: 'truck', paint: 2 });
      at('parked', 19, 16, 2, 4.6, 0, { model: 'serce', paint: 4 });
    }
  }
  // ---------- Signs, sized and placed by the KGM standard ----------
  // Discs are 90 cm on open divided roads and 60 cm in town; the lower edge hangs 1.5 m up, 2.2 m in town
  const sign = (s, dir, o) => {
    const run = runOf(s);
    if (s < run.from + 6 || s > run.to - 6) return false;
    for (const nudge of [0, -14, 14, -28, 28, ...(o.type === 'town' ? [-42, 42, -56, 56] : [])]) {
      const u = s + nudge, wide = o.wide || 1, lat = dir * (halfWidth(u) + 1.5 + wide / 2), p = point(u, lat);
      if (o.fits && !o.fits(u) || bayAt(u, dir) || onSide(p.x, p.z, wide / 2 + 1.5) || crossed(p.x, p.z, u, wide / 2 + 2) || nearby(p.x, p.z, q => hypot(q.x - p.x, q.z - p.z) < (q.kind === 'sign' ? 9 : q.r ? 2.5 + wide / 2 : 0))) continue;
      stand({ kind: 'sign', x: p.x, z: p.z, h: heading(u, dir), r: 0.15, s: u, dir, town: !!townAt(u), ...(spanAt(u) && { y: point(u, 0).y }), ...o }); // on a bridge it hangs beside the deck
      return true;
    }
    return false;
  };
  const LETTER = 0.3, wideOf = (text, h = LETTER) => (text.length * 6 - 1) * h / 7 + 0.55;
  // Direction signs at the forks come first, so that nothing takes their place: a board on the way there and an arrow at the turn
  for (const l of FORKS) {
    const km = d => Math.max(1, Math.round(d * SCALE / 1000)), main = d => goals(l.s, d, 0), off = goals(l.end, l.out, 0);
    const rows = (list, turn) => list.map(q => [q.name, km(q.d), turn]), board = (s, dir, all) => sign(s, dir, { type: 'fork', rows: all, wide: Math.max(...all.map(q => wideOf(q[0] + '      '))) + 0.45 });
    // Where two roads leave at the same place, one board names both
    const twin = FORKS.find(q => q !== l && runOf(q.s) === runOf(l.s) && Math.abs(q.s - l.s) < 40);
    for (const dir of [1, -1]) {
      const turn = l.side === dir ? 1 : -1, name = off[0].name;
      if (!twin || l.end < twin.end) board(l.s - dir * 130, dir, [...rows(main(dir), 0), ...rows(off, turn), ...(twin ? rows(goals(twin.end, twin.out), -turn) : [])]);
      sign(l.s - dir * 22, dir, { type: 'point', text: name, km: String(km(off[0].d)), right: turn > 0, wide: wideOf(name + '     ', 0.26) + 0.4 });
    }
    board(l.end + l.out * 75, -l.out, [...rows(main(-l.side), -1), ...rows(main(l.side), 1)]);
    sign(l.end + l.out * 9, -l.out, { type: 'stop', size: 0.9, text: 'DUR' });
  }
  // Boards over the road: straight on in the middle, with an arrow for each lane, and the turns beside it
  const size = lines => Math.max(...lines.map(t => (t.length * 6 - 1) * 0.33 / 7)), numOf = s => numberAt(fix(s));
  const over = (s, dir, turns, straight = null) => {
    const u = s, w = halfWidth(u), wide = !narrow(u), lat = dir * (w + 1.1), p = point(u, lat);
    if (u < runOf(u).from + 20 || u > runOf(u).to - 20 || narrow(u) > 0 && narrow(u) < 1 || crossed(p.x, p.z, u, 3) || onSide(p.x, p.z, 1.5) || nearby(p.x, p.z, q => hypot(q.x - p.x, q.z - p.z) < (q.kind === 'sign' ? 7 : q.r ? 1.5 : 0))) return false;
    const lines = straight || goals(u, dir).map(q => q.name).slice(0, 2), panels = [{ lines, num: numOf(u), way: 'down', wide: Math.max(wide ? 4.6 : 3.4, size(lines) + 0.8) }];
    for (const q of turns) { const panel = { ...q, wide: size(q.lines) + (q.local ? 1.9 : 1.6) }; if (q.way === 'left') panels.unshift(panel); else panels.push(panel); }
    stand({ kind: 'sign', type: 'over', x: p.x, z: p.z, h: heading(u, dir), r: 0.2, s: u, dir, wide: 0.4, panels, span: wide ? w + 0.1 : 0, lanes: wide ? [OVERTAKE, 7.9].map(q => q - w - 1.1) : [1.78 - w - 1.1], paint: turns.map(q => q.way) });
    return true;
  };
  const someWhere = (list, dir, turns, straight) => list.some(s => over(s, dir, turns, straight));
  for (const l of FORKS) {
    const twin = FORKS.find(q => q !== l && runOf(q.s) === runOf(l.s) && Math.abs(q.s - l.s) < 40), names = f => goals(f.end, f.out).map(q => q.name).slice(0, 2);
    for (const dir of [1, -1]) if (!twin || l.end < twin.end) someWhere([62, 56, 70, 78, 48, 86, 94].map(d => l.s - dir * d), dir, [l, twin].filter(Boolean).map(f => ({ lines: names(f), num: numOf(f.end + f.out * 60), way: f.side === dir ? 'right' : 'left' })));
    // and which way it goes on, once past the fork
    const after = (s, dir) => { const rows = goals(s, dir); if (rows.length) sign(s, dir, { type: 'far', rows: rows.map(q => [q.name, Math.max(1, Math.round(q.d * SCALE / 1000))]), text: numOf(s), wide: Math.max(...rows.map(q => wideOf(q.name + '     '))) }); };
    for (const dir of [1, -1]) after(l.s + dir * 95, dir);
    after(l.end + l.out * 120, l.out);
  }
  // In the cities: where the streets at the lights lead to
  const LOCAL = ['ŞEHİR MERKEZİ', 'HASTANE', 'OTOGAR', 'ÜNİVERSİTE', 'STADYUM', 'SANAYİ SİTESİ', 'VALİLİK', 'BELEDİYE', 'ÇARŞI', 'İSTASYON'], SMALL = ['ÇARŞI', 'HASTANE', 'BELEDİYE', 'OTOGAR', 'SANAYİ SİTESİ', 'KAYMAKAMLIK'];
  for (const j of JUNCTIONS) {
    const list = townAt(j.s).city ? LOCAL : SMALL, n = Math.floor(hash(j.s, 11) * list.length), to = side => list[(n + (side > 0 ? 0 : 3)) % list.length];
    for (const dir of [1, -1]) someWhere([52, 46, 60, 40, 68].map(d => j.s - dir * d), dir, [{ lines: [to(-dir)], way: 'left', local: true }, { lines: [to(dir)], way: 'right', local: true }]);
  }
  for (const t of TOWNS) if (t.city) for (const dir of [1, -1]) { const s = dir > 0 ? t.from : t.to; if (!forkNear(s, 200)) someWhere([30, 40, 50, 62].map(d => s + dir * d), dir, [], ['ŞEHİR MERKEZİ', ...goals(s, dir).slice(0, 1).map(q => q.name).filter(q => q !== t.name)]); }
  // Bends: red arrows along the outside, seen by whoever drives towards them
  const beside = (s, side, dir, o) => { const p = point(s, side * (halfWidth(s) + 1.2 + (o.wide || 0.6) / 2)); if (townAt(s) || bayAt(s, side) || onSide(p.x, p.z, 2) || crossed(p.x, p.z, s, 3) || nearby(p.x, p.z, q => hypot(q.x - p.x, q.z - p.z) < (q.kind === 'sign' && q.dir === dir ? 5 : q.r ? 1.2 : 0))) return false; stand({ kind: 'sign', x: p.x, z: p.z, h: heading(s, dir), r: 0.1, s, dir, town: false, ...o }); return true; };
  for (const run of RUNS) for (const dir of [1, -1]) for (let i = run.first + 12, put = -99, seen = -99; i < run.last - 12; i++) {
    const k = dir > 0 ? i : run.first + run.last - i, a = P(k - 4), c = P(k + 4), turn = (a.dx * c.dz - a.dz * c.dx) * dir, s = k * STEP;
    if (Math.abs(turn) < 0.17 || i - put < 4) continue; // tighter than some 190 m
    const right = turn > 0, side = right ? -dir : dir; // the outside of the bend
    if (right && !narrow(s)) continue;                 // that is the strip between the carriageways
    if (beside(s, side, dir, { type: 'chevron', right, wide: i - seen > 14 ? 1.9 : 0.62 })) { put = i; seen = i; }
  }
  for (const run of RUNS) for (const dir of [1, -1]) {
    // Two-way traffic begins, and side roads join
    for (let i = run.first + 30; i < run.last - 30; i++) { const s = i * STEP; if (narrow(s) < 0.5 !== narrow(s + STEP) < 0.5 && narrow(s + dir * 60) > 0.5) sign(s - dir * 70, dir, { type: 'twoway', size: 1.35 }); }
    for (const q of SIDES) if (!q.street && runOf(q.s) === run) sign(q.s - dir * 72, dir, { type: 'joins', right: q.side === dir, size: 1.2 });
  }
  // Towns: names, one-way streets, stopping places
  for (const g of GRIDS) for (const c of g.cols) {
    const o = c.street, p = o.pts, dir = g.side, edge = (m, lat) => { const a = p[Math.floor(m / 4)], t = m % 4; return [a.x + a.dx * t - a.dz * lat, a.z + a.dz * t + a.dx * lat, Math.atan2(a.dx, -a.dz)]; }, put = (m, lat, turn, more) => { const [x, z, h] = edge(m, lat); if (!nearby(x, z, q => (q.kind === 'sign' || q.r) && hypot(q.x - x, q.z - z) < 1)) stand({ kind: 'sign', x, z, h: h + turn, r: 0.08, town: true, ...more }); };
    const plate = (street, quarter) => ({ type: 'street', text: street, over: quarter + ' MAH.', wide: Math.max((street.length * 6 - 1) * 0.2, (quarter.length * 6 + 29) * 0.12) / 7 + 0.3 }), home = quarterAt(g, c.s)?.name;
    if (home) put(6.5, dir * -(o.half + 1.6), dir * -Math.PI / 2, plate(o.name, home));
    // The name of each row where it leaves this street
    if (home) for (const r of STREETS) { const n = r.grid === g && r.knots.find(k => k.col === o); if (n) put(n.half ? g.rows[r.row].off - r.half - 1.2 : 0, dir * -(o.half + 1.3), 0, plate(r.name, home)); }
    if (!c.light) {
      put(9.6, -(o.half + 0.5), Math.PI, { type: 'stop', size: 0.6, text: 'DUR' });
      if (o.way < 0) put(9.6, o.half + 0.5, 0, { type: 'noentry', size: 0.6 }); else put(8.4, o.half + 0.5, 0, { type: 'oneway', right: true });
    }
  }
  // The neighbourhood on the right, wherever one begins: on the main road and on the avenue behind it
  for (const g of GRIDS) for (const q of g.quarters) {
    const wide = wideOf(q.name + ' MAH.', 0.24), start = g.side > 0 ? q.from : q.to;
    for (const d of [16, 28, 40, 52, 4]) if (sign(start + g.side * d, g.side, { type: 'quarter', text: q.name + ' MAH.', wide })) break;
    for (const r of STREETS) if (r.grid === g && r.row === 0) for (const e of [1, -1]) {
      const s = e > 0 ? q.from + 22 : q.to - 22, p = r.pts[Math.round((s - r.s) / STEP)];
      if (p) { const lat = e * (r.half + 0.6), x = p.x - p.dz * lat, z = p.z + p.dx * lat, v = sideAt(x, z); if (v.d >= v.half && flareAt(x, z) === null && !nearby(x, z, o => o.r && hypot(o.x - x, o.z - z) < 1.6)) stand({ kind: 'sign', type: 'quarter', small: true, x, z, h: Math.atan2(p.dx * e, -p.dz * e), r: 0.08, town: true, text: q.name + ' MAH.', wide: wideOf(q.name + ' MAH.', 0.15) }); }
    }
  }
  for (const j of JUNCTIONS) for (const dir of [1, -1]) {
    sign(j.s - dir * 21, dir, { type: 'cross', size: 0.76 });
    const s = j.s + dir * 34, p = point(s, dir * (halfWidth(s) + 2.1));
    if (!onSide(p.x, p.z, 2.5) && !crossed(p.x, p.z, s, 3)) { stand({ kind: 'shelter', x: p.x, z: p.z, h: heading(s, dir) + Math.PI / 2, w: 3.6, d: 1.3, r: 0 }); sign(s - dir * 5, dir, { type: 'bus', size: 0.7 }); }
  }
  for (const t of TOWNS) if (t.city) for (const dir of [1, -1]) for (let s = t.from + 90; s < t.to - 60; s += 170) sign(s, dir, { type: 'nopark', size: 0.6 });
  for (const run of RUNS) for (const dir of [1, -1]) {
    const ahead = [...STOPS[run.id]].sort((a, b) => (a.s - b.s) * dir);
    ahead.forEach((t, i) => {
      if (t.beyond) return;
      const enter = dir > 0 ? t.from : t.to, leave = dir > 0 ? t.to : t.from;
      sign(enter, dir, { type: 'town', text: t.name, wide: wideOf(t.name) });
      if (leave > run.from + 20 && leave < run.to - 20) sign(leave, dir, { type: 'end', text: t.name, wide: wideOf(t.name) });
      // Distances after every district: the next district, the next province, the end of the route
      if (t.size < 2) return;
      const rest = ahead.slice(i + 1), rows = [rest.find(q => q.size > 1), rest.find(q => q.size > 2), rest.at(-1)].filter((q, k, all) => q && all.indexOf(q) === k);
      if (rows.length) sign(leave + dir * 55, dir, { type: 'far', rows: rows.map(q => [q.name, Math.round(Math.abs(q.s - leave) * SCALE / 1000)]), text: numberAt(fix(leave + dir * 55)), wide: Math.max(...rows.map(q => wideOf(q.name + '     '))) });
    });
    // Speed limits where they change
    for (let i = dir > 0 ? run.first + 2 : run.last - 2, last = 0, put = -1e9; i > run.first && i < run.last; i += dir) {
      const v = LIMIT[i], s = i * STEP;
      if (v === last || Math.abs(s - put) < 34) continue;
      if (sign(s + dir * 8, dir, { type: 'limit', text: String(v), fits: u => limitAt(u + 12 * dir) === v, size: townAt(s) || narrow(s) > 0.5 ? 0.6 : 0.9 })) { last = v; put = s; }
    }
    // Bends and steep grades, 60 m ahead of them
    const n = run.last - run.first;
    for (let i = 20, put = -1e9; i < n - 20; i++) {
      const s = i * STEP, k = dir > 0 ? run.first + i : run.last - i, at = k * STEP;
      if (s - put < 260 || BEND[k] > 70) continue;
      const a = P(k - 5), b = P(k + 5), right = (a.dx * b.dz - a.dz * b.dx) * dir > 0;
      if (sign(at - dir * 60, dir, { type: 'bend', right, size: townAt(at) ? 0.9 : 1.35 })) put = s;
    }
    for (let i = 20, put = -1e9; i < n - 40; i++) {
      const s = i * STEP, k = dir > 0 ? run.first + i : run.last - i;
      let g = 0;
      for (let n = 0; n < 30; n++) g += P(k + n * dir).grade * dir / 30;
      if (s - put < 900 || Math.abs(g) < 0.055) continue;
      if (sign(k * STEP - dir * 40, dir, { type: 'grade', up: g > 0, text: '%' + Math.round(Math.abs(g) * 100), size: 1.35 })) put = s;
    }
    const here = q => runOf(q.s) === run;
    for (const b of BAYS) if (here(b) && b.side === dir) sign(b.s - dir * 105, dir, { type: b.kind, wide: 0.9 });
    for (const q of SIDES) if (here(q) && !q.street) sign(q.s - dir * 13, dir, { type: 'village', text: q.name, km: String(Math.max(1, Math.round(q.pts.length * STEP * SCALE / 1000))), right: q.side === dir, wide: wideOf(q.name + '     ', 0.2) + 0.3 });
    for (const j of JUNCTIONS) if (here(j)) {
      sign(j.s - dir * 75, dir, { type: 'lights', size: 0.9 });
      const s = j.s - dir * 15, p = point(s, dir * (halfWidth(s) + 0.9));
      const o = { kind: 'signal', x: p.x, z: p.z, h: heading(s, dir), r: 0.15, j, dir };
      stand(o); (j.signals ||= []).push(o);
    }
  }
  for (const q of SIDES) if (!q.street) { const p = q.pts[2]; stand({ kind: 'sign', type: 'stop', x: p.x + p.dz * 4, z: p.z - p.dx * 4, h: Math.atan2(-p.dx, p.dz), r: 0.15, size: 0.75, text: 'DUR' }); }
  for (const j of JUNCTIONS) { const p = point(j.s, 0); stand({ kind: 'zebra', x: p.x, z: p.z, h: 0, r: 0, j }); }
  for (const run of RUNS) for (let s = run.from + 14; s < run.to; s += 34) {
    const t = townAt(s), w = halfWidth(s), h = heading(s);
    if (t?.city || spanAt(s)) for (const k of [-1, 1]) { const p = point(s, k * (w + 1.2)); if (!onSide(p.x, p.z, 1) && !crossed(p.x, p.z, s, 1.5) && !nearby(p.x, p.z, q => q.r && hypot(q.x - p.x, q.z - p.z) < 3)) stand({ kind: 'lamp', x: p.x, z: p.z, h: h - k * Math.PI / 2, r: 0.18 }); }
    else { const p = point(s, w + 9); if (poleAt(s)) stand({ kind: 'pole', x: p.x, z: p.z, h, r: 0.2, s }); }
  }
  for (const run of RUNS) for (let s = run.from + 40; s < run.to; s += 7) {
    const t = townAt(s), up = road[Math.floor(s / STEP)].y * RISE;
    for (const k of [-1, 1]) {
      if (rng() > (t ? 0.16 : 0.2)) continue;
      const lat = k * (halfWidth(s) + 7 + rng() ** 1.6 * 44), p = point(s, lat), q = project(p.x, p.z);
      if (q && Math.abs(q.lat) < halfWidth(q.s) + 5 || onSide(p.x, p.z, 3) || bayAt(s, k) || water(p.x, p.z) || nearby(p.x, p.z, o => o.kind === 'sign' && hypot(o.x - p.x, o.z - p.z) < 7 || o.w && hypot(o.x - p.x, o.z - p.z) < o.w * 0.8 + 1)) continue;
      const fruit = regionAt(p.x, p.z), kind = t && run.id > 5 && run.id !== 11 && run.id < 13 && up < 150 && rng() < 0.6 ? 'palm' : fruit === 'sunflower' ? pick(['poplar', 'poplar', 'plane', 'bush']) : fruit === 'lycia' && up < 450 ? pick(['pine', 'pine', 'orange', 'olive']) : fruit === 'pine' && up < 750 ? pick(['pine', 'pine', 'olive', 'poplar']) : fruit === 'orange' && up < 450 ? pick(['orange', 'orange', 'pine', 'poplar']) : (fruit === 'apple' || fruit === 'cherry') && up < 1100 ? pick([fruit, fruit, 'poplar', 'bush']) : up < 450 ? pick(regionAt(p.x) === 'olive' ? ['olive', 'olive', 'poplar', 'pine'] : ['fig', 'fig', 'poplar', 'olive']) : up < 750 ? pick(['pine', 'pine', 'bush', 'poplar']) : pick(['bush', 'bush', 'poplar', 'pine']);
      stand({ kind, x: p.x, z: p.z, h: rng() * 6, size: 0.8 + rng() * 0.5, r: kind === 'bush' ? 0 : 0.35 });
      if (kind === 'poplar') for (let n = 1; n < 4; n++) { const e = point(s + n * 5, lat), o = project(e.x, e.z); if (!(o && Math.abs(o.lat) < halfWidth(o.s) + 3) && !onSide(e.x, e.z, 3) && !bayAt(s + n * 5, k) && !nearby(e.x, e.z, o => o.w && hypot(o.x - e.x, o.z - e.z) < o.w * 0.8 + 1)) stand({ kind, x: e.x, z: e.z, h: n, size: 0.8 + rng() * 0.5, r: 0.35 }); }
    }
  }
  // Low planting between the carriageways
  for (const run of RUNS) for (let s = run.from + 30, mouths = MOUTHS.filter(r => r.s >= run.from && r.s <= run.to); s < run.to - 20; s += 9) { if (narrow(s) || spanAt(s) || mouths.some(r => Math.abs(r.s - s) < 14)) continue; const p = point(s, (rng() - 0.5) * 1.2); stand({ kind: 'bush', x: p.x, z: p.z, h: rng() * 6, size: 0.42 + rng() * 0.2, r: 0 }); }
}

export function quarterAt(g, s) { return g.quarters.find(q => s >= q.from && s < q.to); }
// The neighbourhood here, in the towns that have streets: { name }, or undefined
export function quarterOf(at) {
  const t = at && Math.abs(at.lat) < 150 && townAt(at.s), g = t && GRIDS.find(q => q.town === t && q.side === (at.lat < 0 ? -1 : 1));
  return g && quarterAt(g, at.s);
}

// Trees and scrub away from the road, made up when a chunk is first looked at
const planted = new Set();
export function objects(ci, cj) {
  const k = key(ci, cj), list = spot(k);
  if (planted.has(k)) return list;
  planted.add(k);
  const rng = makeRng((ci + 999) * 7919 + cj + 999), x0 = ci * CHUNK, z0 = cj * CHUNK, up = natural(x0 + 80, z0 + 80) * RISE;
  const region = regionAt(x0 + 80, z0 + 80), green = region === 'lycia' || region === 'pine', wood = noise(ci * 0.37 + 5, cj * 0.37) > (green ? -0.3 : 0.05) && up > (green ? 70 : 500) && up < 1700 && (region !== 'wheat' || up > 1090), n = wood ? 26 : up < 1900 ? 9 : 2;
  // Orchards in rows on the plain
  const grove = !wood && { olive: 'olive', fig: 'fig', apple: 'apple', cherry: 'cherry', orange: 'orange', lycia: 'orange', grape: 'vine', sunflower: 'sunflower' }[region];
  if (grove && up < (region === 'apple' || region === 'cherry' ? 1080 : 400) && noise(ci * 0.61, cj * 0.61 + 9) > (grove === 'vine' ? -0.4 : grove === 'sunflower' ? 0.1 : 0)) {
    for (let u = 8; u < CHUNK; u += 13) for (let v = 8; v < CHUNK; v += 13) {
      const x = x0 + u + rng() * 1.5, z = z0 + v + rng() * 1.5;
      if (rng() < 0.08 || project(x, z) || sideAt(x, z) || water(x, z) || list.some(o => o.w && hypot(o.x - x, o.z - z) < o.w)) continue;
      stand({ kind: grove, x, z, h: grove === 'vine' || grove === 'sunflower' ? 0 : rng() * 6, size: 0.8 + rng() * 0.3, r: 0.35 });
    }
    return level(list);
  }
  for (let i = 0; i < n; i++) {
    const x = x0 + rng() * CHUNK, z = z0 + rng() * CHUNK;
    if (project(x, z) || sideAt(x, z) || water(x, z) || list.some(o => o.w && hypot(o.x - x, o.z - z) < o.w)) continue;
    const kind = wood ? 'pine' : up < 450 ? 'olive' : rng() < 0.75 ? 'bush' : 'pine';
    stand({ kind, x, z, h: rng() * 6, size: 0.8 + rng() * 0.6, r: kind === 'bush' ? 0 : 0.35 });
  }
  return level(list);
}

// Everything of one kind that was put up at the start
export const every = kind => level([...standing.values()].flatMap(q => q.filter(o => o.kind === kind)));

// Buildings that reach within r metres, and whether one of them stands at a place, with some room round it
export const wallsNear = (x, z, r) => around(x, z).filter(o => o.w && hypot(o.x - x, o.z - z) < r + (o.w + o.d) / 2);
export const blocked = (walls, x, z, r = 0.6) => walls.some(o => {
  const c = Math.cos(o.h), s = Math.sin(o.h), dx = x - o.x, dz = z - o.z;
  return Math.abs(dx * c + dz * s) < o.w / 2 + r && Math.abs(dz * c - dx * s) < o.d / 2 + r;
});

// ---------- Collisions ----------
// Pushes the car out of solid things and takes away the speed into them. Returns how hard it hit, in m/s
export function collide(c) {
  let hit = 0;
  const sin = Math.sin(c.h), cos = Math.cos(c.h);
  const push = (nx, nz, depth, arm) => {
    c.x += nx * depth; c.z += nz * depth;
    const v = c.vx * nx + c.vz * nz;
    if (v >= 0) return;
    hit = Math.max(hit, -v);
    c.vx -= nx * v * 1.08; c.vz -= nz * v * 1.08;
    // Scraping costs some speed too, and turns the car along the obstacle
    c.vx *= 0.995; c.vz *= 0.995;
    c.yaw += clamp((cos * nx + sin * nz) * arm * -v * 0.03, -0.4, 0.4);
  };
  const mid = project(c.x, c.z), edge = mid && Math.abs(mid.lat) + 5 > halfWidth(mid.s); // near enough to touch a rail
  for (const f of c.spec.circles) {
    const at = () => [c.x + sin * f, c.z - cos * f], r = c.spec.radius;
    const [x, z] = at();
    for (let i = Math.floor((x - 16) / CHUNK); i <= Math.floor((x + 16) / CHUNK); i++) for (let j = Math.floor((z - 16) / CHUNK); j <= Math.floor((z + 16) / CHUNK); j++) {
      for (const o of objects(i, j)) {
        const far = o.w ? (o.w + o.d) / 2 + 3 : o.r + 3;
        if (!o.w && !o.r || Math.abs(c.x - o.x) > far + 3 || Math.abs(c.z - o.z) > far + 3) continue;
        const [px, pz] = at(), dx = px - o.x, dz = pz - o.z;
        if (o.w) { // a building: nearest point on its footprint
          const c1 = Math.cos(o.h), s1 = Math.sin(o.h), u = dx * c1 + dz * s1, v = dz * c1 - dx * s1, W = o.w / 2, D = o.d / 2;
          let nu = u - clamp(u, -W, W), nv = v - clamp(v, -D, D), d = hypot(nu, nv);
          if (d >= r) continue;
          let deep = r - d;
          if (d < 0.001) { const a = W - Math.abs(u), b = D - Math.abs(v); [nu, nv, deep] = a < b ? [Math.sign(u) || 1, 0, a + r] : [0, Math.sign(v) || 1, b + r]; d = 1; }
          nu /= d; nv /= d;
          push(nu * c1 - nv * s1, nu * s1 + nv * c1, deep, f);
        } else if (o.r) {
          const d = hypot(dx, dz) || 0.01;
          if (d < r + o.r) push(dx / d, dz / d, r + o.r - d, f);
        }
      }
    }
    if (!edge) continue;
    const [qx, qz] = at(), p = project(qx, qz);
    if (!p) continue;
    const side = Math.sign(p.lat), over = Math.abs(p.lat) + r - (halfWidth(p.s) + RAIL);
    if (over > 0 && over < r * 2 && railAt(p.i, side)) { const t = road[p.i]; push(t.dz * side, -t.dx * side, over, f); }
  }
  return hit;
}
