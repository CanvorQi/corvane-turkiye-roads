// The few cars that drive about in the streets behind the main road: slowly, keeping right, giving way at corners.
import { FLEET, PAINT_COUNT } from './fleet.js';
import { makeRng } from './rng.js';
import { SIDES, STREETS } from './world.js';

const MODELS = ['serce', 'avrupa', 'imbat', 'imbat', 'lodos', 'lodos', 'talya', 'elize', 'pazar', 'dalga', 'altay', 'cadde', 'lorient', 'hatch', 'boram', 'hikawa', 'prisma', 'korsar', 'mistral', 'yara', 'site', 'sahra', 'birke', 'forum', 'aster', 'poyraz', 'kaptan', 'duman', 'kasgar', 'massif', 'spora', 'turan', 'bozkir', 'city', 'van', 'dolmus'], MOUTH = 17; // MOUTH: this close to the main road nobody goes
const NODES = new Map(); // street: [{ m, half, other, om }]
const node = (a, m, half, other, om) => { if (!NODES.has(a)) NODES.set(a, []); NODES.get(a).push({ m, half, other, om }); };
for (const r of STREETS) for (const k of r.knots) { const off = r.grid.rows[r.row].off + 0.3; node(r, k.m, k.col.half, k.col, off); node(k.col, off, r.half, r, k.m); }
const ALL = [...SIDES.filter(o => o.grid && NODES.has(o)), ...STREETS];
const long = o => o.pts.at(-1).m, least = o => (o.corners ? MOUTH : 0);
// The lane to drive in; cars are parked along the right-hand kerb of the street
const laneOf = (o, dir) => (o.way ? -0.85 : dir > 0 ? 0.85 : -1.95);
export function spotOn(o, m, dir) {
  let i = 1; while (i < o.pts.length - 1 && o.pts[i].m < m) i++;
  const p = o.pts[i - 1], q = o.pts[i], t = (m - p.m) / (q.m - p.m), u = Math.max(0, Math.min(1, t)), dx = p.dx + (q.dx - p.dx) * u, dz = p.dz + (q.dz - p.dz) * u, lat = laneOf(o, dir), l = q.m - p.m;
  return { x: p.x + (q.x - p.x) * t - dz * lat, z: p.z + (q.z - p.z) * t + dx * lat, y: p.y + (q.y - p.y) * t, h: Math.atan2(dx * dir, -dz * dir), pitch: Math.atan2((q.y - p.y) * dir, l) };
}

