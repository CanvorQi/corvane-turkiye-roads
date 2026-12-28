// The land and the road through it: heights, surfaces, what stands beside the road and what a car can hit.
// x runs east, z runs south, s is the distance along the road, lat the distance to the right of its middle.
import { KINDS, LAND, NUMBERS, PLACES, RISE, ROAD, SCALE, SIGHTS, STEP, VILLAGES } from './mapdata.js';
import { makeRng } from './rng.js';

export { PLACES, RISE, SCALE, STEP };
export const LAND_CELL = LAND.cell;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- Road ----------
export const N = ROAD.length, LENGTH = (N - 1) * STEP;
export const road = ROAD.map(([x, z, h], i) => {
  const p = ROAD[Math.max(0, i - 1)], q = ROAD[Math.min(N - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return { x, z, y: h / RISE, dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l, grade: (q[2] - p[2]) / RISE / l };
});
// 0 where the road is divided, 1 where both directions share it, and a gradual change between them
const THIN = road.map((_, i) => KINDS.reduce((v, [from, wide], k) => (k ? mix(v, 1 - wide, ease(from - 45, from + 45, i * STEP)) : 1 - wide), 0));
export const narrow = s => { const f = clamp(s / STEP, 0, N - 1.001), i = Math.floor(f); return mix(THIN[i], THIN[i + 1], f - i); };
export const numberAt = s => NUMBERS.findLast(([from]) => s >= from)[1];

// ---------- Settlements ----------
// Each keeps its distance along the road; neighbours meet halfway
const REACH = [0, 130, 230, 560];
export const TOWNS = PLACES.map((p, i) => {
  const a = PLACES[i - 1], b = PLACES[i + 1], r = REACH[p.size] * (p.s < 1 ? 1.6 : 1);
  return { name: p.name, size: p.size, city: p.size === 3, s: p.s, from: Math.max(0, p.s - r, a ? (a.s + p.s) / 2 + 20 : 0), to: Math.min(LENGTH, p.s + r, b ? (b.s + p.s) / 2 - 20 : LENGTH) };
});
export const townAt = s => TOWNS.find(t => s >= t.from && s < t.to);
// Stretches of broken tarmac, out in the country
const BAD = road.map((_, i) => !townAt(i * STEP) && (THIN[i] > 0.9 || hash(Math.floor(i / 70), 77) > 0.87));
export const worn = s => BAD[clamp(Math.floor(s / STEP), 0, N - 1)];

// Edges of one side of the road, from the middle outwards: verge, inner line, lane, dashes, lane, outer line, shoulder
export function columns(s) {
  const t = narrow(s), sizes = [mix(2, 0, t), mix(0.5, 0, t), mix(0.15, 0.08, t), 3.4, mix(0.15, 0, t), mix(3.4, 0, t), 0.15, mix(1.9, 0.9, t)];
  let at = 0;
  return sizes.map(w => (at += w));
}
export const halfWidth = s => mix(11.65, 4.53, narrow(s));
// Middle of the lane to drive in; dir 1 towards Isparta, -1 back to Izmir
export const lane = (s, dir) => dir * mix(7.9, 1.78, narrow(s));
export const OVERTAKE = 4.35;                // middle of the left-hand lane of a divided road

export const heading = (s, dir = 1) => { const p = road[clamp(Math.round(s / STEP), 0, N - 1)]; return Math.atan2(p.dx * dir, -p.dz * dir); };
export function point(s, lat) {
  const f = clamp(s / STEP, 0, N - 1.001), i = Math.floor(f), t = f - i, p = road[i], q = road[i + 1];
  const dx = mix(p.dx, q.dx, t), dz = mix(p.dz, q.dz, t);
  return { x: mix(p.x, q.x, t) - dz * lat, z: mix(p.z, q.z, t) + dx * lat, y: mix(p.y, q.y, t) };
}

const HASH = 64, near = new Map(), key = (i, j) => (i + 500) * 1000 + j + 500;
road.forEach((p, i) => { const k = key(Math.floor(p.x / HASH), Math.floor(p.z / HASH)); if (!near.has(k)) near.set(k, []); near.get(k).push(i); });

// Road points in a hash cell and its neighbours, gathered once
const zones = new Map(), NOBODY = [];
function zone(ci, cj) {
  const k = key(ci, cj);
  let list = zones.get(k);
  if (!list) {
    list = [];
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const n of near.get(key(i, j)) || []) list.push(n);
    zones.set(k, list = list.length ? list : NOBODY);
  }
  return list;
}

// Nearest place on the road, or null when it is further than a hash cell away
export function project(x, z) {
  let best = -1, d2 = HASH * HASH;
  for (const k of zone(Math.floor(x / HASH), Math.floor(z / HASH))) {
    const p = road[k], d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < d2) { d2 = d; best = k; }
  }
  if (best < 0) return null;
  const p = road[best], t = clamp(((x - p.x) * p.dx + (z - p.z) * p.dz) / STEP, -1, 1), s = clamp((best + t) * STEP, 0, LENGTH);
  const f = Math.min(N - 1.001, s / STEP), i = Math.floor(f), u = f - i, a = road[i], b = road[i + 1];
  const px = mix(a.x, b.x, u), pz = mix(a.z, b.z, u), side = a.dx * (z - pz) - a.dz * (x - px) < 0 ? -1 : 1;
  return { s, i, lat: Math.hypot(x - px, z - pz) * side, y: mix(a.y, b.y, u), grade: mix(a.grade, b.grade, u) };
}
// The same without a limit, for finding the way back
export function closest(x, z) {
  let best = 0, d2 = Infinity;
  road.forEach((p, k) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < d2) { d2 = d; best = k; } });
  return { s: best * STEP, d: Math.sqrt(d2) };
}

