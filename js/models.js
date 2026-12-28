// Geometry: basic shapes, and the meshes for cars.
import { T } from './textures.js';
import { STRIDE } from './gl.js';
import { layout } from './layout.js';

export const W = [1, 1, 1];

export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// ---------- Primitives ----------

// Four corners in order; uv spans w x h tiles
export function quad(b, p, tile, c, w = 1, h = 1, a = 1, shade = 1) {
  const uv = [[0, 0], [w, 0], [w, h], [0, h]];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    b.push(p[i][0], p[i][1], p[i][2], uv[i][0], uv[i][1], tile, c[0] * shade, c[1] * shade, c[2] * shade, a);
  }
}

// Convex polygon lying flat, textured in world space at s metres per tile
export function fan(b, pts, y, tile, c, s = 8) {
  for (let k = 1; k < pts.length - 1; k++) {
    for (const p of [pts[0], pts[k], pts[k + 1]]) b.push(p[0], y, p[1], p[0] / s, p[1] / s, tile, c[0], c[1], c[2], 1);
  }
}

// Sun from the south-east; p -> q runs clockwise around the building
export const sun = (p, q) => { const l = gap(p, q) || 1; return 0.8 + 0.2 * ((q[1] - p[1]) / l * 0.6 - (q[0] - p[0]) / l * 0.8); };

export function wall(b, p, q, y0, y1, tile, c, u = 1, v = 1) {
  quad(b, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], tile, c, u, v, 1, sun(p, q));
}

// Upright solid on a clockwise footprint
export function prism(b, pts, y0, y1, tile, c, s = 8, topTile = T.WHITE, top = c) {
  pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; wall(b, p, q, y0, y1, tile, c, gap(p, q) / s, (y1 - y0) / s); });
  fan(b, pts, y1, topTile, top);
}

// Tapers to a scaled copy of the footprint (k = 0 gives a spire)
export function taper(b, pts, y0, y1, k, tile, c, u = 1, v = 1) {
  const x = pts.reduce((s, p) => s + p[0], 0) / pts.length, z = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const top = pts.map(p => lerp([x, z], p, k));
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length, q = pts[j];
    quad(b, [[p[0], y0, p[1]], [q[0], y0, q[1]], [top[j][0], y1, top[j][1]], [top[i][0], y1, top[i][1]]], tile, c, u, v, 1, sun(p, q));
  });
  if (k) fan(b, top, y1, T.WHITE, c);
}

const flat = (b, x0, z0, x1, z1, y, tile, c) => quad(b, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], tile, c);

export function box(b, x0, y0, z0, x1, y1, z1, c, tile = T.WHITE) {
  quad(b, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], tile, c, 1, 1, 1, 0.86);
  quad(b, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], tile, c, 1, 1, 1, 0.74);
  quad(b, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], tile, c, 1, 1, 1, 0.94);
  quad(b, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], tile, c, 1, 1, 1, 0.62);
  flat(b, x0, z0, x1, z1, y1, tile, c);
}

// ---------- Cars ----------

// Extruded shape: bottom rectangle to a (smaller) top rectangle
function frustum(b, [x0, z0, x1, z1], y0, [u0, v0, u1, v1], y1, sideC, topC) {
  const s = [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]];
  const t = [[u0, y1, v1], [u1, y1, v1], [u1, y1, v0], [u0, y1, v0]];
  [0.84, 0.94, 0.8, 0.68].forEach((k, i) => quad(b, [s[i], s[(i + 1) % 4], t[(i + 1) % 4], t[i]], T.WHITE, sideC, 1, 1, 1, k));
  quad(b, t, T.WHITE, topC);
}

export const wheelX = spec => spec.wide - 0.14;

// Quad lit by its own normal, facing away from the middle of the car
function panel(b, p, tile, c, w = 1, h = 1) {
  const u = p[2].map((v, i) => v - p[0][i]), v = p[3].map((q, i) => q - p[1][i]);
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1, mid = [0, 1, 2].map(i => (p[0][i] + p[1][i] + p[2][i] + p[3][i]) / 4);
  if (n[0] * mid[0] + n[1] * (mid[1] - 0.6) + n[2] * mid[2] < 0) n = n.map(q => -q);
  quad(b, p, tile, c, w, h, 1, 0.82 + (n[0] * 0.13 + n[1] * 0.22 - n[2] * 0.04) / l);
}

const mix = (a, b, t) => a + (b - a) * t;

