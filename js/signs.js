// Road signs in the shapes and colours of the KGM standard ("Karayolu Trafik Isaretleme Standartlari - 1").
// A sign faces the driver: u runs to the driver's right, y up, and every layer lies a little in front of the last.
import { eachRun, textWidth } from './font.js';
import { quad } from './models.js';
import { T } from './textures.js';

const BLUE = [0.05, 0.27, 0.62], WHITE = [0.96, 0.96, 0.95], BLACK = [0.07, 0.07, 0.08], RED = [0.8, 0.09, 0.1], STEEL = [0.56, 0.58, 0.6], AMBER = [0.95, 0.68, 0.1], GREEN = [0.1, 0.6, 0.3];
const LETTER = 0.3;

export const local = o => { const c = Math.cos(o.h), s = Math.sin(o.h); return (u, y, v) => [o.x + c * u - s * v, o.y + y, o.z + s * u + c * v]; };

class Panel {
  constructor(b, o) { this.b = b; this.at = local(o); this.depth = 0.06; }
  layer() { this.depth += 0.022; return this; }
  shape(pts, c) { // convex, from corner points [u, y]
    for (let k = 1; k < pts.length - 1; k += 2) {
      const p = [pts[0], pts[k], pts[k + 1], pts[Math.min(k + 2, pts.length - 1)]];
      quad(this.b, p.map(([u, y]) => this.at(u, y, this.depth)), T.REFLEX, c);
    }
    return this;
  }
  rect(u0, y0, u1, y1, c) { return this.shape([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], c); }
  disc(u, y, r, c, n = 16, turn = 0) { return this.shape(Array.from({ length: n }, (_, k) => { const a = (k + turn) / n * Math.PI * 2; return [u + Math.cos(a) * r, y + Math.sin(a) * r]; }), c); }
  stroke(a, b, w, c) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; return this.shape([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], c); }
  // align: 0 starts at u, 0.5 is centred on it, 1 ends there; y is the foot of the letters
  text(s, u, y, h, c, align = 0) {
    const px = h / 7, x = u - align * textWidth(s) * px;
    eachRun(s, (i, row, n) => this.rect(x + i * px, y + (6 - row) * px, x + (i + n) * px, y + (7 - row) * px, c));
    return this;
  }
  // Plate with a border line set in from the edge
  plate(u0, y0, u1, y1, fill, line) { const e = 0.05, d = 0.1; return this.rect(u0, y0, u1, y1, fill).layer().rect(u0 + e, y0 + e, u1 - e, y1 - e, line).layer().rect(u0 + d, y0 + d, u1 - d, y1 - d, fill).layer(); }
  post(u, top, r = 0.045) {
    const k = [[-r, r], [r, r], [r, -r], [-r, -r]];
    for (let i = 0; i < 4; i++) { const p = k[i], q = k[(i + 1) % 4]; quad(this.b, [this.at(u + p[0], -1, p[1]), this.at(u + q[0], -1, q[1]), this.at(u + q[0], top, q[1]), this.at(u + p[0], top, p[1])], T.WHITE, STEEL, 1, 1, 1, i % 2 ? 0.8 : 1); }
    return this;
  }
  // Grey back, seen by the traffic coming the other way
  back(u0, y0, u1, y1) { quad(this.b, [this.at(u1, y0, 0.05), this.at(u0, y0, 0.05), this.at(u0, y1, 0.05), this.at(u1, y1, 0.05)], T.WHITE, STEEL, 1, 1, 1, 0.85); return this; }
}

const triangle = (p, y, side, c, inset = 0) => { const h = side * 0.866; p.shape([[-side / 2 + inset * 1.73, y + inset], [side / 2 - inset * 1.73, y + inset], [0, y + h - inset * 2]], c); return h; };

