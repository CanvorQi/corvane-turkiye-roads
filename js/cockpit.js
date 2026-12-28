// Inside of the car for the first-person view, in car space: +x right, +y up, -z forward.
import { T } from './textures.js';
import { box, carMesh, quad } from './models.js';
import { eachRun, textWidth } from './font.js';
import { lock } from './physics.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const BLACK = [0.07, 0.07, 0.08], DARK = [0.13, 0.12, 0.13], CREAM = [0.92, 0.9, 0.8], RED = [0.95, 0.16, 0.08], CHROME = [0.8, 0.8, 0.82], GREEN = [0.25, 0.95, 0.4], AMBER = [1, 0.62, 0.15], BLUE = [0.35, 0.6, 1];
const DIAL = 0.066, SCREEN = [0.03, 0.05, 0.09];

// Where the driver's eyes and the controls are; left-hand drive
export function seat(spec) {
  const { belt, roof, wide, cabin: [c0, c1] } = spec, eave = roof - 0.06;
  const x = -wide * 0.38, y = belt + clamp((eave - belt) * 0.68, 0.14, 0.32), z = c1 + 0.3;
  const face = Math.max(z - 0.7, c0 + 0.1), dash = Math.min(belt, y - 0.2);
  return {
    x, y, z, face, dash,
    wheel: [x, dash - 0.09, face + 0.19],
    dials: [-0.092, 0.092].map(d => [x + d, dash - 0.028, face + 0.03]),
    mirror: { x: x + 0.27, y: y + clamp(eave - 0.05 - y, 0.03, 0.13), z: z - 0.5, w: 0.1, h: 0.026 },
    lever: [0.0, Math.max(0.42, dash - 0.32), face + 0.25],
  };
}

const sweep = k => (225 - 270 * clamp(k, 0, 1)) * Math.PI / 180;

function disc(b, x, y, z, r, c, n = 14, tile = T.WHITE) {
  const at = i => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r, z];
  for (let i = 0; i < n; i++) quad(b, [[x, y, z], at(i), at(i + 1), at(i + 1)], tile, c);
}
// Turned knob standing out of the dash by d
function knob(b, x, y, z, r, d, c, cap = c) {
  const n = 12, at = (i, q, e) => [x + Math.cos(i / n * 2 * Math.PI) * q, y + Math.sin(i / n * 2 * Math.PI) * q, z + e];
  for (let i = 0; i < n; i++) quad(b, [at(i, r, 0), at(i + 1, r, 0), at(i + 1, r * 0.9, d), at(i, r * 0.9, d)], T.WHITE, c, 1, 1, 1, 0.7 + 0.3 * Math.sin(i / n * 2 * Math.PI));
  disc(b, x, y, z + d, r * 0.9, cap, n);
}
// Upright rectangle facing the driver
const plate = (b, x0, y0, x1, y1, z, tile, c, w = 1, h = 1, a = 1) => quad(b, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], tile, c, w, h, a);

// Pixel text on a surface facing the driver; x is the middle, y the top, px the size of one pixel
function write(b, text, x, y, z, px, c) {
  const x0 = x - textWidth(String(text)) * px / 2;
  eachRun(String(text), (col, row, n) => plate(b, x0 + col * px, y - (row + 1) * px, x0 + (col + n) * px, y - row * px, z, T.GLOW, c));
}

// Radial mark on a dial from radius r0 to r1
function mark(b, [x, y, z], a, r0, r1, w, c) {
  const u = Math.cos(a), v = Math.sin(a);
  const at = (r, s) => [x + u * r - v * s, y + v * r + u * s, z];
  quad(b, [at(r0, -w), at(r1, -w), at(r1, w), at(r0, w)], T.GLOW, c);
}

const FINISH = { wood: [T.WOOD, [1, 1, 1], 5], metal: [T.METAL, [0.8, 0.8, 0.82], 4], plain: [T.SKIN, [0.42, 0.42, 0.44], 6], paint: [T.WHITE, null, 1] };

