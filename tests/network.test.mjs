import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../js/cars.js';
import { makeCar } from '../js/physics.js';
import { nextTurn, wayTo } from '../js/route.js';
import { Traffic } from '../js/traffic.js';
import * as world from '../js/world.js';

const { FORKS, RUNS, TOWNS } = world, DT = 1 / 30, at = name => TOWNS.find(t => t.name === name).s;

test('the shortest way is found, over either road', () => {
  assert.equal(wayTo(at('İZMİR'), at('ISPARTA')).legs.length, 1);
  assert.equal(wayTo(at('İZMİR'), at('BURDUR')).legs[0].fork, FORKS[0]);
  assert.equal(wayTo(at('ISPARTA'), at('AĞLASUN')).legs[0].fork, FORKS[1]);
  assert.equal(wayTo(at('BURDUR'), at('EĞİRDİR')).legs.length, 2);
  const back = wayTo(at('BURDUR'), at('İZMİR'));
  assert.equal(back.legs[1].to, at('İZMİR'));
  // From Izmir the Burdur road goes off to the right, so from Isparta to the left; from Burdur, Izmir is to the left
  assert.equal(nextTurn(wayTo(at('DİNAR'), at('BURDUR'))).turn, 1);
  assert.equal(nextTurn(back).turn, -1);
  assert.equal(nextTurn(wayTo(at('ISPARTA'), at('BURDUR'))).turn, -1);
});

test('a car can turn from any road into the other, both ways, over level ground', () => {
  for (const l of FORKS) for (const dir of [1, -1]) for (const leave of [true, false]) {
    const main = d => world.point(l.s + dir * d, world.lane(l.s, dir)), off = d => world.point(l.end + l.out * d, world.lane(l.end, leave ? l.out : -l.out));
    const a = leave ? main(-16) : off(18), c = leave ? off(18) : main(16), mid = world.point(l.s, world.lane(l.s, dir) * (l.side === dir ? 1 : 0.4));
    let last = null;
    for (let u = 0; u <= 1.0001; u += 0.01) {
      const on = k => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * mid[k] + u * u * c[k], x = on('x'), z = on('z'), y = world.ground(x, z);
      const next = [2 * (1 - u) * (mid.x - a.x) + 2 * u * (c.x - mid.x), 2 * (1 - u) * (mid.z - a.z) + 2 * u * (c.z - mid.z)];
      if (last !== null) assert.ok(Math.abs(y - last) < 0.12, `step of ${(y - last).toFixed(2)} m at the fork at ${l.s}, ${leave ? 'leaving' : 'joining'} ${dir}, ${u.toFixed(2)}`);
      assert.ok(world.terrain(x, z) < y + 0.02, `land over the fork at ${l.s}`);
      last = y;
      const car = Object.assign(makeCar(CARS.regent), { x, z, h: Math.atan2(next[0], -next[1]), vx: 1 });
      world.collide(car);
      assert.ok(Math.hypot(car.x - x, car.z - z) < 1e-6, `something stands in the fork at ${l.s}`);
    }
  }
});

test('direction signs stand before every fork, from all three sides', () => {
  const signs = [];
  for (const l of FORKS) { const p = world.point(l.s, 0), c = [Math.floor(p.x / world.CHUNK), Math.floor(p.z / world.CHUNK)]; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) signs.push(...world.objects(c[0] + i, c[1] + j).filter(o => o.kind === 'sign')); }
  const boards = new Set(signs.filter(o => o.type === 'fork')), points = new Set(signs.filter(o => o.type === 'point'));
  assert.equal(boards.size, FORKS.length * 3);
  assert.equal(points.size, FORKS.length * 2);
  for (const l of FORKS) for (const dir of [1, -1]) {
    const b = [...boards].find(o => o.dir === dir && (l.s - o.s) * dir > 80 && (l.s - o.s) * dir < 180), q = [...points].find(o => o.dir === dir && Math.abs(o.s - l.s) < 60);
    assert.ok(b.rows.some(r => r[2] === (l.side === dir ? 1 : -1)) && b.rows.some(r => r[2] === 0), 'names only one way');
    assert.equal(q.right, l.side === dir);
  }
});

test('traffic turns at the forks without running into anybody', () => {
  let turned = 0, worst = -Infinity, jump = 0;
  for (const l of FORKS) for (const [from, seed] of [[l.s - 60, 2], [l.end + l.out * 60, 5], [l.s + 60, 8]]) {
    const t = new Traffic(seed), last = new Map(), was = new Set();
    t.count = 32; t.populate(from, true);
    for (let i = 0; i < 100 / DT; i++) {
      t.populate(from); t.step(DT, null);
      for (const c of t.cars) {
        const p = last.get(c);
        if (p) jump = Math.max(jump, Math.hypot(c.x - p[0], c.z - p[1]) - c.v * DT);
        last.set(c, [c.x, c.z]);
        if (c.turn && !was.has(c)) { was.add(c); turned++; }
        if (c.turn) for (const o of t.cars) if (o !== c && !o.f.heavy && !c.f.heavy) worst = Math.max(worst, 1.7 - Math.hypot(o.x - c.x, o.z - c.z));
      }
    }
  }
  assert.ok(turned > 10, `only ${turned} turned`);
  assert.ok(worst < 0, `bodies ${worst.toFixed(2)} m inside one another`);
  assert.ok(jump < 1.2, `somebody jumped ${jump.toFixed(1)} m`);
});

test('distances between roads go by way of the fork', () => {
  const [l] = FORKS;
  assert.equal(world.apart(l.s - 100, l.end + l.out * 50), 150);
  assert.ok(world.apart(RUNS[0].to, RUNS[1].from) > 5000);
});
