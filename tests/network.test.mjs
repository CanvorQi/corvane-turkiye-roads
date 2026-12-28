import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../js/cars.js';
import { makeCar } from '../js/physics.js';
import { nextTurn, wayTo } from '../js/route.js';
import * as world from '../js/world.js';

const { FORKS, RUNS, TOWNS } = world, at = name => TOWNS.find(t => t.name === name).s;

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

test('the way finds the short cut between two branches', () => {
  assert.equal(wayTo(at('SANDIKLI'), at('ŞUHUT')).legs.length, 3);
  assert.equal(wayTo(at('SANDIKLI'), at('AFYONKARAHİSAR')).legs.length, 1);
  assert.equal(wayTo(at('İZMİR'), at('AFYONKARAHİSAR')).legs[0].fork, FORKS[2]);
  assert.equal(nextTurn(wayTo(at('DİNAR'), at('AFYONKARAHİSAR'))).turn, -1);
  assert.equal(wayTo(at('ULUBORLU'), at('BURDUR')).legs.length, 3);
  assert.equal(wayTo(at('AFYONKARAHİSAR'), at('KONYA')).legs[0].fork, FORKS[6]);
  assert.equal(wayTo(at('EĞİRDİR'), at('BEYŞEHİR')).legs[0].fork, FORKS[7]);
  assert.equal(wayTo(at('KONYA'), at('KARAMAN')).legs[0].fork, FORKS[8]);
  assert.equal(wayTo(at('BEYŞEHİR'), at('SEYDİŞEHİR')).legs[0].fork, FORKS[9]);
  for (const a of TOWNS) for (const b of TOWNS) assert.ok(wayTo(a.s, b.s).long < 90000, a.name + ' ' + b.name);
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

test('every corner between two roads is rounded, paved and level with both', () => {
  assert.equal(world.FLARES.length, (FORKS.length + world.SIDES.length) * 2);
  for (const { s, grid } of world.FLARES) for (let i = 1; i < grid.length; i++) for (let j = 1; j < grid[i].length; j++) {
    const a = grid[i - 1][j - 1], b = grid[i][j], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = (a.y + b.y) / 2;
    assert.equal(world.surface(x, z).name === 'soil', false, `soil in the corner at ${s}`);
    assert.ok(Math.abs(world.ground(x, z) - y) < 0.3, `step of ${(world.ground(x, z) - y).toFixed(2)} m in the corner at ${s}`);
    assert.ok(world.terrain(x, z) < y + 0.02, `land ${(world.terrain(x, z) - y).toFixed(2)} m over the corner at ${s}`);
  }
});

test('no soil shows between a road and the one that joins it', () => {
  for (const l of world.ENDS) for (let v = 0; v < 12; v += 0.25) for (let lat = -4.2; lat <= 4.2; lat += 0.4) {
    const p = l.at(v, lat);
    assert.notEqual(world.surface(p.x, p.z).name, 'soil', `soil ${v} m into the mouth at ${l.s}`);
    assert.ok(world.terrain(p.x, p.z) < p.y + 0.02, `land over the mouth at ${l.s}`);
  }
});

test('nothing is built in front of the Mevlana', () => {
  const s = 110800, all = [], p = world.point(s, 0), i = Math.floor(p.x / world.CHUNK), j = Math.floor(p.z / world.CHUNK);
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) all.push(...world.objects(i + a, j + b));
  const dome = all.find(o => o.kind === 'mevlana');
  assert.ok(Math.hypot(dome.x - p.x, dome.z - p.z) < 75, 'the Mevlana has left the avenue');
  for (const o of all.filter(o => o.kind === 'flats' || o.kind === 'house')) for (const from of [s - 40, s, s + 40]) {
    const e = world.point(from, 0), dx = dome.x - e.x, dz = dome.z - e.z, t = Math.max(0, Math.min(1, ((o.x - e.x) * dx + (o.z - e.z) * dz) / (dx * dx + dz * dz)));
    assert.ok(Math.hypot(e.x + dx * t - o.x, e.z + dz * t - o.z) > Math.min(o.w, o.d) / 2, `${o.kind} hides the dome from ${from}`);
  }
  for (let d = 0; d < 400; d += 4) { const q = world.point(world.FORKS[8].end + d, 0); assert.ok(Math.hypot(q.x - dome.x, q.z - dome.z) > Math.hypot(dome.w, dome.d) / 2 + 5, 'the road to Karaman runs through the Mevlana'); }
});

test('no tree, pole or building of one road stands on another', () => {
  const seen = new Set();
  for (const r of world.RUNS) for (let s = r.from; s < r.to; s += 60) {
    const p = world.point(s, 0), ci = Math.floor(p.x / world.CHUNK), cj = Math.floor(p.z / world.CHUNK);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      if (seen.has(i + ',' + j)) continue;
      seen.add(i + ',' + j);
      for (const o of world.objects(i, j)) {
        if (!o.r && !o.w || ['sign', 'signal', 'canopy', 'pump', 'parked', 'totem', 'shop'].includes(o.kind)) continue;
        const q = world.project(o.x, o.z);
        assert.ok(!q || Math.abs(q.lat) > world.halfWidth(q.s), `${o.kind} on the road at ${q?.s.toFixed(0)}`);
      }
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

test('distances between roads go by way of the fork', () => {
  const [l] = FORKS;
  assert.equal(world.apart(l.s - 100, l.end + l.out * 50), 150);
  assert.ok(world.apart(RUNS[0].to, RUNS[1].from) > 5000);
});
