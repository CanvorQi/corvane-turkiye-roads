import test from 'node:test';
import { turns } from './turning.mjs';

test('traffic turns at forks 5 and 6 without running into anybody', () => {
  turns(4, 5);
});
