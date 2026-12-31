// Calm traffic around the player: keeps its distance, keeps right, overtakes where the road is divided, stops at red.
import { FLEET, PAINT_COUNT } from './fleet.js';
import { Locals } from './locals.js';
import { makeRng } from './rng.js';
import { FORKS, JUNCTIONS, OVERTAKE, apart, fix, ground, halfWidth, lane, limitAt, narrow, point, runOf } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const LEVELS = [{ name: 'YOK', cars: 0 }, { name: 'SAKİN', cars: 12 }, { name: 'NORMAL', cars: 20 }, { name: 'YOĞUN', cars: 32 }];
const REACH = 720, QUIET = 380;             // cars appear between these distances and vanish beyond the first
const CYCLE = [15, 2.5, 8];                 // green, amber and red for the main road, in seconds
export const STOP = 15.5;                   // from the middle of a junction to the stop line

export function phase(j, t) {
  const total = CYCLE[0] + CYCLE[1] + CYCLE[2], at = (t + j.s * 0.37) % total;
  return at < CYCLE[0] ? { light: 'green', left: CYCLE[0] - at } : at < CYCLE[0] + CYCLE[1] ? { light: 'amber', left: CYCLE[0] + CYCLE[1] - at } : { light: 'red', left: total - at };
}

const TWINS = new Map(FORKS.map(l => [l, FORKS.filter(q => runOf(q.s) === runOf(l.s) && Math.abs(q.s - l.s) < 40)])); // forks that share their stretch of road
const across = (s, dir, k) => dir * mix(mix(Math.abs(lane(s, 1)), OVERTAKE, k), Math.abs(lane(s, 1)), narrow(s));

export class Traffic {
  constructor(seed = 7) { this.rng = makeRng(seed); this.cars = []; this.cross = []; this.time = 0; this.events = []; this.count = LEVELS[1].cars; this.care = 1; this.queued = new Set(); this.locals = new Locals(); }

  clear() { this.cars = []; this.cross = []; this.queued.clear(); this.locals.clear(); }
  // The streets behind the main road, wherever the player's car is
  streets(dt, car, all = false) { this.locals.populate(car.x, car.z, Math.round(this.count * 0.6), all); this.locals.step(dt, car); }

  pick() {
    const list = Object.entries(FLEET);
    let r = this.rng() * list.reduce((n, [, f]) => n + f.share, 0);
    return list.find(([, f]) => (r -= f.share) < 0)?.[0] || 'lodos';
  }

  make(model, s, dir, k = 0) {
    const f = FLEET[model], c = { model, f, paint: Math.floor(this.rng() * PAINT_COUNT), s, dir, k, off: 0, want: 0, v: 0, a: 0, shock: 0, wait: 0, think: this.rng(), mood: 0.94 + this.rng() * 0.12, half: f.half, wide: f.wide, h: 0, pitch: 0 };
    c.v = this.cruise(c); c.v = this.pace(c);
    this.put(c);
    return c;
  }
  cruise(c) { return Math.min(c.f.pace[1], limitAt(c.s) / 3.6 * c.f.pace[0]) * c.mood * this.care; }

  // Cruise, but be slow enough by the time a lower limit or a bend arrives
  pace(c) {
    let v0 = this.cruise(c);
    for (let d = 15; d < 25 + c.v * c.v / 3; d += 20) { const v = limitAt(c.s + d * c.dir) / 3.6 * Math.min(1, c.f.pace[0]) * c.mood; v0 = Math.min(v0, Math.sqrt(v * v + 2 * 1.6 * d)); }
    return v0;
  }

