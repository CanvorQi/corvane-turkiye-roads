// Finds the way from one place to another over the roads that meet at the forks.
import { FORKS, RUNS, runOf } from './world.js';

// Shortest way as a list of legs, each along one road: { from, to, fork } where fork is the one at its end
export function wayTo(a, b) {
  let best = { long: Infinity, legs: [] };
  const go = (s, long, legs, used) => {
    const run = runOf(s);
    if (run === runOf(b) && long + Math.abs(b - s) < best.long) best = { long: long + Math.abs(b - s), legs: [...legs, { from: s, to: b, fork: null }] };
    for (const l of FORKS) {
      if (used.includes(l)) continue;
      const main = run === RUNS[0];
      if (!main && runOf(l.end) !== run) continue;
      const here = main ? l.s : l.end, d = long + Math.abs(here - s);
      if (d < best.long) go(main ? l.end : l.s, d, [...legs, { from: s, to: here, fork: l }], [...used, l]);
    }
  };
  go(a, 0, [], []);
  return best;
}
// The turn at the end of the first leg: 1 right, -1 left, and how far it is; null when the way goes straight to its end
export function nextTurn(way) {
  const [leg, then] = way.legs;
  if (!then) return null;
  const off = runOf(leg.from) === RUNS[0], dir = Math.sign((off ? leg : then).to - (off ? leg : then).from) || 1;
  return { fork: leg.fork, d: Math.abs(leg.to - leg.from), turn: leg.fork.side === dir ? 1 : -1 };
}
