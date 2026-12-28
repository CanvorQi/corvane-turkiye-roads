import assert from 'node:assert/strict';
import { Traffic } from '../js/traffic.js';
import * as world from '../js/world.js';

const DT = 1 / 30;
export function turns(...forks) {
  let turned = 0, worst = -Infinity, jump = 0;
  for (const l of forks.map(k => world.FORKS[k])) for (const [from, seed] of [[l.s - 60, 2], [l.end + l.out * 60, 5], [l.s + 60, 8]]) {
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
  assert.ok(turned > forks.length * 4, `only ${turned} turned`);
  assert.ok(worst < 0, `bodies ${worst.toFixed(2)} m inside one another`);
  assert.ok(jump < 1.2, `somebody jumped ${jump.toFixed(1)} m`);
}
