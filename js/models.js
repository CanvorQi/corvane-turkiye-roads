// Geometry: basic shapes.
import { T } from './textures.js';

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