// Body lofted along the car from a roof-line profile, with real wheel arches, then trimmed with parts.
// spec.open leaves out the glass and the lid over the cabin, for the view from inside.
// The result carries tags: the part each quad belongs to, '' for the body itself
export function carMesh(spec, paint) {
  const b = [], black = [0.08, 0.08, 0.09], rubber = [0.15, 0.15, 0.16], chrome = [0.8, 0.8, 0.82], grey = [0.44, 0.45, 0.47];
  const { half: L, wide: X, belt, roof, axle, look: k, wreck, open } = spec, [c0, c1, c2, c3] = spec.cabin;
  if (spec.police) paint = [0.94, 0.95, 0.96];
  if (spec.taxi) paint = [0.14, 0.14, 0.16];
  if (spec.bus) paint = [0.92, 0.94, 0.92];
  const metal = wreck ? rubber : chrome, dark = paint.map(v => v * 0.72), white = wreck ? paint : [0.94, 0.92, 0.86];
  const cap = wreck ? paint : k.top === 'black' ? [0.1, 0.1, 0.12] : k.top === 'white' ? white : k.canvas ? [0.17, 0.15, 0.16] : paint;
  const SILL = 0.26, R = 0.43, CREASE = 0.58, HUB = 0.36;
  const both = fn => { fn(-1); fn(1); };
  const { cuts, parts } = layout(spec), marks = [], mark = (name, fn) => { const from = b.length; fn(); marks.push([name, from, b.length]); };

  // ---------- Body shape ----------
  const line = [...k.nose.map(([d, y]) => [d - L, y]), [c0, belt], [Math.min(c3, L - k.tail[0][0] - 0.01), belt], ...k.tail.map(([d, y]) => [L - d, y])];
  const topY = z => {
    for (let i = 1; i < line.length; i++) if (z <= line[i][0]) return mix(line[i - 1][1], line[i][1], (z - line[i - 1][0]) / (line[i][0] - line[i - 1][0] || 1));
    return line[line.length - 1][1];
  };
  const arch = z => (k.skirt && z > 0 ? Infinity : Math.abs(Math.abs(z) - axle));
  const bottom = z => { const d = arch(z); return d < R ? Math.min(topY(z) - 0.05, Math.max(SILL, HUB + Math.sqrt(R * R - d * d))) : SILL; };
  const widthAt = z => { const d = Math.max(0, 1 - (L - Math.abs(z)) / 0.5); return X * (1 - k.taper * d * d); };
  const levels = z => { const lo = bottom(z), top = topY(z), mid = Math.max(lo, Math.min(CREASE, top - 0.02)); return [lo, mid, mix(mid, top, 0.6), top]; };
  const FACTOR = [0.96, 1, mix(1, k.shoulder, 0.35), k.shoulder];
  const sideX = (z, y) => {
    const top = topY(z), mid = Math.min(CREASE, top - 0.02), hi = mix(mid, top, 0.6), w = widthAt(z);
    if (y <= mid) return w * mix(FACTOR[0], 1, (y - SILL) / (mid - SILL));
    return w * (y <= hi ? mix(1, FACTOR[2], (y - mid) / (hi - mid)) : mix(FACTOR[2], FACTOR[3], (y - hi) / (top - hi)));
  };

  const stops = line.map(p => p[0]).concat(k.doors ? cuts.slice(0, 2) : [], -L + 0.12, -L + 0.3, L - 0.3, L - 0.12);
  for (const s of [-1, 1]) for (const d of [-1, -0.94, -0.75, -0.42, 0, 0.42, 0.75, 0.94, 1]) stops.push(s * axle + d * R);
  const zs = stops.filter(z => Math.abs(z) <= L).sort((p, q) => p - q).filter((z, i, all) => !i || z - all[i - 1] > 0.004);
  const lower = wreck ? paint : spec.bus ? [0.3, 0.66, 0.56] : k.twoTone ? paint.map(v => v * 0.45 + 0.42) : paint;
  for (let i = 1; i < zs.length; i++) {
    const z0 = zs[i - 1], z1 = zs[i], A = levels(z0), B = levels(z1);
    const band = spec.police && z0 > c0 - 0.4 && z1 < c3 + 0.4 ? [0.12, 0.28, 0.66] : null;
    both(s => {
      for (let j = 0; j < 3; j++) {
        const c = j === 1 && band ? band : j === 0 ? lower.map(v => v * 0.92) : j === 1 ? lower : paint;
        panel(b, [[s * sideX(z0, A[j]), A[j], z0], [s * sideX(z1, B[j]), B[j], z1], [s * sideX(z1, B[j + 1]), B[j + 1], z1], [s * sideX(z0, A[j + 1]), A[j + 1], z0]], T.WHITE, c);
      }
      if (open && z0 > c0 - 0.001 && z1 < Math.min(c3, L - k.tail[0][0]) + 0.001) return;
      // Slightly crowned hood and deck
      panel(b, [[s * sideX(z0, A[3]), A[3], z0], [s * sideX(z1, B[3]), B[3], z1], [0, B[3] + 0.025, z1], [0, A[3] + 0.025, z0]], T.WHITE, z0 > c0 - 0.001 && z1 < Math.min(c3, L - k.tail[0][0]) + 0.001 ? black : paint);
    });
  }
  for (const z of [-L, L]) {
    const A = levels(z);
    for (let j = 0; j < 3; j++) panel(b, [[-sideX(z, A[j]), A[j], z], [sideX(z, A[j]), A[j], z], [sideX(z, A[j + 1]), A[j + 1], z], [-sideX(z, A[j + 1]), A[j + 1], z]], T.WHITE, lower);
  }
  // Floor and wheel wells
  box(b, -X + 0.3, 0.2, -L + 0.12, X - 0.3, Math.min(0.72, topY(-L + 0.12) - 0.06), L - 0.12, black);
  if (parts.hood) {
    const z = mix(parts.hood.z0, c0, 0.5), y = Math.min(topY(z - 0.3), topY(z + 0.25)) - 0.06;
    if (y > 0.5) { box(b, -0.28, 0.4, z - 0.3, 0.28, y - 0.04, z + 0.25, grey); box(b, -0.12, y - 0.04, z - 0.25, 0.12, y, z + 0.2, wreck ? rubber : [0.55, 0.14, 0.1]); }
  }

  // ---------- Parts on the sides ----------
  // Strip following the flank between two points, lifted just off the paint
  const flank = (z0, y0, z1, y1, thick, c, lift = 0.014, tile = T.WHITE) => {
    // Strips break where a door begins or ends
    const cut = k.doors && cuts.slice(0, 2).find(z => z > z0 + 0.001 && z < z1 - 0.001);
    if (cut) { flank(z0, y0, cut, y1, thick, c, lift, tile); flank(cut, y0, z1, y1, thick, c, lift, tile); return; }
    both(s => {
    const x = (z, y) => s * (sideX(z, y) + lift);
    panel(b, [[x(z0, y0), y0, z0], [x(z1, y0), y0, z1], [x(z1, y1), y1, z1], [x(z0, y1), y1, z0]], tile, c);
    if (thick) panel(b, [[x(z0, y1), y1, z0], [x(z1, y1), y1, z1], [s * (sideX(z1, y1) - 0.02), y1, z1], [s * (sideX(z0, y1) - 0.02), y1, z0]], T.WHITE, c);
    });
  };
  for (const s of [-1, 1]) {
    if (k.skirt && s > 0) continue;
    const lip = k.flare ? 0.08 : 0.03, out = k.flare ? 0.05 : 0.012, n = 10;
    for (let i = 0; i < n; i++) {
      const p = [i, i + 1].map(j => { const a = Math.PI * j / n; return [Math.cos(a), Math.sin(a)]; });
      both(t => {
        const at = ([u, v], r, l) => { const z = s * axle + u * r, y = Math.min(HUB + v * r, topY(z) - 0.01); return [t * (sideX(z, y) + l), y, z]; };
        panel(b, [at(p[0], R - 0.01, out), at(p[1], R - 0.01, out), at(p[1], R + lip, k.flare ? 0.02 : out), at(p[0], R + lip, k.flare ? 0.02 : out)], T.WHITE, k.flare ? paint : dark);
      });
    }
  }
  const from = -axle + R + 0.06, to = axle - R - 0.06;
  flank(from, SILL, to, SILL + 0.07, false, k.trim === 'chrome' ? metal : black);
  if (k.trim) flank(from, CREASE - 0.03, to, CREASE + (k.trim === 'chrome' ? 0 : 0.04), true, k.trim === 'chrome' ? metal : black, 0.025);
  if (k.line && !wreck) flank(from, CREASE + 0.05, to, CREASE + 0.075, false, k.line);
  if (k.livery && !wreck) [[0.1, 0.32, 0.66], [0.94, 0.92, 0.86], [0.86, 0.16, 0.12]].forEach((c, i) => flank(from, 0.38 + i * 0.055, to, 0.435 + i * 0.055, false, c));
  if (spec.police && !wreck) { flank(from, 0.4, to, 0.44, false, [0.95, 0.8, 0.15]); flank(from, 0.45, to, 0.5, false, [0.85, 0.12, 0.12]); }
  if (k.vents) for (let i = 0; i < 4; i++) flank(0.5 + i * 0.1, 0.56, 0.56 + i * 0.1, 0.76, false, black);

  // Door cuts sit under the window pillars, each with a handle
  if (k.doors) cuts.slice(0, k.doors === 4 ? 3 : 2).forEach((z, i) => {
    const steps = [Math.max(SILL + 0.08, bottom(z) + 0.02), CREASE, mix(CREASE, belt, 0.6), belt - 0.01];
    for (let j = 1; j < 4; j++) if (steps[j] > steps[j - 1]) flank(z - 0.012, steps[j - 1], z + 0.012, steps[j], false, dark.map(v => v * 0.55));
    if (i) flank(z - 0.22, belt - 0.13, z - 0.07, belt - 0.095, true, k.bumper === 'chrome' || k.trim === 'chrome' ? metal : black, 0.035);
  });

  // ---------- Glasshouse ----------
  const w0 = X * k.shoulder - 0.015, w1 = w0 - k.tumble, eave = roof - 0.06, glass = wreck ? [0.3, 0.3, 0.3] : W;
  // Face split into panes: win lists glass as fractions of its length
  const frame = open || paint; // open: the colour of the pillars
  const glazed = (at, win, lo, hi, c) => {
    let s = 0;
    const pane = (s0, s1, t0, t1, tile, col) => panel(b, [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)], tile, col);
    for (const [p, q] of [...win, [1, 1]]) {
      if (p > s) pane(s, p, 0, 1, T.WHITE, c);
      if (q > p) { pane(p, q, 0, lo, T.WHITE, c); if (!open) pane(p, q, lo, hi, T.GLASS, glass); pane(p, q, hi, 1, T.WHITE, c); }
      s = q;
    }
  };
  both(d => mark(d < 0 ? 'glassL' : 'glassR', () => glazed((s, t) => [d * mix(w0, w1, t), mix(belt, eave, t), mix(mix(c0, c3, s), mix(c1, c2, s), t)], k.win, 0.05, 0.88, frame)));
  const across = (za, zb) => (s, t) => { const w = mix(w0, w1, t); return [mix(-w, w, s), mix(belt, eave, t), mix(za, zb, t)]; };
  mark('glassF', () => glazed(across(c0, c1), [[0.06, 0.94]], 0.04, 0.93, frame));
  mark('glassB', () => glazed(across(c3, c2), k.win.length === 1 && spec.tall ? [[0.1, 0.46], [0.54, 0.9]] : [[0.09, 0.91]], 0.12, 0.88, frame));
  const lid = [[-w1, eave, c1], [w1, eave, c1], [w1, eave, c2], [-w1, eave, c2]], crown = [[-w1 + 0.1, roof, c1 + 0.12], [w1 - 0.1, roof, c1 + 0.12], [w1 - 0.1, roof, c2 - 0.12], [-w1 + 0.1, roof, c2 - 0.12]];
  lid.forEach((p, i) => panel(b, [p, lid[(i + 1) % 4], crown[(i + 1) % 4], crown[i]], T.WHITE, k.canvas ? paint : cap));
  panel(b, crown, T.WHITE, cap);
  both(s => mark(s < 0 ? 'mirrorL' : 'mirrorR', () => box(b, s * w0 + (s < 0 ? -0.15 : 0.01), belt + 0.03, c0 + 0.3, s * w0 + (s < 0 ? -0.01 : 0.15), belt + 0.15, c0 + 0.38, k.bumper === 'chrome' ? metal : black)));

  // ---------- Nose and tail ----------
  // Surface depth of an end at a given height
  const depth = (end, y) => {
    const p = end < 0 ? k.nose : [...k.tail].reverse();
    for (let i = 1; i < p.length; i++) if (y <= p[i][1]) return end * (L - mix(p[i - 1][0], p[i][0], Math.max(0, (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]))));
    return end * (L - p[p.length - 1][0]);
  };
  const face = (end, x0, y0, x1, y1, lift, tile, c, n = 1) => {
    const [l, r] = end < 0 ? [x1, x0] : [x0, x1], z0 = depth(end, y0) + end * lift, z1 = depth(end, y1) + end * lift;
    quad(b, [[l, y0, z0], [r, y0, z0], [r, y1, z1], [l, y1, z1]], tile, c, n, 1);
  };
  // Lamps on sloping noses stand upright in their own shells
  const disc = (end, x, y, r, lift, tile, c) => {
    const z = depth(end, y - r * 0.5) + end * lift, n = 10, at = a => [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
    for (let i = 0; i < n; i++) { const p = at(i / n * 2 * Math.PI), q = at((i + 1) / n * 2 * Math.PI); quad(b, [[x, y, z], p, q, q], tile, c); }
  };
  const beam = wreck ? [0.2, 0.2, 0.2] : [1, 0.95, 0.75], red = wreck ? [0.2, 0.05, 0.04] : [0.75, 0.08, 0.05], amber = wreck ? rubber : [0.95, 0.5, 0.1], lampTile = wreck ? T.WHITE : T.GLOW;
  const nw = widthAt(-L) * 0.97, tw = widthAt(L) * 0.97;
  const high = Math.min(belt, Math.max(...k.nose.map(p => p[1]))) - 0.04, lampY = spec.half > 4 ? 0.8 : k.nose[1][1] < 0.75 ? 0.68 : Math.min(0.72, high - 0.1);

  // Any four-cornered patch on the nose or tail, following its slope
  const patch = (end, pts, lift, tile, c) => quad(b, pts.map(([x, y]) => [x, y, depth(end, y) + end * lift]), tile, c);
  const mesh = wreck ? rubber : [0.42, 0.42, 0.44];
  if (k.grille === 'slats') { face(-1, -nw + 0.4, lampY - 0.07, nw - 0.4, lampY + 0.08, 0.012, T.WHITE, black); for (const y of [-0.05, 0, 0.05]) face(-1, -nw + 0.42, lampY + y - 0.008, nw - 0.42, lampY + y + 0.012, 0.022, T.WHITE, metal); }
  if (k.grille === 'shield') {
    const x = 0.32, y0 = 0.4, y1 = high + 0.01, at = (u, lift) => [[-x * 0.8 + u, y0 + u], [x * 0.8 - u, y0 + u], [x - u, y1 - u], [-x + u, y1 - u]].map(([p, q]) => [p, q, -L - lift + Math.max(0, q - 0.7) * 0.12]);
    quad(b, at(0, 0.085), T.WHITE, metal);
    quad(b, at(0.03, 0.095), T.GRILLE, mesh);
    face(-1, -0.045, y1 - 0.13, 0.045, y1 - 0.05, 0.11, T.WHITE, metal);
  }
  if (k.grille === 'closed' && !spec.bus) face(-1, -nw + 0.42, lampY + 0.035, nw - 0.42, lampY + 0.052, 0.016, T.WHITE, wreck ? rubber : metal);
  if (k.grille !== 'shield' && !spec.bus) face(-1, -0.05, high - 0.13, 0.05, high - 0.05, 0.022, T.WHITE, metal);

  both(s => {
    const bezel = (end, x, y, r, c) => { disc(end, s * x, y, r + 0.022, 0.024, T.WHITE, black); disc(end, s * x, y, r, 0.04, lampTile, c); };
    const slant = (x0, x1, a, c, e, d) => [[s * x0, lampY + a], [s * x1, lampY + c], [s * x1, lampY + e], [s * x0, lampY + d]];
    if (spec.bus) { patch(-1, [[s * 0.7, 0.62], [s * 1.12, 0.62], [s * 1.12, 0.82], [s * 0.76, 0.78]], 0.02, T.WHITE, black); bezel(-1, 1.02, 0.72, 0.06, beam); bezel(-1, 0.86, 0.71, 0.05, beam); return; }
    if (k.lamps === 'round') { bezel(-1, nw - 0.17, lampY, 0.105, beam); bezel(-1, nw - 0.17, lampY, 0.04, wreck ? rubber : [0.6, 0.66, 0.72]); }
    if (k.lamps === 'projector') {
      patch(-1, slant(nw - 0.42, nw - 0.02, -0.07, -0.085, 0.1, 0.075), 0.014, T.WHITE, [0.2, 0.21, 0.23]);
      bezel(-1, nw - 0.13, lampY + 0.005, 0.06, beam); bezel(-1, nw - 0.28, lampY, 0.05, beam);
      patch(-1, slant(nw - 0.4, nw - 0.04, -0.066, -0.08, -0.058, -0.048), 0.03, T.WHITE, amber);
    }
    if (k.lamps === 'square') {
      patch(-1, slant(nw - 0.46, nw - 0.02, -0.075, -0.075, 0.075, 0.08), 0.014, T.WHITE, black);
      patch(-1, slant(nw - 0.445, nw - 0.14, -0.06, -0.06, 0.062, 0.066), 0.028, lampTile, beam);
      patch(-1, slant(nw - 0.125, nw - 0.03, -0.06, -0.06, 0.066, 0.066), 0.028, T.WHITE, amber);
    }
    if (k.lamps === 'led') {
      patch(-1, slant(nw - 0.5, nw - 0.02, -0.03, -0.06, 0.1, 0.03), 0.014, T.WHITE, black);
      patch(-1, slant(nw - 0.49, nw - 0.03, 0.002, 0.062, 0.096, 0.026), 0.028, lampTile, beam);
      patch(-1, [[s * (nw - 0.07), lampY - 0.05], [s * (nw - 0.03), lampY - 0.055], [s * (nw - 0.03), lampY + 0.07], [s * (nw - 0.07), lampY + 0.06]], 0.029, lampTile, beam);
      bezel(-1, nw - 0.17, lampY + 0.005, 0.034, beam);
    }
    if (k.lamps === 'pop') {
      const z = mix(-L, c0, 0.36), y = topY(z), x = s * (nw - 0.2);
      box(b, x - 0.15, y - 0.03, z, x + 0.15, y + 0.13, z + 0.2, paint);
      quad(b, [[x + 0.12, y, z - 0.012], [x - 0.12, y, z - 0.012], [x - 0.12, y + 0.1, z - 0.012], [x + 0.12, y + 0.1, z - 0.012]], lampTile, beam);
      patch(-1, slant(nw - 0.3, nw - 0.04, -0.08, -0.08, -0.03, -0.03), 0.02, T.WHITE, amber);
    }
    if (k.fogs) { disc(-1, s * 0.26, 0.5, 0.09, 0.15, T.WHITE, black); disc(-1, s * 0.26, 0.5, 0.072, 0.165, lampTile, wreck ? beam : [1, 0.88, 0.45]); }
  });

  const ry = spec.bus ? 0.95 : Math.min(0.8, k.tail[k.tail.length - 2][1] - 0.13);
  if (k.rear === 'strip') { face(1, -tw + 0.04, ry - 0.045, tw - 0.04, ry + 0.06, 0.012, T.WHITE, black); face(1, -tw + 0.07, ry + 0.005, tw - 0.07, ry + 0.035, 0.024, lampTile, red); }
  both(s => {
    const slab = (x, w, y0, y1, c) => face(1, s * x - w / 2, y0, s * x + w / 2, y1, 0.022, c === amber ? T.WHITE : lampTile, c);
    if (k.rear === 'strip') slab(tw - 0.15, 0.18, ry - 0.035, ry + 0.05, red);
    if (k.rear === 'block') { slab(tw - 0.19, 0.28, ry - 0.02, ry + 0.1, red); slab(tw - 0.13, 0.16, ry - 0.09, ry - 0.025, amber); slab(tw - 0.27, 0.1, ry - 0.09, ry - 0.025, wreck ? rubber : [0.9, 0.9, 0.88]); }
    if (k.rear === 'tall') { slab(tw - 0.17, 0.24, ry - 0.02, ry + 0.16, red); slab(tw - 0.12, 0.14, ry - 0.09, ry - 0.025, amber); slab(tw - 0.245, 0.09, ry - 0.09, ry - 0.025, wreck ? rubber : [0.9, 0.9, 0.88]); }
    if (k.rear === 'claw') {
      patch(1, [[s * (tw - 0.42), ry - 0.07], [s * (tw - 0.03), ry - 0.07], [s * (tw - 0.03), ry + 0.1], [s * (tw - 0.38), ry + 0.1]], 0.012, T.WHITE, black);
      for (const x of [0.1, 0.21, 0.32]) patch(1, [[s * (tw - x - 0.03), ry - 0.055], [s * (tw - x + 0.02), ry - 0.055], [s * (tw - x + 0.055), ry + 0.085], [s * (tw - x + 0.005), ry + 0.085]], 0.026, lampTile, red);
    }
    if (k.rear === 'rings') for (const x of [0.13, 0.32]) { disc(1, s * (tw - x), ry, 0.09, 0.018, T.WHITE, black); disc(1, s * (tw - x), ry, 0.075, 0.03, lampTile, red); disc(1, s * (tw - x), ry, 0.035, 0.042, T.WHITE, wreck ? rubber : [0.35, 0.05, 0.05]); }
  });

  // Bumpers wrap round the corners up to the wheel arches
  const moulded = k.bumper !== 'black', shell = moulded ? lower.map(v => v * 0.96) : rubber;
  if (k.bumper !== 'none') for (const end of [-1, 1]) mark(end < 0 ? 'bumperF' : 'bumperR', () => {
    const w = widthAt(end * L), back = Math.min(0.42, L - axle - R - 0.04), y0 = 0.25, y1 = moulded ? 0.57 : 0.55, tip = end * (L + 0.07), lean = moulded ? 0.03 : 0;
    const outer = [[-X - 0.012, end * (L - back)], [-w + 0.1, tip], [w - 0.1, tip], [X + 0.012, end * (L - back)]], inner = [[-X + 0.05, end * (L - back)], [-w + 0.12, end * (L - 0.02)], [w - 0.12, end * (L - 0.02)], [X - 0.05, end * (L - back)]];
    for (let i = 0; i < 3; i++) {
      const [p, q, u, v] = [outer[i], outer[i + 1], inner[i], inner[i + 1]], mid = 0.4, low = i === 1 ? end * lean : 0;
      panel(b, [[p[0], mid, p[1]], [q[0], mid, q[1]], [q[0], y1, q[1] - low], [p[0], y1, p[1] - low]], T.WHITE, shell);
      panel(b, [[p[0], y0, p[1] - low], [q[0], y0, q[1] - low], [q[0], mid, q[1]], [p[0], mid, p[1]]], T.WHITE, moulded ? shell.map(c => c * 0.86) : rubber);
      panel(b, [[p[0], y1, p[1] - low], [q[0], y1, q[1] - low], [v[0], y1 + 0.02, v[1]], [u[0], y1 + 0.02, u[1]]], T.WHITE, shell.map(c => Math.min(1, c * 1.1)));
    }
    const plane = (pts, lift, tile, c) => quad(b, pts.map(([x, y]) => [x, y, tip + end * lift]), tile, c);
    if (end < 0 && !spec.bus) {
      const wide = k.grille === 'mouth' ? 0.6 : 0.42, top = k.grille === 'mouth' ? 0.53 : 0.4;
      if (k.grille !== 'shield') { plane([[-wide, 0.29], [wide, 0.29], [wide - 0.1, top], [-wide + 0.1, top]], 0.008, T.WHITE, black); plane([[-wide + 0.05, 0.305], [wide - 0.05, 0.305], [wide - 0.12, top - 0.015], [-wide + 0.12, top - 0.015]], 0.014, T.GRILLE, mesh); }
      both(s => plane([[s * (w - 0.32), 0.3], [s * (w - 0.13), 0.33], [s * (w - 0.13), 0.44], [s * (w - 0.26), 0.42]], 0.01, T.WHITE, black));
    } else if (!spec.bus) {
      plane([[-0.55, 0.255], [0.55, 0.255], [0.48, 0.37], [-0.48, 0.37]], 0.008, T.WHITE, black); // diffuser
      for (const x of [-0.3, -0.1, 0.1, 0.3]) box(b, x - 0.012, 0.255, tip, x + 0.012, 0.35, tip + 0.05, rubber);
    }
  });
  if (k.bumper === 'none') {
    face(-1, -0.7, 0.28, 0.7, 0.42, 0.012, T.WHITE, black); face(-1, -0.62, 0.3, 0.62, 0.4, 0.02, T.GRILLE, mesh);
    face(1, -0.75, 0.27, 0.75, 0.46, 0.012, T.WHITE, black);
    for (const x of [-0.5, -0.3, 0.3, 0.5]) box(b, x - 0.015, 0.27, L - 0.02, x + 0.015, 0.44, L + 0.09, rubber);
  }
  if (!wreck) {
    const front = [[0.24, 0.42], [-0.24, 0.42], [-0.24, 0.52], [0.24, 0.52]].map(([x, y]) => [x, y, -L - (k.bumper === 'none' ? 0.03 : k.grille === 'shield' ? 0.115 : 0.095)]);
    mark(parts.bumperF ? 'bumperF' : '', () => quad(b, front, T.PLATE, W));
    if (k.bumper === 'none') face(1, -0.24, 0.5, 0.24, 0.6, 0.03, T.PLATE, W);
    else mark('bumperR', () => quad(b, [[-0.24, 0.42, L + 0.085], [0.24, 0.42, L + 0.085], [0.24, 0.53, L + 0.075], [-0.24, 0.53, L + 0.075]], T.PLATE, W));
  }
  if (k.grille !== 'closed') for (const x of k.spoiler ? [-0.52, 0.52] : [-0.5]) box(b, x - 0.05, 0.27, L - 0.1, x + 0.05, 0.34, L + 0.11, wreck ? rubber : [0.6, 0.61, 0.64]);

  // ---------- Extras ----------
  if (k.canvas) for (let z = c1 + 0.25; z < c2 - 0.15; z += 0.2) box(b, -w1 + 0.1, roof, z, w1 - 0.1, roof + 0.015, z + 0.04, [0.32, 0.27, 0.24]);
  if (k.rack) { both(s => box(b, s * (w1 - 0.08) - 0.02, roof, c1 + 0.3, s * (w1 - 0.08) + 0.02, roof + 0.08, c2 - 0.2, metal)); for (const z of [c1 + 0.6, c2 - 0.6]) box(b, -w1 + 0.08, roof + 0.05, z, w1 - 0.08, roof + 0.08, z + 0.05, metal); }
  if (k.bed) { // open load bed behind the cab
    const z0 = c3 + 0.1, z1 = L - 0.12, w = X * k.shoulder - 0.12, y = belt + 0.03;
    flat(b, -w, z0, w, z1, y, T.WHITE, black);
    both(s => box(b, s * w - 0.05, y, z0, s * w + 0.05, y + 0.1, z1, black));
    box(b, -w, y, z1 - 0.06, w, y + 0.1, z1, paint);
    both(s => box(b, s * (w - 0.08) - 0.04, y, z0 + 0.04, s * (w - 0.08) + 0.04, roof - 0.04, z0 + 0.12, black)); box(b, -w + 0.08, roof - 0.1, z0 + 0.04, w - 0.08, roof - 0.03, z0 + 0.12, black);
  }
  if (k.spare) for (const [r, l, c] of [[0.35, 0.14, rubber], [0.2, 0.15, metal], [0.07, 0.16, black]]) disc(1, 0, 0.92, r, l, T.WHITE, c);
  if (k.scoop) { const z = mix(-L, c0, 0.5), y = topY(z); box(b, -0.25, y - 0.05, z, 0.25, y + 0.1, z + 0.45, paint); quad(b, [[0.21, y + 0.03, z - 0.01], [-0.21, y + 0.03, z - 0.01], [-0.21, y + 0.08, z - 0.01], [0.21, y + 0.08, z - 0.01]], T.WHITE, black); }
  if (k.spoiler === 'lip') box(b, -X * 0.8, topY(L - 0.12), L - 0.2, X * 0.8, topY(L - 0.12) + 0.07, L - 0.05, paint);
  if (k.spoiler === 'duck') { const z = L - 0.45, y = topY(z); quad(b, [[-0.62, y, z], [0.62, y, z], [0.58, y + 0.14, L - 0.08], [-0.58, y + 0.14, L - 0.08]], T.WHITE, paint); quad(b, [[-0.6, topY(L - 0.12), L - 0.12], [0.6, topY(L - 0.12), L - 0.12], [0.58, y + 0.14, L - 0.08], [-0.58, y + 0.14, L - 0.08]], T.WHITE, dark); }
  if (k.spoiler === 'roof') box(b, -w1 + 0.06, eave - 0.02, c2 - 0.06, w1 - 0.06, eave + 0.05, c2 + 0.26, paint);
  if (k.spoiler === 'wing') { box(b, -X + 0.04, belt + 0.28, L - 0.38, X - 0.04, belt + 0.33, L + 0.04, paint); both(s => box(b, s * 0.62 - 0.04, belt - 0.02, L - 0.3, s * 0.62 + 0.04, belt + 0.28, L - 0.1, black)); }
  if (k.vents) for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.2, y = mix(belt, eave, 1 - t) + 0.05, z = mix(c2, c3, t); box(b, -w1 + 0.02, y, z - 0.09, w1 - 0.02, y + 0.03, z + 0.09, black); }
  if (!spec.tall && !k.canvas && !spec.police) box(b, -0.018, roof - 0.01, c2 - 0.42, 0.018, roof + 0.075, c2 - 0.24, cap.map(v => v * 0.8)); // aerial
  if (spec.taxi) { box(b, -0.3, roof, 0.0, 0.3, roof + 0.15, 0.2, [0.2, 0.95, 0.4], T.GLOW); box(b, -0.32, roof + 0.02, 0.04, 0.32, roof + 0.13, 0.16, [0.95, 0.95, 0.92]); }
  if (spec.police) box(b, -0.6, roof, 0.25, 0.6, roof + 0.08, 0.6, chrome);

  both(s => mark(s < 0 ? 'wheelRL' : 'wheelRR', () => wheel(b, s * (wheelX(spec) - (k.skirt ? 0.06 : 0)), HUB - 0.02, axle, wreck ? 'steel' : k.rim)));

  // Everything not marked by name belongs to the panel it lies on
  b.tags = [];
  const size = STRIDE * 6, within = (p, z) => p && z > p.z0 && z < p.z1;
  for (let o = 0; o < b.length; o += size) {
    const [x, y, z] = [0, 1, 2].map(i => (b[o + i] + b[o + STRIDE + i] + b[o + STRIDE * 2 + i] + b[o + STRIDE * 5 + i]) / 4);
    let tag = marks.find(m => o >= m[1] && o < m[2])?.[0];
    if (tag?.startsWith('glass') && b[o + 5] !== T.GLASS) tag = '';
    if (tag === undefined) {
      const lid = y > topY(z) - 0.03;
      tag = lid && within(parts.hood, z) ? 'hood' : lid && within(parts.trunk, z) ? 'trunk'
        : Math.abs(x) > X * 0.75 && y < belt && within(parts.doorL, z) ? (x < 0 ? 'doorL' : 'doorR') : '';
    }
    b.tags.push(tag);
  }
  return b;
}