  // Places the body on the road from where the car is along it
  put(c) {
    if (c.turn) { // from one road into another
      const { p0, p1, p2, u } = c.turn, w = 1 - u, on = k => w * w * p0[k] + 2 * w * u * p1[k] + u * u * p2[k], dx = w * (p1.x - p0.x) + u * (p2.x - p1.x), dz = w * (p1.z - p0.z) + u * (p2.z - p1.z), lat = across(c.s, c.dir, 0);
      Object.assign(c, { x: on('x'), z: on('z'), y: mix(p0.y, p2.y, u), h: Math.atan2(dx, -dz), pitch: 0, lat, to: lat });
      return;
    }
    const e = Math.min(2.2, c.half * 0.6), at = d => { const s = fix(c.s + d * c.dir); return point(s, across(s, c.dir, c.k) + c.off); };
    const p = at(0), a = at(-e), b = at(e), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    Object.assign(c, { x: p.x, z: p.z, y: p.y, h: Math.atan2(b.x - a.x, -(b.z - a.z)) - (c.lean || 0) * c.dir, pitch: Math.atan2(b.y - a.y, l), lat: across(c.s, c.dir, c.k) + c.off, to: across(c.s, c.dir, c.want) + c.off });
  }

  // Cars come and go out of sight. all: also fill the road nearby, at the start of a drive
  populate(ps, all) {
    const run = runOf(ps), inside = (s, d) => { const r = runOf(s); return s > r.from + d && s < r.to - d; };
    this.cars = this.cars.filter(c => apart(fix(c.s), ps) < REACH && (c.turn || inside(c.s, 4)));
    for (let tries = 0; this.cars.length < this.count && tries < (all ? 200 : 2); tries++) {
      const d = (this.rng() < 0.65 ? 1 : -1) * mix(all ? 45 : QUIET, REACH - 20, this.rng()), dir = this.rng() < 0.5 ? 1 : -1;
      let s = ps + d;
      // Some come along the other road of a fork nearby
      for (const l of FORKS) {
        const off = runOf(l.end) === run;
        if (!off && runOf(l.s) !== run) continue;
        const rest = Math.abs(d) - Math.abs(ps - (off ? l.end : l.s));
        if (rest > 40 && (off || this.rng() < 0.4)) s = off ? l.s + Math.sign(d) * rest : l.end + l.out * rest;
      }
      if (runOf(s) === run && Math.abs(s - ps) < (all ? 45 : QUIET) || !inside(s, 30) || this.cars.some(c => c.dir === dir && Math.abs(c.s - s) < 26 + c.half) || JUNCTIONS.some(j => Math.abs(j.s - s) < 24 || (j.s - s) * dir > 0 && (j.s - s) * dir < 90)) continue; // nor where there is no room left to stop for the lights
      this.cars.push(this.make(this.pick(), s, dir));
    }
    if (this.cars.length > this.count) this.cars.length = this.count;
  }

  // Gap and speed of whatever is in, or moving into, the strip of road ahead around lat; back looks behind instead
  look(c, lat, player, back = false) {
    let gap = Infinity, v = 0, who = null;
    // Whoever is turning off still fills the lane being left for a moment
    const gone = this.cars.filter(o => o.turn && o !== c && o.turn.u < 0.75).map(o => ({ ...o.turn.was, v: o.v * 0.5, half: o.half, wide: o.wide }));
    // and whoever turns left bars the lanes it crosses
    for (const o of this.cars) if (o.turn?.left && o !== c && o.turn.u < 0.8) { const { l } = o.turn, w = halfWidth(l.s) / 2; const cut = o.turn.off ? 6 : 0; gone.push({ s: l.s - l.side * cut, lat: l.side * w, dir: l.side, v: 0, half: 3 + cut, wide: w - 0.5 }); }
    for (const o of player ? [...this.cars, ...gone, player] : gone.length ? [...this.cars, ...gone] : this.cars) {
      if (o === c || Math.min(Math.abs(o.lat - lat), Math.abs((o.to ?? o.lat) - lat)) > (o.wide + c.wide) * 1.05) continue;
      const d = (o.s - c.s) * c.dir * (back ? -1 : 1), free = d - o.half - c.half;
      if (d > 0 && free < gap) { gap = free; v = o.v * (o.dir === c.dir ? 1 : -1); who = o; }
    }
    return { gap, v, who };
  }

  // The player flashes or hoots: whoever dawdles in the left lane ahead moves over
  nudge(p) { if (p) for (const c of this.cars) if (c.dir === p.dir && c.want === 1 && (c.s - p.s) * p.dir > 0 && Math.abs(c.s - p.s) < 80 && Math.abs(c.lat - p.lat) < 2.5) { c.yield = 6; c.think = Math.min(c.think, 0.3); } }

