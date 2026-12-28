// Turns real road and elevation data into js/mapdata.js. Run by hand, never by the game:
//   node tools/build-map.mjs <work folder>
// Downloads what the folder does not hold yet (about 350 MB of heights) and reuses it the next time.
// Road, places: OpenStreetMap by way of OSRM and Overpass (ODbL). Heights: Copernicus DEM GLO-30.
import { closeSync, existsSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';

const SCALE = 10, RISE = 3;                       // the world is this many times smaller, along and up
const CELL = 40;                                  // metres in the game between two heights of the land
const STEP = 4;                                   // and between two points of the road
const MARGIN = 2600;                              // land kept around the road
// The old state road from Izmir to Isparta, not the motorway
const VIA = [[27.1290, 38.4060], [27.1330, 38.3000], [27.3500, 38.1800], [27.3720, 37.9100], [27.6200, 37.8640], [27.9500, 37.8720], [28.2000, 37.9000], [28.6000, 37.9280],
  [28.9230, 37.9260], [29.0500, 37.8000], [29.2600, 37.8060], [29.5000, 37.8250], [29.8000, 37.8650], [30.0200, 38.0250], [30.2600, 37.9700], [30.5537, 37.7648]];
const SIGHTS = { castle: [27.3678, 37.9526], efes: [27.3417, 37.9396], pamukkale: [29.1230, 37.9250] };

const LON0 = 28.85, LAT0 = 38.05;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180) / SCALE, KZ = 110990 / SCALE;
const toGame = ([lon, lat]) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const toReal = (x, z) => [LON0 + x / KX, LAT0 - z / KZ];
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

// ---------- Downloads ----------
const work = process.argv[2];
if (!work) throw new Error('give a work folder');
async function cached(name, get) {
  const f = join(work, name);
  if (!existsSync(f)) writeFileSync(f, await get());
  return f;
}
const json = async (name, get) => JSON.parse(readFileSync(await cached(name, get), 'utf8'));
const overpass = q => async () => {
  const a = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: '[out:json][timeout:60];' + q }), headers: { 'user-agent': 'map-build-script' } });
  if (!a.ok) throw new Error('Overpass ' + a.status);
  return a.text();
};

// ---------- GeoTIFF: tiled, deflated 32-bit floats ----------
function openDem(path) {
  const f = openSync(path, 'r'), read = (at, n) => { const b = Buffer.alloc(n); readSync(f, b, 0, n, at); return b; };
  const head = read(0, 8);
  if (head.toString('latin1', 0, 2) !== 'II' || head.readUInt16LE(2) !== 42) throw new Error('not a little-endian TIFF');
  const at = head.readUInt32LE(4), count = read(at, 2).readUInt16LE(0), dir = read(at + 2, count * 12), tags = {};
  const SIZE = { 3: 2, 4: 4, 12: 8 };
  for (let i = 0; i < count; i++) {
    const o = i * 12, type = dir.readUInt16LE(o + 2), n = dir.readUInt32LE(o + 4), size = SIZE[type];
    if (!size) continue;
    const b = size * n <= 4 ? dir.subarray(o + 8, o + 12) : read(dir.readUInt32LE(o + 8), size * n);
    tags[dir.readUInt16LE(o)] = Array.from({ length: n }, (_, k) => (type === 3 ? b.readUInt16LE(k * 2) : type === 4 ? b.readUInt32LE(k * 4) : b.readDoubleLE(k * 8)));
  }
  const [W] = tags[256], [H] = tags[257], [tw] = tags[322], [th] = tags[323], predictor = tags[317]?.[0] ?? 1;
  if (![8, 32946].includes(tags[259][0]) || tags[258][0] !== 32) throw new Error('unexpected TIFF encoding');
  const [px, py] = tags[33550], [, , , lon0, lat0] = tags[33922], across = Math.ceil(W / tw), tiles = new Map();
  const tile = k => {
    if (tiles.has(k)) return tiles.get(k);
    const raw = inflateSync(read(tags[324][k], tags[325][k])), out = new Float32Array(tw * th), row = tw * 4, buf = Buffer.alloc(row);
    for (let y = 0; y < th; y++) {
      const r = raw.subarray(y * row, (y + 1) * row);
      if (predictor === 3) {
        for (let i = 1; i < row; i++) r[i] = (r[i] + r[i - 1]) & 255;
        for (let x = 0; x < tw; x++) for (let b = 0; b < 4; b++) buf[x * 4 + b] = r[(3 - b) * tw + x];
      } else if (predictor === 1) r.copy(buf);
      else throw new Error('unexpected predictor ' + predictor);
      for (let x = 0; x < tw; x++) out[y * tw + x] = buf.readFloatLE(x * 4);
    }
    tiles.set(k, out);
    return out;
  };
  const height = (lon, lat) => {
    const x = Math.max(0, Math.min(W - 1, Math.floor((lon - lon0) / px))), y = Math.max(0, Math.min(H - 1, Math.floor((lat0 - lat) / py)));
    return tile(Math.floor(y / th) * across + Math.floor(x / tw))[(y % th) * tw + x % tw];
  };
  return { height, close: () => closeSync(f) };
}