export function cockpitMesh(spec, paint) {
  const s = seat(spec), { belt, roof, wide, look, inside: q, cabin: [c0, c1, c2, c3] } = spec, F = s.face, D = s.dash;
  const side = wide * look.shoulder - 0.04, eave = roof - 0.06, old = q.style === 'old', accent = q.accent || CHROME;
  const [trimTile, trimC, trimN] = FINISH[q.trim], trim = trimC || accent;
  const b = carMesh({ ...spec, open: q.lining.map(v => v * 0.62) }, paint);
  const across = (x0, x1, y0, z0, y1, z1, tile, c, n = 1, shade = 1) => quad(b, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], tile, c, n, 1, 1, shade);

  // ---------- Dashboard ----------
  across(-side, side, D + 0.012, F - 0.05, belt + 0.006, c0 + 0.02, T.SKIN, q.pad, 8, 1.15);
  across(-side, side, D - 0.012, F, D + 0.012, F - 0.05, T.SKIN, q.pad, 8, 1.4);
  across(-side, side, D - 0.062, F + 0.004, D - 0.012, F, T.SKIN, q.pad, 8);
  across(-side, side, D - 0.092, F + 0.007, D - 0.062, F + 0.007, trimTile, trim, trimN);
  across(-side, side, D - 0.0945, F + 0.009, D - 0.092, F + 0.009, T.WHITE, CHROME, 1, old ? 1 : 0.7);
  across(-side, side, D - 0.24, F + 0.015, D - 0.0945, F + 0.004, T.SKIN, q.low, 7, 0.95);
  across(-side, side, D - 0.45, F - 0.05, D - 0.24, F + 0.015, T.SKIN, q.low, 7, 0.6);
  // Slots for warm air below the windscreen
  for (const x of [-0.42, 0, 0.42]) across(x - 0.17, x + 0.17, mix(D + 0.012, belt + 0.006, 0.7) + 0.004, mix(F - 0.05, c0 + 0.02, 0.7), mix(D + 0.012, belt + 0.006, 0.82) + 0.004, mix(F - 0.05, c0 + 0.02, 0.82), T.VENT, [0.5, 0.5, 0.5], 4);
  // Panel below the windscreen; the crown of the hood would leave a slit here
  plate(b, -side, belt - 0.1, side, belt + 0.03, c0 + 0.01, T.WHITE, BLACK);
  // Air vents with a little wheel beside each
  for (const x of [-side + 0.085, side - 0.085, -0.062, 0.062]) {
    if (q.round) { knob(b, x, D - 0.038, F + 0.004, 0.036, 0.012, CHROME, BLACK); plate(b, x - 0.022, D - 0.06, x + 0.022, D - 0.016, F + 0.018, T.VENT, [0.8, 0.8, 0.8]); }
    else { box(b, x - 0.058, D - 0.062, F, x + 0.058, D - 0.014, F + 0.01, BLACK); plate(b, x - 0.053, D - 0.058, x + 0.053, D - 0.018, F + 0.011, T.VENT, [0.85, 0.85, 0.85], 2); box(b, x - 0.006, D - 0.043, F + 0.01, x + 0.006, D - 0.033, F + 0.018, CHROME); }
  }
  // Glovebox and, on newer cars, the airbag seam above it
  const g0 = 0.19, g1 = side - 0.09, seam = q.low.map(v => v * 0.45);
  box(b, g0, D - 0.225, F + 0.006, g1, D - 0.105, F + 0.018, q.low, T.SKIN);
  plate(b, g0 - 0.003, D - 0.228, g1 + 0.003, D - 0.102, F + 0.0145, T.WHITE, seam);
  box(b, (g0 + g1) / 2 - 0.035, D - 0.125, F + 0.018, (g0 + g1) / 2 + 0.035, D - 0.113, F + 0.026, old ? CHROME : DARK);
  if (!old) { for (const y of [-0.016, -0.056]) plate(b, 0.17, D + y, side - 0.17, D + y + 0.002, F + 0.006, T.WHITE, seam); }
  if (q.lace) { // crocheted cloth on the dash
    for (let i = 0; i < 14; i++) { const x = 0.13 + i * 0.036, drop = i % 2 ? 0.05 : 0.034; quad(b, [[x, D + 0.013, F - 0.049], [x + 0.036, D + 0.013, F - 0.049], [x + 0.036, belt + 0.01, c0 + 0.12], [x, belt + 0.01, c0 + 0.12]], T.CLOTH, [0.96, 0.94, 0.88], 2, 4, 0.8); plate(b, x, D + 0.013 - drop, x + 0.036, D + 0.013, F + 0.007, T.CLOTH, [0.96, 0.94, 0.88], 2, 2, 0.75); }
  }

  // ---------- Instruments ----------
  const hx = 0.178, n = 12, arc = i => { const a = Math.PI * i / n; return [s.x - Math.cos(a) * hx, D - 0.03 + Math.sin(a) ** 0.6 * 0.088]; };
  plate(b, s.x - hx, D - 0.115, s.x + hx, D + 0.03, F + 0.022, T.WHITE, BLACK);
  for (let i = 0; i < n; i++) {
    const [x0, y0] = arc(i), [x1, y1] = arc(i + 1);
    quad(b, [[x0, y0, F + 0.085], [x1, y1, F + 0.085], [x1, y1, F - 0.12], [x0, y0, F - 0.12]], T.SKIN, q.pad, 1, 1, 1, 0.8 + 0.4 * Math.sin(Math.PI * (i + 0.5) / n));
    quad(b, [[x0, D - 0.04, F + 0.022], [x1, D - 0.04, F + 0.022], [x1, y1, F + 0.022], [x0, y0, F + 0.022]], T.WHITE, BLACK);
  }
  for (const d of [-1, 1]) box(b, s.x + d * hx - 0.006, D - 0.13, F, s.x + d * hx + 0.006, D - 0.025, F + 0.085, q.pad);
  box(b, s.x - hx, D - 0.135, F, s.x + hx, D - 0.115, F + 0.07, q.pad);
  const kmh = Math.round(spec.max * 3.6 / 20) * 20;
  if (q.digital) { plate(b, s.x - 0.163, D - 0.102, s.x + 0.163, D + 0.036, F + 0.026, T.GLOW, SCREEN); plate(b, s.x - 0.163, D + 0.034, s.x + 0.163, D + 0.036, F + 0.027, T.GLOW, accent); }
  else s.dials.forEach((d, i) => {
    disc(b, d[0], d[1], d[2] - 0.003, DIAL + 0.006, old || q.style === 'lux' ? CHROME : [0.42, 0.42, 0.45], 24);
    disc(b, d[0], d[1], d[2] - 0.001, DIAL, [0.025, 0.025, 0.035], 24);
    const top = [d[0], d[1], d[2] + 0.001], ink = q.ink || CREAM, face = (k, text, px) => { const a = sweep(k); write(b, text, d[0] + Math.cos(a) * DIAL * 0.62, d[1] + Math.sin(a) * DIAL * 0.62 + px * 3.5, d[2] + 0.001, px, ink); };
    if (i) { // engine speed in thousands, red at the end
      const last = spec.redline / 1000, at = v => v / last * 0.9;
      for (let v = 0; at(v) <= 1; v += 0.5) mark(b, top, sweep(at(v)), DIAL * (v % 1 ? 0.88 : 0.8), DIAL * 0.97, v % 1 ? 0.0009 : 0.0015, v > last - 0.6 ? RED : ink);
      for (let v = 0; at(v) <= 1; v++) face(at(v), v, 0.0017);
      for (let k = 0; k < 6; k++) mark(b, top, sweep(0.9 + k * 0.02), DIAL * 0.93, DIAL * 0.98, 0.0018, RED);
    } else for (let v = 0; v <= kmh; v += 10) {
      const k = v / (spec.max * 3.6);
      if (k > 1.01) break;
      mark(b, top, sweep(k), DIAL * (v % 20 ? 0.9 : 0.8), DIAL * 0.97, v % 20 ? 0.0007 : 0.0014, ink);
      if (v % 40 === 0) face(k, v, 0.00125);
    }
  });
  if (!q.digital) plate(b, s.x - 0.0235, D - 0.075, s.x + 0.0235, D - 0.005, F + 0.028, T.GLOW, SCREEN);

  // Column with its two stalks: signals on the left, wipers on the right
  box(b, s.x - 0.035, D - 0.15, F + 0.02, s.x + 0.035, D - 0.08, s.wheel[2] - 0.02, DARK);
  for (const d of [-1, 1]) { box(b, s.x + (d < 0 ? -0.15 : 0.035), D - 0.083, F + 0.115, s.x + (d < 0 ? -0.035 : 0.15), D - 0.071, F + 0.127, BLACK); box(b, s.x + d * 0.15 - 0.012, D - 0.087, F + 0.112, s.x + d * 0.15 + 0.012, D - 0.067, F + 0.13, [0.2, 0.2, 0.22]); }

  // ---------- Middle of the dash ----------
  box(b, -0.128, D - 0.25, F, 0.128, D - 0.096, F + 0.02, q.pad, T.SKIN);
  const z = F + 0.021;
  if (q.screen) { // tablet on top, a row of buttons where the radio used to be
    box(b, -0.115, D - 0.012, F - 0.03, 0.115, D + 0.092, F - 0.014, BLACK);
    plate(b, -0.107, D - 0.004, 0.107, D + 0.085, F - 0.013, T.GLOW, SCREEN);
    for (let i = 0; i < 6; i++) { box(b, -0.1 + i * 0.034, D - 0.13, z - 0.002, -0.072 + i * 0.034, D - 0.112, z + 0.005, i === 2 ? [0.55, 0.1, 0.08] : [0.22, 0.22, 0.25]); }
  } else {
    box(b, -0.108, D - 0.158, z - 0.002, 0.108, D - 0.1, z + 0.006, BLACK);
    plate(b, -0.062, D - 0.13, 0.062, D - 0.105, z + 0.007, T.GLOW, q.style === 'old' ? [0.1, 0.13, 0.05] : SCREEN);
    for (const d of [-1, 1]) knob(b, d * 0.085, D - 0.125, z + 0.006, 0.014, 0.014, old ? CHROME : [0.3, 0.3, 0.33]);
    if (old) plate(b, -0.055, D - 0.153, 0.055, D - 0.138, z + 0.007, T.VENT, [0.6, 0.6, 0.6], 3); // cassette slot
    else for (let i = 0; i < 6; i++) box(b, -0.06 + i * 0.0205, D - 0.152, z + 0.005, -0.043 + i * 0.0205, D - 0.139, z + 0.01, [0.26, 0.26, 0.29]);
    plate(b, -0.012, D - 0.1755, 0.012, D - 0.1625, z + 0.003, T.WHITE, [0.7, 0.1, 0.08]); // hazard switch
  }
  for (const x of [-0.075, 0, 0.075]) { knob(b, x, D - 0.205, z, 0.023, 0.016, [0.2, 0.2, 0.22], old ? [0.32, 0.32, 0.34] : [0.27, 0.27, 0.3]); plate(b, x - 0.0015, D - 0.203, x + 0.0015, D - 0.185, z + 0.018, T.GLOW, x < 0 ? [0.4, 0.6, 1] : x > 0 ? [1, 0.45, 0.3] : CREAM); }

  // Console between the seats: lever gate, cups, handbrake
  const [lx, ly, lz] = s.lever, back = s.z + 0.16;
  box(b, -0.105, 0.28, F + 0.02, 0.105, ly - 0.02, back, q.low, T.SKIN);
  box(b, -0.085, ly - 0.02, lz - 0.09, 0.085, ly - 0.012, lz + 0.09, trim, trimTile);
  for (let i = 4; i > 0; i--) box(b, lx - 0.012 * i, ly - 0.012, lz - 0.012 * i, lx + 0.012 * i, ly - 0.012 + (5 - i) * 0.011, lz + 0.012 * i, i % 2 ? BLACK : DARK, T.SKIN);
  for (const u of [-0.045, 0.045]) { box(b, u - 0.035, ly - 0.02, lz + 0.13, u + 0.035, ly - 0.01, lz + 0.2, DARK); }
  box(b, 0.02, ly - 0.02, lz + 0.23, 0.05, ly + 0.03, lz + 0.42, BLACK, T.SKIN); box(b, 0.022, ly + 0.02, lz + 0.18, 0.048, ly + 0.05, lz + 0.3, old ? CHROME : DARK);

  // ---------- Doors ----------
  const inner = Math.min(c3, spec.half - 0.05);
  for (const d of [-1, 1]) {
    const x = d * side, panel = (y0, y1, z0, z1, lift, tile, c, w = 1, h = 1) => quad(b, [[x - d * lift, y0, z0], [x - d * lift, y0, z1], [x - d * lift, y1, z1], [x - d * lift, y1, z0]], tile, c, w, h);
    panel(0.3, belt - 0.12, c0, inner, 0, T.SKIN, q.low.map(v => v * 0.85), 8, 2);
    panel(belt - 0.12, belt - 0.085, c0, inner, 0.004, trimTile, trim.map(v => v * 0.9), trimN);
    panel(belt - 0.085, belt, c0, inner, 0.002, T.SKIN, q.pad, 8);
    box(b, x - 0.035, belt - 0.005, c0 + 0.05, x + 0.035, belt + 0.012, inner, q.pad, T.SKIN);
    // Armrest with switches, pull, speaker, and a crank on old cars
    box(b, x - (d > 0 ? 0.075 : 0), belt - 0.23, s.z - 0.45, x + (d < 0 ? 0.075 : 0), belt - 0.185, s.z + 0.2, q.pad, T.SKIN);
    panel(belt - 0.33, belt - 0.27, s.z - 0.42, s.z + 0.12, 0.004, T.CLOTH, q.seat, 8, 1);
    box(b, x - 0.022, belt - 0.15, s.z - 0.3, x + 0.022, belt - 0.13, s.z - 0.19, CHROME);
    if (old) { box(b, x - 0.03, belt - 0.275, s.z - 0.21, x + 0.03, belt - 0.26, s.z - 0.12, CHROME); box(b, x - 0.05, belt - 0.285, s.z - 0.13, x + 0.05, belt - 0.25, s.z - 0.105, BLACK); }
    else for (let i = 0; i < (d < 0 ? 4 : 1); i++) box(b, x - d * 0.055 - 0.015, belt - 0.186, s.z - 0.36 + i * 0.045, x - d * 0.055 + 0.015, belt - 0.178, s.z - 0.33 + i * 0.045, [0.28, 0.28, 0.31]);
    panel(belt - 0.32, belt - 0.21, c0 + 0.12, c0 + 0.27, 0.006, T.GRILLE, [0.45, 0.45, 0.47], 2, 1);
    // Mirror glass outside shows the sky behind
    const mx = d * (side + 0.12); plate(b, mx - 0.06, belt + 0.045, mx + 0.06, belt + 0.135, c0 + 0.385, T.GLASS, [1.5, 1.6, 1.7]);
  }

  // ---------- Roof ----------
  const lid = wide * look.shoulder - look.tumble, cloth = q.lining;
  quad(b, [[-lid, eave - 0.006, c2], [lid, eave - 0.006, c2], [lid, eave - 0.006, c1], [-lid, eave - 0.006, c1]], T.CLOTH, cloth, 12, 12);
  for (const x of [s.x, -s.x]) { // sun visors
    box(b, x - 0.17, eave - 0.03, c1 + 0.03, x + 0.17, eave - 0.012, c1 + 0.17, cloth.map(v => v * 0.92), T.SKIN); plate(b, x - 0.17, eave - 0.03, x + 0.17, eave - 0.012, c1 + 0.171, T.WHITE, cloth.map(v => v * 0.7));
    box(b, x * 1.55 - 0.012, eave - 0.05, s.z + 0.12, x * 1.55 + 0.012, eave - 0.03, s.z + 0.32, cloth.map(v => v * 0.75));
  }
  box(b, -0.07, eave - 0.026, c1 + 0.06, 0.07, eave - 0.006, c1 + 0.16, cloth.map(v => v * 0.85)); plate(b, -0.05, eave - 0.024, 0.05, eave - 0.01, c1 + 0.161, T.WHITE, [0.95, 0.93, 0.82]);

  // ---------- Seats ----------
  const body = q.seat, rib = q.seat.map(v => v * 0.8), stitch = q.accent || q.seat.map(v => Math.min(1, v * 1.5));
  const chair = (x, z0, w, tall) => {
    box(b, x - w, 0.36, z0 - 0.5, x + w, 0.5, z0 + 0.02, body, T.CLOTH);
    box(b, x - w, 0.42, z0, x + w, belt - 0.02, z0 + 0.12, body, T.CLOTH);
    for (const d of [-1, 1]) { box(b, x + d * w - 0.045, 0.45, z0 - 0.05, x + d * w + 0.025, belt - 0.08, z0 + 0.1, rib, T.SKIN); plate(b, x + d * (w - 0.055) - 0.002, 0.45, x + d * (w - 0.055) + 0.002, belt - 0.04, z0 + 0.1215, T.WHITE, stitch); }
    if (tall) { for (const d of [-0.05, 0.05]) box(b, x + d - 0.006, belt - 0.02, z0 + 0.05, x + d + 0.006, belt + 0.04, z0 + 0.062, CHROME); box(b, x - 0.12, belt + 0.03, z0 + 0.015, x + 0.12, belt + 0.16, z0 + 0.1, body, T.CLOTH); }
  };
  chair(s.x, back, 0.22, true); chair(-s.x, back, 0.22, true);
  if (!spec.tall) {
    const rear = Math.max(s.z + 0.3, c2 - 0.12);
    if (c2 - s.z > 0.4) { box(b, -side + 0.04, 0.42, rear, side - 0.04, belt - 0.03, rear + 0.14, body, T.CLOTH); for (const x of [-0.36, 0.36]) box(b, x - 0.11, belt - 0.03, rear + 0.04, x + 0.11, belt + 0.07, rear + 0.12, body, T.CLOTH); }
    // Parcel shelf up to the rear window
    quad(b, [[-side, belt - 0.03, inner], [side, belt - 0.03, inner], [side, belt - 0.03, rear], [-side, belt - 0.03, rear]], T.CLOTH, DARK, 6, 3);
    if (old && inner - rear > 0.25) box(b, -0.12, belt - 0.03, rear + 0.2, 0.12, belt + 0.05, rear + 0.32, [0.72, 0.3, 0.42], T.CLOTH); // paper tissues in a knitted cover
  }
  // Seat belts on the middle pillars
  for (const d of [-1, 1]) { const x = d * (side - 0.03); quad(b, [[x, belt - 0.3, s.z + 0.2], [x, belt - 0.3, s.z + 0.245], [d * (lid - 0.02), eave - 0.06, s.z + 0.245], [d * (lid - 0.02), eave - 0.06, s.z + 0.2]], T.CLOTH, [0.2, 0.2, 0.22], 1, 6); }

  // Rear-view mirror housing; the reflection is drawn over its glass
  const m = s.mirror;
  box(b, m.x - m.w - 0.006, m.y - m.h - 0.006, m.z - 0.03, m.x + m.w + 0.006, m.y + m.h + 0.006, m.z - 0.001, BLACK);
  box(b, m.x - 0.008, m.y + m.h, m.z - 0.03, m.x + 0.008, Math.max(m.y + m.h + 0.01, eave - 0.01), m.z - 0.02, DARK);
  return b;
}