  // player: null, or { s, lat, dir, v, half, wide } from the car being driven
  step(dt, player) {
    this.time += dt; this.dt = dt;
    for (const c of this.cars) this.drive(c, dt, player);
    for (const c of this.cars) this.put(c);
    this.crossing(dt, player);
  }

  // Turns where two roads meet: right, or left across the other lanes. Returns the speed this allows, and starts the turn when the way is free
  fork(c, player) {
    let v = Infinity;
    c.bound = false;
    for (const l of FORKS) {
      const off = runOf(l.end) === runOf(c.s);
      if (off ? c.dir === l.out : runOf(l.s) !== runOf(c.s)) continue;
      const d = ((off ? l.end : l.s) - c.s) * c.dir;
      if (d < -2 || d > 230) continue;
      if (c.asked !== l && (off || d > 60)) {
        const light = !c.f.heavy && !c.f.build, even = narrow(l.s) === narrow(l.s + 200 * c.dir) && narrow(l.s) === narrow(l.s - 200 * c.dir);
        c.asked = l; c.delay = 0; c.exit = light && this.rng() < 0.3 && (c.dir === l.side || even); c.across = off && light && this.rng() < 0.4;
      }
      if (!off && !(c.exit && c.asked === l)) continue;
      const left = off ? c.across : c.dir !== l.side, wide = left && !off && !narrow(l.s);
      // Not over in the left lane in time, or kept waiting for too long: another day
      if (left && (c.delay > 14 || wide && d < 40 && c.k < 0.9)) { if (off) c.across = false; else { c.exit = false; continue; } }
      c.bound = left && !off ? 'left' : 'right';
      c.blink = left ? 'left' : 'right';
      const room = d - (off ? c.half + 4 : 12), dir = off ? (left ? -l.side : l.side) : l.out, s = off ? l.s + dir * 17 : l.end + dir * 13, others = player ? [...this.cars, player] : this.cars;
      // Nobody else may be in the middle of a turn when somebody crosses, and those on the lanes to be crossed must be far enough away
      const busy = this.cars.some(o => o !== c && o.turn && TWINS.get(l).includes(o.turn.l) && (left || o.turn.left));
      const coming = left && others.some(o => { if (o === c || o.turn || runOf(o.s) !== runOf(l.s) || o.dir !== l.side) return false; const gap = (l.s - o.s) * o.dir; return gap > -o.half - 9 && gap < 30 + o.v * 7; });
      const free = !busy && !coming && !others.some(o => { if (o === c || runOf(o.s) !== runOf(s) || o.dir !== dir) return false; const gap = (s - o.s) * dir; return gap > -o.half - c.half - 4 && gap < (off ? 34 + o.v * (left ? 6.5 : 4) : 26) && (off && !left ? Math.abs(o.lat) > 5 || (o.to !== undefined && Math.abs(o.to) > 5) : true); });
      v = Math.min(v, Math.sqrt((free ? 25 : 0) + 2 * 1.5 * Math.max(0, room)));
      if (left && !free && room < 3) c.delay += this.dt;
      if (free && room < 0.6 && (wide ? c.k > 0.9 : c.k < 0.05) && !c.shock) {
        const p2 = point(s, across(s, dir, 0)), p0 = { x: c.x, y: c.y, z: c.z }, sin = Math.sin(c.h), cos = -Math.cos(c.h), reach = (p2.x - c.x) * sin + (p2.z - c.z) * cos, p1 = { x: c.x + sin * reach, z: c.z + cos * reach };
        const long = (Math.hypot(p1.x - p0.x, p1.z - p0.z) + Math.hypot(p2.x - p1.x, p2.z - p1.z)) * 0.5 + Math.hypot(p2.x - p0.x, p2.z - p0.z) * 0.5;
        c.turn = { l, left, off, p0, p1, p2, u: 0, long, s, was: { s: c.s, lat: c.lat, dir: c.dir } };
        Object.assign(c, { dir, s: s - dir * long, k: 0, want: 0, off: 0, lean: 0, exit: false, pass: false });
        return v;
      }
    }
    return v;
  }
  turning(c, dt, player) {
    const q = c.turn, ahead = this.look(c, c.lat, player), nx = c.x + Math.sin(c.h) * (c.half + 2.5), nz = c.z - Math.cos(c.h) * (c.half + 2.5);
    let v0 = Math.min(5.5, Math.max(0, (ahead.gap - 3) * 0.7 + Math.max(0, ahead.v)));
    if (c.shock || player && player.x !== undefined && Math.hypot(player.x - nx, player.z - nz) < 3.6) v0 = 0;
    c.shock = Math.max(0, c.shock - dt);
    c.a = clamp((v0 - c.v) * 2, -6, 1.5); c.v = Math.max(0, c.v + c.a * dt);
    c.s += c.v * c.dir * dt; q.u += c.v * dt / q.long;
    // The path is quicker at one end than at the other, which hardly shows at this speed
    if (q.u >= 1) { c.s = q.s; c.turn = null; c.asked = null; }
    c.left = c.shock > 0 || q.left; c.right = c.shock > 0 || !q.left;
  }

