// Turns the world into triangles: land near and far, the road, and everything beside it.
import { T } from './textures.js';
import { box, quad } from './models.js';
import { boardMesh, local, shopSign, signMesh, signalMesh } from './signs.js';
import { turnedNormal } from './body.js';
import { vehicle } from './fleet.js';
import { SIGHTS } from './mapdata.js';
import { ENDS, FLARES, PARKS, spanAt, WALK, blankAt, pavedAt, sideAt, CELL, CHUNK, DROP, N, RAIL, RAILS, RISE, SIDES, BAY, SKIRT, STEP, bayAt, chunkKey, columns, corner, halfWidth, lush, narrow, noise, objects, openAt, point, poleAt, project, regionAt, road, runOf, townAt, urban, water, worn } from './world.js';

const mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), clamp01 = v => Math.max(0, Math.min(1, v));
const SUN = [-0.5, 0.74, 0.45];

// ---------- Land ----------
const CROPS = [[0.62, 0.6, 0.3], [0.42, 0.52, 0.24], [0.74, 0.64, 0.36], [0.5, 0.38, 0.25], [0.36, 0.47, 0.22]];
const SUNFLOWER = [0.93, 0.76, 0.2], LAVENDER = [0.52, 0.42, 0.68], ROSE = [0.78, 0.5, 0.56], POPPY = [0.84, 0.78, 0.86], LILAC = [0.7, 0.56, 0.74], WHEAT = [[0.84, 0.72, 0.38], [0.78, 0.65, 0.34], [0.4, 0.54, 0.24], [0.86, 0.76, 0.46], [0.6, 0.47, 0.32]], WATER = [0.24, 0.44, 0.56], TRAVERTINE = [0.95, 0.96, 0.95];
const SCRUB = [0.52, 0.52, 0.32], STEPPE = [0.72, 0.64, 0.4], ROCK = [0.6, 0.56, 0.5], PINE = [0.27, 0.36, 0.21], SNOW = [0.93, 0.95, 0.98], EARTH = [0.64, 0.52, 0.38];

// Between the houses: worn paving, trodden earth and a garden here and there
const townColour = (x, z) => { const k = noise(x / 23, z / 23), m = noise(x / 9 + 40, z / 9) * 0.03, c = k > 0.3 ? [0.47, 0.52, 0.35] : k < -0.25 ? [0.6, 0.55, 0.47] : [0.62, 0.6, 0.56]; return c.map(v => v + m); };

function landColour(x, y, z, steep) {
  if (water(x, z)) return WATER;
  const street = sideAt(x, z);
  if (street?.of.grid && PARKS.some(q => Math.hypot(q.x - x, q.z - z) < q.r)) return [0.36, 0.52, 0.24];
  const town = street?.of.grid ? 1 : urban(x, z);
  if (town > 0.5) return townColour(x, z);
  const white = Math.hypot(x - SIGHTS.pamukkale[0], z - SIGHTS.pamukkale[1]);
  if (white < 190 + noise(x / 40, z / 40) * 50) return TRAVERTINE;
  const up = y * RISE + noise(x / 60, z / 60) * 60;
  let c = up < 560 ? blend(SCRUB, STEPPE, clamp01((up - 380) / 250)) : blend(STEPPE, SCRUB, clamp01(noise(x / 90, z / 90) + 0.2) * 0.6);
  // Patchwork of fields on level ground
  if (steep < 0.16 && up < 1050) {
    const u = x * 0.93 + z * 0.37, v = z * 0.93 - x * 0.37, k = Math.abs(Math.floor(u / 58) * 7 + Math.floor(v / 37) * 13);
    if (noise(x / 210 + 7, z / 210) > -0.35) { const region = regionAt(x, z), n = k % 5; c = blend(region === 'rose' && n < 3 ? (n ? LAVENDER : ROSE) : region === 'sunflower' && n < 3 ? (n < 2 ? SUNFLOWER : WHEAT[n]) : region === 'poppy' && n % 3 === 0 ? (n ? LILAC : POPPY) : (region === 'wheat' ? WHEAT : CROPS)[n], c, 0.2); }
  }
  c = blend(c, [0.33, 0.45, 0.22], lush(x, z) * 0.6);
  if (up > 1000) c = blend(c, PINE, clamp01((up - 1000) / 300) * clamp01(noise(x / 120, z / 120) + 0.7));
  if (steep > 0.34) c = blend(c, up < 700 ? EARTH : ROCK, clamp01((steep - 0.34) * 3.2));
  if (up > 1950) c = blend(c, SNOW, clamp01((up - 1950) / 180));
  return c;
}

// step: grid corners per quad; 1 up close, 5 in the distance
export function landChunk(ci, cj, step) {
  const b = [], n = CHUNK / CELL, i0 = ci * n, j0 = cj * n, size = step * CELL, far = step > 1;
  const at = (i, j) => {
    const x = i * CELL, z = j * CELL, near = far && project(x, z);
    return [x, corner(i, j) - (far ? 0.6 : 0) - (near && Math.abs(near.lat) < 60 ? 2 : 0), z];
  };
  for (let i = i0; i < i0 + n; i += step) for (let j = j0; j < j0 + n; j += step) {
    const p = [at(i, j), at(i + step, j), at(i + step, j + step), at(i, j + step)];
    const gx = (p[1][1] + p[2][1] - p[0][1] - p[3][1]) / 2 / size, gz = (p[2][1] + p[3][1] - p[0][1] - p[1][1]) / 2 / size, l = Math.hypot(gx, 1, gz);
    const light = 0.5 + 0.62 * Math.max(0, (-gx * SUN[0] + SUN[1] - gz * SUN[2]) / l), c = landColour((i + step / 2) * CELL, p[0][1], (j + step / 2) * CELL, Math.hypot(gx, gz));
    quad(b, p, T.SOIL, c, far ? 5 : 2, far ? 5 : 2, 1, light);
  }
  // Curtains round the edge hide the seams between near and far land
  const c = blend(SCRUB, STEPPE, 0.5).map(v => v * 0.8), hem = (p, q) => quad(b, [[p[0], p[1] - 7, p[2]], [q[0], q[1] - 7, q[2]], q, p], T.SOIL, c, 2, 1);
  for (let k = 0; k < n; k += step) {
    hem(at(i0 + k, j0), at(i0 + k + step, j0)); hem(at(i0 + k, j0 + n), at(i0 + k + step, j0 + n));
    hem(at(i0, j0 + k), at(i0, j0 + k + step)); hem(at(i0 + n, j0 + k), at(i0 + n, j0 + k + step));
  }
  for (const o of objects(ci, cj)) if (!far || o.w) THINGS[o.kind](b, o, far);
  return b;
}

// ---------- Road ----------
export const SPAN = 40;  // road points per piece
export const pieces = Math.ceil((N - 1) / SPAN);
const VERGE = [0.5, 0.52, 0.3], KERB = [0.72, 0.71, 0.68], YELLOW = [0.95, 0.78, 0.3], WHITE = [1, 1, 1];

export function roadPiece(k) {
  const b = [], first = k * SPAN, last = Math.min(N - 1, first + SPAN);
  const at = (i, lat, lift = 0) => { const p = road[i]; return [p.x - p.dz * lat, p.y + p.lean * lat + lift, p.z + p.dx * lat]; };
  for (let i = first; i < last; i++) {
    if (!road[i] || !road[i + 1]) continue; // the gap between two roads
    const s = i * STEP, A = columns(s), B = columns(s + STEP), wa = halfWidth(s), wb = halfWidth(s + STEP), bad = worn(s), tile = bad ? T.WORN : T.ASPHALT, thin = narrow(s) > 0.5, v0 = i / 2;
    const tone = [1, 1, 1].map(() => 0.94 + noise(i / 9, 3) * 0.07), dash = i % 3 === 0;
    const strip = (a0, a1, b0, b1, t, c, y0 = 0, y1 = 0) => {
      const p = [at(i, a0, y0), at(i, a1, y1), at(i + 1, b1, y1), at(i + 1, b0, y0)], uv = [[a0 / 4, v0], [a1 / 4, v0], [b1 / 4, v0 + 1], [b0 / 4, v0 + 1]];
      for (const q of [0, 1, 2, 0, 2, 3]) b.push(...p[q], ...uv[q], t, ...c, 1);
    };
    const deck = spanAt(s);
    if (deck) { // the underside, and a girder along each edge
      const u = wa + SKIRT + 0.3, v = wb + SKIRT + 0.3, steel = [0.62, 0.65, 0.68];
      quad(b, [at(i, -u, -1.5), at(i, u, -1.5), at(i + 1, v, -1.5), at(i + 1, -v, -1.5)], T.WHITE, [0.36, 0.38, 0.4]);
      for (const e of [-1, 1]) { quad(b, [at(i, e * u, -1.5), at(i + 1, e * v, -1.5), at(i + 1, e * v, 0.25), at(i, e * u, 0.25)], T.WHITE, steel); for (const y of [0.7, 1.15]) quad(b, [at(i, e * u, y), at(i + 1, e * v, y), at(i + 1, e * v, y + 0.07), at(i, e * u, y + 0.07)], T.WHITE, steel); const p = at(i, e * u); box(b, p[0] - 0.05, p[1] + 0.1, p[2] - 0.05, p[0] + 0.05, p[1] + 1.2, p[2] + 0.05, steel); }
    }
    for (const e of [-1, 1]) {
      const col = (n, t, c) => { if (A[n] - A[n - 1] > 0.01 || B[n] - B[n - 1] > 0.01) strip(e * A[n - 1], e * A[n], e * B[n - 1], e * B[n], t, c); };
      if (A[0] > 0.4 && openAt(s)) strip(0, e * A[0], 0, e * B[0], T.ASPHALT, tone);
      else if (A[0] > 0.4) { strip(0, e * (A[0] - 0.22), 0, e * (B[0] - 0.22), deck ? T.STONE : T.SOIL, deck ? KERB : VERGE, 0.2, 0.13); strip(e * (A[0] - 0.22), e * A[0], e * (B[0] - 0.22), e * B[0], T.STONE, KERB, 0.13, 0.13); strip(e * A[0], e * A[0], e * B[0], e * B[0], T.STONE, KERB.map(v => v * 0.8), 0.13, 0); } else col(0, tile, tone);
      col(1, tile, tone);
      const open = !thin && openAt(s); col(2, thin && !dash || open ? tile : T.PAINT, open ? tone : thin ? dash ? WHITE : tone : YELLOW.map((v, q) => mix(v, 1, bad ? 0.2 : q * 0)));
      col(3, tile, tone); col(4, dash ? T.PAINT : tile, dash ? WHITE : tone); col(5, tile, tone);
      { const none = blankAt(i, e) || bad && noise(i / 3, 9) > -0.1; col(6, none ? tile : T.PAINT, none ? tone : WHITE); }
      col(7, tile, blankAt(i, e) ? tone : tone.map(v => v * 0.92));
      if (bayAt(s, e)) { // filling station or rest area, level with the road
        for (let q = 0; q < 4; q++) strip(e * (wa + BAY * q / 4), e * (wa + BAY * (q + 1) / 4), e * (wb + BAY * q / 4), e * (wb + BAY * (q + 1) / 4), T.ASPHALT, [1.12, 1.1, 1.06]);
        strip(e * (wa + BAY), e * (wa + BAY + 2), e * (wb + BAY), e * (wb + BAY + 2), T.SOIL, [0.66, 0.57, 0.42], 0, -0.4);
        if (!bayAt(s - STEP, e) || !bayAt(s + STEP, e)) { const j = bayAt(s - STEP, e) ? i + 1 : i, w = halfWidth(j * STEP); quad(b, [at(j, e * w, -0.45), at(j, e * (w + BAY), -0.45), at(j, e * (w + BAY)), at(j, e * w)], T.STONE, KERB); }
      } else if (pavedAt(s + 1, e)) {
        const L = KERB_HIGH, paves = (a, c, y0, y1, t, tint) => strip(e * (wa + a), e * (wa + c), e * (wb + a), e * (wb + c), t, tint, y0, y1);
        paves(0, 0, 0, L, T.STONE, KERB.map(v => v * 0.82)); paves(0, 0.22, L, L, T.STONE, KERB); paves(SKIRT, SKIRT + 0.3, L, deck ? L : -0.6, deck ? T.WHITE : T.SOIL, [0.5, 0.48, 0.44]);
        walk(b, at(i, e * (wa + 0.22), L), at(i, e * (wa + SKIRT), L), at(i + 1, e * (wb + SKIRT), L), at(i + 1, e * (wb + 0.22), L), i * STEP);
      } else strip(e * wa, e * (wa + SKIRT), e * wb, e * (wb + SKIRT), T.SOIL, townAt(s) ? [0.66, 0.64, 0.6] : [0.66, 0.57, 0.42], 0, -DROP);
    }
  }
  for (let i = first; i < last; i += 1) if (i % 7 === 0 && road[i] && !townAt(i * STEP)) for (const e of [-1, 1]) if (!blankAt(i, e) && !blankAt(i - 1, e) && !bayAt(i * STEP, e) && !RAILS.some(([f, t, k]) => k === e && i >= f - 1 && i <= t + 1)) edgePost(b, at(i, e * (halfWidth(i * STEP) + 0.7), -0.1), road[i].dx, road[i].dz);
  // The planted strip ends in a round nose on both sides of an opening
  for (let i = Math.max(first, 1); i < last; i++) for (const e of [-1, 1]) {
    const s = i * STEP, j = e > 0 ? i : i + 1, W = columns(j * STEP)[0];
    if (W < 0.8 || !openAt(s) || openAt(s - e * STEP) || !road[j]) continue;
    const p = road[j], ring = Array.from({ length: 9 }, (_, n) => { const a = n / 8 * Math.PI, f = Math.sin(a) * W * e; return (lat, y) => { const q = Math.cos(a) * W * lat, g = f * lat; return [p.x - p.dz * q + p.dx * g, p.y + p.grade * g + y, p.z + p.dx * q + p.dz * g]; }; });
    for (let n = 0; n < 8; n++) {
      const [a, c] = e > 0 ? [ring[n], ring[n + 1]] : [ring[n + 1], ring[n]], top = 1 - 0.22 / W;
      quad(b, [a(0, 0.2), a(0, 0.2), a(top, 0.13), c(top, 0.13)], T.SOIL, VERGE); quad(b, [a(top, 0.13), a(1, 0.13), c(1, 0.13), c(top, 0.13)], T.STONE, KERB); quad(b, [a(1, 0.13), a(1, 0), c(1, 0), c(1, 0.13)], T.STONE, KERB.map(v => v * 0.8));
    }
  }
  // Rounded corners with their edge line, and the bank below them
  for (const { s, grid, street } of FLARES) if (s >= first * STEP && s < last * STEP) {
    if (street) { bend(b, grid, WALK, SKIRT); continue; }
    const v = (p, y = 0) => [p.x, p.y + y, p.z], tone = [0.96, 0.96, 0.96], curve = grid.map(q => q.at(-1)), town = townAt(s) ? [0.66, 0.64, 0.6] : [0.66, 0.57, 0.42];
    const both = (p, t, c, w = 1, h = 1) => quad(b, p, t, c, w, h);
    for (let i = 1; i < grid.length; i++) {
      for (let j = 1; j < grid[i].length; j++) both([v(grid[i - 1][j - 1]), v(grid[i][j - 1]), v(grid[i][j]), v(grid[i - 1][j])], T.ASPHALT, tone, 0.4, 0.4);
    }
    // Away from the corner is out
    const at = i => { const a = curve[Math.max(0, i - 1)], c = curve[Math.min(curve.length - 1, i + 1)], l = Math.hypot(c.x - a.x, c.z - a.z) || 1; let nx = -(c.z - a.z) / l, nz = (c.x - a.x) / l; if (nx * (curve[i].x - grid[0][0].x) + nz * (curve[i].z - grid[0][0].z) < 0) { nx = -nx; nz = -nz; } return (d, y) => [curve[i].x + nx * d, curve[i].y + y, curve[i].z + nz * d]; };
    for (let i = 1; i < curve.length; i++) { const p = at(i - 1), q = at(i); both([p(-0.55, 0.015), q(-0.55, 0.015), q(-0.4, 0.015), p(-0.4, 0.015)], T.PAINT, WHITE); both([p(0, 0), q(0, 0), q(1.6, -0.45), p(1.6, -0.45)], T.SOIL, town); }
  }
  // Stop line at the mouth, and tarmac under the seam between the two roads
  for (const l of ENDS) if (l.s >= first * STEP && l.s < last * STEP) {
    const on = (d, lat, y) => { const p = l.at(d, lat); return [p.x, p.y + y, p.z]; }, k = -l.out, w = halfWidth(l.end);
    quad(b, [on(2.4, k * 0.25, 0.015), on(2.4, k * (w - 0.9), 0.015), on(2.9, k * (w - 0.9), 0.015), on(2.9, k * 0.25, 0.015)], T.PAINT, WHITE);
    for (let i = 1; i < l.grid.length; i++) for (let j = 1; j < 3; j++) quad(b, [l.grid[i - 1][j - 1], l.grid[i][j - 1], l.grid[i][j], l.grid[i - 1][j]].map(p => [p.x, p.y, p.z]), T.ASPHALT, [0.96, 0.96, 0.96]);
    const M = halfWidth(l.s); for (let u = -w - 1; u < w + 0.99; u += (w + 1) / 4) { const m = (a, lat) => { const p = point(l.s + a, l.side * lat); return [p.x, p.y - 0.012, p.z]; }; quad(b, [m(u, M - 0.3), m(u + (w + 1) / 4, M - 0.3), m(u + (w + 1) / 4, M + 0.6), m(u, M + 0.6)], T.ASPHALT, [0.96, 0.96, 0.96]); }
  }
  for (const [from, to, side] of RAILS) for (let i = Math.max(from, first); i < Math.min(to, last); i++) {
    const a = side * (halfWidth(i * STEP) + RAIL), p = at(i, a), q = at(i + 1, a), up = (v, y) => [v[0], v[1] + y, v[2]];
    quad(b, [up(p, 0.48), up(q, 0.48), up(q, 0.64), up(p, 0.64)], T.WHITE, [0.66, 0.68, 0.7]);
    quad(b, [up(p, 0.64), up(q, 0.64), up(q, 0.78), up(p, 0.78)], T.WHITE, [0.82, 0.84, 0.86]);
    box(b, p[0] - 0.05, p[1] - 0.3, p[2] - 0.05, p[0] + 0.05, p[1] + 0.72, p[2] + 0.05, [0.5, 0.51, 0.53]);
    if (i % 5 === 0) box(b, p[0] - 0.06, p[1] + 0.78, p[2] - 0.06, p[0] + 0.06, p[1] + 0.9, p[2] + 0.06, [1, 0.3, 0.15], T.GLOW);
  }
  return b;
}

