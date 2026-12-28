import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './driver.mjs';

test('regent drives the Burdur road back without touching anything', () => {
  const { t, off, hits } = drive('regent', -1, 1);
  assert.ok(t > 350 && t < 800, `took ${t.toFixed(0)} s`);
  assert.equal(hits, 0);
  assert.ok(off < 1.7, `strayed ${off.toFixed(2)} m from the lane`);
});
