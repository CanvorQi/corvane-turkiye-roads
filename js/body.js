// Bodies of the cars. A body is made of curved sheets - flanks, bonnet, boot, glasshouse - each given by a function from two numbers
// to a point. Lamps, grilles, windows and seams are polygons laid onto those same sheets, so that they follow every curve.
// x runs to the right, y up and -z to the nose. Paint, glass, chrome and plastic carry a normal in place of a texture position.
import { T } from './textures.js';
import { eachRun, textWidth } from './font.js';

const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const BLACK = [0.035, 0.035, 0.04], PLASTIC = [0.1, 0.1, 0.105], SILVER = [0.86, 0.87, 0.89], GLASS = [0.05, 0.065, 0.075], RED = [0.62, 0.03, 0.03], AMBER = [0.9, 0.42, 0.06], CLEAR = [0.82, 0.85, 0.88];

// ---------- Building blocks ----------
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// A direction folded into two numbers (octahedral); the vertex shader unfolds it
function fold([x, y, z]) { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1, u = x / l, v = z / l; return y >= 0 ? [u, v] : [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]; }
const unfold = (u, v) => { const y = 1 - Math.abs(u) - Math.abs(v); return y >= 0 ? [u, y, v] : [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), y, (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]; };
// The folded normal of a car that is built into the land at heading h
export function turnedNormal(u, v, h) { const [x, y, z] = unfold(u, v), c = Math.cos(h), s = Math.sin(h); return fold([x * c - z * s, y, x * s + z * c]); }
// Four corners with a normal each
export function facet(b, p, n, tile, c) { for (const i of [0, 1, 2, 0, 2, 3]) { const [u, v] = fold(n[i]); b.push(p[i][0], p[i][1], p[i][2], u, v, tile, c[0], c[1], c[2], 1); } }
export function flat(b, p, tile, c, from = [0, 0.7, 0]) {
  const a = p[2].map((v, i) => v - p[0][i]), d = p[3].map((v, i) => v - p[1][i]);
  let n = unit([a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]);
  if (n[0] * (p[0][0] + p[2][0] - 2 * from[0]) + n[1] * (p[0][1] + p[2][1] - 2 * from[1]) + n[2] * (p[0][2] + p[2][2] - 2 * from[2]) < 0) n = n.map(v => -v);
  facet(b, p, [n, n, n, n], tile, c);
}
export function crate(b, x0, y0, z0, x1, y1, z1, tile, c) {
  const p = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0], put = (q, n) => facet(b, q, [n, n, n, n], tile, c);
  put([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], [0, 0, 1]); put([p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)], [0, 0, -1]); put([p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)], [1, 0, 0]);
  put([p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], [-1, 0, 0]); put([p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)], [0, 1, 0]); put([p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], [0, -1, 0]);
}
// Rounded lump: a mirror, a door handle. e: 1 for an egg, less for a brick
export function lump(b, [x, y, z], [rx, ry, rz], tile, c, n = 8, e = 0.6) {
  const pw = (v, k) => Math.sign(v) * Math.abs(v) ** k, at = (i, j) => { const a = i / n * 2 * Math.PI, q = (j / (n / 2) - 0.5) * Math.PI, u = [pw(Math.cos(q), e) * pw(Math.cos(a), e), pw(Math.sin(q), e), pw(Math.cos(q), e) * pw(Math.sin(a), e)]; return [[x + u[0] * rx, y + u[1] * ry, z + u[2] * rz], unit([Math.cos(q) * Math.cos(a) / rx, Math.sin(q) / ry, Math.cos(q) * Math.sin(a) / rz])]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n / 2; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; facet(b, q.map(k => k[0]), q.map(k => k[1]), tile, c); }
}
// Turned about an axle along x: profile [[out, radius], ...]
export function lathe(b, x, y, z, profile, n, tile, c) {
  for (let i = 1; i < profile.length; i++) {
    const [o0, r0] = profile[i - 1], [o1, r1] = profile[i], l = Math.hypot(o1 - o0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (o1 - o0) / l;
    for (let k = 0; k < n; k++) { const q = (j, o, r) => { const a = j / n * 2 * Math.PI; return [[x + o, y + Math.sin(a) * r, z + Math.cos(a) * r], [nx, Math.sin(a) * nr, Math.cos(a) * nr]]; }, v = [q(k, o0, r0), q(k + 1, o0, r0), q(k + 1, o1, r1), q(k, o1, r1)]; facet(b, v.map(p => p[0]), v.map(p => p[1]), tile, c); }
  }
}
// Normal of the sheet f near (a, b), pointing away from the middle of the car
function normal(f, a, b, da, db, away) {
  const p = f(a, b), q = f(a + da, b), r = f(a, b + db), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
  const n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), o = away(p);
  return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? n.map(k => -k) : n;
}
const AWAY = p => [p[0], p[1] - 0.6, p[2] * 0.4];
// A whole sheet over the steps as and bs. Normals are taken from inside each piece, so that folds stay sharp and the rest is smooth
function sheet(b, f, as, bs, tile, c, away = AWAY) {
  for (let i = 1; i < as.length; i++) for (let j = 1; j < bs.length; j++) {
    const a0 = as[i - 1], a1 = as[i], b0 = bs[j - 1], b1 = bs[j], da = (a1 - a0) * 0.2, db = (b1 - b0) * 0.2;
    if (!da || !db) continue;
    facet(b, [f(a0, b0), f(a1, b0), f(a1, b1), f(a0, b1)], [normal(f, a0 + da * 0.1, b0 + db * 0.1, da, db, away), normal(f, a1 - da * 0.1, b0 + db * 0.1, -da, db, away), normal(f, a1 - da * 0.1, b1 - db * 0.1, -da, -db, away), normal(f, a0 + da * 0.1, b1 - db * 0.1, da, -db, away)], tile, typeof c === 'function' ? c((a0 + a1) / 2, (b0 + b1) / 2) : c);
  }
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
// Lowest and highest b of a polygon at a
function span(poly, a) {
  let lo = Infinity, hi = -Infinity;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], [m, n] = p[0] < q[0] ? [p, q] : [q, p]; if (a < m[0] - 1e-9 || a > n[0] + 1e-9) return; for (const v of n[0] - m[0] < 1e-9 ? [m[1], n[1]] : [mix(m[1], n[1], (a - m[0]) / (n[0] - m[0]))]) { lo = Math.min(lo, v); hi = Math.max(hi, v); } });
  return [lo, hi];
}
// A polygon laid on a sheet, lifted off it: cut into strips at its own corners and at every step
function lay(b, f, poly, lift, tile, c, step = 0.12, rows = 1, away = AWAY) {
  const xs = poly.map(p => p[0]), lo = Math.min(...xs), hi = Math.max(...xs), cuts = [...new Set([...xs, ...steps(lo, hi, Math.max(1, Math.ceil((hi - lo) / step)))])].sort((p, q) => p - q).filter((v, i, all) => !i || v - all[i - 1] > 1e-5);
  // More of them where the sheet turns a corner
  const my = (Math.min(...poly.map(p => p[1])) + Math.max(...poly.map(p => p[1]))) / 2;
  for (let level = 0; level < 5; level++) for (let i = cuts.length - 1; i > 0; i--) { const p = f(cuts[i - 1], my), q = f(cuts[i], my); if (Math.abs(q[2] - p[2]) > 0.045 && Math.abs(q[2] - p[2]) > Math.abs(q[0] - p[0]) * 0.5 && step < 0.2 && cuts[i] - cuts[i - 1] > 0.0004) cuts.splice(i, 0, (cuts[i] + cuts[i - 1]) / 2); }
  const lifted = (x, y) => { const p = f(x, y), n = normal(f, x, y, 0.004 * (x > (lo + hi) / 2 ? -1 : 1), 0.004 * (y > 0 ? -1 : 1), away); return [[p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n]; };
  for (let i = 1; i < cuts.length; i++) {
    const e = 1e-6, s0 = span(poly, cuts[i - 1] + e), s1 = span(poly, cuts[i] - e);
    for (let r = 0; r < rows; r++) { const q = [[cuts[i - 1], mix(...s0, r / rows)], [cuts[i], mix(...s1, r / rows)], [cuts[i], mix(...s1, (r + 1) / rows)], [cuts[i - 1], mix(...s0, (r + 1) / rows)]].map(p => lifted(...p)); facet(b, q.map(p => p[0]), q.map(p => p[1]), tile, c); }
  }
}
// A round thing laid on a sheet
const ring = (x, y, r, n = 10, flat = 1) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r * flat]; });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// Smooth line through points that never overshoots
function curve(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(!i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, u = 1 - t;
    return u * u * (1 + 2 * t) * pts[i][1] + t * u * u * h * m[i] + t * t * (3 - 2 * t) * pts[i + 1][1] - t * t * u * h * m[i + 1];
  };
}

