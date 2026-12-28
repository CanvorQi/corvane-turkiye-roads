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
const PAD = 500;                                  // empty points between two roads, so that no distance along one ever reaches the other
// The old state road from Izmir to Isparta, not the motorway
const VIA = [[27.1290, 38.4060], [27.1330, 38.3000], [27.3500, 38.1800], [27.3720, 37.9100], [27.6200, 37.8640], [27.9500, 37.8720], [28.2000, 37.9000], [28.6000, 37.9280],
  [28.9230, 37.9260], [29.0500, 37.8000], [29.2600, 37.8060], [29.5000, 37.8250], [29.8000, 37.8650], [30.0200, 38.0250], [30.2600, 37.9700], [30.5537, 37.7648]];
// It goes on to Egirdir
const EAST = [[30.5537, 37.7648], [30.8480, 37.8740]];
// Roads that leave another one and come back to it or to a third. on: number of that road, or of both; forks: where, and on which side of it, going its way;
// ways: a wider area of mapped roads that this one needs
const BRANCHES = [
  // Burdur, Celtikci, Aglasun: from Keciborlu to Isparta
  { file: 'route-burdur.json', via: [[30.2600, 37.9700], [30.3050, 37.7300], [30.4826, 37.5338], [30.5332, 37.6497], [30.5537, 37.7648]], on: 0, forks: [[30.4235, 37.8875, 1], [30.5640, 37.7790, 1]] },
  // Sandikli, Afyonkarahisar, Suhut, Senirkent, Uluborlu: from Dinar to a point before Keciborlu
  { file: 'route-afyon.json', via: [[30.1660, 38.0640], [30.5400, 38.7560], [30.5477, 38.5278], [30.6597, 38.3171], [30.7127, 38.1923], [30.2964, 37.9421]], on: 0, forks: [[30.1810, 38.0815, -1], [30.2932, 37.9731, -1]], ways: ['roads-afyon.json', 'way[highway~"^(trunk|primary|secondary|tertiary)$"](37.93,30.10,38.86,30.90);out tags geom;'] },
  // From Sandikli straight over to Suhut
  { file: 'route-suhut.json', via: [[30.2604, 38.4618], [30.2751, 38.4646], [30.5460, 38.5310]], on: 2, forks: [[30.2604, 38.4618, 1], [30.5477, 38.5278, 1]] },
  // Aksehir, Ilgin, Konya, Beysehir: from Afyonkarahisar round to Egirdir
  { file: 'route-konya.json', via: [[30.5400, 38.7560], [31.4160, 38.3570], [32.4930, 37.8720], [31.7260, 37.6780], [30.8480, 37.8740]], on: [2, 0], forks: [[30.5652, 38.7306, -1], [30.8100, 37.8700, 1]], ways: ['roads-konya.json', 'way[highway~"^(trunk|primary|secondary)$"](37.55,30.55,38.85,32.70);out tags geom;'] },
  // Cumra, Karaman, Bozkir, Seydisehir: from Konya to Beysehir. Out over the plain by Arikoren and Kilbasan, as the state road is needed for the way back
  { file: 'route-karaman.json', via: [[32.4930, 37.8720], [32.7740, 37.5730], [32.9308, 37.4521], [33.1855, 37.3217], [33.2150, 37.1810], [32.2460, 37.1890], [31.8480, 37.4190], [31.7260, 37.6780]], on: 4, forks: [[32.4680, 37.8772, -1], [31.7480, 37.7125, -1]], ways: ['roads-karaman-all.json', '(way[highway~"^(trunk|primary|secondary|tertiary)$"](37.05,31.65,37.88,33.35);way[highway~"^(unclassified|residential)$"](37.18,32.77,37.60,33.24););out tags geom;'] },
];
const SIGHTS = { castle: [27.3678, 37.9526], efes: [27.3417, 37.9396], pamukkale: [29.1230, 37.9250], karahisar: [30.5322, 38.7556], mevlana: [32.5047, 37.8707] };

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
const old = (await json('roads.json', overpass('way[highway~"^(trunk|primary|secondary)$"][ref~"D ?-?(550|320|525|625|650|685|330|585)"](37.7,27.0,38.45,30.62);out tags geom;'))).elements;
const lakes = (await json('roads-lakes.json', overpass('way[highway~"^(trunk|primary|secondary)$"][ref~"D ?-?[0-9]{3}"](37.55,30.05,38.10,31.05);out tags geom;'))).elements;
const settled = [...new Map([
  ...(await json('places.json', overpass('node[place~"^(city|town|village)$"](37.6,27.0,38.5,30.7);out;'))).elements,
  ...(await json('places-lakes.json', overpass('node[place~"^(city|town|village)$"](37.5,30.0,38.2,31.1);out;'))).elements,
  ...(await json('places-konya.json', overpass('node[place~"^(city|town|village)$"](37.50,30.75,38.85,32.80);out;'))).elements,
  ...(await json('places-karaman.json', overpass('node[place~"^(city|town|village)$"](37.02,31.65,37.80,33.45);out;'))).elements,
  ...(await json('places-afyon.json', overpass('node[place~"^(city|town|village)$"](37.93,30.10,38.90,30.95);out;'))).elements,
].map(e => [e.id, e])).values()];
const cutUp = ways => ways.flatMap(y => y.geometry.slice(1).map((b, k) => ({ a: toGame([y.geometry[k].lon, y.geometry[k].lat]), b: toGame([b.lon, b.lat]), divided: y.tags.oneway === 'yes' })));
// Waypoints sit on the carriageway that heads the right way, or the router would turn round to reach them
const pieces = cutUp(old), via = VIA.map((p, i) => {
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
const asked = async (name, pts) => (await json(name, async () => (await fetch(`https://router.project-osrm.org/route/v1/driving/${pts.join(';')}?overview=full&geometries=geojson&steps=true&continue_straight=true`)).text())).routes[0];
const [west, east] = [await asked('route.json', via), await asked('route-egirdir.json', EAST)];
const grid = new Map(), cell = v => Math.floor(v / 20);
const chart = list => { for (const p of list) for (let t = 0; t <= 1; t += 0.25) { const k = cell(p.a[0] + (p.b[0] - p.a[0]) * t) + ',' + cell(p.a[1] + (p.b[1] - p.a[1]) * t); if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(p); } };
chart(pieces); chart(cutUp(lakes));
const away = ([x, z], { a, b }) => { const u = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (z - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1))); return Math.hypot(a[0] + u[0] * t - x, a[1] + u[1] * t - z); };
const lo = a => a.reduce((p, q) => Math.min(p, q)), hi = a => a.reduce((p, q) => Math.max(p, q));