const tiles = new Map();
const PLAIN = { height: () => 0, close() {} }; // open sea has no tile
async function needTile(lon, lat) {
  const k = `N${Math.floor(lat)}_00_E0${Math.floor(lon)}_00`;
  if (tiles.has(k)) return;
  const name = `Copernicus_DSM_COG_10_${k}_DEM`;
  let missing = false;
  const f = await cached(name + '.tif', async () => {
    const a = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`);
    if (!a.ok) { missing = true; return ''; }
    return Buffer.from(await a.arrayBuffer());
  });
  if (missing) console.log('no tile', k);
  tiles.set(k, missing || !readFileSync(f).length ? PLAIN : openDem(f));
}
const height = (lon, lat) => tiles.get(`N${Math.floor(lat)}_00_E0${Math.floor(lon)}_00`).height(lon, lat);

// ---------- Curves ----------
const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function resample(pts, step) {
  const out = [pts[0]];
  let left = step;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1];
    for (let d = gap(a, pts[i]); d >= left; d = gap(a, pts[i])) {
      a = a.map((v, k) => v + (pts[i][k] - v) * left / d);
      out.push(a);
      left = step;
    }
    left -= gap(a, pts[i]);
  }
  return out;
}
// Gaussian blur along the line; the ends are carried on straight so they stay put
function smooth(list, sigma) {
  const n = Math.ceil(sigma * 3), N = list.length - 1, w = Array.from({ length: 2 * n + 1 }, (_, k) => Math.exp(-(((k - n) / sigma) ** 2) / 2)), sum = w.reduce((a, b) => a + b);
  const at = (i, k) => (i < 0 ? 2 * list[0][k] - list[Math.min(N, -i)][k] : i > N ? 2 * list[N][k] - list[Math.max(0, 2 * N - i)][k] : list[i][k]);
  return list.map((p, i) => p.map((_, k) => w.reduce((s, v, j) => s + v * at(i + j - n, k), 0) / sum));
}

// ---------- Road ----------
const ways = (await json('roads.json', overpass('way[highway~"^(trunk|primary|secondary)$"][ref~"D ?-?(550|320|525|625|650|685|330|585)"](37.7,27.0,38.45,30.62);out tags geom;'))).elements;
const settled = (await json('places.json', overpass('node[place~"^(city|town|village)$"](37.6,27.0,38.5,30.7);out;'))).elements;
const pieces = [];
for (const y of ways) for (let k = 1; k < y.geometry.length; k++) { const a = y.geometry[k - 1], b = y.geometry[k]; pieces.push({ a: toGame([a.lon, a.lat]), b: toGame([b.lon, b.lat]), divided: y.tags.oneway === 'yes' }); }
// Waypoints sit on the carriageway that heads the right way, or the router would turn round to reach them
const via = VIA.map((p, i) => {
  if (!i || i === VIA.length - 1) return p;
  const q = toGame(p), n = toGame(VIA[i + 1]), l = toGame(VIA[i - 1]);
  let best, d2 = Infinity;
  for (const { a, b, divided } of pieces) {
    if (divided && (b[0] - a[0]) * (n[0] - l[0]) + (b[1] - a[1]) * (n[1] - l[1]) < 0) continue;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = (m[0] - q[0]) ** 2 + (m[1] - q[1]) ** 2;
    if (d < d2) { d2 = d; best = m; }
  }
  return toReal(...best).map(v => round(v, 6));
});
const { routes: [route] } = await json('route.json', async () => (await fetch(`https://router.project-osrm.org/route/v1/driving/${via.join(';')}?overview=full&geometries=geojson&steps=true&continue_straight=true`)).text());

const raw = resample(route.geometry.coordinates.map(toGame), STEP);
// Divided or not, from the nearest mapped road; streets without a number are city boulevards
const grid = new Map(), cell = v => Math.floor(v / 20);
for (const p of pieces) for (let t = 0; t <= 1; t += 0.25) { const k = cell(p.a[0] + (p.b[0] - p.a[0]) * t) + ',' + cell(p.a[1] + (p.b[1] - p.a[1]) * t); if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(p); }
const away = ([x, z], { a, b }) => { const u = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (z - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1))); return Math.hypot(a[0] + u[0] * t - x, a[1] + u[1] * t - z); };
const wide = raw.map(p => {
  let best = 1, d = 3;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get((cell(p[0]) + i) + ',' + (cell(p[1]) + j)) || []) { const e = away(p, q); if (e < d) { d = e; best = q.divided ? 1 : 0; } }
  return best;
});
let runs = [];
wide.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 25); k <= Math.min(wide.length - 1, i + 25); k++) { s += wide[k]; n++; } return s / n > 0.5 ? 1 : 0; })
  .forEach((v, i) => { if (!runs.length || runs.at(-1)[1] !== v) runs.push([i / raw.length, v]); });
