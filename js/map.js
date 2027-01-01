// The country as a map: land, towns with their streets, houses and parks, and the roads. Drawn the same on the full map, the radar and the screen in the dash.
import { BAYS, GRIDS, JUNCTIONS, LAND_BOX, LAND_CELL, PARKS, RUNS, SIDES, STEP, STREETS, TOWNS, every, halfWidth, narrow, numberAt, point, relief, road, townAt } from './world.js';

// Heights as map colours, from the plain to the peaks
const TINTS = [[0, [168, 184, 146]], [150, [178, 188, 146]], [450, [196, 192, 148]], [900, [204, 190, 150]], [1400, [194, 176, 146]], [2100, [232, 230, 224]]], SEA = [112, 164, 196];
const TOWN = '#dcd6c8', BLOCK = '#beb4a3', EDGE = '#8a7f70', PARK = '#93bf7c', STREET = '#fffdf7', CASE = '#a99f8e', AVENUE = '#ffe7a3', MAIN = '#f3ab2e', RIM = '#8a5410', COUNTRY = '#fbd277';
const LANDMARKS = { castle: 'SELÇUK KALESİ', ruins: 'EFES', karahisar: 'KARAHİSAR', mevlana: 'MEVLANA', muradiye: 'MURADİYE', sardes: 'SARDES', anitkabir: 'ANITKABİR', ulucami: 'ULU CAMİ', maiden: 'KIZ KULESİ', selimiye: 'SELİMİYE', arches: 'UZUNKÖPRÜ', horse: 'TRUVA ATI', abide: 'ŞEHİTLER ABİDESİ' };
function tint(h) {
  let i = 1;
  while (i < TINTS.length - 1 && h > TINTS[i][0]) i++;
  const [a, p] = TINTS[i - 1], [b, q] = TINTS[i], t = Math.max(0, Math.min(1, (h - a) / (b - a)));
  return p.map((v, k) => v + (q[k] - v) * t);
}

