// Menu music, played live from this score: a slow Aegean nine-beat dance (2 + 2 + 2 + 3).
// Notes are MIDI numbers, 0 is a rest.
const hz = n => 440 * 2 ** ((n - 69) / 12);

const Am = [57, 60, 64], G = [55, 59, 62], F = [53, 57, 60], E = [52, 56, 59], Dm = [57, 62, 65];
export const SCORES = {
  menu: {
    beat: 60 / 116 / 2, steps: 18,
    chords: [Am, Am, G, Am, F, G, E, Am], bass: [45, 45, 43, 45, 41, 43, 40, 45],
    lead: [
      { 0: 69, 3: 71, 4: 72, 8: 71, 10: 69, 12: 71, 16: 72 }, { 0: 74, 4: 72, 6: 71, 8: 69, 12: 69 },
      { 0: 71, 3: 72, 4: 74, 8: 72, 10: 71, 12: 67, 16: 69 }, { 0: 71, 2: 72, 4: 71, 6: 69, 12: 69 },
      { 0: 72, 4: 76, 8: 74, 10: 72, 12: 77, 16: 76 }, { 0: 74, 4: 72, 8: 71, 12: 74, 15: 72, 16: 71 },
      { 0: 68, 3: 71, 4: 72, 8: 71, 10: 68, 12: 65, 16: 64 }, { 0: 69, 12: 64 },
    ],
    play(m, bar, s, t) {
      const c = this.chords[bar], b = this.bass[bar];
      if ([0, 8].includes(s)) m.kick(t, 0.3);
      if ([4, 12, 16].includes(s)) m.clap(t, 0.1);
      if (s % 2 === 0) m.hat(t, 0.025);
      if ([0, 4, 8, 12].includes(s)) m.pluck(b + (s === 8 ? 7 : 0), t, 0.34, 0.26, 480);
      if (s === 0) for (const n of c) m.pad(n, t, this.beat * 18, 0.016);
      if ([2, 6, 10, 14, 16].includes(s)) for (const n of c) m.stab(n + 12, t, 0.12, 0.018, 1500);
      const n = this.lead[bar][s];
      if (!n) return;
      let len = 1; // hold until the next note
      while (s + len < 18 && !this.lead[bar][s + len]) len++;
      m.reed(n, t, this.beat * Math.min(len, 6) * 0.95, 0.07);
      m.pluck(n, t, 0.3, 0.09, 1300);
    },
  },
};

export class Music {
  constructor(ctx, out, noise) { Object.assign(this, { ctx, out, noise, mood: null, step: 0, next: 0 }); }

  // Keeps a little ahead of the clock; silent only skips the notes so nothing drifts
  run(mood, silent) {
    const now = this.ctx.currentTime;
    if (mood !== this.mood) { this.mood = mood; this.step = SCORES[mood].from?.() || 0; this.next = now + 0.06; }
    const score = SCORES[mood], bars = score.bars || score.chords.length;
    if (this.next < now) this.next = now + 0.02; // tab was asleep
    while (this.next < now + 0.12) {
      if (!silent) score.play(this, Math.floor(this.step / score.steps) % bars, this.step % score.steps, this.next);
      this.step++;
      this.next += score.beat;
    }
  }

  // ---------- Instruments ----------