// Spokes: colour pairs around the hub; hub: colour of the centre cap
export const RIMS = {
  steel: { spokes: [[0.4, 0.41, 0.43], [0.36, 0.37, 0.39], [0.2, 0.2, 0.21]], hub: [0.14, 0.14, 0.15], size: 0.25 },
  cover: { spokes: [[0.74, 0.75, 0.77], [0.66, 0.67, 0.7], [0.45, 0.46, 0.48]], hub: [0.82, 0.83, 0.85], size: 0.26 },
  five: { spokes: [[0.78, 0.79, 0.82], [0.7, 0.71, 0.74], [0.1, 0.1, 0.11]], hub: [0.6, 0.61, 0.64], size: 0.285 },
  turbine: { spokes: [[0.84, 0.85, 0.87], [0.5, 0.51, 0.54], [0.2, 0.2, 0.22]], hub: [0.75, 0.76, 0.79], size: 0.285 },
  aero: { spokes: [[0.24, 0.25, 0.27], [0.24, 0.25, 0.27], [0.8, 0.82, 0.84]], hub: [0.24, 0.25, 0.27], size: 0.28 },
  black: { spokes: [[0.25, 0.25, 0.27], [0.19, 0.19, 0.21], [0.06, 0.06, 0.07]], hub: [0.75, 0.15, 0.12], size: 0.295 },
  gold: { spokes: [[0.8, 0.62, 0.28], [0.68, 0.51, 0.22], [0.1, 0.09, 0.08]], hub: [0.86, 0.72, 0.4], size: 0.29 },
};

