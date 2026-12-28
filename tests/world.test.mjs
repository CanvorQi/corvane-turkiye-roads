import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../js/cars.js';
import { makeCar, place, step } from '../js/physics.js';
import * as world from '../js/world.js';

const { LENGTH, N, RISE, STEP, road } = world;

test('the road runs from Izmir to Isparta at the real heights, and a car can climb all of it', () => {
  const up = name => { const t = world.TOWNS.find(q => q.name === name); return road[Math.min(N - 1, Math.round(t.s / STEP))].y * RISE; };
  for (const [name, real] of [['AYDIN', 65], ['NAZİLLİ', 85], ['ÇARDAK', 860], ['DİNAR', 870], ['ISPARTA', 1035]]) assert.ok(Math.abs(up(name) - real) < 70, `${name} at ${up(name).toFixed(0)} m`);
  assert.ok(LENGTH > 40000);
  assert.ok(road.every(p => Math.abs(p.grade) < 0.12));
  assert.deepEqual(['İZMİR', 'AYDIN', 'DENİZLİ', 'ISPARTA'].filter(n => !world.townAt(Math.min(LENGTH - 1, world.TOWNS.find(t => t.name === n).s)).city), []);
});

test('a car can drive every side road to its village', () => {
  assert.ok(world.SIDES.length > 8);
  for (const { name, pts } of world.SIDES) for (const [i, p] of pts.entries()) {
    assert.ok(Math.abs(p.grade) < 0.2, `${name} too steep`);
    assert.ok(world.terrain(p.x, p.z) < world.ground(p.x, p.z) + 0.1, `${name} buried at point ${i}`);
    const c = Object.assign(makeCar(CARS.regent), { x: p.x, z: p.z, h: Math.atan2(p.dx, -p.dz), vx: 1 });
    world.collide(c);
    assert.ok(Math.hypot(c.x - p.x, c.z - p.z) < 1e-6, `${name} blocked at point ${i}`);
  }
});

test('project undoes point', () => {
  for (let s = 30; s < LENGTH - 30; s += 97) for (const lat of [-9, -2, 3, 11]) {
    const p = world.point(s, lat), q = world.project(p.x, p.z);
    assert.ok(Math.abs(q.s - s) < 1 && Math.abs(q.lat - lat) < 0.3, `s ${s} lat ${lat} -> ${q.s.toFixed(1)} ${q.lat.toFixed(2)}`);
  }
});

test('the land never covers the road, and there is no step at its edge', () => {
  for (let s = 10; s < LENGTH - 10; s += 7) for (const k of [-1, 0, 1]) {
    const w = world.halfWidth(s), p = world.point(s, k * (w - 0.1));
    assert.ok(world.terrain(p.x, p.z) < p.y - 0.05, `land over road at s ${s} side ${k}`);
    if (!k) continue;
    const q = world.point(s, k * (w + 0.1));
    assert.ok(Math.abs(world.ground(q.x, q.z) - world.ground(p.x, p.z)) < 0.15, `step at s ${s}`);
  }
});

test('nothing solid stands on the tarmac', () => {
  for (let s = 5; s < LENGTH - 5; s += 3) for (const dir of [-1, 1]) {
    const p = world.point(s, world.lane(s, dir)), c = Object.assign(makeCar(CARS.regent), { x: p.x, z: p.z, h: world.heading(s, dir), vx: 1 });
    world.collide(c);
    assert.ok(Math.hypot(c.x - p.x, c.z - p.z) < 1e-6, `pushed at s ${s}`);
  }
});

test('rails and buildings stop a car', () => {
  assert.ok(world.RAILS.length > 0, 'no rails anywhere');
  const [a, b, side] = world.RAILS[0], s = (a + b) / 2 * STEP, p = world.point(s, side * (world.halfWidth(s) - 2)), h = world.heading(s) + side * 0.4;
  const c = makeCar(CARS.lodos);
  place(c, world, p.x, p.z, h);
  c.vx = Math.sin(h) * 25; c.vz = -Math.cos(h) * 25;
  for (let i = 0; i < 60; i++) { step(c, 1 / 120, { throttle: 0, steer: 0, handbrake: false }, world); world.collide(c); }
  assert.ok(Math.abs(world.project(c.x, c.z).lat) < world.halfWidth(s) + 0.5, 'went through the rail');
});
