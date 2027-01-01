// Finds the way from one place to another over the roads that meet at the forks.
import { FORKS, narrow, runOf } from './world.js';

// A narrow road counts for a quarter more than it measures, as nobody leaves the highway to save a few metres
const cost = (a, b) => Math.abs(b - a) * (1 + 0.25 * [0.1, 0.3, 0.5, 0.7, 0.9].reduce((n, t) => n + narrow(a + (b - a) * t) / 5, 0));

const between = new Map(); // the same from one fork to another, asked again and again
function hop(a, b) { const k = a + ',' + b; if (!between.has(k)) between.set(k, cost(a, b)); return between.get(k); }

// Shortest way as a list of legs, each along one road: { from, to, fork } where fork is the one at its end. The nearest place is always looked at next
export function wayTo(a, b) {
  const reached = new Map(), open = [{ s: a, long: 0, sum: 0, legs: [] }], goal = runOf(b); // reached: the least it took to get to each side of each fork
  let best = { long: 0, legs: [] }, least = Infinity;
  while (open.length) {
    const { s, long, sum, legs } = open.splice(open.reduce((m, q, i) => (q.sum < open[m].sum ? i : m), 0), 1)[0], run = runOf(s);
    if (sum >= least) break;
    if (sum > (reached.get(s) ?? Infinity)) continue;
    if (run === goal) { const d = sum + cost(s, b); if (d < least) { least = d; best = { long: long + Math.abs(b - s), legs: [...legs, { from: s, to: b, fork: null }] }; } }
    for (const l of FORKS) {
      if (legs.at(-1)?.fork === l) continue; // straight back again
      const on = runOf(l.s) === run;
      if (!on && runOf(l.end) !== run) continue;
      const [here, there] = on ? [l.s, l.end] : [l.end, l.s], d = sum + (legs.length ? hop : cost)(s, here);
      if (d >= least || d >= (reached.get(there) ?? Infinity)) continue;
      reached.set(there, d);
      open.push({ s: there, long: long + Math.abs(here - s), sum: d, legs: [...legs, { from: s, to: here, fork: l }] });
    }
  }
  return best;
}
// The turn at the end of the first leg: 1 right, -1 left, and how far it is; null when the way goes straight to its end
export function nextTurn(way) {
  const [leg, then] = way.legs;
  if (!then) return null;
  const off = runOf(leg.from) === runOf(leg.fork.s), dir = Math.sign((off ? leg : then).to - (off ? leg : then).from) || 1;
  return { fork: leg.fork, d: Math.abs(leg.to - leg.from), turn: leg.fork.side === dir ? 1 : -1 };
}
