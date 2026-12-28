import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './driver.mjs';

test('silvan drives the Afyon road back without touching anything', () => {
  const { t, off, hits } = drive('silvan', -1, 2);
  assert.ok(t > 700 && t < 1700, `took ${t.toFixed(0)} s`);
  assert.equal(hits, 0);
  assert.ok(off < 1.7, `strayed ${off.toFixed(2)} m from the lane`);
});