// ---------- Land ----------
function hash(i, j) { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}
const RAW = new Int16Array(Uint8Array.from(atob(LAND.data), c => c.charCodeAt(0)).buffer), WET = 9000;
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
export const bayAt = (s, side) => BAYS.find(b => b.side === side && s >= b.from && s < b.to);
{
  const FUEL = ['ÇINAR PETROL', 'DEFNE PETROL', 'ÜÇ İNCİR PETROL', 'EGE YILDIZI PETROL'], REST = ['MENDERES DİNLENME TESİSİ', 'YÖRÜK DİNLENME TESİSİ', 'GÖL DİNLENME TESİSİ', 'GÜL DİNLENME TESİSİ'];
  const fits = (s, side) => {
    for (let d = -90; d <= 90; d += 10) {
      const i = Math.round((s + d) / STEP), p = road[i], q = road[i + 3];
      if (!q || townAt(s + d) || THIN[i] || Math.abs(p.grade) > 0.022 || Math.abs(p.dx * q.dz - p.dz * q.dx) > 0.05) return false;
      if (VILLAGES.some(v => Math.abs(v.s - s) < 130)) return false;
      const e = point(s + d, side * 48);
      if (water(e.x, e.z) || Math.abs(natural(e.x, e.z) - p.y) > 7) return false;
    }
    return true;
  };
  let last = -2000;
  for (let s = 1200; s < LENGTH - 400; s += 40) {
    if (s - last < 1900) continue;
    const n = BAYS.length, side = [1, -1, -1, 1][n % 4], kind = n % 3 === 2 ? 'rest' : 'fuel', list = kind === 'rest' ? REST : FUEL;
    if (fits(s, side)) { BAYS.push({ kind, side, s, from: s - 36, to: s + 36, name: list[Math.floor(n / 3 + (kind === 'rest' ? 0 : n % 3)) % list.length] }); last = s; }
  }
}

