import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './driver.mjs';

test('avrupa drives the Karaman road back without touching anything', () => {
  const { t, off, hits } = drive('avrupa', -1, 5);
  assert.ok(t > 850 && t < 2300, `took ${t.toFixed(0)} s`);
  assert.equal(hits, 0);
  assert.ok(off < 1.7, `strayed ${off.toFixed(2)} m from the lane`);
});
