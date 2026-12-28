// What moves beside the road: turbines and windmills, boats, flocks of sheep and tractors in the fields.
// Everything has its fixed place in the land and is looked up only when somebody comes near.
import { T } from './textures.js';
import { box, quad } from './models.js';
import { ploughing } from './fleet.js';
import { makeRng } from './rng.js';
import { CHUNK, SIDES, TOWNS, every, halfWidth, noise, objects, point, project, regionAt, sideAt, terrain, townAt, water } from './world.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const seed = (i, j) => makeRng((i + 999) * 7919 + (j + 999) * 104729);
const SEA = 200, FIELD = 420, REACH = 900; // cells in which a boat or a tractor may be, and how far around the player they are looked for

// ---------- Places ----------
// Open sea, not a lake: Copernicus puts the sea at nought
const sea = (x, z) => water(x, z) && Math.abs(terrain(x, z)) < 0.5;
function boatIn(i, j) {
  const rng = seed(i, j);
  if (rng() > 0.4) return null;
  const x = (i + 0.2 + rng() * 0.6) * SEA, z = (j + 0.2 + rng() * 0.6) * SEA, kind = rng() < 0.45 ? 'fisher' : rng() < 0.7 ? 'sail' : 'gulet';
  for (let k = 0; k < 10; k++) for (const r of [22, 46]) if (!sea(x + Math.cos(k / 10 * TAU) * r, z + Math.sin(k / 10 * TAU) * r)) return null;
  return { kind, x0: x, z0: z, x, z, y: 0, h: 0, roll: 0, turn: rng() * TAU, way: rng() < 0.5 ? 1 : -1, r: 16 + rng() * 14, v: { fisher: 1.3, sail: 1.7, gulet: 1.1 }[kind], beat: rng() * TAU };
}
const things = (x, z, r) => { const out = []; for (let i = Math.floor((x - r) / CHUNK); i <= Math.floor((x + r) / CHUNK); i++) for (let j = Math.floor((z - r) / CHUNK); j <= Math.floor((z + r) / CHUNK); j++) out.push(...objects(i, j)); return out; };
// Room on a road or a lane near here; the same question is asked of every step that a sheep takes
const paved = (x, z, r) => { const p = project(x, z), q = sideAt(x, z); return p && Math.abs(p.lat) < halfWidth(p.s) + r || q && q.d < q.half + r; };

const LONG = 46, GAP = 4, ROWS = [0, 2, 4, 5, 3, 1]; // a field is worked in six rows, and never two neighbours in turn
// Position after u metres on the way round; the ends are half circles
const PATH = (() => {
  const pts = [];
  ROWS.forEach((row, n) => {
    const y = (row - 2.5) * GAP, e = n % 2 ? -1 : 1, next = (ROWS[(n + 1) % 6] - 2.5) * GAP, r = (next - y) / 2;
    for (let k = 0; k <= 23; k++) pts.push([e * (k / 23 - 0.5) * LONG, y]);
    for (let k = 1; k < 10; k++) { const a = k / 10 * Math.PI; pts.push([e * (LONG / 2 + Math.sin(a) * Math.abs(r)), y + r * (1 - Math.cos(a))]); }
  });
  let d = 0;
  return pts.map((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), out = { p, q, d, l }; d += l; return out; }).filter(e => e.l > 0);
})();
const ROUND = PATH.at(-1).d + PATH.at(-1).l;
function onPath(u) { const v = (u % ROUND + ROUND) % ROUND, e = PATH.findLast(q => q.d <= v), t = (v - e.d) / e.l; return [e.p[0] + (e.q[0] - e.p[0]) * t, e.p[1] + (e.q[1] - e.p[1]) * t]; }

