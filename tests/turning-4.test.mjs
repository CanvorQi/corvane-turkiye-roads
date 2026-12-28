import test from 'node:test';
import assert from 'node:assert/strict';
import { turns } from './turning.mjs';
import { FORKS } from '../js/world.js';

test('traffic turns at forks 7 and 8 without running into anybody', () => {
  assert.equal(FORKS.length, 10, 'a new fork needs a place in one of these files');
  turns(6, 7);
});
