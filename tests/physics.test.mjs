import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, TUNING, tuned } from '../js/cars.js';
import { makeCar, place, shift, step } from '../js/physics.js';

const DT = 1 / 120;
// Endless plane with an even slope to the north, where heading 0 points
const plane = (rise = 0, extra = {}) => ({ ground: (x, z) => -z * rise, slope: () => [0, -rise], surface: () => ({ grip: 1, drag: 0, rough: 0, ...extra }) });
const start = (id, world) => { const c = makeCar(CARS[id]); place(c, world, 0, 0, 0); return c; };
function run(c, world, seconds, controls) {
  for (let t = 0; t < seconds; t += DT) {
    if (c.spec.box === 'manual' && c.gear > 0 && c.gear < c.spec.ratios.length && c.rpm > c.spec.redline * 0.93) shift(c, 1);
    step(c, DT, { throttle: 0, steer: 0, handbrake: false, ...(typeof controls === 'function' ? controls(c, t) : controls) }, world);
  }
  return c;
}
const until = (c, world, kmh, throttle) => { let t = 0; while (c.forward * 3.6 < kmh && t < 60) { run(c, world, DT, { throttle }); t += DT; } return t; };

for (const [id, [low, high]] of Object.entries({ kervan: [12, 18], avrupa: [10.5, 14.5], imbat: [11, 15.5], lodos: [10, 16], breton: [10, 15], akari: [8, 12], boram: [10, 15.5], hikawa: [8.5, 13], silvan: [7, 11], regent: [6.5, 11] })) {
  test(`${id}: 0-100 like the real class of car`, () => {
    const w = plane(), t = until(start(id, w), w, 100, 1);
    assert.ok(t > low && t < high, `took ${t.toFixed(1)} s`);
  });
  test(`${id}: stops from 100 like its class, in a straight line`, () => {
    const w = plane(), c = start(id, w);
    until(c, w, 100, 1);
    const z = c.z;
    run(c, w, 7, { throttle: -1 });
    // An automatic goes into reverse if the pedal stays down, so measure the furthest point
    const c2 = start(id, w); until(c2, w, 100, 1); const z2 = c2.z; let far = 0;
    for (let t = 0; t < 6; t += DT) { run(c2, w, DT, { throttle: c2.forward > 0.6 ? -1 : 0 }); far = Math.max(far, z2 - c2.z); }
    const old = id === 'kervan' ? 6 : 0; // no modern tyres
    assert.ok(far > 38 + old && far < 52 + old, `took ${far.toFixed(1)} m`);
    assert.ok(Math.abs(c2.x) < 0.5 && z !== 0);
  });
  test(`${id}: full steering at 90 and 130 km/h turns hard without spinning`, () => {
    for (const kmh of [90, 130]) {
      const w = plane(), c = start(id, w);
      until(c, w, kmh, 1);
      let pull = 0, slip = 0;
      run(c, w, 4, (q, t) => { pull = Math.max(pull, Math.abs(q.ay)); slip = Math.max(slip, Math.abs(Math.atan2(q.vx * Math.cos(q.h) + q.vz * Math.sin(q.h), Math.max(1, q.forward)))); return { steer: t < 2 ? 1 : -1, throttle: 0.3 }; });
      assert.ok(pull > 8 && pull < 20, `${kmh}: ${pull.toFixed(1)} m/s2`);
      assert.ok(slip < 0.2, `${kmh}: slid ${slip.toFixed(2)} rad`);
    }
  });
}

test('steering answers quickly but not at once', () => {
  const w = plane(), c = start('lodos', w);
  until(c, w, 100, 1);
  run(c, w, 0.1, { steer: 1 });
  assert.ok(c.steer < 0.6, `already at ${c.steer.toFixed(2)}`);
  run(c, w, 0.9, { steer: 1 });
  assert.ok(Math.abs(c.x) > 1.5, `only ${c.x.toFixed(1)} m across after a second`);
});

test('a fast car follows the bends of this small world, and sheds speed when asked for too much', () => {
  const w = plane();
  for (const id of ['kervan', 'lodos', 'regent']) {
    const c = start(id, w);
    c.vz = -110 / 3.6; c.gear = c.spec.ratios.length;
    run(c, w, 0.6, { steer: 1, throttle: 0.6 });
    const h = c.h, v = c.forward; run(c, w, 0.5, { steer: 1, throttle: 0.6 });
    assert.ok(v / ((c.h - h) / 0.5) < 95, `${id}: radius ${(v / ((c.h - h) / 0.5)).toFixed(0)} m`);
    c.h = 0; c.vx = 0; c.vz = -50; c.yaw = 0;
    run(c, w, 2, { steer: 1, throttle: 1 });
    assert.ok(Math.hypot(c.vx, c.vz) < 48);
  }
});