// ---------- Shape ----------
export const wheelR = spec => spec.look.wheel || 0.315;
export const wheelX = spec => spec.wide - 0.115 - (spec.bus ? 0.1 : 0);
const shapes = new Map();
export function shape(spec) {
  if (shapes.has(spec.look) && shapes.get(spec.look).L === spec.half) return shapes.get(spec.look);
  const { half: L, wide: X, belt, roof, axle, look: k, cabin: [c0, c1, c2, c3] } = spec, R = wheelR(spec) + 0.055, HUB = wheelR(spec), eave = roof - 0.06, SILL = k.sill ?? 0.2, CHIN = SILL + 0.045;
  const back = Math.min(c3, L - k.tail[0][0] - 0.02), line = curve([...k.nose.map(([d, y]) => [d - L, y]), [c0, belt], ...(back - c0 > 0.1 ? [[back, belt]] : []), ...k.tail.map(([d, y]) => [L - d, y])]);
  const [fe, fd] = k.front || [0.72, 0.55], [re, rd] = k.back || [0.8, 0.45], mid = k.waist || 0.56, scoop = k.scoop || [0, 0];
  const plan = z => { const [e, d, q] = z < 0 ? [fe, fd, L + z] : [re, rd, L - z]; return q >= d ? X : X * (e + (1 - e) * (1 - (1 - Math.max(0, q) / d) ** 2.5) ** 0.4); };
  // How the flank bulges: tucked in at the sill, widest at the waist, leaning in towards the windows, with a fold under the shoulder
  const lean = (y, z) => {
    const v = y < mid ? 1 - (k.tuck ?? 0.045) * ((mid - y) / (mid - SILL)) ** 2 : 1 - (1 - k.shoulder) * ((y - mid) / (belt - mid)) ** 2.1, [at, deep] = scoop, q = (at - y) / 0.17;
    return q > 0 && q < 1 ? v - deep * ease(0.02, 0.5, L - Math.abs(z)) * (1 - q) ** 0.8 * Math.min(1, q * 6 + 0.35) * ease(0, 0.15, 1 - q) : v;
  };
  const half = (z, y) => plan(z) * lean(Math.min(y, belt + 0.1), z), round = k.edge ?? 0.035;
  const arch = z => Math.abs(Math.abs(z) - axle), low = z => { const d = arch(z), q = Math.min(L - Math.abs(z), 0.1) / 0.1, sill = mix(CHIN, SILL, Math.sqrt(Math.max(0, q))); return d < R ? Math.max(sill, HUB + Math.sqrt(R * R - d * d)) : sill; };
  const top = (z, x) => { const w = Math.max(0.2, half(z, line(z))), u = Math.min(1, Math.abs(x) / w), nose = z < 0 ? ease(-L, -L + 0.5, z) : ease(L, L - 0.25, z), rib = z < c0 && k.ribs ? k.ribs * nose * ease(0.7, 0.62, u) : 0; return line(z) + ((k.crown ?? 0.03) * (1 - u * u) + rib) * nose - round * u ** 7; };
  const flank = s => (z, y) => [s * half(z, y), y, z];
  const lid = (z, u) => { const x = u * half(z, line(z) - round); return [x, top(z, x), z]; };
  // How far in from an end the surface lies at x, y
  const inset = (end, x, y) => { let a = 0, b = 1.4; for (let i = 0; i < 15; i++) { const m = (a + b) / 2, z = end * (L - m); if (half(z, y) >= Math.abs(x) && y >= low2(z) && y <= top(z, x)) b = m; else a = m; } return b; };
  const low2 = z => mix(CHIN, SILL, Math.sqrt(Math.min(L - Math.abs(z), 0.1) / 0.1));
  // Nothing reaches further round the corner than WRAP
  const WRAP = 0.36, end = e => (x, y) => { const z = e * (L - WRAP), v = Math.min(y, top(z, x) - 0.004), w = half(z, v) * 0.997, u = Math.max(-w, Math.min(w, x)); return [u, v, e * (L - Math.min(WRAP, inset(e, u, v)))]; };
  // Glasshouse: s runs back along it, t from the belt up to the roof
  const w0 = X * k.shoulder - 0.02, narrow = k.boat ?? 0.05, bulge = spec.tall ? 0.01 : 0.025, bow = spec.tall ? 0.05 : 0.11, arc = k.arc ?? 0.035;
  const rail = z => eave - arc * clamp((z - mix(c1, c2, 0.4)) / ((c2 - c1) * 0.6), -1, 1) ** 2, broad = (s, t) => w0 * (1 - narrow * Math.max(0, (s - 0.45) / 0.55) ** 2) - k.tumble * t ** 1.12;
  const house = d => (s, t) => { const z = mix(mix(c0, c3, s), mix(c1, c2, s), t) - Math.sin(Math.PI * t) * bulge * (1 - 2 * s) * (Math.abs(1 - 2 * s) ** 3); return [d * broad(s, t), mix(belt - 0.012, rail(z), t), z]; };
  const screen = s => { const side = house(1); return (u, t) => { const p = side(s, t); return [p[0] * u, p[1] + (1 - u * u) * 0.035 * t * t, p[2] + (s ? 0.6 : -1) * bow * (1 - u * u)]; }; };
  const cap = (z, u) => { const s = (z - c1) / (c2 - c1), q = s * (c2 - c1) + c1, x = broad(s, 1), f = Math.max(0, 1 - s * 4) ** 2, g = Math.max(0, s * 4 - 3) ** 2; return [x * u, rail(q) + 0.06 * (1 - Math.abs(u) ** 2.6) * (1 - f * 0.42 - g * 0.42) , q - bow * (1 - u * u) * f + 0.6 * bow * (1 - u * u) * g]; };
  const out = { SILL, L, X, R, HUB, axle, back, line, half, low, arch, top, flank, lid, front: end(-1), rear: end(1), house, screen, cap, eave, w0, zAt: s => mix(c0, c3, s) };
  shapes.set(spec.look, out);
  return out;
}

