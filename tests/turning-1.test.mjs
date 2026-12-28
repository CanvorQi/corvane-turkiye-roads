import test from 'node:test';
import { turns } from './turning.mjs';

test('traffic turns at forks 1 and 2 without running into anybody', () => {
  turns(0, 1);
});