function tractorIn(i, j) {
  const rng = seed(i + 4000, j);
  if (rng() > 0.75) return null;
  for (let k = 0; k < 8; k++) {
    // The rows run along the patchwork that the land is painted with
    const x = (i + rng()) * FIELD, z = (j + rng()) * FIELD, h = Math.atan2(0.37, 0.93), c = Math.cos(h), s = Math.sin(h), at = (u, v) => [x + c * u - s * v, z + s * u + c * v], ys = [];
    let fits = !['lycia', 'pine'].includes(regionAt(x, z));
    for (let u = -30; fits && u <= 30; u += 10) for (const v of [-14, 0, 14]) { const [a, b] = at(u, v); if (water(a, b) || paved(a, b, 5)) { fits = false; break; } ys.push(terrain(a, b)); }
    if (!fits || Math.max(...ys) - Math.min(...ys) > 5) continue;
    if (things(x, z, 40).some(o => { const u = (o.x - x) * c + (o.z - z) * s, v = (o.z - z) * c - (o.x - x) * s, r = o.w ? Math.hypot(o.w, o.d) / 2 : 1.5; return (o.w || o.r) && Math.abs(u) < 31 + r && Math.abs(v) < 14 + r; })) continue;
    return { kind: 'tractor', x0: x, z0: z, c, s, x, z, y: 0, h: 0, pitch: 0, u: rng() * ROUND, v: 0, paint: Math.floor(rng() * 2), at };
  }
  return null;
}

// A flock by most villages: on the edge of those on the road, and where the lane ends at the others
const GRAZING = [
  ...TOWNS.filter(t => t.size === 1).map((t, k) => ({ k, tries: [1, -1, 1, -1, 1, -1].map((e, n) => { const s = n % 4 < 2 ? t.from - 12 - n * 7 : t.to + 12 + n * 7, w = halfWidth(s); return point(s, e * (w + 22 + n * 5)); }) })),
  ...SIDES.filter(q => !q.street).map((q, k) => { const p = q.pts[Math.max(0, q.pts.length - 34)]; return { k: k + 500, tries: [1, -1, 1, -1].map((e, n) => ({ x: p.x - p.dz * e * (24 + n * 6), z: p.z + p.dx * e * (24 + n * 6) })) }; }),
];
function flockAt({ k, tries }) {
  const rng = seed(k, 77);
  if (rng() > 0.7) return null;
  for (const { x, z } of tries) {
    if (townAt(project(x, z)?.s ?? -1)?.size > 1 || things(x, z, 16).some(o => (o.w || o.r) && Math.hypot(o.x - x, o.z - z) < 9 + (o.w ? Math.hypot(o.w, o.d) / 2 : 0))) continue;
    let fits = true;
    for (let n = 0; n < 8 && fits; n++) { const a = x + Math.cos(n / 8 * TAU) * 10, b = z + Math.sin(n / 8 * TAU) * 10; fits = !water(a, b) && !paved(a, b, 3) && Math.abs(terrain(a, b) - terrain(x, z)) < 4; }
    if (!fits) continue;
    const sheep = Array.from({ length: 11 + Math.floor(rng() * 7) }, () => { const a = rng() * TAU, d = 1.5 + Math.sqrt(rng()) * 8; return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0, h: rng() * TAU, black: rng() < 0.12, wait: rng() * 9, to: null, v: 0, size: 0.88 + rng() * 0.24 }; });
    for (const q of sheep) q.y = terrain(q.x, q.z);
    const a = rng() * TAU, man = { x: x + Math.cos(a) * 11, z: z + Math.sin(a) * 11, h: a - Math.PI / 2 };
    return { kind: 'flock', x, z, sheep, man: paved(man.x, man.z, 1) ? null : { ...man, y: terrain(man.x, man.z) } };
  }
  return null;
}

// ---------- Life ----------
export class Life {
  constructor() {
    this.cells = new Map(); this.near = []; this.next = 0; this.shore = 0; this.rng = makeRng(31);
    this.wheels = [...every('turbine').map(o => ({ o, kind: 'rotor', up: 44.5, out: 3.7, rate: 0.95, beat: o.x % 2 })), ...every('windmill').map(o => ({ o, kind: 'sails', up: 8.7, out: 5.4, rate: 0.55, beat: o.z % 2 }))]
      .map(q => ({ ...q, x: q.o.x - Math.sin(q.o.h) * q.out, y: q.o.y + q.up, z: q.o.z + Math.cos(q.o.h) * q.out, h: q.o.h }));
  }
  once(k, make) { if (!this.cells.has(k)) this.cells.set(k, make()); return this.cells.get(k); }