// Arrows painted in the lanes of one direction, the tips at s; ways: the turns there are
function laneArrows(b, s, dir, ways) {
  const thin = narrow(s) > 0.5, lanes = thin ? [[1.78, ways]] : [[4.35, ways.filter(w => w === 'left')], [7.9, ways.filter(w => w === 'right')]], y = 0.028;
  for (const [mid, turns] of lanes) {
    const at = (u, v) => { const p = point(s - dir * v, dir * (mid + u)); return [p.x, p.y + y, p.z]; }, bar = (u0, v0, u1, v1, w) => { const l = Math.hypot(u1 - u0, v1 - v0), a = -(v1 - v0) / l * w / 2, c = (u1 - u0) / l * w / 2; quad(b, [at(u0 - a, v0 - c), at(u1 - a, v1 - c), at(u1 + a, v1 + c), at(u0 + a, v0 + c)], T.PAINT, WHITE); };
    bar(0, 1.4, 0, 4.2, 0.17); quad(b, [at(-0.36, 1.5), at(0.36, 1.5), at(0, 0), at(0, 0)], T.PAINT, WHITE);
    for (const w of turns) { const d = w === 'left' ? -1 : 1; bar(0, 3.1, d * 0.62, 2.3, 0.15); quad(b, [at(d * 0.5, 2.75), at(d * 0.72, 1.55), at(d * 1.2, 2.2), at(d * 1.2, 2.2)], T.PAINT, WHITE); }
  }
}
// White posts with a red eye along the open road
function edgePost(b, p, dx, dz) {
  const at = (u, y, v) => [p[0] + dz * -u + dx * v, p[1] + y, p[2] + dx * u + dz * v];
  for (const e of [-1, 1]) { const f = (y0, y1, c, t, l) => quad(b, e > 0 ? [at(0.06, y0, l), at(-0.06, y0, l), at(-0.06, y1, l), at(0.06, y1, l)] : [at(-0.06, y0, -l), at(0.06, y0, -l), at(0.06, y1, -l), at(-0.06, y1, -l)], t, c); f(-0.5, 0.95, [0.94, 0.94, 0.92], T.REFLEX, 0.04); f(0.62, 0.86, [0.1, 0.1, 0.11], T.WHITE, 0.055); f(0.68, 0.8, [0.95, 0.25, 0.14], T.REFLEX, 0.07); }
}
const KERB_HIGH = 0.13;
// Paving stones between four corners, s metres along: in from the kerb first
function walk(b, p, q, r, t, s) {
  const w = Math.hypot(q[0] - p[0], q[2] - p[2]) / 2, l = Math.hypot(t[0] - p[0], t[2] - p[2]) / 2, v = s / 2 % 1, uv = [[0, v], [w, v], [w, v + l], [0, v + l]], e = [p, q, r, t];
  for (const n of [0, 1, 2, 0, 2, 3]) b.push(...e[n], ...uv[n], T.PAVE, 1, 1, 1, 1);
}
// Rounded corner of two streets: tarmac, kerb, and the pavement round it, w0 wide at its first end and w1 at the other
function bend(b, grid, w0, w1) {
  const v = p => [p.x, p.y, p.z], curve = grid.map(q => q.at(-1)), n = curve.length;
  for (let i = 1; i < n; i++) for (let j = 1; j < grid[i].length; j++) quad(b, [v(grid[i - 1][j - 1]), v(grid[i][j - 1]), v(grid[i][j]), v(grid[i - 1][j])], T.ASPHALT, [0.96, 0.96, 0.96], 0.4, 0.4);
  const o = grid[0][0], norm = curve.map((c, i) => { const p = curve[Math.max(0, i - 1)], q = curve[Math.min(n - 1, i + 1)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, x = -(q.z - p.z) / l, z = (q.x - p.x) / l, k = x * (c.x - o.x) + z * (c.z - o.z) < 0 ? -1 : 1; return [x * k, z * k]; });
  for (const [e, m] of [[0, 1], [n - 1, n - 2]]) { const x = 2 * norm[e][0] - norm[m][0], z = 2 * norm[e][1] - norm[m][1], l = Math.hypot(x, z) || 1; norm[e] = [x / l, z / l]; }
  const at = (i, d, y) => [curve[i].x + norm[i][0] * d, curve[i].y + y, curve[i].z + norm[i][1] * d], L = KERB_HIGH;
  for (let i = 1; i < n; i++) {
    const a = mix(w0, w1, (i - 1) / (n - 1)), c = mix(w0, w1, i / (n - 1));
    quad(b, [at(i - 1, 0, 0), at(i, 0, 0), at(i, 0, L), at(i - 1, 0, L)], T.STONE, KERB.map(q => q * 0.82)); quad(b, [at(i - 1, 0, L), at(i, 0, L), at(i, 0.22, L), at(i - 1, 0.22, L)], T.STONE, KERB);
    walk(b, at(i - 1, 0.22, L), at(i - 1, a, L), at(i, c, L), at(i, 0.22, L), i); quad(b, [at(i - 1, a, L), at(i, c, L), at(i, c + 0.3, -0.6), at(i - 1, a + 0.3, -0.6)], T.SOIL, [0.5, 0.48, 0.44]);
  }
}
// Streets of a town: tarmac with pavements, open where another street joins
function townStreet(o) {
  const b = [], { pts, half, knots, side } = o, long = pts.at(-1).m, L = KERB_HIGH, avenue = half > 3.5, column = !!o.corners;
  const at = (m, lat, y) => { let i = 1; while (i < pts.length - 1 && pts[i].m < m) i++; const p = pts[i - 1], q = pts[i], t = (m - p.m) / (q.m - p.m), c = Math.max(0, Math.min(1, t)), dx = mix(p.dx, q.dx, c), dz = mix(p.dz, q.dz, c); return [mix(p.x, q.x, t) - dz * lat, mix(p.y, q.y, c) + y, mix(p.z, q.z, t) + dx * lat]; };
  const ribbon = (m0, m1, u, v, y0, y1, t, c, uw = 1, uh = 1) => quad(b, [at(m0, u, y0), at(m0, v, y1), at(m1, v, y1), at(m1, u, y0)], t, c, uw, uh);
  for (let i = 1; i < pts.length; i++) {
    const y = column ? 0.012 : 0, w = half / 2;
    for (const [u, v] of [[-half, 0], [0, half]]) ribbon(pts[i - 1].m, pts[i].m, u, v, y, y, T.ASPHALT, avenue ? [0.96, 0.96, 0.96] : [1.04, 1.02, 0.98], w, 2);
  }
  const near = (m, r) => knots.some(k => Math.abs(k.m - m) < k.half + r), from = column ? (o.light ? 8.4 : 5.3) : 0;
  if (avenue) for (let m = from + (o.light ? 6 : 2); m < long - 3; m += 5) if (!near(m + 1, 3)) ribbon(m, m + 2.4, -0.06, 0.06, 0.02, 0.02, T.PAINT, WHITE);
  // A crossing for pedestrians at the main road, the line to stop at, and smaller crossings at the avenues
  const zebra = (m, w = 2.4) => { for (let u = -half + 0.35; u < half - 0.4; u += 0.95) ribbon(m, m + w, u, u + 0.5, 0.022, 0.022, T.PAINT, WHITE); };
  if (column) { zebra(5.6); ribbon(8.7, 9.05, side > 0 ? 0.15 : 0.15, half - 0.25, 0.022, 0.022, T.PAINT, WHITE); }
  else for (const k of knots) if (k.col.light && !k.ends) for (const e of [-1, 1]) zebra(k.m + e * (k.half + 1.5) - (e < 0 ? 2.4 : 0));
  for (const e of [-1, 1]) {
    const joins = k => k.sides[(column ? -1 : 1) * e * side > 0 ? 1 : 0];
    let m = column ? from : knots[0] ? -knots[0].half : 0;
    const spans = [];
    for (const k of knots) if (joins(k)) { if (k.m - k.half - 4 > m) spans.push([m, k.m - k.half - 4]); m = k.m + k.half + 4; }
    const end = column ? long : long + (knots.at(-1)?.half || 0);
    if (end > m) spans.push([m, end]);
    for (const [a, c] of spans) {
      const n = Math.max(1, Math.round((c - a) / 4));
      for (let i = 0; i < n; i++) {
        const p = mix(a, c, i / n), q = mix(a, c, (i + 1) / n), h = e * half, w = e * (half + WALK), k = e * (half + 0.22);
        ribbon(p, q, h, h, 0, L, T.STONE, KERB.map(v => v * 0.82)); ribbon(p, q, h, k, L, L, T.STONE, KERB); ribbon(p, q, w, w + e * 0.3, L, -0.6, T.SOIL, [0.5, 0.48, 0.44]);
        walk(b, at(p, k, L), at(p, w, L), at(q, w, L), at(q, k, L), p);
      }
    }
  }
  // Where it simply ends
  if (column && !knots.some(k => k.ends)) { quad(b, [at(long, -half - WALK, L), at(long, half + WALK, L), at(long + 1.2, half + WALK, L), at(long + 1.2, -half - WALK, L)], T.PAVE, WHITE, 3, 1); quad(b, [at(long, -half, 0), at(long, half, 0), at(long, half, L), at(long, -half, L)], T.STONE, KERB); }
  for (const c of o.corners || []) bend(b, c.grid, WALK, WALK);
  return b;
}
// One lane of old tarmac without any paint
export function sideRoad(o) {
  if (o.grid) return townStreet(o);
  const { pts, half, street } = o, b = [];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], at = (o, lat, y) => [o.x - o.dz * lat, o.y + y, o.z + o.dx * lat];
    const strip = (u, v, y0, y1, t, c) => { const e = [at(p, u, y0), at(p, v, y1), at(q, v, y1), at(q, u, y0)], uv = [[u / 4, i / 2], [v / 4, i / 2], [v / 4, i / 2 + 0.5], [u / 4, i / 2 + 0.5]]; for (const n of [0, 1, 2, 0, 2, 3]) b.push(...e[n], ...uv[n], t, ...c, 1); };
    strip(-half, half, 0.01, 0.01, street ? T.ASPHALT : T.WORN, [0.92, 0.9, 0.86]);
    if (street && i > 3 && i % 3) strip(-0.07, 0.07, 0.03, 0.03, T.PAINT, WHITE);
    for (const e of [-1, 1]) strip(e * half, e * (half + 1.5), 0, -0.4, T.SOIL, street ? [0.66, 0.64, 0.6] : [0.66, 0.57, 0.42]);
  }
  return b;
}