// ---------- Car ----------
// fine: more pieces and more fittings, for the car being driven. open: the colour of the pillars from inside; then there is no roof and no glass
export function carMesh(spec, paint, fine = true) {
  const b = [], g = shape(spec), { L, X, R, HUB, back, SILL } = g, { belt, axle, look: k, open, cabin: [c0, c1, c2, c3] } = spec, both = f => { f(-1); f(1); }, C = T.BODY;
  const [lampsF, tailF] = [k.lamp, k.tailLamp], trim = k.trim === 'chrome' ? [T.CHROME, SILVER] : [T.MATTE, BLACK], shade = paint.map(v => v * 0.35);
  // ---------- Metal ----------
  const near = fine ? [0, 0.004, 0.014, 0.03, 0.055, 0.09, 0.14, 0.2, 0.28, 0.38, 0.5, 0.64] : [0, 0.02, 0.08, 0.2, 0.42], zs = [...near.flatMap(d => [-L + d, L - d]), ...(fine ? [...k.nose.map(p => p[0] - L), ...k.tail.map(p => L - p[0])] : []), c0, back];
  for (const s of [-1, 1]) for (const d of fine ? [0, 0.2, 0.4, 0.58, 0.74, 0.87, 0.95, 0.995, 1.005] : [0, 0.5, 0.86, 1.004]) zs.push(s * axle + d * R, s * axle - d * R);
  for (let z = -axle + R + 0.3; z < axle - R - 0.1; z += fine ? 0.3 : 0.7) zs.push(z);
  const cut = [...new Set(zs)].filter(z => Math.abs(z) <= L + 1e-9).sort((p, q) => p - q).filter((z, i, a) => !i || z - a[i - 1] > (fine ? 0.0015 : 0.012) || z === back), rows = fine ? 9 : 4, two = k.lower;
  both(s => {
    const f = g.flank(s);
    for (let i = 1; i < cut.length; i++) {
      const z0 = cut[i - 1], z1 = cut[i], ends = z => [g.low(z), Math.max(g.low(z) + 0.01, g.top(z, 9))], [l0, h0] = ends(z0 + 1e-6), [l1, h1] = ends(z1 - 1e-6), marks = [0, ...(k.scoop ? [k.scoop[0] - 0.17, k.scoop[0]] : []), two || 0].filter(Boolean);
      // v runs up the flank, with rows where the folds are
      const levels = (lo, hi) => { const a = steps(lo, hi, rows); for (const m of marks) if (m > lo + 0.02 && m < hi - 0.02) { let j = 1; for (let q = 1; q < rows; q++) if (Math.abs(a[q] - m) < Math.abs(a[j] - m)) j = q; a[j] = m; } return a; }, A = levels(l0, h0), B = levels(l1, h1);
      for (let j = 0; j < rows; j++) {
        const q = [[z0, A[j]], [z1, B[j]], [z1, B[j + 1]], [z0, A[j + 1]]], m = [(z0 + z1) / 2, (A[j] + B[j] + A[j + 1] + B[j + 1]) / 4], n = q.map(([z, y]) => { const u = mix(z, m[0], 0.05), v = mix(y, m[1], 0.05); return normal(f, u, v, (m[0] - u) * 0.3, (m[1] - v) * 0.3 || 1e-4, p => [p[0], 0, p[2] * 0.2]); });
        facet(b, q.map(p => f(...p)), n, two && m[1] < two ? T.MATTE : C, two && m[1] < two ? PLASTIC : paint);
      }
    }
    // Wheel wells and the rim of each arch
    for (const e of [-1, 1]) { const n = fine ? 14 : 8, at = (i, x, r) => { const a = Math.PI * i / n, z = e * axle + Math.cos(a) * r, y = HUB + Math.sin(a) * r; return [s * (x + (x > X - 0.2 ? g.half(z, Math.min(y, belt)) - X : 0)), y, z]; }; for (let i = 0; i < n; i++) { flat(b, [at(i, X - 0.001, R), at(i + 1, X - 0.001, R), at(i + 1, X - 0.34, R), at(i, X - 0.34, R)], T.MATTE, BLACK); if (fine || k.lower) flat(b, [at(i, X + 0.004, R), at(i + 1, X + 0.004, R), at(i + 1, X + 0.004, R + (k.lower ? 0.055 : 0.018)), at(i, X + 0.004, R + (k.lower ? 0.055 : 0.018))], k.lower ? T.MATTE : C, k.lower ? PLASTIC : paint.map(v => v * 0.8)); flat(b, [at(i, X - 0.34, R), at(i + 1, X - 0.34, R), [s * (X - 0.34), HUB - 0.1, e * axle], [s * (X - 0.34), HUB - 0.1, e * axle]], T.MATTE, BLACK); } }
  });
  crate(b, -X + 0.33, SILL - 0.02, -L + 0.14, X - 0.33, SILL + 0.2, L - 0.14, T.MATTE, BLACK);
  const us = fine ? [-1, -0.97, -0.9, -0.8, -0.66, -0.5, -0.25, 0, 0.25, 0.5, 0.66, 0.8, 0.9, 0.97, 1] : [-1, -0.92, 0, 0.92, 1], up = () => [0, 1, 0];
  sheet(b, g.lid, cut.filter(z => z <= c0 + 0.001 || Math.abs(z - c0) < 0.002), us, C, paint, p => [0, 1, p[2] * 0.2]);
  if (L - back > 0.02) sheet(b, g.lid, cut.filter(z => z >= back - 0.001), us, C, paint, p => [0, 1, p[2] * 0.2]);
  // Shoulders beside the cabin
  for (const e of [-1, 1]) sheet(b, g.lid, cut.filter(z => z >= c0 - 0.001 && z <= back + 0.001), (fine ? [0.84, 0.9, 0.97, 1] : [0.84, 0.94, 1]).map(u => u * e), C, paint, p => [0, 1, 0]);
  for (const e of [-1, 1]) { const z = e * L, w = g.half(z - e * 1e-5, 0.5), lo = g.low(z), hi = g.top(z, 0); flat(b, [[-w, lo, z], [w, lo, z], [w, hi, z], [-w, hi, z]], C, paint, [0, 0.5, 0]); }

  // ---------- Glasshouse ----------
  const win = k.win, last = win.length - 1, sides = [win[0][0] - 0.014, win[last][1] + 0.014], tw = k.glassTop ?? 0.9, bw = 0.07;
  if (open) {
    const strip = (f, s0, s1, t0, t1) => { if (s1 - s0 > 1e-4) sheet(b, f, [s0, s1], [t0, t1], T.MATTE, open, p => [p[0], 0, p[2] * 0.4]); }, straight = d => (s, t) => { const p = g.house(d)(s, t); return [p[0], mix(belt, g.eave, t), mix(mix(c0, c3, s), mix(c1, c2, s), t)]; };
    both(d => { const f = straight(d); let s = 0; for (const [p, q] of [...win, [1, 1]]) { strip(f, s, p, 0, 1); if (q > p) { strip(f, p, q, 0, bw); strip(f, p, q, tw, 1); } s = q; } });
    for (const s of [0, 1]) { const f = (u, t) => { const p = straight(1)(s, t); return [p[0] * u, p[1], p[2]]; }; for (const [a, c] of [[-1, -0.95], [0.95, 1]]) strip(f, a, c, 0, 1); strip(f, -0.95, 0.95, 0, 0.03); strip(f, -0.95, 0.95, 0.94, 1); }
  } else {
    const n = fine ? 10 : 5, ts = steps(0, 1, fine ? 5 : 3), pil = k.cap || paint;
    both(d => {
      const f = g.house(d); sheet(b, f, steps(0, 1, n), ts, C, paint, p => [p[0], 0.1, 0]);
      const tail = k.kick ?? 0.12, dlo = [[sides[0], 0.035], [sides[1] - tail * 0.35, 0.035], [sides[1], 0.035 + tail], [sides[1] - 0.012, tw + 0.025], [sides[0], tw + 0.025]];
      lay(b, f, dlo, 0.004, T.PANE, k.windowTrim === 'body' ? shade : BLACK, 0.2, 2, p => [p[0], 0.1, 0]);
      win.forEach(([p, q], i) => { const poly = i === last && last ? [[p, bw], [q - tail * 0.35, bw], [q, bw + tail], [q - 0.012, tw], [p, tw]] : box(p, bw, q, tw); lay(b, f, poly, 0.008, T.PANE, GLASS, 0.2, 2, v => [v[0], 0.1, 0]); });
      if (k.trim === 'chrome') lay(b, f, box(sides[0], 0.004, sides[1], 0.034), 0.012, T.CHROME, SILVER, 0.2, 1, p => [p[0], 0.1, 0]);
      if (k.trim === 'chrome' && fine) lay(b, f, box(sides[0], tw + 0.022, sides[1] - 0.012, tw + 0.042), 0.01, T.CHROME, SILVER, 0.2, 1, p => [p[0], 0.1, 0]);
    });
    const uu = steps(-1, 1, fine ? 8 : 4), fore = p => [0, 0.5, -1], aft = p => [0, 0.5, 1];
    sheet(b, g.screen(0), uu, ts, C, pil, fore); sheet(b, g.screen(1), uu, ts, C, paint, aft);
    lay(b, g.screen(0), [[-0.955, 0.02], [0.955, 0.02], [0.94, 0.975], [-0.94, 0.975]], 0.004, T.PANE, BLACK, 0.25, 2, fore); lay(b, g.screen(0), [[-0.93, 0.07], [0.93, 0.07], [0.915, 0.95], [-0.915, 0.95]], 0.008, T.PANE, GLASS, 0.25, 2, fore);
    const [r0, r1] = k.rearGlass || [0.08, 0.93]; lay(b, g.screen(1), [[-0.92, r0], [0.92, r0], [0.89, r1], [-0.89, r1]], 0.004, T.PANE, BLACK, 0.25, 2, aft); lay(b, g.screen(1), [[-0.88, r0 + 0.04], [0.88, r0 + 0.04], [0.85, r1 - 0.03], [-0.85, r1 - 0.03]], 0.008, T.PANE, GLASS, 0.25, 2, aft);
    if (fine) for (const t of [0.3, 0.45, 0.6, 0.75]) lay(b, g.screen(1), box(-0.8, t, 0.8, t + 0.006), 0.0095, T.MATTE, [0.2, 0.1, 0.07], 0.4, 1, aft); // heating wires
    sheet(b, g.cap, steps(c1, c2, fine ? 8 : 4), fine ? [-1, -0.96, -0.88, -0.72, -0.4, 0, 0.4, 0.72, 0.88, 0.96, 1] : [-1, -0.9, -0.6, 0, 0.6, 0.9, 1], C, pil, up);
    // A strip in the shadow at the foot of the windscreen, and the wipers resting on it
    const foot = (u, t) => { const p = g.screen(0)(u, 0); return [p[0], g.top(Math.min(c0, p[2] - t), p[0]) + 0.006, p[2] - t]; }; sheet(b, foot, steps(-0.95, 0.95, 6), [0, 0.05], T.MATTE, BLACK, up);
    if (fine) for (const [u0, u1] of [[-0.6, 0.12], [0.02, 0.74]]) lay(b, g.screen(0), [[u0, 0.045], [u1, 0.075], [u1, 0.09], [u0, 0.07]], 0.02, T.MATTE, BLACK, 0.3, 1, fore);
  }

  // ---------- Flanks ----------
  const wall = p => [p[0], 0, 0], on = (poly, lift, tile, c, step = 0.3) => both(s => lay(b, g.flank(s), poly, lift, tile, c, step, fine ? Math.max(2, Math.ceil((Math.max(...poly.map(p => p[1])) - Math.min(...poly.map(p => p[1]))) / 0.06)) : 2, wall));
  const doors = [g.zAt(win[0][0]) + (k.doorAhead ?? -0.02)];
  if (k.doors) { win.forEach((w, i) => { if (i < k.doors / 2 - 1) doors.push(g.zAt((w[1] + win[i + 1][0]) / 2)); }); doors.push(k.doors === 4 ? g.zAt(Math.min(0.93, win[Math.min(1, last)][1] + 0.02)) : g.zAt(win[0][1] + 0.03)); }
  const foot = z => Math.max(g.low(z), g.arch(z) < R + 0.05 ? HUB + Math.sqrt(Math.max(0, (R + 0.05) ** 2 - g.arch(z) ** 2)) : SILL + 0.07), seam = shade.map(v => v * 0.5);
  doors.forEach((z, i) => { const y = foot(z), r = i && foot(z) > SILL + 0.1 ? 0.1 : 0; on([[z - 0.006, y], [z + 0.006, y], [z + 0.006 + r * 0.3, belt - 0.02], [z - 0.006 + r * 0.3, belt - 0.02]], 0.007, T.MATTE, seam); });
  if (k.doors && fine) on(box(doors[0], SILL + 0.062, Math.min(doors.at(-1), axle - R - 0.05), SILL + 0.07), 0.007, T.MATTE, seam, 0.5);
  if (k.moulding) on(box(-axle + R + 0.05, k.moulding[0], axle - R - 0.05, k.moulding[1]), 0.016, trim[0], k.trim === 'chrome' ? SILVER : PLASTIC, 0.5);
  if (!k.lower) on(box(-axle + R + 0.02, SILL + 0.005, axle - R - 0.02, SILL + 0.055), 0.006, T.MATTE, BLACK, 0.5);
  if (k.vent) on([[-axle + R + 0.05, 0.62], [-axle + R + 0.2, 0.64], [-axle + R + 0.2, 0.67], [-axle + R + 0.05, 0.68]], 0.006, T.CHROME, SILVER);
  if (!spec.bus) doors.slice(1).forEach((z, i) => both(s => { if (k.hidden && i) return; const y = k.handle ?? belt - 0.13, p = g.flank(s)(z - 0.12, y); lump(b, [p[0] + s * 0.018, y, z - 0.12], [0.014, 0.014, 0.085], k.handles === 'black' ? T.MATTE : k.handles === 'chrome' ? T.CHROME : C, k.handles === 'black' ? PLASTIC : k.handles === 'chrome' ? SILVER : paint, fine ? 8 : 4, 0.7); }));
  both(s => {
    const z = c0 + (k.mirrorAt ?? 0.42), w = g.w0 - 0.01, y = belt + 0.085, m = k.mirror === 'black' ? [T.MATTE, PLASTIC] : [C, k.mirror === 'cap' ? BLACK : paint];
    if (spec.bus) { for (const h of [2.9, 2.2]) lump(b, [s * (X + 0.13), h, -L - 0.05], [0.08, 0.26, 0.06], T.MATTE, BLACK, 6); return; }
    lump(b, [s * (w + 0.1), y, z], [0.1, 0.065, 0.06], ...m, fine ? 10 : 6, 0.62); crate(b, Math.min(s * (w - 0.02), s * (w + 0.05)), belt - 0.012, z - 0.03, Math.max(s * (w - 0.02), s * (w + 0.05)), belt + 0.05, z + 0.02, T.MATTE, BLACK);
    flat(b, [[s * (w + 0.02), y - 0.045, z + 0.056], [s * (w + 0.18), y - 0.045, z + 0.056], [s * (w + 0.18), y + 0.045, z + 0.056], [s * (w + 0.02), y + 0.045, z + 0.056]], T.CHROME, [0.7, 0.76, 0.82], [0, 0, 0]);
  });
  if (fine) { const z = axle - 0.02, p = g.flank(1); lay(b, p, ring(z, HUB + R + 0.12, 0.075, 12), 0.002, T.MATTE, seam, 0.05, 1, wall); lay(b, p, ring(z, HUB + R + 0.12, 0.069, 12), 0.0035, C, paint, 0.05, 1, wall); }

  // ---------- Front and back ----------
  const faces = { front: [g.front, p => [p[0] * 0.3, 0, -1]], rear: [g.rear, p => [p[0] * 0.3, 0, 1]] };
  // Polygons are given with x as a share of the width of the car; those that belong to a side are drawn on both
  const scale = poly => poly.map(([x, y]) => [x * X, y]), tallOf = poly => Math.max(...poly.map(p => p[1])) - Math.min(...poly.map(p => p[1])), put = (end, poly, lift, tile, c, step = 0.09, r = Math.ceil(tallOf(poly) / (fine ? 0.045 : 0.12))) => lay(b, faces[end][0], scale(poly), lift, tile, c, fine ? step : step * 2.5, r, faces[end][1]);
  const pair = (end, poly, lift, tile, c, step) => { for (const s of [1, -1]) put(end, poly.map(([x, y]) => [x * s, y]), lift, tile, c, step); };
  const rimmed = (end, poly, w, lift, frame, fill, two = false) => { const cx = two ? poly.reduce((n, p) => n + p[0], 0) / poly.length : 0, cy = poly.reduce((n, p) => n + p[1], 0) / poly.length, hx = Math.max(...poly.map(p => Math.abs(p[0] - cx))) * X, hy = Math.max(...poly.map(p => Math.abs(p[1] - cy))), small = poly.map(([x, y]) => [cx + (x - cx) * (1 - w / hx), cy + (y - cy) * (1 - w / hy)]), go = two ? pair : put; go(end, poly, lift, ...frame); go(end, small, lift + 0.003, ...fill); return small; };
  const wide = (poly, y) => span(poly.map(([x, v]) => [v, x]), y);
  const bars = (end, poly, n, thick, lift, tile, c) => { const ys = poly.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys); for (let i = 0; i < n; i++) { const y = mix(lo, hi, (i + 0.5) / n), [p, q] = wide(poly, y), [u, v] = wide(poly, y + thick); if (q - p > 0.03 && Number.isFinite(u)) put(end, [[p, y], [q, y], [v, y + thick], [u, y + thick]], lift, tile, c, 0.2); } };
  const G = k.grille;
  if (k.bumper === 'black') for (const e of [-1, 1]) band(b, g, e, k.bumperAt || [0.34, 0.5], k.bumperOut ?? 0.055, T.MATTE, PLASTIC, k.bumperStrip && [T.CHROME, SILVER]);
  if (G) {
    const inside = rimmed('front', G.poly, G.frame ?? 0.014, 0.004, G.rim === 'chrome' ? [T.CHROME, SILVER] : [T.PANE, BLACK], [T.MATTE, BLACK]);
    if (!fine) bars('front', inside, 3, 0.012, 0.013, T.MATTE, [0.2, 0.2, 0.21]);
    else if (G.style === 'slats') bars('front', inside, G.n || 5, 0.009, 0.013, G.tone === 'black' ? T.MATTE : T.CHROME, G.tone === 'black' ? [0.16, 0.16, 0.17] : SILVER);
    if (fine && G.style === 'mesh') { bars('front', inside, G.n || 7, 0.007, 0.01, T.MATTE, [0.15, 0.15, 0.16]); if (fine) for (let x = -0.6; x < 0.61; x += 0.045) { const ys = span(inside, x); if (ys[1] - ys[0] > 0.02 && ys[0] < 9) put('front', box(x, ys[0], x + 0.007, ys[1]), 0.011, T.MATTE, [0.15, 0.15, 0.16], 1); } }
    if (fine && G.style === 'dots') for (let y = 0; y < (G.n || 4); y++) { const ys = inside.map(p => p[1]), v = mix(Math.min(...ys), Math.max(...ys), (y + 0.5) / (G.n || 4)), [p, q] = wide(inside, v); for (let x = p + 0.03 + y % 2 * 0.03; x < q - 0.015; x += fine ? 0.06 : 0.12) put('front', [[x - 0.015, v - 0.005], [x + 0.015, v - 0.005], [x + 0.015, v + 0.006], [x - 0.015, v + 0.006]], 0.012, T.CHROME, SILVER, 1); }
    if (fine && G.style === 'upright') for (let x = -0.4; x < 0.41; x += 0.036) { const ys = span(inside, x); if (ys[1] - ys[0] > 0.02 && ys[0] < 9) put('front', box(x, ys[0], x + 0.012, ys[1]), 0.012, T.CHROME, SILVER, 1); }
    if (G.bar) for (const y of [].concat(G.bar)) { const [p, q] = wide(inside, y); put('front', box(p, y - 0.012, q, y + 0.014), 0.018, T.CHROME, SILVER, 0.1); }
  }
  for (const q of k.intakes || []) { const go = q.pair ? pair : put; go('front', q.poly, 0.004, T.MATTE, BLACK, 0.12); if (!q.pair && fine) bars('front', q.poly, q.n || 3, 0.008, 0.009, T.MATTE, [0.15, 0.15, 0.16]); if (q.chrome) go('front', q.chrome, 0.01, T.CHROME, SILVER); }
  for (const q of k.strips || []) (q.pair ? pair : put)(q.end || 'front', q.poly, q.lift ?? 0.008, q.tile === 'black' ? T.PANE : q.tile === 'plastic' ? T.MATTE : q.tile === 'paint' ? C : T.CHROME, q.tile === 'black' ? BLACK : q.tile === 'plastic' ? PLASTIC : q.tile === 'paint' ? paint : SILVER);
  if (lampsF) {
    rimmed('front', lampsF.poly, 0.008, 0.005, [T.PANE, BLACK], lampsF.dark ? [T.PANE, [0.1, 0.105, 0.115]] : [T.CHROME, [0.62, 0.65, 0.68]], true);
    for (const [x, y, r] of lampsF.eyes || []) { if (fine) pair('front', ring(x, y, r / X, 10, X).map(([u, v]) => [u, v]), 0.012, T.CHROME, SILVER, 0.03); pair('front', ring(x, y, r * 0.72 / X, 10, X), 0.015, T.PANE, lampsF.dark ? [0.2, 0.24, 0.28] : CLEAR, 0.03); }
    if (lampsF.amber) pair('front', lampsF.amber, 0.012, T.PANE, AMBER);
    if (lampsF.drl) for (const poly of lampsF.drl) pair('front', poly, 0.016, T.GLOW, [0.9, 0.95, 1]);
  }
  for (const [x, y, r] of k.fogs || []) { pair('front', ring(x, y, (r + 0.012) / X, 10, X), 0.007, T.MATTE, BLACK, 0.04); pair('front', ring(x, y, r / X, 10, X), 0.012, T.CHROME, CLEAR, 0.04); }
  if (tailF) {
    pair('rear', tailF.poly, 0.006, T.PANE, tailF.smoke ? [0.2, 0.012, 0.012] : RED);
    if (tailF.poly2) pair('rear', tailF.poly2, 0.006, T.PANE, tailF.smoke ? [0.2, 0.012, 0.012] : RED);
    if (tailF.amber) pair('rear', tailF.amber, 0.01, T.PANE, AMBER);
    if (tailF.white) pair('rear', tailF.white, 0.01, T.PANE, CLEAR);
    if (tailF.link) put('rear', tailF.link, 0.006, T.PANE, tailF.linkTone === 'chrome' ? SILVER : [0.2, 0.012, 0.012]);
    for (const poly of tailF.lines || []) pair('rear', poly, 0.011, T.PANE, [0.85, 0.06, 0.05]);
  }
  // Seams of bonnet, boot and bumpers
  const tidy = (end, poly) => put(end, poly, 0.007, T.MATTE, seam, 0.1);
  if (k.bonnet && fine) { const [x, y] = k.bonnet; tidy('front', [[-x, y], [0, y + 0.006], [x, y], [x, y + 0.006], [0, y + 0.012], [-x, y + 0.006]]); both(s => sheet(b, (z, u) => { const p = g.lid(z, s * u); return [p[0], p[1] + 0.004, p[2]]; }, steps(-L + (k.bonnetFrom ?? 0.35), c0 - 0.02, 8), [0.905, 0.914], T.MATTE, seam, up)); }
  if (k.boot && fine) { const [x, y0, y1] = k.boot; tidy('rear', box(-x, y0, x, y0 + 0.006)); pair('rear', box(x - 0.004, y0, x + 0.004, y1), 0.0022, T.MATTE, seam); if (back < L - 0.3) both(s => sheet(b, (z, u) => { const p = g.lid(z, s * u); return [p[0], p[1] + 0.004, p[2]]; }, steps(back + 0.02, L - 0.12, 4), [0.9, 0.91], T.MATTE, seam, up)); }
  if (k.diffuser) put('rear', k.diffuser, 0.005, T.MATTE, PLASTIC, 0.15);
  // Number plates, badge and the name on the lid
  const plate = (end, y, h = 0.055) => { const e = end === 'front' ? -1 : 1, z0 = faces[end][0](0, y - h)[2] + e * (k.bumper === 'black' && y < 0.55 ? (k.bumperOut ?? 0.055) + 0.012 : 0.014), z1 = faces[end][0](0, y + h)[2] + e * (k.bumper === 'black' && y < 0.55 ? (k.bumperOut ?? 0.055) + 0.012 : 0.014), z = e > 0 ? Math.max(z0, z1) : Math.min(z0, z1), w = 0.26 * -e; const p = [[w * -1, y - h, z], [w, y - h, z], [w, y + h, z], [w * -1, y + h, z]]; for (const [i, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) b.push(...p[i], u, v, T.PLATE, 0.95, 0.95, 0.95, 1); };
  if (!open) { plate('front', k.plateF ?? 0.4); plate('rear', k.plateR ?? 0.62); }
  if (k.badge) { const [y, y2, r = 0.045] = k.badge; for (const [end, v] of [['front', y], ['rear', y2]]) if (v) { put(end, ring(0, v, r / X, 12, X), 0.02, T.CHROME, SILVER, 0.03); put(end, ring(0, v, r * 0.72 / X, 12, X), 0.022, T.PANE, k.badgeTone || BLACK, 0.03); put(end, [[-0.4 * r / X, v - 0.35 * r], [0.4 * r / X, v - 0.35 * r], [0, v + 0.5 * r]], 0.024, T.CHROME, SILVER, 0.03); } }
  if (fine && !open && spec.brand && k.words) for (const [text, x, y] of [[spec.name.split(' ')[0], -k.words[0], k.words[1]], [spec.name.split(' ')[1], k.words[0] - 0.1, k.words[1]]]) { const px = 0.0048 / X, x0 = x - (x < 0 ? 0 : textWidth(text) * px * 0.5); eachRun(text, (col, row, n) => put('rear', box(x0 + col * px, y + (6 - row) * 0.0048, x0 + (col + n) * px, y + (7 - row) * 0.0048), 0.008, T.CHROME, SILVER, 1)); }
  for (const x of k.pipes || []) { lathePipe(b, x * X, SILL + 0.06, L - 0.06, 0.032); }

  // ---------- Extras ----------
  if (!open) {
    const high = (z, u) => g.cap(z, u);
    if (k.rack) both(s => { for (let i = 0; i < 8; i++) { const p = high(mix(c1 + 0.15, c2 - 0.12, i / 8), s * 0.9), q = high(mix(c1 + 0.15, c2 - 0.12, (i + 1) / 8), s * 0.9), r = (v, x, y) => [v[0] + x, v[1] + y, v[2]]; flat(b, [r(p, 0.02, 0.05), r(q, 0.02, 0.05), r(q, -0.02, 0.05), r(p, -0.02, 0.05)], T.CHROME, SILVER); flat(b, [r(p, s * 0.02, 0.02), r(q, s * 0.02, 0.02), r(q, s * 0.02, 0.05), r(p, s * 0.02, 0.05)], T.CHROME, SILVER); if (!i || i === 7) crate(b, p[0] - 0.02, p[1] - 0.01, p[2], p[0] + 0.02, p[1] + 0.05, p[2] + 0.08, T.CHROME, SILVER); } });
    if (k.spoiler === 'roof') { const f = (u, t) => { const p = high(c2 - 0.02, u); return [p[0] * (1 - t * 0.06), p[1] + 0.012 - t * 0.02, p[2] + t * 0.2]; }; sheet(b, f, steps(-0.92, 0.92, 6), [0, 1], C, paint, up); sheet(b, (u, t) => { const p = f(u, 1); return [p[0], p[1] - t * 0.03, p[2] - t * 0.05]; }, steps(-0.92, 0.92, 6), [0, 1], T.MATTE, BLACK, () => [0, 0, 1]); }
    if (k.spoiler === 'lip') { const f = (u, t) => { const p = g.lid(L - 0.2 + t * 0.12, u * 0.86); return [p[0], p[1] + 0.004 + t * t * 0.045, p[2]]; }; sheet(b, f, steps(-1, 1, 8), steps(0, 1, 3), C, paint, up); sheet(b, (u, t) => { const p = f(u, 1), q = g.lid(L - 0.06, u * 0.86); return p.map((v, i) => mix(v, q[i], t)); }, steps(-1, 1, 8), [0, 1], C, paint, () => [0, 0, 1]); }
    const p = high(c2 - 0.16, 0);
    if (k.aerial === 'fin') { const f = (t, s) => [s * 0.022 * (1 - t), p[1] - 0.005 + 0.06 * Math.sin(t * 2.4), p[2] - 0.08 + t * 0.16]; for (const s of [-1, 1]) sheet(b, (t, q) => { const v = f(t, s); return [v[0], mix(p[1] - 0.01, v[1], q), v[2]]; }, steps(0, 1, 4), [0, 1], C, k.cap || paint, () => [s, 0, 0]); }
    else if (!spec.tall) { const z = c1 + 0.12, q = high(z, 0); flat(b, [[-0.003, q[1], z], [0.003, q[1], z], [0.003, q[1] + 0.3, z + 0.22], [-0.003, q[1] + 0.3, z + 0.22]], T.MATTE, BLACK); }
    if (spec.bus) for (const z of [-2, 2.4]) crate(b, -0.8, spec.roof - 0.03, z, 0.8, spec.roof + 0.14, z + 1.6, T.MATTE, [0.8, 0.8, 0.8]);
    if (k.sign) { const q = high(c1 + 0.1, 0); crate(b, -0.5, q[1] - 0.02, q[2], 0.5, q[1] + 0.16, q[2] + 0.12, T.MATTE, [0.12, 0.3, 0.6]); }
  }
  return b;
}
function lathePipe(b, x, y, z, r) { const n = 10; for (let i = 0; i < n; i++) { const p = (j, q, d) => { const a = j / n * 2 * Math.PI; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + d]; }; flat(b, [p(i, r, 0), p(i + 1, r, 0), p(i + 1, r, 0.09), p(i, r, 0.09)], T.CHROME, SILVER, [x, y, z]); flat(b, [p(i, 0, 0.05), p(i, r, 0.09), p(i + 1, r, 0.09), p(i + 1, 0, 0.05)], T.MATTE, BLACK, [x, y, z - 1]); } }
// Bumper that stands off the body, from one wheel arch round to the other
function band(b, g, e, [y0, y1], out, tile, c, strip) {
  const { L } = g, far = L - g.axle - g.R - 0.02, m = (y0 + y1) / 2, pts = [];
  for (const d of [0, 0.02, 0.06, 0.12, 0.2, 0.32, 0.6].filter(d => d < far).concat(far)) pts.push([g.half(e * (L - d), m), e * (L - d)]);
  const path = [...pts.map(([x, z]) => [-x, z]).reverse(), ...pts], norm = path.map((p, i) => { const a = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, n = [(q[1] - a[1]) / l, -(q[0] - a[0]) / l]; return n[0] * p[0] + n[1] * p[1] < 0 ? [-n[0], -n[1]] : n; });
  const at = (i, y, o) => [path[i][0] + norm[i][0] * o, y, path[i][1] + norm[i][1] * o], N = (i, up) => unit([norm[i][0], up, norm[i][1]]), ring = [[y0, -0.02, -1], [y0 + 0.02, out, -0.3], [y1 - 0.02, out, 0.3], [y1, out - 0.018, 0.9], [y1, -0.02, 1]];
  for (let i = 1; i < path.length; i++) for (let j = 1; j < ring.length; j++) { const p = ring[j - 1], q = ring[j]; facet(b, [at(i - 1, p[0], p[1]), at(i, p[0], p[1]), at(i, q[0], q[1]), at(i - 1, q[0], q[1])], [N(i - 1, p[2]), N(i, p[2]), N(i, q[2]), N(i - 1, q[2])], tile, c); }
  if (strip) for (let i = 1; i < path.length; i++) facet(b, [at(i - 1, y1 - 0.055, out + 0.004), at(i, y1 - 0.055, out + 0.004), at(i, y1 - 0.03, out + 0.004), at(i - 1, y1 - 0.03, out + 0.004)], [N(i - 1, 0), N(i, 0), N(i, 0), N(i - 1, 0)], ...strip);
}