// Points of a real route in the game, each with the number of the road it runs on: D650 for a state road, 03-26 for a road of province 03 ('' for a street without one)
function traced(routes) {
  const steps = routes.flatMap(r => r.legs.flatMap(l => l.steps)), whole = steps.reduce((d, q) => d + q.distance, 0), legs = [];
  let gone = 0;
  for (const q of steps) { const n = (q.ref || '').match(/D ?-?\d{3}|\b\d{2}-\d{2}\b/)?.[0].replace(/D ?-?/, 'D') || ''; if (legs.at(-1)?.n === n) legs.at(-1).d += q.distance; else legs.push({ n, d: q.distance, from: gone }); gone += q.distance; }
  const pts = resample(routes.flatMap(r => r.geometry.coordinates).map(toGame), STEP);
  return pts.map((p, i) => ({ p, n: legs.findLast(l => l.d > 1500 && l.n && l.from <= i / pts.length * whole)?.n || legs.find(l => l.n && l.d > 1500).n }));
}
// A detour into a town and back over the same street is left out
function direct(list) {
  for (let i = 0; i < list.length; i++) for (let k = Math.min(list.length - 1, i + 260); k > i + 12; k--) if (gap(list[i].p, list[k].p) < 5) { list.splice(i + 1, k - i - 1); break; }
  return list;
}
// Divided or not, from the nearest mapped road; streets without a number are city boulevards. [share of the way, 1 or 0]
function widths(pts) {
  const wide = pts.map(p => {
    let best = 1, d = 3;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get((cell(p[0]) + i) + ',' + (cell(p[1]) + j)) || []) { const e = away(p, q); if (e < d) { d = e; best = q.divided ? 1 : 0; } }
    return best;
  });
  let runs = [];
  wide.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 25); k <= Math.min(wide.length - 1, i + 25); k++) { s += wide[k]; n++; } return s / n > 0.5 ? 1 : 0; })
    .forEach((v, i) => { if (!runs.length || runs.at(-1)[1] !== v) runs.push([i / wide.length, v]); });
  for (let short; (short = runs.findIndex((q, i) => i && ((runs[i + 1]?.[0] ?? 1) - q[0]) * wide.length * STEP < 240)) > 0;) { runs.splice(short, 1); runs = runs.filter((q, i) => !i || q[1] !== runs[i - 1][1]); }
  return runs;
}
const changes = list => list.reduce((out, v, i) => (out.length && out.at(-1)[1] === v ? out : [...out, [i / list.length, v]]), []);

