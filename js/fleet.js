// The vehicles of the traffic. All fictional. pace: how they cruise (share of the limit, m/s ceiling), share: how common they are.
import { CARS } from './cars.js';
import { box, carMesh, quad, wheel, wheelX } from './models.js';
import { T } from './textures.js';

const look = {
  nose: [[0, 0.56], [0.05, 0.8], [0.35, 0.91]], tail: [[0.06, 1.0], [0.03, 0.94], [0, 0.56]],
  taper: 0.16, shoulder: 0.9, tumble: 0.17, win: [[0.12, 0.47], [0.51, 0.82]], doors: 4,
  lamps: 'projector', grille: 'mouth', rear: 'block', bumper: 'moulded', rim: 'cover', trim: 'black',
};
const PAINTS = [[0.9, 0.9, 0.88], [0.55, 0.58, 0.61], [0.16, 0.17, 0.2], [0.6, 0.12, 0.1], [0.16, 0.3, 0.52], [0.72, 0.66, 0.5], [0.2, 0.36, 0.26]];

export const FLEET = {
  serce: { share: 5, pace: [0.86, 25], mass: 1010, spec: CARS.kervan },
  avrupa: { share: 4, pace: [0.92, 30], mass: 1040, spec: CARS.avrupa },
  imbat: { share: 4, pace: [0.94, 31], mass: 1090, spec: CARS.imbat },
  lodos: { share: 4, pace: [0.97, 33], mass: 1230, spec: CARS.lodos },
  hatch: { share: 4, pace: [0.98, 33], mass: 1205, spec: CARS.breton },
  akari: { share: 2, pace: [1.03, 36], mass: 1210, spec: CARS.akari },
  boram: { share: 3, pace: [0.95, 31], mass: 1090, spec: CARS.boram },
  hikawa: { share: 3, pace: [0.97, 33], mass: 1370, spec: CARS.hikawa },
  silvan: { share: 1.5, pace: [1.04, 36], mass: 1640, spec: CARS.silvan },
  regent: { share: 1.5, pace: [1.05, 36], mass: 1590, spec: CARS.regent },
  city: { share: 3, pace: [0.9, 28], mass: 900, spec: { half: 1.76, wide: 0.81, belt: 0.95, roof: 1.5, cabin: [-1.12, -0.4, 1.15, 1.6], axle: 1.18, look: { ...look, nose: [[0, 0.56], [0.05, 0.8], [0.22, 0.9]], doors: 2, win: [[0.12, 0.55], [0.6, 0.86]], lamps: 'round', grille: 'closed', bumper: 'black' } } },
  van: { share: 4, pace: [0.92, 30], mass: 1500, spec: { tall: true, half: 2.2, wide: 0.91, belt: 1.06, roof: 1.84, cabin: [-1.25, -0.62, 2.0, 2.14], axle: 1.36, look: { ...look, nose: [[0, 0.56], [0.05, 0.84], [0.3, 0.98]], tail: [[0.03, 1.06], [0.02, 0.96], [0, 0.56]], shoulder: 0.96, tumble: 0.08, win: [[0.07, 0.29]], grille: 'closed', bumper: 'black', rim: 'steel' } } },
  dolmus: { share: 3, pace: [0.88, 25], mass: 2800, spec: { tall: true, half: 2.95, wide: 0.99, belt: 1.18, roof: 2.45, cabin: [-2.2, -1.65, 2.75, 2.88], axle: 1.85, look: { ...look, nose: [[0, 0.56], [0.05, 0.9], [0.35, 1.08]], tail: [[0.03, 1.16], [0.02, 1.0], [0, 0.56]], taper: 0.08, shoulder: 0.97, tumble: 0.08, doors: 2, win: [[0.06, 0.2], [0.23, 0.42], [0.45, 0.64], [0.67, 0.86]], grille: 'slats', bumper: 'black', rim: 'steel' } } },
  coach: { share: 3, pace: [0.9, 26], mass: 14000, spec: { bus: true, tall: true, half: 6.1, wide: 1.27, belt: 1.55, roof: 3.4, cabin: [-6.05, -5.8, 5.94, 6.02], axle: 3.6, look: { ...look, nose: [[0, 0.5], [0.03, 1.5]], tail: [[0.03, 1.5], [0, 0.5]], taper: 0.04, shoulder: 0.99, tumble: 0.05, doors: 0, grille: 'closed', bumper: 'black', rim: 'steel', win: [[0.01, 0.12], [0.135, 0.245], [0.26, 0.37], [0.385, 0.495], [0.51, 0.62], [0.635, 0.745], [0.76, 0.87], [0.885, 0.985]] } } },
  truck: { share: 6, pace: [0.8, 23], mass: 18000, half: 4.5, wide: 1.25, build: truck },
  tractor: { share: 1.5, pace: [0.4, 8], mass: 4500, half: 3.6, wide: 1.05, build: tractor },
};
for (const f of Object.values(FLEET)) { f.half ??= f.spec.half; f.wide ??= f.spec.wide; f.heavy = f.mass > 2500; }
export const PAINT_COUNT = PAINTS.length;

