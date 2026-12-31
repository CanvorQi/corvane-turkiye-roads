import { LOOKS } from './looks.js';

// Vehicle specs in real units: metres, kilograms, newton metres. -z is the nose.
// Makes and models are fictional: they borrow the mood of cars seen on Turkish roads, never a real name, badge or grille.
// box: every car has the gearbox it left the factory with. torque: [rpm, Nm] points of the full-throttle curve.
// fuel sets the sound of the engine. drive: which wheels pull.
// inside: colours and fittings of the cabin.
// max is the end of the speedometer in m/s; the real top speed follows from power and drag.

export const CARS = {
  kervan: {
    inside: { style: 'old', dash: 'upright', cluster: 'dials', vents: 'round', climate: 'sliders', seats: 'plain', pad: [0.13, 0.12, 0.12], low: [0.34, 0.22, 0.15], seat: [0.46, 0.3, 0.2], lining: [0.74, 0.68, 0.56], trim: 'wood', spokes: 2, lace: true, charm: 'beads', ink: [0.85, 0.95, 0.7] },
    brand: 'TURNA', name: 'KERVAN 1.6', type: 'ESKİ TOPRAK SEDAN', box: 'manual', drive: 'rear', fuel: 'BENZİN',
    half: 2.13, wide: 0.82, belt: 0.93, roof: 1.42, cabin: [-0.82, -0.35, 0.92, 1.35], axle: 1.21, circles: [1.2, 0, -1.2], radius: 0.88,
    mass: 1010, bal: 0.53, tall: false, height: 0.55, mu: 0.83, cda: 0.78, soft: 1.35, max: 50,
    torque: [[800, 88], [2000, 115], [3000, 124], [4200, 120], [5600, 100], [6200, 80]],
    ratios: [3.67, 2.1, 1.36, 1, 0.84], back: 3.5, final: 3.9, redline: 6200, idle: 850, shift: 0.5,
  },
  avrupa: {
    inside: { style: 'plain', dash: 'upright', cluster: 'dials', vents: 'slats', climate: 'sliders', seats: 'plain', hub: 'block', pad: [0.15, 0.16, 0.19], low: [0.27, 0.29, 0.34], seat: [0.3, 0.34, 0.46], lining: [0.62, 0.63, 0.64], trim: 'plain', spokes: 2, charm: 'beads', ink: [1, 0.72, 0.35] },
    brand: 'RAVEAU', name: 'AVRUPA 1.4', type: "90'LAR SEDANI", box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.13, wide: 0.85, belt: 0.95, roof: 1.41, cabin: [-0.95, -0.28, 0.98, 1.5], axle: 1.27, circles: [1.19, 0, -1.19], radius: 0.91,
    mass: 1040, bal: 0.62, tall: false, height: 0.52, mu: 0.88, cda: 0.62, soft: 1.22, max: 56,
    torque: [[800, 76], [2000, 98], [2750, 107], [4000, 105], [5750, 98], [6300, 80]],
    ratios: [3.73, 2.05, 1.32, 0.97, 0.79], back: 3.55, final: 4.07, redline: 6300, idle: 800, shift: 0.45,
  },
  imbat: {
    inside: { style: 'plain', dash: 'sweep', cluster: 'dials', vents: 'round', climate: 'knobs', seats: 'plain', hub: 'round', pad: [0.23, 0.23, 0.24], low: [0.47, 0.46, 0.43], seat: [0.36, 0.38, 0.4], lining: [0.72, 0.71, 0.67], trim: 'metal', spokes: 3, charm: 'eye', ink: [1, 0.6, 0.25] },
    brand: 'FIORA', name: 'İMBAT 1.4', type: 'EKONOMİK SEDAN', box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.09, wide: 0.85, belt: 0.98, roof: 1.49, cabin: [-1.0, -0.3, 0.98, 1.52], axle: 1.22, circles: [1.15, 0, -1.15], radius: 0.91,
    mass: 1090, bal: 0.61, tall: false, height: 0.55, mu: 0.89, cda: 0.68, soft: 1.2, max: 56,
    torque: [[800, 82], [2000, 106], [3000, 115], [4500, 108], [6000, 91], [6500, 74]],
    ratios: [3.91, 2.16, 1.48, 1.12, 0.9], back: 3.8, final: 3.9, redline: 6500, idle: 800, shift: 0.44,
  },
  lodos: {
    inside: { style: 'plain', dash: 'sweep', cluster: 'tubes', vents: 'slats', climate: 'knobs', seats: 'comfort', hub: 'round', pad: [0.17, 0.17, 0.19], low: [0.36, 0.36, 0.38], seat: [0.24, 0.28, 0.36], lining: [0.66, 0.65, 0.62], trim: 'plain', spokes: 3, charm: 'eye' },
    brand: 'FIORA', name: 'LODOS 1.4', type: 'AİLE SEDANI', box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.27, wide: 0.9, belt: 0.98, roof: 1.49, cabin: [-1.0, -0.2, 1.1, 1.8], axle: 1.32, circles: [1.3, 0, -1.3], radius: 0.95,
    mass: 1230, bal: 0.61, tall: false, height: 0.54, mu: 0.92, cda: 0.66, soft: 1.15, max: 61,
    torque: [[800, 82], [2000, 108], [3500, 122], [4500, 127], [5500, 119], [6500, 96]],
    ratios: [4.1, 2.16, 1.48, 1.12, 0.92, 0.77], back: 3.8, final: 3.9, redline: 6500, idle: 800, shift: 0.42,
  },
  breton: {
    inside: { style: 'modern', dash: 'shelf', cluster: 'digital', screen: 'tall', vents: 'slats', climate: 'toggles', seats: 'sport', hub: 'shield', pad: [0.14, 0.14, 0.16], low: [0.24, 0.26, 0.3], seat: [0.22, 0.25, 0.3], lining: [0.68, 0.68, 0.67], trim: 'paint', accent: [0.2, 0.62, 0.66], spokes: 3 },
    brand: 'RAVEAU', name: 'BRETON 1.5', type: 'HATCHBACK', box: 'manual', drive: 'front', fuel: 'DİZEL',
    half: 2.08, wide: 0.89, belt: 0.97, roof: 1.46, cabin: [-1.05, -0.25, 1.46, 1.97], axle: 1.3, circles: [1.15, 0, -1.15], radius: 0.94,
    mass: 1205, bal: 0.62, tall: false, height: 0.54, mu: 0.93, cda: 0.65, soft: 1.12, max: 56,
    torque: [[800, 95], [1500, 210], [1750, 240], [2750, 235], [3500, 195], [4000, 165], [4600, 110]],
    ratios: [3.73, 1.95, 1.23, 0.9, 0.71, 0.58], back: 3.55, final: 4.07, redline: 4600, idle: 800, shift: 0.42,
  },
  akari: {
    inside: { style: 'sport', dash: 'layers', cluster: 'tubes', screen: 'built', vents: 'slats', climate: 'knobs', seats: 'sport', hub: 'shield', flat: true, pad: [0.09, 0.09, 0.1], low: [0.13, 0.13, 0.15], seat: [0.14, 0.14, 0.16], lining: [0.3, 0.3, 0.32], trim: 'metal', accent: [0.86, 0.14, 0.12], spokes: 3, needle: [1, 0.35, 0.1] },
    brand: 'KAZENO', name: 'AKARI 1.6', type: 'SPORTİF SEDAN', box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.28, wide: 0.89, belt: 0.95, roof: 1.42, cabin: [-1.15, -0.2, 0.98, 1.84], axle: 1.35, circles: [1.33, 0, -1.33], radius: 0.93,
    mass: 1210, bal: 0.6, tall: false, height: 0.49, mu: 0.97, cda: 0.62, soft: 0.9, max: 61,
    torque: [[800, 100], [2500, 140], [4300, 152], [5500, 146], [6500, 134], [6900, 112]],
    ratios: [3.46, 1.87, 1.24, 0.95, 0.73], back: 3.2, final: 4.29, redline: 6900, idle: 780, shift: 0.32,
  },
  boram: {
    inside: { style: 'plain', dash: 'sweep', cluster: 'dials', vents: 'tall', climate: 'knobs', seats: 'comfort', hub: 'round', pad: [0.2, 0.19, 0.19], low: [0.58, 0.52, 0.44], seat: [0.6, 0.54, 0.45], lining: [0.74, 0.71, 0.64], trim: 'metal', spokes: 3, charm: 'eye', ink: [0.6, 0.85, 1] },
    brand: 'HANARO', name: 'BORAM 1.4', type: 'ŞEHİR HATCHBACK', box: 'auto', drive: 'front', fuel: 'BENZİN',
    half: 1.99, wide: 0.86, belt: 0.98, roof: 1.49, cabin: [-1.05, -0.32, 1.4, 1.89], axle: 1.27, circles: [1.1, 0, -1.1], radius: 0.91,
    mass: 1090, bal: 0.61, tall: false, height: 0.55, mu: 0.91, cda: 0.66, soft: 1.1, max: 56,
    torque: [[800, 92], [2500, 122], [4200, 134], [5500, 125], [6000, 116], [6400, 98]],
    ratios: [2.85, 1.58, 1, 0.72], back: 2.4, final: 4.1, redline: 6400, idle: 750, shift: 0.4,
  },
  hikawa: {
    inside: { style: 'modern', dash: 'layers', cluster: 'digital', screen: 'tablet', vents: 'tall', climate: 'toggles', seats: 'comfort', hub: 'round', pad: [0.2, 0.21, 0.23], low: [0.5, 0.51, 0.53], seat: [0.42, 0.43, 0.46], lining: [0.72, 0.73, 0.73], trim: 'metal', accent: [0.3, 0.72, 0.95], spokes: 3 },
    brand: 'TOMARI', name: 'HİKAWA 1.8', type: 'HİBRİT SEDAN', box: 'auto', drive: 'front', fuel: 'HİBRİT',
    half: 2.31, wide: 0.89, belt: 0.98, roof: 1.44, cabin: [-1.1, -0.2, 1.05, 1.86], axle: 1.35, circles: [1.35, 0, -1.35], radius: 0.94,
    mass: 1370, bal: 0.59, tall: false, height: 0.51, mu: 0.94, cda: 0.58, soft: 1.12, max: 56,
    torque: [[500, 190], [1500, 205], [3000, 195], [4000, 180], [5200, 165], [5600, 140]],
    ratios: [3.5, 2.5, 1.8, 1.33, 1, 0.76], back: 3.2, final: 3.5, redline: 5600, idle: 900, shift: 0.16,
  },
  silvan: {
    inside: { style: 'modern', dash: 'wing', cluster: 'digital', screen: 'tablet', vents: 'strip', climate: 'toggles', seats: 'ribbed', hub: 'shield', pad: [0.1, 0.1, 0.11], low: [0.2, 0.15, 0.12], seat: [0.36, 0.23, 0.15], lining: [0.5, 0.49, 0.47], trim: 'metal', accent: [0.88, 0.9, 0.95], spokes: 3 },
    brand: 'FALKENAU', name: 'SİLVAN 2.0', type: 'STEYŞIN', box: 'auto', drive: 'all', fuel: 'DİZEL',
    half: 2.36, wide: 0.92, belt: 0.99, roof: 1.45, cabin: [-1.05, -0.28, 1.86, 2.25], axle: 1.41, circles: [1.38, 0, -1.38], radius: 0.97,
    mass: 1640, bal: 0.55, tall: false, height: 0.52, mu: 0.98, cda: 0.62, soft: 0.96, max: 67,
    torque: [[800, 150], [1750, 320], [3000, 330], [3500, 300], [4200, 235], [4700, 170]],
    ratios: [3.56, 2.4, 1.6, 1.15, 0.86, 0.68, 0.56], back: 3.2, final: 4.1, redline: 4700, idle: 780, shift: 0.18,
  },
  regent: {
    inside: { style: 'lux', dash: 'wing', cluster: 'panel', screen: 'wide', vents: 'turbine', climate: 'toggles', seats: 'ribbed', hub: 'round', glow: [0.95, 0.6, 0.25], pad: [0.15, 0.12, 0.1], low: [0.62, 0.52, 0.4], seat: [0.68, 0.57, 0.43], lining: [0.76, 0.71, 0.62], trim: 'wood', accent: [0.95, 0.8, 0.5], spokes: 4 },
    brand: 'MARSTEN', name: 'REGENT 200', type: 'ÜST SINIF SEDAN', box: 'auto', drive: 'rear', fuel: 'BENZİN',
    half: 2.4, wide: 0.93, belt: 0.99, roof: 1.45, cabin: [-1.0, -0.25, 1.05, 1.85], axle: 1.44, circles: [1.4, 0, -1.4], radius: 0.98,
    mass: 1590, bal: 0.52, tall: false, height: 0.52, mu: 0.97, cda: 0.6, soft: 1, max: 72,
    torque: [[800, 170], [1600, 290], [4000, 300], [5000, 270], [6000, 215], [6300, 190]],
    ratios: [4.38, 2.86, 1.92, 1.37, 1, 0.82, 0.73], back: 3.4, final: 3.07, redline: 6300, idle: 700, shift: 0.22,
  },
};

