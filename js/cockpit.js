// Inside of the car for the first-person view, in car space: +x right, +y up, -z forward.
import { T } from './textures.js';
import { carMesh, crate, facet, lump } from './body.js';
import { box, quad } from './models.js';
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
    wheel: [x, dash - (spec.inside?.small ? 0.145 : 0.09), face + 0.19],
    dials: [-0.092, 0.092].map(d => [x + d, dash - 0.028, face + 0.03]),
    mirror: { x: x + 0.27, y: y + clamp(eave - 0.05 - y, 0.03, 0.13), z: z - 0.5, w: 0.1, h: 0.026 },
    lever: [0.0, Math.max(0.42, dash - 0.32), face + 0.25],
  };
}

// The screen with the map, in the middle of the dash: built into newer cars, a device on a stand in the older ones
export function screenOf(spec) {
  const { dash, face } = seat(spec);
  return { x0: -0.12, x1: 0.12, y0: dash, y1: dash + 0.12, z: face - 0.012 };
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

const FINISH = { wood: [T.WOOD, [1, 1, 1], 5], metal: [T.METAL, [0.8, 0.8, 0.82], 4], plain: [T.SKIN, [0.42, 0.42, 0.44], 6], paint: [T.WHITE, null, 1], carbon: [T.CLOTH, [0.2, 0.2, 0.22], 14], cloth: [T.CLOTH, [0.42, 0.42, 0.44], 9] };
const isDigital = q => ['digital', 'panel', 'high'].includes(q.cluster);
// How far the instruments stand above the edge of the dash: high ones are read over a small wheel
const lifted = q => (q.cluster === 'high' ? 0.045 : 0);

// Cross-sections of a dashboard from the windscreen down to the knees: [height from the edge, depth towards the driver, surface]
// Surfaces: p the pad, t the trim, l the lower part, g a line of light, k a dark gap
const SECTIONS = {
  upright: [[0.012, -0.055, 'p'], [0.003, -0.022, 'p'], [-0.006, 0.002, 'p'], [-0.066, 0.004, 'p'], [-0.07, 0.007, 'k'], [-0.092, 0.008, 't'], [-0.096, 0.006, 'k'], [-0.235, 0.012, 'l'], [-0.25, 0, 'l'], [-0.45, -0.05, 'l']],
  sweep: [[0.012, -0.07, 'p'], [0.004, -0.03, 'p'], [-0.012, -0.004, 'p'], [-0.04, 0.012, 'p'], [-0.066, 0.01, 'p'], [-0.074, 0.004, 'k'], [-0.092, 0.006, 't'], [-0.1, 0.01, 'k'], [-0.15, 0.022, 'l'], [-0.21, 0.018, 'l'], [-0.26, 0, 'l'], [-0.45, -0.06, 'l']],
  shelf: [[0.012, -0.06, 'p'], [0.006, -0.02, 'p'], [-0.004, 0.004, 'p'], [-0.012, 0.01, 'p'], [-0.018, -0.002, 'k'], [-0.06, -0.004, 't'], [-0.064, 0.0, 'g'], [-0.0665, 0.016, 'p'], [-0.1, 0.02, 'p'], [-0.106, 0.008, 'k'], [-0.2, 0.02, 'l'], [-0.25, 0.004, 'l'], [-0.45, -0.05, 'l']],
  layers: [[0.012, -0.07, 'p'], [0.008, -0.03, 'p'], [-0.002, -0.004, 'p'], [-0.014, 0.004, 'p'], [-0.022, -0.012, 'k'], [-0.058, -0.012, 'l'], [-0.0605, -0.004, 'g'], [-0.064, 0.018, 't'], [-0.09, 0.03, 't'], [-0.104, 0.028, 'p'], [-0.112, 0.01, 'k'], [-0.2, 0.012, 'l'], [-0.25, -0.004, 'l'], [-0.45, -0.05, 'l']],
  wing: [[0.012, -0.08, 'p'], [0.006, -0.035, 'p'], [-0.006, -0.01, 'p'], [-0.02, 0.0, 'p'], [-0.0225, 0.002, 'g'], [-0.055, 0.016, 't'], [-0.092, 0.024, 't'], [-0.096, 0.016, 'k'], [-0.13, 0.026, 'l'], [-0.2, 0.024, 'l'], [-0.25, 0.004, 'l'], [-0.45, -0.05, 'l']],
  wedge: [[0.012, -0.06, 'p'], [0.006, -0.02, 'p'], [-0.008, 0.002, 'p'], [-0.03, 0.006, 'p'], [-0.036, -0.004, 'k'], [-0.066, 0.0, 't'], [-0.069, 0.006, 'g'], [-0.074, 0.014, 'l'], [-0.12, 0.02, 'l'], [-0.2, 0.016, 'l'], [-0.25, 0, 'l'], [-0.45, -0.05, 'l']],
};
// How the dash comes forward or gives way along its width
const SWEEPS = {
  upright: () => 0, sweep: (x, side) => -0.03 * (Math.abs(x) / side) ** 3, shelf: () => 0, layers: (x, side) => -0.02 * (Math.abs(x) / side) ** 4,
  wing: (x, side) => 0.06 * Math.max(0, (Math.abs(x) / side - 0.72) / 0.28) ** 2, wedge: (x, side) => (x > 0.14 ? -0.022 * Math.min(1, (x - 0.14) / 0.08) : 0) - 0.02 * Math.max(0, Math.abs(x) / side - 0.7),
};
const N = { up: [0, 1, 0], back: [0, 0, 1] };
const lit = c => c.map(v => Math.min(1, v));
// Flat piece facing the driver with the sheen of glass or metal
const face = (b, x0, y0, x1, y1, z, tile, c) => facet(b, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [N.back, N.back, N.back, N.back], tile, c);
// Ring around the line of sight, rounded like a bead
function bead(b, x, y, z, r, w, c, tile = T.CHROME, n = 24) {
  const at = (i, k) => { const a = i / n * 2 * Math.PI, e = k / 4 * Math.PI, q = r + Math.cos(e) * w; return [[x + Math.cos(a) * q, y + Math.sin(a) * q, z + Math.sin(e) * w], [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)]]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const v = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]; facet(b, v.map(p => p[0]), v.map(p => p[1]), tile, c); }
}

