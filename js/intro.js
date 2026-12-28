// Studio ident: a car wipes the screen to cream, the Bihune emblem slams down,
// the letters land one by one, then everything dissolves to black.
const CREAM = '#fef7ef', NAVY = '#2b3a4a', ORANGE = '#f06824';
const EMBLEM = 104;                       // rows of the image above the lettering
const LETTERS = [[0, 21], [25, 30], [35, 56], [61, 81], [86, 107], [112, 130]];
const WIPE = [0.3, 1.15], SLAM = 1.45, FIRST = 1.95, STEP = 0.13, GAMES = 2.95, FADE = [4.5, 5.2];
export const INTRO_LENGTH = 5.5;

const image = new Image();
image.src = new URL('../img/bihune.png', import.meta.url).href;

const CAR = [
  '........KKKKKKKK..........',
  '......KKWWWKWWWKK.........',
  '.....KKWWWWKWWWWKK........',
  '.OOOOOOOOOOOOOOOOOOOOOOO..',
  'ROOOOOOOOOOOOOOOOOOOOOOOOY',
  'ROOOOOOOOOOOOOOOOOOOOOOOOY',
  '.OOKKKKOOOOOOOOOOKKKKOOOO.',
  '...KGGK..........KGGK.....',
  '...KKKK..........KKKK.....',
];
const INK = { K: '#181420', W: '#8cb0bc', O: ORANGE, R: '#e23e26', Y: '#f8e8a0', G: '#c8c4bc' };

export class Intro {
  constructor(audio) { this.audio = audio; this.t = 0; this.cues = new Set(); }

  cue(at, fn) {
    if (this.t < at || this.cues.has(at)) return;
    this.cues.add(at);
    fn();
  }

  // Returns true when finished
  draw(hud, dt) {
    this.t += dt;
    const { t, audio } = this, c = hud.ctx, W = hud.canvas.width, H = hud.canvas.height;
    this.cue(0.1, () => audio.pass());
    this.cue(SLAM, () => audio.crash(18));
    LETTERS.forEach((_, i) => this.cue(FIRST + i * STEP, () => audio.beep([[330, 392, 440, 494, 587, 659][i]], 0.09, 0.1)));
    this.cue(GAMES, () => { audio.crash(9); audio.beep([165, 247, 330, 494], 0.09, 0.12); });

    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const wipe = Math.max(0, Math.min(1, (t - WIPE[0]) / (WIPE[1] - WIPE[0]))), edge = Math.round(wipe * (W + 70)) - 45;
    c.fillStyle = CREAM;
    // Ragged, blocky edge behind the car
    for (let y = 0; y < H; y += 4) c.fillRect(0, y, Math.max(0, edge + (y * 7919 >> 3) % 9), 4);
    if (wipe > 0 && wipe < 1) {
      const y0 = Math.round(H / 2) - 10, s = 2;
      CAR.forEach((row, y) => [...row].forEach((ch, x) => {
        if (INK[ch]) { c.fillStyle = INK[ch]; c.fillRect(edge + x * s, y0 + y * s, s, s); }
      }));
    }

    const shake = t > SLAM && t < SLAM + 0.3 ? Math.round((SLAM + 0.3 - t) * 14 * Math.sin(t * 90)) : 0;
    const total = image.height + 18, x0 = Math.round((W - image.width) / 2) + shake, y0 = Math.round((H - total) / 2);
    c.imageSmoothingEnabled = false;
    if (image.complete && image.naturalWidth) {
      if (t > SLAM - 0.16) {
        // Drops in from oversized to actual pixels
        const k = Math.max(0, (SLAM - t) / 0.16), z = 1 + k * 2, w = image.width * z, h = EMBLEM * z;
        c.drawImage(image, 0, 0, image.width, EMBLEM, Math.round(x0 + (image.width - w) / 2), Math.round(y0 - 4 + (EMBLEM - h) / 2), Math.round(w), Math.round(h));
      }
      LETTERS.forEach(([a, b], i) => {
        const age = t - FIRST - i * STEP;
        if (age < 0) return;
        const hop = Math.round(Math.max(0, 1 - age / 0.14) * 10);
        c.drawImage(image, a, EMBLEM, b - a, image.height - EMBLEM, x0 + a, y0 + EMBLEM + 2 - hop, b - a, image.height - EMBLEM);
      });
    }
    if (t > GAMES) hud.text('G A M E S', W / 2 + 1, y0 + image.height + 10, NAVY, 1, 0.5, null);
    if (t > SLAM && t < SLAM + 0.07) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); }

    const fade = (t - FADE[0]) / (FADE[1] - FADE[0]);
    if (fade > 0) {
      c.fillStyle = '#000';
      for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
        if (((x * 374761 + y * 668265) ^ (x * y * 31)) % 97 / 97 < fade) c.fillRect(x, y, 4, 4);
      }
    }
    return t > INTRO_LENGTH;
  }
}