for (let short; (short = runs.findIndex((q, i) => i && ((runs[i + 1]?.[0] ?? 1) - q[0]) * raw.length * STEP < 240)) > 0;) { runs.splice(short, 1); runs = runs.filter((q, i) => !i || q[1] !== runs[i - 1][1]); }

// Road numbers, [share of the way, number]; short links and unnumbered streets keep the number before them
const numbers = [];
{
  const legs = [];
  let gone = 0;
  for (const q of route.legs.flatMap(l => l.steps)) { const n = +(q.ref || '').match(/D ?-?(\d{3})/)?.[1] || 0; if (legs.at(-1)?.n === n) legs.at(-1).d += q.distance; else legs.push({ n, d: q.distance, from: gone }); gone += q.distance; }
  for (const { n, d, from } of legs) if (n && d > 1500 && numbers.at(-1)?.[1] !== n) numbers.push([numbers.length ? from / gone : 0, n]);
}

// Shrinking the map tightens every bend tenfold, so the line is eased until a car can follow it at speed
const line = resample(smooth(raw, 16), STEP), N = line.length;
const xs = line.map(p => p[0]), zs = line.map(p => p[1]);
const lo = a => a.reduce((p, q) => Math.min(p, q)), hi = a => a.reduce((p, q) => Math.max(p, q));
const x0 = Math.floor((lo(xs) - MARGIN) / CELL) * CELL, x1 = hi(xs) + MARGIN, z0 = Math.floor((lo(zs) - MARGIN) / CELL) * CELL, z1 = hi(zs) + MARGIN;
for (let lon = Math.floor(toReal(x0 - 50, 0)[0]); lon <= toReal(x1 + 90, 0)[0]; lon++) for (let lat = Math.floor(toReal(0, z1 + 90)[1]); lat <= toReal(0, z0 - 50)[1]; lat++) await needTile(lon + 0.5, lat + 0.5);

const mean = (x, z, r) => { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) s += height(...toReal(x + i * r / 2, z + j * r / 2)); return s / 25; };
let ups = smooth(line.map(([x, z]) => [mean(x, z, 10)]), 24).map(p => p[0]);
// The passes come out steeper than any road, so they are cut and filled until a car can climb them
for (let round = 0; round < 60; round++) {
  const hard = ups.map((_, i) => [Math.abs(ups[Math.min(N - 1, i + 5)] - ups[Math.max(0, i - 5)]) / RISE / (10 * STEP) > 0.115 ? 1 : 0]);
  if (!hard.some(q => q[0])) break;
  const where = smooth(hard, 40), calm = smooth(ups.map(v => [v]), 30);
  ups = ups.map((v, i) => v + (calm[i][0] - v) * Math.max(0, Math.min(1, where[i][0] * 3)));
}

// ---------- Land ----------
// Copernicus flattens the sea and every lake, so ground without the slightest rise is water: stored 10000 higher
const cols = Math.floor((x1 - x0) / CELL) + 1, rows = Math.floor((z1 - z0) / CELL) + 1, land = new Int16Array(cols * rows);
let wet = 0;
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
  const x = x0 + i * CELL, z = z0 + j * CELL, h = height(...toReal(x, z)), flat = [[-15, -15], [15, -15], [-15, 15], [15, 15], [0, -15], [0, 15], [15, 0], [-15, 0]].every(([u, v]) => height(...toReal(x + u, z + v)) === h);
  if (flat) wet++;
  land[j * cols + i] = flat ? 10000 + Math.round(h) : Math.round(mean(x, z, CELL * 0.6));
}

