// Everything is synthesised: engine, tyres, wind and the road underneath.
import { Music } from './music.js';
import './radio.js';

export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.levels = [0.5, 0.8, 0.6]; }

  // Browsers only allow sound after a user gesture
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.out = this.gain(this.muted ? 0 : 0.6); // everything
    this.master = this.gain(1);                 // effects
    this.music = this.gain(1);
    this.master.connect(this.out); this.music.connect(this.out);
    // The radio comes out of small speakers in the doors
    this.radio = this.gain(1);
    const box = this.filter('highpass', 150, 0.5), cone = this.filter('lowpass', 6200, 0.6);
    this.radio.connect(box).connect(cone).connect(this.out);
    this.out.connect(c.createDynamicsCompressor()).connect(c.destination);
    this.setVolumes(...this.levels);
    const buf = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.engine = this.gain(0);
    this.low = this.filter('lowpass', 400);
    this.low.connect(this.engine).connect(this.master);
    this.oscs = [['sawtooth', 1], ['square', 0.5], ['sawtooth', 1.01]].map(([type, k]) => {
      const o = c.createOscillator();
      o.type = type; o.connect(this.low); o.start();
      return { o, k };
    });
    this.skid = this.loop('bandpass', 1300, 4);
    this.wind = this.loop('lowpass', 420, 0.5);
    this.tyres = this.loop('bandpass', 170, 0.8);
    this.others = this.loop('bandpass', 620, 0.7);
    this.band = new Music(c, this.music, buf);
    this.tuner = new Music(c, this.radio, buf);
    this.hooter = this.gain(0); this.hooter.connect(this.master);
    const mouth = this.filter('lowpass', 2400); mouth.connect(this.hooter);
    for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(mouth); o.start(); }
    this.drops = this.loop('highpass', 2600, 0.4);
    this.patter = this.loop('bandpass', 900, 0.6);
    this.surf = this.loop('lowpass', 480, 0.4); this.foam = this.loop('bandpass', 2100, 0.5); this.cry = 3;
  }

  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  filter(type, f, q = 1) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  loop(type, f, q) {
    const s = this.ctx.createBufferSource(), g = this.gain(0);
    s.buffer = this.noise; s.loop = true;
    s.connect(this.filter(type, f, q)).connect(g).connect(this.master);
    s.start();
    return g;
  }
  mute() {
    this.muted = !this.muted;
    if (this.ctx) this.out.gain.value = this.muted ? 0 : 0.6;
  }
  setVolumes(music, effects, radio = this.levels[2]) {
    this.levels = [music, effects, radio];
    if (!this.ctx) return;
    this.music.gain.value = music * 0.85;
    this.master.gain.value = effects * 1.25;
    this.radio.gain.value = this.playing ? radio * 1.1 : 0;
  }

  // Called every frame with the car, or null for silence. mood names the music; rush: 0..1, another car sweeping past;
  // shore: 0..1, how near the sea is; station: what the radio plays; rain: 0..1; inside: heard from the driver's seat
  update(c, mood = null, rush = 0, { station = null, rain = 0, inside = false, running = true, horn = false, shore = 0, gulls = true } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, to = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
    if (mood) this.band.run(mood, !this.levels[0]);
    to(this.hooter.gain, c && horn ? 0.12 : 0, 0.012);
    if (station !== this.playing) { this.playing = station; to(this.radio.gain, station ? this.levels[2] * 1.1 : 0, 0.05); }
    if (station) this.tuner.run(station, !this.levels[2]);
    to(this.drops.gain, rain * (inside ? 0.025 : 0.06), 0.4); to(this.patter.gain, rain * (inside ? 0.13 : 0.03), 0.4);
    to(this.others.gain, c ? rush * 0.3 : 0, 0.09);
    // Waves come in one after the other, no two alike; gulls call now and then
    { const near = shore ** 1.4 * (inside ? 0.55 : 1), wave = Math.max(0, Math.sin(t * 0.72) * 0.7 + Math.sin(t * 0.47 + 1) * 0.3), back = Math.max(0, Math.sin(t * 0.72 - 0.7)); to(this.surf.gain, near * (0.05 + 0.2 * wave), 0.25); to(this.foam.gain, near * (0.006 + 0.04 * back * back), 0.25); }
    if (shore > 0.35 && gulls && c && t > this.cry) { if (this.cry > t - 20) this.gull(0.035 * shore * (inside ? 0.5 : 1)); this.cry = t + 5 + Math.random() * 13; }
    if (!c) { for (const n of [this.engine, this.skid, this.wind, this.tyres]) to(n.gain, 0); return; }
    const v = Math.abs(c.forward), rev = c.rpm / c.spec.redline, f = c.rpm / 30,  // four strokes, four cylinders
      diesel = c.spec.fuel === 'DİZEL', hush = c.spec.fuel === 'HİBRİT' ? 0.35 + 0.5 * Math.min(1, c.gas + v / 25) : 1; // a hybrid creeps on its motor
    for (const { o, k } of this.oscs) to(o.frequency, f * (diesel && k === 0.5 ? 0.25 : k), 0.04);
    to(this.low.frequency, (190 + rev * 520 + c.gas * 420) * (diesel ? 1.35 : 1));
    to(this.engine.gain, (0.07 + c.gas * 0.09 + rev * 0.03) * (running ? hush : 0));
    to(this.skid.gain, c.slide > 1.4 && c.rough < 0.6 ? Math.min(0.16, (c.slide - 1.4) * 0.05) : 0);
    to(this.wind.gain, Math.min(0.16, v * v * 0.00012));
    to(this.tyres.gain, Math.min(1, v / 22) * (0.05 + c.rough * 0.3));
  }

  burst(len, vol, type, f) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource(), g = this.gain(0), t = this.ctx.currentTime;
    s.buffer = this.noise;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(this.filter(type, f)).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.5, len);
  }
  beep(freqs, len = 0.08, vol = 0.12, type = 'square') {
    if (!this.ctx) return;
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.gain(0), t = this.ctx.currentTime + i * len;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len * 1.5);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + len * 1.5);
    });
  }
  horn(far) { const v = 0.09 / (1 + far / 12); this.beep([392], 0.3, v, 'sawtooth'); this.beep([494], 0.3, v, 'sawtooth'); }
  // A few falling cries, each a little lower than the last
  gull(vol) {
    const n = 2 + Math.floor(Math.random() * 3), top = 1500 + Math.random() * 350, t0 = this.ctx.currentTime;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.3 + Math.random() * 0.06), f = top * (1 - i * 0.05), o = this.ctx.createOscillator(), g = this.gain(0);
      o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.72, t); o.frequency.linearRampToValueAtTime(f, t + 0.06); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.26);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * (1 - i * 0.15), t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.3);
    }
  }
  // For the studio ident
  crash(v) { this.burst(0.12 + v * 0.02, Math.min(0.75, 0.25 + v * 0.025), 'lowpass', 900 + v * 80); }
  pass() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.gain(0);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(190, t + 0.6); o.frequency.linearRampToValueAtTime(85, t + 1.3);
    g.gain.setValueAtTime(0.02, t); g.gain.linearRampToValueAtTime(0.35, t + 0.65); g.gain.linearRampToValueAtTime(0.001, t + 1.35);
    o.connect(this.filter('lowpass', 1100)).connect(g).connect(this.master);
    o.start(t); o.stop(t + 1.4);
  }
  thud(v) { this.burst(0.15 + v * 0.01, Math.min(0.6, 0.15 + v * 0.03), 'lowpass', 500 + v * 30); }
  tick(up) { this.burst(0.018, 0.16, 'bandpass', up ? 2700 : 1900); }
  click() { this.burst(0.02, 0.18, 'bandpass', 1500); }
  wipe() { this.burst(0.22, 0.035, 'bandpass', 700); }
  starter() { for (let i = 0; i < 4; i++) setTimeout(() => this.burst(0.11, 0.2, 'lowpass', 420), i * 130); }
  tune() { this.burst(0.28, 0.07, 'bandpass', 2300); this.burst(0.12, 0.05, 'highpass', 5000); }
  shift() { this.burst(0.05, 0.14, 'bandpass', 750); }
  refuse() { this.burst(0.2, 0.12, 'bandpass', 2400); }
}
