import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from '../js/cars.js';
import { cockpitMesh, moving, screenOf, seat, steeringMesh, turned } from '../js/cockpit.js';
import { lock, makeCar } from '../js/physics.js';
import { STATIONS } from '../js/radio.js';

test('the steering wheel turns in step with the front wheels', () => {
  for (const spec of Object.values(CARS)) {
    const at = (steer, kmh) => Object.assign(makeCar(spec), { steer, forward: kmh / 3.6 }), deg = c => turned(c) * 180 / Math.PI;
    for (const kmh of [0, 30, 60, 90, 120]) for (const steer of [-1, 0.2, 1]) assert.ok(Math.abs(turned(at(steer, kmh)) / (steer * lock(spec, kmh / 3.6)) - 5) < 1e-9);
    assert.ok(deg(at(1, 0)) > 120, 'parking');
    assert.ok(deg(at(1, 90)) < 40, 'open road');
  }
});

test('the driver sees the whole map in the dash, past the wheel and below the road', () => {
  for (const spec of Object.values(CARS)) {
    const s = seat(spec), m = screenOf(spec), [wx, wy, wz] = s.wheel, r = 0.21;
    assert.ok(m.y1 < s.y - 0.06, spec.name + ': hides the road');
    for (const x of [m.x0, m.x1]) for (const y of [m.y0, m.y1]) {
      const k = (s.z - wz) / (s.z - m.z), u = s.x + (x - s.x) * k, v = s.y + (y - s.y) * k;
      assert.ok(Math.hypot(u - wx, v - wy) > r, `${spec.name}: the wheel covers the corner ${x} ${y.toFixed(2)}`);
    }
  }
});

const whole = b => b.length % 60 === 0 && b.every(Number.isFinite);
test('every cabin can be drawn, in any state, and no two are alike', () => {
  const sizes = new Set();
  for (const [id, spec] of Object.entries(CARS)) {
    const m = cockpitMesh(spec, [0.5, 0.5, 0.5]);
    assert.ok(whole(m) && whole(steeringMesh(spec)), id);
    sizes.add(JSON.stringify(spec.inside));
    for (const gear of [-1, 0, 1, spec.ratios.length]) for (const rain of [0, 0.4, 0.8]) for (const running of [true, false]) {
      const b = [];
      moving(b, spec, { speed: 0.4, rev: 0.5, kmh: 88, gear, still: false, station: STATIONS[gear < 0 ? 0 : 2], clock: '12:30', temp: -4, blink: [true, true], beams: 2, running, held: true, sway: [0.2, -0.1], rain, snow: rain > 0.5 ? 1 : 0, wipe: rain ? 1.1 : null, time: 3 });
      assert.ok(b.length && whole(b), id);
    }
  }
  assert.equal(sizes.size, Object.keys(CARS).length);
});