// ---------- Places ----------
const upper = s => s.toLocaleUpperCase('tr');
const spots = settled.filter(e => e.tags.name).map(e => {
  const p = toGame([e.lon, e.lat]);
  let i = 0, d = Infinity;
  line.forEach((q, k) => { const g = gap(p, q); if (g < d) { d = g; i = k; } });
  return { name: upper(e.tags.name), size: { city: 3, town: 2, village: 1 }[e.tags.place], s: i * STEP, d, x: Math.round(p[0]), z: Math.round(p[1]) };
});
const places = [];
for (const p of spots.filter(p => p.d < [0, 85, 260, 600][p.size]).sort((a, b) => b.size - a.size || a.d - b.d)) if (places.every(q => Math.abs(q.s - p.s) > (p.size > 1 ? 260 : 420))) places.push(p);
places.sort((a, b) => a.s - b.s);
// Villages off the road, for the side roads
const villages = [];
for (const p of spots.filter(p => p.size === 1 && p.d > 150 && p.d < 420 && p.s > 1500 && p.s < N * STEP - 900).sort((a, b) => a.d - b.d)) if (villages.every(q => Math.abs(q.s - p.s) > 1100) && places.every(q => q.name !== p.name)) villages.push(p);
villages.sort((a, b) => a.s - b.s);
const trim = ({ name, size, s, x, z }) => ({ name, size, s, x, z });

writeFileSync(new URL('../js/mapdata.js', import.meta.url), `// Made by tools/build-map.mjs. Do not edit.
// Road and places (c) OpenStreetMap contributors, ODbL. Heights: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and
// (c) Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
// Heights are real metres above the sea.
export const SCALE = ${SCALE}, RISE = ${RISE}, STEP = ${STEP};
// x, z, height
export const ROAD = ${JSON.stringify(line.map(([x, z], i) => [round(x, 1), round(z, 1), round(ups[i], 1)]))};
// [from here on, 1 divided or 0 single]
export const KINDS = ${JSON.stringify(runs.map(([f, v]) => [Math.round(f * (N - 1)) * STEP, v]))};
// [from here on, number of the state road]
export const NUMBERS = ${JSON.stringify(numbers.map(([f, v]) => [Math.round(f * (N - 1)) * STEP, v]))};
// 16-bit heights, little end first; water is stored 10000 higher
export const LAND = { x: ${x0}, z: ${z0}, cell: ${CELL}, cols: ${cols}, rows: ${rows}, data: '${Buffer.from(land.buffer).toString('base64')}' };
export const PLACES = ${JSON.stringify(places.map(trim))};
export const VILLAGES = ${JSON.stringify(villages.map(trim))};
export const SIGHTS = ${JSON.stringify(Object.fromEntries(Object.entries(SIGHTS).map(([k, p]) => [k, toGame(p).map(Math.round)])))};
`);

// ---------- Report ----------
let steep = 0, steepAt = 0; const tight = [];
for (let i = 5; i < N - 5; i++) {
  const g = Math.abs(ups[i + 5] - ups[i - 5]) / RISE / (10 * STEP); if (g > steep) { steep = g; steepAt = i * STEP; }
  const a = Math.atan2(line[i][1] - line[i - 5][1], line[i][0] - line[i - 5][0]), b = Math.atan2(line[i + 5][1] - line[i][1], line[i + 5][0] - line[i][0]), R = 5 * STEP / Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  if (R < 100 && (!tight.length || i * STEP - tight.at(-1)[0] > 60)) tight.push([i * STEP, Math.round(R)]);
}
const crossing = [];
for (let i = 0; i < N; i += 4) for (let k = i + 60; k < N; k += 4) if (gap(line[i], line[k]) < 70) { if (!crossing.length || i * STEP - crossing.at(-1)[0] > 100) crossing.push([i * STEP, k * STEP]); break; }
console.log({ realKm: round(route.distance / 1000, 1), gameKm: round(N * STEP / 1000, 1), steepest: round(steep * 100, 1) + '% at ' + steepAt, land: [cols, rows], wet, high: hi(Array.from(land).filter(h => h < 9000)) });
console.log('bends under 100 m', JSON.stringify(tight), 'passes itself', JSON.stringify(crossing));
console.log('kinds', JSON.stringify(runs.map(([f, v]) => [Math.round(f * N) * STEP, v])));
console.log(places.map(p => p.name + (p.size > 1 ? '*' : '') + ' ' + p.s).join(', '));
console.log('numbers', JSON.stringify(numbers.map(([f, v]) => [Math.round(f * N) * STEP, v])));
console.log('side roads:', villages.map(p => `${p.name} ${p.s} (${Math.round(p.d)} m)`).join(', '));
console.log('height every km:', ups.filter((_, i) => i % 250 === 0).map(v => Math.round(v)).join(' '));
for (const t of tiles.values()) t.close();
