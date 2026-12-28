// The car radio. Every station composes its own songs as it goes: a seed gives the scale, the chords and the tunes,
// the station gives the rhythm and the instruments. Notes are MIDI numbers; halves of them are the quarter tones of the makams.
import { makeRng } from './rng.js';
import { SCORES } from './music.js';

const FORM = ['intro', 'A', 'A', 'B', 'B', 'A', 'solo', 'solo', 'B', 'A', 'outro'], PART = 4;
export const SONG = FORM.length * PART + 1; // bars; the last one is a breath between two songs
const HICAZ = [0, 1, 4, 5, 7, 8, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], HUSEYNI = [0, 1.5, 3, 5, 7, 8.5, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11];
const has = (list, s) => list.includes(s);

const STYLES = {
  // Nine-beat dance of the Aegean
  incir: {
    steps: 18, tempo: [0.2, 0.25], roots: [55, 57, 59], scales: [HICAZ, MINOR, HUSEYNI], chords: [[0, 0, 6, 0], [0, 3, 6, 0], [0, 5, 6, 0], [3, 3, 6, 0]],
    rhythms: [[0, 2, 4, 8, 12, 16], [0, 4, 6, 8, 10, 12, 14, 16], [0, 3, 4, 8, 12, 15, 16], [0, 4, 8, 12]],
    play(m, g) {
      const { s, t, part, beat } = g;
      if (part !== 'intro') { if (has([0, 8], s)) m.dum(t, 0.3); if (has([4, 12, 16], s)) m.tek(t, 0.16); if (has([6, 10, 14], s)) m.tek(t, 0.05); }
      if (has([0, 4, 8, 12], s)) m.pluck(g.bass - 12 + (s === 8 ? 7 : 0), t, 0.32, 0.24, 480);
      if (has([2, 6, 10, 14, 16], s)) for (const n of g.chord) m.stab(n, t, 0.1, 0.02, 1700);
      if (g.note) { if (part === 'solo') m.saz(g.note, t, g.hold * beat, 0.13); else m.reed(g.note, t, g.hold * beat * 0.92, 0.055); }
    },
  },
  // Saz and ney, slow, seven beats
  kekik: {
    steps: 14, tempo: [0.2, 0.25], roots: [50, 52, 55], scales: [HUSEYNI, HUSEYNI, DORIAN], chords: [[0, 0, 0, 0], [0, 6, 0, 0], [0, 3, 6, 0]],
    rhythms: [[0, 2, 4, 6, 8, 10, 12], [0, 4, 6, 8, 12], [0, 1, 2, 4, 8, 10, 11, 12], [0, 6, 8]],
    play(m, g) {
      const { s, t, part, beat } = g;
      if (s % 2 === 0) m.saz(g.bass - (s % 4 ? 0 : 12), t, 0.5, has([0, 6, 10], s) ? 0.06 : 0.03);
      if (part !== 'intro' && part !== 'outro') { if (has([0, 7], s)) m.dum(t, 0.16); if (has([4, 10], s)) m.tek(t, 0.05); }
      if (g.note) { if (part === 'B') m.ney(g.note + 12, t, g.hold * beat, 0.07); else m.saz(g.note + 12, t, g.hold * beat + 0.2, 0.15); }
    },
  },
  // Dance pop of the nineties
  neon: {
    steps: 16, tempo: [0.118, 0.128], roots: [57, 59, 60, 62], scales: [MINOR, HARMONIC, HICAZ], chords: [[0, 5, 6, 0], [0, 3, 6, 4], [0, 5, 2, 6], [0, 0, 5, 4]],
    rhythms: [[0, 3, 6, 8, 12], [0, 2, 4, 6, 8, 11, 14], [0, 4, 7, 10, 12, 14], [0, 6, 12]],
    play(m, g) {
      const { s, t, part, beat } = g, quiet = part === 'intro' || part === 'outro';
      if (s % 4 === 0 && !quiet) m.kick(t, 0.4);
      if (has([4, 12], s) && part !== 'intro') m.clap(t, 0.15);
      if (s % 4 === 2) m.hat(t, 0.07);
      if (has([2, 6, 10, 14], s)) m.pluck(g.bass - 12, t, 0.15, 0.24, 560);
      if (has([0, 3, 6, 10, 13], s)) for (const n of g.chord) m.stab(n, t, 0.13, 0.026, part === 'B' ? 3200 : 1900);
      if (s === 0 && part === 'B') for (const n of g.chord) m.pad(n + 12, t, beat * 16, 0.016);
      if (g.note) { if (part === 'B') m.strings(g.note + 12, t, g.hold * beat, 0.05); else m.lead(g.note + 12, t, g.hold * beat * 0.9, 0.05, 2600); }
    },
  },
  // Anatolian rock: fuzz and organ
  cakil: {
    steps: 16, tempo: [0.145, 0.165], roots: [52, 54, 57], scales: [DORIAN, HICAZ, MINOR], chords: [[0, 0, 6, 6], [0, 6, 5, 6], [0, 3, 0, 6], [0, 0, 3, 4]],
    rhythms: [[0, 2, 4, 6, 8, 12], [0, 3, 4, 7, 8, 10, 12, 14], [0, 2, 3, 6, 8, 11, 12], [0, 8]],
    play(m, g) {
      const { s, t, part, beat } = g;
      if (part !== 'intro') { if (has([0, 7, 10], s)) m.kick(t, 0.36); if (has([4, 12], s)) m.clap(t, 0.24); }
      if (s % 2 === 0) m.hat(t, s % 4 ? 0.035 : 0.06);
      if (has([0, 3, 6, 8, 11, 14], s)) m.pluck(g.bass - 12 + (has([6, 14], s) ? 7 : 0), t, 0.22, 0.28, 420);
      if (s === 0 || s === 8 && part === 'B') for (const n of g.chord) m.organ(n, t, beat * (part === 'B' ? 7.6 : 15), 0.022);
      if (g.note) { if (part === 'solo') m.fuzz(g.note + 12, t, g.hold * beat, 0.055); else m.saz(g.note + 12, t, g.hold * beat + 0.1, 0.16); }
    },
  },
  // For the night: soft keys and a ney far away
  lavanta: {
    steps: 16, tempo: [0.2, 0.23], roots: [53, 55, 57, 60], scales: [DORIAN, MINOR], chords: [[0, 3, 5, 4], [0, 5, 3, 6], [3, 6, 2, 5], [0, 2, 3, 3]],
    rhythms: [[0, 6, 8, 12], [2, 4, 8, 11, 14], [0, 3, 8], [4, 8]],
    play(m, g) {
      const { s, t, part, beat } = g;
      if (s === 0) for (const n of g.chord) m.pad(n, t, beat * 16, 0.02);
      if (has([0, 6, 10], s)) g.chord.forEach((n, i) => m.keys(n + (i ? 0 : 12), t + i * 0.012, 1.5, 0.05));
      if (has([0, 7, 10], s)) m.pluck(g.bass - 12, t, 0.5, 0.2, 300);
      if (part !== 'intro' && part !== 'outro') { if (s % 4 === 2) m.hat(t, 0.02); if (s === 0) m.kick(t, 0.14); if (s === 8) m.tek(t, 0.04); }
      if (g.note) { if (part === 'B' || part === 'solo') m.ney(g.note + 12, t, g.hold * beat, 0.06); else m.keys(g.note + 12, t, 1.2, 0.1); }
    },
  },
};

