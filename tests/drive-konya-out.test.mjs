import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './driver.mjs';

test('regent drives the Konya road out without touching anything', () => {
  const { t, off, hits } = drive('regent', 1, 4);
  assert.ok(t > 1300 && t < 3400, `took ${t.toFixed(0)} s`);
  assert.equal(hits, 0);
  assert.ok(off < 1.7, `strayed ${off.toFixed(2)} m from the lane`);
});
