// All textures are generated in code: 32x32 tiles, row 0 at the bottom.
import { makeRng } from './rng.js';

export const TILE = 32;
export const T = Object.fromEntries([
  'WHITE', 'GLOW', 'ASPHALT', 'WORN', 'PAINT', 'SOIL', 'LEAF', 'FLATS', 'HOUSE', 'ROOF', 'STONE', 'BARK',
  'GLASS', 'GRILLE', 'PLATE', 'WOOD', 'METAL', 'CLOTH', 'SKIN', 'VENT', 'REFLEX', 'PAVE', 'SHOP', 'OFFICE', 'BRICKS',
  'BODY', 'PANE', 'CHROME', 'MATTE', // surfaces of cars, shaded by their normals: uv carries the normal
].map((name, k) => [name, k]));

const GLOW = 0, LIT = 128, MATTE = 255;

export function makeTextures() {
  const rng = makeRng(42), out = new Uint8Array(Object.keys(T).length * TILE * TILE * 4);
  const put = (tile, fn) => {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const [r, g, b, a = MATTE] = fn(x, y), o = (tile * TILE * TILE + y * TILE + x) * 4;
      [r, g, b].forEach((v, i) => { out[o + i] = Math.max(0, Math.min(255, v)); });
      out[o + 3] = a;
    }
  };
  const grey = (v, n = 0) => { const k = v + (rng() - 0.5) * n; return [k, k, k]; };

  put(T.WHITE, () => [255, 255, 255]);
  put(T.GLOW, () => [255, 255, 255, GLOW]);
  put(T.REFLEX, () => [255, 255, 255]); // sign faces: the shader sends headlights straight back

  // ---------- Ground ----------
  put(T.ASPHALT, () => { const k = 92 + (rng() - 0.5) * 16; return [k, k, k + 3]; });
  // Old surface: patches, cracks filled with tar, stones showing through
  const patch = (x, y) => (x > 3 && x < 14 && y > 5 && y < 19) || (x > 18 && x < 27 && y > 17 && y < 29);
  put(T.WORN, (x, y) => {
    const crack = Math.abs((x + Math.round(Math.sin(y * 0.55) * 3)) % 16 - 8) < 0.7 || Math.abs((y + Math.round(Math.sin(x * 0.7) * 2)) % 21 - 10) < 0.6;
    if (patch(x, y)) return grey(74, 10);
    return crack ? grey(58, 8) : rng() < 0.12 ? grey(142, 20) : grey(116, 18);
  });
  put(T.PAINT, () => (rng() < 0.12 ? grey(180, 30) : grey(236, 12)));
  put(T.SOIL, () => grey(222, 50));
  put(T.LEAF, () => grey(190, 110));
  put(T.BARK, x => grey(x % 5 ? 200 : 150, 30));
  put(T.STONE, (x, y) => (y % 8 === 0 || (x + (y >> 3) % 2 * 4) % 8 === 0 ? grey(170, 8) : grey(224, 20)));

  // ---------- Buildings ----------
  const lit = Array.from({ length: 16 }, () => rng() < 0.4);
  // Flats: two floors of windows and balconies, 8 m wide
  put(T.FLATS, (x, y) => {
    const wx = x % 16, wy = y % 16, on = lit[(x >> 4) + 2 * (y >> 4)] ? LIT : MATTE;
    if (wy < 1) return grey(200, 6);
    if (x >= 16 && wy < 7 && wx > 1 && wx < 14) return wy === 6 ? grey(150) : wx % 2 ? grey(226) : grey(188);   // balcony
    if (x >= 16 && wx > 2 && wx < 13 && wy < 14) return wx === 7 ? grey(240) : [70, 82, 96, on];
    if (x < 16 && wx > 4 && wx < 11 && wy > 4 && wy < 13) return wx === 5 || wx === 10 || wy === 5 ? grey(240) : [74, 90, 106, on];
    return grey(244, 10);
  });
  put(T.HOUSE, (x, y) => {
    if (x > 13 && x < 19 && y < 20) return x === 17 && y === 9 ? [230, 200, 90] : [104, 70, 46];
    const w = (x > 3 && x < 10) || (x > 22 && x < 29);
    if (w && y > 9 && y < 21) return x === 4 || x === 9 || x === 23 || x === 28 || y === 10 || y === 20 ? grey(236) : [78, 96, 112, LIT];
    return y < 4 ? grey(186, 12) : grey(244, 12);
  });
  // Pavement: grey blocks with a row of red ones along the kerb
  put(T.PAVE, (x, y) => { const joint = y % 8 === 0 || (x + (y >> 3) % 2 * 4) % 8 === 0, k = (joint ? 150 : 196) + (rng() - 0.5) * 18; return x < 5 && !joint ? [k * 0.92, k * 0.66, k * 0.56] : [k, k * 0.98, k * 0.94]; });
  // Ground floor with a shop: glass, frames, a door, and a sill below
  put(T.SHOP, (x, y) => (y > 28 ? grey(214, 6) : y < 3 ? grey(110, 10) : x % 16 < 1 || y === 22 ? grey(70) : x > 12 && x < 18 && y < 21 ? (x === 13 || x === 17 || y === 20 ? grey(96) : [44, 54, 62, LIT]) : [58 + y * 2, 72 + y * 2, 84 + y * 2, LIT]));
  // Offices: bands of glass
  put(T.OFFICE, (x, y) => { const wy = y % 16; return wy < 5 ? grey(214, 8) : x % 8 === 0 || wy === 5 ? grey(150) : [66 + wy * 5, 88 + wy * 5, 106 + wy * 5, lit[(x >> 4) + 2 * (y >> 4)] ? LIT : MATTE]; });
  // Bare concrete blocks: the side walls that no window looks out of
  put(T.BRICKS, (x, y) => (y % 16 < 1 ? grey(206, 6) : grey(232, 16)));
  for (const t of [T.BODY, T.PANE, T.CHROME, T.MATTE]) put(t, () => [255, 255, 255]);
  // Clay tiles
  put(T.ROOF, (x, y) => { const k = (y % 5 === 0 ? 118 : x % 4 === 0 ? 150 : 186) + (rng() - 0.5) * 30; return [k, k * 0.5, k * 0.34]; });

  // ---------- Cars ----------
  put(T.GLASS, (x, y) => {
    const d = (x + y * 0.8) % 40, k = y * 0.7;
    return d > 17 && d < 23 || d > 25 && d < 27 ? [92 + k, 112 + k, 128 + k] : [26 + k, 32 + k, 42 + k];
  });
  put(T.GRILLE, (x, y) => (y % 6 < 2 ? [150, 150, 152] : [24, 24, 28]));
  // Blue strip and dark characters, readable as nothing in particular
  put(T.PLATE, (x, y) => {
    if (x < 4) return [30, 70, 180];
    return y > 6 && y < 25 && x > 6 && x < 30 && x % 5 !== 1 && (x * 3 + (y >> 2) * 5) % 7 < 5 ? [30, 30, 34] : [244, 244, 240];
  });

  // ---------- Inside the cars ----------
  put(T.WOOD, (x, y) => { const k = 0.72 + 0.2 * Math.sin(y * 1.1 + Math.sin(x * 0.22) * 2.4) + 0.1 * Math.sin(y * 3.1 + x * 0.12) + (rng() - 0.5) * 0.1; return [168 * k, 98 * k, 50 * k]; });
  put(T.METAL, (x, y) => { const k = 205 + Math.sin(y * 5.3) * 14 + (rng() - 0.5) * 16; return [k, k, k + 4]; });
  put(T.CLOTH, (x, y) => grey((x + y) % 4 < 2 ? 216 : 180, 22));
  put(T.SKIN, (x, y) => (x === 0 ? grey(120, 10) : x === 1 || x === 31 ? grey(y % 4 < 2 ? 252 : 190) : grey(226, 16)));
  put(T.VENT, (x, y) => (x < 2 || x > 29 || y < 3 || y > 28 ? grey(96, 6) : x === 15 || x === 16 ? grey(110) : (y - 3) % 5 < 2 ? grey(84, 6) : grey(20)));
  return out;
}
