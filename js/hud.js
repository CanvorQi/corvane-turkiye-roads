// 2D overlay in the Corvane style: pixel font, enamel plates, gauges, radar, map and menus. Drawn on a coarse grid of its own.
import { eachRun, textWidth, upper } from './font.js';
import { LAND_BOX, PLACES, RUNS, SCALE, SIDES, STEP, STOPS, limitAt, numberAt, relief, road, runOf, townAt } from './world.js';

export const YELLOW = '#f2c14e', WHITE = '#f6efdc', RED = '#e8443a', DIM = '#a8adbd';
// Colours of a Turkish road sign: blue enamel with a cream line; the ribbon is red, cream and turquoise
const INK = '#0c1226', ENAMEL = '#1b4f9c', RIM = '#d9d2bd', NIGHT = 'rgba(12,18,38,.82)', EDGE = '#2f6f86', FLAG = ['#d8342c', '#f6efdc', '#1f8f9c'];
const RADAR = 11;                           // metres to a pixel on the radar

// Heights as map colours, from the plain to the peaks
const TINTS = [[0, [44, 74, 66]], [150, [58, 88, 66]], [450, [92, 98, 66]], [900, [126, 112, 76]], [1400, [150, 134, 100]], [2100, [206, 202, 190]]];
function tint(h) {
  let i = 1;
  while (i < TINTS.length - 1 && h > TINTS[i][0]) i++;
  const [a, p] = TINTS[i - 1], [b, q] = TINTS[i], t = Math.max(0, Math.min(1, (h - a) / (b - a)));
  return p.map((v, k) => v + (q[k] - v) * t);
}