async function heightsFor(line) {
  const at = line.map(p => toReal(...p));
  for (const [lon, lat] of at) for (const u of [-0.01, 0.01]) await needTile(lon + u, lat + u);
}
const mean = (x, z, r) => { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) s += height(...toReal(x + i * r / 2, z + j * r / 2)); return s / 25; };
// Heights along a line. The passes come out steeper than any road, so they are cut and filled until a car can climb them
function climbs(line, ends) {
  const n = line.length;
  let ups = smooth(line.map(([x, z]) => [mean(x, z, 10)]), 24).map(p => p[0]);
  const pin = () => ends?.forEach((h, e) => { const d = h - ups[e ? n - 1 : 0]; for (let i = 0; i < 110; i++) { const t = Math.max(0, (i - 5) / 105); ups[e ? n - 1 - i : i] += d * (1 - t * t * (3 - 2 * t)); } });
  for (let round = 0; round < 60; round++) {
    pin();
    const hard = ups.map((_, i) => [Math.abs(ups[Math.min(n - 1, i + 5)] - ups[Math.max(0, i - 5)]) / RISE / (10 * STEP) > 0.115 ? 1 : 0]);
    if (!hard.some(q => q[0])) break;
    const where = smooth(hard, 40), calm = smooth(ups.map(v => [v]), 30);
    ups = ups.map((v, i) => v + (calm[i][0] - v) * Math.max(0, Math.min(1, where[i][0] * 3)));
  }
  pin();
  // Level where it meets the other road, once only
  ends?.forEach((h, e) => { for (let i = 0; i < 50; i++) { const t = Math.max(0, (i - 4) / 46), k = e ? n - 1 - i : i; ups[k] = h + (ups[k] - h) * t * t * (3 - 2 * t); } });
  // Still too steep after that: the way up starts sooner, held under a slope that grows gently from each end
  const slope = i => Math.abs(ups[Math.min(n - 1, i + 5)] - ups[Math.max(0, i - 5)]) / RISE / (10 * STEP), most = i => { const k = Math.max(0, i - 4); return 0.09 * RISE * STEP * (k < 40 ? k * k / 80 : k - 20); };
  for (let round = 0; ends && round < 200; round++) {
    const hard = ups.map((_, i) => [slope(i) > 0.117 ? 1 : 0]);
    if (!hard.some(q => q[0])) break;
    const where = smooth(hard, 40), calm = smooth(ups.map(v => [v]), 30);
    ups = ups.map((v, i) => { let u = v + (calm[i][0] - v) * Math.max(0, Math.min(1, where[i][0] * 3)); ends.forEach((h, e) => { const m = most(e ? n - 1 - i : i); u = Math.max(h - m, Math.min(h + m, u)); }); return u; });
  }
  return ups;
}

// Eases the bends that are still too tight for a car, a little at a time and with long run-ins, and only those
function loosen(line) {
  const tight = () => line.map((p, i) => { const a = line[i - 5], b = line[i + 5]; if (!a || !b) return [0]; const t = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]); return [5 * STEP / Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 82 ? 1 : 0]; });
  for (let round = 0; round < 80; round++) {
    const hard = tight();
    if (!hard.some(q => q[0])) break;
    const where = smooth(hard, 34), calm = smooth(line, 7);
    line = resample(line.map((p, i) => { const k = Math.min(1, where[i][0] * 5); return p.map((v, n) => v + (calm[i][n] - v) * k); }), STEP);
  }
  return line;
}