const DRAW = {
  town(p, o, y) { const w = o.wide / 2, h = LETTER + 0.5; p.back(-w, y, w, y + h).plate(-w, y, w, y + h, BLUE, WHITE).text(o.text, 0, y + 0.21, LETTER, WHITE, 0.5); return [w * 0.6, h]; },
  end(p, o, y) { const [u, h] = DRAW.town(p, o, y), w = o.wide / 2 - 0.12; p.layer().stroke([-w, y + 0.13], [w, y + h - 0.13], 0.13, RED); return [u, h]; },
  far(p, o, y) {
    const w = o.wide / 2, h = o.rows.length * 0.52 + (o.text ? 0.62 : 0.3), top = o.text ? 0.98 : 0.6; // a village road has no number
    p.back(-w, y, w, y + h).plate(-w, y, w, y + h, BLUE, WHITE);
    const n = textWidth(o.text) * 0.2 / 7 / 2;
    if (o.text) p.rect(-n - 0.08, y + h - 0.44, n + 0.08, y + h - 0.14, WHITE).layer().rect(-n - 0.05, y + h - 0.41, n + 0.05, y + h - 0.17, BLUE).layer().text(o.text, 0, y + h - 0.39, 0.2, WHITE, 0.5);
    o.rows.forEach(([name, km], i) => { const at = y + h - top - i * 0.52; p.text(name, -w + 0.22, at, LETTER, WHITE).text(String(km), w - 0.22, at, LETTER, WHITE, 1); });
    return [w * 0.6, h];
  },
  // Where the roads at a fork lead: [name, km, turn], turn -1 left, 0 straight on, 1 right
  fork(p, o, y) {
    const w = o.wide / 2, h = o.rows.length * 0.52 + 0.3, x = -w + 0.36;
    p.back(-w, y, w, y + h).plate(-w, y, w, y + h, BLUE, WHITE);
    o.rows.forEach(([name, km, turn], i) => {
      const at = y + h - 0.6 - i * 0.52, c = at + LETTER / 2, a = 0.16, u = turn ? [turn, 0] : [0, 1], v = [-u[1], u[0]], q = (m, n) => [x + u[0] * m + v[0] * n, c + u[1] * m + v[1] * n];
      p.stroke(q(-a, 0), q(0.04, 0), 0.075, WHITE).shape([q(0.02, -0.13), q(a + 0.02, 0), q(0.02, 0.13)], WHITE);
      p.text(name, -w + 0.68, at, LETTER, WHITE).text(String(km), w - 0.22, at, LETTER, WHITE, 1);
      if (i && turn !== o.rows[i - 1][2]) p.rect(-w + 0.12, at + LETTER + 0.09, w - 0.12, at + LETTER + 0.12, WHITE);
    });
    return [w * 0.6, h];
  },
  // Blue arrow at the turn itself
  point(p, o, y) {
    const w = o.wide / 2, h = 0.6, d = o.right ? 1 : -1, tip = 0.3;
    const body = (e, c) => { const q = [[-w + e, y + e], [w - tip - e * 0.4, y + e], [w - e * 1.4, y + h / 2], [w - tip - e * 0.4, y + h - e], [-w + e, y + h - e]].map(([u, v]) => [u * d, v]); p.shape(d > 0 ? q : q.reverse(), c).layer(); };
    p.back(-w + 0.25, y, w - 0.25, y + h);
    body(0, BLUE); body(0.035, WHITE); body(0.07, BLUE);
    if (d > 0) p.text(o.text, -w + 0.18, y + 0.17, 0.26, WHITE).text(o.km, w - tip - 0.06, y + 0.17, 0.26, WHITE, 1);
    else p.text(o.km, -w + tip + 0.06, y + 0.17, 0.26, WHITE).text(o.text, w - 0.18, y + 0.17, 0.26, WHITE, 1);
    return [w * 0.55, h];
  },
  limit(p, o, y) { const r = o.size / 2; p.back(-r * 0.7, y + r * 0.3, r * 0.7, y + r * 1.7).disc(0, y + r, r, RED).layer().disc(0, y + r, r * 0.78, WHITE).layer(); const h = r * (o.text.length > 2 ? 0.58 : 0.78); p.text(o.text, 0, y + r - h / 2, h, BLACK, 0.5); return [0, o.size]; },
  stop(p, o, y) { const r = o.size / 2; p.disc(0, y + r, r, WHITE, 8, 0.5).layer().disc(0, y + r, r * 0.92, RED, 8, 0.5).layer().text(o.text, 0, y + r - 0.1, 0.2, WHITE, 0.5); return [0, o.size]; },
  warn(p, o, y) { p.back(-o.size * 0.25, y + 0.05, o.size * 0.25, y + o.size * 0.5); const h = triangle(p, y, o.size, RED); p.layer(); triangle(p, y, o.size, WHITE, o.size * 0.075); p.layer(); return h; },
  bend(p, o, y) {
    const h = DRAW.warn(p, o, y), k = o.size / 1.35, d = o.right ? 1 : -1, at = (u, v) => [u * k * d, y + v * k], w = 0.09 * k;
    p.stroke(at(-0.12, 0.2), at(-0.12, 0.45), w, BLACK).stroke(at(-0.12, 0.45), at(0.1, 0.62), w, BLACK);
    const tip = [at(0.05, 0.5), at(0.22, 0.7), at(-0.03, 0.7)];
    p.shape(d > 0 ? tip : [...tip].reverse(), BLACK);
    return [0, h];
  },
  grade(p, o, y) {
    const h = DRAW.warn(p, o, y), k = o.size / 1.35, w = 0.3 * k, y0 = y + 0.17 * k;
    p.shape(o.up ? [[-w, y0], [w, y0], [w, y0 + 0.26 * k]] : [[-w, y0], [w, y0], [-w, y0 + 0.26 * k]], BLACK).text(o.text, 0, y + 0.52 * k, 0.17 * k, BLACK, 0.5);
    return [0, h];
  },
  lights(p, o, y) {
    const h = DRAW.warn(p, o, y), k = o.size;
    p.rect(-0.08 * k, y + 0.14 * k, 0.08 * k, y + 0.58 * k, BLACK).layer();
    [GREEN, AMBER, RED].forEach((c, i) => p.disc(0, y + (0.22 + i * 0.14) * k, 0.052 * k, c, 8));
    return [0, h];
  },
  // Service signs: blue with the symbol on a white field
  service(p, y) { p.back(-0.45, y, 0.45, y + 1.35).rect(-0.45, y, 0.45, y + 1.35, BLUE).layer().rect(-0.33, y + 0.36, 0.33, y + 1.1, WHITE).layer(); },
  fuel(p, o, y) {
    DRAW.service(p, y);
    p.rect(-0.2, y + 0.45, 0.08, y + 1.0, BLACK).stroke([0.1, y + 0.55], [0.2, y + 0.55], 0.04, BLACK).stroke([0.2, y + 0.53], [0.2, y + 0.92], 0.04, BLACK).stroke([0.2, y + 0.9], [0.1, y + 1.0], 0.04, BLACK).layer().rect(-0.15, y + 0.78, 0.03, y + 0.94, WHITE);
    return [0, 1.35];
  },
  rest(p, o, y) {
    DRAW.service(p, y);
    // Tea glass on its saucer
    p.shape([[-0.1, y + 0.55], [0.1, y + 0.55], [0.07, y + 0.75], [0.12, y + 0.98], [-0.12, y + 0.98], [-0.07, y + 0.75]], BLACK).rect(-0.2, y + 0.48, 0.2, y + 0.53, BLACK).layer().shape([[-0.075, y + 0.58], [0.075, y + 0.58], [0.05, y + 0.75], [0.08, y + 0.88], [-0.08, y + 0.88], [-0.05, y + 0.75]], [0.72, 0.2, 0.08]);
    return [0, 1.35];
  },
  // White arrow plate with the village and its distance
  village(p, o, y) {
    const w = o.wide / 2, h = 0.46, d = o.right ? 1 : -1, tip = 0.24;
    const body = (e, c) => { const q = [[-w + e, y + e], [w - tip - e * 0.4, y + e], [w - e * 1.4, y + h / 2], [w - tip - e * 0.4, y + h - e], [-w + e, y + h - e]].map(([u, v]) => [u * d, v]); p.shape(d > 0 ? q : q.reverse(), c).layer(); };
    p.back(-w + 0.2, y, w - 0.2, y + h);
    body(0, WHITE); body(0.03, BLACK); body(0.06, WHITE);
    if (d > 0) p.text(o.text, -w + 0.16, y + 0.13, 0.2, BLACK).text(o.km, w - tip - 0.06, y + 0.13, 0.2, BLACK, 1);
    else p.text(o.km, -w + tip + 0.06, y + 0.13, 0.2, BLACK).text(o.text, w - 0.16, y + 0.13, 0.2, BLACK, 1);
    return [w * 0.55, h];
  },
};