export function cockpitMesh(spec, paint) {
  const s = seat(spec), { belt, roof, wide, look, cabin: [c0, c1, c2, c3] } = spec, light = (c, k) => c.map(v => v * k + 0.01), q = { ...spec.inside, pad: light(spec.inside.pad, 1.5), low: light(spec.inside.low, 1.2), seat: light(spec.inside.seat, 1.2) }, F = s.face, D = s.dash;
  const side = wide * look.shoulder - 0.04, eave = roof - 0.06, old = q.style === 'old', accent = q.accent || CHROME, digital = isDigital(q), glowing = q.glow || accent.map(v => v * 0.8);
  const [trimTile, trimC, trimN] = FINISH[q.trim], trim = trimC || accent, metal = [0.62, 0.63, 0.66];
  const b = carMesh({ ...spec, open: q.lining.map(v => v * 0.62) }, paint);

  // ---------- Dashboard ----------
  const section = [[belt + 0.006 - D, c0 + 0.02 - F, 'p'], ...SECTIONS[q.dash]], bend = SWEEPS[q.dash], xs = [];
  for (let i = 0; i <= 28; i++) xs.push(-side + 2 * side * i / 28);
  const spotAt = (x, k) => [x, D + section[k][0], F + section[k][1] + (k ? bend(x, side) * Math.min(1, k / 3) : 0)];
  const kinds = { p: [T.MATTE, q.pad], l: [T.MATTE, q.low], k: [T.MATTE, BLACK], g: [T.GLOW, old || q.style === 'plain' ? metal.map(v => v * 0.7) : glowing] };
  for (let k = 1; k < section.length; k++) {
    const [y0, z0] = section[k - 1], [y1, z1, kind] = section[k], l = Math.hypot(y1 - y0, z1 - z0) || 1, slope = j => { if (j < 1 || j >= section.length) return null; const p = section[j - 1], v = section[j], d = Math.hypot(v[0] - p[0], v[1] - p[1]) || 1; return [(v[1] - p[1]) / d, -(v[0] - p[0]) / d]; };
    const own = [(z1 - z0) / l, -(y1 - y0) / l], soft = j => { const o = slope(j); return !o || section[Math.min(j, section.length - 1)][2] !== kind && j !== k || o[0] * own[0] + o[1] * own[1] < 0.6 ? own : [(o[0] + own[0]) / 2, (o[1] + own[1]) / 2]; }, a = soft(k - 1), c = soft(k + 1);
    for (let i = 1; i < xs.length; i++) {
      const p = [spotAt(xs[i - 1], k), spotAt(xs[i], k), spotAt(xs[i], k - 1), spotAt(xs[i - 1], k - 1)];
      if (kind === 't') { quad(b, p, trimTile, trim, trimN / 28 * 1.6, 0.5, 1, 0.75 + 0.3 * own[0] + 0.1 * own[1]); continue; }
      facet(b, p, [[0, c[0], c[1]], [0, c[0], c[1]], [0, a[0], a[1]], [0, a[0], a[1]]], ...kinds[kind]);
    }
  }
  // Slots for warm air below the windscreen
  for (const x of [-0.42, 0, 0.42]) quad(b, [[x - 0.17, mix(D + 0.012, belt + 0.006, 0.7) + 0.005, mix(F - 0.05, c0 + 0.02, 0.7)], [x + 0.17, mix(D + 0.012, belt + 0.006, 0.7) + 0.005, mix(F - 0.05, c0 + 0.02, 0.7)], [x + 0.17, mix(D + 0.012, belt + 0.006, 0.82) + 0.005, mix(F - 0.05, c0 + 0.02, 0.82)], [x - 0.17, mix(D + 0.012, belt + 0.006, 0.82) + 0.005, mix(F - 0.05, c0 + 0.02, 0.82)]], T.VENT, [0.5, 0.5, 0.5], 4);
  plate(b, -side, belt - 0.1, side, belt + 0.03, c0 + 0.01, T.WHITE, BLACK); // the crown of the bonnet would leave a slit here
  // Air vents: x of each, with the shape the maker likes
  const m0 = screenOf(spec), vy = D - 0.04, tall = q.screen === 'tall', wall = x => F + 0.004 + bend(x, side), slats = (x0, y0, x1, y1, z, n) => { for (let i = 0; i < n; i++) { const y = mix(y0, y1, (i + 0.5) / n); facet(b, [[x0, y - 0.002, z + 0.004], [x1, y - 0.002, z + 0.004], [x1, y + 0.002, z - 0.004], [x0, y + 0.002, z - 0.004]], Array(4).fill([0, 0.8, 0.6]), T.CHROME, [0.4, 0.4, 0.42]); } };
  const outer = [-side + 0.075, side - 0.075], inner2 = tall ? [-0.185, 0.185] : [-0.062, 0.062];
  if (q.vents === 'round') for (const x of [...outer, ...inner2]) { const z = wall(x) + 0.008; disc(b, x, vy, z, 0.034, BLACK, 20); slats(x - 0.026, vy - 0.024, x + 0.026, vy + 0.024, z + 0.004, 4); bead(b, x, vy, z + 0.002, 0.035, 0.006, q.trim === 'paint' ? lit(accent) : metal); knob(b, x, vy, z + 0.004, 0.007, 0.006, DARK, metal); }
  if (q.vents === 'turbine') for (const x of [...outer, ...(tall ? inner2 : [-0.088, 0, 0.088])]) { const z = wall(x) + 0.022; disc(b, x, vy - 0.026, z, 0.034, BLACK, 20); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * Math.PI, u = Math.cos(a), v = Math.sin(a), on = (r, w) => [x + u * r - v * w, vy - 0.026 + v * r + u * w, z + 0.003]; facet(b, [on(0.008, -0.001), on(0.031, -0.003), on(0.031, 0.003), on(0.008, 0.001)], Array(4).fill(N.back), T.CHROME, metal); } bead(b, x, vy - 0.026, z + 0.002, 0.036, 0.005, CHROME); bead(b, x, vy - 0.026, z + 0.004, 0.031, 0.0012, lit(glowing), T.GLOW); knob(b, x, vy - 0.026, z + 0.002, 0.008, 0.005, metal, CHROME); }
  if (q.vents === 'slats') for (const x of [...outer, ...inner2]) { const z = wall(x) + 0.01, w = Math.abs(x) > 0.2 ? 0.058 : 0.054; face(b, x - w - 0.004, vy - 0.024, x + w + 0.004, vy + 0.024, z, T.CHROME, q.style === 'sport' ? lit(accent) : metal.map(v => v * 0.8)); face(b, x - w, vy - 0.02, x + w, vy + 0.02, z + 0.001, T.MATTE, BLACK); slats(x - w + 0.002, vy - 0.019, x + w - 0.002, vy + 0.019, z + 0.004, 4); lump(b, [x, vy, z + 0.01], [0.006, 0.006, 0.006], T.MATTE, DARK, 6); }
  if (q.vents === 'strip') { const y0 = vy - 0.012, y1 = vy + 0.012; for (const [x0, x1] of [[-side + 0.02, s.x - 0.17], [tall ? 0.15 : -0.12, side - 0.02]]) if (x1 > x0) { const n = Math.max(1, Math.round((x1 - x0) / 0.12)); for (let i = 0; i < n; i++) { const u0 = mix(x0, x1, i / n), u1 = mix(x0, x1, (i + 1) / n), z = Math.max(wall(u0), wall(u1)) + 0.012; face(b, u0, y0, u1, y1, z, T.MATTE, BLACK); slats(u0, y0, u1, y1, z + 0.004, 2); face(b, u0, y1, u1, y1 + 0.003, z + 0.004, T.CHROME, metal); face(b, u0, y0 - 0.003, u1, y0, z + 0.004, T.CHROME, metal); } } }
  if (q.vents === 'tall') for (const x of [...outer, ...(tall || q.screen === 'tablet' || !q.screen ? [-0.158, 0.158] : [-0.15, 0.15])]) { const z = wall(x) + 0.014, k = [[-0.02, -0.052], [0.02, -0.044], [0.024, 0.036], [-0.024, 0.036]].map(([u, v]) => [x + u * (x < 0 ? -1 : 1), vy - 0.004 + v, z]); facet(b, k.map(([u, v]) => [x + (u - x) * 1.2, vy + (v - vy) * 1.1, z - 0.001]), Array(4).fill(N.back), T.CHROME, metal); facet(b, k, Array(4).fill(N.back), T.MATTE, BLACK); slats(x - 0.018, vy - 0.045, x + 0.018, vy + 0.03, z + 0.004, 5); }
  // Glovebox with its seam, handle and, on newer cars, the airbag above it
  const g0 = 0.2, g1 = side - 0.08, gz = F + 0.026, gy = D - 0.118;
  facet(b, [[g0, D - 0.225, gz - 0.004], [g1, D - 0.225, gz - 0.004], [g1, gy, gz], [g0, gy, gz]], Array(4).fill([0, 0.05, 1]), T.MATTE, q.low.map(v => v * 1.06));
  for (const [x0, y0, x1, y1] of [[g0 - 0.002, D - 0.228, g1 + 0.002, D - 0.224], [g0 - 0.002, gy, g1 + 0.002, gy + 0.003], [g0 - 0.003, D - 0.228, g0, gy], [g1, D - 0.228, g1 + 0.003, gy]]) plate(b, x0, y0, x1, y1, gz + 0.001, T.WHITE, q.low.map(v => v * 0.35));
  lump(b, [(g0 + g1) / 2, gy - 0.016, gz + 0.004], [0.04, 0.007, 0.006], old ? T.CHROME : T.MATTE, old ? CHROME : DARK, 8, 0.5);
  if (!old) face(b, side - 0.24, D - 0.0885, side - 0.19, D - 0.082, F + 0.036 + bend(side - 0.2, side), T.CHROME, metal); // name on the trim
  if (q.lace) { // crocheted cloth on the dash
    for (let i = 0; i < 14; i++) { const x = 0.13 + i * 0.036, drop = i % 2 ? 0.05 : 0.034; quad(b, [[x, D + 0.015, F - 0.049], [x + 0.036, D + 0.015, F - 0.049], [x + 0.036, belt + 0.012, c0 + 0.12], [x, belt + 0.012, c0 + 0.12]], T.CLOTH, [0.96, 0.94, 0.88], 2, 4, 0.8); plate(b, x, D + 0.013 - drop, x + 0.036, D + 0.015, F + 0.009, T.CLOTH, [0.96, 0.94, 0.88], 2, 2, 0.75); }
  }

  // ---------- Instruments ----------
  const up = lifted(q), hx = 0.178, n = 16, tubes = q.cluster === 'tubes', free = q.cluster === 'panel', flatHood = q.dash === 'upright' || q.dash === 'shelf', arc = i => { const a = Math.PI * i / n; return flatHood ? [s.x - Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.35 * hx, D + up - 0.03 + Math.sin(a) ** 0.35 * 0.082] : [s.x - Math.cos(a) * hx, D + up - 0.03 + Math.sin(a) ** 0.6 * 0.088]; };
  plate(b, s.x - hx, D - 0.115, s.x + hx, D + 0.03 + up, F + 0.022, T.WHITE, BLACK);
  if (free) { // a sheet of glass standing in front of the dash
    const x0 = s.x - 0.172, x1 = s.x + 0.172;
    if (q.screen === 'wide') { crate(b, x1, D - 0.1, m0.z - 0.012, m0.x1 + 0.012, D - 0.012, F + 0.012, T.MATTE, BLACK); face(b, x1, D - 0.097, m0.x1 + 0.012, D - 0.012, F + 0.0235, T.PANE, [0.02, 0.022, 0.03]); }
    crate(b, x0 - 0.003, D - 0.1, m0.z - 0.012, x1 + 0.003, D + 0.047, F + 0.012, T.MATTE, BLACK); face(b, x0, D - 0.097, s.x + 0.172, D + 0.044, F + 0.0235, T.PANE, [0.02, 0.022, 0.03]);
    face(b, x0, D + 0.044, s.x + 0.172, D + 0.0465, F + 0.024, T.CHROME, metal);
  } else for (let i = 0; i < n; i++) {
    const [x0, y0] = arc(i), [x1, y1] = arc(i + 1), a = Math.PI * i / n, e = Math.PI * (i + 1) / n, na = [-Math.cos(a), Math.sin(a), 0], ne = [-Math.cos(e), Math.sin(e), 0], lip = F + 0.085 - (q.style === 'sport' ? 0.02 : 0), deep = v => v.map(k => -k);
    facet(b, [[x0, y0, lip], [x1, y1, lip], [x1, y1, F - 0.12], [x0, y0, F - 0.12]], [na, ne, ne, na], T.MATTE, q.pad);
    const [u0, v0] = [mix(s.x, x0, 0.955), mix(D - 0.03, y0, 0.93)], [u1, v1] = [mix(s.x, x1, 0.955), mix(D - 0.03, y1, 0.93)];
    facet(b, [[x0, y0, lip], [x1, y1, lip], [u1, v1, lip + 0.002], [u0, v0, lip + 0.002]], Array(4).fill([0, 0.3, 1]), T.MATTE, q.pad); facet(b, [[u0, v0, lip], [u1, v1, lip], [u1, v1, F + 0.022], [u0, v0, F + 0.022]], [deep(na), deep(ne), deep(ne), deep(na)], T.MATTE, q.pad.map(v => v * 0.6));
    quad(b, [[x0, D - 0.04, F + 0.022], [x1, D - 0.04, F + 0.022], [x1, y1, F + 0.022], [x0, y0, F + 0.022]], T.WHITE, BLACK);
  }
  if (!free) { for (const d of [-1, 1]) crate(b, s.x + d * hx - 0.006, D - 0.13, F, s.x + d * hx + 0.006, D - 0.025 + up, F + 0.075, T.MATTE, q.pad); crate(b, s.x - hx, D - 0.135, F, s.x + hx, D - 0.115, F + 0.07, T.MATTE, q.pad); }
  const kmh = Math.round(spec.max * 3.6 / 20) * 20, ink = q.ink || CREAM;
  if (digital && !free) { face(b, s.x - 0.166, D - 0.104 + up, s.x + 0.166, D + 0.038 + up, F + 0.0245, T.PANE, [0.02, 0.022, 0.03]); if (up) crate(b, s.x - 0.17, D - 0.11, F, s.x + 0.17, D - 0.1 + up, F + 0.026, T.MATTE, BLACK); }
  if (!free && digital) plate(b, s.x - 0.163, D - 0.102 + up, s.x + 0.163, D + 0.036 + up, F + 0.026, T.GLOW, SCREEN);
  if (digital && q.cluster !== 'digital') plate(b, s.x - 0.15, D - 0.093 + up, s.x + 0.15, D - 0.091 + up, F + 0.027, T.GLOW, accent.map(v => v * 0.7));
  if (!digital) s.dials.forEach((d, i) => {
    if (tubes) for (let k = 0; k < 20; k++) { const at = (j, z) => [d[0] + Math.cos(j / 20 * 2 * Math.PI) * (DIAL + 0.008), d[1] + Math.sin(j / 20 * 2 * Math.PI) * (DIAL + 0.008), z], out = j => [-Math.cos(j / 20 * 2 * Math.PI), -Math.sin(j / 20 * 2 * Math.PI), 0.2]; facet(b, [at(k, d[2] - 0.004), at(k + 1, d[2] - 0.004), at(k + 1, d[2] + 0.03), at(k, d[2] + 0.03)], [out(k), out(k + 1), out(k + 1), out(k)], T.MATTE, [0.1, 0.1, 0.11]); }
    disc(b, d[0], d[1], d[2] - 0.003, DIAL + 0.006, [0.1, 0.1, 0.11], 24);
    disc(b, d[0], d[1], d[2] - 0.001, DIAL, [0.025, 0.025, 0.035], 24);
    bead(b, d[0], d[1], d[2] + (tubes ? 0.03 : 0), DIAL + 0.006, 0.004, old || tubes ? CHROME : [0.5, 0.5, 0.53]);
    if (q.style === 'sport') bead(b, d[0], d[1], d[2] + 0.001, DIAL - 0.002, 0.0012, accent, T.GLOW);
    const top = [d[0], d[1], d[2] + 0.001], figure = (k, text, px) => { const a = sweep(k); write(b, text, d[0] + Math.cos(a) * DIAL * 0.62, d[1] + Math.sin(a) * DIAL * 0.62 + px * 3.5, d[2] + 0.001, px, ink); };
    if (i) { // engine speed in thousands, red at the end
      const last = spec.redline / 1000, at = v => v / last * 0.9;
      for (let v = 0; at(v) <= 1; v += 0.5) mark(b, top, sweep(at(v)), DIAL * (v % 1 ? 0.88 : 0.8), DIAL * 0.97, v % 1 ? 0.0009 : 0.0015, v > last - 0.6 ? RED : ink);
      for (let v = 0; at(v) <= 1; v++) figure(at(v), v, 0.0017);
      for (let k = 0; k < 6; k++) mark(b, top, sweep(0.9 + k * 0.02), DIAL * 0.93, DIAL * 0.98, 0.0018, RED);
    } else for (let v = 0; v <= kmh; v += 10) {
      const k = v / (spec.max * 3.6);
      if (k > 1.01) break;
      mark(b, top, sweep(k), DIAL * (v % 20 ? 0.9 : 0.8), DIAL * 0.97, v % 20 ? 0.0007 : 0.0014, ink);
      if (v % 40 === 0) figure(k, v, 0.00125);
    }
  });
  if (!digital) plate(b, s.x - 0.0235, D - 0.075, s.x + 0.0235, D - 0.005, F + 0.028, T.GLOW, SCREEN);

  // Column with its two stalks: signals on the left, wipers on the right
  crate(b, s.x - 0.035, D - 0.15, F + 0.02, s.x + 0.035, D - 0.08, s.wheel[2] - 0.02, T.MATTE, DARK);
  for (const d of [-1, 1]) { lump(b, [s.x + d * 0.092, D - 0.077, F + 0.121], [0.06, 0.006, 0.006], T.MATTE, BLACK, 8, 0.7); lump(b, [s.x + d * 0.152, D - 0.077, F + 0.121], [0.014, 0.01, 0.009], T.MATTE, [0.2, 0.2, 0.22], 8, 0.7); }

  // ---------- Middle of the dash ----------
  const z = F + 0.03, stack = tall ? 0.11 : 0.128, foot = D - 0.25;
  if (q.dash === 'sweep' || q.dash === 'upright') { // the stack is a panel of its own, rounded at the sides
    for (const d of [-1, 1]) facet(b, [[d * stack, foot, z - 0.002], [d * (stack + 0.02), foot, F], [d * (stack + 0.02), D - 0.066, F], [d * stack, D - 0.066, z - 0.002]], [[0, 0, 1], [d, 0, 0], [d, 0, 0], [0, 0, 1]], T.MATTE, q.pad);
    facet(b, [[-stack, foot, z - 0.002], [stack, foot, z - 0.002], [stack, D - 0.066, z - 0.002], [-stack, D - 0.066, z - 0.002]], Array(4).fill(N.back), T.MATTE, q.pad);
  } else face(b, -stack, foot, stack, D - 0.106, z - 0.002, T.PANE, [0.05, 0.05, 0.056]);
  // Frame of the screen with the map
  const frame = (x0, y0, x1, y1, c, tile) => { crate(b, x0, y0, m0.z - 0.016, x1, y1, m0.z - 0.0035, T.MATTE, BLACK); face(b, x0, y0, x1, y1, m0.z - 0.002, tile, c); };
  if (!q.screen) { frame(m0.x0 - 0.009, m0.y0 - 0.009, m0.x1 + 0.009, m0.y1 + 0.009, [0.13, 0.13, 0.14], T.MATTE); crate(b, -0.022, D - 0.012, m0.z - 0.05, 0.022, D + 0.05, m0.z - 0.018, T.MATTE, BLACK); crate(b, m0.x1 + 0.009, D + 0.07, m0.z - 0.012, m0.x1 + 0.013, D + 0.09, m0.z - 0.006, T.CHROME, CHROME); }
  if (q.screen === 'tablet') { frame(m0.x0 - 0.008, m0.y0 - 0.008, m0.x1 + 0.008, m0.y1 + 0.008, [0.03, 0.03, 0.035], T.PANE); for (const [x0, y0, x1, y1] of [[m0.x0 - 0.01, m0.y1 + 0.008, m0.x1 + 0.01, m0.y1 + 0.01], [m0.x0 - 0.01, m0.y0 - 0.01, m0.x1 + 0.01, m0.y0 - 0.008]]) face(b, x0, y0, x1, y1, m0.z - 0.001, T.CHROME, metal); }
  if (q.screen === 'built') { frame(m0.x0 - 0.02, m0.y0 - 0.014, m0.x1 + 0.02, m0.y1 + 0.007, [0.03, 0.03, 0.035], T.PANE); for (const d of [-1, 1]) facet(b, [[d * 0.14, m0.y0 - 0.014, m0.z - 0.002], [d * 0.175, m0.y0 - 0.014, m0.z - 0.03], [d * 0.16, m0.y1 - 0.02, m0.z - 0.05], [d * 0.14, m0.y1 + 0.007, m0.z - 0.004]], Array(4).fill([d * 0.6, 0.3, 0.7]), T.MATTE, q.pad); for (const d of [-1, 1]) knob(b, d * 0.13, m0.y0 + 0.012, m0.z, 0.0075, 0.008, DARK, metal); }
  if (q.screen === 'wide') frame(m0.x0 - 0.02, m0.y0 - 0.012, m0.x1 + 0.012, m0.y1 + 0.008, [0.03, 0.03, 0.035], T.PANE);
  if (tall) { frame(-0.128, D - 0.006, 0.128, m0.y1 + 0.009, [0.03, 0.03, 0.035], T.PANE); facet(b, [[-0.122, D - 0.105, z + 0.004], [0.122, D - 0.105, z + 0.004], [0.128, D - 0.004, F + 0.02], [-0.128, D - 0.004, F + 0.02]], Array(4).fill([0, 0.2, 1]), T.PANE, [0.03, 0.03, 0.035]); [[-0.085, '20', accent], [0, 'OTO', CREAM], [0.085, '20', accent]].forEach(([x, t, c]) => write(b, t, x, D - 0.066, F + 0.031, 0.0022, c.map(v => v * 0.8))); for (let i = 0; i < 5; i++) plate(b, -0.09 + i * 0.041, D - 0.095, -0.074 + i * 0.041, D - 0.093, F + 0.036, T.GLOW, [0.35, 0.38, 0.42]); }
  // Radio of its own only where the screen does not do its work
  if (!q.screen) {
    crate(b, -0.108, D - 0.158, z - 0.002, 0.108, D - 0.1, z + 0.004, T.MATTE, BLACK); face(b, -0.108, D - 0.158, 0.108, D - 0.1, z + 0.005, T.PANE, [0.05, 0.05, 0.056]);
    plate(b, -0.062, D - 0.13, 0.062, D - 0.105, z + 0.0065, T.GLOW, old ? [0.1, 0.13, 0.05] : SCREEN);
    for (const d of [-1, 1]) knob(b, d * 0.085, D - 0.125, z + 0.005, 0.014, 0.014, old ? CHROME : [0.3, 0.3, 0.33]);
    if (old) plate(b, -0.055, D - 0.153, 0.055, D - 0.138, z + 0.0065, T.VENT, [0.6, 0.6, 0.6], 3); // cassette slot
    else for (let i = 0; i < 6; i++) lump(b, [-0.0515 + i * 0.0205, D - 0.1455, z + 0.006], [0.0085, 0.006, 0.004], T.MATTE, [0.26, 0.26, 0.29], 6, 0.4);
  }
  // Heating
  const hy = D - 0.2, figures = (x, y, t, c, px = 0.0022) => write(b, t, x, y, z + 0.0075, px, c);
  if (q.climate === 'sliders') for (const [i, x] of [[0, -0.02], [1, 0.045], [2, -0.055]]) { const y = D - 0.178 - i * 0.022; plate(b, -0.095, y - 0.0025, 0.095, y + 0.0025, z, T.WHITE, BLACK); plate(b, -0.095, y + 0.005, 0.095, y + 0.0062, z, T.GLOW, i ? [0.5, 0.5, 0.45] : [0.75, 0.3, 0.2]); lump(b, [x, y, z + 0.006], [0.009, 0.007, 0.007], old ? T.CHROME : T.MATTE, old ? CHROME : [0.24, 0.24, 0.26], 6, 0.5); }
  if (q.climate === 'knobs') for (const x of [-0.078, 0, 0.078]) { knob(b, x, hy, z, 0.026, 0.004, metal, BLACK); knob(b, x, hy, z + 0.003, 0.02, 0.016, [0.16, 0.16, 0.18], [0.2, 0.2, 0.22]); bead(b, x, hy, z + 0.018, 0.0185, 0.0018, metal); plate(b, x - 0.0014, hy + 0.004, x + 0.0014, hy + 0.017, z + 0.0205, T.GLOW, x < 0 ? [0.4, 0.6, 1] : x > 0 ? [1, 0.45, 0.3] : CREAM); }
  if (q.climate === 'buttons') { plate(b, -0.04, hy + 0.002, 0.04, hy + 0.026, z + 0.005, T.GLOW, SCREEN); figures(0, hy + 0.022, '21.5', accent); for (let i = 0; i < 8; i++) lump(b, [-0.091 + i * 0.026, hy - 0.014, z + 0.003], [0.0112, 0.008, 0.005], T.MATTE, i === 3 ? [0.55, 0.1, 0.08] : [0.2, 0.2, 0.22], 6, 0.35); for (const d of [-1, 1]) knob(b, d * 0.074, hy + 0.014, z, 0.013, 0.012, metal, BLACK); }
  if (q.climate === 'toggles') { for (let i = 0; i < 7; i++) { const x = -0.087 + i * 0.029; facet(b, [[x - 0.012, hy - 0.016, z + 0.004], [x + 0.012, hy - 0.016, z + 0.004], [x + 0.012, hy + 0.004, z + 0.016], [x - 0.012, hy + 0.004, z + 0.016]], Array(4).fill([0, 0.55, 0.83]), T.CHROME, i === 3 ? [0.75, 0.15, 0.12] : metal); facet(b, [[x - 0.012, hy + 0.004, z + 0.016], [x + 0.012, hy + 0.004, z + 0.016], [x + 0.012, hy + 0.012, z], [x - 0.012, hy + 0.012, z]], Array(4).fill([0, 1, 0.3]), T.CHROME, metal); } if (!tall) { plate(b, -0.1, hy + 0.024, 0.1, hy + 0.05, z + 0.003, T.GLOW, SCREEN); for (const [x, t] of [[-0.07, '21'], [0, 'OTO'], [0.07, '21']]) figures(x, hy + 0.045, t, x ? accent : CREAM); } }
  if (q.climate === 'touch') { face(b, -0.118, hy - 0.024, 0.118, hy + 0.034, z + 0.004, T.PANE, [0.03, 0.03, 0.036]); for (const [x, t] of [[-0.08, '21'], [0.08, '21']]) figures(x, hy + 0.018, t, accent, 0.0028); for (let i = 0; i < 5; i++) plate(b, -0.034 + i * 0.0155, hy - 0.004, -0.024 + i * 0.0155, hy + 0.002 + i * 0.003, z + 0.0065, T.GLOW, i < 3 ? accent : [0.25, 0.27, 0.3]); plate(b, -0.1, hy - 0.018, 0.1, hy - 0.0165, z + 0.0065, T.GLOW, glowing); }
  if (q.climate === 'piano') for (let i = 0; i < 7; i++) { const x = -0.099 + i * 0.033; crate(b, x - 0.0145, hy + 0.012, z - 0.004, x + 0.0145, hy + 0.024, z + 0.03, T.CHROME, i === 3 ? [0.6, 0.12, 0.1] : [0.5, 0.51, 0.54]); plate(b, x - 0.004, hy + 0.016, x + 0.004, hy + 0.019, z + 0.031, T.GLOW, CREAM); face(b, x - 0.0145, hy - 0.022, x + 0.0145, hy + 0.004, z + 0.002, T.PANE, [0.05, 0.05, 0.055]); }

  // ---------- Console between the seats ----------
  const [lx, ly, lz] = s.lever, back = s.z + 0.16, w = q.dash === 'wing' || spec.roof > 1.55 ? 0.125 : 0.105, stub = spec.box === 'auto' && q.style !== 'plain';
  crate(b, -w, 0.28, F + 0.02, w, ly - 0.02, back, T.MATTE, q.low);
  for (const d of [-1, 1]) facet(b, [[d * w, ly - 0.05, F + 0.03], [d * w, ly - 0.05, back], [d * (w - 0.022), ly - 0.013, back], [d * (w - 0.022), ly - 0.013, F + 0.03]], [[d, 0.1, 0], [d, 0.1, 0], [0, 1, 0], [0, 1, 0]], T.MATTE, q.pad);
  quad(b, [[-w + 0.022, ly - 0.012, lz + 0.1], [w - 0.022, ly - 0.012, lz + 0.1], [w - 0.022, ly - 0.01, lz - 0.1], [-w + 0.022, ly - 0.01, lz - 0.1]], trimTile, trim, 2, 2);
  if (!stub) for (let i = 5; i > 0; i--) crate(b, lx - 0.01 * i, ly - 0.012, lz - 0.01 * i, lx + 0.01 * i, ly - 0.012 + (6 - i) * 0.009, lz + 0.01 * i, T.MATTE, i % 2 ? BLACK : [0.11, 0.1, 0.1]);
  else { facet(b, [[-0.04, ly - 0.007, lz + 0.05], [0.04, ly - 0.007, lz + 0.05], [0.04, ly - 0.005, lz - 0.05], [-0.04, ly - 0.005, lz - 0.05]], Array(4).fill(N.up), T.PANE, [0.03, 0.03, 0.035]); }
  for (const u of [-0.042, 0.042]) { for (let i = 0; i < 14; i++) { const at = (j, r, y) => [u + Math.cos(j / 14 * 2 * Math.PI) * r, y, lz + 0.165 + Math.sin(j / 14 * 2 * Math.PI) * r]; facet(b, [at(i, 0.036, ly - 0.009), at(i + 1, 0.036, ly - 0.009), at(i + 1, 0.031, ly - 0.008), at(i, 0.031, ly - 0.008)], Array(4).fill(N.up), T.CHROME, metal); facet(b, [at(i, 0.031, ly - 0.0085), at(i + 1, 0.031, ly - 0.0085), at(i + 1, 0, ly - 0.0085), at(i, 0, ly - 0.0085)], Array(4).fill(N.up), T.MATTE, BLACK); } } // cup holders
  if (q.screen && q.style !== 'plain') { lump(b, [0, ly + 0.02, lz + 0.37], [w - 0.01, 0.045, 0.15], T.MATTE, q.seat, 12, 0.35); crate(b, -0.012, ly - 0.012, lz + 0.075, 0.012, ly - 0.002, lz + 0.1, T.CHROME, metal); } // armrest and the switch of the parking brake
  else { crate(b, 0.02, ly - 0.02, lz + 0.23, 0.05, ly + 0.02, lz + 0.42, T.MATTE, BLACK); lump(b, [0.035, ly + 0.035, lz + 0.26], [0.013, 0.014, 0.09], old ? T.CHROME : T.MATTE, old ? CHROME : DARK, 8, 0.7); }

  // ---------- Doors ----------
  const inner = Math.min(c3, spec.half - 0.05);
  for (const d of [-1, 1]) {
    const x = d * side, sheetOf = (rows, z0, z1, tile, c) => { for (let i = 1; i < rows.length; i++) { const [y0, l0] = rows[i - 1], [y1, l1] = rows[i], k = Math.hypot(y1 - y0, l1 - l0), nrm = [-d * (y1 - y0) / k, -(l1 - l0) / k, 0]; facet(b, [[x - d * l0, y0, z0], [x - d * l0, y0, z1], [x - d * l1, y1, z1], [x - d * l1, y1, z0]], [nrm, nrm, nrm, nrm], tile, c); } };
    sheetOf([[0.3, 0.02], [0.45, 0.015], [belt - 0.26, 0.012], [belt - 0.2, 0.0]], c0, inner, T.MATTE, q.low); // lower part with the pocket
    sheetOf([[belt - 0.2, 0], [belt - 0.12, 0.002]], c0, inner, T.MATTE, q.style === 'plain' || old ? q.seat : q.pad);
    quad(b, [[x - d * 0.004, belt - 0.12, c0], [x - d * 0.004, belt - 0.12, inner], [x - d * 0.01, belt - 0.085, inner], [x - d * 0.01, belt - 0.085, c0]], trimTile, trim.map(v => v * 0.9), trimN);
    if (q.glow) quad(b, [[x - d * 0.0105, belt - 0.0865, c0], [x - d * 0.0105, belt - 0.0865, inner], [x - d * 0.0115, belt - 0.083, inner], [x - d * 0.0115, belt - 0.083, c0]], T.GLOW, glowing);
    sheetOf([[belt - 0.083, 0.012], [belt - 0.03, 0.022], [belt - 0.004, 0.018], [belt + 0.012, 0.002], [belt + 0.013, -0.04]], c0 + 0.02, inner, T.MATTE, q.pad);
    // Armrest that runs into the pull, switches, handle, speaker; a crank on old cars
    lump(b, [x - d * 0.035, belt - 0.21, s.z - 0.13], [0.045, 0.026, 0.33], T.MATTE, old || q.style === 'plain' ? q.pad : q.seat, 12, 0.45);
    face(b, x - d * 0.012 - 0.002, belt - 0.16, x - d * 0.012 + 0.002, belt - 0.13, s.z - 0.24, T.CHROME, metal); lump(b, [x - d * 0.016, belt - 0.145, s.z - 0.25], [0.012, 0.011, 0.055], T.CHROME, old ? CHROME : metal, 8, 0.5);
    if (old) { lump(b, [x - d * 0.03, belt - 0.268, s.z - 0.16], [0.007, 0.007, 0.05], T.CHROME, CHROME, 6); lump(b, [x - d * 0.045, belt - 0.268, s.z - 0.115], [0.022, 0.012, 0.012], T.MATTE, BLACK, 8); }
    else for (let i = 0; i < (d < 0 ? 4 : 1); i++) lump(b, [x - d * 0.045, belt - 0.181, s.z - 0.35 + i * 0.042], [0.014, 0.006, 0.016], T.CHROME, [0.35, 0.35, 0.38], 6, 0.4);
    { const cz = c0 + 0.24, cy = belt - 0.32, r = 0.07, at = (i, k, e) => [x - d * e, cy + Math.sin(i / 16 * 2 * Math.PI) * k, cz + Math.cos(i / 16 * 2 * Math.PI) * k], side1 = [-d, 0, 0]; for (let i = 0; i < 16; i++) { quad(b, [at(i, 0, 0.021), at(i, r, 0.021), at(i + 1, r, 0.021), at(i + 1, 0, 0.021)], T.GRILLE, [0.4, 0.4, 0.42], 1, 1); facet(b, [at(i, r, 0.022), at(i, r + 0.006, 0.02), at(i + 1, r + 0.006, 0.02), at(i + 1, r, 0.022)], [side1, side1, side1, side1], T.CHROME, metal); } }
    // Mirror glass outside shows the sky behind
    const mx = d * (side + 0.12); face(b, mx - 0.075, belt + 0.035, mx + 0.075, belt + 0.135, c0 + 0.5, T.CHROME, [0.75, 0.8, 0.86]);
  }

  // ---------- Roof ----------
  const lid = wide * look.shoulder - look.tumble, cloth = q.lining;
  quad(b, [[-lid, eave - 0.006, c2], [lid, eave - 0.006, c2], [lid, eave - 0.006, c1], [-lid, eave - 0.006, c1]], T.CLOTH, cloth, 12, 12);
  for (const x of [s.x, -s.x]) { // sun visors
    lump(b, [x, eave - 0.022, c1 + 0.1], [0.17, 0.01, 0.07], T.MATTE, cloth.map(v => v * 0.92), 12, 0.3);
    lump(b, [x * 1.55, eave - 0.04, s.z + 0.22], [0.012, 0.012, 0.1], T.MATTE, cloth.map(v => v * 0.75), 8, 0.6);
  }
  lump(b, [0, eave - 0.018, c1 + 0.11], [0.075, 0.016, 0.06], T.MATTE, cloth.map(v => v * 0.85), 10, 0.4); plate(b, -0.045, eave - 0.026, 0.045, eave - 0.014, c1 + 0.171, T.WHITE, [0.95, 0.93, 0.82]);

  // ---------- Seats ----------
  const body = q.seat, rib = q.seats === 'sport' ? q.pad : q.seat.map(v => v * 0.78), stitch = q.accent || q.seat.map(v => Math.min(1, v * 1.5)), lines = { plain: 3, comfort: 5, sport: 4, ribbed: 9 }[q.seats];
  const chair = (x, z0, w, tallOne) => {
    const topY = belt - 0.02;
    lump(b, [x, 0.42, z0 - 0.24], [w, 0.085, 0.27], T.MATTE, body, 14, 0.4); lump(b, [x, (0.42 + topY) / 2, z0 + 0.06], [w, (topY - 0.4) / 2, 0.065], T.MATTE, body, 14, 0.4);
    for (const d of [-1, 1]) { const deep = q.seats === 'sport' ? 0.075 : 0.045; lump(b, [x + d * (w - 0.01), 0.45, z0 - 0.22], [0.045, 0.085, 0.24], T.MATTE, rib, 10, 0.6); lump(b, [x + d * (w - 0.012), 0.68, z0 + 0.03], [0.045, 0.2, deep + 0.03], T.MATTE, rib, 10, 0.6); plate(b, x + d * (w - 0.06) - 0.0015, 0.46, x + d * (w - 0.06) + 0.0015, topY - 0.02, z0 + 0.1275, T.WHITE, stitch); }
    for (let i = 0; i < lines; i++) { const y = mix(0.52, topY - 0.05, i / (lines - 1)); plate(b, x - w + 0.06, y, x + w - 0.06, y + 0.0025, z0 - 0.0075, T.WHITE, body.map(v => v * 0.5)); }
    if (!tallOne) return;
    if (q.seats === 'sport') lump(b, [x, belt + 0.045, z0 + 0.06], [0.13, 0.12, 0.05], T.MATTE, rib, 12, 0.5);
    else { for (const d of [-0.05, 0.05]) crate(b, x + d - 0.006, belt - 0.03, z0 + 0.05, x + d + 0.006, belt + 0.05, z0 + 0.062, T.CHROME, CHROME); lump(b, [x, belt + 0.095, z0 + 0.055], [0.13, 0.07, 0.045], T.MATTE, body, 12, 0.5); }
  };
  chair(s.x, back, 0.22, true); chair(-s.x, back, 0.22, true);
  if (!spec.tall) {
    const rear = Math.max(s.z + 0.3, Math.min(c2 - 0.12, s.z + 0.95));
    if (c2 - s.z > 0.4) { lump(b, [0, belt - 0.3, rear + 0.07], [side - 0.04, 0.27, 0.075], T.MATTE, body, 16, 0.25); for (const x of [-0.36, 0.36]) lump(b, [x, belt + 0.02, rear + 0.08], [0.12, 0.055, 0.045], T.MATTE, body, 12, 0.5); }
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
  const q = spec.inside, old = q.style === 'old', b = [], n = 36, r = old ? 0.205 : q.small ? 0.17 : 0.19, t = old ? 0.009 : q.style === 'sport' || q.flat ? 0.0165 : 0.0145, ring = 8, skin = old ? [0.1, 0.09, 0.09] : [0.09, 0.09, 0.095], accent = q.accent || CHROME, metal = [0.6, 0.61, 0.64];
  // The rim may be cut off flat towards the knees
  const reach = a => (q.flat && Math.sin(a) < 0 ? Math.min(r, r * 0.86 / Math.max(0.001, -Math.sin(a))) : r), at = (i, j, e = 1) => { const a = (i - 0.5) / n * 2 * Math.PI, w = j / ring * 2 * Math.PI, k = reach(a) + Math.cos(w) * t * e; return [[Math.cos(a) * k, Math.sin(a) * k, Math.sin(w) * t * e], [Math.cos(a) * Math.cos(w), Math.sin(a) * Math.cos(w), Math.sin(w)]]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) {
    const grip = !old && [3, 4, 5, 13, 14, 15].includes(i) ? 1.12 : 1, top = q.style === 'sport' && i === 9, v = [at(i, j, grip), at(i + 1, j, grip), at(i + 1, j + 1, grip), at(i, j + 1, grip)];
    facet(b, v.map(p => p[0]), v.map(p => p[1]), T.MATTE, top ? accent : grip > 1 ? skin.map(k => k * 0.6) : skin);
  }
  if (old) {
    for (const a of [-0.2, Math.PI + 0.2]) { const u = Math.cos(a), v = Math.sin(a), on = (k, w, z) => [u * k - v * w, v * k + u * w, z]; facet(b, [on(0.04, -0.012, -0.012), on(r, -0.009, 0), on(r, 0.009, 0), on(0.04, 0.012, -0.012)], Array(4).fill([0, 0.2, 1]), T.CHROME, CHROME); }
    bead(b, 0, 0, 0, 0.103, 0.003, CHROME); // thin horn ring round a small button
    lump(b, [0, 0, -0.008], [0.046, 0.046, 0.014], T.MATTE, [0.12, 0.1, 0.1], 16, 1); bead(b, 0, 0, 0.004, 0.022, 0.003, CHROME); disc(b, 0, 0, 0.0065, 0.02, accent, 12);
    return b;
  }
  const hub = q.hub || 'round', spoke = (a, w0, w1, c, tile = T.MATTE, from = 0.03) => { const u = Math.cos(a), v = Math.sin(a), l = reach(a), on = (k, w, z) => [u * k - v * w, v * k + u * w, z]; facet(b, [on(from, -w0, -0.006), on(l - t * 0.5, -w1, 0), on(l - t * 0.5, w1, 0), on(from, w0, -0.006)], Array(4).fill([0, 0.15, 1]), tile, c); };
  const sides = hub === 'flat' ? [-0.05, Math.PI + 0.05] : [0.04, Math.PI - 0.04], low = { 2: [], 3: [Math.PI * 1.5], 4: [Math.PI * 1.36, Math.PI * 1.64] }[q.spokes];
  for (const a of sides) { spoke(a, 0.036, 0.026, skin.map(v => v * 1.5)); spoke(a, 0.024, 0.017, [0.05, 0.05, 0.056], T.PANE, 0.075); }
  for (const a of low) { spoke(a, q.spokes === 4 ? 0.014 : 0.028, q.spokes === 4 ? 0.011 : 0.018, metal, T.CHROME); if (q.spokes === 3) spoke(a, 0.016, 0.009, skin); }
  // Switches on the spokes
  for (const d of [-1, 1]) { for (let i = 0; i < 2; i++) lump(b, [d * (0.092 + i * 0.026), 0.004, 0], [0.011, 0.011, 0.004], T.MATTE, [0.17, 0.17, 0.19], 8, 0.5); face(b, d * 0.105 - 0.026, -0.017, d * 0.105 + 0.026, -0.0155, 0.001, T.CHROME, metal); }
  // The cushion with the airbag
  const outline = { round: i => { const a = i / 24 * 2 * Math.PI; return [Math.cos(a) * 0.062, Math.sin(a) * 0.058 - 0.002]; }, block: i => { const a = i / 24 * 2 * Math.PI, p = v => Math.sign(v) * Math.abs(v) ** 0.4; return [p(Math.cos(a)) * 0.07, p(Math.sin(a)) * 0.05]; }, shield: i => { const a = i / 24 * 2 * Math.PI, y = Math.sin(a); return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6 * (y < 0 ? 0.066 - 0.03 * y * y : 0.066), y * (y < 0 ? 0.066 : 0.044)]; }, flat: i => { const a = i / 24 * 2 * Math.PI, p = v => Math.sign(v) * Math.abs(v) ** 0.5; return [p(Math.cos(a)) * 0.078, p(Math.sin(a)) * 0.036]; } }[hub];
  for (let i = 0; i < 24; i++) { const [x0, y0] = outline(i), [x1, y1] = outline(i + 1), k = 0.8, n0 = [x0 * 9, y0 * 9, 1], n1 = [x1 * 9, y1 * 9, 1]; facet(b, [[x0, y0, -0.012], [x1, y1, -0.012], [x1 * k, y1 * k, 0.008], [x0 * k, y0 * k, 0.008]], [n0, n1, n1, n0], T.MATTE, skin.map(v => v * 1.35)); facet(b, [[x0 * k, y0 * k, 0.008], [x1 * k, y1 * k, 0.008], [0, 0, 0.012], [0, 0, 0.012]], [n0.map((v, j) => (j < 2 ? v * 0.4 : v)), n1.map((v, j) => (j < 2 ? v * 0.4 : v)), [0, 0, 1], [0, 0, 1]], T.MATTE, skin.map(v => v * 1.35)); }
  bead(b, 0, 0, 0.0125, 0.0155, 0.0018, CHROME, T.CHROME, 16); disc(b, 0, 0, 0.0128, 0.0145, accent.map(v => v * 0.6), 14); facet(b, [[-0.007, -0.006, 0.0135], [0.007, -0.006, 0.0135], [0, 0.009, 0.0135], [0, 0.009, 0.0135]], Array(4).fill([0, 0, 1]), T.CHROME, CHROME);
  return b;
}