// Shrinking the map tightens every bend tenfold, so the line is eased until a car can follow it at speed
const main = direct(traced([west, east])), line = resample(loosen(smooth(main.map(q => q.p), 16)), STEP), N = line.length;
await heightsFor(line);
const ups = climbs(line);
const roads = [{ first: 0, line, ups, kinds: widths(main.map(q => q.p)), numbers: changes(main.map(q => q.n)) }];

// A branch meets its road at right angles, where that is level and straight
const links = [];
for (const { file, via, on, forks: FORKS, ways } of BRANCHES) {
  if (ways) chart(cutUp((await json(ways[0], overpass(ways[1]))).elements));
  const parents = [0, 1].map(e => roads[Array.isArray(on) ? on[e] : on]);
  const all = direct(traced([await asked(file, via)])), nearest = p => all.reduce((b, q, i) => (gap(q.p, p) < gap(all[b].p, p) ? i : b), 0), [a, b] = FORKS.map(q => nearest(toGame(q)));
  let part = all.slice(a, b + 1);
  const eased = loosen(smooth(part.map(q => q.p), 16)), clear = (p, e) => lo(parents[e].line.map(q => gap(p, q)));
  let i0 = 0, i1 = eased.length - 1;
  while (clear(eased[i0], 0) < 210) i0++;
  while (clear(eased[i1], 1) < 170) i1--;
  const share = part.length / eased.length;
  part = part.slice(Math.round(i0 * share), Math.round(i1 * share) + 1);
  const mouths = [[FORKS[0], eased[i0]], [FORKS[1], eased[i1]]].map(([fork, out], e) => {
    const { line, ups } = parents[e];
    const c = toGame(fork), mid = line.reduce((b, q, i) => (gap(q, c) < gap(line[b], c) ? i : b), 0);
    let best, cost = Infinity;
    for (let i = Math.max(16, mid - 70); i <= Math.min(line.length - 17, mid + 70); i++) {
      const p = line[i - 12], q = line[i + 12], u = [(line[i + 1][0] - line[i - 1][0]) / 2 / STEP, (line[i + 1][1] - line[i - 1][1]) / 2 / STEP];
      const turn = Math.abs(Math.atan2(q[1] - line[i][1], q[0] - line[i][0]) - Math.atan2(line[i][1] - p[1], line[i][0] - p[0])), grade = Math.abs(ups[i + 10] - ups[i - 10]) / RISE / 80, lat = (out[1] - line[i][1]) * u[0] - (out[0] - line[i][0]) * u[1];
      if (Math.sign(lat) !== fork[2]) continue;
      const v = grade * 60 + Math.sin(turn / 2) * 8 + Math.abs(i - mid) / 60 + Math.abs((out[0] - line[i][0]) * u[0] + (out[1] - line[i][1]) * u[1]) / 150;
      if (v < cost) { cost = v; best = { i, side: Math.sign(lat), n: [-u[1] * Math.sign(lat), u[0] * Math.sign(lat)], grade }; }
    }
    return best;
  });
  const HALF = 11.65, from = mouths.map((m, e) => parents[e].line[m.i].map((v, k) => v + m.n[k] * HALF));
  const curve = (p, n, q, t) => { const d = gap(p, q) * 0.42, P1 = p.map((v, k) => v + n[k] * d), P2 = q.map((v, k) => v - t[k] * d); return Array.from({ length: 41 }, (_, j) => { const w = j / 40; return p.map((v, k) => (1 - w) ** 3 * v + 3 * w * (1 - w) ** 2 * P1[k] + 3 * w * w * (1 - w) * P2[k] + w ** 3 * q[k]); }); };
  const way = (i, d) => { const l = gap(eased[i], eased[i + d * 3]); return eased[i + d * 3].map((v, k) => (v - eased[i][k]) / l); };
  const rough = [...curve(from[0], mouths[0].n, eased[i0], way(i0, 1)), ...eased.slice(i0 + 1, i1), ...curve(from[1], mouths[1].n, eased[i1], way(i1, -1)).reverse()];
  let long = 0; for (let i = 1; i < rough.length; i++) long += gap(rough[i - 1], rough[i]);
  const n = Math.round(long / STEP), bent = resample(rough, long / n * 0.999999).slice(0, n + 1);
  bent[n] ??= from[1]; bent[n] = from[1];
  await heightsFor(bent);
  const first = Math.ceil((roads.at(-1).first + roads.at(-1).line.length + PAD) / 40) * 40, kinds = widths(part.map(q => q.p)).map(([f, v]) => [(i0 * share + f * part.length) / (b + 1 - a), v]);
  // Single where it meets the other road
  const edge = 170 / (n * STEP), start = kinds[0][1], last = kinds.at(-1)[1];
  const mixed = [[0, 0], ...(start ? [[edge, 1]] : []), ...kinds.filter(([f], i) => i && f > edge && f < 1 - edge), ...(last ? [[1 - edge, 0]] : [])];
  roads.push({ first, line: bent, ups: climbs(bent, mouths.map((m, e) => parents[e].ups[m.i])), kinds: mixed, numbers: changes(part.map(q => q.n)) });
  mouths.forEach((m, e) => links.push({ s: (parents[e].first + m.i) * STEP, side: m.side, end: (first + (e ? n : 0)) * STEP, out: e ? -1 : 1 }));
  console.log('mouths', file, mouths.map((m, e) => [(parents[e].first + m.i) * STEP, m.side, round(m.grade, 3)]));
}
const every = roads.flatMap(q => q.line), xs = every.map(p => p[0]), zs = every.map(p => p[1]);
// Not past 39 degrees north or 37 south, where a whole row of height tiles would begin for a strip that nobody reaches
const x0 = Math.floor((lo(xs) - MARGIN) / CELL) * CELL, x1 = hi(xs) + MARGIN, z0 = Math.max(Math.floor((lo(zs) - MARGIN) / CELL), Math.ceil((toGame([0, 38.99])[1] + 60) / CELL)) * CELL, z1 = Math.min(hi(zs) + MARGIN, toGame([0, 37.001])[1] - 90);
for (let lon = Math.floor(toReal(x0 - 50, 0)[0]); lon <= toReal(x1 + 90, 0)[0]; lon++) for (let lat = Math.floor(toReal(0, z1 + 90)[1]); lat <= toReal(0, z0 - 50)[1]; lat++) await needTile(lon + 0.5, lat + 0.5);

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
  let s = 0, d = Infinity, on;
  // Where several roads meet in a town it belongs to the first of them
  const reach = { city: 300, town: 240, village: 0 }[e.tags.place], own = roads.find(q => q.line.some(v => gap(p, v) < reach));
  for (const q of own ? [own] : roads) q.line.forEach((v, k) => { const g = gap(p, v); if (g < d) { d = g; s = (q.first + k) * STEP; on = q; } });
  return { name: upper(e.tags.name), size: { city: 3, town: 2, village: 1 }[e.tags.place], s, on, d, x: Math.round(p[0]), z: Math.round(p[1]) };
});
const forks = links.flatMap(l => [l.s, l.end]), apart = (s, d) => forks.every(f => Math.abs(f - s) > d);
const places = [];
for (const p of spots.filter(p => p.d < [0, 85, 260, 600][p.size] && (p.size > 1 || apart(p.s, 300))).sort((a, b) => b.size - a.size || a.d - b.d)) if (places.every(q => Math.abs(q.s - p.s) > (p.size > 1 ? 260 : 420))) places.push(p);
// A branch that begins or ends in a town has it too
for (const l of links) { const t = places.find(p => p.size > 1 && Math.abs(p.s - l.s) < (p.size > 2 ? 500 : 260)); if (t) places.push({ ...t, s: l.end }); }
places.sort((a, b) => a.s - b.s);
// Villages off the road, for the side roads
const villages = [], inside = p => p.s > (p.on.first ? p.on.first * STEP + 500 : 1500) && p.s < (p.on.first + p.on.line.length) * STEP - 500;
for (const p of spots.filter(p => p.size === 1 && p.d > 150 && p.d < 420 && inside(p) && apart(p.s, 400)).sort((a, b) => a.d - b.d)) if (villages.every(q => Math.abs(q.s - p.s) > 1100) && places.every(q => q.name !== p.name)) villages.push(p);
villages.sort((a, b) => a.s - b.s);
const trim = ({ name, size, s, x, z }) => ({ name, size, s, x, z });
const spread = key => roads.flatMap(q => q[key].map(([f, v]) => [(q.first + Math.round(f * (q.line.length - 1))) * STEP, v]));

