// Turns the world into triangles: land near and far, the road, and everything beside it.
import { T } from './textures.js';
import { box, quad } from './models.js';
import { boardMesh, local, signMesh, signalMesh } from './signs.js';
import { vehicle } from './fleet.js';
import { SIGHTS } from './mapdata.js';
import { ENDS, FLARES, blankAt, CELL, CHUNK, DROP, N, RAIL, RAILS, RISE, SIDES, BAY, SKIRT, STEP, bayAt, chunkKey, columns, corner, halfWidth, narrow, noise, objects, openAt, point, poleAt, project, regionAt, road, runOf, townAt, water, worn } from './world.js';

const mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), clamp01 = v => Math.max(0, Math.min(1, v));
const SUN = [-0.5, 0.74, 0.45];

// ---------- Land ----------
const CROPS = [[0.62, 0.6, 0.3], [0.42, 0.52, 0.24], [0.74, 0.64, 0.36], [0.5, 0.38, 0.25], [0.36, 0.47, 0.22]];
const LAVENDER = [0.52, 0.42, 0.68], ROSE = [0.78, 0.5, 0.56], POPPY = [0.84, 0.78, 0.86], LILAC = [0.7, 0.56, 0.74], WHEAT = [[0.84, 0.72, 0.38], [0.78, 0.65, 0.34], [0.4, 0.54, 0.24], [0.86, 0.76, 0.46], [0.6, 0.47, 0.32]], WATER = [0.24, 0.44, 0.56], TRAVERTINE = [0.95, 0.96, 0.95];
const SCRUB = [0.52, 0.52, 0.32], STEPPE = [0.72, 0.64, 0.4], ROCK = [0.6, 0.56, 0.5], PINE = [0.27, 0.36, 0.21], SNOW = [0.93, 0.95, 0.98], EARTH = [0.64, 0.52, 0.38];