test('every setting changes the car it belongs to, and nothing else', () => {
  const before = JSON.stringify(CARS), w = plane(), quick = set => { const c = makeCar(tuned('lodos', set)); place(c, w, 0, 0, 0); return until(c, w, 100, 1); };
  assert.ok(quick({ torque: 5 }) < quick({}) - 1 && quick({ torque: -3 }) > quick({}) + 1);
  for (const t of TUNING) for (const n of [t.least, t.most]) {
    const spec = tuned('regent', { [t.key]: n }), c = makeCar(spec);
    assert.notDeepEqual(spec, tuned('regent')); assert.ok(t.show(n).length < 12);
    place(c, w, 0, 0, 0); c.vz = -36;
    run(c, w, 4, (q, s) => ({ steer: s < 2 ? 1 : -1, throttle: 0.4 }));
    assert.ok([c.x, c.z, c.h, c.y].every(Number.isFinite) && Math.abs(Math.atan2(c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h), c.forward)) < 0.25, t.key);
  }
  assert.deepEqual(tuned('regent', { torque: 99, final: 'x' }).torque, tuned('regent', { torque: 6 }).torque);
  assert.equal(JSON.stringify(CARS), before);
});

test('a climb slows the car down, and in top gear it cannot hold its speed', () => {
  const flat = plane(), hill = plane(0.08);
  assert.ok(until(start('lodos', hill), hill, 80, 1) > until(start('lodos', flat), flat, 80, 1) * 1.25);
  const c = start('lodos', flat);
  until(c, flat, 90, 1);
  while (c.gear < 6) { run(c, flat, 0.5, {}); shift(c, 1); }
  const v = c.forward;
  run(c, hill, 8, { throttle: 1 });
  assert.ok(c.forward < v - 2, `${(v * 3.6).toFixed(0)} -> ${(c.forward * 3.6).toFixed(0)} km/h`);
});

test('a parked car stays where it is on a slope', () => {
  const w = plane(0.09), c = run(start('regent', w), w, 5, {});
  assert.ok(Math.hypot(c.x, c.z) < 0.05);
});

test('the gearbox belongs to the model', () => {
  const w = plane(), manual = start('lodos', w), auto = start('regent', w);
  assert.equal(shift(auto, 1), false);
  assert.equal(shift(manual, 1), true);
  run(auto, w, 12, { throttle: 1 });
  assert.ok(auto.gear > 2);
  const m = start('lodos', w);
  for (let t = 0; t < 12; t += DT) step(m, DT, { throttle: 1, steer: 0, handbrake: false }, w);
  assert.equal(m.gear, 1, 'nobody shifts for you');
  until(manual, w, 100, 1);
  while (manual.gear > 2 && shift(manual, -1)) run(manual, w, 0.5, {});
  assert.ok(manual.gear > 1 && !shift(manual, 1 - manual.gear), 'refuses to over-rev');
});

test('both boxes can reverse', () => {
  const w = plane(), a = run(start('regent', w), w, 4, { throttle: -1 });
  assert.ok(a.forward < -2);
  const m = start('lodos', w);
  shift(m, -1); run(m, w, 0.6, {}); shift(m, -1);
  run(m, w, 3, { throttle: 1 });
  assert.ok(m.forward < -2);
});

test('the steering wheel gets harder to turn with speed, but always comes back quickly', () => {
  const time = (kmh, from, to) => {
    const w = plane(), c = start('lodos', w); let t = 0;
    c.steer = from;
    while (Math.abs(c.steer - to) > 1e-6 && t < 5) { c.vx = 0; c.vz = -kmh / 3.6; c.h = c.yaw = 0; step(c, 1 / 120, { throttle: 0, steer: to }, w); t += 1 / 120; }
    return t;
  };
  const on = [0, 40, 80, 120].map(v => time(v, 0, 1));
  for (let i = 1; i < on.length; i++) assert.ok(on[i] > on[i - 1] * 1.25, on.map(q => q.toFixed(2)).join(' '));
  assert.ok(on[0] < 0.2 && on[1] < 0.3 && on[3] < 0.8, on.map(q => q.toFixed(2)).join(' '));
  assert.ok(time(120, 1, 0) < 0.2);
});