writeFileSync(new URL('../js/mapdata.js', import.meta.url), `// Made by tools/build-map.mjs. Do not edit.
// Road and places (c) OpenStreetMap contributors, ODbL. Heights: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and
// (c) Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
// Heights are real metres above the sea.
export const SCALE = ${SCALE}, RISE = ${RISE}, STEP = ${STEP};
// Every road has its own stretch of one long axis; first is its first point on it. pts: x, z, height
export const ROADS = ${JSON.stringify(roads.map(q => ({ first: q.first, pts: q.line.map(([x, z], i) => [round(x, 1), round(z, 1), round(q.ups[i], 1)]) })))};
// Where one road meets another: at s of that one, on that side, with its own end at end; out is the way along it that leads off
export const LINKS = ${JSON.stringify(links)};
// [from here on, 1 divided or 0 single]
export const KINDS = ${JSON.stringify(spread('kinds'))};
// [from here on, number of the road]
export const NUMBERS = ${JSON.stringify(spread('numbers'))};
// 16-bit heights, little end first; water is stored 10000 higher
export const LAND = { x: ${x0}, z: ${z0}, cell: ${CELL}, cols: ${cols}, rows: ${rows}, data: '${Buffer.from(land.buffer).toString('base64')}' };
export const PLACES = ${JSON.stringify(places.map(trim))};
export const VILLAGES = ${JSON.stringify(villages.map(trim))};
export const SIGHTS = ${JSON.stringify(Object.fromEntries(Object.entries(SIGHTS).map(([k, p]) => [k, toGame(p).map(Math.round)])))};
`);