  // What is around x, z: looked for once a second, a few new places at a time
  gather(x, z) {
    const found = [];
    let fresh = 0;
    const seek = (size, name, make) => { const n = Math.ceil(REACH / size), ci = Math.floor(x / size), cj = Math.floor(z / size); for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const k = name + i + ',' + j, new_ = !this.cells.has(k); if (new_ && fresh > 60) continue; if (new_) fresh += name === 'field' ? 12 : 1; const o = this.once(k, () => make(i, j)); if (o) found.push(o); } };
    seek(SEA, 'sea', boatIn); seek(FIELD, 'field', tractorIn);
    for (const g of GRAZING) { const p = g.tries[0]; if (Math.hypot(p.x - x, p.z - z) > 420) continue; const o = this.once(g, () => flockAt(g)); if (o) found.push(o); }
    this.near = found.filter(o => Math.hypot((o.x0 ?? o.x) - x, (o.z0 ?? o.z) - z) < REACH);
    // How close the sea is, for the sound of it
    let d = Infinity;
    for (let r = 20; r <= 260 && d === Infinity; r += 30) for (let k = 0; k < 12; k++) if (sea(x + Math.cos(k / 12 * TAU) * r, z + Math.sin(k / 12 * TAU) * r)) { d = r; break; }
    this.shore = d === Infinity ? 0 : 1 - d / 290;
  }

  // car: the player's, whom sheep and tractors keep away from
  step(dt, time, car) {
    if (time > this.next || time < this.next - 2) { this.next = time + 0.6; this.gather(car.x, car.z); }
    for (const o of this.near) if (o.kind === 'flock') this.graze(o, dt, car); else if (o.kind === 'tractor') this.plough(o, dt, car); else this.sail(o, dt, time);
  }
  sail(o, dt, time) {
    o.turn += o.way * o.v / o.r * dt;
    const c = Math.cos(o.turn), s = Math.sin(o.turn);
    o.x = o.x0 + c * o.r; o.z = o.z0 + s * o.r;
    o.h = Math.atan2(-s * o.way, -c * o.way); o.y = Math.sin(time * 1.1 + o.beat) * 0.09; o.pitch = Math.sin(time * 0.9 + o.beat) * 0.025; o.roll = Math.sin(time * 0.7 + o.beat * 2) * 0.05 + (o.kind === 'sail' ? 0.12 * o.way : 0);
  }
  plough(o, dt, car) {
    const near = Math.hypot(car.x - o.x, car.z - o.z), front = (car.x - o.x) * Math.sin(o.h) - (car.z - o.z) * Math.cos(o.h);
    o.v += clamp((near < 9 && front > -1 ? 0 : 2.3) - o.v, -4 * dt, 0.8 * dt); o.u += o.v * dt;
    const [a, b] = o.at(...onPath(o.u)), [p, q] = o.at(...onPath(o.u + 1.5));
    o.x = a; o.z = b; o.h = Math.atan2(p - a, -(q - b)); o.y = terrain(a, b) + 0.02; o.pitch = Math.atan2(terrain(p, q) + 0.02 - o.y, 1.5);
  }
  graze(o, dt, car) {
    for (const q of o.sheep) {
      const dx = q.x - car.x, dz = q.z - car.z, d = Math.hypot(dx, dz) || 0.1;
      let want = 0, way = q.h;
      if (d < 10) { way = Math.atan2(dx, -dz); want = d < 5 ? 6.5 : 3.6; q.to = null; q.wait = 1.5; }
      else if (q.to) { const u = q.to[0] - q.x, v = q.to[1] - q.z; way = Math.atan2(u, -v); want = Math.hypot(u, v) > 16 ? 1.5 : 0.45; if (Math.hypot(u, v) < 0.5) { q.to = null; q.wait = 4 + this.rng() * 10; } }
      else if ((q.wait -= dt) < 0) { const a = this.rng() * TAU, r = Math.sqrt(this.rng()) * 9; q.to = [o.x + Math.cos(a) * r, o.z + Math.sin(a) * r]; }
      q.v += clamp(want - q.v, -8 * dt, 8 * dt);
      if (q.v < 0.02) continue;
      q.h = wrap(q.h + clamp(wrap(way - q.h), -5 * dt, 5 * dt));
      const x = q.x + Math.sin(q.h) * q.v * dt, z = q.z - Math.cos(q.h) * q.v * dt;
      if (paved(x, z, 1.2) || water(x, z) || o.sheep.some(p => p !== q && (p.x - x) ** 2 + (p.z - z) ** 2 < 0.8 && (p.x - x) ** 2 + (p.z - z) ** 2 < (p.x - q.x) ** 2 + (p.z - q.z) ** 2)) { q.v = 0; if (d >= 10) { q.to = null; q.wait = 1 + this.rng() * 3; } continue; }
      q.x = x; q.z = z; q.y = terrain(x, z);
    }
  }

  // Keeps the player's car out of a tractor; returns how hard it was hit, in m/s
  collide(c) {
    let hit = 0;
    for (const o of this.near) {
      if (o.kind !== 'tractor' || Math.hypot(o.x - c.x, o.z - c.z) > 9) continue;
      for (const f of c.spec.circles) for (const e of [2.4, 0, -1.8]) {
        const dx = c.x + Math.sin(c.h) * f - o.x - Math.sin(o.h) * e, dz = c.z - Math.cos(c.h) * f - o.z + Math.cos(o.h) * e, l = Math.hypot(dx, dz) || 0.01, deep = c.spec.radius + 1 - l;
        if (deep <= 0) continue;
        const nx = dx / l, nz = dz / l, v = c.vx * nx + c.vz * nz;
        c.x += nx * deep; c.z += nz * deep; o.v = 0;
        if (v < 0) { hit = Math.max(hit, -v); c.vx -= nx * v * 1.08; c.vz -= nz * v * 1.08; }
      }
    }
    return hit;
  }

  // Calls draw(mesh name, maker, x, y, z, h, pitch, roll) for all that shows from the eye
  show(time, eye, reach, seen, draw) {
    const far = o => Math.hypot(o.x - eye.x, o.z - eye.z);
    for (const w of this.wheels) if (far(w) < reach && seen(w, 24)) draw(w.kind, MESHES[w.kind], w.x, w.y, w.z, w.h, 0, time * w.rate + w.beat);
    for (const o of this.near) {
      const d = far(o);
      if (d > reach || !seen(o, 24)) continue;
      if (o.kind === 'flock') {
        if (d > 420) continue;
        for (const q of o.sheep) { const down = q.v < 0.1 && noise(time * 0.12 + q.size * 90, q.h) > -0.35; draw((q.black ? 'dark' : 'sheep') + (down ? 1 : 0), () => sheep(q.black, down), q.x, q.y, q.z, q.h, 0, 0); }
        if (o.man) draw('shepherd', shepherd, o.man.x, o.man.y, o.man.z, o.man.h, 0, 0);
      } else if (o.kind === 'tractor') { if (d < 650) draw('plough' + o.paint, () => ploughing(o.paint), o.x, o.y, o.z, o.h, o.pitch, 0); }
      else draw(o.kind, MESHES[o.kind], o.x, o.y, o.z, o.h, o.pitch, o.roll);
    }
  }
}