function landColour(x, y, z, steep) {
  if (water(x, z)) return WATER;
  const white = Math.hypot(x - SIGHTS.pamukkale[0], z - SIGHTS.pamukkale[1]);
  if (white < 190 + noise(x / 40, z / 40) * 50) return TRAVERTINE;
  const up = y * RISE + noise(x / 60, z / 60) * 60;
  let c = up < 560 ? blend(SCRUB, STEPPE, clamp01((up - 380) / 250)) : blend(STEPPE, SCRUB, clamp01(noise(x / 90, z / 90) + 0.2) * 0.6);
  // Patchwork of fields on level ground
  if (steep < 0.16 && up < 1050) {
    const u = x * 0.93 + z * 0.37, v = z * 0.93 - x * 0.37, k = Math.abs(Math.floor(u / 58) * 7 + Math.floor(v / 37) * 13);
    if (noise(x / 210 + 7, z / 210) > -0.35) { const region = regionAt(x, z), n = k % 5; c = blend(region === 'rose' && n < 3 ? (n ? LAVENDER : ROSE) : region === 'poppy' && n % 3 === 0 ? (n ? LILAC : POPPY) : (region === 'wheat' ? WHEAT : CROPS)[n], c, 0.2); }
  }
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
    for (const e of [-1, 1]) {
      const col = (n, t, c) => { if (A[n] - A[n - 1] > 0.01 || B[n] - B[n - 1] > 0.01) strip(e * A[n - 1], e * A[n], e * B[n - 1], e * B[n], t, c); };
      if (A[0] > 0.4 && openAt(s)) strip(0, e * A[0], 0, e * B[0], T.ASPHALT, tone);
      else if (A[0] > 0.4) { strip(0, e * (A[0] - 0.22), 0, e * (B[0] - 0.22), T.SOIL, VERGE, 0.2, 0.13); strip(e * (A[0] - 0.22), e * A[0], e * (B[0] - 0.22), e * B[0], T.STONE, KERB, 0.13, 0.13); strip(e * A[0], e * A[0], e * B[0], e * B[0], T.STONE, KERB.map(v => v * 0.8), 0.13, 0); } else col(0, tile, tone);
      col(1, tile, tone);
      const open = !thin && openAt(s); col(2, thin && !dash || open ? tile : T.PAINT, open ? tone : thin ? dash ? WHITE : tone : YELLOW.map((v, q) => mix(v, 1, bad ? 0.2 : q * 0)));
      col(3, tile, tone); col(4, dash ? T.PAINT : tile, dash ? WHITE : tone); col(5, tile, tone);
      { const none = blankAt(i, e) || bad && noise(i / 3, 9) > -0.1; col(6, none ? tile : T.PAINT, none ? tone : WHITE); }
      col(7, tile, blankAt(i, e) ? tone : tone.map(v => v * 0.92));
      if (bayAt(s, e)) { // filling station or rest area, level with the road
        for (let q = 0; q < 4; q++) strip(e * (wa + BAY * q / 4), e * (wa + BAY * (q + 1) / 4), e * (wb + BAY * q / 4), e * (wb + BAY * (q + 1) / 4), T.ASPHALT, [1.12, 1.1, 1.06]);
        strip(e * (wa + BAY), e * (wa + BAY + 2), e * (wb + BAY), e * (wb + BAY + 2), T.SOIL, [0.66, 0.57, 0.42], 0, -0.4);
        if (!bayAt(s - STEP, e) || !bayAt(s + STEP, e)) { const j = bayAt(s - STEP, e) ? i + 1 : i, w = halfWidth(j * STEP); quad(b, [at(j, e * w, -0.45), at(j, e * (w + BAY), -0.45), at(j, e * (w + BAY)), at(j, e * w)], T.STONE, KERB); }
      } else strip(e * wa, e * (wa + SKIRT), e * wb, e * (wb + SKIRT), T.SOIL, townAt(s) ? [0.66, 0.64, 0.6] : [0.66, 0.57, 0.42], 0, -DROP);
    }
  }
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
  for (const { s, grid } of FLARES) if (s >= first * STEP && s < last * STEP) {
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

// One lane of old tarmac without any paint
export function sideRoad({ pts, half, street }) {
  const b = [];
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
const SINK = 2.5;  // foundations reach down where the ground falls away

function orchard(b, o, fruit) { const k = o.size; turned(b, o, [[0.17 * k, -1], [0.14 * k, 1.3 * k]], 4, T.BARK, [0.48, 0.38, 0.3]); turned(b, o, [[0.7 * k, 1 * k], [1.7 * k, 1.9 * k], [1.5 * k, 2.9 * k], [0, 3.7 * k]], 6, T.LEAF, [0.34, 0.52, 0.22]); for (let i = 0; i < 5; i++) { const a = i * 1.26 + o.h; block(b, o, 0.22, 0.22, (1.7 + i % 3 * 0.4) * k, (1.7 + i % 3 * 0.4) * k + 0.22, T.WHITE, fruit, 4, 4, Math.cos(a) * 1.62 * k, Math.sin(a) * 1.62 * k); } }

const THINGS = {
  flats(b, o, far) {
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
  sign: signMesh,
  signal: signalMesh,
  // Crossing for pedestrians and the stop lines
  zebra(b, { j }) {
    for (const dir of [1, -1]) {
      const [verge, , inner, , , outer] = columns(j.s), at = (u, lat) => { const p = point(j.s - dir * u, dir * lat); return [p.x, p.y + 0.03, p.z]; };
      const patch = (u0, u1, a, c) => quad(b, [at(u0, a), at(u0, c), at(u1, c), at(u1, a)], T.PAINT, WHITE);
      for (let k = verge + 0.4; k < outer - 0.3; k += 1) for (const u of [9.5, -9.5]) patch(u, u + Math.sign(u) * 3, k, k + 0.5);
      patch(14.6, 15.1, inner, outer);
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
    for (let i = 0; i < m.length; i += 10) { const p = at(m[i], m[i + 1], m[i + 2]); b.push(p[0], p[1], p[2]); for (let k = 3; k < 10; k++) b.push(m[i + k]); }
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
  cherry(b, o) { orchard(b, o, [0.55, 0.03, 0.1]); },
  bush(b, o) { const k = o.size; turned(b, o, [[0.7 * k, -0.3], [1 * k, 0.5 * k], [0, 1.3 * k]], 5, T.LEAF, [0.46, 0.5, 0.28]); },
};
export { chunkKey };