// Everything that moves or lights up. state: { speed, rev, kmh, gear, station, clock, temp, blink: [left, right], beams: 0..2, running, still, sway: [x, z], rain, snow, wipe, time }
// speed and rev run from 0 to 1 over the dial
export function moving(b, spec, state) {
  const s = seat(spec), q = spec.inside, F = s.face, D = s.dash, accent = q.accent || CHROME, auto = spec.box === 'auto';
  const gear = state.gear < 0 ? 'R' : !state.gear ? 'N' : auto ? (state.still ? 'P' : 'D') : state.gear, on = state.running;
  if (isDigital(q)) {
    if (on) {
      const z = F + 0.028, U = D + lifted(q), power = spec.fuel === 'HİBRİT' || spec.fuel === 'ELEKTRİK', shown = spec.fuel === 'ELEKTRİK' && state.gear > 0 && !state.still ? 'D' : gear, pale = [0.95, 0.97, 1], dim = [0.6, 0.66, 0.78];
      if (q.cluster === 'digital') { // two drawn dials with figures inside
        [[-0.1, state.speed, state.kmh, 'KM/S', 0.0046], [0.1, state.rev, shown, power ? 'GÜÇ' : 'VİTES', 0.0052]].forEach(([x, k, text, unit, px], i) => {
          for (let j = 0; j <= 26; j++) { const v = j / 26; mark(b, [s.x + x, U - 0.034, z], sweep(v), 0.046, j % 2 ? 0.052 : 0.055, 0.0013, v <= k ? (i && v > 0.86 ? RED : accent) : [0.13, 0.17, 0.25]); }
          write(b, text, s.x + x, U - 0.018, z, px, pale); write(b, unit, s.x + x, U - 0.062, z, 0.0013, dim);
        });
        write(b, state.clock, s.x, U + 0.026, z, 0.0016, dim); plate(b, s.x - 0.022, U - 0.07, s.x - 0.019, U + 0.006, z, T.GLOW, [0.4, 0.45, 0.55]); plate(b, s.x + 0.019, U - 0.07, s.x + 0.022, U + 0.006, z, T.GLOW, [0.4, 0.45, 0.55]); // the lane ahead
      } else {
        write(b, state.kmh, s.x, U + 0.02, z, 0.0062, pale); write(b, 'KM/S', s.x, U - 0.032, z, 0.0016, dim);
        write(b, shown, s.x - 0.095, U - 0.006, z, 0.0045, accent); write(b, state.clock, s.x + 0.1, U + 0.012, z, 0.0018, dim);
        write(b, power ? 'ŞARJ' : 'DEVİR', s.x - 0.13, U - 0.052, z, 0.0013, power ? GREEN : dim); if (power) write(b, 'GÜÇ', s.x + 0.135, U - 0.052, z, 0.0013, AMBER);
        for (let i = 0; i < 24; i++) plate(b, s.x - 0.15 + i * 0.0126, U - 0.085, s.x - 0.1395 + i * 0.0126, U - 0.075 + (q.cluster === 'high' ? i * 0.0006 : 0), z, T.GLOW, i / 24 < state.rev ? (i > 18 ? AMBER : accent) : [0.1, 0.14, 0.22]);
      }
    }
  } else {
    s.dials.forEach((d, i) => { const at = [d[0], d[1], d[2] + 0.004]; mark(b, at, sweep(i ? state.rev : state.speed), -0.014, DIAL * 0.86, 0.0022, q.needle || RED); disc(b, d[0], d[1], d[2] + 0.005, 0.009, BLACK, 10); });
    if (on) { write(b, gear, s.x, D - 0.014, F + 0.03, 0.0034, q.style === 'old' ? AMBER : [0.95, 0.97, 1]); write(b, state.clock, s.x, D - 0.052, F + 0.03, 0.0013, [0.65, 0.7, 0.8]); }
  }
  // Tell-tales along the lower edge
  const y = D - 0.108 + lifted(q), z = F + 0.029, lamp = (x, c, w = 0.0045) => plate(b, s.x + x - w, y, s.x + x + w, y + 0.008, z, T.GLOW, c);
  [-1, 1].forEach((d, i) => { if (state.blink[i]) quad(b, [[s.x + d * 0.03, D + 0.018 + lifted(q), z], [s.x + d * 0.046, D + 0.026 + lifted(q), z], [s.x + d * 0.03, D + 0.034 + lifted(q), z], [s.x + d * 0.03, D + 0.034 + lifted(q), z]], T.GLOW, GREEN); });
  if (state.beams) lamp(-0.03, state.beams > 1 ? BLUE : GREEN);
  if (!on) { lamp(0.01, RED); lamp(0.03, AMBER); }
  if (state.held) lamp(0.05, RED);

  // Radio; in newer cars it is part of the screen, which the map draws
  if (!q.screen) {
    const c = q.style === 'old' ? [0.75, 0.95, 0.35] : AMBER;
    write(b, state.station.id ? state.station.short : state.clock, 0, D - 0.1095, F + 0.0285, 0.0021, c);
    if (state.station.id) bars(b, 0, D - 0.1295, F + 0.0285, state.time, c.map(v => v * 0.7), 0.0028);
  }

  // Gear lever follows the gate: odd gears forward, even ones back
  const [lx, ly, lz] = s.lever, g = state.gear, stub = auto && q.style !== 'plain', tx = auto ? 0 : g < 0 ? 0.05 : g ? (Math.floor((g - 1) / 2) - 1) * 0.03 : 0, tz = auto ? (g < 0 ? -0.03 : 0.02) : g ? (g > 0 && g % 2 ? -0.032 : 0.032) : 0;
  const a = [lx, ly + 0.03, lz], k = [lx + tx, ly + (auto ? 0.1 : 0.145), lz + tz], w = 0.006;
  if (!stub) quad(b, [[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [k[0] + w, k[1], k[2]], [k[0] - w, k[1], k[2]]], T.WHITE, CHROME);
  if (!stub) quad(b, [[a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [k[0], k[1], k[2] + w], [k[0], k[1], k[2] - w]], T.WHITE, CHROME, 1, 1, 1, 0.7);
  if (stub) lump(b, [lx, ly + 0.02, lz + tz * 0.4], [0.02, 0.026, 0.03], T.CHROME, [0.4, 0.4, 0.43], 10, 0.5);
  else if (auto) lump(b, k, [0.022, 0.026, 0.032], T.MATTE, BLACK, 10, 0.5);
  else if (q.trim !== 'wood') { lump(b, k, [0.021, 0.026, 0.021], T.MATTE, [0.09, 0.09, 0.1], 10, 0.8); bead(b, k[0], k[1] - 0.02, k[2], 0.013, 0.003, CHROME, T.CHROME, 10); } else { box(b, k[0] - 0.021, k[1] - 0.012, k[2] - 0.021, k[0] + 0.021, k[1] + 0.024, k[2] + 0.021, q.trim === 'wood' ? [1, 1, 1] : [0.16, 0.16, 0.18], q.trim === 'wood' ? T.WOOD : T.SKIN); }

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