export const STATIONS = [
  { id: null, name: 'RADYO KAPALI', short: 'KAPALI', at: '--.-' }, { id: 'incir', name: 'İNCİR FM', short: 'İNCİR FM', at: '88.4', what: 'EGE OYUN HAVALARI' },
  { id: 'kekik', name: 'KEKİK FM', short: 'KEKİK FM', at: '92.7', what: 'SAZ VE NEY' }, { id: 'neon', name: 'NEON 90', short: 'NEON 90', at: '96.1', what: '90LAR POP' },
  { id: 'cakil', name: 'ÇAKIL FM', short: 'ÇAKIL FM', at: '99.8', what: 'ANADOLU ROCK' }, { id: 'lavanta', name: 'LAVANTA FM', short: 'LAVANTA', at: '104.3', what: 'GECE MÜZİĞİ' },
];

export const pitch = (song, d) => song.root + 12 * Math.floor(d / 7) + song.scale[((d % 7) + 7) % 7];

// A tune of four bars: the third bar echoes the first, the last one comes home
function tune(rng, style, chords, high) {
  const pick = a => a[Math.floor(rng() * a.length)], shape = [pick(style.rhythms), pick(style.rhythms)];
  let d = high + pick([0, 2, 4]);
  const bars = [], moves = [];
  for (let k = 0; k < PART; k++) {
    const starts = k === 3 ? style.rhythms.at(-1) : shape[k % 2], bar = [];
    starts.forEach((s, i) => {
      if (k === 2 && moves[i] !== undefined) d += i ? moves[i] : 0;
      else { const move = rng() < 0.68 ? pick([-1, 1]) : pick([-2, 0, 2, 3, -3]); if (!k) moves[i] = move; d += move; }
      if (!i) { const tones = [0, 2, 4].map(q => chords[k] + q), near = q => { const o = Math.round((d - q) / 7) * 7 + q; return o; }; d = tones.map(near).sort((a, b) => Math.abs(a - d) - Math.abs(b - d))[0]; }
      if (d > high + 7) d -= 3; if (d < high - 3) d += 3;
      if (k === 3 && i === starts.length - 1) d = Math.round(d / 7) * 7;
      bar.push([s, d]);
    });
    bars.push(bar);
  }
  return bars;
}
export function compose(id, n) {
  const style = STYLES[id], rng = makeRng(1009 * (n + 1) + id.length * 77 + id.charCodeAt(0)), pick = a => a[Math.floor(rng() * a.length)];
  for (let k = 0; k < 5; k++) rng();
  const a = pick(style.chords), b = pick(style.chords.filter(q => q !== a));
  const song = { root: pick(style.roots), scale: pick(style.scales), beat: style.tempo[0] + (style.tempo[1] - style.tempo[0]) * rng(), chords: { A: a, B: b, solo: a, intro: a, outro: a } };
  song.tunes = { A: tune(rng, style, a, 0), B: tune(rng, style, b, 3), solo: tune(rng, style, a, 5), solo2: tune(rng, style, a, 6) };
  return song;
}