  drive(c, dt, player) {
    if (c.turn) { this.turning(c, dt, player); return; }
    const { f } = c, A = f.heavy ? 0.7 : 1.5, B = 2.6, right = across(c.s, c.dir, 0), left = across(c.s, c.dir, 1);
    c.shock = Math.max(0, c.shock - dt); c.yield = Math.max(0, (c.yield || 0) - dt);

    const v0 = Math.max(0.3, Math.min(this.pace(c), this.fork(c, player))), here = this.look(c, c.lat, player), there = Math.abs(c.to - c.lat) > 0.3 ? this.look(c, c.to, player) : here, ahead = there.gap < here.gap ? there : here;
    let a = A * (1 - (c.v / Math.max(1, v0)) ** 4);
    const follow = (gap, v) => { const want = 3 + Math.max(0, c.v * 1.3 + c.v * (c.v - v) / (2 * Math.sqrt(A * B))); a = Math.min(a, A * (1 - (c.v / Math.max(1, v0)) ** 4 - (want / Math.max(0.3, gap)) ** 2)); };
    if (c.turn) return;
    if (ahead.who) follow(ahead.gap, ahead.v);
    if (c.bound && c.v > v0) a = Math.min(a, (v0 - c.v) * 2.5);

    // Lights: stop for amber and red when there is still room to
    c.held = false;
    for (const j of JUNCTIONS) {
      const d = (j.s - c.s) * c.dir - STOP - c.half;
      if (d < -1.5 || d > 130 || phase(j, this.time).light === 'green' || c.v * c.v / 2 / 4.5 > d + 1.5) continue;
      follow(Math.max(0.3, d + 1.5), 0); c.held = true;
    }
    if (c.shock) a = -5;
    c.a += (clamp(a, -7, A) - c.a) * Math.min(1, dt * 6);
    c.v = Math.max(0, c.v + c.a * dt);
    if (c.v < 0.05 && a < 0.05) { c.v = 0; c.a = Math.min(0, c.a); }
    c.s += c.v * c.dir * dt;

    // Which lane. A narrowing road brings everybody back to the right in time
    c.think -= dt;
    const closing = narrow(c.s + c.dir * 220) > 0 || narrow(c.s) > 0;
    if (c.think < 0 && !c.shock) {
      c.think = 0.8 + this.rng() * 0.6;
      const free = (lat, gap) => { const p = this.look(c, lat, player), q = this.look(c, lat, player, true); return p.gap > gap && (q.gap > 9 + Math.max(0, q.v - c.v) * 3.5); };
      if (c.bound === 'left' && !narrow(c.s)) { if (free(left, 8)) c.want = 1; }
      else if (closing || c.bound) c.want = 0;
      else if (c.want === 0 && !c.yield && ahead.who && ahead.gap < 26 + c.v * 1.3 && ahead.v < v0 - 2 && !c.held && !f.build && free(left, 12 + c.v * 0.9)) c.want = 1;
      else if (c.want === 1 && free(right, c.yield ? 6 + c.v * 0.6 : 22 + c.v * 1.6)) c.want = 0;
      else if (c.want === 1 && c.k < 0.05 && !free(left, 8)) c.want = 0;
    }
    const was = c.lat;
    // Never into somebody alongside
    const goingTo = across(c.s, c.dir, c.want), beside = Math.abs(goingTo + c.off - c.lat) > 0.05 && (player ? [...this.cars, player] : this.cars).some(o => o !== c && Math.abs(o.s - c.s) < o.half + c.half + 1.5 && (o.lat - c.lat) * (goingTo + c.off - c.lat) > 0 && Math.abs(o.lat - c.lat) < 5);
    if (!beside) c.k = clamp(c.k + clamp(c.want - c.k, -dt * 0.42, dt * 0.42) * clamp(c.v / 6, 0.3, 1), 0, 1);

    // Behind a player who has stopped on a narrow road: a word with the horn, then round them when nobody is coming
    const stuck = ahead.who && ahead.who === player && Math.abs(ahead.v) < 1 && ahead.gap < 9 && !c.held;
    c.wait = stuck ? c.wait + dt : ahead.who === player && c.pass ? c.wait : Math.max(0, c.wait - dt * 3);
    if (stuck && !player.hazard && c.wait > 3 && c.wait - dt <= 3) this.events.push({ type: 'horn', x: c.x, z: c.z });
    let goal = 0;
    if (player && (c.wait > (player.hazard ? 1.5 : 5) || c.pass)) { // hazard lights say it at once
      const d = (player.s - c.s) * c.dir, clear = !this.cars.some(o => o.dir !== c.dir && (o.s - c.s) * c.dir > -5 && (o.s - c.s) * c.dir < 140);
      c.pass = Math.abs(player.v) < 1.5 && d > -c.half - player.half - 3 && d < 30 && (clear || c.pass);
      if (c.pass) goal = clamp(player.lat - Math.sign(player.lat || c.dir) * (player.wide + c.wide + 0.9) - across(c.s, c.dir, c.k), -4.4, 4.4);
    }
    // Signals: left to overtake, right to come back
    c.left = c.shock > 0 || !!c.pass || c.want > c.k + 0.02 || c.bound && c.blink === 'left'; c.right = c.shock > 0 || c.want < c.k - 0.02 || c.bound && c.blink === 'right';
    c.off += clamp(goal - c.off, -dt, dt) * (c.shock ? 0 : 1);
    c.lean = clamp((across(c.s, c.dir, c.k) + c.off - was) / dt / Math.max(4, c.v) * -0.5, -0.2, 0.2) * (narrow(c.s) ? 0.3 : 1);
  }