const RUBBER = [0.12, 0.12, 0.13], DARK = [0.16, 0.16, 0.18];
// Wheel with a flat face, for sizes the car wheel does not come in
function tyre(b, x, y, z, r, w, hub = [0.62, 0.62, 0.6]) {
  const n = 12, at = (i, d, q) => { const a = i / n * Math.PI * 2; return [x + d, y + Math.sin(a) * q, z + Math.cos(a) * q]; };
  for (let i = 0; i < n; i++) {
    quad(b, [at(i, -w, r), at(i, w, r), at(i + 1, w, r), at(i + 1, -w, r)], T.WHITE, RUBBER);
    for (const s of [-1, 1]) { quad(b, [at(i, s * w, r * 0.55), at(i, s * w, r), at(i + 1, s * w, r), at(i + 1, s * w, r * 0.55)], T.WHITE, RUBBER.map(v => v * 1.3)); quad(b, [at(i, s * w, 0), at(i, s * w, r * 0.55), at(i + 1, s * w, r * 0.55), at(i + 1, s * w, 0)], T.WHITE, hub, 1, 1, 1, i % 3 ? 1 : 0.8); }
  }
}
const front = (b, x0, y0, x1, y1, z, tile, c) => quad(b, [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]], tile, c);
const rear = (b, x0, y0, x1, y1, z, tile, c) => quad(b, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], tile, c);

function truck(paint, n) {
  const b = [], X = 1.25, load = n % 3;
  box(b, -0.5, 0.55, -4.2, 0.5, 0.95, 4.35, DARK);
  // Cab with a raked screen
  box(b, -X, 0.55, -4.5, X, 1.65, -2.55, paint); box(b, -X + 0.04, 1.65, -4.4, X - 0.04, 2.95, -2.55, paint);
  front(b, -X + 0.14, 1.72, X - 0.14, 2.7, -4.42, T.GLASS, [1, 1, 1]);
  for (const s of [-1, 1]) {
    const q = [[s * (X - 0.02), 1.72, -4.25], [s * (X - 0.02), 1.72, -3.1], [s * (X - 0.02), 2.65, -3.1], [s * (X - 0.02), 2.65, -4.25]];
    quad(b, q, T.GLASS, [1, 1, 1], 1, 1, 1, 0.9);
    front(b, s * 0.98 - 0.16, 0.8, s * 0.98 + 0.16, 1.0, -4.53, T.GLOW, [1, 0.95, 0.78]);
    rear(b, s * 0.98 - 0.16, 0.72, s * 0.98 + 0.16, 0.86, 4.42, T.GLOW, [0.72, 0.07, 0.05]);
    box(b, s * (X + 0.14) - 0.09, 1.9, -4.3, s * (X + 0.14) + 0.09, 2.45, -4.2, DARK);
    tyre(b, s * 1.05, 0.5, -3.45, 0.5, 0.15); tyre(b, s * 1.0, 0.5, 1.9, 0.5, 0.24); tyre(b, s * 1.0, 0.5, 3.05, 0.5, 0.24);
  }
  front(b, -0.75, 1.1, 0.75, 1.5, -4.52, T.GRILLE, [0.7, 0.7, 0.72]);
  box(b, -X, 0.4, -4.56, X, 0.7, -4.4, [0.75, 0.75, 0.75]);
  if (load === 0) box(b, -X, 1.05, -2.35, X, 3.55, 4.4, [0.86, 0.85, 0.8]);          // box body
  else { // open bed with painted boards: crates, or a tarpaulin
    const trim = [0.85, 0.62, 0.2];
    box(b, -X, 1.05, -2.35, X, 1.95, 4.4, paint.map(v => v * 0.85));
    for (const s of [-1, 1]) for (let z = -2.2; z < 4.2; z += 1.08) box(b, s * X - 0.03, 1.12, z, s * X + 0.03, 1.88, z + 0.12, trim);
    if (load === 1) for (let z = -2.1; z < 4; z += 1.25) for (const x of [-1.1, 0.05]) box(b, x, 1.95, z, x + 1.05, 2.55 + (z * 7 + x * 3) % 0.3, z + 1.15, [0.72, 0.34, 0.14]);
    else box(b, -X + 0.04, 1.95, -2.3, X - 0.04, 3.1, 4.35, [0.24, 0.38, 0.34]);
  }
  rear(b, -0.26, 0.6, 0.26, 0.72, 4.42, T.PLATE, [1, 1, 1]); front(b, -0.26, 0.46, 0.26, 0.58, -4.58, T.PLATE, [1, 1, 1]);
  return b;
}