// ---------- Shapes, nose to -z ----------
const WHITE = [0.95, 0.96, 0.97], WOOD = [0.46, 0.34, 0.24];
// Both faces, as sails are seen from either side
const sheet = (b, p, tile, c) => quad(b, p, tile, c);
function rotor() {
  const b = [];
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, on = (r, u) => [Math.cos(a) * r - Math.sin(a) * u, Math.sin(a) * r + Math.cos(a) * u, 0]; quad(b, [on(0, -0.35), on(5, -0.9), on(5, 0.6), on(0, 0.35)], T.WHITE, WHITE); quad(b, [on(5, -0.9), on(20, -0.12), on(20, 0.12), on(5, 0.6)], T.WHITE, WHITE); }
  return b;
}
function sails() {
  const b = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU, on = (r, u) => [Math.cos(a) * r - Math.sin(a) * u, Math.sin(a) * r + Math.cos(a) * u, 0];
    quad(b, [on(0, -0.09), on(5.4, -0.09), on(5.4, 0.09), on(0, 0.09)], T.BARK, WOOD); quad(b, [on(1.6, 0.1), on(5.2, 0.1), on(5.2, 1.5), on(1.6, 0.6)], T.WHITE, [0.95, 0.93, 0.86]);
  }
  return b;
}
// A hull from its outline: half widths at some lengths, with a rubbing strake and a deck
function hull(b, L, W, deep, high, paint, strake, deck) {
  const plan = [[-1, 0.02], [-0.72, 0.6], [-0.3, 0.96], [0.3, 1], [0.8, 0.86], [1, 0.62]].map(([z, x]) => [x * W, z * L]), lift = z => high + Math.max(0, -z / L) ** 2 * high * 0.7;
  for (const e of [-1, 1]) for (let i = 1; i < plan.length; i++) {
    const [x0, z0] = plan[i - 1], [x1, z1] = plan[i], side = 0.86 + e * 0.1;
    quad(b, [[e * x0 * 0.7, -deep, z0 * 0.94], [e * x1 * 0.7, -deep, z1 * 0.94], [e * x1, lift(z1), z1], [e * x0, lift(z0), z0]], T.WHITE, paint, 1, 1, 1, side);
    quad(b, [[e * x0 * 1.02, lift(z0) - 0.16, z0], [e * x1 * 1.02, lift(z1) - 0.16, z1], [e * x1 * 1.02, lift(z1), z1], [e * x0 * 1.02, lift(z0), z0]], T.WHITE, strake, 1, 1, 1, side);
  }
  for (let i = 1; i < plan.length; i++) { const [x0, z0] = plan[i - 1], [x1, z1] = plan[i]; quad(b, [[-x0, lift(z0) - 0.18, z0], [x0, lift(z0) - 0.18, z0], [x1, lift(z1) - 0.18, z1], [-x1, lift(z1) - 0.18, z1]], T.BARK, deck, 1, 1); }
  const [x, z] = plan.at(-1); quad(b, [[-x * 0.7, -deep, z * 0.94], [x * 0.7, -deep, z * 0.94], [x, high, z], [-x, high, z]], T.WHITE, paint, 1, 1, 1, 0.9);
}
function fisher() {
  const b = [];
  hull(b, 3.9, 1.35, 0.4, 0.75, [0.94, 0.95, 0.95], [0.12, 0.38, 0.62], [0.7, 0.54, 0.36]);
  box(b, -0.75, 0.55, -0.9, 0.75, 2.0, 0.9, [0.94, 0.94, 0.92]); box(b, -0.77, 1.3, -0.92, 0.77, 1.75, 0.5, [0.16, 0.24, 0.3]); box(b, -0.95, 2.0, -1.2, 0.95, 2.1, 1.1, [0.12, 0.38, 0.62]);
  box(b, -0.04, 2.1, 0.2, 0.04, 3.6, 0.28, WOOD); box(b, -0.8, 0.57, 1.8, 0.6, 1.0, 3.0, [0.86, 0.5, 0.2]);
  box(b, -0.16, 0.6, 1.25, 0.16, 1.5, 1.5, [0.9, 0.62, 0.12]); box(b, -0.12, 1.5, 1.26, 0.12, 1.78, 1.5, [0.78, 0.58, 0.44]);
  return b;
}
function sail() {
  const b = [];
  hull(b, 4.6, 1.3, 0.5, 0.8, [0.96, 0.96, 0.96], [0.1, 0.2, 0.4], [0.76, 0.62, 0.44]);
  box(b, -0.6, 0.6, -1.4, 0.6, 1.15, 0.8, [0.95, 0.95, 0.94]); box(b, -0.05, 0.6, -0.9, 0.05, 10.8, -0.8, [0.85, 0.86, 0.88]); box(b, -0.05, 1.7, -0.8, 0.05, 1.8, 3.2, [0.85, 0.86, 0.88]);
  sheet(b, [[0, 1.85, -0.75], [0.25, 1.85, 3.1], [0.05, 10.6, -0.75], [0.05, 10.6, -0.75]], T.WHITE, [0.98, 0.98, 0.96]); sheet(b, [[0, 1.1, -4.3], [0.3, 1.5, -1], [0, 9.4, -0.95], [0, 9.4, -0.95]], T.WHITE, [0.92, 0.93, 0.94]);
  return b;
}
// The wooden boats of the south coast, with two masts and an awning for the guests
function gulet() {
  const b = [], wood = [0.52, 0.3, 0.16];
  hull(b, 9.5, 2.5, 0.7, 1.7, wood, [0.95, 0.94, 0.9], [0.74, 0.56, 0.36]);
  box(b, -1.6, 1.5, -2.6, 1.6, 2.7, 3.2, [0.95, 0.94, 0.9]); box(b, -1.62, 1.9, -2.3, 1.62, 2.35, 2.9, [0.16, 0.22, 0.28]); box(b, -1.8, 2.7, -2.8, 1.8, 2.82, 3.4, wood);
  for (const [z, h] of [[-3.4, 14], [4, 11]]) { box(b, -0.09, 1.5, z - 0.09, 0.09, h, z + 0.09, wood); box(b, -0.12, 4.1, z, 0.12, 4.5, z + 4.4, [0.93, 0.92, 0.88]); }
  box(b, -0.06, 2.6, -12.2, 0.06, 2.74, -8, wood);
  quad(b, [[-2, 4.3, 3.6], [2, 4.3, 3.6], [2, 4.3, 8.4], [-2, 4.3, 8.4]], T.CLOTH, [0.93, 0.92, 0.88]); for (const x of [-1.9, 1.9]) for (const z of [3.7, 8.3]) box(b, x - 0.04, 1.5, z - 0.04, x + 0.04, 4.3, z + 0.04, WHITE);
  box(b, -0.02, 2, 9.4, 0.02, 3.8, 9.5, WHITE); quad(b, [[0, 3, 9.5], [0, 3, 10.7], [0, 3.8, 10.7], [0, 3.8, 9.5]], T.WHITE, [0.86, 0.1, 0.12]);
  return b;
}
function sheep(black, down) {
  const b = [], wool = black ? [0.2, 0.17, 0.15] : [0.93, 0.9, 0.82], skin = black ? [0.12, 0.1, 0.1] : [0.32, 0.26, 0.22];
  for (const x of [-0.16, 0.16]) for (const z of [-0.32, 0.32]) box(b, x - 0.045, -0.1, z - 0.045, x + 0.045, 0.4, z + 0.045, skin);
  box(b, -0.27, 0.34, -0.5, 0.27, 0.84, 0.5, wool); box(b, -0.2, 0.8, -0.42, 0.2, 0.93, 0.42, wool.map(v => Math.min(1, v * 1.04))); box(b, -0.06, 0.55, 0.5, 0.06, 0.78, 0.58, wool);
  const y = down ? 0.05 : 0.68, z = down ? -0.78 : -0.72;
  box(b, -0.13, down ? 0.28 : 0.62, -0.62, 0.13, down ? 0.66 : 0.92, -0.46, wool); box(b, -0.1, y, z - 0.12, 0.1, y + 0.28, z + 0.16, skin); for (const x of [-0.17, 0.17]) box(b, x - 0.06, y + 0.17, z + 0.02, x + 0.06, y + 0.23, z + 0.1, skin);
  return b;
}
function shepherd() {
  const b = [], coat = [0.42, 0.34, 0.26];
  for (const x of [-0.12, 0.12]) box(b, x - 0.08, -0.1, -0.09, x + 0.08, 0.8, 0.09, [0.2, 0.2, 0.24]);
  box(b, -0.26, 0.75, -0.15, 0.26, 1.45, 0.15, coat); box(b, -0.34, 0.8, -0.1, -0.26, 1.42, 0.1, coat); box(b, 0.26, 0.95, -0.35, 0.34, 1.4, 0.08, coat);
  box(b, -0.1, 1.45, -0.11, 0.1, 1.7, 0.11, [0.78, 0.58, 0.44]); box(b, -0.13, 1.66, -0.2, 0.13, 1.77, 0.13, [0.3, 0.3, 0.32]); box(b, 0.28, -0.1, -0.4, 0.32, 1.5, -0.36, WOOD);
  return b;
}
const MESHES = { rotor, sails, fisher, sail, gulet };
export const SHAPES = { ...MESHES, sheep: () => sheep(false, false), grazing: () => sheep(true, true), shepherd };
