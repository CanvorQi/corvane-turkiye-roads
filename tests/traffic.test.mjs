import test from 'node:test';
import assert from 'node:assert/strict';
import { JUNCTIONS, LENGTH, halfWidth, limitAt, narrow } from '../js/world.js';
import { FLEET } from '../js/fleet.js';
import { STOP, Traffic, phase } from '../js/traffic.js';

const DT = 1 / 30;
// Follows a player who drives along the right-hand lane, and calls look() on every step
function follow(from, to, speed, look, count = 32, seed = 3) {
  const t = new Traffic(seed), dir = Math.sign(to - from);
  t.count = count;
  t.populate(from, true);
  for (let s = from; (to - s) * dir > 0; s += speed * dir * DT) { t.populate(s); t.step(DT, null, s); look(t, s); }
  return t;
}
const strips = [[400, 2600], [LENGTH * 0.35, LENGTH * 0.35 + 2200], [LENGTH * 0.62, LENGTH * 0.62 - 2200], [LENGTH - 2600, LENGTH - 400]];

test('vehicles never drive through one another and stay on the road', () => {
  for (const [a, b] of strips) {
    let worst = 0, off = 0, fast = 0;
    follow(a, b, 18, t => {
      for (const c of t.cars) {
        off = Math.max(off, Math.abs(c.lat) + c.wide - halfWidth(c.s));
        fast = Math.max(fast, c.v * 3.6 - limitAt(c.s) * 1.1);
        for (const o of t.cars) if (o !== c && Math.abs(o.lat - c.lat) < (o.wide + c.wide) * 0.9) worst = Math.max(worst, o.half + c.half - Math.abs(o.s - c.s));
      }
    });
    assert.ok(worst < 0.3, `overlap ${worst.toFixed(2)} m between ${a | 0} and ${b | 0}`);
    assert.ok(off < 0.2, `${off.toFixed(2)} m off the road between ${a | 0} and ${b | 0}`);
    assert.ok(fast < 25, `${fast.toFixed(0)} km/h above the limit`);
  }
});

test('nobody passes the stop line on red, and queues move off on green', () => {
  let ran = 0, stopped = 0, passed = 0;
  for (const j of JUNCTIONS.slice(0, 5)) {
    const t = new Traffic(5), before = new Map();
    t.count = 24; t.populate(j.s, true);
    for (let i = 0; i < 90 / DT; i++) {
      t.populate(j.s); t.step(DT, null);
      for (const c of t.cars) {
        const d = (j.s - c.s) * c.dir - STOP - c.half, was = before.get(c);
        if (was > 0 && d <= 0) { passed++; const p = phase(j, t.time); if (p.light === 'red' && p.left < 7) ran++; }
        if (c.v < 0.1 && d > 0 && d < 20) stopped++;
        before.set(c, d);
      }
    }
  }
  assert.ok(passed > 20, `only ${passed} went through`);
  assert.ok(stopped > 0, 'nobody ever stopped');
  assert.equal(ran, 0);
});

test('slower vehicles are overtaken where the road is divided, never where it is narrow', () => {
  let left = 0, wrong = 0;
  for (const [a, b] of strips) follow(a, b, 18, t => { for (const c of t.cars) if (c.k > 0.9 && !narrow(c.s)) left++; else if (narrow(c.s) === 1 && c.k > 0.5) wrong++; });
  assert.ok(left > 0, 'nobody overtakes');
  assert.equal(wrong, 0);
});

test('traffic gets round a player who has stopped in a narrow lane', () => {
  const s = [...Array(Math.floor(LENGTH / 10)).keys()].map(i => i * 10).find(s => s > 800 && [-150, -75, 0, 75, 150].every(d => narrow(s + d) === 1) && JUNCTIONS.every(j => Math.abs(j.s - s) > 200));
  assert.ok(s, 'no narrow stretch');
  const t = new Traffic(9), player = { s, lat: 1.75, dir: 1, v: 0, half: 2.1, wide: 0.85 };
  t.count = 1; t.cars.push(t.make('lodos', s - 120, 1));
  const c = t.cars[0];
  let near = Infinity;
  for (let i = 0; i < 60 / DT && c.s < s + 40; i++) { t.step(DT, player); if (Math.abs(c.s - s) < c.half + player.half) near = Math.min(near, Math.abs(c.lat - player.lat) - c.wide - player.wide); }
  assert.ok(c.s >= s + 40, 'still waiting behind');
  assert.ok(near > 0, `touched by ${-near} m`);
  assert.ok(t.events.some(e => e.type === 'horn'));
});

test('running into somebody pushes the car back out and never throws it about', async () => {
  const { CARS } = await import('../js/cars.js'), { makeCar, place } = await import('../js/physics.js'), world = await import('../js/world.js');
  for (const model of ['serce', 'truck']) for (const speed of [4, 25]) {
    const t = new Traffic(2), car = makeCar(CARS.lodos), s = 3000, h = world.heading(s), p = world.point(s, world.lane(s, 1));
    t.cars.push(t.make(model, s + 20, 1)); t.cars[0].v = 0; t.cars[0].shock = 9;
    place(car, world, p.x, p.z, h); car.vx = Math.sin(h) * speed; car.vz = -Math.cos(h) * speed;
    const o = t.cars[0];
    let hit = 0, top = 0, deep = 0;
    for (let i = 0; i < 600; i++) { car.x += car.vx / 120; car.z += car.vz / 120; if (i % 2) t.step(1 / 60, null); hit = Math.max(hit, t.collide(car)); top = Math.max(top, Math.hypot(car.vx, car.vz)); const q = world.project(car.x, car.z); if (Math.abs(q.lat - o.lat) < 1) deep = Math.max(deep, q.s - o.s + o.half); }
    assert.ok(hit > speed * 0.5, `${model} at ${speed}: no contact`);
    assert.ok(top <= speed * 1.1 && [car.x, car.z, car.yaw].every(Number.isFinite), `${model} at ${speed}: thrown at ${top} m/s`);
    assert.ok(deep < 0.3, `${model} at ${speed}: ${deep.toFixed(2)} m inside`);
  }
});

test('a slow car in the left lane signals and moves over when flashed', () => {
  const s = 3000, player = { s, lat: 4.35, dir: 1, v: 25, half: 2.2, wide: 0.9 }, t = new Traffic(4);
  t.cars.push(t.make('serce', s + 40, 1, 1)); const c = t.cars[0];
  c.want = 1; c.think = 5; t.put(c); player.lat = c.lat;
  t.nudge(player);
  let signalled = false;
  for (let i = 0; i < 6 / DT; i++) { player.s += c.v * DT; t.step(DT, player); signalled ||= c.right && !c.left; }
  assert.ok(signalled, 'no signal');
  assert.ok(c.k < 0.05, 'still in the left lane');
});

test('every model has a mesh of a sensible size', async () => {
  const { vehicle } = await import('../js/fleet.js');
  for (const [k, f] of Object.entries(FLEET)) {
    const m = vehicle(k, 0);
    assert.equal(m.length % 30, 0, k);
    let x = 0, z = 0;
    for (let i = 0; i < m.length; i += 10) { assert.ok([m[i], m[i + 1], m[i + 2]].every(Number.isFinite), k); x = Math.max(x, Math.abs(m[i])); z = Math.max(z, Math.abs(m[i + 2])); }
    assert.ok(Math.abs(x - f.wide) < 0.35 && Math.abs(z - f.half) < 0.35, `${k}: ${x.toFixed(2)} x ${z.toFixed(2)}`);
  }
});