  // A car or two waits at the side street and goes over while the main road has red
  crossing(dt, player) {
    if (player) for (const j of JUNCTIONS) {
      const near = Math.abs(j.s - player.s) < 420, p = phase(j, this.time);
      if (near && this.count && !this.queued.has(j) && p.light === 'green') {
        this.queued.add(j);
        const side = this.rng() < 0.5 ? 1 : -1, n = 1 + Math.floor(this.rng() * 2);
        for (let i = 0; i < n; i++) { const model = ['serce', 'hatch', 'lodos', 'city', 'van', 'talya', 'korsar', 'duman', 'sahra', 'elize'][Math.floor(this.rng() * 10)], f = FLEET[model]; this.cross.push({ model, f, paint: Math.floor(this.rng() * PAINT_COUNT), j, side, at: -halfWidth(j.s) - 5 - i * 7, v: 0, half: f.half, wide: f.wide, a: 0, shock: 0, cross: true, y: 0, h: 0, pitch: 0 }); }
      }
      if (!near) this.queued.delete(j);
    }
    this.cross = this.cross.filter(c => c.at < halfWidth(c.j.s) + 86 && player && Math.abs(c.j.s - player.s) < 460);
    for (const c of this.cross) {
      c.shock = Math.max(0, c.shock - dt);
      const p = phase(c.j, this.time), edge = -halfWidth(c.j.s) - 3, waiting = c.at < edge, go = p.light === 'red' && p.left > 5.2 && p.left < CYCLE[2] - 1.2;
      let v0 = waiting && !go ? Math.max(0, Math.min(6, (edge - 2 - c.at) * 0.8)) : 9.5;
      for (const o of this.cross) if (o !== c && o.j === c.j && o.at > c.at) v0 = Math.min(v0, Math.max(0, (o.at - c.at - o.half - c.half - 1.8) * 0.8 + o.v * 0.5));
      const along = player ? (player.s - c.j.s) * c.side : 99; // the player standing in the way, or about to be
      if (player && Math.abs(along - 1.9) < player.half + 2 + Math.abs(player.v) * 1.2) { const d = player.lat * c.side - c.at; if (d > 0 && d < 11 + c.half) v0 = 0; }
      if (c.shock) v0 = 0;
      c.a = clamp((v0 - c.v) * 2, -7, 2); c.v = Math.max(0, c.v + c.a * dt);
      c.at += c.v * dt;
      const lat = c.at * c.side, spot = u => point(c.j.s + c.side * 1.9, u), q = spot(lat), n = spot(lat + c.side);
      Object.assign(c, { x: q.x, z: q.z, y: ground(q.x, q.z), h: Math.atan2(n.x - q.x, -(n.z - q.z)) });
      const e = c.half * 0.6, s = Math.sin(c.h), k = -Math.cos(c.h);
      c.pitch = Math.atan2(ground(q.x + s * e, q.z + k * e) - ground(q.x - s * e, q.z - k * e), e * 2);
    }
  }