// ---------- Things beside the road ----------
// Works in the thing's own axes: u along its width, v along its depth
const face = (b, p, tile, c, w, h) => {
  const nx = p[1][2] - p[0][2], nz = p[0][0] - p[1][0], l = Math.hypot(nx, nz) || 1;
  quad(b, p, tile, c, w, h, 1, 0.8 + 0.2 * (-nx * SUN[0] - nz * SUN[2]) / l);
};
function block(b, o, w, d, y0, y1, tile, c, u, v, ox = 0, oz = 0) {
  const at = local(o), W = w / 2, D = d / 2, k = [[-W, D], [W, D], [W, -D], [-W, -D]].map(([p, q]) => [p + ox, q + oz]);
  k.forEach((p, i) => { const q = k[(i + 1) % 4], n = Math.max(1, Math.round((i % 2 ? d : w) / u)); face(b, [at(p[0], y0, p[1]), at(q[0], y0, q[1]), at(q[0], y1, q[1]), at(p[0], y1, p[1])], tile, c, n, (y1 - y0) / v); });
  return at;
}
function hipped(b, o, w, d, y, rise, over = 0.5) {
  const at = local(o), W = w / 2 + over, D = d / 2 + over, r = Math.max(0, W - D), c = [1, 1, 1];
  face(b, [at(-W, y, D), at(W, y, D), at(r, y + rise, 0), at(-r, y + rise, 0)], T.ROOF, c, w / 3, 2);
  face(b, [at(W, y, -D), at(-W, y, -D), at(-r, y + rise, 0), at(r, y + rise, 0)], T.ROOF, c, w / 3, 2);
  face(b, [at(W, y, D), at(W, y, -D), at(r, y + rise, 0), at(r, y + rise, 0)], T.ROOF, c, d / 3, 2);
  face(b, [at(-W, y, -D), at(-W, y, D), at(-r, y + rise, 0), at(-r, y + rise, 0)], T.ROOF, c, d / 3, 2);
}
// Round body from rings of [radius, height]
function turned(b, o, rings, n, tile, c, ox = 0, oz = 0) {
  const at = local(o), p = ([r, y], k) => at(ox + Math.cos(k / n * 6.2832) * r, y, oz + Math.sin(k / n * 6.2832) * r);
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) face(b, [p(rings[i - 1], k + 1), p(rings[i - 1], k), p(rings[i], k), p(rings[i], k + 1)], tile, c, 1, 1);
}
// Heights and colours of a bridge: the deck at its middle, the tops of the towers, half the way between them
function bridgeOf(q) { const mid = (q.from + q.to) / 2, small = q.kind === 'bosphorus'; return { mid, half: small ? 54 : 101, deck: point(mid, 0).y, top: small ? 55 : 88, colour: small ? [0.66, 0.68, 0.7] : [0.78, 0.13, 0.12] }; }
const SINK = 2.5;  // foundations reach down where the ground falls away

function orchard(b, o, fruit) { const k = o.size; turned(b, o, [[0.17 * k, -1], [0.14 * k, 1.3 * k]], 4, T.BARK, [0.48, 0.38, 0.3]); turned(b, o, [[0.7 * k, 1 * k], [1.7 * k, 1.9 * k], [1.5 * k, 2.9 * k], [0, 3.7 * k]], 6, T.LEAF, [0.34, 0.52, 0.22]); for (let i = 0; i < 5; i++) { const a = i * 1.26 + o.h; block(b, o, 0.22, 0.22, (1.7 + i % 3 * 0.4) * k, (1.7 + i % 3 * 0.4) * k + 0.22, T.WHITE, fruit, 4, 4, Math.cos(a) * 1.62 * k, Math.sin(a) * 1.62 * k); } }

const SIGNS = [[0.78, 0.12, 0.1], [0.08, 0.3, 0.6], [0.1, 0.42, 0.26], [0.12, 0.12, 0.14], [0.9, 0.62, 0.1], [0.45, 0.2, 0.42], [0.92, 0.92, 0.9]];
// A town house in a row: shops below, balconies above, blank side walls
function townHouse(b, o, far) {
  const at = local(o), W = o.w / 2, D = o.d / 2, foot = o.shop ? 3.8 : 0.9, top = foot + 3.1 * (o.floors - (o.shop ? 1 : 0)), r = k => Math.abs(Math.sin(o.seed * 12.9 + k * 78.2) * 43758.5) % 1, dim = o.paint.map(v => v * 0.86);
  const wall = (x0, x1, y0, y1, v, tile, c, w, h) => face(b, v > 0 ? [at(x0, y0, v), at(x1, y0, v), at(x1, y1, v), at(x0, y1, v)] : [at(x1, y0, v), at(x0, y0, v), at(x0, y1, v), at(x1, y1, v)], tile, c, w, h);
  const n = Math.max(1, Math.round(o.w / 8)), tile = o.office ? T.OFFICE : T.FLATS;
  wall(-W, W, foot, top, D, tile, o.paint, n, (top - foot) / 6.2); wall(-W, W, 0, top, -D, T.FLATS, o.paint, n, top / 6.2);
  for (const e of [-1, 1]) face(b, e > 0 ? [at(W, -SINK, D), at(W, -SINK, -D), at(W, top, -D), at(W, top, D)] : [at(-W, -SINK, -D), at(-W, -SINK, D), at(-W, top, D), at(-W, top, -D)], T.BRICKS, dim, 2, top / 6);
  wall(-W, W, -SINK, 0, -D, T.WHITE, [0.55, 0.54, 0.52], 1, 1); wall(-W, W, -SINK, 0.3, D, T.WHITE, [0.5, 0.49, 0.47], 1, 1);
  if (o.shop) wall(-W, W, 0.3, foot, D, T.SHOP, [1, 1, 1], Math.max(2, Math.round(o.w / 5)), 1);
  else wall(-W, W, 0.3, foot, D, T.STONE, dim, o.w / 3, 0.3);
  if (o.roof && !o.office) hipped(b, o, o.w, o.d, top, 2.1, 0.4);
  else {
    quad(b, [at(-W, top - 0.02, D), at(W, top - 0.02, D), at(W, top - 0.02, -D), at(-W, top - 0.02, -D)], T.SOIL, [0.66, 0.64, 0.62], 3, 3);
    for (const v of [D - 0.12, -D + 0.12]) block(b, o, o.w, 0.24, top - 0.1, top + 0.8, T.WHITE, dim, 9, 9, 0, v);
    block(b, o, 3.2, 3.2, top, top + 2.4, T.WHITE, dim, 9, 9, (r(1) - 0.5) * (o.w - 5), -1.5);
  }
  if (far) return;
  // Balconies one above the other, open or glazed
  if (!o.office) for (const u of o.w > 13 ? [-W * 0.52, W * 0.52] : [(r(2) - 0.5) * W * 0.6]) {
    const glazed = r(3 + u) < 0.35, w = 1.7, rail = glazed ? T.WHITE : r(4) < 0.5 ? T.VENT : T.WHITE, c = glazed || rail === T.VENT ? [0.86, 0.86, 0.85] : dim;
    for (let y = foot + (o.shop ? 0.05 : 3.1); y < top - 2; y += 3.1) {
      const v = D + 1.15, box = (y0, y1, t, q, k = 1) => { wall(u - w, u + w, y0, y1, v, t, q, k, k); face(b, [at(u + w, y0, v), at(u + w, y0, D), at(u + w, y1, D), at(u + w, y1, v)], t, q, 1, 1); face(b, [at(u - w, y0, D), at(u - w, y0, v), at(u - w, y1, v), at(u - w, y1, D)], t, q, 1, 1); };
      box(y - 0.16, y, T.WHITE, dim); box(y, y + 0.95, rail, c, rail === T.VENT ? 2 : 1); if (glazed) box(y + 0.95, y + 2.7, T.GLASS, [1.3, 1.35, 1.4], 2);
      quad(b, [at(u - w, y - 0.16, D), at(u + w, y - 0.16, D), at(u + w, y - 0.16, v), at(u - w, y - 0.16, v)], T.WHITE, dim.map(q => q * 0.7)); quad(b, [at(u - w, y + (glazed ? 2.7 : 0), v), at(u + w, y + (glazed ? 2.7 : 0), v), at(u + w, y + (glazed ? 2.7 : 0), D), at(u - w, y + (glazed ? 2.7 : 0), D)], T.WHITE, dim);
    }
  }
  if (o.shop) {
    const two = o.w > 12.5, w = two ? W : o.w;
    o.shop.slice(0, two ? 2 : 1).forEach((name, i) => {
      const u = two ? (i ? W / 2 : -W / 2) : 0, c = SIGNS[Math.floor(r(6 + i) * SIGNS.length)];
      shopSign(b, o, name, u, 2.95, D + 0.12, w - 0.5, 0.75, c, c[0] > 0.88 ? [0.12, 0.12, 0.14] : undefined);
      if (r(8 + i) < 0.45) quad(b, [at(u - w / 2 + 0.4, 2.5, D + 1.4), at(u + w / 2 - 0.4, 2.5, D + 1.4), at(u + w / 2 - 0.4, 2.95, D + 0.1), at(u - w / 2 + 0.4, 2.95, D + 0.1)], T.CLOTH, c, 6, 1);
    });
  } else { quad(b, [at(-0.7, 0.05, D + 0.02), at(0.7, 0.05, D + 0.02), at(0.7, 2.3, D + 0.02), at(-0.7, 2.3, D + 0.02)], T.WHITE, [0.24, 0.2, 0.18]); wall(-1.1, 1.1, 2.35, 2.5, D + 0.5, T.WHITE, dim, 1, 1); }
  if (!o.roof) { // water heaters and a dish
    for (let k = 0; k < 2; k++) { const u = -W * 0.5 + k * W * 0.9; quad(b, [at(u - 1, top + 0.5, 2.8), at(u + 1, top + 0.5, 2.8), at(u + 1, top + 1.8, 1.5), at(u - 1, top + 1.8, 1.5)], T.WHITE, [0.12, 0.16, 0.26]); block(b, o, 1.7, 0.6, top + 1.7, top + 2.3, T.WHITE, [0.9, 0.9, 0.92], 4, 4, u, 1.2); }
  }
}