// ---------- Lamps that are lit ----------
// Triangles in the axes of the car, without colour: { tail, brake, left, right, reverse, head }
const kits = new Map();
export const keepKit = (spec, kit) => kits.set(spec.look, kit); // made elsewhere
export function lampKit(spec) {
  if (kits.has(spec.look)) return kits.get(spec.look);
  const g = shape(spec), { X } = g, k = spec.look, H = k.lamp || {}, B = k.tailLamp || {}, front = p => [p[0] * 0.3, 0, -1], back = p => [p[0] * 0.3, 0, 1];
  const make = (f, away, polys, sides = [1, -1]) => { const b = []; for (const poly of polys.filter(Boolean)) for (const s of sides) lay(b, f, poly.map(([x, y]) => [x * s * X, y]), 0.02, T.GLOW, [1, 1, 1], 0.12, 1, away); const o = []; for (let i = 0; i < b.length; i += 10) o.push([b[i], b[i + 1], b[i + 2]]); return o; };
  const xs = p => p.map(q => q[0]), inner = p => { const m = (Math.min(...xs(p)) + Math.max(...xs(p))) / 2, ys = p.map(q => q[1]), c = (Math.min(...ys) + Math.max(...ys)) / 2; return p.map(([x, y]) => [m + (x - m) * 0.9, c + (y - c) * 0.84]); };
  const wink = B.amber || B.wink || (B.poly && inner(B.poly).map(([x, y]) => [Math.max(x, 0.78), y])), fore = H.amber || H.wink || (H.poly && inner(H.poly).map(([x, y]) => [Math.max(x, 0.84), y]));
  const eyes = (H.eyes || []).map(([x, y, r]) => ring(x, y, r * 1.05 / X, 10, X)), third = k.third || null;
  const out = { tail: make(g.rear, back, B.lines || [B.poly && inner(B.poly)]), brake: [...make(g.rear, back, [B.poly && inner(B.poly), B.poly2 && inner(B.poly2)]), ...(third ? make(g.rear, back, [third], [1]) : [])], reverse: make(g.rear, back, [B.white || B.back]), head: make(g.front, front, eyes.length ? eyes : [H.poly && inner(H.poly)]) };
  for (const [name, s] of [['left', -1], ['right', 1]]) out[name] = [...make(g.rear, back, [wink], [s]), ...make(g.front, front, [fore], [s])];
  kits.set(spec.look, out);
  return out;
}