const chevron = (p, u, y, size, d, c) => { const w = size * 0.34, h = size / 2; for (const e of [-1, 1]) { const q = [[u - d * w * 0.9, y + h + e * h], [u + d * w * 0.1, y + h + e * h], [u + d * w, y + h], [u, y + h]]; p.shape(d * e > 0 ? q.reverse() : q, c); } };
Object.assign(DRAW, {
  // T-33: red arrowheads on white along the outside of a bend
  chevron(p, o, y) { y -= 0.6; const n = o.wide > 1 ? 3 : 1, w = o.wide / 2; p.back(-w, y, w, y + 0.8).rect(-w, y, w, y + 0.8, WHITE).layer(); for (let k = 0; k < n; k++) chevron(p, (k - (n - 1) / 2) * 0.6, y + 0.06, 0.68, o.right ? 1 : -1, RED); return [n > 1 ? w * 0.6 : 0, 0.8]; },
  // Name of a street on the corner
  street(p, o) { const w = o.wide / 2, y = 2.3; p.back(-w, y, w, y + 0.62).rect(-w, y, w, y + 0.62, WHITE).layer().rect(-w + 0.03, y + 0.03, w - 0.03, y + 0.39, [0.06, 0.2, 0.46]).layer().text(o.text, 0, y + 0.1, 0.2, WHITE, 0.5).text(o.over, 0, y + 0.44, 0.12, [0.7, 0.1, 0.1], 0.5); return [0, 0.8]; },
  // Where a neighbourhood begins
  quarter(p, o, y) { const w = o.wide / 2, k = o.small ? 0.15 : 0.24, h = k + 0.38; p.back(-w, y, w, y + h).plate(-w, y, w, y + h, WHITE, [0.06, 0.2, 0.46]).text(o.text, 0, y + 0.17, k, [0.06, 0.2, 0.46], 0.5); return [o.small ? 0 : w * 0.6, h]; },
  oneway(p, o, y) { p.back(-0.45, y, 0.45, y + 0.3).rect(-0.45, y, 0.45, y + 0.3, BLUE).layer().stroke([o.right ? -0.32 : 0.32, y + 0.15], [o.right ? 0.12 : -0.12, y + 0.15], 0.08, WHITE); const d = o.right ? 1 : -1, q = [[d * 0.1, y + 0.03], [d * 0.36, y + 0.15], [d * 0.1, y + 0.27]]; p.shape(d > 0 ? q : q.reverse(), WHITE); return [0, 0.3]; },
  noentry(p, o, y) { const r = o.size / 2; p.disc(0, y + r, r, WHITE).layer().disc(0, y + r, r * 0.94, RED).layer().rect(-r * 0.68, y + r * 0.82, r * 0.68, y + r * 1.18, WHITE); return [0, o.size]; },
  nopark(p, o, y) { const r = o.size / 2, k = r * 0.62; p.disc(0, y + r, r, RED).layer().disc(0, y + r, r * 0.8, BLUE).layer().stroke([-k, y + r + k], [k, y + r - k], r * 0.2, RED); return [0, o.size]; },
  nopass(p, o, y) { const r = o.size / 2; p.disc(0, y + r, r, RED).layer().disc(0, y + r, r * 0.8, WHITE).layer(); for (const [u, c] of [[-0.36, RED], [0.36, BLACK]]) p.rect((u - 0.24) * r, y + r * 0.82, (u + 0.24) * r, y + r * 1.12, c).rect((u - 0.15) * r, y + r * 1.1, (u + 0.15) * r, y + r * 1.32, c).rect((u - 0.22) * r, y + r * 0.7, (u - 0.1) * r, y + r * 0.84, c).rect((u + 0.1) * r, y + r * 0.7, (u + 0.22) * r, y + r * 0.84, c); return [0, o.size]; },
  // Pedestrian crossing: a walker on a white triangle
  cross(p, o, y) { p.back(-0.35, y, 0.35, y + 0.75).rect(-0.38, y, 0.38, y + 0.76, BLUE).layer().shape([[-0.32, y + 0.08], [0.32, y + 0.08], [0, y + 0.66]], WHITE).layer(); p.disc(0.01, y + 0.45, 0.045, BLACK, 8).stroke([0, y + 0.4], [-0.01, y + 0.25], 0.07, BLACK).stroke([0, y + 0.27], [0.08, y + 0.13], 0.045, BLACK).stroke([-0.01, y + 0.27], [-0.09, y + 0.13], 0.045, BLACK); return [0, 0.76]; },
  bus(p, o, y) { p.back(-0.3, y, 0.3, y + 0.8).rect(-0.32, y, 0.32, y + 0.8, BLUE).layer().rect(-0.24, y + 0.2, 0.24, y + 0.7, WHITE).layer().text('D', 0, y + 0.28, 0.34, BLACK, 0.5); return [0, 0.8]; },
  // A side road joins the main one
  joins(p, o, y) { const h = DRAW.warn(p, o, y), k = o.size; p.stroke([0, y + 0.14 * k], [0, y + 0.6 * k], 0.1 * k, BLACK).stroke([0, y + 0.3 * k], [(o.right ? 0.2 : -0.2) * k, y + 0.3 * k], 0.05 * k, BLACK); return [0, h]; },
  twoway(p, o, y) { const h = DRAW.warn(p, o, y), k = o.size; for (const d of [-1, 1]) { const u = d * 0.09 * k, a = y + 0.16 * k, c = y + 0.5 * k; p.stroke([u, a + (d < 0 ? 0.1 * k : 0)], [u, c - (d > 0 ? 0.1 * k : 0)], 0.05 * k, BLACK); const t = d > 0 ? [[u - 0.07 * k, c - 0.12 * k], [u + 0.07 * k, c - 0.12 * k], [u, c]] : [[u - 0.07 * k, a + 0.12 * k], [u, a], [u + 0.07 * k, a + 0.12 * k]]; p.shape(t, BLACK); } return [0, h]; },
});