// Tractor pulling a trailer of hay, or with a cultivator behind it at work in a field
export const ploughing = n => tractor(null, n, true);
function tractor(paint, n, field = false) {
  const b = [], red = n % 2 ? [0.72, 0.13, 0.1] : [0.16, 0.36, 0.6], hay = [0.82, 0.7, 0.34];
  box(b, -0.32, 0.7, -3.5, 0.32, 1.35, -1.9, red); front(b, -0.28, 0.75, 0.28, 1.3, -3.52, T.GRILLE, [0.5, 0.5, 0.5]);
  box(b, -0.35, 0.6, -1.9, 0.35, 1.0, -0.85, DARK); box(b, 0.36, 1.35, -2.7, 0.42, 2.1, -2.64, DARK);
  // Driver under a canopy
  box(b, -0.22, 1.0, -1.35, 0.22, 1.55, -1.1, [0.25, 0.32, 0.45]); box(b, -0.12, 1.55, -1.34, 0.12, 1.82, -1.1, [0.78, 0.58, 0.44]); box(b, -0.14, 1.78, -1.38, 0.14, 1.87, -1.08, [0.3, 0.26, 0.24]);
  for (const s of [-1, 1]) {
    box(b, s * 0.6 - 0.03, 1.0, -0.95, s * 0.6 + 0.03, 2.35, -0.89, DARK);
    tyre(b, s * 0.55, 0.42, -3.0, 0.42, 0.11, [0.85, 0.8, 0.6]); tyre(b, s * 0.78, 0.78, -1.3, 0.78, 0.2, [0.85, 0.8, 0.6]);
    if (field) continue;
    tyre(b, s * 0.85, 0.4, 2.0, 0.4, 0.12);
    rear(b, s * 0.85 - 0.1, 0.75, s * 0.85 + 0.1, 0.88, 3.62, T.GLOW, [0.72, 0.07, 0.05]);
  }
  box(b, -0.7, 2.35, -2.0, 0.7, 2.42, -0.8, red);
  if (field) {
    box(b, -0.08, 0.6, -0.9, 0.08, 0.72, 0.2, DARK); for (const z of [0.2, 0.9]) box(b, -1.5, 0.6, z, 1.5, 0.74, z + 0.12, [0.8, 0.3, 0.12]);
    for (let k = 0; k < 9; k++) { const x = -1.4 + k * 0.35, z = k % 2 ? 0.9 : 0.2; box(b, x - 0.03, -0.1, z + 0.02, x + 0.03, 0.62, z + 0.12, DARK); }
    return b;
  }
  box(b, -0.05, 0.55, -0.9, 0.05, 0.65, 0.4, DARK);
  box(b, -1.05, 0.75, 0.3, 1.05, 0.95, 3.6, [0.5, 0.36, 0.22]); box(b, -1.05, 0.95, 0.3, 1.05, 1.45, 3.6, red);
  box(b, -0.98, 1.45, 0.4, 0.98, 2.0, 3.5, hay); box(b, -0.7, 2.0, 0.7, 0.7, 2.4, 3.2, hay.map(v => v * 0.95));
  return b;
}

const cache = new Map();
// Triangles of a vehicle standing at the origin, nose to -z
export function vehicle(model, paint) {
  const k = model + paint;
  if (!cache.has(k)) {
    const f = FLEET[model], c = PAINTS[paint];
    let b;
    if (f.build) b = f.build(c, paint);
    else { b = carMesh(f.spec, c); for (const s of [-1, 1]) wheel(b, s * wheelX(f.spec), 0.34, -f.spec.axle, f.spec.look.rim); }
    cache.set(k, b);
  }
  return cache.get(k);
}