// ---------- Report ----------
for (const { first, line, ups } of roads) {
  const N = line.length, tight = [], crossing = [], close = [];
  let steep = 0, steepAt = 0;
  for (let i = 5; i < N - 5; i++) {
    const g = Math.abs(ups[i + 5] - ups[i - 5]) / RISE / (10 * STEP); if (g > steep) { steep = g; steepAt = (first + i) * STEP; }
    const a = Math.atan2(line[i][1] - line[i - 5][1], line[i][0] - line[i - 5][0]), b = Math.atan2(line[i + 5][1] - line[i][1], line[i + 5][0] - line[i][0]), R = 5 * STEP / Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
    if (R < 100 && (!tight.length || (first + i) * STEP - tight.at(-1)[0] > 60)) tight.push([(first + i) * STEP, Math.round(R)]);
  }
  for (let i = 0; i < N; i += 4) for (let k = i + 60; k < N; k += 4) if (gap(line[i], line[k]) < 70) { if (!crossing.length || (first + i) * STEP - crossing.at(-1)[0] > 100) crossing.push([(first + i) * STEP, (first + k) * STEP]); break; }
  const others = roads.filter(q => q.first < first).flatMap(q => q.line);
  if (first) for (let i = 30; i < N - 30; i += 2) { const d = lo(others.map(q => gap(q, line[i]))); if (d < 128) close.push([(first + i) * STEP, Math.round(d)]); }
  console.log({ from: first * STEP, km: round(N * STEP / 1000, 1), steepest: round(steep * 100, 1) + '% at ' + steepAt }, 'bends under 100 m', JSON.stringify(tight), 'passes itself', JSON.stringify(crossing), 'near an earlier road', JSON.stringify(close));
}
console.log({ land: [cols, rows], wet }, 'links', JSON.stringify(links), 'kinds', JSON.stringify(spread('kinds')), 'numbers', JSON.stringify(spread('numbers')));
console.log(places.map(p => p.name + '*'.repeat(p.size - 1) + ' ' + p.s).join(', '));
console.log('side roads:', villages.map(p => `${p.name} ${p.s} (${Math.round(p.d)} m)`).join(', '));
for (const t of tiles.values()) t.close();
