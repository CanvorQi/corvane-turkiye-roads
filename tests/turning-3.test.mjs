import test from 'node:test';
import assert from 'node:assert/strict';
import { turns } from './turning.mjs';
import { FORKS } from '../js/world.js';

test('traffic turns at forks 5 and 6 without running into anybody', () => {
  assert.equal(FORKS.length, 6, 'a new fork needs a place in one of these files');
  turns(4, 5);
});