// Arrow inside a direction panel: down over a lane, up, or bent to a side; size is its height
function arrow(p, u, y, size, way, c) {
  const w = size * 0.17, d = way === 'left' ? -1 : 1, tip = q => p.shape(d > 0 || way === 'down' ? q : [...q].reverse(), c);
  if (way === 'down') { p.stroke([u, y + size * 0.4], [u, y + size], w, c).shape([[u - size * 0.34, y + size * 0.45], [u, y], [u + size * 0.34, y + size * 0.45]], c); return; }
  if (way === 'up') { p.stroke([u, y], [u, y + size * 0.6], w, c).shape([[u - size * 0.34, y + size * 0.55], [u + size * 0.34, y + size * 0.55], [u, y + size]], c); return; }
  p.stroke([u - d * size * 0.2, y], [u - d * size * 0.2, y + size * 0.72], w, c);
  p.stroke(d > 0 ? [u - size * 0.28, y + size * 0.65] : [u - size * 0.12, y + size * 0.65], d > 0 ? [u + size * 0.12, y + size * 0.65] : [u + size * 0.28, y + size * 0.65], w, c);
  tip([[u + d * size * 0.08, y + size * 0.32], [u + d * size * 0.46, y + size * 0.65], [u + d * size * 0.08, y + size * 0.98]]);
}
// Signs over the carriageway (B-1b). o.panels, from left to right: { lines, num, way, local, wide }, lanes: how many arrows point down
function gantryMesh(b, o) {
  const p = new Panel(b, o), total = o.panels.reduce((n, q) => n + q.wide + 0.12, -0.12), tall = 2.1, y0 = 5.5, bar = (u0, v0, u1, v1, r, c = STEEL) => { p.depth = -0.1; p.stroke([u0, v0], [u1, v1], r, c); p.back(Math.min(u0, u1) - (u0 === u1 ? r / 2 : 0), Math.min(v0, v1) - (v0 === v1 ? r / 2 : 0), Math.max(u0, u1) + (u0 === u1 ? r / 2 : 0), Math.max(v0, v1) + (v0 === v1 ? r / 2 : 0)); };
  p.post(0, y0 + tall, 0.15); if (o.span) p.post(-o.span, y0 + tall, 0.15);
  const reach = o.span || total + 0.6;
  for (const y of [y0 + 0.45, y0 + tall - 0.35]) bar(-reach, y, 0, y, 0.16);
  for (let u = 0.6; u < reach - 0.5; u += 1.2) bar(-u, y0 + 0.45, -u - 1.1, y0 + tall - 0.35, 0.07);
  let u = o.span ? -o.span / 2 - total / 2 : -reach + 0.1;
  for (const q of o.panels) {
    const a = u, c = u + q.wide, mid = (a + c) / 2, turn = q.way !== 'down', n = q.lines.length;
    p.depth = 0.08; p.back(a, y0, c, y0 + tall); p.depth = 0.1; p.plate(a, y0, c, y0 + tall, BLUE, WHITE);
    const at = turn ? (q.way === 'left' ? mid + 0.32 : mid - 0.32) : mid, foot = i => y0 + tall - 0.62 - i * 0.52, high = 0.33;
    if (q.local) { const w = Math.max(...q.lines.map(t => textWidth(t))) * high / 7 / 2 + 0.12; p.rect(at - w, foot(n - 1) - 0.13, at + w, foot(0) + high + 0.13, WHITE).layer(); }
    q.lines.forEach((t, i) => p.text(t, at, foot(i), high, q.local ? BLACK : WHITE, 0.5));
    if (turn) arrow(p, q.way === 'left' ? a + 0.5 : c - 0.5, y0 + 0.55, 0.85, q.way, WHITE);
    else for (const l of o.lanes) if (l > a + 0.3 && l < c - 0.3) arrow(p, l, y0 + 0.17, 0.5, 'down', WHITE);
    if (q.num) { const w = textWidth(q.num) * 0.2 / 7 / 2, m = turn ? at : o.lanes.length > 1 ? (o.lanes[0] + o.lanes[1]) / 2 : a + w + 0.4; p.rect(m - w - 0.09, y0 + 0.2, m + w + 0.09, y0 + 0.52, WHITE).layer().rect(m - w - 0.06, y0 + 0.23, m + w + 0.06, y0 + 0.49, BLUE).layer().text(q.num, m, y0 + 0.26, 0.2, WHITE, 0.5); }
    u = c + 0.12;
  }
}