export function wheel(b, x, y, z, rim = 'steel') {
  const r = 0.36, w = 0.13, n = 15, { spokes, hub, size } = RIMS[rim];
  for (let k = 0; k < n; k++) {
    const at = (i, d, q) => { const a = i / n * Math.PI * 2; return [x + d, y + Math.sin(a) * q, z + Math.cos(a) * q]; };
    quad(b, [at(k, -w, r), at(k, w, r), at(k + 1, w, r), at(k + 1, -w, r)], T.WHITE, [0.09, 0.09, 0.1]);
    for (const s of [-1, 1]) {
      quad(b, [at(k, s * w, size), at(k, s * w, r), at(k + 1, s * w, r), at(k + 1, s * w, size)], T.WHITE, [0.13, 0.13, 0.14]);
      // The rim is dished towards the hub
      quad(b, [at(k, s * (w - 0.05), 0.07), at(k, s * w, size), at(k + 1, s * w, size), at(k + 1, s * (w - 0.05), 0.07)], T.WHITE, spokes[k % 3]);
      quad(b, [at(k, s * (w - 0.04), 0), at(k, s * (w - 0.04), 0.075), at(k + 1, s * (w - 0.04), 0.075), at(k + 1, s * (w - 0.04), 0)], T.WHITE, hub);
    }
  }
  return b;
}
