import assert from 'node:assert/strict';
import { CARS } from '../js/cars.js';
import { lock, makeCar, place, shift, step } from '../js/physics.js';
import * as world from '../js/world.js';

const { LENGTH } = world;

// A calm driver who looks ahead, keeps to the lane and to the speed limit
export function drive(id, dir) {
  const c = makeCar(CARS[id]), DT = 1 / 120, s0 = dir > 0 ? 30 : LENGTH - 30, p = world.point(s0, world.lane(s0, dir));
  place(c, world, p.x, p.z, world.heading(s0, dir));
  let t = 0, at = world.project(c.x, c.z), off = 0, hits = 0, slip = 0;
  while ((dir > 0 ? at.s < LENGTH - 40 : at.s > 40) && t < 4000) {
    const v = Math.max(0, c.forward), ahead = at.s + dir * (6 + v * 0.6), aim = world.point(ahead, world.lane(ahead, dir));
    const a = Math.atan2(aim.x - c.x, -(aim.z - c.z)) - c.h, bend = Math.atan2(Math.sin(a), Math.cos(a));
    const limit = Math.min(world.limitAt(at.s), world.limitAt(Math.max(0, Math.min(LENGTH, at.s + dir * 90)))) / 3.6;
    if (c.spec.box === 'manual') { if (c.rpm > 3600 && c.gear < 6) shift(c, 1); else if (c.rpm < 1700 && c.gear > 1) shift(c, -1); }
    step(c, DT, { throttle: Math.max(-1, Math.min(1, (limit - v) * 0.5)), steer: Math.max(-1, Math.min(1, Math.atan(4 * c.spec.axle * Math.sin(bend) / Math.hypot(aim.x - c.x, aim.z - c.z)) * (1 + v * v / 900) / lock(c.spec, v))), handbrake: false }, world);
    if (world.collide(c) > 0.5) hits++;
    at = world.project(c.x, c.z);
    assert.ok(at, 'left the road');
    off = Math.max(off, Math.abs(at.lat - world.lane(at.s, dir)));
    slip = Math.max(slip, c.slide);
    t += DT;
  }
  return { t, off, hits, slip };
}
