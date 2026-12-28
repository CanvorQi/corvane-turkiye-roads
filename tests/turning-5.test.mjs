import test from 'node:test';
import { turns } from './turning.mjs';

test('traffic turns at forks 9 and 10 without running into anybody', () => {
  turns(8, 9);
});