// Land cut and filled to carry the road, before it is turned into triangles
function carried(x, z) {
  const p = project(x, z), wild = natural(x, z);
  if (!p) return wild;
  const w = halfWidth(p.s), d = Math.abs(p.lat);
  // A bay fades in over a few metres, or the land would stand up like a wall at its ends
  const bay = BAYS.reduce((v, b) => (b.side === Math.sign(p.lat) ? Math.max(v, 1 - ease(36, 60, Math.abs(p.s - b.s))) : v), 0);
  return mix(p.y - 0.35, wild, ease(mix(w + 7, w + BAY + 4, bay), HASH - 1, d));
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
function addSide(o, ys) {
  const { pts, half } = o;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z);
    Object.assign(p, { half, y: ys[i], dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, grade: (ys[Math.min(ys.length - 1, i + 1)] - ys[Math.max(0, i - 1)]) / l });
    const k = key(Math.floor(p.x / 32), Math.floor(p.z / 32));
    if (!sideNear.has(k)) sideNear.set(k, []);
    sideNear.get(k).push(p);
  });
  pts.forEach((p, i) => { p.next = pts[i + 1]; p.prev = pts[i - 1]; });
  SIDES.push(o);
}
// Junctions with traffic lights: { s, name }. Two in every city, one in a district town
export const JUNCTIONS = [];
for (const t of TOWNS) for (const f of t.size === 3 ? [0.3, 0.72] : t.size === 2 ? [0.5] : []) {
  for (const nudge of [0, 40, -40, 80, -80]) {
    const s = Math.round((t.from + (t.to - t.from) * f + nudge) / STEP) * STEP, w = halfWidth(s), i = s / STEP;
    if (s < t.from + 50 || s > t.to - 50 || narrow(s) || Math.abs(road[i].grade) > 0.05 || JUNCTIONS.some(j => Math.abs(j.s - s) < 130)) continue;
    const arms = [-1, 1].map(side => {
      const pts = [];
      for (let lat = w - 0.3; lat < 112; lat += STEP) { const { x, z } = point(s, side * lat); pts.push({ x, z }); }
      if (pts.some((p, k) => { const q = project(p.x, p.z); return water(p.x, p.z) || k > 8 && q && Math.abs(q.lat) < halfWidth(q.s) + 14; })) return null;
      const ys = graded(pts, road[i].y);
      return ys && [{ s, side, pts, half: STREET_HALF, street: true }, ys];
    });
    if (!arms[0] || !arms[1]) continue;
    for (const a of arms) addSide(...a);
    JUNCTIONS.push({ s, name: t.name });
    break;
  }
}
for (const v of VILLAGES) {
  const e = project(v.x, v.z) || closest(v.x, v.z), o = point(e.s, 0), h = road[Math.round(e.s / STEP)], side = (v.x - o.x) * -h.dz + (v.z - o.z) * h.dx > 0 ? 1 : -1;
  const from = point(e.s, side * (halfWidth(e.s) - 0.3)), bow = point(e.s, side * 75), pts = [];
  // Leaves at a right angle and bends towards the village
  let last = null;
  for (let t = 0; t <= 1.0001; t += 0.004) {
    const x = (1 - t) ** 2 * from.x + 2 * t * (1 - t) * bow.x + t * t * v.x, z = (1 - t) ** 2 * from.z + 2 * t * (1 - t) * bow.z + t * t * v.z;
    if (!last || Math.hypot(x - last.x, z - last.z) >= STEP) pts.push(last = { x, z });
  }
  if (townAt(e.s) || pts.some((p, i) => { const q = project(p.x, p.z); return water(p.x, p.z) || i > 8 && q && Math.abs(q.lat) < halfWidth(q.s) + 12; })) continue;
  const ys = graded(pts, project(from.x, from.z).y);
  if (ys) addSide({ name: v.name, s: e.s, side, pts, half: SIDE_HALF }, ys);
}
// Where a side road joins, the strip between the carriageways is paved over
const OPEN = new Set();
for (const { s, half } of SIDES) for (let i = 0; i < N; i++) if (Math.abs(i * STEP + STEP / 2 - s) < half + 3) OPEN.add(i);
export const openAt = s => OPEN.has(Math.floor(s / STEP));
// Nearest place on a side road within 32 m: distance from its middle and height there
export function sideAt(x, z) {
  const ci = Math.floor(x / 32), cj = Math.floor(z / 32);
  let best = null, d2 = 32 * 32;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const p of sideNear.get(key(i, j)) || []) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < d2) { d2 = d; best = p; } }
  if (!best) return null;
  let a = best, b = best.next, along = (x - a.x) * a.dx + (z - a.z) * a.dz;
  if (along < 0 && best.prev || !b) { a = best.prev; b = best; }
  const ux = b.x - a.x, uz = b.z - a.z, t = clamp(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz), 0, 1);
  return { d: Math.hypot(a.x + ux * t - x, a.z + uz * t - z), y: mix(a.y, b.y, t), dx: a.dx, dz: a.dz, grade: a.grade, half: a.half };
}
function shaped(x, z) {
  const y = carried(x, z), q = sideAt(x, z);
  if (!q) return y;
  const p = project(x, z), clear = p ? ease(halfWidth(p.s) + 3, halfWidth(p.s) + 14, Math.abs(p.lat)) : 1;
  return mix(y, q.y - 0.35, (1 - ease(q.half + 7, 30, q.d)) * clear);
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
function base(x, z) {
  const p = project(x, z);
  if (p) {
    const d = Math.abs(p.lat), w = halfWidth(p.s), verge = columns(p.s)[0];
    if (d < w) return p.y + (verge > 0.4 && !openAt(p.s) ? KERB * (1 - ease(verge - 0.25, verge, d)) : 0);
    const q = sideAt(x, z);
    if (q && q.d < q.half) return q.y;
    if (d < w + BAY && bayAt(p.s, Math.sign(p.lat))) return p.y;
    if (d < w + SKIRT) return Math.max(p.y - DROP * (d - w) / SKIRT, terrain(x, z));
  }
  const q = sideAt(x, z);
  if (q && q.d < q.half + 1.5) return Math.max(q.y - 0.4 * Math.max(0, q.d - q.half) / 1.5, terrain(x, z));
  return terrain(x, z);
}

const TARMAC = { grip: 1, drag: 0, rough: 0.05, name: 'asphalt' }, BROKEN = { grip: 0.9, drag: 0.004, rough: 0.45, name: 'worn' }, SOIL = { grip: 0.62, drag: 0.055, rough: 1, name: 'soil' };
export function surface(x, z) {
  const p = project(x, z), d = p ? Math.abs(p.lat) : Infinity;
  if (p && d <= halfWidth(p.s)) return d < columns(p.s)[0] - 0.2 && !openAt(p.s) ? SOIL : worn(p.s) ? BROKEN : TARMAC;
  const q = sideAt(x, z);
  if (q && q.d < q.half) return q.half > SIDE_HALF ? TARMAC : BROKEN;
  return p && d < halfWidth(p.s) + BAY && bayAt(p.s, Math.sign(p.lat)) ? TARMAC : SOIL;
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
const BEND = road.map((p, i) => { const a = road[Math.max(0, i - 5)], b = road[Math.min(N - 1, i + 5)], r = 10 * STEP / (Math.abs(a.dx * b.dz - a.dz * b.dx) || 1e-9); return CALM.find(q => r > q[0])[1]; });
const LIMIT = road.map((_, i) => {
  const s = i * STEP, t = townAt(s);
  let v = t ? (t.city ? 50 : 70) : narrow(s) > 0.5 ? 90 : 110;
  for (let k = Math.max(0, i - 20); k <= Math.min(N - 1, i + 20); k++) v = Math.min(v, BEND[k]);
  return v;
});
export const limitAt = s => LIMIT[clamp(Math.round(s / STEP), 0, N - 1)];
// Country by country: what grows where. The road runs east all the way, so x tells the regions apart
const placeX = name => PLACES.find(p => p.name === name).x;
const FIGS = placeX('ORTAKLAR'), COTTON = placeX('NAZİLLİ'), VINES = placeX('SARAYKÖY'), STEPPE = placeX('BOZKURT'), ROSES = placeX('KEÇİBORLU') - 500;
export const regionAt = x => (x < FIGS ? 'olive' : x < COTTON ? 'fig' : x < VINES ? 'cotton' : x < STEPPE ? 'vine' : x < ROSES ? 'steppe' : 'rose');

// Guard rails where the ground falls away: [first, last, side] in road points
export const RAILS = [];
for (const side of [-1, 1]) {
  let from = -1;
  for (let i = 0; i <= N; i++) {
    const s = i * STEP, q = i < N && point(s, side * (halfWidth(s) + 30));
    const steep = q && !townAt(s) && !narrow(s) && !SIDES.some(r => r.side === side && Math.abs(r.s - s) < 16) && road[i].y - terrain(q.x, q.z) > 2.2;
    if (steep && from < 0) from = i;
    if (!steep && from >= 0) { if (i - from > 8) RAILS.push([from, i - 1, side]); from = -1; }
  }
}
const FLATS = [[0.93, 0.88, 0.78], [0.86, 0.72, 0.6], [0.9, 0.9, 0.88], [0.78, 0.84, 0.86], [0.92, 0.8, 0.62], [0.8, 0.68, 0.66]];
const HOUSES = [[0.95, 0.93, 0.88], [0.9, 0.82, 0.7], [0.82, 0.86, 0.8], [0.88, 0.74, 0.62]];
export const RAIL = 0.35;  // how far outside the shoulder the rail stands
const railAt = (i, side) => RAILS.some(([a, b, k]) => k === side && i >= a && i <= b);

// Whether a telephone pole stands at s; the wires skip the gaps
export const poleAt = s => { const p = point(s, halfWidth(s) + 9), q = sideAt(p.x, p.z); return !townAt(s)?.city && !bayAt(s, 1) && !(q && q.d < q.half + 1); };

// Things standing on the land, by chunk: { kind, x, z, y, h, r, ... }; r is what a car runs into
export const chunkKey = (x, z) => key(Math.floor(x / CHUNK), Math.floor(z / CHUNK));
const standing = new Map();
const spot = k => { if (!standing.has(k)) standing.set(k, []); return standing.get(k); };
const stand = o => { o.y = base(o.x, o.z) + (o.lift || 0); spot(chunkKey(o.x, o.z)).push(o); };
const around = (x, z) => { const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...standing.get(chunkKey(x + i * CHUNK, z + j * CHUNK)) || []); return out; };
{
  const rng = makeRng(20), pick = a => a[Math.floor(rng() * a.length)];
  const build = (o, s) => {
    const p = project(o.x, o.z), r = Math.hypot(o.w, o.d) / 2;
    const v = sideAt(o.x, o.z);
    if (p && Math.abs(p.lat) < halfWidth(p.s) + r + 3 || v && v.d < v.half + r + 1 || water(o.x, o.z) || around(o.x, o.z).some(q => q.lift && Math.hypot(q.x - o.x, q.z - o.z) < 105) || around(o.x, o.z).some(q => q.w && Math.hypot(q.x - o.x, q.z - o.z) < r + Math.hypot(q.w, q.d) / 2 + 1)) return false;
    stand({ ...o, s, r: 0 });
    return true;
  };
  // The castle stands above Selcuk. Ephesus really lies 2 km off the road, behind a hill; here it is moved to where a driver can see it
  {
    const c = closest(...SIGHTS.castle).s, t = townAt(c).to + 45;
    for (const [kind, s, lat, w, d, lift] of [['castle', c, 74, 44, 44, 12], ['ruins', t, 46, 34, 16, 0]]) { const p = point(s, lat); stand({ kind, x: p.x, z: p.z, h: heading(s) + (lift ? 0 : Math.PI / 2), w, d, r: 0, lift }); }
  }
  for (const t of TOWNS) {
    const mid = (t.from + t.to) / 2, side = rng() < 0.5 ? -1 : 1, m = point(mid, side * (halfWidth(mid) + 30));
    build({ kind: 'mosque', x: m.x, z: m.z, h: heading(mid), w: 15, d: 15 }, mid);
    for (const k of [-1, 1]) for (let row = 0; row < (t.city ? 4 : 3); row++) {
      for (let s = t.from + 10; s < t.to - 10; s += (t.city ? 22 : 19) + rng() * 9) {
        const lat = k * (halfWidth(s) + (t.city ? 17 : 14) + row * (t.city ? 27 : 23) + rng() * 5), p = point(s, lat), h = heading(s) + (k > 0 ? -1 : 1) * Math.PI / 2;
        if (rng() < 0.12) continue;
        const flat = t.city ? rng() < 0.92 : rng() < 0.22;
        build(flat ? { kind: 'flats', x: p.x, z: p.z, h, w: 13 + rng() * 5, d: 11 + rng() * 3, floors: t.city ? 4 + Math.floor(rng() * 5) : 3, paint: pick(FLATS) }
          : { kind: 'house', x: p.x, z: p.z, h: h + (rng() - 0.5) * 0.3, w: 8 + rng() * 4, d: 7 + rng() * 2, floors: rng() < 0.45 ? 2 : 1, paint: pick(HOUSES) }, s);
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
  const onSide = (x, z, r) => { const q = sideAt(x, z); return q && q.d < q.half + r; };
  // Filling stations and rest areas
  for (const b of BAYS) {
    const at = (kind, along, out, w, d, turn = 0, more = {}) => { const s = b.s + along * b.side, p = point(s, b.side * (halfWidth(s) + out)); stand({ kind, x: p.x, z: p.z, h: heading(b.s, b.side) - Math.PI / 2 + turn, w, d, r: 0, name: b.name, ...more }); };
    if (b.kind === 'fuel') {
      at('canopy', 0, 14, 0, 0); at('shop', 0, 28, 16, 7);
      for (const u of [-5, 5]) at('pump', u, 14, 0, 0, 0, { r: 0.9 });
      at('totem', 31, 3.5, 0, 0, 0, { r: 0.4 });
      if (rng() < 0.7) at('parked', -24, 25, 2, 4.6, 0, { model: 'hatch', paint: 3 });
    } else {
      at('inn', 0, 27, 26, 9); at('totem', 31, 3.5, 0, 0, 0, { r: 0.4 });
      for (const u of [-9, -3, 3, 9]) at('table', u, 18, 0, 0, 0, { r: 0.6 });
      at('parked', -25, 16, 2.6, 12.2, 0, { model: 'coach', paint: 1 }); at('parked', 24, 17, 2.6, 9, 0, { model: 'truck', paint: 2 });
      at('parked', 19, 16, 2, 4.6, 0, { model: 'serce', paint: 4 });
    }
  }
  // ---------- Signs, sized and placed by the KGM standard ----------
  // Discs are 90 cm on open divided roads and 60 cm in town; the lower edge hangs 1.5 m up, 2.2 m in town
  const sign = (s, dir, o) => {
    if (s < 6 || s > LENGTH - 6) return false;
    for (const nudge of [0, -14, 14, -28, 28, ...(o.type === 'town' ? [-42, 42, -56, 56] : [])]) {
      const u = s + nudge, wide = o.wide || 1, lat = dir * (halfWidth(u) + 1.5 + wide / 2), p = point(u, lat);
      if (o.fits && !o.fits(u) || bayAt(u, dir) || onSide(p.x, p.z, wide / 2 + 1.5) || around(p.x, p.z).some(q => Math.hypot(q.x - p.x, q.z - p.z) < (q.kind === 'sign' ? 9 : q.r ? 2.5 + wide / 2 : 0))) continue;
      stand({ kind: 'sign', x: p.x, z: p.z, h: heading(u, dir), r: 0.15, s: u, dir, town: !!townAt(u), ...o });
      return true;
    }
    return false;
  };
  const LETTER = 0.3, wideOf = (text, h = LETTER) => (text.length * 6 - 1) * h / 7 + 0.55;
  for (const dir of [1, -1]) {
    const ahead = [...TOWNS].sort((a, b) => (a.s - b.s) * dir);
    ahead.forEach((t, i) => {
      const enter = dir > 0 ? t.from : t.to, leave = dir > 0 ? t.to : t.from;
      sign(enter, dir, { type: 'town', text: t.name, wide: wideOf(t.name) });
      if (leave > 20 && leave < LENGTH - 20) sign(leave, dir, { type: 'end', text: t.name, wide: wideOf(t.name) });
      // Distances after every district: the next district, the next province, the end of the route
      if (t.size < 2) return;
      const rest = ahead.slice(i + 1), rows = [rest.find(q => q.size > 1), rest.find(q => q.size > 2), rest.at(-1)].filter((q, k, all) => q && all.indexOf(q) === k);
      if (rows.length) sign(leave + dir * 55, dir, { type: 'far', rows: rows.map(q => [q.name, Math.round(Math.abs(q.s - leave) * SCALE / 1000)]), text: 'D' + numberAt(clamp(leave + dir * 55, 0, LENGTH)), wide: Math.max(...rows.map(q => wideOf(q.name + '     '))) });
    });
    // Speed limits where they change
    for (let i = dir > 0 ? 2 : N - 3, last = 0, put = -1e9; i > 0 && i < N - 1; i += dir) {
      const v = LIMIT[i], s = i * STEP;
      if (v === last || Math.abs(s - put) < 34) continue;
      if (sign(s + dir * 8, dir, { type: 'limit', text: String(v), fits: u => limitAt(u + 12 * dir) === v, size: townAt(s) || narrow(s) > 0.5 ? 0.6 : 0.9 })) { last = v; put = s; }
    }
    // Bends and steep grades, 60 m ahead of them
    for (let i = 20, put = -1e9; i < N - 20; i++) {
      const s = i * STEP, k = dir > 0 ? i : N - 1 - i, at = k * STEP;
      if (s - put < 260 || BEND[k] > 70) continue;
      const a = road[clamp(k - 5, 0, N - 1)], b = road[clamp(k + 5, 0, N - 1)], right = (a.dx * b.dz - a.dz * b.dx) * dir > 0;
      if (sign(at - dir * 60, dir, { type: 'bend', right, size: townAt(at) ? 0.9 : 1.35 })) put = s;
    }
    for (let i = 20, put = -1e9; i < N - 40; i++) {
      const s = i * STEP, k = dir > 0 ? i : N - 1 - i;
      let g = 0;
      for (let n = 0; n < 30; n++) g += road[clamp(k + n * dir, 0, N - 1)].grade * dir / 30;
      if (s - put < 900 || Math.abs(g) < 0.055) continue;
      if (sign(k * STEP - dir * 40, dir, { type: 'grade', up: g > 0, text: '%' + Math.round(Math.abs(g) * 100), size: 1.35 })) put = s;
    }
    for (const b of BAYS) if (b.side === dir) sign(b.s - dir * 105, dir, { type: b.kind, wide: 0.9 });
    for (const q of SIDES) if (!q.street) sign(q.s - dir * 13, dir, { type: 'village', text: q.name, km: String(Math.max(1, Math.round(q.pts.length * STEP * SCALE / 1000))), right: q.side === dir, wide: wideOf(q.name + '     ', 0.2) + 0.3 });
    for (const j of JUNCTIONS) {
      sign(j.s - dir * 75, dir, { type: 'lights', size: 0.9 });
      const s = j.s - dir * 15, p = point(s, dir * (halfWidth(s) + 0.9));
      const o = { kind: 'signal', x: p.x, z: p.z, h: heading(s, dir), r: 0.15, j, dir };
      stand(o); (j.signals ||= []).push(o);
    }
  }
  for (const q of SIDES) if (!q.street) { const p = q.pts[2]; stand({ kind: 'sign', type: 'stop', x: p.x + p.dz * 4, z: p.z - p.dx * 4, h: Math.atan2(-p.dx, p.dz), r: 0.15, size: 0.75, text: 'DUR' }); }
  for (const j of JUNCTIONS) { const p = point(j.s, 0); stand({ kind: 'zebra', x: p.x, z: p.z, h: 0, r: 0, j }); }
  for (let s = 14; s < LENGTH; s += 34) {
    const t = townAt(s), w = halfWidth(s), h = heading(s);
    if (t?.city) for (const k of [-1, 1]) { const p = point(s, k * (w + 1.2)); if (!onSide(p.x, p.z, 1) && !around(p.x, p.z).some(q => q.r && Math.hypot(q.x - p.x, q.z - p.z) < 3)) stand({ kind: 'lamp', x: p.x, z: p.z, h: h - k * Math.PI / 2, r: 0.18 }); }
    else { const p = point(s, w + 9); if (poleAt(s)) stand({ kind: 'pole', x: p.x, z: p.z, h, r: 0.2, s }); }
  }
  for (let s = 40; s < LENGTH; s += 7) {
    const t = townAt(s), up = road[Math.floor(s / STEP)].y * RISE;
    for (const k of [-1, 1]) {
      if (rng() > (t ? 0.16 : 0.2)) continue;
      const lat = k * (halfWidth(s) + 7 + rng() ** 1.6 * 44), p = point(s, lat), q = project(p.x, p.z);
      if (q && Math.abs(q.lat) < halfWidth(q.s) + 5 || onSide(p.x, p.z, 3) || bayAt(s, k) || water(p.x, p.z) || around(p.x, p.z).some(o => o.kind === 'sign' && Math.hypot(o.x - p.x, o.z - p.z) < 7 || o.w && Math.hypot(o.x - p.x, o.z - p.z) < o.w * 0.8 + 1)) continue;
      const kind = up < 450 ? pick(regionAt(p.x) === 'olive' ? ['olive', 'olive', 'poplar', 'pine'] : ['fig', 'fig', 'poplar', 'olive']) : up < 750 ? pick(['pine', 'pine', 'bush', 'poplar']) : pick(['bush', 'bush', 'poplar', 'pine']);
      stand({ kind, x: p.x, z: p.z, h: rng() * 6, size: 0.8 + rng() * 0.5, r: kind === 'bush' ? 0 : 0.35 });
      if (kind === 'poplar') for (let n = 1; n < 4; n++) { const e = point(s + n * 5, lat); if (!onSide(e.x, e.z, 3) && !bayAt(s + n * 5, k) && !around(e.x, e.z).some(o => o.w && Math.hypot(o.x - e.x, o.z - e.z) < o.w * 0.8 + 1)) stand({ kind, x: e.x, z: e.z, h: n, size: 0.8 + rng() * 0.5, r: 0.35 }); }
    }
  }
  // Low planting between the carriageways
  for (let s = 30; s < LENGTH - 20; s += 9) { if (narrow(s) || SIDES.some(r => Math.abs(r.s - s) < 14)) continue; const p = point(s, (rng() - 0.5) * 1.2); stand({ kind: 'bush', x: p.x, z: p.z, h: rng() * 6, size: 0.42 + rng() * 0.2, r: 0 }); }
}

// Trees and scrub away from the road, made up when a chunk is first looked at
const planted = new Set();
export function objects(ci, cj) {
  const k = key(ci, cj), list = spot(k);
  if (planted.has(k)) return list;
  planted.add(k);
  const rng = makeRng((ci + 999) * 7919 + cj + 999), x0 = ci * CHUNK, z0 = cj * CHUNK, up = natural(x0 + 80, z0 + 80) * RISE;
  const region = regionAt(x0 + 80), wood = noise(ci * 0.37 + 5, cj * 0.37) > 0.05 && up > 500 && up < 1700, n = wood ? 26 : up < 1900 ? 9 : 2;
  // Orchards in rows on the plain
  const grove = !wood && { olive: 'olive', fig: 'fig' }[region];
  if (grove && up < 400 && noise(ci * 0.61, cj * 0.61 + 9) > 0) {
    for (let u = 8; u < CHUNK; u += 13) for (let v = 8; v < CHUNK; v += 13) {
      const x = x0 + u + rng() * 1.5, z = z0 + v + rng() * 1.5;
      if (rng() < 0.08 || project(x, z) || sideAt(x, z) || water(x, z) || list.some(o => o.w && Math.hypot(o.x - x, o.z - z) < o.w)) continue;
      stand({ kind: grove, x, z, h: rng() * 6, size: 0.8 + rng() * 0.3, r: 0.35 });
    }
    return list;
  }
  for (let i = 0; i < n; i++) {
    const x = x0 + rng() * CHUNK, z = z0 + rng() * CHUNK;
    if (project(x, z) || sideAt(x, z) || water(x, z) || list.some(o => o.w && Math.hypot(o.x - x, o.z - z) < o.w)) continue;
    const kind = wood ? 'pine' : up < 450 ? 'olive' : rng() < 0.75 ? 'bush' : 'pine';
    stand({ kind, x, z, h: rng() * 6, size: 0.8 + rng() * 0.6, r: kind === 'bush' ? 0 : 0.35 });
  }
  return list;
}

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
          let nu = u - clamp(u, -W, W), nv = v - clamp(v, -D, D), d = Math.hypot(nu, nv);
          if (d >= r) continue;
          let deep = r - d;
          if (d < 0.001) { const a = W - Math.abs(u), b = D - Math.abs(v); [nu, nv, deep] = a < b ? [Math.sign(u) || 1, 0, a + r] : [0, Math.sign(v) || 1, b + r]; d = 1; }
          nu /= d; nv /= d;
          push(nu * c1 - nv * s1, nu * s1 + nv * c1, deep, f);
        } else if (o.r) {
          const d = Math.hypot(dx, dz) || 0.01;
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