export class Locals {
  constructor(seed = 12) { this.rng = makeRng(seed); this.cars = []; this.key = ''; this.near = []; }
  clear() { this.cars = []; }
  gather(x, z) {
    const key = Math.round(x / 60) + ',' + Math.round(z / 60);
    if (key === this.key) return;
    this.key = key; this.near = ALL.filter(o => o.pts.some((p, i) => i % 4 === 0 && Math.hypot(p.x - x, p.z - z) < 190));
  }
  populate(x, z, count, all = false) {
    this.gather(x, z);
    this.cars = this.cars.filter(c => Math.hypot(c.x - x, c.z - z) < 260 && !(c.lost && Math.hypot(c.x - x, c.z - z) > 60));
    const want = Math.min(count, this.near.length);
    for (let tries = 0; this.cars.length < want && tries < (all ? 40 : 1); tries++) {
      const o = this.near[Math.floor(this.rng() * this.near.length)], m = least(o) + this.rng() * (long(o) - least(o)), dir = o.way || (this.rng() < 0.5 ? 1 : -1), p = spotOn(o, m, dir), d = Math.hypot(p.x - x, p.z - z);
      if (d > 200 || d < (all ? 25 : 110) || NODES.get(o).some(n => Math.abs(n.m - m) < 12) || this.cars.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 16)) continue;
      const model = MODELS[Math.floor(this.rng() * MODELS.length)], f = FLEET[model];
      this.cars.push({ model, f, paint: Math.floor(this.rng() * PAINT_COUNT), half: f.half, wide: f.wide, street: o, m, dir, v: 5, a: 0, shock: 0, mood: 0.85 + this.rng() * 0.3, cross: true, ...p });
    }
  }
  // Where to go at a crossing: anywhere one may, but not towards the main road
  choose(c, n) {
    const ways = [], on = (o, m, dir) => { if ((!o.way || o.way === dir) && m + dir * 16 > least(o) && m + dir * 14 < long(o)) ways.push({ street: o, m, dir }); };
    on(c.street, n.m, c.dir); on(n.other, n.om, 1); on(n.other, n.om, -1);
    return ways[Math.floor(this.rng() * ways.length)];
  }
  // car: the one the player drives
  step(dt, car) {
    for (const c of this.cars) {
      c.shock = Math.max(0, c.shock - dt);
      let v0 = (c.street.way ? 6.5 : 8.5) * c.mood;
      const sin = Math.sin(c.h), cos = -Math.cos(c.h), ahead = (o, wide, room) => { const dx = o.x - c.x, dz = o.z - c.z, u = dx * sin + dz * cos; return u > 0 && u < room && Math.abs(dx * cos - dz * sin) < wide ? u : Infinity; };
      for (const o of this.cars) if (o !== c) { const u = ahead(o, 1.7, 16); if (u < 16 && Math.cos(o.h - c.h) > -0.5) v0 = Math.min(v0, Math.max(0, (u - c.half - o.half - 1.6) * 0.8)); }
      { const u = ahead(car, 2, 20); if (u < 20) v0 = Math.min(v0, Math.max(0, (u - c.half - 4) * 0.7)); }
      if (c.shock) v0 = 0;
      const n = c.turn ? null : NODES.get(c.street).filter(q => (q.m - c.m) * c.dir > 0 && q !== c.passed).sort((a, b) => Math.abs(a.m - c.m) - Math.abs(b.m - c.m))[0], to = n ? Math.abs(n.m - c.m) - n.half - 4.5 : Infinity;
      if (n && to < 26) {
        if (c.at !== n) { c.at = n; c.next = this.choose(c, n); }
        const straight = c.next?.street === c.street, busy = this.cars.some(o => o !== c && o.turn && Math.hypot(o.x - c.x, o.z - c.z) < 20 && o.turn.node && (o.turn.node === n || o.turn.node.other === c.street && o.turn.node.om === n.m));
        c.side = straight || !c.next ? 0 : Math.sign(Math.sin(spotOn(c.next.street, c.next.m, c.next.dir).h - c.h));
        v0 = Math.min(v0, Math.sqrt((!c.next || busy ? 0 : straight ? 30 : 12) + 3 * Math.max(0, to)));
        if (!c.next && to < 1) c.lost = true;
        if (c.next && !busy && to < 0.4) {
          const e = c.next, far = spotOn(e.street, e.m + e.dir * ((straight ? n.half : c.street.half) + 4.5), e.dir), reach = (far.x - c.x) * sin + (far.z - c.z) * cos, p1 = straight ? { x: (c.x + far.x) / 2, z: (c.z + far.z) / 2 } : { x: c.x + sin * reach, z: c.z + cos * reach };
          c.turn = { node: n, p0: { x: c.x, y: c.y, z: c.z }, p1, p2: far, u: 0, long: Math.max(2, (Math.hypot(p1.x - c.x, p1.z - c.z) + Math.hypot(far.x - p1.x, far.z - p1.z)) * 0.93), to: { street: e.street, m: e.m + e.dir * ((straight ? n.half : c.street.half) + 4.5), dir: e.dir } };
        }
      } else if (!n && !c.turn && (c.dir > 0 ? long(c.street) - c.m : c.m - least(c.street)) < 8) { v0 = 0; c.lost = true; }
      if (c.turn) v0 = Math.min(v0, 5);
      c.a = Math.max(-6, Math.min(1.6, (v0 - c.v) * 2)); c.v = Math.max(0, c.v + c.a * dt);
      c.left = c.shock > 0 || c.side < 0; c.right = c.shock > 0 || c.side > 0;
      if (c.turn) {
        const q = c.turn, { p0, p1, p2 } = q; q.u = Math.min(1, q.u + c.v * dt / q.long);
        const u = q.u, w = 1 - u, on = k => w * w * p0[k] + 2 * w * u * p1[k] + u * u * p2[k], dx = w * (p1.x - p0.x) + u * (p2.x - p1.x), dz = w * (p1.z - p0.z) + u * (p2.z - p1.z);
        Object.assign(c, { x: on('x'), z: on('z'), y: p0.y + (p2.y - p0.y) * u, h: Math.atan2(dx, -dz), pitch: Math.atan2(p2.y - p0.y, q.long) });
        if (u >= 1) { Object.assign(c, q.to); c.passed = NODES.get(c.street).find(k => Math.abs(k.m - c.m) < 12); c.turn = null; c.at = null; c.side = 0; }
        continue;
      }
      c.m += c.v * c.dir * dt;
      Object.assign(c, spotOn(c.street, c.m, c.dir));
    }
  }
}
