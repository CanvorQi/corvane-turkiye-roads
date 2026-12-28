import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './driver.mjs';

test('boram drives the Suhut road back without touching anything', () => {
  const { t, off, hits } = drive('boram', -1, 3);
  assert.ok(t > 100 && t < 300, `took ${t.toFixed(0)} s`);
  assert.equal(hits, 0);
  assert.ok(off < 1.7, `strayed ${off.toFixed(2)} m from the lane`);
});
