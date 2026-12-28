// Vehicle specs in real units: metres, kilograms, newton metres. -z is the nose.
// Makes and models are fictional: they borrow the mood of cars seen on Turkish roads, never a real name, badge or grille.
// box: every car has the gearbox it left the factory with. torque: [rpm, Nm] points of the full-throttle curve.
// fuel sets the sound of the engine. drive: which wheels pull.
// inside: colours and fittings of the cabin.
// max is the end of the speedometer in m/s; the real top speed follows from power and drag.
const look = {
  nose: [[0, 0.56], [0.05, 0.8], [0.35, 0.91]], tail: [[0.06, 1.0], [0.03, 0.94], [0, 0.56]],
  taper: 0.16, shoulder: 0.9, tumble: 0.17, win: [[0.12, 0.47], [0.51, 0.82]], doors: 4,
  lamps: 'projector', grille: 'mouth', rear: 'block', bumper: 'moulded', rim: 'five', trim: 'black',
};

export const CARS = {
  kervan: {
    inside: { style: 'old', pad: [0.13, 0.12, 0.12], low: [0.34, 0.22, 0.15], seat: [0.46, 0.3, 0.2], lining: [0.74, 0.68, 0.56], trim: 'wood', spokes: 2, round: true, lace: true, charm: 'beads', ink: [0.85, 0.95, 0.7] },
    brand: 'TURNA', name: 'KERVAN 1.6', type: 'ESKİ TOPRAK SEDAN', box: 'manual', drive: 'rear', fuel: 'BENZİN',
    half: 2.13, wide: 0.82, belt: 0.93, roof: 1.42, cabin: [-0.82, -0.35, 0.92, 1.35], axle: 1.21, circles: [1.2, 0, -1.2], radius: 0.88,
    mass: 1010, bal: 0.53, tall: false, height: 0.55, mu: 0.83, cda: 0.78, soft: 1.35, max: 50,
    torque: [[800, 88], [2000, 115], [3000, 124], [4200, 120], [5600, 100], [6200, 80]],
    ratios: [3.67, 2.1, 1.36, 1, 0.84], back: 3.5, final: 3.9, redline: 6200, idle: 850, shift: 0.5,
    look: {
      ...look, nose: [[0, 0.56], [0.03, 0.82], [0.1, 0.87]], tail: [[0.08, 0.93], [0.02, 0.9], [0, 0.56]], taper: 0.05, shoulder: 0.95, tumble: 0.12,
      lamps: 'round', grille: 'slats', bumper: 'black', rim: 'steel', trim: 'chrome',
    },
  },
  avrupa: {
    inside: { style: 'plain', pad: [0.15, 0.16, 0.19], low: [0.27, 0.29, 0.34], seat: [0.3, 0.34, 0.46], lining: [0.62, 0.63, 0.64], trim: 'plain', spokes: 2, charm: 'beads', ink: [1, 0.72, 0.35] },
    brand: 'RAVEAU', name: 'AVRUPA 1.4', type: "90'LAR SEDANI", box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.13, wide: 0.85, belt: 0.95, roof: 1.41, cabin: [-0.95, -0.28, 0.98, 1.5], axle: 1.27, circles: [1.19, 0, -1.19], radius: 0.91,
    mass: 1040, bal: 0.62, tall: false, height: 0.52, mu: 0.88, cda: 0.62, soft: 1.22, max: 56,
    torque: [[800, 76], [2000, 98], [2750, 107], [4000, 105], [5750, 98], [6300, 80]],
    ratios: [3.73, 2.05, 1.32, 0.97, 0.79], back: 3.55, final: 4.07, redline: 6300, idle: 800, shift: 0.45,
    look: {
      ...look, nose: [[0, 0.56], [0.04, 0.76], [0.2, 0.84]], tail: [[0.1, 1.0], [0.03, 0.95], [0, 0.56]], taper: 0.09, shoulder: 0.93, tumble: 0.14,
      win: [[0.1, 0.46], [0.5, 0.83]], lamps: 'square', grille: 'closed', rear: 'block', rim: 'cover',
    },
  },
  imbat: {
    inside: { style: 'plain', pad: [0.23, 0.23, 0.24], low: [0.47, 0.46, 0.43], seat: [0.36, 0.38, 0.4], lining: [0.72, 0.71, 0.67], trim: 'metal', spokes: 3, round: true, charm: 'eye', ink: [1, 0.6, 0.25] },
    brand: 'FIORA', name: 'İMBAT 1.4', type: 'EKONOMİK SEDAN', box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.09, wide: 0.85, belt: 0.98, roof: 1.49, cabin: [-1.0, -0.3, 0.98, 1.52], axle: 1.22, circles: [1.15, 0, -1.15], radius: 0.91,
    mass: 1090, bal: 0.61, tall: false, height: 0.55, mu: 0.89, cda: 0.68, soft: 1.2, max: 56,
    torque: [[800, 82], [2000, 106], [3000, 115], [4500, 108], [6000, 91], [6500, 74]],
    ratios: [3.91, 2.16, 1.48, 1.12, 0.9], back: 3.8, final: 3.9, redline: 6500, idle: 800, shift: 0.44,
    look: {
      ...look, nose: [[0, 0.56], [0.05, 0.8], [0.28, 0.9]], tail: [[0.14, 1.04], [0.03, 1.0], [0, 0.56]], taper: 0.14,
      win: [[0.11, 0.47], [0.51, 0.84]], lamps: 'projector', grille: 'slats', rear: 'tall', rim: 'steel',
    },
  },
  lodos: {
    inside: { style: 'plain', pad: [0.17, 0.17, 0.19], low: [0.36, 0.36, 0.38], seat: [0.24, 0.28, 0.36], lining: [0.66, 0.65, 0.62], trim: 'plain', spokes: 3, charm: 'eye' },
    brand: 'FIORA', name: 'LODOS 1.4', type: 'AİLE SEDANI', box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.27, wide: 0.9, belt: 0.98, roof: 1.49, cabin: [-1.0, -0.2, 1.1, 1.8], axle: 1.32, circles: [1.3, 0, -1.3], radius: 0.95,
    mass: 1230, bal: 0.61, tall: false, height: 0.54, mu: 0.92, cda: 0.66, soft: 1.15, max: 61,
    torque: [[800, 82], [2000, 108], [3500, 122], [4500, 127], [5500, 119], [6500, 96]],
    ratios: [4.1, 2.16, 1.48, 1.12, 0.92, 0.77], back: 3.8, final: 3.9, redline: 6500, idle: 800, shift: 0.42,
    look: { ...look, tail: [[0.22, 1.02], [0.03, 0.98], [0, 0.56]], grille: 'slats', rim: 'cover' },
  },
  breton: {
    inside: { style: 'modern', pad: [0.14, 0.14, 0.16], low: [0.24, 0.26, 0.3], seat: [0.22, 0.25, 0.3], lining: [0.68, 0.68, 0.67], trim: 'paint', accent: [0.2, 0.62, 0.66], spokes: 3, round: true, screen: true },
    brand: 'RAVEAU', name: 'BRETON 1.5', type: 'HATCHBACK', box: 'manual', drive: 'front', fuel: 'DİZEL',
    half: 2.08, wide: 0.89, belt: 0.97, roof: 1.46, cabin: [-1.05, -0.25, 1.22, 1.88], axle: 1.3, circles: [1.15, 0, -1.15], radius: 0.94,
    mass: 1205, bal: 0.62, tall: false, height: 0.54, mu: 0.93, cda: 0.65, soft: 1.12, max: 56,
    torque: [[800, 95], [1500, 210], [1750, 240], [2750, 235], [3500, 195], [4000, 165], [4600, 110]],
    ratios: [3.73, 1.95, 1.23, 0.9, 0.71, 0.58], back: 3.55, final: 4.07, redline: 4600, idle: 800, shift: 0.42,
    look: { ...look, nose: [[0, 0.56], [0.06, 0.78], [0.4, 0.9]], lamps: 'led', grille: 'closed', rear: 'strip', spoiler: 'roof', trim: 'black' },
  },
  akari: {
    inside: { style: 'sport', pad: [0.09, 0.09, 0.1], low: [0.13, 0.13, 0.15], seat: [0.14, 0.14, 0.16], lining: [0.3, 0.3, 0.32], trim: 'metal', accent: [0.86, 0.14, 0.12], spokes: 3, needle: [1, 0.35, 0.1] },
    brand: 'KAZENO', name: 'AKARI 1.6', type: 'SPORTİF SEDAN', box: 'manual', drive: 'front', fuel: 'BENZİN',
    half: 2.28, wide: 0.89, belt: 0.95, roof: 1.42, cabin: [-1.15, -0.2, 0.98, 1.84], axle: 1.35, circles: [1.33, 0, -1.33], radius: 0.93,
    mass: 1210, bal: 0.6, tall: false, height: 0.49, mu: 0.97, cda: 0.62, soft: 0.9, max: 61,
    torque: [[800, 100], [2500, 140], [4300, 152], [5500, 146], [6500, 134], [6900, 112]],
    ratios: [3.46, 1.87, 1.24, 0.95, 0.73], back: 3.2, final: 4.29, redline: 6900, idle: 780, shift: 0.32,
    look: {
      ...look, nose: [[0, 0.54], [0.08, 0.73], [0.45, 0.86]], tail: [[0.2, 1.01], [0.04, 0.97], [0, 0.56]], win: [[0.14, 0.48], [0.51, 0.8]],
      lamps: 'led', grille: 'slats', rear: 'claw', spoiler: 'lip', rim: 'black',
    },
  },
  boram: {
    inside: { style: 'plain', pad: [0.2, 0.19, 0.19], low: [0.58, 0.52, 0.44], seat: [0.6, 0.54, 0.45], lining: [0.74, 0.71, 0.64], trim: 'metal', spokes: 3, charm: 'eye', ink: [0.6, 0.85, 1] },
    brand: 'HANARO', name: 'BORAM 1.4', type: 'ŞEHİR HATCHBACK', box: 'auto', drive: 'front', fuel: 'BENZİN',
    half: 1.99, wide: 0.86, belt: 0.98, roof: 1.49, cabin: [-1.05, -0.32, 1.2, 1.78], axle: 1.27, circles: [1.1, 0, -1.1], radius: 0.91,
    mass: 1090, bal: 0.61, tall: false, height: 0.55, mu: 0.91, cda: 0.66, soft: 1.1, max: 56,
    torque: [[800, 92], [2500, 122], [4200, 134], [5500, 125], [6000, 116], [6400, 98]],
    ratios: [2.85, 1.58, 1, 0.72], back: 2.4, final: 4.1, redline: 6400, idle: 750, shift: 0.4,
    look: { ...look, nose: [[0, 0.56], [0.05, 0.82], [0.3, 0.93]], lamps: 'projector', grille: 'mouth', rear: 'block', spoiler: 'roof', rim: 'cover', bumper: 'moulded' },
  },
  hikawa: {
    inside: { style: 'modern', pad: [0.2, 0.21, 0.23], low: [0.5, 0.51, 0.53], seat: [0.42, 0.43, 0.46], lining: [0.72, 0.73, 0.73], trim: 'metal', accent: [0.3, 0.72, 0.95], spokes: 3, screen: true, digital: true },
    brand: 'TOMARI', name: 'HİKAWA 1.8', type: 'HİBRİT SEDAN', box: 'auto', drive: 'front', fuel: 'HİBRİT',
    half: 2.31, wide: 0.89, belt: 0.98, roof: 1.44, cabin: [-1.1, -0.2, 1.05, 1.86], axle: 1.35, circles: [1.35, 0, -1.35], radius: 0.94,
    mass: 1370, bal: 0.59, tall: false, height: 0.51, mu: 0.94, cda: 0.58, soft: 1.12, max: 56,
    torque: [[500, 190], [1500, 205], [3000, 195], [4000, 180], [5200, 165], [5600, 140]],
    ratios: [3.5, 2.5, 1.8, 1.33, 1, 0.76], back: 3.2, final: 3.5, redline: 5600, idle: 900, shift: 0.16,
    look: { ...look, nose: [[0, 0.54], [0.07, 0.76], [0.4, 0.9]], tail: [[0.24, 1.02], [0.04, 0.99], [0, 0.56]], lamps: 'led', grille: 'mouth', rear: 'strip', rim: 'aero' },
  },
  silvan: {
    inside: { style: 'modern', pad: [0.1, 0.1, 0.11], low: [0.2, 0.15, 0.12], seat: [0.36, 0.23, 0.15], lining: [0.5, 0.49, 0.47], trim: 'metal', accent: [0.88, 0.9, 0.95], spokes: 3, screen: true },
    brand: 'FALKENAU', name: 'SİLVAN 2.0', type: 'STEYŞIN', box: 'auto', drive: 'all', fuel: 'DİZEL',
    half: 2.36, wide: 0.92, belt: 0.99, roof: 1.45, cabin: [-1.05, -0.28, 1.72, 2.16], axle: 1.41, circles: [1.38, 0, -1.38], radius: 0.97,
    mass: 1640, bal: 0.55, tall: false, height: 0.52, mu: 0.98, cda: 0.62, soft: 0.96, max: 67,
    torque: [[800, 150], [1750, 320], [3000, 330], [3500, 300], [4200, 235], [4700, 170]],
    ratios: [3.56, 2.4, 1.6, 1.15, 0.86, 0.68, 0.56], back: 3.2, final: 4.1, redline: 4700, idle: 780, shift: 0.18,
    look: {
      ...look, nose: [[0, 0.56], [0.04, 0.82], [0.34, 0.93]], win: [[0.09, 0.37], [0.4, 0.65], [0.68, 0.91]],
      lamps: 'led', grille: 'mouth', rear: 'claw', rack: true, rim: 'turbine', trim: 'chrome',
    },
  },
  regent: {
    inside: { style: 'lux', pad: [0.15, 0.12, 0.1], low: [0.62, 0.52, 0.4], seat: [0.68, 0.57, 0.43], lining: [0.76, 0.71, 0.62], trim: 'wood', accent: [0.95, 0.8, 0.5], spokes: 4, screen: true },
    brand: 'MARSTEN', name: 'REGENT 200', type: 'ÜST SINIF SEDAN', box: 'auto', drive: 'rear', fuel: 'BENZİN',
    half: 2.4, wide: 0.93, belt: 0.99, roof: 1.45, cabin: [-1.0, -0.25, 1.05, 1.85], axle: 1.44, circles: [1.4, 0, -1.4], radius: 0.98,
    mass: 1590, bal: 0.52, tall: false, height: 0.52, mu: 0.97, cda: 0.6, soft: 1, max: 72,
    torque: [[800, 170], [1600, 290], [4000, 300], [5000, 270], [6000, 215], [6300, 190]],
    ratios: [4.38, 2.86, 1.92, 1.37, 1, 0.82, 0.73], back: 3.4, final: 3.07, redline: 6300, idle: 700, shift: 0.22,
    look: {
      ...look, nose: [[0, 0.56], [0.04, 0.84], [0.3, 0.94]], tail: [[0.3, 1.03], [0.04, 1.0], [0, 0.56]],
      win: [[0.12, 0.47], [0.5, 0.82]], grille: 'shield', rim: 'turbine', trim: 'chrome',
    },
  },
};
export const GARAGE = Object.keys(CARS);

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
