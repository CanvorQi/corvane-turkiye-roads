import test from 'node:test';
import assert from 'node:assert/strict';
import { WEATHERS, Weather, showHour } from '../js/sky.js';
import { SCORES } from '../js/music.js';
import { SONG, STATIONS, compose, moment } from '../js/radio.js';
import { CARS } from '../js/cars.js';
import { makeCar, place, shift, step } from '../js/physics.js';

test('the sky is sane at every hour in every weather, dark at night and never black', () => {
  WEATHERS.forEach((_, kind) => {
    const w = new Weather(kind);
    for (let h = 0; h < 24; h += 0.25) {
      const e = w.look(h, 3600);
      for (const v of [...e.fog, ...e.top, ...e.light, ...e.sun, e.night, e.far]) assert.ok(Number.isFinite(v));
      assert.ok(e.far > 200 && Math.max(...e.light) > 0.12 && Math.abs(Math.hypot(...e.sun) - 1) < 1e-9);
      if (h >= 9 && h <= 16) assert.equal(e.night, 0);
      if (h < 5 || h > 21.5) assert.equal(e.night, 1);
    }
  });
  assert.equal(showHour(6.5), '06:30');
  assert.equal(showHour(24.25), '00:15');
});

test('weather changes gradually, snow falls high up and rain below', () => {
  const w = new Weather(0), seen = new Set();
  let jump = 0;
  for (let t = 0; t < 5400; t += 0.5) { const was = w.cloud + w.rain + w.mist; w.step(0.5); jump = Math.max(jump, Math.abs(w.cloud + w.rain + w.mist - was)); seen.add(w.goal()); }
  assert.ok(jump < 0.15, `jumps by ${jump}`);
  assert.equal(seen.size, 4);
  const cold = new Weather(5);
  assert.equal(cold.snowAt(10 / 3), 0);
  assert.equal(cold.snowAt(1000 / 3), 1);
});

test('no car gets out of hand on a wet or snowy road', () => {
  for (const [kind, y] of [[3, 0], [5, 330]]) for (const id of Object.keys(CARS)) {
    const grip = new Weather(kind).grip(y), world = { ground: () => 0, slope: () => [0, 0], surface: () => ({ grip, drag: 0, rough: 0 }) }, c = makeCar(CARS[id]);
    assert.ok(grip > 0.75 && grip < 1);
    place(c, world, 0, 0, 0); c.vz = -80 / 3.6;
    if (c.spec.box === 'manual') { c.gear = 4; }
    let slip = 0;
    for (let t = 0; t < 5; t += 1 / 120) { step(c, 1 / 120, { throttle: 0.4, steer: t < 2.5 ? 1 : -1, handbrake: false }, world); slip = Math.max(slip, Math.abs(Math.atan2(c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h), Math.max(1, c.forward)))); }
    assert.ok(slip < 0.22, `${id} slid ${slip.toFixed(2)} rad in weather ${kind}`);
  }
});

test('every station plays real songs: in range, never the same twice, with tunes that breathe', () => {
  for (const { id } of STATIONS) if (id) {
    const steps = SCORES[id].steps, seen = new Set();
    for (let n = 0; n < 30; n++) {
      const song = compose(id, n);
      seen.add(JSON.stringify(song.tunes));
      for (const part of Object.values(song.tunes)) assert.equal(part.length, 4);
    }
    assert.equal(seen.size, 30, id);
    let notes = 0;
    for (let bar = 0; bar < SONG * 3; bar++) for (let s = 0; s < steps; s++) {
      const g = moment(id, bar, s);
      if (g.gap) continue;
      for (const n of [...g.chord, g.bass, ...(g.note ? [g.note] : [])]) assert.ok(n > 40 && n < 92, `${id}: ${n}`);
      if (g.note) { notes++; assert.ok(g.hold > 0); }
    }
    assert.ok(notes > SONG * 3 * 2 && notes < SONG * 3 * 9, `${id}: ${notes} notes`);
  }
});