export class Hud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hits = [];
    this.zoom = 0; this.pan = [0, 0];
  }

  text(str, x, y, color = WHITE, scale = 1, align = 0, shadow = '#000') {
    const c = this.ctx, s = upper(str);
    x = Math.round(x - align * textWidth(s) * scale); y = Math.round(y);
    for (const [d, col] of [[scale, shadow], [0, color]]) {
      if (!col) continue;
      c.fillStyle = col;
      eachRun(s, (i, row, n) => c.fillRect(x + i * scale + d, y + row * scale + d, n * scale, scale));
    }
  }

  // Enamel sign with a rim and clipped corners
  plate(x, y, w, h, fill = ENAMEL, rim = RIM) {
    const c = this.ctx;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = rim; c.fillRect(x + 1, y, w - 2, h); c.fillRect(x, y + 1, w, h - 2);
    c.fillStyle = fill; c.fillRect(x + 2, y + 1, w - 4, h - 2); c.fillRect(x + 1, y + 2, w - 2, h - 4);
  }

  // Round shape without soft edges
  disc(cx, cy, r, color) {
    this.ctx.fillStyle = color;
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r + r * 0.6 - y * y)); this.ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }

  // Centred text, wrapped on words to fit the screen
  wrapped(str, y, color, max = this.canvas.width - 16) {
    let line = '';
    for (const word of [...str.split(' '), null]) {
      if (word === null || (line && (line + ' ' + word).length * 6 > max)) {
        this.text(line, this.canvas.width / 2, y, color, 1, 0.5);
        y += 12; line = word;
      } else line = line ? line + ' ' + word : word;
    }
    return y;
  }

  bar(x, y, w, label, value, color) {
    const c = this.ctx;
    x = Math.round(x);
    if (label) { this.text(label, x, y); y += 10; }
    c.fillStyle = '#000'; c.fillRect(x, y, w, 7);
    c.fillStyle = '#383430'; c.fillRect(x + 1, y + 1, w - 2, 5);
    c.fillStyle = color; c.fillRect(x + 1, y + 1, Math.round((w - 2) * Math.max(0, Math.min(100, value)) / 100), 5);
  }

  // ---------- Map ----------

  // Shaded land with the roads on it, w x h pixels around (cx, cz) at s metres per pixel
  // legs: the way to be driven, drawn over the roads
  plan(w, h, cx, cz, s, bold, legs = []) {
    const m = document.createElement('canvas');
    m.width = w; m.height = h;
    const c = m.getContext('2d'), img = c.createImageData(w, h), d = img.data, x0 = cx - w / 2 * s, z0 = cz - h / 2 * s, e = Math.max(s, 40);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const x = x0 + (u + 0.5) * s, z = z0 + (v + 0.5) * s, q = relief(x, z), o = (v * w + u) * 4;
      let col = [12, 18, 38];
      if (q === -1) col = [58, 118, 160];
      else if (q !== null) { const a = relief(x - e, z), b = relief(x, z - e), k = 1 + Math.max(-0.28, Math.min(0.28, ((q - (a ?? q)) + (q - (b ?? q))) / e * 0.35)); col = tint(q).map(t => t * Math.round(k * 8) / 8); }
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    const line = (pts, size, col) => {
      c.fillStyle = col;
      let p = null;
      for (const q of pts) {
        const u = (q.x - x0) / s, v = (q.z - z0) / s;
        if (p && (u > -9 && u < w + 9 && v > -9 && v < h + 9)) { const n = Math.max(1, Math.ceil(Math.hypot(u - p[0], v - p[1]))); for (let i = 0; i < n; i++) c.fillRect(Math.round(p[0] + (u - p[0]) * i / n - size / 2), Math.round(p[1] + (v - p[1]) * i / n - size / 2), size, size); }
        p = [u, v];
      }
    };
    if (s < 30) for (const q of SIDES) if (!q.street || s < 14) line(q.pts, bold, '#c8c2b0');
    const lines = RUNS.map(r => road.slice(r.first, r.last + 1));
    for (const l of lines) line(l, bold + 2, INK);
    for (const l of lines) line(l, bold, legs.length ? '#c98f3a' : YELLOW);
    for (const { from, to } of legs) line(road.slice(Math.floor(Math.min(from, to) / STEP), Math.ceil(Math.max(from, to) / STEP) + 1), bold + 1, '#ffe9a8');
    return m;
  }

  // Full-screen map of the route; the game waits behind it
  // trip: { name, way, whole }: where to, what is left of the way and how long it was
  fullMap(car, at, touch, trip) {
    const { width: W, height: H } = this.canvas, c = this.ctx, top = 17, foot = 29, room = H - top - foot, fit = Math.max(LAND_BOX.w / W, LAND_BOX.h / room), s = [fit, fit / 3, fit / 9][this.zoom];
    const hold = (v, a, len, view) => (view >= len ? a + len / 2 : Math.max(a + view / 2, Math.min(a + len - view / 2, v)));
    const cx = hold(car.x + this.pan[0], LAND_BOX.x, LAND_BOX.w, W * s), cz = hold(car.z + this.pan[1], LAND_BOX.z, LAND_BOX.h, room * s);
    this.pan = this.zoom ? [cx - car.x, cz - car.z] : [0, 0];
    const key = [W, H, this.zoom, Math.round(cx / s), Math.round(cz / s), trip.name, Math.round(at.s / 250)].join();
    if (this.fullKey !== key) { this.full = this.plan(W, room, cx, cz, s, this.zoom ? 3 : 2, trip.way.legs); this.fullKey = key; }
    c.fillStyle = INK; c.fillRect(0, 0, W, H);
    c.drawImage(this.full, 0, top);
    const px = (x, z) => [Math.round(W / 2 + (x - cx) / s), Math.round(top + room / 2 + (z - cz) / s)];

    // Names: cities first, then districts, then villages, each only where it does not cover another
    const taken = [], names = [...PLACES].sort((a, b) => b.size - a.size), extra = this.zoom > 1 ? SIDES.filter(q => q.name).map(q => ({ name: q.name, size: 0, x: q.pts.at(-1).x, z: q.pts.at(-1).z })) : [];
    for (const p of [...names, ...extra]) {
      const [u, v] = px(p.x, p.z), half = p.name.length * 3 + 2;
      if (u < 0 || u > W || v < top + 4 || v > H - foot - 4) continue;
      const r = p.size > 2 ? 2 : p.size > 1 ? 1 : 0;
      c.fillStyle = '#000'; c.fillRect(u - r - 1, v - r - 1, r * 2 + 3, r * 2 + 3); c.fillStyle = p.size > 2 ? RED : WHITE; c.fillRect(u - r, v - r, r * 2 + 1, r * 2 + 1);
      if (!this.zoom && p.size < 2) continue;
      const x = Math.max(half + 1, Math.min(W - half - 1, u)), y = [v - 13, v + 7, v - 23, v + 17].find(y => y > top + 3 && y < H - foot - 10 && !taken.some(q => Math.abs(q[0] - x) < q[2] + half && Math.abs(q[1] - y) < 11));
      if (y === undefined) continue;
      taken.push([x, y, half]);
      this.text(p.name, x, y, p.name === trip.name ? '#8ef0b0' : p.size > 2 ? YELLOW : p.size ? WHITE : DIM, 1, 0.5, INK);
    }
    // You are here
    const [u, v] = px(car.x, car.z), sin = Math.sin(car.h), cos = -Math.cos(car.h);
    if (performance.now() % 900 < 650) for (const [col, g] of [['#000', 2], ['#fff', 0]]) {
      c.fillStyle = col; c.beginPath();
      for (const [f, r] of [[7 + g, 0], [-5 - g, 5 + g], [-2, 0], [-5 - g, -5 - g]]) c.lineTo(u + sin * f - cos * r, v + cos * f + sin * r);
      c.fill();
    }

    c.fillStyle = INK; c.fillRect(0, 0, W, top); c.fillRect(0, H - foot, W, foot);
    this.plate(4, 2, 48, 13); this.text('HARİTA', 28, 5, WHITE, 1, 0.5, null);
    this.text(touch ? 'DOKUN: YAKINLAŞTIR' : W < 300 ? 'Z  M' : this.zoom ? 'OKLAR: GEZ  Z: YAKINLIK  M: KAPAT' : 'Z: YAKINLAŞTIR  M: KAPAT', W - (touch ? 58 : 6), 5, DIM, 1, 1);
    if (touch) { this.plate(W - 52, 2, 48, 13); this.text('KAPAT', W - 28, 5, WHITE, 1, 0.5, null); }
    // How far along the way
    const bar = W - 24, left = trip.way.long, done = Math.max(0, Math.min(1, 1 - left / Math.max(1, trip.whole)));
    c.fillStyle = '#34406a'; c.fillRect(12, H - 22, bar, 3); c.fillStyle = YELLOW; c.fillRect(12, H - 22, Math.round(bar * done), 3);
    c.fillStyle = WHITE; c.fillRect(11 + Math.round(bar * done), H - 24, 3, 7);
    this.text('VARIŞ: ' + trip.name, 12, H - 12); this.text(Math.round(left * SCALE / 1000) + ' KM KALDI', W - 12, H - 12, WHITE, 1, 1);
  }
  mapKey(code) {
    if (code === 'KeyZ') { this.zoom = (this.zoom + 1) % 3; if (!this.zoom) this.pan = [0, 0]; return true; }
    const d = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[code];
    if (!d || !this.zoom) return false;
    const step = this.zoom > 1 ? 450 : 1400;
    this.pan = this.pan.map((v, i) => v + d[i] * step);
    return true;
  }

  // Heading up, with the traffic on it
  radar(car, cars, cx, cy, r) {
    const c = this.ctx, size = 160, cos = Math.cos(-car.h), sin = Math.sin(-car.h);
    // The plan moves on in steps, so it is only drawn now and then
    const gx = Math.round(car.x / RADAR / 24) * 24 * RADAR, gz = Math.round(car.z / RADAR / 24) * 24 * RADAR;
    if (this.nearKey !== gx + ',' + gz) { this.near = this.plan(size, size, gx, gz, RADAR, 4); this.nearKey = gx + ',' + gz; }
    this.disc(cx, cy, r + 3, INK); this.disc(cx, cy, r + 2, RIM); this.disc(cx, cy, r, '#1a2038');
    c.save();
    c.beginPath(); c.arc(cx + 0.5, cy + 0.5, r, 0, Math.PI * 2); c.clip();
    c.imageSmoothingEnabled = false;
    c.translate(cx, cy); c.rotate(-car.h);
    c.drawImage(this.near, (gx - car.x) / RADAR - size / 2, (gz - car.z) / RADAR - size / 2);
    c.restore();
    for (const q of cars) {
      const dx = (q.x - car.x) / RADAR, dz = (q.z - car.z) / RADAR, u = dx * cos - dz * sin, v = dx * sin + dz * cos;
      if (Math.hypot(u, v) > r - 2) continue;
      c.fillStyle = INK; c.fillRect(Math.round(cx + u) - 1, Math.round(cy + v) - 1, 3, 3); c.fillStyle = WHITE; c.fillRect(Math.round(cx + u), Math.round(cy + v), 1, 1);
    }
    const nx = Math.round(cx + sin * (r + 1)), ny = Math.round(cy - cos * (r + 1));
    this.disc(nx, ny, 5, INK); this.text('K', nx - 2, ny - 3, WHITE, 1, 0, null);
    c.fillStyle = INK; c.fillRect(cx - 2, cy - 5, 5, 10);
    c.fillStyle = WHITE; c.fillRect(cx, cy - 4, 1, 8); c.fillRect(cx - 1, cy - 1, 3, 4);
  }

  // ---------- Driving ----------

  drive({ car, at, dir, cars, notices, arrival, clock, inside, when, blink, beams, running, turn }) {
    const { width: W, height: H } = this.canvas, portrait = H > W, r = portrait ? 26 : 32, town = townAt(at.s);
    // Where we are and what comes next, in real kilometres
    const next = STOPS[runOf(at.s).id].filter(p => (p.s - at.s) * dir > (p.s ? 60 : -1) && p.name !== town?.name).sort((a, b) => (a.s - b.s) * dir)[0], number = 'D' + numberAt(at.s);
    this.plate(5, 5, 31, 13); this.text(number, 21, 8, WHITE, 1, 0.5, null);
    if (next) { const s = `${next.name} ${Math.max(1, Math.round(Math.abs(next.s - at.s) * SCALE / 1000))} KM`; this.plate(39, 5, s.length * 6 + 9, 13, INK); this.text(s, 44, 8, WHITE, 1, 0, null); }

    if (turn) { // the turn that the chosen way takes
      const s = `${turn.name} ${turn.d < 40 ? '' : Math.round(turn.d / 10) * 10 + ' M'}`.trim(), w = s.length * 6 + 27, x = 5, y = 21, k = turn.turn;
      this.plate(x, y, w, 15); this.text(s, x + 21, y + 4, WHITE, 1, 0, null);
      const g = this.ctx, m = x + 10; g.fillStyle = clock % 0.8 < 0.55 || turn.d > 120 ? YELLOW : WHITE;
      g.fillRect(m - k * 3 - (k < 0 ? 1 : 0), y + 6, 2, 6); g.fillRect(k > 0 ? m - 3 : m - 1, y + 5, 5, 2);
      for (let i = 0; i < 4; i++) g.fillRect(m + k * (2 + i) - (k < 0 ? 0 : 0), y + 3 + i, 1, Math.max(1, 6 - i * 2));
    }
    this.plate(W - when.length * 6 - 14, 5, when.length * 6 + 9, 13, INK); this.text(when, W - 9, 8, WHITE, 1, 1, null);
    [-1, 1].forEach((d, i) => { if (blink[i]) for (let k = 0; k < 7; k++) { this.ctx.fillStyle = '#4be06a'; this.ctx.fillRect(Math.round(W / 2) + d * (portrait ? 14 : 22) + d * k, 8 + k, 1, Math.max(1, 13 - k * 2)); } });

    const rx = portrait ? W - r - 9 : r + 10, ry = portrait ? 30 + r : H - r - 10;
    this.radar(car, cars, rx, ry, r);
    this.radarBox = { x0: rx - r, x1: rx + r, y0: ry - r, y1: ry + r };
    const dx = portrait ? r + 9 : W - r - 11, dy = portrait ? 66 + r : H - r - 10;
    if (!inside) { // the driver's seat has real instruments
      this.dial(car, dx, dy, r + 1, clock);
      if (beams) this.disc(dx - 17, dy + 18, 2, beams > 1 ? '#5a9cff' : '#4be06a');
      if (!running) this.text('KONTAK', dx + 1, dy + 25, RED, 1, 0.5);
    }

    // Speed limit as the roadside disc
    const limit = String(limitAt(at.s)), lx = inside && !portrait ? W - 19 : portrait ? dx + r + 16 : dx - r - 17, ly = dy + r - 11, over = Math.abs(car.forward) * 3.6 > +limit + 10;
    this.disc(lx, ly, 13, INK); this.disc(lx, ly, 12, over && clock % 0.8 < 0.4 ? YELLOW : RED); this.disc(lx, ly, 9, WHITE);
    this.text(limit, lx + 1, ly - 3, INK, 1, 0.5, null);

    notices.forEach((n, i) => this.text(n.text, W / 2, H * 0.3 + i * 12, n.color || YELLOW, 1, 0.5));
    if (arrival?.t > 0) this.arrival(arrival, W / 2, portrait ? H * 0.58 : H - 34);
  }

  // The name of the place, on a sign that slides in and out
  arrival({ kind, name, t }, x, y) {
    const w = Math.max(name.length * 6 + 18, 76), k = Math.min(1, t * 4, (4 - t) * 4);
    y += (1 - k) * 50;
    this.plate(x - w / 2, y, w, 28);
    this.text(kind, x, y + 4, '#b8ccf0', 1, 0.5, null);
    this.text(name, x, y + 17, WHITE, 1, 0.5, INK);
  }

  // Round instrument: engine speed on the rim, gear and road speed in the middle
  dial(car, cx, cy, r, clock) {
    const c = this.ctx, { spec } = car, n = 25, rev = Math.min(1, car.rpm / spec.redline), manual = spec.box === 'manual', late = manual && rev > 0.92 && car.gear > 0 && car.gear < spec.ratios.length;
    this.disc(cx, cy, r + 2, RIM); this.disc(cx, cy, r, INK);
    for (let k = 0; k < n; k++) {
      const a = (225 - 270 * k / (n - 1)) * Math.PI / 180, q = k / (n - 1), red = q > 0.88, lit = q <= rev;
      c.fillStyle = lit ? (red ? RED : q > 0.72 ? YELLOW : WHITE) : red ? '#5a1c28' : '#34406a';
      c.fillRect(Math.round(cx + Math.cos(a) * (r - 4)) - 1, Math.round(cy - Math.sin(a) * (r - 4)) - 1, 3, 3);
    }
    this.text(car.gear < 0 ? 'R' : car.gear || 'N', cx + 1, cy - 19, late && clock % 0.2 < 0.1 ? RED : manual ? YELLOW : WHITE, 2, 0.5);
    this.text(Math.round(Math.abs(car.forward) * 3.6), cx + 1, cy, WHITE, 2, 0.5);
    this.text('KM/S', cx + 1, cy + 17, DIM, 1, 0.5);
  }

  // ---------- Menus ----------

  shade(a) { this.ctx.fillStyle = `rgba(12,18,38,${a})`; this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); }

  title(items, selected, touch, version) {
    const { width: W, height: H } = this.canvas, c = this.ctx, portrait = H > W, s = W >= 300 ? 5 : 4, x = 27, y = Math.round(H * 0.07);
    c.fillStyle = 'rgba(12,18,38,.6)'; c.fillRect(0, 0, portrait ? W : 214, H);
    FLAG.forEach((col, i) => { c.fillStyle = col; c.fillRect(9 + i * 4, 0, 4, H); });
    this.text('CORVANE', x, y, WHITE, s, 0, INK);
    this.plate(x, y + 7 * s + 8, 164, 25); this.text('TÜRKİYE ROADS', x + 83, y + 7 * s + 15, WHITE, 2, 0.5, null);
    const step = H < 300 ? 16 : 18;
    this.menu(items, selected, Math.max(y + 7 * s + 42, Math.min(H * 0.4, H - items.length * step - 22)), step, x);
    this.text(touch ? 'DOKUN' : 'OKLAR + ENTER', x, H - 11, DIM);
    // The licences ask for these names to be on show
    const y2 = portrait ? H - 34 : H - 11;
    this.text('(C) OPENSTREETMAP', W - 6, y2 - 11, DIM, 1, 1); this.text('(C) COPERNICUS / DLR  V' + version, W - 6, y2, DIM, 1, 1);
  }

  menu(items, selected, y, step = 17, left = null) {
    const W = this.canvas.width, w = 184, x = left ?? Math.round(W / 2 - w / 2);
    this.hits = items.map((item, i) => {
      const yy = Math.round(y + i * step), on = i === selected, col = on ? WHITE : DIM;
      if (on) this.plate(x, yy - 5, w, 17);
      else { this.ctx.fillStyle = NIGHT; this.ctx.fillRect(x, yy - 4, w, Math.min(15, step - 2)); this.ctx.fillStyle = EDGE; this.ctx.fillRect(x, yy - 4, 2, 15); }
      this.text(item.label, x + 9, yy, col, 1, 0, INK);
      if (item.value) this.text(`< ${item.value()} >`, x + w - 7, yy, on ? YELLOW : DIM, 1, 1, INK);
      else if (on) this.text('>', x + w - 7, yy, YELLOW, 1, 1, INK);
      return { x0: x, x1: x + w, y0: yy - 5, y1: yy + step - 5 };
    });
  }

  panel({ title, color, lines, at = 0.6 }, items, selected) {
    const { width: W, height: H } = this.canvas, y0 = H * (items.length > 4 || lines.length > 3 ? 0.07 : 0.18);
    this.shade(0.68);
    FLAG.forEach((col, i) => { this.ctx.fillStyle = col; this.ctx.fillRect(Math.round(W / 2) - 18 + i * 12, Math.round(y0) - 9, 12, 3); });
    this.text(title, W / 2, y0, color, title.length * 12 < W ? 2 : 1, 0.5);
    let y = y0 + 25;
    for (const l of lines) y = this.wrapped(l, y, WHITE) + 2;
    this.menu(items, selected, Math.min(Math.max(y + 8, H * at), Math.max(y + 4, H - 6 - items.length * 17)));
  }

  garage(spec, items, selected) {
    const { width: W, height: H } = this.canvas, c = this.ctx, portrait = H > W;
    c.fillStyle = NIGHT; c.fillRect(0, 0, W, 34); FLAG.forEach((col, i) => { c.fillStyle = col; c.fillRect(Math.round(i * W / 3), 34, Math.ceil(W / 3), 2); });
    this.text(spec.name, 8, 5, WHITE, 2);
    this.text(spec.brand + ' - ' + spec.type, 8, 24, YELLOW);
    this.text(spec.box === 'manual' ? 'MANUEL' : 'OTOMATİK', W - 8, 8, WHITE, 1, 1); this.text(`${spec.fuel}, ${spec.ratios.length} VİTES`, W - 8, 22, DIM, 1, 1);
    const peak = Math.max(...spec.torque.map(([n, t]) => n * t)) / 9549, stats = [['GÜÇ', peak / 170], ['YOL TUTUŞ', (spec.mu - 0.75) / 0.28], ['KONFOR', spec.soft / 1.4], ['AĞIRLIK', spec.mass / 2000]];
    c.fillStyle = NIGHT; c.fillRect(6, 42, 82, stats.length * 21 + 6);
    const pull = { front: 'ÖNDEN ÇEKİŞ', rear: 'ARKADAN İTİŞ', all: '4 ÇEKER' }[spec.drive];
    this.plate(6, 136, 82, 13); this.text(pull, 47, 139, WHITE, 1, 0.5, null);
    stats.forEach(([label, v], i) => this.bar(10, 47 + i * 21, 74, label, v * 100, YELLOW));
    this.menu(items, selected, H - items.length * 17 - (portrait ? 30 : 4), 17);
  }

  clear() { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
}