// Steering wheel around its own centre, facing the driver
// How far the wheel in the driver's hands is turned: always the same multiple of the angle of the front wheels
export const turned = c => c.steer * lock(c.spec, Math.abs(c.forward)) * 5;

export function steeringMesh(spec) {
  const q = spec.inside, b = [], n = 28, r = q.style === 'old' ? 0.205 : 0.195, t = q.style === 'old' ? 0.009 : 0.0145, ring = 6, skin = q.style === 'old' ? [0.1, 0.09, 0.09] : [0.26, 0.25, 0.26], accent = q.accent || CHROME;
  const at = (i, j) => { const a = i / n * 2 * Math.PI, e = j / ring * 2 * Math.PI, k = r + Math.cos(e) * t; return [Math.cos(a) * k, Math.sin(a) * k, Math.sin(e) * t]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) {
    const grip = q.style !== 'old' && [2, 3, 4, 10, 11, 12].includes(i);
    quad(b, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], T.SKIN, skin.map(v => v * (grip ? 0.7 : 1)), 1, 1, 1, 0.75 + 0.45 * Math.sin((j + 0.5) / ring * 2 * Math.PI));
  }
  if (q.style === 'sport') for (const i of [6.7]) { const a = i / n * 2 * Math.PI; quad(b, [[Math.cos(a) * (r - t), Math.sin(a) * (r - t), t + 0.001], [Math.cos(a) * (r + t), Math.sin(a) * (r + t), t + 0.001], [Math.cos(a + 0.09) * (r + t), Math.sin(a + 0.09) * (r + t), t + 0.001], [Math.cos(a + 0.09) * (r - t), Math.sin(a + 0.09) * (r - t), t + 0.001]], T.WHITE, accent); }
  const spokes = { 2: [-0.2, Math.PI + 0.2], 3: [0, Math.PI, Math.PI * 1.5], 4: [0.12, Math.PI - 0.12, Math.PI * 1.32, Math.PI * 1.68] }[q.spokes];
  for (const a of spokes) {
    const u = Math.cos(a), v = Math.sin(a), on = (k, w, z) => [u * k - v * w, v * k + u * w, z], w0 = q.style === 'old' ? 0.012 : 0.026, w1 = q.style === 'old' ? 0.009 : 0.015;
    quad(b, [on(0.04, -w0, -0.012), on(r, -w1, 0), on(r, w1, 0), on(0.04, w0, -0.012)], T.METAL, q.style === 'old' ? CHROME : [0.45, 0.45, 0.48]);
    if (q.style !== 'old' && Math.abs(v) < 0.3) for (const k of [0.09, 0.115]) quad(b, [on(k, -0.01, -0.004), on(k + 0.018, -0.01, -0.003), on(k + 0.018, 0.01, -0.003), on(k, 0.01, -0.004)], T.WHITE, [0.14, 0.14, 0.16]);
  }
  if (q.style === 'old') { // thin horn ring round a small button
    for (let i = 0; i < n; i++) { const e = j => { const a = j / n * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; }, [u, v] = e(i), [x, y] = e(i + 1); quad(b, [[u * 0.1, v * 0.1, 0], [u * 0.106, v * 0.106, 0], [x * 0.106, y * 0.106, 0], [x * 0.1, y * 0.1, 0]], T.WHITE, CHROME); }
    disc(b, 0, 0, 0.004, 0.045, [0.12, 0.1, 0.1], 16); disc(b, 0, 0, 0.006, 0.02, accent, 12);
  } else {
    box(b, -0.062, -0.05, -0.03, 0.062, 0.045, 0.004, skin.map(v => v * 0.8), T.SKIN); box(b, -0.05, -0.062, -0.03, 0.05, 0.055, 0.003, skin.map(v => v * 0.8));
    disc(b, 0, 0, 0.007, 0.018, CHROME, 12); disc(b, 0, 0, 0.008, 0.013, accent, 12);
  }
  return b;
}