// The whole land once, a pixel to a cell of the height model
let land = null;
function landPicture() {
  if (land) return land;
  land = document.createElement('canvas');
  const w = land.width = Math.round(LAND_BOX.w / LAND_CELL), h = land.height = Math.round(LAND_BOX.h / LAND_CELL), c = land.getContext('2d'), img = c.createImageData(w, h), d = img.data;
  for (let v = 0, o = 0; v < h; v++) for (let u = 0; u < w; u++, o += 4) {
    const x = LAND_BOX.x + u * LAND_CELL, z = LAND_BOX.z + v * LAND_CELL, q = relief(x, z);
    let col = SEA;
    if (q !== null && q !== -1) { const a = relief(x - LAND_CELL, z), b = relief(x, z - LAND_CELL), k = 1 + Math.max(-0.3, Math.min(0.2, ((a > 0 ? q - a : 0) + (b > 0 ? q - b : 0)) / LAND_CELL * 0.3)); col = tint(q).map(t => t * k); }
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return land;
}

// Lines in short pieces, so that only those in sight are drawn
const PIECE = 64;
const boxOf = pts => pts.reduce((b, p) => [Math.min(b[0], p.x), Math.min(b[1], p.z), Math.max(b[2], p.x), Math.max(b[3], p.z)], [Infinity, Infinity, -Infinity, -Infinity]);
const MAINS = RUNS.flatMap(r => { const out = []; for (let i = r.first; i < r.last; i += PIECE) { const pts = road.slice(i, Math.min(r.last, i + PIECE) + 1); out.push({ pts, box: boxOf(pts), number: townAt((i + 32) * STEP)?.city ? null : numberAt(i * STEP), half: halfWidth(Math.min(r.last, i + PIECE / 2) * STEP), thin: narrow(Math.min(r.last, i + PIECE / 2) * STEP) > 0.5 }); } return out; });
const lineOf = o => ({ pts: o.pts, box: boxOf(o.pts), half: o.half, name: o.name, avenue: o.half > 3.2 && o.street, town: !!o.street });
const LANES = [...SIDES, ...STREETS].map(lineOf);
const AREAS = TOWNS.filter(t => t.size > 1).map(t => { const pts = []; for (let s = t.from; s < t.to; s += STEP * 4) { const p = road[Math.round(s / STEP)]; if (p) pts.push(p); } return { pts, box: boxOf(pts), half: halfWidth(t.s) + (t.city ? 118 : 84) }; }).filter(a => a.pts.length > 1);
const QUARTERS = GRIDS.flatMap(g => (g.quarters || []).map(q => ({ name: q.name + ' MAH.', ...(({ x, z }) => ({ x, z }))(point((q.from + q.to) / 2, g.side * (halfWidth((q.from + q.to) / 2) + 70))) })));
// Houses by squares of 200 m
const SQUARE = 200, houses = new Map();
for (const kind of ['flats', 'house', 'mosque', ...Object.keys(LANDMARKS)]) for (const o of every(kind)) {
  const k = Math.floor(o.x / SQUARE) + ',' + Math.floor(o.z / SQUARE);
  if (!houses.has(k)) houses.set(k, []);
  houses.get(k).push(o);
}
export const SIGHTS = Object.keys(LANDMARKS).flatMap(k => every(k).map(o => ({ name: LANDMARKS[k], x: o.x, z: o.z })));

// c already has (0, 0) in the middle of the picture, turned as wanted; r is how far it reaches, both ways; s metres to a unit; (cx, cz) is in the middle
export function drawMap(c, cx, cz, s, rx, ry = rx) {
  const X = x => (x - cx) / s, Z = z => (z - cz) / s, near = (b, m = 0) => b[2] + m > cx - rx * s && b[0] - m < cx + rx * s && b[3] + m > cz - ry * s && b[1] - m < cz + ry * s;
  c.fillStyle = '#70a4c4'; c.fillRect(-rx, -ry, rx * 2, ry * 2);
  c.imageSmoothingEnabled = true;
  c.drawImage(landPicture(), X(LAND_BOX.x) - LAND_CELL / 2 / s, Z(LAND_BOX.z) - LAND_CELL / 2 / s, LAND_BOX.w / s, LAND_BOX.h / s);
  if (s < 14) { c.fillStyle = `rgba(206,204,170,${0.8 * (1 - s / 14)})`; c.fillRect(-rx, -ry, rx * 2, ry * 2); } // close by, the coarse relief steps back
  c.lineJoin = 'round';
  const stride = s > 40 ? 16 : s > 12 ? 4 : s > 5 ? 2 : 1;
  const trace = pts => { for (let i = 0; i < pts.length; i += stride) { if (i) c.lineTo(X(pts[i].x), Z(pts[i].z)); else c.moveTo(X(pts[0].x), Z(pts[0].z)); } const e = pts.at(-1); c.lineTo(X(e.x), Z(e.z)); };
  const stroke = (list, width, colour, cap = 'round') => { c.strokeStyle = colour; c.lineCap = cap; const by = new Map(); for (const l of list) { const w = width(l); if (!by.has(w)) by.set(w, []); by.get(w).push(l); } for (const [w, all] of by) { c.lineWidth = w; c.beginPath(); for (const l of all) trace(l.pts); c.stroke(); } };

  if (s < 70) stroke(AREAS.filter(a => near(a.box, a.half)), a => 2 * a.half / s, TOWN);
  if (s < 16) for (const p of PARKS) { if (!near([p.x, p.z, p.x, p.z], p.r)) continue; c.fillStyle = PARK; c.beginPath(); c.arc(X(p.x), Z(p.z), (p.r - 4) / s, 0, 7); c.fill(); }
  if (s < 6) for (let i = Math.floor((cx - rx * s) / SQUARE) - 1; i <= (cx + rx * s) / SQUARE; i++) for (let j = Math.floor((cz - ry * s) / SQUARE) - 1; j <= (cz + ry * s) / SQUARE; j++) for (const o of houses.get(i + ',' + j) || []) {
    const a = Math.cos(o.h), b = Math.sin(o.h), w = o.w / 2, d = o.d / 2;
    c.beginPath();
    for (const [u, v] of [[-w, -d], [w, -d], [w, d], [-w, d]]) c.lineTo(X(o.x + a * u - b * v), Z(o.z + b * u + a * v));
    c.closePath(); c.fillStyle = o.kind === 'mosque' ? '#5fa8a0' : LANDMARKS[o.kind] ? '#c98a5a' : BLOCK; c.fill();
    if (s < 2.5) { c.strokeStyle = EDGE; c.lineWidth = 0.35; c.stroke(); }
  }
  const lanes = LANES.filter(l => (l.town ? s < 16 : s < 60) && near(l.box, 10)), roads = MAINS.filter(l => near(l.box, 20));
  const lane = l => Math.max(l.avenue ? 1.3 : l.town ? 0.8 : 0.9, 2 * l.half / s), main = l => Math.max(l.thin ? 1.3 : 2, 2 * l.half / s), rim = Math.min(1.2, 0.5 + 2 / s);
  if (s < 9) stroke(lanes, l => lane(l) + rim, CASE);
  stroke(lanes.filter(l => !l.avenue), lane, STREET); stroke(lanes.filter(l => l.avenue), lane, AVENUE);
  stroke(roads, l => main(l) + rim, RIM);
  stroke(roads.filter(l => l.thin), main, COUNTRY); stroke(roads.filter(l => !l.thin), main, MAIN);
  if (s < 5) for (const j of JUNCTIONS) { const p = road[Math.round(j.s / STEP)]; if (near([p.x, p.z, p.x, p.z])) { c.fillStyle = '#20283c'; c.beginPath(); c.arc(X(p.x), Z(p.z), 1.7, 0, 7); c.fill(); c.fillStyle = '#4be06a'; c.beginPath(); c.arc(X(p.x), Z(p.z), 0.9, 0, 7); c.fill(); } }
}

// What can be named in this picture: call(name, x, y, kind, angle), positions from the middle
export function mapNames(cx, cz, s, rx, ry, call) {
  const inside = p => Math.abs(p.x - cx) < rx * s && Math.abs(p.z - cz) < ry * s, at = p => [(p.x - cx) / s, (p.z - cz) / s];
  if (s < 50) for (const b of BAYS) { const p = point(b.s, b.side * (halfWidth(b.s) + 12)); if (inside(p)) call(b.name, ...at(p), b.kind === 'fuel' ? 'fuel' : 'rest', 0); }
  if (s < 30) for (const p of SIGHTS) if (inside(p)) call(p.name, ...at(p), 'sight', 0);
  if (s < 9) for (const q of QUARTERS) if (inside(q)) call(q.name, ...at(q), 'quarter', 0);
  if (s < 2.6) for (const l of LANES) if (l.town) { const i = l.pts.length >> 1, p = l.pts[i]; if (p.m * 2 / s < l.name.length * 4.6 || !inside(p)) continue; let a = Math.atan2(p.dz, p.dx); if (Math.cos(a) < 0) a += Math.PI; call(l.name, ...at(p), 'street', a); }
  if (s < 90) for (const l of MAINS) { const p = l.pts[l.pts.length >> 1]; if (l.number && inside(p)) call(l.number, ...at(p), 'number', 0); }
}