const THINGS = {
  car() {}, // drawn one by one, as the traffic is
  fountain(b, o) { const at = local(o); turned(b, o, [[3.2, -1], [3.2, 0.6], [2.8, 0.6], [2.8, 0.35]], 12, T.STONE, [0.88, 0.86, 0.8]); turned(b, o, [[2.8, 0.42], [0, 0.44]], 12, T.WHITE, [0.4, 0.64, 0.72]); turned(b, o, [[0.35, 0], [0.25, 1.4], [1.1, 1.8], [0, 1.85]], 8, T.STONE, [0.9, 0.88, 0.83]); },
  bench(b, o) { block(b, o, 1.8, 0.5, 0.38, 0.46, T.BARK, [0.62, 0.42, 0.24], 2, 2); block(b, o, 1.8, 0.08, 0.5, 0.95, T.BARK, [0.62, 0.42, 0.24], 2, 2, 0, -0.24); for (const u of [-0.75, 0.75]) block(b, o, 0.08, 0.45, -0.2, 0.4, T.WHITE, [0.2, 0.2, 0.22], 2, 2, u); const at = local(o); quad(b, [at(-0.9, 0.46, 0.25), at(0.9, 0.46, 0.25), at(0.9, 0.46, -0.25), at(-0.9, 0.46, -0.25)], T.BARK, [0.7, 0.48, 0.28]); },
  // Street tree with a tall trunk
  plane(b, o) { const k = o.size; turned(b, o, [[0.17 * k, -1], [0.12 * k, 2.6 * k]], 5, T.BARK, [0.6, 0.55, 0.46]); turned(b, o, [[0.5 * k, 2.3 * k], [1.75 * k, 3.3 * k], [1.9 * k, 4.5 * k], [1.2 * k, 5.7 * k], [0, 6.2 * k]], 7, T.LEAF, [0.38, 0.54, 0.26]); },
  flats(b, o, far) {
    if (o.town) { townHouse(b, o, far); return; }
    const top = 3.1 * o.floors;
    block(b, o, o.w, o.d, -SINK, 0, T.WHITE, [0.55, 0.54, 0.52], 8, 4);
    const at = block(b, o, o.w, o.d, 0, top, T.FLATS, o.paint, 8, 6.2);
    if (o.floors % 3) hipped(b, o, o.w, o.d, top, 2.2);
    else { quad(b, [at(-o.w / 2, top, o.d / 2), at(o.w / 2, top, o.d / 2), at(o.w / 2, top, -o.d / 2), at(-o.w / 2, top, -o.d / 2)], T.SOIL, [0.7, 0.68, 0.66], 3, 3); block(b, o, 3, 3, top, top + 2.2, T.WHITE, o.paint, 8, 6); }
    if (far) return;
    // Solar water heater on the roof
    quad(b, [at(-1.4, top + 1.4, 2.6), at(0.8, top + 1.4, 2.6), at(0.8, top + 2.8, 1.2), at(-1.4, top + 2.8, 1.2)], T.WHITE, [0.12, 0.16, 0.26]);
    block(b, o, 1.8, 0.6, top + 2.7, top + 3.3, T.WHITE, [0.9, 0.9, 0.92], 4, 4, -0.3, 0.9);
  },
  house(b, o) {
    const top = 3 * o.floors + 0.3;
    block(b, o, o.w, o.d, -SINK, 0, T.STONE, [0.7, 0.66, 0.6], 4, 4);
    block(b, o, o.w, o.d, 0, top, T.HOUSE, o.paint, 9, 3.3);
    hipped(b, o, o.w, o.d, top, 1.9);
  },
  mosque(b, o) {
    const stone = [0.93, 0.9, 0.84], lead = [0.56, 0.62, 0.68];
    block(b, o, 14, 14, -SINK, 7.5, T.STONE, stone, 4, 4);
    turned(b, o, [[6.2, 7.5], [6.2, 9]], 12, T.STONE, stone);
    turned(b, o, [[6.4, 9], [6, 11], [4.6, 13], [2.4, 14.3], [0, 14.8]], 12, T.WHITE, lead);
    turned(b, o, [[0.12, 14.6], [0.12, 16.4]], 4, T.WHITE, [0.95, 0.8, 0.3]);
    for (const k of [[-7, 7]]) {
      turned(b, o, [[1.3, -SINK], [1.3, 6], [0.95, 7.5], [0.9, 21], [1.7, 21.8], [1.7, 22.8], [0.8, 22.8], [0.8, 26.5]], 8, T.STONE, stone, ...k);
      turned(b, o, [[1, 26.5], [0, 32]], 8, T.WHITE, lead, ...k);
    }
  },
  sign(b, o) { signMesh(b, o); if (o.paint) laneArrows(b, o.s + o.dir * 16, o.dir, o.paint); },
  signal: signalMesh,
  // Bus shelter: glass behind, a bench, a flat roof
  shelter(b, o) {
    const at = block(b, o, 3.8, 1.6, 2.4, 2.55, T.WHITE, [0.2, 0.3, 0.42], 9, 9); quad(b, [at(-1.9, 2.55, 0.8), at(1.9, 2.55, 0.8), at(1.9, 2.55, -0.8), at(-1.9, 2.55, -0.8)], T.WHITE, [0.3, 0.4, 0.5]);
    for (const u of [-1.75, 1.75]) for (const v of [-0.6, 0.6]) block(b, o, 0.08, 0.08, -0.4, 2.4, T.WHITE, [0.3, 0.32, 0.35], 4, 4, u, v);
    block(b, o, 3.4, 0.05, 0.35, 2.2, T.GLASS, [1.3, 1.4, 1.5], 1.2, 2, 0, -0.62); block(b, o, 2.6, 0.4, 0.42, 0.5, T.BARK, [0.62, 0.44, 0.28], 3, 3, 0, -0.35); shopSign(b, o, 'DURAK', 0, 2.42, 0.81, 1.4, 0.2, [0.05, 0.27, 0.62]);
  },
  // Crossing for pedestrians and the stop lines
  zebra(b, { j }) {
    for (const dir of [1, -1]) {
      const [verge, , inner, , , outer] = columns(j.s), at = (u, lat) => { const p = point(j.s - dir * u, dir * lat); return [p.x, p.y + 0.03, p.z]; };
      const patch = (u0, u1, a, c) => quad(b, [at(u0, a), at(u0, c), at(u1, c), at(u1, a)], T.PAINT, WHITE);
      for (let k = verge + 0.4; k < outer - 0.3; k += 1) for (const u of [9.5, -9.5]) patch(u, u + Math.sign(u) * 3, k, k + 0.5);
      patch(14.6, 15.1, inner, outer);
      laneArrows(b, j.s - dir * 27, dir, ['left', 'right']);
    }
  },
  canopy(b, o) {
    for (const u of [-6.5, 6.5]) for (const v of [-3, 3]) block(b, o, 0.4, 0.4, -SINK, 5, T.WHITE, [0.9, 0.9, 0.9], 4, 4, u, v);
    const at = block(b, o, 17, 11, 5, 6, T.WHITE, [0.86, 0.16, 0.14], 20, 4);
    quad(b, [at(-8.5, 6, 5.5), at(8.5, 6, 5.5), at(8.5, 6, -5.5), at(-8.5, 6, -5.5)], T.WHITE, [0.75, 0.75, 0.76]);
    quad(b, [at(-8.5, 5, -5.5), at(8.5, 5, -5.5), at(8.5, 5, 5.5), at(-8.5, 5, 5.5)], T.WHITE, [0.9, 0.9, 0.86]);
    for (const v of [5.53, -5.53]) quad(b, [at(-8.5, 5.4, v), at(8.5, 5.4, v), at(8.5, 5.62, v), at(-8.5, 5.62, v)], T.WHITE, [0.97, 0.94, 0.86]);
  },
  pump(b, o) { block(b, o, 1.1, 0.7, 0, 1.75, T.WHITE, [0.93, 0.92, 0.88], 4, 4); block(b, o, 0.8, 0.74, 1.05, 1.5, T.WHITE, [0.12, 0.16, 0.22], 4, 4); block(b, o, 1.12, 0.72, 1.75, 2, T.WHITE, [0.86, 0.16, 0.14], 4, 4); block(b, o, 2.4, 1.3, -0.3, 0.14, T.STONE, KERB, 4, 4); },
  shop(b, o) {
    const at = block(b, o, o.w, o.d, -SINK, 4, T.WHITE, [0.93, 0.92, 0.88], 20, 8);
    quad(b, [at(-7, 0.5, 3.54), at(7, 0.5, 3.54), at(7, 2.8, 3.54), at(-7, 2.8, 3.54)], T.GLASS, [1, 1, 1], 5, 1);
    quad(b, [at(-8, 4, 3.5), at(8, 4, 3.5), at(8, 4, -3.5), at(-8, 4, -3.5)], T.WHITE, [0.7, 0.7, 0.7]);
    boardMesh(b, { ...o, name: 'MARKET ÇAY' }, 3, 5, 0.9, [0.86, 0.16, 0.14]);
  },
  totem(b, q) { const o = { ...q, h: q.h + Math.PI / 2 }; for (const u of [-1.2, 1.2]) block(b, o, 0.16, 0.16, -SINK, 6, T.WHITE, [0.6, 0.6, 0.62], 4, 4, u); boardMesh(b, o, 4.4, 4.6, 1.8, o.name.includes('PETROL') ? [0.78, 0.13, 0.12] : [0.42, 0.25, 0.13]); },
  inn(b, o) {
    block(b, o, o.w, o.d, -SINK, 0, T.STONE, [0.7, 0.66, 0.6], 4, 4);
    const at = block(b, o, o.w, o.d, 0, 4, T.HOUSE, [0.95, 0.9, 0.8], 8, 4);
    hipped(b, o, o.w, o.d, 4, 2.4, 0.9);
    // Vine-shaded terrace in front
    quad(b, [at(-11, 3.1, 8.5), at(11, 3.1, 8.5), at(11, 3.4, 4.5), at(-11, 3.4, 4.5)], T.LEAF, [0.42, 0.56, 0.26], 6, 2);
    for (const u of [-10.8, -3.6, 3.6, 10.8]) block(b, o, 0.18, 0.18, -0.3, 3.1, T.BARK, [0.5, 0.38, 0.27], 4, 4, u, 8.3);
    boardMesh(b, { ...o, x: at(0, 0, 4.6)[0], z: at(0, 0, 4.6)[2] }, 4.1, 9, 1.5, [0.42, 0.25, 0.13]);
  },
  table(b, o) {
    turned(b, o, [[0.05, 0], [0.05, 2.5]], 4, T.WHITE, [0.7, 0.7, 0.7]); turned(b, o, [[1.7, 2.1], [0, 2.75]], 8, T.WHITE, [0.82, 0.2, 0.16]);
    turned(b, o, [[0.6, 0.72], [0, 0.76]], 8, T.WHITE, [0.95, 0.93, 0.86]);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6; block(b, o, 0.4, 0.4, 0, 0.45, T.BARK, [0.55, 0.4, 0.26], 4, 4, Math.cos(a) * 1.05, Math.sin(a) * 1.05); }
  },
  parked(b, o) {
    const at = local(o), m = vehicle(o.model, o.paint);
    for (let i = 0; i < m.length; i += 10) { const p = at(m[i], m[i + 1], m[i + 2]), uv = m[i + 5] >= T.BODY && m[i + 5] <= T.MATTE ? turnedNormal(m[i + 3], m[i + 4], o.h) : [m[i + 3], m[i + 4]]; b.push(p[0], p[1], p[2], ...uv); for (let k = 5; k < 10; k++) b.push(m[i + k]); }
  },
  castle(b, o) {
    const stone = [0.8, 0.72, 0.58], wall = (w, d, x, z, h) => block(b, o, w, d, -22, h, T.STONE, stone, 5, 5, x, z);
    wall(38, 2.4, 0, 19, 7); wall(38, 2.4, 0, -19, 7); wall(2.4, 38, 19, 0, 7); wall(2.4, 38, -19, 0, 7);
    for (const [x, z] of [[-19, -19], [0, -19], [19, -19], [19, 0], [19, 19], [0, 19], [-19, 19], [-19, 0]]) turned(b, o, [[4, -22], [3, 11], [0, 11]], 8, T.STONE, stone, x, z);
    wall(9, 9, 3, -2, 12);
  },
  // Afyonkarahisar: a dark rock as high as a tower block, with the fort round its top
  karahisar(b, o) {
    const rock = [0.42, 0.37, 0.34], stone = [0.7, 0.62, 0.5], at = local(o), n = 14;
    const rings = [[37, -14], [35, 5], [29, 20], [25, 38], [21, 56], [17, 70]], p = ([r, y], k) => { const j = (k + n) % n, a = j / n * 6.2832, q = r * (1 + 0.16 * Math.sin(j * 2.4 + y * 0.05)); return at(Math.cos(a) * q, y + (y > 60 ? 0 : 3 * Math.sin(j * 1.9)), Math.sin(a) * q); };
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) face(b, [p(rings[i - 1], k + 1), p(rings[i - 1], k), p(rings[i], k), p(rings[i], k + 1)], T.SOIL, rock.map(v => v * (0.88 + 0.24 * ((k * 5 + i * 3) % 7) / 7)), 4, 4);
    turned(b, o, [[17, 69.8], [0, 72]], n, T.SOIL, [0.5, 0.48, 0.32]);
    turned(b, o, [[15.5, 66], [15.2, 75]], n, T.STONE, stone);
    for (const k of [0, 3, 6, 9, 12]) { const a = k / n * 6.2832; turned(b, o, [[2.6, 66], [2.3, 78], [0, 78]], 6, T.STONE, stone, Math.cos(a) * 14.6, Math.sin(a) * 14.6); }
    block(b, o, 7, 7, 70, 80, T.STONE, stone, 4, 4, 2, -1);
  },
  // Konya: the tomb with its fluted green cone, lead domes round it and one minaret
  mevlana(b, o) {
    const stone = [0.93, 0.89, 0.8], lead = [0.56, 0.62, 0.68], green = [0.1, 0.56, 0.5], at = block(b, o, 40, 26, -SINK, 7, T.STONE, stone, 4, 4);
    quad(b, [at(-20, 7, 13), at(20, 7, 13), at(20, 7, -13), at(-20, 7, -13)], T.WHITE, lead);
    for (const u of [-14, -5, 14]) for (const v of [-6, 6]) turned(b, o, [[4.2, 7], [4.2, 8], [3.8, 9.6], [2.4, 11], [0, 11.8]], 10, T.WHITE, lead, u, v);
    turned(b, o, [[5.2, 7], [5.2, 15]], 16, T.WHITE, green, 5, 0);
    const n = 32, tip = at(5, 28, 0), p = k => { const a = k / n * 6.2832, r = k % 2 ? 5.6 : 4.8; return at(5 + Math.cos(a) * r, 15, Math.sin(a) * r); };
    for (let k = 0; k < n; k++) face(b, [p(k + 1), p(k), tip, tip], T.WHITE, green.map(v => v * (k % 2 ? 1.12 : 0.88)), 1, 1);
    turned(b, o, [[0.2, 27.6], [0.2, 30.5]], 4, T.WHITE, [0.95, 0.8, 0.3], 5, 0);
    turned(b, o, [[1.4, -SINK], [1.4, 8], [1, 9.5], [0.95, 23], [1.8, 23.8], [1.8, 24.8], [0.85, 24.8], [0.85, 29]], 8, T.STONE, stone, -18, 10);
    turned(b, o, [[1.05, 29], [0, 35]], 8, T.WHITE, green, -18, 10);
  },
  tram(b, o) {
    const at = local(o);
    for (const v of [-0.75, 0.75]) block(b, o, 60, 0.12, -0.6, 0.08, T.WHITE, [0.5, 0.5, 0.52], 60, 4, 0, v);
    for (const u of [-10, 0, 10]) {
      block(b, o, 7, 1.6, 0.05, 0.35, T.WHITE, [0.15, 0.15, 0.16], 20, 4, u);
      block(b, o, 9.6, 2.5, 0.35, 1.3, T.WHITE, [0.12, 0.5, 0.42], 20, 4, u);
      block(b, o, 9.6, 2.5, 1.3, 2.6, T.GLASS, [1, 1, 1], 1.6, 1.3, u);
      block(b, o, 9.6, 2.5, 2.6, 3.2, T.WHITE, [0.94, 0.94, 0.92], 20, 4, u);
      quad(b, [at(u - 4.8, 3.2, 1.25), at(u + 4.8, 3.2, 1.25), at(u + 4.8, 3.2, -1.25), at(u - 4.8, 3.2, -1.25)], T.WHITE, [0.75, 0.76, 0.76]);
    }
  },
  // Beysehir: seven arches over the outlet of the lake
  bridge(b, o) {
    const stone = [0.82, 0.75, 0.62], at = local(o);
    for (let k = 0; k <= 7; k++) block(b, o, 3, 7, -4, 5, T.STONE, stone, 3, 3, -31.5 + k * 9);
    for (let k = 0; k < 7; k++) for (const e of [-1, 1]) block(b, o, 1.5, 6.8, 3.4, 5, T.STONE, stone.map(v => v * 0.92), 3, 3, -27 + k * 9 + e * 2.25);
    block(b, o, 66, 7, 5, 6.6, T.STONE, stone, 3, 3);
    quad(b, [at(-33, 6.6, 3.5), at(33, 6.6, 3.5), at(33, 6.6, -3.5), at(-33, 6.6, -3.5)], T.STONE, stone.map(v => v * 0.85), 20, 2);
    for (const v of [-3.3, 3.3]) block(b, o, 66, 0.4, 6.6, 7.5, T.STONE, stone, 3, 3, 0, v);
  },
  // Aksehir: Nasreddin Hoca, sitting on his donkey the wrong way round
  hoca(b, o) {
    const at = block(b, o, 5, 3, -SINK, 1.6, T.STONE, [0.86, 0.83, 0.76], 3, 3), grey = [0.56, 0.54, 0.52], white = [0.95, 0.94, 0.9];
    quad(b, [at(-2.5, 1.6, 1.5), at(2.5, 1.6, 1.5), at(2.5, 1.6, -1.5), at(-2.5, 1.6, -1.5)], T.STONE, [0.8, 0.77, 0.7]);
    for (const u of [-1.2, 1.2]) for (const v of [-0.35, 0.35]) block(b, o, 0.32, 0.32, 1.6, 2.9, T.WHITE, grey, 4, 4, u, v);
    block(b, o, 3, 1.1, 2.8, 3.9, T.WHITE, grey, 4, 4);
    quad(b, [at(-1.5, 3.9, 0.55), at(1.5, 3.9, 0.55), at(1.5, 3.9, -0.55), at(-1.5, 3.9, -0.55)], T.WHITE, [0.7, 0.2, 0.16]);
    block(b, o, 0.6, 0.6, 3.6, 5.1, T.WHITE, grey, 4, 4, 1.7); block(b, o, 1.2, 0.55, 4.6, 5.2, T.WHITE, grey, 4, 4, 2.2);
    for (const v of [-0.2, 0.2]) block(b, o, 0.14, 0.14, 5.1, 5.9, T.WHITE, grey, 4, 4, 1.7, v);
    turned(b, o, [[0.75, 3.9], [0.62, 5.2], [0.3, 5.7]], 8, T.WHITE, [0.24, 0.42, 0.52], -0.2); turned(b, o, [[0.34, 5.6], [0.38, 6], [0.3, 6.3]], 8, T.WHITE, [0.8, 0.6, 0.45], -0.2);
    turned(b, o, [[0.3, 5.3], [0.26, 5.9]], 6, T.WHITE, white, -0.5); turned(b, o, [[0.45, 6.2], [0.8, 6.5], [0.7, 7], [0, 7.3]], 10, T.WHITE, white, -0.2);
  },
  // Catalhoyuk: a low mound of earth with a vaulted timber shelter over the dig
  mound(b, o) {
    const at = local(o), n = 20, rings = [[1, -3], [0.94, 1.2], [0.72, 4.6], [0.45, 6.4], [0, 6.8]], p = ([r, y], k) => { const a = k / n * 6.2832; return at(Math.cos(a) * r * 30, y, Math.sin(a) * r * 22); };
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) face(b, [p(rings[i - 1], k + 1), p(rings[i - 1], k), p(rings[i], k), p(rings[i], k + 1)], T.SOIL, [0.68, 0.58, 0.4].map(v => v * (0.94 + 0.1 * ((k * 3 + i) % 4) / 4)), 5, 5);
    const arch = (u, k) => { const a = k / 8 * Math.PI; return at(u, 5.4 + Math.sin(a) * 7, Math.cos(a) * 9); };
    for (let i = 0; i < 4; i++) { const u = -14 + i * 7; for (let k = 0; k < 8; k++) { quad(b, [arch(u, k), arch(u + 6.4, k), arch(u + 6.4, k + 1), arch(u, k + 1)], T.WHITE, [0.93, 0.92, 0.86], 2, 1); quad(b, [arch(u + 6.4, k), arch(u + 7, k), arch(u + 7, k + 1), arch(u + 6.4, k + 1)], T.BARK, [0.66, 0.46, 0.28], 1, 1); } }
    // Mud-brick rooms in front of the shelter
    for (let k = 0; k < 4; k++) block(b, o, 4.2, 3.4, 0, 4.6 + k % 2 * 0.5, T.HOUSE, [0.8, 0.66, 0.48], 9, 9, -12 + k * 8, 14);
  },
  // Binbirkilise: the apse and arches of a church in dark stone, open to the sky
  church(b, o) {
    const stone = [0.62, 0.52, 0.46];
    for (const v of [-6, 6]) for (let k = 0; k < 5; k++) { block(b, o, 1.5, 1.2, -SINK, 4.4, T.STONE, stone, 3, 3, -11 + k * 5, v); if (k < 4 && !(v > 0 && k === 2)) block(b, o, 5, 1.2, 4.4, 6 - k % 2 * 0.6, T.STONE, stone, 3, 3, -8.5 + k * 5, v); }
    for (const v of [-4.4, 4.4]) block(b, o, 1.4, 4.4, -SINK, 7.6, T.STONE, stone, 3, 3, -12.4, v);
    block(b, o, 1.4, 4.4, 4.2, 7.6, T.STONE, stone.map(v => v * 0.94), 3, 3, -12.4, 0);
    turned(b, o, [[4.6, -SINK], [4.6, 6], [3.6, 8.2], [1.8, 9.4], [0, 9.8]], 12, T.STONE, stone, 11, 0);
    for (const [u, v] of [[-3, 9], [4, -9.5], [-15, 6]]) block(b, o, 1.6, 1.1, -SINK, 0.8, T.STONE, stone, 3, 3, u, v);
  },
  // Karaman: the inner castle, round and square towers in a ring
  keep(b, o) {
    const stone = [0.82, 0.74, 0.6], n = 8, R = 19, spots = Array.from({ length: n }, (_, k) => { const a = (k + 0.5) / n * 6.2832; return [Math.cos(a) * R, Math.sin(a) * R]; });
    turned(b, o, [[22, -4], [20.5, 3], [0, 3.2]], 16, T.SOIL, [0.52, 0.56, 0.32]);
    const at = local(o);
    spots.forEach(([u, v], k) => {
      const [x, y] = spots[(k + 1) % n], l = Math.hypot(x - u, y - v), a = [-(y - v) / l * 0.9, (x - u) / l * 0.9];
      for (const e of [1, -1]) face(b, [at(u + a[0] * e, 0, v + a[1] * e), at(x + a[0] * e, 0, y + a[1] * e), at(x + a[0] * e, 11, y + a[1] * e), at(u + a[0] * e, 11, v + a[1] * e)][e > 0 ? 'slice' : 'reverse'](), T.STONE, stone.map(q => q * (e > 0 ? 0.9 : 1)), 4, 3);
      quad(b, [at(u + a[0], 11, v + a[1]), at(x + a[0], 11, y + a[1]), at(x - a[0], 11, y - a[1]), at(u - a[0], 11, v - a[1])], T.STONE, stone, 4, 1);
      if (k % 2) { turned(b, o, [[3.2, 0], [2.9, 15], [0, 15]], 10, T.STONE, stone, u, v); for (let j = 0; j < 6; j++) { const q = j / 6 * 6.2832; block(b, o, 0.9, 0.9, 15, 16.1, T.STONE, stone, 3, 3, u + Math.cos(q) * 2.3, v + Math.sin(q) * 2.3); } }
      else { block(b, o, 5.6, 5.6, 0, 14, T.STONE, stone, 3, 3, u, v); quad(b, [at(u - 2.8, 14, v + 2.8), at(u + 2.8, 14, v + 2.8), at(u + 2.8, 14, v - 2.8), at(u - 2.8, 14, v - 2.8)], T.STONE, stone, 2, 2); }
    });
  },
  // Alacati: a round stone mill with a cap of thatch; its sails turn, so life.js draws them
  windmill(b, o) {
    const wood = [0.46, 0.34, 0.24];
    turned(b, o, [[4.2, -SINK], [3.9, 0], [3.5, 8.6], [0, 8.6]], 12, T.STONE, [0.95, 0.92, 0.84]);
    turned(b, o, [[4, 8.4], [2.2, 10.4], [0, 11.6]], 12, T.BARK, [0.62, 0.5, 0.34]);
    block(b, o, 1.3, 0.2, 0, 2.4, T.BARK, [0.2, 0.42, 0.6], 4, 4, 0, 3.85); block(b, o, 0.8, 0.2, 5, 6, T.GLASS, [1, 1, 1], 4, 4, 0, 3.62);
    block(b, o, 0.4, 3, 8.5, 8.9, T.BARK, wood, 4, 4, 0, 4);
  },
  turbine(b, o) {
    const white = [0.95, 0.96, 0.97];
    turned(b, o, [[1.5, -SINK], [1.3, 0], [0.7, 44]], 8, T.WHITE, white);
    block(b, o, 1.7, 4.6, 43.6, 45.4, T.WHITE, white, 8, 8, 0, 0.6);
    turned(b, o, [[0.3, 43.8], [0.9, 44.5], [0.3, 45.2]], 6, T.WHITE, white, 0, 3.2);
  },
  // Side: the corner of the temple of Apollo that stands again, by the sea
  temple(b, o) {
    const marble = [0.95, 0.93, 0.87], at = block(b, o, 20, 12, -SINK, 1.4, T.STONE, marble, 4, 4);
    quad(b, [at(-10, 1.4, 6), at(10, 1.4, 6), at(10, 1.4, -6), at(-10, 1.4, -6)], T.STONE, marble.map(v => v * 0.94), 4, 3);
    const column = (u, v, h) => { block(b, o, 1.8, 1.8, 1.4, 1.8, T.STONE, marble, 4, 4, u, v); turned(b, o, [[0.7, 1.8], [0.58, h]], 10, T.STONE, marble, u, v); };
    for (const [u, v] of [[-8.5, 4.6], [-4.6, 4.6], [-0.7, 4.6], [3.2, 4.6], [-8.5, 0.6]]) { column(u, v, 10.4); block(b, o, 1.7, 1.7, 10.4, 11.2, T.STONE, marble, 4, 4, u, v); }
    block(b, o, 13.6, 1.7, 11.2, 12.8, T.STONE, marble, 4, 4, -2.7, 4.6); block(b, o, 1.7, 5.8, 11.2, 12.8, T.STONE, marble, 4, 4, -8.5, 2.6);
    for (const e of [5.4, 3.8]) face(b, [at(-9.5, 12.8, e), at(4, 12.8, e), at(-2.7, 15.4, e), at(-9.5, 13.4, e)][e > 4.6 ? 'slice' : 'reverse'](), T.STONE, marble, 4, 1);
    for (const [u, v, h] of [[7.4, 4.6, 3.4], [8.2, -3.8, 2.4], [-3, -4.4, 4.2]]) column(u, v, h);
  },
  // Aspendos: a long row of arches that carried water to the city
  aqueduct(b, o) {
    const stone = [0.76, 0.66, 0.52], n = 8;
    for (let k = 0; k <= n; k++) { const h = k === 5 ? 9 : 13; block(b, o, 2.6, 4, -6, h, T.STONE, stone, 4, 4, -34 + k * 8.5); }
    for (let k = 0; k < n; k++) {
      if (k === 5) continue; // fallen
      const u = -29.75 + k * 8.5;
      for (const e of [-1, 1]) { block(b, o, 1.1, 3.8, 9.8, 13, T.STONE, stone, 4, 4, u + e * 2.45); block(b, o, 1.1, 3.8, 11.4, 13, T.STONE, stone, 4, 4, u + e * 1.4); }
      const at = block(b, o, 8.5, 4, 13, 15.4, T.STONE, stone.map(v => v * 0.94), 4, 4, u); quad(b, [at(u - 4.25, 15.4, 2), at(u + 4.25, 15.4, 2), at(u + 4.25, 15.4, -2), at(u - 4.25, 15.4, -2)], T.STONE, stone, 3, 1);
    }
    block(b, o, 5, 5, -6, 22, T.STONE, stone, 4, 4, -34);
  },
  // Antalya: the three arches of Hadrian's gate between two towers
  gate(b, o) {
    const marble = [0.94, 0.91, 0.84], stone = [0.78, 0.69, 0.55];
    for (const u of [-6.9, -2.3, 2.3, 6.9]) { block(b, o, 1.5, 4, -SINK, 6.2, T.STONE, marble, 3, 3, u); turned(b, o, [[0.36, 0], [0.3, 6]], 8, T.STONE, [0.97, 0.96, 0.93], u, 2.8); block(b, o, 1.1, 1.2, 6, 6.8, T.STONE, marble, 3, 3, u, 2.6); }
    for (const u of [-4.6, 0, 4.6]) for (const e of [-1, 1]) block(b, o, 0.7, 3.8, 4.7, 6.2, T.STONE, marble, 3, 3, u + e * 1.25);
    const at = block(b, o, 15.3, 4, 6.2, 9, T.STONE, marble, 3, 3); block(b, o, 15.9, 4.8, 8.3, 9, T.STONE, [0.97, 0.96, 0.93], 3, 3);
    quad(b, [at(-8, 9, 2.4), at(8, 9, 2.4), at(8, 9, -2.4), at(-8, 9, -2.4)], T.STONE, marble, 4, 1);
    for (const u of [-10.4, 10.4]) { block(b, o, 5.2, 5.6, -SINK, u < 0 ? 13 : 11.5, T.STONE, stone, 4, 4, u); for (const e of [-1, 0, 1]) block(b, o, 0.9, 5.6, u < 0 ? 13 : 11.5, u < 0 ? 14 : 12.5, T.STONE, stone, 4, 4, u + e * 2.1); }
  },
  greenhouse(b, o) {
    const at = local(o), film = [0.86, 0.92, 0.93];
    for (const v of [-6.6, 0, 6.6]) {
      const arch = (u, k) => { const a = k / 6 * Math.PI; return at(u, 1.6 + Math.sin(a) * 2.3, v + Math.cos(a) * 3.3); };
      block(b, o, 38, 6.6, -SINK, 1.6, T.WHITE, film, 38, 4, 0, v);
      for (let i = 0; i < 6; i++) { const u = -19 + i * 6.33; for (let k = 0; k < 6; k++) quad(b, [arch(u, k), arch(u + 6.1, k), arch(u + 6.1, k + 1), arch(u, k + 1)], T.WHITE, film.map(q => q * (i % 2 ? 1 : 0.96)), 1, 1); for (let k = 0; k < 6; k++) quad(b, [arch(u + 6.1, k), arch(u + 6.33, k), arch(u + 6.33, k + 1), arch(u + 6.1, k + 1)], T.WHITE, [0.6, 0.64, 0.66], 1, 1); }
      for (const u of [-19, 19]) for (let k = 0; k < 6; k++) face(b, [arch(u, k), arch(u, k + 1), at(u, 1.6, v), at(u, 1.6, v)], T.WHITE, film.map(q => q * 0.93), 1, 1);
    }
  },
  // Manisa: the mosque of Murat, with a great dome between two minarets
  muradiye(b, o) {
    const stone = [0.9, 0.86, 0.77], lead = [0.56, 0.62, 0.68];
    block(b, o, 20, 18, -SINK, 10, T.STONE, stone, 4, 4); block(b, o, 26, 6, -SINK, 6, T.STONE, stone, 4, 4, 0, 8);
    turned(b, o, [[8.4, 10], [8.4, 12.4]], 16, T.STONE, stone); turned(b, o, [[8.7, 12.4], [8.1, 15.2], [6, 18], [3, 19.8], [0, 20.4]], 16, T.WHITE, lead); turned(b, o, [[0.15, 20.2], [0.15, 22.4]], 4, T.WHITE, [0.95, 0.8, 0.3]);
    for (const u of [-10, -5, 0, 5, 10]) turned(b, o, [[2.3, 6], [2, 7.2], [1.1, 8.2], [0, 8.5]], 8, T.WHITE, lead, u, 8.4);
    for (const u of [-12.5, 12.5]) { turned(b, o, [[1.5, -SINK], [1.5, 8], [1.05, 9.5], [1, 25], [1.9, 25.8], [1.9, 26.8], [0.9, 26.8], [0.9, 31]], 8, T.STONE, stone, u, 5); turned(b, o, [[1.1, 31], [0, 37]], 8, T.WHITE, lead, u, 5); }
  },
  // Sardes: the marble court of the gymnasium, two storeys of columns with a tall gate between them
  sardes(b, o) {
    const marble = [0.94, 0.91, 0.84], at = block(b, o, 36, 10, -SINK, 0.9, T.STONE, marble, 4, 4), row = [-16, -12.6, -9.2, -5.8, 5.8, 9.2, 12.6, 16];
    quad(b, [at(-18, 0.9, 5), at(18, 0.9, 5), at(18, 0.9, -5), at(-18, 0.9, -5)], T.STONE, marble.map(v => v * 0.92), 6, 2);
    for (const e of [-1, 1]) block(b, o, 11.6, 1.2, 0.9, 13.4, T.STONE, [0.85, 0.79, 0.68], 4, 4, e * 11, -2.4);
    for (const u of row) for (const [y, h] of [[0.9, 5.6], [7.4, 4.8]]) { turned(b, o, [[0.5, y], [0.42, y + h]], 8, T.STONE, marble, u, 0.8); block(b, o, 1.2, 1.2, y + h, y + h + 0.5, T.STONE, marble, 4, 4, u, 0.8); }
    for (const e of [-1, 1]) for (const y of [7, 12.7]) block(b, o, 12, 3.8, y, y + 0.7, T.STONE, marble, 4, 4, e * 11, -0.6);
    for (const e of [-1, 1]) block(b, o, 1.6, 3.8, 0.9, 10.4, T.STONE, marble, 4, 4, e * 4.2, -0.6);
    block(b, o, 10, 3.8, 10.4, 11.6, T.STONE, marble, 4, 4, 0, -0.6);
    for (const e of [1.32, -2.52]) face(b, [at(-5.2, 11.6, e), at(5.2, 11.6, e), at(0, 14.6, e), at(0, 14.6, e)][e > 0 ? 'slice' : 'reverse'](), T.STONE, marble, 3, 1);
    for (const [u, h] of [[-3, 1.6], [2.4, 2.8]]) turned(b, o, [[0.5, 0.9], [0.46, h]], 8, T.STONE, marble, u, 3.6);
  },
  // Ankara: the mausoleum of Ataturk, a hall behind tall square pillars on a stepped terrace
  anitkabir(b, o) {
    const stone = [0.9, 0.83, 0.68], pale = [0.95, 0.9, 0.78];
    const top = (w, d, y, c) => { const at = block(b, o, w, d, -SINK, y, T.STONE, c, 4, 4); quad(b, [at(-w / 2, y, d / 2), at(w / 2, y, d / 2), at(w / 2, y, -d / 2), at(-w / 2, y, -d / 2)], T.STONE, c, w / 4, d / 4); };
    top(48, 40, 0.8, stone); top(43, 32, 1.6, pale); top(40, 28, 2.4, stone);
    for (let k = 1; k < 5; k++) block(b, o, 18, 5 - k * 0.9, 0.8, 0.8 + k * 0.4, T.STONE, pale, 4, 4, 0, 14 + (5 - k * 0.9) / 2);
    block(b, o, 27, 15, 2.4, 14.4, T.STONE, stone, 4, 4);
    for (const e of [-1, 1]) { for (let k = 0; k < 8; k++) block(b, o, 1.5, 1.5, 2.4, 14.4, T.STONE, pale, 3, 3, -16.1 + k * 4.6, e * 10.6); for (let k = 1; k < 5; k++) block(b, o, 1.5, 1.5, 2.4, 14.4, T.STONE, pale, 3, 3, e * 16.1, -10.6 + k * 4.24); }
    const at = block(b, o, 34.6, 23.6, 14.4, 16.2, T.STONE, pale, 4, 4); block(b, o, 27, 15, 16.2, 19.6, T.STONE, stone, 4, 4);
    for (const [w, d, y] of [[34.6, 23.6, 16.2], [27, 15, 19.6]]) quad(b, [at(-w / 2, y, d / 2), at(w / 2, y, d / 2), at(w / 2, y, -d / 2), at(-w / 2, y, -d / 2)], T.STONE, stone, w / 4, d / 4);
    quad(b, [at(-17.3, 14.4, -11.8), at(17.3, 14.4, -11.8), at(17.3, 14.4, 11.8), at(-17.3, 14.4, 11.8)], T.STONE, stone.map(v => v * 0.7), 8, 6);
    block(b, o, 4, 15.1, 2.4, 10.4, T.WHITE, [0.3, 0.24, 0.18], 4, 8);
    turned(b, o, [[0.16, 0.8], [0.1, 24]], 5, T.WHITE, [0.92, 0.92, 0.9], 20, 17); block(b, o, 4.4, 0.06, 20.6, 23.6, T.WHITE, [0.85, 0.08, 0.1], 5, 4, 22.2, 17);
  },
  // Kutahya: the vase of blue and white tiles in the middle of the town
  vase(b, o) {
    const white = [0.95, 0.96, 0.97], blue = [0.1, 0.27, 0.62], turquoise = [0.1, 0.6, 0.66];
    turned(b, o, [[3, -SINK], [3, 0.7], [2.7, 0.7], [2.7, 0.4], [0, 0.4]], 12, T.STONE, [0.85, 0.84, 0.8]);
    turned(b, o, [[1.1, 0.4], [0.7, 1.4]], 12, T.WHITE, blue); turned(b, o, [[0.7, 1.4], [1.7, 2.8]], 12, T.WHITE, white); turned(b, o, [[1.7, 2.8], [2, 3.7]], 12, T.WHITE, turquoise); turned(b, o, [[2, 3.7], [1.8, 4.6]], 12, T.WHITE, blue);
    turned(b, o, [[1.8, 4.6], [0.9, 5.6]], 12, T.WHITE, white); turned(b, o, [[0.9, 5.6], [0.75, 6.6]], 12, T.WHITE, blue); turned(b, o, [[0.75, 6.6], [1.3, 7.4]], 12, T.WHITE, white);
  },
  // Bursa: the great mosque with its twenty domes and two minarets
  ulucami(b, o) {
    const stone = [0.84, 0.76, 0.62], lead = [0.56, 0.6, 0.63], at = block(b, o, 36, 27, -SINK, 9.5, T.STONE, stone, 4, 4);
    quad(b, [at(-18, 9.5, 13.5), at(18, 9.5, 13.5), at(18, 9.5, -13.5), at(-18, 9.5, -13.5)], T.WHITE, lead.map(v => v * 0.8), 6, 5);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) turned(b, o, [[2.9, 9.5], [2.9, 10.5], [2.5, 12], [1.4, 13.1], [0, 13.5]], 10, T.WHITE, lead, -14 + i * 7, -10 + j * 6.7);
    block(b, o, 5.5, 1.2, 0, 10.8, T.STONE, [0.93, 0.89, 0.8], 3, 3, 0, 13.6); block(b, o, 2.6, 1.3, 0, 5.4, T.WHITE, [0.27, 0.2, 0.15], 3, 6, 0, 13.7);
    for (const u of [-18.5, 18.5]) { turned(b, o, [[2, -SINK], [2, 9], [1.4, 11], [1.3, 24], [2.1, 24.8], [2.1, 25.8], [1, 25.8], [1, 30]], 8, T.STONE, stone, u, 12); turned(b, o, [[1.2, 30], [0, 35]], 8, T.WHITE, lead, u, 12); }
  },
  // Istanbul: the Maiden's Tower
  maiden(b, o) {
    const wall = [0.93, 0.89, 0.8], roof = [0.45, 0.47, 0.5];
    turned(b, o, [[13, -4], [11, 1.2], [0, 1.2]], 12, T.STONE, [0.62, 0.6, 0.56]);
    block(b, o, 13, 8, 1, 6, T.STONE, wall, 4, 4); hipped(b, o, 13, 8, 6, 2);
    block(b, o, 5.4, 5.4, 1, 14, T.STONE, wall, 3, 3, -7, 0); block(b, o, 6.6, 6.6, 14, 14.8, T.STONE, wall, 3, 3, -7, 0); turned(b, o, [[2.3, 14.8], [2.3, 18]], 8, T.STONE, wall, -7, 0);
    turned(b, o, [[2.8, 18], [2.2, 19.4], [0.8, 20.6], [0.4, 22], [0, 24]], 8, T.WHITE, roof, -7, 0); turned(b, o, [[0.1, 24], [0.08, 29]], 4, T.WHITE, [0.9, 0.9, 0.9], -7, 0);
  },
  // The bridges over the sea: a tower across the road, and a length of the two cables with what hangs from them
  pylon(b, o) {
    const { top, colour } = bridgeOf(o.span), i = Math.round(o.s / STEP), p = road[i], deck = p.y, w = halfWidth(o.s) + SKIRT + 2, q = { x: p.x, y: 0, z: p.z, h: Math.atan2(p.dz, p.dx) }, wide = o.span.kind === 'bosphorus' ? 2 : 3, y0 = -6;
    for (const e of [-1, 1]) { block(b, q, wide + 1, wide, y0, deck, T.WHITE, colour, 6, 6, 0, e * w); block(b, q, wide, wide * 0.8, deck, top, T.WHITE, colour, 6, 6, 0, e * w); block(b, q, wide + 5, wide + 4, y0, 1, T.STONE, [0.72, 0.7, 0.66], 4, 4, 0, e * w); block(b, q, 0.5, 0.5, top, top + 0.9, T.GLOW, [1, 0.2, 0.12], 4, 4, 0, e * w); }
    for (const y of [deck - 4, deck + (top - deck) * 0.45, top - 3]) { const at = block(b, q, wide * 0.8, w * 2, y, y + 2.2, T.WHITE, colour, 6, 6); for (const v of [y, y + 2.2]) quad(b, [at(-wide * 0.4, v, w), at(wide * 0.4, v, w), at(wide * 0.4, v, -w), at(-wide * 0.4, v, -w)], T.WHITE, colour.map(c => c * (v > y ? 1 : 0.6))); }
  },
  cable(b, o, far) {
    const { mid, half, deck, top } = bridgeOf(o.span), steel = [0.72, 0.73, 0.75], r = far ? 0.45 : 0.22;
    const hang = s => { const u = Math.abs(s - mid), y = point(s, 0).y; if (u <= half) return deck + 2 + (top - deck - 2) * (u / half) ** 2; const t = (u - half) / ((o.span.to - o.span.from) / 2 - half); return mix(top, y + 0.5, Math.min(1, t)); };
    for (const e of [-1, 1]) for (let s = o.s; s < Math.min(o.s + 40, o.span.to); s += 8) {
      const s1 = Math.min(s + 8, o.span.to), on = (v, d = 0) => { const p = point(v, e * (halfWidth(v) + SKIRT + 1 + d)); return [p.x, hang(v), p.z]; }, up = (p, y) => [p[0], p[1] + y, p[2]], p = on(s), q = on(s1);
      quad(b, [up(p, -r), up(q, -r), up(q, r), up(p, r)], T.WHITE, steel); quad(b, [up(on(s, -r), 0), up(on(s1, -r), 0), up(on(s1, r), 0), up(on(s, r), 0)], T.WHITE, steel.map(c => c * 1.15));
      const foot = point(s, e * (halfWidth(s) + SKIRT + 0.6)); if (!far && p[1] - foot.y > 1.2) for (const k of [[0.06, 0], [0, 0.06]]) quad(b, [[foot.x - k[0], foot.y, foot.z - k[1]], [foot.x + k[0], foot.y, foot.z + k[1]], [p[0] + k[0], p[1], p[2] + k[1]], [p[0] - k[0], p[1], p[2] - k[1]]], T.WHITE, steel);
    }
  },
  // Edirne: the Selimiye, one great dome between four slender minarets
  selimiye(b, o) {
    const stone = [0.9, 0.84, 0.7], lead = [0.54, 0.59, 0.63], at = block(b, o, 34, 30, -SINK, 11, T.STONE, stone, 4, 4, 0, -2);
    quad(b, [at(-17, 11, 13), at(17, 11, 13), at(17, 11, -17), at(-17, 11, -17)], T.WHITE, lead.map(v => v * 0.85), 6, 5);
    turned(b, o, [[14, 11], [13.4, 17]], 8, T.STONE, stone, 0, -2); turned(b, o, [[14, 17], [12.4, 17.6]], 8, T.WHITE, lead, 0, -2); turned(b, o, [[11.6, 17], [11.6, 20.5]], 16, T.STONE, stone.map(v => v * 1.04), 0, -2);
    turned(b, o, [[12, 20.5], [11.4, 24], [9.4, 27.6], [6.2, 30.2], [2.6, 31.6], [0, 31.9]], 18, T.WHITE, lead, 0, -2); turned(b, o, [[0.2, 31.8], [0.45, 33], [0.1, 35]], 6, T.WHITE, [0.95, 0.8, 0.3], 0, -2);
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 6.2832; turned(b, o, [[1.3, 11], [1.3, 21], [0, 24]], 8, T.STONE, stone, Math.cos(a) * 13.4, Math.sin(a) * 13.4 - 2); }
    for (const [u, v] of [[-13, 9], [13, 9], [-13, -13], [13, -13]]) turned(b, o, [[3.4, 11], [3.2, 12.4], [2, 14], [0, 14.8]], 10, T.WHITE, lead, u, v);
    block(b, o, 34, 5, -SINK, 7, T.STONE, stone.map(v => v * 0.96), 4, 4, 0, 15.5); for (let k = 0; k < 5; k++) turned(b, o, [[2.9, 7], [2.5, 8.4], [0, 9.6]], 10, T.WHITE, lead, -13.6 + k * 6.8, 15.5); block(b, o, 3.4, 0.2, 0, 5, T.WHITE, [0.24, 0.18, 0.14], 3, 5, 0, 18.05);
    for (const u of [-18.6, 18.6]) for (const v of [-17.5, 14]) { turned(b, o, [[2, -SINK], [2, 10], [1.35, 12.5], [1.25, 25], [1.9, 25.6], [1.9, 26.4], [1.2, 26.4], [1.15, 33], [1.8, 33.6], [1.8, 34.4], [1.1, 34.4], [1.05, 41], [1.7, 41.6], [1.7, 42.4], [0.95, 42.4], [0.95, 47]], 9, T.STONE, stone, u, v); turned(b, o, [[1.15, 47], [0, 54]], 9, T.WHITE, lead, u, v); }
  },
  // Uzunkopru: a length of the long stone bridge, its pointed arches over the meadow
  arches(b, o) {
    const stone = [0.8, 0.74, 0.62], at = local(o), n = 10, L = o.w / 2;
    for (let k = 0; k <= n; k++) block(b, o, 2.4, 6, -4, 5, T.STONE, stone, 3, 3, -L + 1.2 + k * (o.w - 2.4) / n);
    for (let k = 0; k < n; k++) for (const e of [-1, 1]) for (const [d, w, y] of [[2.3, 0.9, 2.8], [1.45, 0.9, 3.9]]) block(b, o, w, 5.8, y, 5, T.STONE, stone.map(v => v * 0.92), 3, 3, -L + 1.2 + (k + 0.5) * (o.w - 2.4) / n + e * d);
    block(b, o, o.w, 6, 5, 6.2, T.STONE, stone, 3, 3); quad(b, [at(-L, 6.2, 3), at(L, 6.2, 3), at(L, 6.2, -3), at(-L, 6.2, -3)], T.STONE, stone.map(v => v * 0.85), 30, 2);
    for (const v of [-2.8, 2.8]) block(b, o, o.w, 0.4, 6.2, 7, T.STONE, stone, 3, 3, 0, v);
  },
  // Canakkale: the wooden horse on the waterfront
  horse(b, o) {
    const wood = [0.42, 0.31, 0.22], pale = [0.54, 0.41, 0.29], at = local(o), slab = (pts, v, c) => { const f = pts.map(([u, y]) => at(u, y, v)), g = pts.map(([u, y]) => at(u, y, -v)); face(b, f, T.BARK, c, 2, 2); face(b, [...g].reverse(), T.BARK, c, 2, 2); pts.forEach((_, i) => { const j = (i + 1) % pts.length; face(b, [g[i], g[j], f[j], f[i]], T.BARK, c.map(q => q * 0.85), 1, 1); }); };
    block(b, o, 12, 6, -SINK, 0.6, T.STONE, [0.78, 0.75, 0.7], 4, 4); quad(b, [at(-6, 0.6, 3), at(6, 0.6, 3), at(6, 0.6, -3), at(-6, 0.6, -3)], T.STONE, [0.82, 0.79, 0.73], 4, 2);
    for (const u of [-2.9, 2.7]) for (const v of [-1.1, 1.1]) { block(b, o, 0.9, 0.7, 0.6, 5.6, T.BARK, wood, 2, 2, u, v); block(b, o, 1.3, 0.9, 0.6, 1.1, T.BARK, pale, 2, 2, u + 0.1, v); }
    slab([[-3.7, 5.2], [3.3, 5.2], [3.7, 8.4], [-3.5, 8]], 1.6, pale); slab([[2, 7.6], [3.7, 7], [5.3, 11.4], [3.6, 12]], 0.9, wood); slab([[3.5, 11], [6.7, 9.9], [6.9, 11], [4.4, 12.9]], 0.75, pale); slab([[4, 12.5], [4.6, 12.5], [4.3, 13.6], [4.1, 13.6]], 0.5, wood); slab([[1.6, 8.2], [3.4, 12.6], [3.9, 12.3], [2.4, 8.2]], 0.25, [0.3, 0.2, 0.14]); slab([[-4.7, 4.4], [-4.1, 4.2], [-3.3, 7.8], [-3.7, 8]], 0.3, [0.3, 0.2, 0.14]);
  },
  // The Martyrs' Memorial: four square pillars under one heavy slab, on a stepped terrace
  abide(b, o) {
    const stone = [0.86, 0.8, 0.69], top = (w, y0, y1, c) => { const at = block(b, o, w, w, y0, y1, T.STONE, c, 4, 4); for (const y of [y0, y1]) quad(b, [at(-w / 2, y, w / 2), at(w / 2, y, w / 2), at(w / 2, y, -w / 2), at(-w / 2, y, -w / 2)], T.STONE, c.map(v => v * (y === y0 ? 0.6 : 1)), w / 4, w / 4); };
    top(30, -SINK, 0.5, stone.map(v => v * 0.95)); top(27, 0.45, 1, stone); top(24, 0.95, 1.5, stone.map(v => v * 1.04));
    for (const u of [-7.6, 7.6]) for (const v of [-7.6, 7.6]) { block(b, o, 4.2, 4.2, 1.5, 28, T.STONE, stone, 3, 3, u, v); block(b, o, 4.4, 2.4, 4, 8, T.STONE, stone.map(q => q * 0.86), 3, 3, u, v); }
    top(19.6, 28, 33, stone);
    for (const k of [[-13, 17], [13, 17]]) turned(b, o, [[0.12, 0], [0.08, 13]], 6, T.WHITE, [0.9, 0.9, 0.9], ...k);
    const at = local(o); for (const u of [-13, 13]) for (const e of [1, -1]) quad(b, e > 0 ? [at(u, 10, 17), at(u + 4, 10, 17), at(u + 4, 12.7, 17), at(u, 12.7, 17)] : [at(u + 4, 10, 17), at(u, 10, 17), at(u, 12.7, 17), at(u + 4, 12.7, 17)], T.CLOTH, [0.84, 0.06, 0.09]);
  },
  // Balikesir: the clock tower, five storeys that get narrower
  clock(b, o) {
    const stone = [0.86, 0.79, 0.66];
    for (let k = 0; k < 5; k++) { const w = 5.2 - k * 0.7; block(b, o, w, w, k ? k * 3.4 : -SINK, (k + 1) * 3.4, T.STONE, stone, 3, 3); block(b, o, w + 0.5, w + 0.5, (k + 1) * 3.4 - 0.35, (k + 1) * 3.4, T.STONE, [0.95, 0.91, 0.82], 3, 3); }
    block(b, o, 1.7, 2.5, 14.3, 16, T.WHITE, [0.97, 0.97, 0.94], 2, 2); block(b, o, 2.5, 1.7, 14.3, 16, T.WHITE, [0.97, 0.97, 0.94], 2, 2);
    turned(b, o, [[1.7, 17], [1.5, 18], [0.8, 19], [0, 19.4]], 8, T.WHITE, [0.5, 0.56, 0.6]);
  },
  // Yatagan: the power station with its striped chimneys and the slope that carries the coal
  plant(b, o) {
    const at = local(o), wall = [0.78, 0.78, 0.75];
    for (const [w, d, h, u, v] of [[46, 13, 20, -10, 6], [46, 12, 30, -10, -7], [16, 12, 12, 30, 8]]) { block(b, o, w, d, -SINK, h, T.WHITE, wall, 12, 10, u, v); block(b, o, w, d + 0.08, h - 5, h - 3, T.GLASS, [1, 1, 1], 4, 1.4, u, v); quad(b, [at(u - w / 2, h, v + d / 2), at(u + w / 2, h, v + d / 2), at(u + w / 2, h, v - d / 2), at(u - w / 2, h, v - d / 2)], T.WHITE, [0.56, 0.57, 0.57]); }
    for (const u of [22, 34]) for (let k = 0; k < 8; k++) turned(b, o, [[3 - k * 0.2, k ? k * 9 : -SINK], [2.8 - k * 0.2, k * 9 + 9]], 12, T.WHITE, k > 4 && k % 2 ? [0.8, 0.2, 0.16] : [0.87, 0.86, 0.83], u, -10);
    for (const e of [-1, 1]) face(b, [at(38, 0, 8 + e * 1.4), at(13, 26, -7 + e * 1.4), at(13, 28.4, -7 + e * 1.4), at(38, 2.4, 8 + e * 1.4)][e < 0 ? 'slice' : 'reverse'](), T.WHITE, [0.5, 0.52, 0.54], 8, 1);
    quad(b, [at(38, 2.4, 9.4), at(38, 2.4, 6.6), at(13, 28.4, -8.4), at(13, 28.4, -5.6)], T.WHITE, [0.44, 0.46, 0.48]);
    turned(b, o, [[9, -SINK], [5, 3.4], [0, 5.6]], 10, T.SOIL, [0.16, 0.15, 0.15], 36, 15);
    boardMesh(b, { ...o, name: 'TERMİK SANTRAL', x: at(-10, 0, 12.6)[0], z: at(-10, 0, 12.6)[2] }, 9, 18, 2, [0.14, 0.3, 0.5]);
  },
  // Lycia: the fronts of temples, cut into a cliff as tombs
  tombs(b, o) {
    const at = local(o), rock = [0.74, 0.64, 0.52], cut = [0.88, 0.79, 0.64], dark = [0.17, 0.14, 0.12];
    [[-15, 12, 12, 8], [-5, 11, 19, 9], [6, 13, 22, 10], [16, 10, 13, 8], [1, 38, 8, 6]].forEach(([u, w, h, d], k) => { const c = rock.map(v => v * (0.92 + k % 3 * 0.05)); block(b, o, w, d, -SINK - 4, h, T.SOIL, c, 5, 5, u, -1 - d / 2 + 4); quad(b, [at(u - w / 2, h, 3), at(u + w / 2, h, 3), at(u + w / 2, h + 1.5, 3 - d), at(u - w / 2, h + 1.5, 3 - d)], T.SOIL, SCRUB, 3, 3); });
    for (const [u, y, k] of [[6, 9.6, 1.5], [-5.4, 8.6, 1.15], [-15, 3, 1], [-9.5, 1, 0.8], [1.2, 1.2, 1], [15.6, 4.4, 1.05], [12, 0.9, 0.7]]) {
      const p = (a, h, v) => at(u + a * k, y + h * k, 3.05 + v * k);
      block(b, o, 5 * k, 0.9 * k, y - 0.5 * k, y, T.STONE, cut, 3, 3, u, 3.05 + 0.2 * k); quad(b, [p(-2.1, 0, 0), p(2.1, 0, 0), p(2.1, 3.6, 0), p(-2.1, 3.6, 0)], T.SOIL, cut.map(v => v * 0.8)); quad(b, [p(-0.65, 0, 0.05), p(0.65, 0, 0.05), p(0.65, 2.5, 0.05), p(-0.65, 2.5, 0.05)], T.WHITE, dark);
      for (const e of [-2, -0.95, 0.95, 2]) block(b, o, 0.42 * k, 0.42 * k, y, y + 3.6 * k, T.STONE, cut, 3, 3, u + e * k, 3.05 + 0.4 * k);
      block(b, o, 5 * k, 0.8 * k, y + 3.6 * k, y + 4.3 * k, T.STONE, cut, 3, 3, u, 3.05 + 0.3 * k); face(b, [p(-2.5, 4.3, 0.7), p(2.5, 4.3, 0.7), p(0, 5.7, 0.7), p(0, 5.7, 0.7)], T.STONE, cut, 2, 1);
    }
  },
  // Kas: a Lycian coffin of stone on its base, with a lid like an upturned boat
  lahit(b, o) {
    const at = local(o), stone = [0.8, 0.74, 0.64];
    block(b, o, 4, 2.8, -SINK, 0.5, T.STONE, stone, 3, 3); block(b, o, 3, 1.9, 0.5, 2.4, T.STONE, stone, 3, 3); block(b, o, 3.3, 2.1, 2.4, 2.7, T.STONE, stone, 3, 3); block(b, o, 2.7, 1.6, 2.7, 4.2, T.STONE, stone, 3, 3);
    const lid = [[1, 4.2], [0.95, 5], [0.6, 5.8], [0, 6.2]];
    for (let i = 1; i < 4; i++) { const [v0, y0] = lid[i - 1], [v1, y1] = lid[i]; face(b, [at(-1.6, y0, v0), at(1.6, y0, v0), at(1.6, y1, v1), at(-1.6, y1, v1)], T.STONE, stone, 2, 1); face(b, [at(1.6, y0, -v0), at(-1.6, y0, -v0), at(-1.6, y1, -v1), at(1.6, y1, -v1)], T.STONE, stone, 2, 1); for (const e of [-1, 1]) face(b, [at(e * 1.6, y0, -e * -v0), at(e * 1.6, y0, e * -v0), at(e * 1.6, y1, e * -v1), at(e * 1.6, y1, e * v1)], T.STONE, stone.map(q => q * 0.92), 1, 1); }
  },
  // A table of crates under a striped awning, the pile beside it, and the seller in the shade
  stall(b, o) {
    const at = local(o), sold = { KARPUZ: [[0.16, 0.4, 0.14], 0.24], PORTAKAL: [[0.98, 0.52, 0.06], 0.12], ELMA: [[0.8, 0.14, 0.1], 0.11] }[o.name], [skin, r] = sold;
    for (const u of [-2.4, 2.4]) for (const v of [-1.2, 1.3]) block(b, o, 0.1, 0.1, -1, v > 0 ? 2.3 : 2.7, T.BARK, [0.5, 0.38, 0.27], 4, 4, u, v);
    for (let k = 0; k < 8; k++) { const u = -2.6 + k * 0.65, c = k % 2 ? [0.95, 0.94, 0.9] : [0.82, 0.16, 0.13]; quad(b, [at(u, 2.3, 1.6), at(u + 0.65, 2.3, 1.6), at(u + 0.65, 2.75, -1.4), at(u, 2.75, -1.4)], T.CLOTH, c); quad(b, [at(u, 2, 1.62), at(u + 0.65, 2, 1.62), at(u + 0.65, 2.3, 1.6), at(u, 2.3, 1.6)], T.CLOTH, c); }
    const ball = (u, y, v) => { turned(b, o, [[0, y - r], [r * 0.85, y - r * 0.5], [r * 0.85, y + r * 0.5], [0, y + r]], 5, T.WHITE, skin.map(q => q * (0.88 + Math.abs(u * 7 + v * 5) % 1 * 0.24)), u, v); };
    for (let k = 0; k < 4; k++) { const u = -1.8 + k * 1.2, y = 0.75, c = [0.72, 0.54, 0.34]; block(b, o, 1.05, 1, -0.6, y, T.BARK, c, 4, 4, u, 0.6); quad(b, [at(u - 0.52, y, 1.1), at(u + 0.52, y, 1.1), at(u + 0.52, y, 0.1), at(u - 0.52, y, 0.1)], T.WHITE, skin.map(q => q * 0.7)); const n = r > 0.2 ? 2 : 3; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) ball(u + (i - (n - 1) / 2) * r * 2.2, y + r * 0.7, 0.6 + (j - (n - 1) / 2) * r * 2.2); }
    if (r > 0.2) for (const [u, v, y] of [[3.3, 0.9, 0], [3.8, 1, 0], [3.5, 1.4, 0], [3.4, 0.4, 0], [3.9, 0.5, 0], [3.55, 1, 1], [3.7, 0.65, 1]]) ball(u, r + y * r * 1.7, v);
    turned(b, o, [[0.24, 0.45], [0.2, 1.05], [0.06, 1.12]], 6, T.CLOTH, [0.3, 0.42, 0.56], 1.6, -0.7); turned(b, o, [[0.12, 1.1], [0.14, 1.28], [0, 1.4]], 6, T.WHITE, [0.78, 0.58, 0.44], 1.6, -0.7); block(b, o, 0.4, 0.4, 0, 0.45, T.BARK, [0.55, 0.4, 0.26], 4, 4, 1.6, -0.7);
    boardMesh(b, { ...o, name: 'KÖY ' + o.name, x: at(0, 0, 1.66)[0], z: at(0, 0, 1.66)[2] }, 2.32, 3, 0.62, [0.12, 0.36, 0.2]);
  },
  // Seydisehir: the long halls and striped chimneys of the aluminium works
  smelter(b, o) {
    const at = local(o), wall = [0.72, 0.75, 0.77];
    for (const v of [-13, 1]) {
      block(b, o, 80, 11, -SINK, 9, T.WHITE, wall, 10, 9, 0, v);
      block(b, o, 80, 11.06, 5.4, 6.8, T.GLASS, [1, 1, 1], 4, 1.4, 0, v);
      quad(b, [at(-40, 9, v + 5.5), at(40, 9, v + 5.5), at(40, 11.4, v), at(-40, 11.4, v)], T.WHITE, [0.55, 0.58, 0.6]); quad(b, [at(-40, 11.4, v), at(40, 11.4, v), at(40, 9, v - 5.5), at(-40, 9, v - 5.5)], T.WHITE, [0.5, 0.53, 0.55]);
      for (const e of [-1, 1]) face(b, [at(e * 40, 9, v - 5.5), at(e * 40, 9, v + 5.5), at(e * 40, 11.4, v), at(e * 40, 11.4, v)], T.WHITE, wall, 1, 1);
    }
    for (const u of [-26, 4, 30]) for (let k = 0; k < 5; k++) turned(b, o, [[2.2 - k * 0.2, k ? k * 9 : -SINK], [2 - k * 0.2, k * 9 + 9]], 10, T.WHITE, k > 2 && k % 2 ? [0.8, 0.2, 0.16] : [0.88, 0.87, 0.84], u, -6);
    for (const u of [-34, 16]) turned(b, o, [[4.4, -SINK], [4.4, 12], [0, 14]], 12, T.WHITE, [0.84, 0.85, 0.86], u, 13);
    boardMesh(b, { ...o, name: 'ALÜMİNYUM FABRİKASI', x: at(0, 0, 7)[0], z: at(0, 0, 7)[2] }, 6.9, 18, 1.8, [0.14, 0.3, 0.5]);
  },
  silo(b, o) {
    for (const u of [-12, -4, 4]) turned(b, o, [[3.8, -SINK], [3.8, 17], [0, 19.5]], 12, T.WHITE, [0.8, 0.82, 0.83], u, 0);
    block(b, o, 7, 8, -SINK, 24, T.WHITE, [0.86, 0.84, 0.78], 8, 6, 12.5, 0); block(b, o, 25, 1.6, 19.4, 21, T.WHITE, [0.7, 0.72, 0.74], 8, 4, -2, 0);
  },
  thermal(b, o) {
    block(b, o, o.w, 9, -SINK, 0, T.STONE, [0.7, 0.66, 0.6], 4, 4, 0, -3);
    const at = block(b, o, o.w, 9, 0, 6.4, T.FLATS, [0.94, 0.9, 0.82], 8, 6.2, 0, -3);
    quad(b, [at(-15, 6.4, 1.5), at(15, 6.4, 1.5), at(15, 6.4, -7.5), at(-15, 6.4, -7.5)], T.WHITE, [0.7, 0.68, 0.66]);
    boardMesh(b, { ...o, name: 'TERMAL KAPLICA', x: at(0, 0, 1.6)[0], z: at(0, 0, 1.6)[2] }, 6.5, 12, 1.6, [0.1, 0.42, 0.5]);
    // The hot pool in front
    block(b, o, 20, 5, -SINK, 0.6, T.STONE, [0.9, 0.88, 0.82], 4, 4, 0, 5);
    quad(b, [at(-9.6, 0.62, 7.1), at(9.6, 0.62, 7.1), at(9.6, 0.62, 2.9), at(-9.6, 0.62, 2.9)], T.WHITE, [0.36, 0.72, 0.74]);
  },
  // Marble cut away in steps, with blocks waiting in front
  quarry(b, o) {
    const marble = [0.94, 0.93, 0.9];
    for (let k = 0; k < 4; k++) { const d = 30 - k * 7.5, y = (k + 1) * 4.5, at = block(b, o, 54 - k * 6, d, k ? y - 4.5 : -8, y, T.SOIL, marble.map(v => v * (1 - k % 2 * 0.07)), 5, 4.5, 0, -22 + d / 2), W = 27 - k * 3; quad(b, [at(-W, y, -22 + d), at(W, y, -22 + d), at(W, y, -22), at(-W, y, -22)], T.SOIL, marble, 9, 5); }
    for (let k = 0; k < 6; k++) { const u = -20 + k * 8, at = block(b, o, 3.4, 2.2, -SINK, 2 + k % 2 * 1.4, T.WHITE, marble, 4, 4, u, 14 + k % 3 * 2), y = 2 + k % 2 * 1.4, v = 14 + k % 3 * 2; quad(b, [at(u - 1.7, y, v + 1.1), at(u + 1.7, y, v + 1.1), at(u + 1.7, y, v - 1.1), at(u - 1.7, y, v - 1.1)], T.WHITE, marble); }
  },
  ruins(b, o) {
    const marble = [0.93, 0.9, 0.84];
    block(b, o, 32, 12, -SINK, 0.8, T.STONE, marble, 4, 4);
    // The two-storey front of the library, with broken columns beside it
    for (let k = 0; k < 6; k++) for (const [y, h] of [[0.8, 6], [7.6, 5]]) turned(b, o, [[0.55, y], [0.45, y + h]], 7, T.STONE, marble, -9 + k * 3.6, 2.5);
    for (const y of [6.8, 12.6]) block(b, o, 20, 2, y, y + 0.8, T.STONE, marble, 4, 4, 0, 2.5);
    block(b, o, 20, 0.8, 0.8, 12.6, T.STONE, [0.84, 0.8, 0.72], 4, 4, 0, -0.5);
    for (const [x, h] of [[-14.5, 4], [13, 6], [15, 2.4]]) turned(b, o, [[0.55, 0.8], [0.5, h]], 7, T.STONE, marble, x, 3);
  },
  lamp(b, o) {
    const at = local(o);
    turned(b, o, [[0.1, 0], [0.06, 8]], 5, T.WHITE, [0.55, 0.57, 0.6]);
    quad(b, [at(-0.05, 7.9, 0), at(0.05, 7.9, 0), at(0.05, 8.3, -2.4), at(-0.05, 8.3, -2.4)], T.WHITE, [0.55, 0.57, 0.6]);
    quad(b, [at(-0.14, 8.28, -2), at(0.14, 8.28, -2), at(0.14, 8.34, -2.7), at(-0.14, 8.34, -2.7)], T.WHITE, [0.85, 0.85, 0.8]);
  },
  pole(b, o) {
    const wood = [0.42, 0.34, 0.27];
    turned(b, o, [[0.15, -1], [0.1, 9]], 5, T.BARK, wood);
    const at = local(o);
    quad(b, [at(-1.1, 8.3, 0), at(1.1, 8.3, 0), at(1.1, 8.5, 0), at(-1.1, 8.5, 0)], T.WHITE, wood);
    // Wires sag to the next pole
    const next = o.s + 34, w = halfWidth(next) + 9;
    if (next > runOf(o.s).to || !poleAt(next)) return;
    const q = point(next, w), d = [q.x - o.x, q.z - o.z];
    if (Math.hypot(...d) > 60) return;
    const p2 = project(q.x, q.z), qy = o.y + (p2 ? p2.y - project(o.x, o.z).y : 0);
    for (const u of [-1, 1]) for (let k = 0; k < 4; k++) {
      const p = t => { const e = at(u, 0, 0), sag = -1.3 * 4 * t * (1 - t); return [e[0] + d[0] * t, mix(o.y, qy, t) + 8.5 + sag, e[2] + d[1] * t]; };
      const a = p(k / 4), c = p((k + 1) / 4), up = v => [v[0], v[1] + 0.035, v[2]];
      quad(b, [a, c, up(c), up(a)], T.WHITE, [0.12, 0.12, 0.13]);
    }
  },
  poplar(b, o) { const k = o.size; turned(b, o, [[0.2 * k, -1], [0.16 * k, 2 * k]], 4, T.BARK, [0.5, 0.44, 0.36]); turned(b, o, [[0, 1.4 * k], [1.1 * k, 3 * k], [1.2 * k, 6 * k], [0.7 * k, 10 * k], [0, 13 * k]], 6, T.LEAF, [0.44, 0.58, 0.26]); },
  pine(b, o) { const k = o.size; turned(b, o, [[0.22 * k, -1], [0.18 * k, 2 * k]], 4, T.BARK, [0.45, 0.32, 0.24]); turned(b, o, [[2.2 * k, 1.5 * k], [0.7 * k, 4.6 * k]], 6, T.LEAF, [0.24, 0.38, 0.2]); turned(b, o, [[1.7 * k, 3.9 * k], [0, 8.2 * k]], 6, T.LEAF, [0.28, 0.44, 0.23]); },
  olive(b, o) { const k = o.size; turned(b, o, [[0.24 * k, -1], [0.2 * k, 1.3 * k]], 4, T.BARK, [0.42, 0.37, 0.31]); turned(b, o, [[0.5 * k, 1.1 * k], [2 * k, 2 * k], [1.9 * k, 3 * k], [0, 4.1 * k]], 6, T.LEAF, [0.5, 0.56, 0.38]); },
  fig(b, o) { const k = o.size; turned(b, o, [[0.2 * k, -1], [0.16 * k, 1.2 * k]], 4, T.BARK, [0.62, 0.58, 0.52]); turned(b, o, [[0.8 * k, 0.9 * k], [2.3 * k, 1.9 * k], [1.7 * k, 3.1 * k], [0, 3.7 * k]], 6, T.LEAF, [0.36, 0.54, 0.24]); },
  apple(b, o) { orchard(b, o, [0.8, 0.14, 0.1]); },
  orange(b, o) { orchard(b, o, [0.98, 0.52, 0.06]); },
  cherry(b, o) { orchard(b, o, [0.55, 0.03, 0.1]); },
  palm(b, o) {
    const at = local(o), k = o.size, top = 7 * k;
    turned(b, o, [[0.34 * k, -1], [0.24 * k, 1], [0.2 * k, top]], 6, T.BARK, [0.56, 0.45, 0.33]); turned(b, o, [[0.2 * k, top - 0.8 * k], [0.55 * k, top - 0.2 * k], [0, top + 0.3 * k]], 6, T.BARK, [0.5, 0.42, 0.24]);
    for (let n = 0; n < 9; n++) { const a = n / 9 * 6.2832, on = (r, u, y) => at(Math.cos(a) * r - Math.sin(a) * u, top + y, Math.sin(a) * r + Math.cos(a) * u), w = 0.5 * k, c = n % 2 ? [0.34, 0.5, 0.22] : [0.4, 0.56, 0.26]; quad(b, [on(0, -0.1, 0), on(1.7 * k, -w, 0.7 * k), on(1.7 * k, w, 0.7 * k), on(0, 0.1, 0)], T.LEAF, c); quad(b, [on(1.7 * k, -w, 0.7 * k), on(3.3 * k, -0.08, -0.9 * k), on(3.3 * k, 0.08, -0.9 * k), on(1.7 * k, w, 0.7 * k)], T.LEAF, c); }
  },
  // A trellis of grapes, one length of a row
  vine(b, o) { const at = local(o), k = o.size; for (const u of [-4, 0, 4]) block(b, o, 0.1, 0.1, -0.8, 1.6, T.BARK, [0.5, 0.4, 0.3], 4, 4, u); block(b, o, 11, 0.7 * k, 0.7, 1.7, T.LEAF, [0.42, 0.58, 0.24], 2, 1); quad(b, [at(-5.5, 1.7, 0.35 * k), at(5.5, 1.7, 0.35 * k), at(5.5, 1.7, -0.35 * k), at(-5.5, 1.7, -0.35 * k)], T.LEAF, [0.48, 0.64, 0.28], 5, 1); },
  // A row of sunflowers, heads to the south
  sunflower(b, o) { const at = local(o), k = o.size; block(b, o, 11, 0.9 * k, 0, 1.35 * k, T.LEAF, [0.36, 0.5, 0.2], 1.5, 1.4); for (const v of [-0.3, 0.3]) quad(b, [at(-5.5, 1.1 * k, v + 0.25), at(5.5, 1.1 * k, v + 0.25), at(5.5, 1.75 * k, v), at(-5.5, 1.75 * k, v)], T.LEAF, [1.25, 0.92, 0.14], 7, 1); quad(b, [at(-5.5, 1.5 * k, 0.45 * k), at(5.5, 1.5 * k, 0.45 * k), at(5.5, 1.5 * k, -0.45 * k), at(-5.5, 1.5 * k, -0.45 * k)], T.LEAF, [1.1, 0.84, 0.16], 7, 1); },
  bush(b, o) { const k = o.size; turned(b, o, [[0.7 * k, -0.3], [1 * k, 0.5 * k], [0, 1.3 * k]], 5, T.LEAF, [0.46, 0.5, 0.28]); },
};
export { chunkKey };