// The newer models are put together from an engine, a gearbox and their measures
const ENGINES = {
  n100: ['BENZİN', 6500, 780, [[800, 90], [2500, 122], [4200, 132], [6000, 119], [6500, 98]]],
  t100: ['BENZİN', 6200, 780, [[800, 90], [1500, 172], [3500, 178], [4500, 157], [5500, 128], [6200, 95]]],
  t130: ['BENZİN', 6300, 760, [[800, 110], [1500, 226], [3500, 230], [5000, 188], [5500, 174], [6300, 128]]],
  t150: ['BENZİN', 6400, 740, [[800, 130], [1500, 250], [3500, 250], [5000, 216], [6000, 184], [6400, 150]]],
  t180: ['BENZİN', 6400, 740, [[800, 150], [1500, 268], [4000, 272], [5500, 236], [6000, 214], [6400, 180]]],
  d115: ['DİZEL', 4700, 800, [[800, 112], [1600, 258], [2750, 258], [3600, 222], [4100, 182], [4700, 118]]],
  d150: ['DİZEL', 4700, 780, [[800, 145], [1700, 338], [3000, 338], [3600, 296], [4200, 232], [4700, 160]]],
  h120: ['HİBRİT', 5600, 900, [[500, 190], [1500, 205], [3000, 196], [4000, 182], [5200, 166], [5600, 140]]],
  ev: ['ELEKTRİK', 12000, 100, [[50, 345], [4400, 345], [6000, 254], [9000, 169], [12000, 118]]],
};
const BOXES = {
  five: ['manual', [3.73, 2.05, 1.36, 1.03, 0.82], 3.55, 4.06, 0.44], six: ['manual', [3.62, 1.95, 1.28, 0.97, 0.78, 0.65], 3.5, 4.06, 0.4],
  dieselSix: ['manual', [3.77, 1.95, 1.23, 0.88, 0.7, 0.58], 3.55, 3.9, 0.42], twin: ['auto', [3.76, 2.27, 1.53, 1.13, 0.86, 0.69, 0.58], 3.2, 4.2, 0.16],
  eight: ['auto', [4.71, 3.14, 2.11, 1.67, 1.29, 1, 0.84, 0.67], 3.3, 3.15, 0.2], cvt: ['auto', [3.5, 2.5, 1.8, 1.33, 1, 0.76], 3.2, 3.6, 0.16], none: ['auto', [1], 1, 8.1, 0.1],
};
// size: half the length and width, the height of the windows and of the roof, half the wheelbase; cabin: foot and head of the windscreen, end of the roof, foot of the rear window
function make([brand, name, type], [engine, box, drive = 'front'], [half, wide, belt, roof, axle], cabin, mass, inside, more = {}) {
  const [fuel, redline, idle, torque] = ENGINES[engine], [kind, ratios, back, final, shift] = BOXES[box], tall = roof > 1.52, strong = Math.max(...torque.map(([n, t]) => n * t)) / 9549;
  return {
    inside, brand, name, type, box: kind, drive, fuel, half, wide, belt, roof, cabin, axle, circles: [half - 0.97, 0, 0.97 - half], radius: wide + 0.05,
    mass, bal: drive === 'front' ? 0.6 : 0.52, tall: false, height: tall ? 0.6 : 0.52, mu: tall ? 0.92 : 0.94, cda: +(wide * roof * (tall ? 0.52 : 0.47)).toFixed(2), soft: tall ? 1.18 : 1.08, max: strong > 105 ? 67 : 61, torque, ratios, back, final, redline, idle, shift, ...more,
  };
}
const INK = [0.09, 0.09, 0.1], COAL = [0.14, 0.14, 0.155], ASH = [0.22, 0.225, 0.24], STONE = [0.36, 0.36, 0.37], SAND = [0.6, 0.53, 0.43], PALE = [0.7, 0.7, 0.69], CREAMY = [0.75, 0.71, 0.63], NIGHTY = [0.25, 0.25, 0.27];
const cab = (dash, cluster, screen, vents, climate, seats, hub, pad, low, seat, lining, trim, more) => ({ style: 'modern', dash, cluster, screen, vents, climate, seats, hub, pad, low, seat, lining, trim, spokes: 3, ...more });
Object.assign(CARS, {
  // Saloons
  talya: make(['RAVEAU', 'TALYA 1.0', 'EKONOMİK SEDAN'], ['t100', 'five'], [2.19, 0.87, 1.0, 1.49, 1.325], [-1.0, -0.26, 1.0, 1.66], 1120, cab('sweep', 'dials', 'tablet', 'round', 'knobs', 'plain', 'round', ASH, STONE, [0.3, 0.32, 0.37], PALE, 'plain', { ink: [0.95, 0.95, 0.9], charm: 'eye' })),
  lorient: make(['RAVEAU', 'LORIENT 1.3', 'AİLE SEDANI'], ['t130', 'twin'], [2.32, 0.91, 0.98, 1.44, 1.355], [-1.02, -0.18, 1.05, 1.84], 1330, cab('shelf', 'panel', 'tall', 'slats', 'toggles', 'sport', 'shield', COAL, NIGHTY, [0.2, 0.21, 0.24], PALE, 'metal', { accent: [0.35, 0.55, 1], glow: [0.3, 0.45, 1], flat: true })),
  elize: make(['CHEVRAN', 'ELİZE 1.5', 'EKONOMİK SEDAN'], ['d115', 'six'], [2.21, 0.875, 0.98, 1.46, 1.326], [-0.98, -0.25, 1.02, 1.7], 1180, cab('upright', 'dials', 'built', 'slats', 'knobs', 'comfort', 'round', ASH, [0.5, 0.48, 0.44], [0.4, 0.38, 0.36], CREAMY, 'metal', { style: 'plain', ink: [1, 1, 0.95] })),
  elara: make(['HANARO', 'ELARA 1.6', 'AİLE SEDANI'], ['n100', 'cvt'], [2.34, 0.91, 0.97, 1.42, 1.36], [-1.12, -0.16, 1.0, 1.96], 1290, cab('layers', 'panel', 'wide', 'strip', 'buttons', 'sport', 'flat', COAL, INK, [0.28, 0.29, 0.31], PALE, 'plain', { accent: [0.45, 0.75, 1], glow: [0.3, 0.6, 1], spokes: 2 })),
  oktans: make(['SKARPA', 'OKTANS 1.5', 'GENİŞ LIFTBACK'], ['t150', 'twin'], [2.345, 0.915, 0.98, 1.46, 1.343], [-1.04, -0.2, 1.12, 2.02], 1360, cab('layers', 'digital', 'tablet', 'slats', 'toggles', 'comfort', 'round', ASH, [0.55, 0.49, 0.4], [0.5, 0.45, 0.38], CREAMY, 'metal', { accent: [0.8, 0.5, 0.3], spokes: 2 })),
  monsun: make(['WENDAU', 'MONSUN 1.5', 'KONFOR SEDANI'], ['t150', 'twin'], [2.385, 0.915, 0.98, 1.46, 1.393], [-1.02, -0.2, 1.08, 1.9], 1420, cab('wing', 'digital', 'built', 'strip', 'toggles', 'comfort', 'shield', INK, [0.42, 0.33, 0.25], [0.45, 0.35, 0.26], CREAMY, 'metal', { accent: [0.9, 0.93, 1] })),
  amsel: make(['FALKENAU', 'AMSEL 1.5', 'KOMPAKT PREMİUM'], ['t150', 'twin'], [2.245, 0.905, 0.98, 1.42, 1.318], [-1.06, -0.18, 0.98, 1.84], 1390, cab('wedge', 'digital', 'built', 'tall', 'toggles', 'sport', 'shield', INK, COAL, [0.17, 0.17, 0.19], NIGHTY, 'metal', { accent: [0.95, 0.96, 1], glow: [1, 0.25, 0.15], flat: true })),
  doruk: make(['ISARWERK', 'DORUK 2.0', 'SPOR SEDAN'], ['t180', 'eight', 'rear'], [2.355, 0.913, 0.98, 1.44, 1.425], [-0.94, -0.16, 1.04, 1.86], 1500, cab('wedge', 'panel', 'wide', 'slats', 'buttons', 'sport', 'round', INK, [0.42, 0.24, 0.14], [0.5, 0.28, 0.16], NIGHTY, 'metal', { style: 'sport', accent: [0.35, 0.6, 1], glow: [0.25, 0.45, 1] }), { mu: 0.99, soft: 0.92, height: 0.5, max: 72 }),
  // Hatchbacks
  sahra: make(['KARPAT', 'SAHRA 1.0', 'YÜKSEK HATCHBACK'], ['t100', 'six'], [2.045, 0.9, 1.01, 1.53, 1.3], [-1.0, -0.26, 1.42, 1.94], 1110, cab('sweep', 'dials', 'tablet', 'round', 'knobs', 'plain', 'block', ASH, STONE, [0.38, 0.35, 0.3], PALE, 'paint', { accent: [0.62, 0.36, 0.18], ink: [1, 0.95, 0.85] })),
  prisma: make(['WENDAU', 'PRİSMA 1.0', 'ŞEHİR HATCHBACK'], ['t100', 'five'], [2.03, 0.875, 0.98, 1.46, 1.28], [-1.02, -0.26, 1.41, 1.93], 1130, cab('shelf', 'digital', 'built', 'slats', 'buttons', 'plain', 'flat', COAL, ASH, [0.25, 0.27, 0.32], PALE, 'paint', { accent: [0.5, 0.54, 0.58], flat: true })),
  mistral: make(['LEONCE', 'MİSTRAL 1.2', 'ŞEHİR HATCHBACK'], ['t100', 'six'], [2.03, 0.872, 0.98, 1.43, 1.27], [-1.0, -0.22, 1.41, 1.93], 1090, cab('layers', 'high', 'tablet', 'slats', 'piano', 'sport', 'flat', INK, COAL, [0.19, 0.2, 0.22], NIGHTY, 'carbon', { accent: [0.35, 0.9, 0.75], glow: [0.2, 0.8, 0.7], spokes: 2, small: true, flat: true })),
  korsar: make(['OSTERA', 'KORSAR 1.2', 'ŞEHİR HATCHBACK'], ['t100', 'six'], [2.03, 0.88, 0.98, 1.43, 1.27], [-1.0, -0.22, 1.41, 1.93], 1085, cab('shelf', 'digital', 'built', 'slats', 'knobs', 'sport', 'round', COAL, NIGHTY, [0.22, 0.22, 0.24], PALE, 'paint', { accent: [0.7, 0.12, 0.1] })),
  yara: make(['TOMARI', 'YARA 1.5', 'HİBRİT HATCHBACK'], ['h120', 'cvt'], [1.97, 0.872, 0.99, 1.5, 1.28], [-1.08, -0.28, 1.35, 1.87], 1090, cab('layers', 'tubes', 'tablet', 'round', 'knobs', 'sport', 'round', COAL, INK, [0.24, 0.24, 0.27], PALE, 'plain', { accent: [0.35, 0.75, 1], glow: [0.3, 0.6, 1] })),
  site: make(['CHEVRAN', 'SİTE 1.2', 'KONFOR HATCHBACK'], ['t100', 'six'], [1.995, 0.875, 1.0, 1.49, 1.27], [-1.04, -0.32, 1.38, 1.90], 1090, cab('upright', 'dials', 'built', 'tall', 'touch', 'comfort', 'block', ASH, [0.55, 0.5, 0.43], [0.52, 0.44, 0.34], CREAMY, 'paint', { accent: [0.72, 0.52, 0.34], ink: [0.9, 0.95, 1], spokes: 2 })),
  birke: make(['WENDAU', 'BİRKE 1.5', 'KOMPAKT HATCHBACK'], ['t150', 'twin'], [2.142, 0.895, 0.98, 1.48, 1.31], [-1.06, -0.24, 1.52, 2.04], 1300, cab('shelf', 'panel', 'wide', 'strip', 'touch', 'comfort', 'flat', COAL, ASH, [0.24, 0.25, 0.28], PALE, 'metal', { accent: [0.5, 0.75, 1], glow: [0.35, 0.65, 1] })),
  levante: make(['IBERA', 'LEVANTE 1.5', 'SPOR HATCHBACK'], ['t150', 'twin'], [2.184, 0.9, 0.98, 1.45, 1.343], [-1.08, -0.2, 1.56, 2.08], 1300, cab('wedge', 'digital', 'tablet', 'slats', 'touch', 'sport', 'shield', INK, COAL, [0.2, 0.17, 0.18], NIGHTY, 'carbon', { style: 'sport', accent: [0.8, 0.45, 0.28], glow: [0.95, 0.3, 0.2], flat: true }), { soft: 0.96, mu: 0.97 }),
  aster: make(['OSTERA', 'ASTER 1.2', 'KOMPAKT HATCHBACK'], ['t130', 'eight'], [2.187, 0.93, 0.98, 1.45, 1.338], [-1.02, -0.18, 1.57, 2.09], 1320, cab('wedge', 'panel', 'wide', 'slats', 'buttons', 'comfort', 'flat', COAL, NIGHTY, [0.3, 0.3, 0.32], PALE, 'plain', { accent: [0.95, 0.85, 0.2], spokes: 2 })),
  forum: make(['FAIRLOW', 'FORUM 1.5', 'KOMPAKT HATCHBACK'], ['d115', 'dieselSix'], [2.19, 0.912, 0.98, 1.46, 1.35], [-1.1, -0.2, 1.57, 2.09], 1360, cab('sweep', 'tubes', 'tablet', 'slats', 'knobs', 'sport', 'round', COAL, ASH, [0.21, 0.23, 0.28], PALE, 'metal', { accent: [0.3, 0.55, 0.95], needle: [0.3, 0.75, 1] }), { soft: 1, mu: 0.96 }),
  // Taller cars
  poyraz: make(['FIORA', 'POYRAZ 1.6', 'CROSSOVER'], ['d115', 'dieselSix'], [2.19, 0.9, 1.02, 1.56, 1.32], [-1.04, -0.24, 1.57, 2.09], 1350, cab('sweep', 'digital', 'tablet', 'slats', 'knobs', 'comfort', 'round', ASH, NIGHTY, [0.27, 0.29, 0.31], PALE, 'plain', { accent: [0.95, 0.45, 0.12], charm: 'eye' })),
  kaptan: make(['RAVEAU', 'KAPTAN 1.3', 'KÜÇÜK SUV'], ['t130', 'twin'], [2.12, 0.9, 1.06, 1.6, 1.32], [-1.06, -0.28, 1.50, 2.02], 1260, cab('shelf', 'digital', 'tall', 'slats', 'toggles', 'comfort', 'shield', COAL, [0.5, 0.45, 0.4], [0.45, 0.4, 0.35], PALE, 'paint', { accent: [0.85, 0.42, 0.15], glow: [1, 0.55, 0.2] })),
  terra: make(['WENDAU', 'TERRA 1.5', 'KOMPAKT SUV'], ['t150', 'twin'], [2.12, 0.91, 1.05, 1.58, 1.295], [-1.04, -0.24, 1.50, 2.02], 1320, cab('shelf', 'digital', 'tablet', 'slats', 'touch', 'plain', 'flat', COAL, ASH, [0.33, 0.33, 0.35], PALE, 'paint', { accent: [0.3, 0.42, 0.55], flat: true })),
  viraj: make(['FAIRLOW', 'VİRAJ 1.0', 'SPOR CROSSOVER'], ['t130', 'six'], [2.093, 0.902, 1.04, 1.55, 1.294], [-1.06, -0.24, 1.47, 1.99], 1240, cab('sweep', 'panel', 'tablet', 'round', 'knobs', 'sport', 'flat', COAL, INK, [0.24, 0.24, 0.27], NIGHTY, 'carbon', { accent: [0.35, 0.65, 1], flat: true }), { soft: 1, mu: 0.95 }),
  cerid: make(['TOMARI', 'CERİD 1.8', 'HİBRİT COUPE SUV'], ['h120', 'cvt'], [2.18, 0.915, 1.06, 1.57, 1.32], [-1.08, -0.2, 1.32, 2.08], 1430, cab('wedge', 'tubes', 'tablet', 'tall', 'buttons', 'sport', 'round', INK, [0.28, 0.2, 0.2], [0.2, 0.17, 0.18], NIGHTY, 'plain', { accent: [0.45, 0.75, 1], glow: [0.35, 0.6, 0.95] })),
  duman: make(['KARPAT', 'DUMAN 1.3', 'ARAZİ SUV'], ['t130', 'six', 'all'], [2.17, 0.905, 1.09, 1.67, 1.33], [-1.0, -0.32, 1.61, 2.07], 1380, cab('upright', 'digital', 'tablet', 'tall', 'knobs', 'plain', 'block', ASH, [0.33, 0.34, 0.3], [0.34, 0.36, 0.3], PALE, 'plain', { accent: [0.55, 0.6, 0.4] })),
  kasgar: make(['NISHIRO', 'KAŞGAR 1.3', 'AİLE SUV'], ['t150', 'cvt'], [2.213, 0.917, 1.08, 1.64, 1.333], [-1.06, -0.24, 1.65, 2.11], 1430, cab('layers', 'tubes', 'tablet', 'slats', 'knobs', 'comfort', 'flat', COAL, [0.44, 0.4, 0.36], [0.4, 0.36, 0.32], PALE, 'wood', { accent: [0.95, 0.65, 0.3], ink: [0.9, 0.95, 1], flat: true })),
  massif: make(['LEONCE', 'MASSİF 1.2', 'AİLE SUV'], ['t130', 'eight'], [2.225, 0.92, 1.08, 1.63, 1.338], [-1.04, -0.2, 1.67, 2.13], 1410, cab('layers', 'high', 'wide', 'slats', 'piano', 'ribbed', 'flat', INK, [0.25, 0.26, 0.29], [0.32, 0.31, 0.3], NIGHTY, 'cloth', { accent: [0.4, 0.8, 0.95], glow: [0.25, 0.75, 0.9], spokes: 2, small: true, flat: true })),
  taiga: make(['WENDAU', 'TAİGA 2.0', 'AİLE SUV'], ['d150', 'twin', 'all'], [2.255, 0.92, 1.08, 1.68, 1.34], [-1.04, -0.28, 1.69, 2.15], 1600, cab('shelf', 'digital', 'built', 'slats', 'touch', 'comfort', 'round', INK, STONE, [0.3, 0.27, 0.25], PALE, 'wood', { accent: [0.95, 0.95, 1] })),
  spora: make(['SEORAN', 'SPORA 1.6', 'AİLE SUV'], ['t150', 'twin'], [2.257, 0.93, 1.08, 1.65, 1.34], [-1.04, -0.22, 1.70, 2.16], 1530, cab('wing', 'panel', 'wide', 'tall', 'touch', 'sport', 'flat', INK, [0.34, 0.3, 0.28], [0.26, 0.25, 0.26], NIGHTY, 'metal', { accent: [1, 0.55, 0.3], spokes: 2, flat: true })),
  turan: make(['HANARO', 'TURAN 1.6', 'AİLE SUV'], ['t180', 'twin', 'all'], [2.25, 0.932, 1.09, 1.65, 1.34], [-1.06, -0.22, 1.69, 2.15], 1610, cab('wing', 'panel', 'built', 'strip', 'touch', 'ribbed', 'round', COAL, [0.6, 0.58, 0.55], [0.58, 0.55, 0.5], PALE, 'cloth', { accent: [0.5, 0.95, 0.85], glow: [0.35, 0.85, 0.8], spokes: 4 })),
  bozkir: make(['ANKA', 'BOZKIR E', 'YERLİ ELEKTRİKLİ SUV'], ['ev', 'none', 'rear'], [2.3, 0.945, 1.09, 1.67, 1.445], [-1.12, -0.24, 1.74, 2.20], 1950, cab('shelf', 'panel', 'wide', 'strip', 'touch', 'ribbed', 'flat', INK, [0.62, 0.6, 0.57], [0.6, 0.58, 0.55], PALE, 'metal', { accent: [0.3, 0.85, 1], glow: [0.25, 0.7, 1], spokes: 2, flat: true }), { height: 0.5, mu: 0.95 }),
  // The latest arrivals
  safir: make(['SKARPA', 'SAFİR 2.0', 'BÜYÜK SEDAN'], ['d150', 'twin'], [2.43, 0.925, 0.98, 1.47, 1.42], [-1.02, -0.16, 1.2, 2.06], 1540, cab('wing', 'digital', 'wide', 'slats', 'toggles', 'comfort', 'round', INK, [0.5, 0.36, 0.24], [0.52, 0.37, 0.24], CREAMY, 'wood', { accent: [0.4, 0.9, 0.6], glow: [0.5, 1, 0.7], spokes: 2 }), { soft: 1.14 }),
  cadde: make(['SEORAN', 'CADDE 1.5', 'KOMPAKT HATCHBACK'], ['t150', 'twin'], [2.155, 0.9, 0.98, 1.45, 1.325], [-1.04, -0.2, 1.53, 2.05], 1300, cab('layers', 'dials', 'tablet', 'tall', 'buttons', 'sport', 'shield', COAL, INK, [0.2, 0.2, 0.22], PALE, 'metal', { accent: [0.95, 0.25, 0.2] }), { mu: 0.96 }),
  pazar: make(['FIORA', 'PAZAR 1.6', 'HAFİF TİCARİ'], ['d115', 'dieselSix'], [2.2, 0.915, 1.06, 1.8, 1.36], [-1.3, -0.62, 1.98, 2.12], 1430, cab('upright', 'dials', 'tablet', 'round', 'knobs', 'plain', 'block', ASH, STONE, [0.28, 0.3, 0.34], PALE, 'plain', { style: 'plain', ink: [1, 0.85, 0.6], charm: 'eye' }), { height: 0.66, mu: 0.9 }),
  dalga: make(['LEONCE', 'DALGA 1.2', 'KÜÇÜK SUV'], ['t130', 'eight'], [2.15, 0.9, 1.04, 1.56, 1.303], [-1.04, -0.24, 1.55, 2.05], 1270, cab('layers', 'high', 'built', 'slats', 'piano', 'comfort', 'flat', COAL, [0.22, 0.24, 0.28], [0.25, 0.27, 0.32], NIGHTY, 'carbon', { accent: [0.95, 0.75, 0.2], glow: [0.95, 0.7, 0.2], spokes: 2, small: true, flat: true })),
  kayra: make(['OSTERA', 'KAYRA 1.2', 'KÜÇÜK SUV'], ['t130', 'six'], [2.076, 0.9, 1.03, 1.54, 1.28], [-1.02, -0.26, 1.49, 1.99], 1240, cab('wedge', 'panel', 'built', 'slats', 'knobs', 'plain', 'flat', COAL, ASH, [0.26, 0.27, 0.27], PALE, 'paint', { accent: [0.45, 0.8, 0.35], glow: [0.6, 0.95, 0.4], spokes: 2 }), { mu: 0.94 }),
  kumsal: make(['HANARO', 'KUMSAL 1.0', 'KÜÇÜK CROSSOVER'], ['t100', 'twin'], [2.09, 0.89, 1.02, 1.5, 1.29], [-1.06, -0.24, 1.48, 1.99], 1190, cab('sweep', 'digital', 'tablet', 'strip', 'buttons', 'plain', 'block', ASH, STONE, [0.3, 0.36, 0.38], PALE, 'cloth', { accent: [0.3, 0.8, 0.85], glow: [0.3, 0.8, 0.9] })),
  meltem: make(['KAZENO', 'MELTEM 1.5', 'HİBRİT SUV'], ['h120', 'cvt'], [2.17, 0.895, 1.07, 1.58, 1.305], [-1.12, -0.26, 1.46, 2.06], 1380, cab('shelf', 'tubes', 'tablet', 'round', 'buttons', 'comfort', 'round', COAL, [0.36, 0.37, 0.38], [0.33, 0.34, 0.36], PALE, 'metal', { accent: [0.85, 0.2, 0.15], ink: [0.9, 0.95, 1] })),
  kodan: make(['SKARPA', 'KODAN 2.0', 'BÜYÜK SUV'], ['d150', 'twin', 'all'], [2.35, 0.94, 1.1, 1.69, 1.395], [-1.06, -0.26, 1.82, 2.27], 1700, cab('upright', 'digital', 'wide', 'tall', 'toggles', 'comfort', 'round', COAL, [0.46, 0.4, 0.33], [0.4, 0.34, 0.27], CREAMY, 'wood', { accent: [0.55, 0.85, 0.6], spokes: 2 })),
  altay: make(['SHENLU', 'ALTAY 1.6', 'AİLE SUV'], ['t180', 'twin'], [2.28, 0.93, 1.09, 1.68, 1.345], [-1.06, -0.22, 1.74, 2.2], 1560, cab('wing', 'panel', 'wide', 'turbine', 'piano', 'ribbed', 'shield', INK, [0.5, 0.2, 0.16], [0.46, 0.18, 0.15], NIGHTY, 'wood', { accent: [0.95, 0.75, 0.5], glow: [0.95, 0.55, 0.3], flat: true })),
  meridyen: make(['VOLTERA', 'MERİDYEN E', 'ELEKTRİKLİ CROSSOVER'], ['ev', 'none', 'rear'], [2.375, 0.96, 1.04, 1.62, 1.445], [-1.28, -0.2, 1.16, 2.18], 1910, cab('shelf', 'high', 'wide', 'strip', 'touch', 'plain', 'round', INK, [0.82, 0.81, 0.79], [0.8, 0.79, 0.77], PALE, 'wood', { accent: [0.95, 0.97, 1], glow: [0.8, 0.9, 1], spokes: 2, small: true }), { height: 0.48, mu: 0.97, soft: 1.02 }),
});
for (const [id, spec] of Object.entries(CARS)) spec.look = LOOKS[id];
// In the garage the models of a maker stand together
export const MAKERS = [...new Set(Object.values(CARS).map(c => c.brand))];
export const GARAGE = MAKERS.flatMap(m => Object.keys(CARS).filter(k => CARS[k].brand === m));