export function signMesh(b, o) {
  if (o.type === 'over') { gantryMesh(b, o); return; }
  const p = new Panel(b, o), y = o.town ? 2.2 : 1.5, [u, h] = DRAW[o.type](p, o, y);
  for (const k of u ? [-u, u] : [0]) p.post(k, y + h * 0.92);
}

// Name over a shop window: u is its middle, y its foot, on a wall v out from the middle of the building
export function shopSign(b, o, text, u, y, v, wide, tall, fill, ink = WHITE) {
  const p = new Panel(b, o), size = Math.min(tall * 0.55, (wide - 0.4) / textWidth(text) * 7);
  p.depth = v; p.rect(u - wide / 2, y, u + wide / 2, y + tall, fill).layer().text(text, u, y + (tall - size) / 2, size, ink, 0.5);
}

// Name board of a filling station or rest area, readable from both sides
export function boardMesh(b, o, y, wide, tall, fill) {
  for (const turn of [0, Math.PI]) {
    const p = new Panel(b, { ...o, h: o.h + turn }), words = o.name.split(' '), first = words.slice(0, -1 - (o.name.includes('TESİSİ') ? 1 : 0)).join(' '), rest = o.name.slice(first.length + 1);
    const size = s => Math.min(tall * 0.3, (wide - 0.3) / textWidth(s) * 7);
    p.rect(-wide / 2, y, wide / 2, y + tall, fill).layer().text(first, 0, y + tall * 0.54, size(first), WHITE, 0.5).text(rest, 0, y + tall * 0.14, size(rest) * 0.8, [0.97, 0.8, 0.35], 0.5);
  }
}

// Traffic light: pole with an arm over the lane; the lamps are lit each frame
export const LAMPS = [[0.55, 'red'], [0.27, 'amber'], [0, 'green']];
export const HEADS = [[0, 2.5], [-3.2, 5.1]];
export function signalMesh(b, o) {
  const p = new Panel(b, o);
  p.post(0, 5.9, 0.07);
  p.depth = 0; p.stroke([0, 5.85], [-3.2, 5.95], 0.09, STEEL);
  for (const [u, y] of HEADS) {
    p.back(u - 0.17, y - 0.18, u + 0.17, y + 0.73); p.depth = 0.1; p.rect(u - 0.17, y - 0.18, u + 0.17, y + 0.73, BLACK).layer();
    for (const [dy] of LAMPS) p.disc(u, y + dy, 0.11, [0.17, 0.17, 0.18], 8);
  }
}