const books = new Map();
const bookOf = (id, n) => { const k = id + n; if (!books.has(k)) { if (books.size > 12) books.clear(); books.set(k, compose(id, n)); } return books.get(k); };
// What sounds in one step of a station's programme, or null in the pause between two songs
export function moment(id, bar, s) {
  const n = Math.floor(bar / SONG), at = bar % SONG, song = bookOf(id, n), k = Math.floor(at / PART), part = FORM[k];
  if (!part) return { song, gap: true };
  const chord = song.chords[part][at % PART], line = song.tunes[part === 'solo' && FORM[k - 1] === 'solo' ? 'solo2' : part]?.[at % PART], i = line ? line.findIndex(q => q[0] === s) : -1;
  return {
    song, part, chord: [0, 2, 4].map(d => pitch(song, chord + d)), bass: pitch(song, chord),
    note: i < 0 ? 0 : pitch(song, line[i][1]), hold: i < 0 ? 0 : Math.min(8, (line[i + 1]?.[0] ?? STYLES[id].steps) - s),
  };
}
for (const { id } of STATIONS) if (id) {
  const style = STYLES[id];
  SCORES[id] = {
    beat: (style.tempo[0] + style.tempo[1]) / 2, steps: style.steps, bars: 1e6,
    // The programme goes on whether anybody listens or not
    from() { return Math.floor(Date.now() / 1000 % 86400 / this.beat); },
    play(m, bar, s, t) {
      const g = moment(id, bar, s);
      if (g.gap) { if (s % 4 === 0 && s < 12) m.keys(84 + [0, 4, 7][s / 4], t, 0.9, 0.09); return; }
      style.play(m, { ...g, s, t, beat: this.beat });
    },
  };
}