  voice(type, n, t, len, vol, cut, { attack = 0.004, detune = 0, q = 1, to = cut } = {}) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.value = hz(n); o.detune.value = detune;
    f.type = 'lowpass'; f.Q.value = q;
    f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    return { o, g, play: () => { o.connect(f).connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.05); } };
  }
  pluck(n, t, len, vol, cut) { const v = this.voice('sawtooth', n, t, len, vol, cut * 2.4, { q: 5, to: cut * 0.6 }); v.g.gain.exponentialRampToValueAtTime(0.001, t + len); v.play(); }
  stab(n, t, len, vol, cut) { const v = this.voice('sawtooth', n, t, len, vol, cut, { q: 3, to: Math.max(200, cut * 0.4) }); v.g.gain.exponentialRampToValueAtTime(0.001, t + len); v.play(); }
  // Accordion: two reeds slightly out of tune with each other
  reed(n, t, len, vol) {
    for (const [type, d, k] of [['square', -7, 0.6], ['sawtooth', 8, 1]]) {
      const v = this.voice(type, n, t, len, vol * k, 2100, { attack: 0.025, detune: d });
      v.g.gain.setValueAtTime(vol * k, t + Math.max(0.03, len - 0.05));
      v.g.gain.linearRampToValueAtTime(0.0001, t + len);
      v.play();
    }
  }
  pad(n, t, len, vol) {
    for (const d of [-9, 9]) {
      const v = this.voice('sawtooth', n, t, len, vol, 500, { attack: len * 0.3, detune: d, to: 1100 });
      v.g.gain.linearRampToValueAtTime(0.0001, t + len);
      v.play();
    }
  }
  kick(t, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.21);
  }
  hiss(t, len, vol, type, freq) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5, len);
  }
  // Goblet drum: the deep stroke and the sharp one
  dum(t, vol) { this.kick(t, vol); this.hiss(t, 0.03, vol * 0.2, 'bandpass', 500); }
  tek(t, vol) { this.hiss(t, 0.05, vol * 1.6, 'bandpass', 3100); }
  // Long-necked lute: a pair of strings, one of them an octave up
  saz(n, t, len, vol) { len = Math.min(1.4, len + 0.15); this.pluck(n, t, len, vol, 1700); this.pluck(n + 12.06, t + 0.008, len * 0.7, vol * 0.45, 2300); }
  // Reed flute: hollow, breathy, with a slow tremble
  ney(n, t, len, vol) {
    len = Math.max(0.25, len);
    for (const [type, q, k] of [['triangle', 0, 1], ['sine', 12, 0.3]]) {
      const v = this.voice(type, n + q, t, len, vol * k, 2400, { attack: 0.07 }), l = this.ctx.createOscillator(), d = this.ctx.createGain();
      l.frequency.value = 5; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(16, t + Math.min(len, 0.6));
      l.connect(d).connect(v.o.detune); l.start(t); l.stop(t + len + 0.05);
      v.g.gain.setValueAtTime(vol * k, t + len * 0.75); v.g.gain.linearRampToValueAtTime(0.0001, t + len);
      v.play();
    }
    this.hiss(t, Math.min(len, 0.4), vol * 0.12, 'bandpass', hz(n) * 2);
  }
  held(type, n, t, len, vol, cut, attack, detune = 0) { len = Math.max(0.1, len); const v = this.voice(type, n, t, len, vol, cut, { attack, detune }); v.g.gain.setValueAtTime(vol, t + len * 0.8); v.g.gain.linearRampToValueAtTime(0.0001, t + len); v.play(); }
  strings(n, t, len, vol) { for (const d of [-11, 0, 12]) this.held('sawtooth', n, t, len, vol * 0.5, 2600, 0.06, d); }
  lead(n, t, len, vol, cut) { this.held('square', n, t, len, vol, cut, 0.008); this.held('square', n, t, len, vol * 0.5, cut, 0.008, 9); }
  organ(n, t, len, vol) { for (const [q, k] of [[0, 1], [12, 0.6], [19, 0.35]]) this.held('sine', n + q, t, len, vol * k, 5000, 0.02); this.held('square', n, t, len, vol * 0.25, 900, 0.02); }
  fuzz(n, t, len, vol) { this.held('sawtooth', n, t, len, vol, 2100, 0.01); this.held('square', n, t, len, vol * 0.8, 1500, 0.01, 6); this.held('square', n + 7, t, len, vol * 0.25, 1200, 0.01); }
  // Electric piano
  keys(n, t, len, vol) { for (const [q, k, l] of [[0, 1, 1], [12, 0.25, 0.5], [28, 0.1, 0.12]]) { const v = this.voice('sine', n + q, t, len * l, vol * k, 6000); v.g.gain.exponentialRampToValueAtTime(0.0005, t + len * l); v.play(); } }
  hat(t, vol) { this.hiss(t, 0.035, vol, 'highpass', 7500); }
  clap(t, vol = 0.2) { this.hiss(t, 0.03, vol * 0.7, 'bandpass', 1500); this.hiss(t + 0.018, 0.14, vol, 'bandpass', 1700); }
}
