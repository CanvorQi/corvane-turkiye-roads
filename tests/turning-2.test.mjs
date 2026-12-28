import test from 'node:test';
import { turns } from './turning.mjs';

test('traffic turns at forks 3 and 4 without running into anybody', () => {
  turns(2, 3);
});