  all() { return this.cross.length || this.locals.cars.length ? [...this.cars, ...this.cross, ...this.locals.cars] : this.cars; }

  // Keeps the player's car out of the others. Nobody is hurt: speeds are shared out and the other car stops for a moment.
  // Returns how hard they met, in m/s
  collide(p) {
    let hit = 0;
    for (const c of this.all()) {
      if (Math.hypot(c.x - p.x, c.z - p.z) > c.half + 5) continue;
      const sin = Math.sin(c.h), cos = Math.cos(c.h), n = Math.max(2, Math.ceil(c.half / c.wide)), share = c.f.mass / (c.f.mass + p.spec.mass);
      for (const f of p.spec.circles) for (let i = 0; i < n; i++) {
        const d = mix(-c.half + c.wide, c.half - c.wide, i / (n - 1)), ps = Math.sin(p.h), pc = Math.cos(p.h);
        const dx = p.x + ps * f - c.x - sin * d, dz = p.z - pc * f - c.z + cos * d, l = Math.hypot(dx, dz) || 0.01, deep = p.spec.radius + c.wide - l;
        if (deep <= 0) continue;
        const nx = dx / l, nz = dz / l, v = (p.vx - sin * c.v) * nx + (p.vz + cos * c.v) * nz;
        p.x += nx * deep * (c.cross ? 1 : share); p.z += nz * deep * (c.cross ? 1 : share);
        if (!c.cross && !c.turn) { const back = deep * (1 - share), q = point(c.s, 1), o = point(c.s, 0); c.s -= (nx * sin - nz * cos) * c.dir * back; c.off = clamp(c.off - (nx * (q.x - o.x) + nz * (q.z - o.z)) * back, -2.5, 2.5); }
        if (v >= 0) continue;
        hit = Math.max(hit, -v);
        p.vx -= nx * v * 1.1 * share; p.vz -= nz * v * 1.1 * share;
        p.yaw += clamp((pc * nx + ps * nz) * f * -v * 0.02, -0.3, 0.3);
        c.v = Math.max(0, c.v + (nx * sin - nz * cos) * v * 1.1 * (1 - share));
        if (-v > 1) { if (!c.shock) this.events.push({ type: 'horn', x: c.x, z: c.z }); c.shock = 2.5; }
      }
    }
    return hit;
  }
}

// The player as the traffic sees them; null when they are off the road
export function asSeen(car, at, along, hazard = false) {
  if (!at || Math.abs(at.lat) > halfWidth(at.s) + 1) return null;
  const v = car.forward * along;
  return { s: at.s, lat: at.lat, dir: v < 0 ? -1 : 1, v: Math.abs(v), half: car.spec.half, wide: car.spec.wide, hazard, x: car.x, z: car.z };
}