// ---------- Wheels ----------
// spokes: [count, width at the hub, width at the rim, how many together, twist]
export const RIMS = {
  steel: { tone: [0.42, 0.43, 0.45], holes: 8, cap: [T.CHROME, SILVER] },
  cover: { tone: [0.62, 0.64, 0.67], spokes: [9, 0.05, 0.066, 1, 0.05], cap: [T.MATTE, [0.5, 0.52, 0.55]] },
  five: { tone: [0.72, 0.74, 0.77], spokes: [5, 0.034, 0.03, 2, 0.17], cap: [T.MATTE, [0.4, 0.41, 0.43]] },
  turbine: { tone: [0.78, 0.8, 0.83], spokes: [10, 0.03, 0.036, 1, 0.16], cap: [T.CHROME, SILVER] },
  aero: { tone: [0.66, 0.68, 0.71], spokes: [5, 0.09, 0.115, 1, 0.12], cap: [T.MATTE, [0.2, 0.2, 0.22]] },
  black: { tone: [0.075, 0.075, 0.085], spokes: [5, 0.036, 0.032, 2, 0.14], cap: [T.MATTE, [0.5, 0.05, 0.05]], gloss: true },
  slim: { tone: [0.8, 0.82, 0.85], spokes: [5, 0.026, 0.024, 3, 0.15], cap: [T.CHROME, SILVER] },
};
export function wheel(b, x, y, z, rim = 'steel', r = 0.315, side = 1, fine = true) {
  const { tone, spokes, holes, cap, gloss } = RIMS[rim], w = 0.1, q = r * 0.69, n = fine ? 26 : 10, s = side, at = (a, d, v) => [x + s * d, y + Math.sin(a) * v, z + Math.cos(a) * v], metal = gloss ? T.BODY : T.CHROME, N = [s, 0, 0];
  lathe(b, x, y, z, (fine ? [[-w, q], [-w - 0.004, r - 0.045], [-w + 0.022, r - 0.008], [-w + 0.05, r], [w - 0.05, r], [w - 0.022, r - 0.008], [w + 0.004, r - 0.045], [w, q]] : [[-w, r - 0.03], [-w + 0.04, r], [w - 0.03, r], [w, q]]).map(([o, v]) => [s * o, v]), n, T.MATTE, [0.045, 0.045, 0.05]);
  if (fine) lathe(b, x, y, z, [[s * (w + 0.004), q + 0.004], [s * (w - 0.006), q - 0.014], [s * 0.0, q - 0.022], [s * -0.03, 0.02]], n, T.MATTE, tone.map(v => v * 0.35)); // barrel
  const disc = (v, d, tile, c, m = 14) => { for (let i = 0; i < m; i++) { const a = i / m * 2 * Math.PI, e = (i + 1) / m * 2 * Math.PI; facet(b, [at(a, d, 0), at(a, d, v), at(e, d, v), at(e, d, 0)], [N, N, N, N], tile, c); } };
  lathe(b, x, y, z, [[s * (w + 0.006), q + 0.003], [s * (w + 0.004), q - 0.016]], n, metal, tone);
  if (fine) disc(r * 0.45, 0.02, T.CHROME, [0.4, 0.4, 0.42], 18);
  const plate = (a, r0, r1, h0, h1, d0, d1) => { const u = (v, e, d) => { const c = Math.cos(a), k = Math.sin(a); return [x + s * d, y + k * v + c * e, z + c * v - k * e]; }, tilt = e => unit([s, Math.cos(a) * e * 0.35, -Math.sin(a) * e * 0.35]); facet(b, [u(r0, -h0, d0), u(r1, -h1, d1), u(r1, h1, d1), u(r0, h0, d0)], [tilt(-1), tilt(-1), tilt(1), tilt(1)], metal, tone); for (const e of [-1, 1]) facet(b, [u(r0, e * h0, d0), u(r1, e * h1, d1), u(r1, e * h1, d1 - 0.04), u(r0, e * h0, d0 - 0.04)], [0, 0, 0, 0].map(() => [0, Math.cos(a) * e, -Math.sin(a) * e]), T.MATTE, tone.map(v => v * 0.45)); };
  if (!fine) {
    disc(q, w - 0.012, metal, tone.map(v => v * (spokes ? 0.3 : 0.8)), 10);
    if (spokes) for (let i = 0; i < spokes[0]; i++) { const a = i / spokes[0] * 2 * Math.PI, e = 0.55 * Math.PI / spokes[0]; facet(b, [at(a - e, w - 0.008, 0.03), at(a + e, w - 0.008, 0.03), at(a + e, w - 0.005, q - 0.01), at(a - e, w - 0.005, q - 0.01)], [N, N, N, N], metal, tone); }
  }
  else if (spokes) { const [count, h0, h1, group, fan] = spokes; for (let i = 0; i < count; i++) for (let j = 0; j < group; j++) plate(i / count * 2 * Math.PI + (group > 1 ? (j - (group - 1) / 2) * fan * 1.5 : 0), 0.035, q - 0.006, h0 / 2 * r / 0.315, h1 / 2 * r / 0.315, w - 0.02, w - 0.004); disc(0.062, w - 0.014, metal, tone, 10); }
  if (holes && fine) { lathe(b, x, y, z, [[s * (w - 0.004), q - 0.01], [s * (w - 0.035), q * 0.78], [s * (w - 0.028), q * 0.5], [s * (w - 0.012), q * 0.34], [s * (w - 0.012), 0]], n, T.MATTE, tone); for (let i = 0; i < holes; i++) { const a = i / holes * 2 * Math.PI, e = 0.13; facet(b, [at(a - e, w - 0.026, q * 0.66), at(a + e, w - 0.026, q * 0.66), at(a + e, w - 0.029, q * 0.79), at(a - e, w - 0.029, q * 0.79)], [N, N, N, N], T.MATTE, BLACK); } }
  disc(holes ? 0.045 : 0.03, w - 0.006, ...cap, 10);
  return b;
}
