// Finds the way from one place to another over the roads that meet at the forks.
import { FORKS, narrow, runOf } from './world.js';

// A narrow road counts for a quarter more than it measures, as nobody leaves the highway to save a few metres
const cost = (a, b) => Math.abs(b - a) * (1 + 0.25 * [0.1, 0.3, 0.5, 0.7, 0.9].reduce((n, t) => n + narrow(a + (b - a) * t) / 5, 0));

// Shortest way as a list of legs, each along one road: { from, to, fork } where fork is the one at its end
export function wayTo(a, b) {
  let best = { long: 0, legs: [] }, least = Infinity;
  const reached = new Map(); // the least it took to get to each side of each fork
  const go = (s, long, sum, legs, used) => {
    const run = runOf(s);
    if (run === runOf(b) && sum + cost(s, b) < least) { least = sum + cost(s, b); best = { long: long + Math.abs(b - s), legs: [...legs, { from: s, to: b, fork: null }] }; }
    for (const l of FORKS) {
      if (used.includes(l)) continue;
      const on = runOf(l.s) === run;
      if (!on && runOf(l.end) !== run) continue;
      const here = on ? l.s : l.end, d = sum + cost(s, here);
      const there = on ? l.end : l.s;
      if (d < least && d < (reached.get(there) ?? Infinity)) reached.set(there, d), go(on ? l.end : l.s, long + Math.abs(here - s), d, [...legs, { from: s, to: here, fork: l }], [...used, l]);
    }
  };
  go(a, 0, 0, [], []);
  return best;
}
// The turn at the end of the first leg: 1 right, -1 left, and how far it is; null when the way goes straight to its end
export function nextTurn(way) {
  const [leg, then] = way.legs;
  if (!then) return null;
  const off = runOf(leg.from) === runOf(leg.fork.s), dir = Math.sign((off ? leg : then).to - (off ? leg : then).from) || 1;
  return { fork: leg.fork, d: Math.abs(leg.to - leg.from), turn: leg.fork.side === dir ? 1 : -1 };
}