// What the owner can set, for each car on its own: whole steps between least and most, 0 as it left the factory
export const TUNING = [
  { key: 'torque', label: 'TORK', least: -3, most: 6, show: n => (n > 0 ? '+' : '') + n * 10 + '%' },
  { key: 'final', label: 'VİTES ORANI', least: -3, most: 3, show: n => (n ? (n > 0 ? 'KISA ' : 'UZUN ') + Math.abs(n) : 'FABRİKA') },
  { key: 'grip', label: 'LASTİK', least: -2, most: 3, show: n => (n ? (n > 0 ? 'TUTUCU ' : 'SERT ') + Math.abs(n) : 'FABRİKA') },
  { key: 'springs', label: 'SÜSPANSİYON', least: -3, most: 3, show: n => (n ? (n > 0 ? 'SERT ' : 'YUMUŞAK ') + Math.abs(n) : 'FABRİKA') },
  { key: 'wheel', label: 'DİREKSİYON', least: -3, most: 3, show: n => (n ? (n > 0 ? 'ÇEVİK ' : 'SAKİN ') + Math.abs(n) : 'FABRİKA') },
];
export const setting = (set, t) => Math.max(t.least, Math.min(t.most, Math.round(set?.[t.key]) || 0));
export function tuned(id, set) {
  const spec = CARS[id], [pull, final, grip, springs, wheel] = TUNING.map(t => setting(set, t));
  return { ...spec, torque: spec.torque.map(([n, t]) => [n, t * (1 + pull * 0.1)]), final: spec.final * (1 + final * 0.06), mu: spec.mu * (1 + grip * 0.05), soft: spec.soft * (1 - springs * 0.12), turn: 1 + wheel * 0.1 };
}

export const PAINT_NAMES = ['BEYAZ', 'GRİ', 'SİYAH', 'KIRMIZI', 'LACİVERT', 'PETROL', 'BEJ'];
export const PAINT = [
  [0.88, 0.89, 0.9], [0.45, 0.48, 0.52], [0.13, 0.14, 0.17], [0.62, 0.1, 0.1], [0.14, 0.27, 0.5], [0.1, 0.42, 0.42], [0.72, 0.62, 0.42],
];