// Everything that moves or lights up. state: { speed, rev, kmh, gear, station, clock, temp, blink: [left, right], beams: 0..2, running, still, sway: [x, z], rain, snow, wipe, time }
// speed and rev run from 0 to 1 over the dial
export function moving(b, spec, state) {
  const s = seat(spec), q = spec.inside, F = s.face, D = s.dash, accent = q.accent || CHROME, auto = spec.box === 'auto';
  const gear = state.gear < 0 ? 'R' : !state.gear ? 'N' : auto ? (state.still ? 'P' : 'D') : state.gear, on = state.running;
  if (q.digital) {
    if (on) {
      const z = F + 0.028;
      write(b, state.kmh, s.x, D + 0.02, z, 0.0062, [0.95, 0.97, 1]); write(b, 'KM/S', s.x, D - 0.032, z, 0.0016, [0.6, 0.66, 0.78]);
      write(b, gear, s.x - 0.095, D - 0.006, z, 0.0045, accent);
      write(b, 'ŞARJ', s.x + 0.075, D - 0.052, z, 0.0013, GREEN); write(b, 'GÜÇ', s.x + 0.135, D - 0.052, z, 0.0013, AMBER);
      for (let i = 0; i < 12; i++) plate(b, s.x - 0.15 + i * 0.0252, D - 0.085, s.x - 0.129 + i * 0.0252, D - 0.071, z, T.GLOW, i / 12 < state.rev ? (i > 8 ? AMBER : accent) : [0.1, 0.14, 0.22]);
    }
  } else {
    s.dials.forEach((d, i) => { const at = [d[0], d[1], d[2] + 0.004]; mark(b, at, sweep(i ? state.rev : state.speed), -0.014, DIAL * 0.86, 0.0022, q.needle || RED); disc(b, d[0], d[1], d[2] + 0.005, 0.009, BLACK, 10); });
    if (on) { write(b, gear, s.x, D - 0.014, F + 0.03, 0.0034, q.style === 'old' ? AMBER : [0.95, 0.97, 1]); write(b, state.clock, s.x, D - 0.052, F + 0.03, 0.0013, [0.65, 0.7, 0.8]); }
  }
  // Tell-tales along the lower edge
  const y = D - 0.108, z = F + 0.029, lamp = (x, c, w = 0.0045) => plate(b, s.x + x - w, y, s.x + x + w, y + 0.008, z, T.GLOW, c);
  [-1, 1].forEach((d, i) => { if (state.blink[i]) quad(b, [[s.x + d * 0.024, D + 0.034, z], [s.x + d * 0.04, D + 0.042, z], [s.x + d * 0.024, D + 0.05, z], [s.x + d * 0.024, D + 0.05, z]], T.GLOW, GREEN); });
  if (state.beams) lamp(-0.03, state.beams > 1 ? BLUE : GREEN);
  if (!on) { lamp(0.01, RED); lamp(0.03, AMBER); }
  if (state.held) lamp(0.05, RED);

  // Radio, or the screen that swallowed it
  if (q.screen) {
    const zz = F - 0.012, top = D + 0.079;
    write(b, state.clock, -0.075, top, zz, 0.0019, [0.95, 0.97, 1]); write(b, state.temp + ' C', 0.078, top, zz, 0.0019, [0.95, 0.97, 1]);
    plate(b, -0.1, D + 0.058, 0.1, D + 0.0595, zz, T.GLOW, accent);
    write(b, state.station.short, 0, D + 0.048, zz, 0.0036, state.station.id ? accent : [0.4, 0.44, 0.52]);
    if (state.station.id) { write(b, state.station.at + ' FM', 0, D + 0.017, zz, 0.0018, [0.7, 0.75, 0.85]); bars(b, 0, D + 0.0, zz, state.time, accent); }
  } else {
    const c = q.style === 'old' ? [0.75, 0.95, 0.35] : AMBER;
    write(b, state.station.id ? state.station.short : state.clock, 0, D - 0.1095, F + 0.0285, 0.0021, c);
    if (state.station.id) bars(b, 0, D - 0.1295, F + 0.0285, state.time, c.map(v => v * 0.7), 0.0028);
  }

  // Gear lever follows the gate: odd gears forward, even ones back
  const [lx, ly, lz] = s.lever, g = state.gear, tx = auto ? 0 : g < 0 ? 0.05 : g ? (Math.floor((g - 1) / 2) - 1) * 0.03 : 0, tz = auto ? (g < 0 ? -0.03 : 0.02) : g ? (g > 0 && g % 2 ? -0.032 : 0.032) : 0;
  const a = [lx, ly + 0.03, lz], k = [lx + tx, ly + (auto ? 0.1 : 0.145), lz + tz], w = 0.006;
  quad(b, [[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [k[0] + w, k[1], k[2]], [k[0] - w, k[1], k[2]]], T.WHITE, CHROME);
  quad(b, [[a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [k[0], k[1], k[2] + w], [k[0], k[1], k[2] - w]], T.WHITE, CHROME, 1, 1, 1, 0.7);
  if (auto) box(b, k[0] - 0.022, k[1] - 0.012, k[2] - 0.03, k[0] + 0.022, k[1] + 0.022, k[2] + 0.03, BLACK, T.SKIN);
  else { box(b, k[0] - 0.021, k[1] - 0.012, k[2] - 0.021, k[0] + 0.021, k[1] + 0.024, k[2] + 0.021, q.trim === 'wood' ? [1, 1, 1] : [0.16, 0.16, 0.18], q.trim === 'wood' ? T.WOOD : T.SKIN); }

  if (q.charm) charm(b, s.mirror, q.charm, state.sway);
  glass(b, spec, state);
}

// Dancing bars of the sound
function bars(b, x, y, z, t, c, px = 0.004) { for (let i = 0; i < 15; i++) { const h = px * (0.5 + 2.2 * Math.abs(Math.sin(t * (2.1 + i % 4) + i * 1.7) * Math.sin(t * 1.3 + i))); plate(b, x + (i - 7.5) * px * 1.7, y - px * 2.2, x + (i - 7.5) * px * 1.7 + px, y - px * 2.2 + h, z, T.GLOW, c); } }

// What hangs from the mirror: a blue glass eye against envy, or prayer beads
function charm(b, m, kind, [sx, sz]) {
  const x0 = m.x, y0 = m.y - m.h - 0.004, z0 = m.z - 0.012, at = (d, l) => [x0 + sx * l + d, y0 - l, z0 + sz * l];
  const string = (l, c) => { const p = at(0, 0), q = at(0, l); quad(b, [[p[0] - 0.001, p[1], p[2]], [p[0] + 0.001, p[1], p[2]], [q[0] + 0.001, q[1], q[2]], [q[0] - 0.001, q[1], q[2]]], T.WHITE, c); };
  if (kind === 'eye') {
    string(0.045, [0.85, 0.85, 0.8]);
    const [x, y, z] = at(0, 0.06);
    [[0.0175, [0.08, 0.2, 0.62]], [0.011, [0.95, 0.96, 0.98]], [0.0075, [0.4, 0.7, 0.92]], [0.0038, [0.04, 0.05, 0.1]]].forEach(([r, c], i) => disc(b, x, y, z + i * 0.0015, r, c, 14));
  } else {
    for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI, [x, y, z] = at(Math.sin(a) * 0.014, 0.036 - Math.cos(a) * 0.034); box(b, x - 0.0038, y - 0.0038, z - 0.0038, x + 0.0038, y + 0.0038, z + 0.0038, i ? [0.62, 0.22, 0.1] : CHROME); }
    const p = at(0, 0.072), e = at(0, 0.098); quad(b, [[p[0] - 0.003, p[1], p[2]], [p[0] + 0.003, p[1], p[2]], [e[0] + 0.006, e[1], e[2]], [e[0] - 0.006, e[1], e[2]]], T.WHITE, [0.72, 0.6, 0.3]);
  }
}

// Rain on the windscreen and the two blades that clear it. wipe: seconds since they started, or null while they rest
const DROPS = Array.from({ length: 150 }, (_, i) => { const h = k => Math.abs(Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1; return { u: h(1) * 2 - 1, v: h(2), life: h(3), size: 0.0028 + h(4) * 0.0035, need: h(5) }; });
function glass(b, spec, { rain, snow, wipe }) {
  const { belt, roof, wide, look, cabin: [c0, c1] } = spec, eave = roof - 0.06, w0 = wide * look.shoulder - 0.06, w1 = w0 - look.tumble, H = Math.hypot(eave - belt, c1 - c0);
  // x in metres from the middle, l metres up the glass
  const on = (x, l, lift = 0.012) => { const v = l / H; return [x, mix(belt, eave, v) + lift, mix(c0, c1, v) - lift * 0.5]; };
  const T0 = rain > 0.5 ? 1.5 : 2.6, reach = Math.min(0.52, H * 0.86), pivots = [-0.52, 0.06].map(x => x * w0), wave = wipe === null ? 0 : 0.5 - 0.5 * Math.cos(wipe / T0 * 2 * Math.PI), from = 0.06, to = 1.75;
  for (const d of DROPS) {
    if (d.need > rain * 1.3) continue;
    const l = d.v * H * 0.95, x = d.u * mix(w0, w1, d.v);
    let age = 1;
    if (wipe !== null) for (const p of pivots) {
      const r = Math.hypot(x - p, l), k = (Math.atan2(l, x - p) - from) / (to - from);
      if (r > reach || k < 0 || k > 1) continue;
      const t0 = Math.acos(1 - 2 * k) / (2 * Math.PI) * T0, since = t => (((wipe - t) % T0) + T0) % T0;
      age = Math.min(age, Math.min(since(t0), since(T0 - t0)) / T0);
    }
    if (age < d.life * 0.55) continue;
    const s = d.size * (snow > 0.5 ? 1.5 : 1), slide = snow > 0.5 ? 0 : d.life * 0.004, p = [on(x - s, l - s - slide), on(x + s, l - s - slide), on(x + s * 0.8, l + s), on(x - s * 0.8, l + s)];
    quad(b, p, T.WHITE, snow > 0.5 ? [1, 1, 1] : [0.78, 0.84, 0.9], 1, 1, 0.55);
  }
  for (const p of pivots) {
    const a = from + (to - from) * wave, u = Math.cos(a), v = Math.sin(a), at = (r, e) => on(p + u * r - v * e, Math.max(0, v * r + u * e), 0.018);
    quad(b, [at(0.03, -0.005), at(reach, -0.003), at(reach, 0.003), at(0.03, 0.005)], T.WHITE, BLACK);
  }
}
