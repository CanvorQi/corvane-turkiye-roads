// 2D overlay: gauges, radar, map and menus, laid out on a grid of some 240 to 290 rows and drawn as sharp as the screen allows.
import { eachRun, textWidth, upper } from './font.js';
import { LAND_BOX, PLACES, SCALE, SIDES, STOPS, limitAt, numberAt, runOf, sideAt, townAt } from './world.js';
import { drawMap, mapNames } from './map.js';

export const YELLOW = '#ffc94d', WHITE = '#f7f4ec', RED = '#ff5147', DIM = '#a9b3c9';
// Dark glass with a turquoise accent; signs are blue with a white line, as by the road. The ribbon is red, cream and turquoise
const INK = '#0b1020', GLASS = 'rgba(11,16,32,.74)', SOFT = 'rgba(255,255,255,.07)', LINE = 'rgba(255,255,255,.13)', ACCENT = '#2fc3c9', SIGN = '#1658b8', GREEN = '#54e07c', FLAG = ['#e2392f', '#f7f4ec', '#2fc3c9'];
const FACE = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", Arial, sans-serif';
export const NAV = { w: 256, h: 128 };      // the screen in the dash, in pixels
const NEAREST = 0.9;                         // metres to a unit at the closest look at the map
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TURN = Math.PI * 2;

export class Hud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = canvas.width; this.h = canvas.height;
    this.hits = []; this.buttons = []; this.spots = [];
    this.view = null; this.pointer = null; this.near = 5;
  }

  // The grid is w by h; one of its units is k pixels, a whole number so that edges stay sharp
  resize(w, h) {
    const short = Math.min(w, h), k = Math.max(1, Math.round(short / 270));
    this.k = k; this.w = Math.ceil(w / k); this.h = Math.ceil(h / k);
    this.canvas.width = w; this.canvas.height = h;
  }
  clear() { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.ctx.setTransform(this.k, 0, 0, this.k, 0, 0); this.buttons = []; }

  // ---------- Pieces ----------
  font(scale, weight = 600) { this.ctx.font = `${weight} ${10 * scale}px ${FACE}`; }
  wide(str, scale = 1) { this.font(scale); return this.ctx.measureText(upper(str)).width; }
  // y is the top of the capitals, which are 7 units high; align 0 left, 0.5 middle, 1 right; shadow: null on a panel
  text(str, x, y, color = WHITE, scale = 1, align = 0, shadow = 'rgba(5,8,18,.6)') {
    const c = this.ctx, s = upper(str);
    this.font(scale);
    c.textAlign = align === 0.5 ? 'center' : align ? 'right' : 'left'; c.textBaseline = 'alphabetic';
    if (shadow) { c.strokeStyle = shadow; c.lineWidth = 2.2 * Math.sqrt(scale); c.lineJoin = 'round'; c.strokeText(s, x, y + 7.1 * scale); }
    c.fillStyle = color; c.fillText(s, x, y + 7.1 * scale);
  }
  // The lettering of the logo
  pixels(str, x, y, color, scale, align = 0) {
    const s = upper(str);
    x = Math.round(x - align * textWidth(s) * scale);
    this.ctx.fillStyle = color;
    eachRun(s, (i, row, n) => this.ctx.fillRect(x + i * scale, y + row * scale, n * scale, scale));
  }
  box(x, y, w, h, fill = GLASS, r = 5, line = null) {
    const c = this.ctx;
    c.beginPath(); c.roundRect(x, y, w, h, r);
    c.fillStyle = fill; c.fill();
    if (line) { c.strokeStyle = line; c.lineWidth = 0.6; c.stroke(); }
  }
  disc(cx, cy, r, color) { this.ctx.fillStyle = color; this.ctx.beginPath(); this.ctx.arc(cx, cy, r, 0, TURN); this.ctx.fill(); }
  ring(cx, cy, r, w, color, a = 0, b = TURN) { const c = this.ctx; c.strokeStyle = color; c.lineWidth = w; c.lineCap = b - a < TURN ? 'round' : 'butt'; c.beginPath(); c.arc(cx, cy, r, a, b); c.stroke(); }
  // A blue sign with a white line round it, as wide as its text; returns that width
  sign(str, x, y, h = 12) {
    const w = this.wide(str) + 9;
    this.box(x, y, w, h, SIGN, 2.6); this.ctx.strokeStyle = 'rgba(255,255,255,.85)'; this.ctx.lineWidth = 0.7; this.ctx.beginPath(); this.ctx.roundRect(x + 1.1, y + 1.1, w - 2.2, h - 2.2, 1.8); this.ctx.stroke();
    this.text(str, x + w / 2, y + (h - 7) / 2, WHITE, 1, 0.5, null);
    return w;
  }
  ribbon(x, y, w, h) { FLAG.forEach((col, i) => { this.ctx.fillStyle = col; this.ctx.fillRect(x + i * w / 3, y, w / 3 + 0.1, h); }); }
  arrow(x, y, a, color, r = 5) { const c = this.ctx; c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.72, r * 0.8); c.lineTo(0, r * 0.38); c.lineTo(-r * 0.72, r * 0.8); c.closePath(); c.strokeStyle = INK; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke(); c.fillStyle = color; c.fill(); c.restore(); }
  button(label, x, y, w, h, act, { on = false, big = 1 } = {}) {
    const p = this.pointer, over = p && p.x >= x && p.x < x + w && p.y >= y && p.y < y + h;
    this.box(x, y, w, h, on ? (over ? '#45d8de' : ACCENT) : over ? 'rgba(50,64,100,.95)' : GLASS, 4, on ? null : LINE);
    this.text(label, x + w / 2, y + (h - 7 * big) / 2, on ? INK : WHITE, big, 0.5, null);
    this.buttons.push({ x0: x, y0: y, x1: x + w, y1: y + h, act });
  }
  buttonAt(x, y) { return this.buttons.find(b => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1)?.act; }

  // Lines of text no wider than max
  lines(str, max, scale = 1) {
    const out = [];
    let line = '';
    for (const word of str.split(' ')) { const next = line ? line + ' ' + word : word; if (line && this.wide(next, scale) > max) { out.push(line); line = word; } else line = next; }
    return [...out, line];
  }

  // ---------- Map ----------

  get fit() { return Math.max(LAND_BOX.w / this.w, LAND_BOX.h / this.h); }
  // Opens on (x, z), s metres to a unit; without s the whole country is in sight
  openMap(x, z, s = this.fit) { this.view = { x, z, s, goal: Math.min(s, this.fit), at: [this.w / 2, this.h / 2], t: performance.now() }; }
  spotOf(u, v) { const q = this.view; return [q.x + (u - this.w / 2) * q.s, q.z + (v - this.h / 2) * q.s]; }
  // k times closer, with the place under (u, v) staying where it is
  zoomMap(k, u = this.w / 2, v = this.h / 2) { this.view.goal = clamp(this.view.goal / k, NEAREST, this.fit); this.view.at = [u, v]; }
  dragMap(du, dv) { this.view.x -= du * this.view.s; this.view.z -= dv * this.view.s; }
  mapKey(code) {
    if (['KeyZ', 'Equal', 'NumpadAdd'].includes(code)) { if (code === 'KeyZ' && this.view.goal <= NEAREST * 1.01) this.view.goal = this.fit; else this.zoomMap(2); return true; }
    if (['KeyX', 'Minus', 'NumpadSubtract'].includes(code)) { this.zoomMap(0.5); return true; }
    const d = { ArrowLeft: [1, 0], KeyA: [1, 0], ArrowRight: [-1, 0], KeyD: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] }[code];
    if (d) this.dragMap(d[0] * 45, d[1] * 45);
    return !!d;
  }

  // Full-screen map; the game waits behind it. act: { close, start, centre }
  // pick: { name, starts } while the place to begin is chosen: which one is marked, and all there are
  fullMap(car, touch, pick, act) {
    if (!this.view) this.openMap(car.x, car.z);
    const { w: W, h: H, ctx: c, view: q } = this, now = performance.now(), hold = (v, a, len, view) => (view >= len ? a + len / 2 : clamp(v, a + view / 2, a + len - view / 2));
    // Glides to the wanted closeness
    const [ax, az] = this.spotOf(...q.at), k = 1 - Math.exp(-(now - q.t) / 70);
    q.t = now; q.s = Math.abs(q.goal / q.s - 1) < 0.004 ? q.goal : q.s * (q.goal / q.s) ** k;
    const [bx, bz] = this.spotOf(...q.at);
    q.x = hold(q.x + ax - bx, LAND_BOX.x, LAND_BOX.w, W * q.s); q.z = hold(q.z + az - bz, LAND_BOX.z, LAND_BOX.h, H * q.s);
    const s = q.s, px = p => [W / 2 + (p.x - q.x) / s, H / 2 + (p.z - q.z) / s];
    c.save(); c.translate(W / 2, H / 2); drawMap(c, q.x, q.z, s, W / 2, H / 2); c.restore();

    // Names: cities first, then districts, then villages, then what is in them, each only where it does not cover another
    const taken = [[W / 2, 12, W / 2, 14], ...(pick ? [[W / 2, H - 14, 110, 16]] : []), [W - 15, H / 2, 16, 34]], room = (x, y, w, h) => !taken.some(t => Math.abs(t[0] - x) < t[2] + w && Math.abs(t[1] - y) < t[3] + h) && taken.push([x, y, w, h]), labels = [], halo = 'rgba(255,253,246,.85)';
    const start = p => p.size > 1 && pick?.starts.includes(p.name), rank = p => (pick?.name === p.name ? 9 : start(p) ? 5 : 0) + p.size, point = this.pointer;
    this.spots = [];
    let under = null;
    if (pick && point) for (const p of PLACES) if (start(p)) { const [u, v] = px(p), d = Math.hypot(u - point.x, v - point.y); if (d < (under?.d ?? 12)) under = { d, name: p.name }; }
    for (const p of PLACES.filter((p, i) => p.size < 2 || PLACES.findIndex(o => o.name === p.name) === i).sort((a, b) => rank(b) - rank(a))) {
      const [u, v] = px(p);
      if (u < 0 || u > W || v < 0 || v > H || p.size < 2 && s > 45 || p.size < 3 && !start(p) && s > 110) continue;
      const mine = pick?.name === p.name, hot = under?.name === p.name, first = start(p), size = p.size > 2 ? 1.05 : p.size > 1 ? 0.85 : 0.7, r = mine ? 4 : first ? 3 : p.size > 2 ? 2.2 : 1.6, half = this.wide(p.name, size) / 2;
      if (first) this.spots.push([p.name, u, v]);
      if (s > 14 || first) { this.disc(u, v, r + 1.1, mine || hot ? INK : '#fff'); this.disc(u, v, r, mine ? GREEN : first ? hot ? YELLOW : '#e2392f' : '#39435c'); }
      const x = clamp(u, half + 2, W - half - 2), y = [v - r - 7, v + r + 7, v - r - 15, v + r + 15].find(y => y > 24 && y < H - 6 && room(x, y, half + 2, 4.6));
      if (y !== undefined) labels.push([p.name, x, y - 3.5 * size, mine ? '#0d6b35' : '#1c2338', size, 0.5, halo]);
    }
    for (const [u, v] of this.spots) taken.push([u, v, 3, 3]);
    mapNames(q.x, q.z, s, W / 2, H / 2, (name, x, y, kind, a) => {
      const u = W / 2 + x, v = H / 2 + y;
      if (kind === 'number') { const w = this.wide(name, 0.7) / 2 + 2.5; if (room(u, v, w + 26, 16)) { this.box(u - w, v - 4.2, w * 2, 8.4, SIGN, 1.8, '#fff'); this.text(name, u, v - 2.5, WHITE, 0.7, 0.5, null); } return; }
      if (kind === 'fuel' || kind === 'rest') { if (!room(u, v, 4, 4)) return; this.box(u - 3.6, v - 3.6, 7.2, 7.2, kind === 'fuel' ? '#1658b8' : '#7a4a1e', 1.6, '#fff'); this.text(kind === 'fuel' ? 'P' : 'M', u, v - 2.5, WHITE, 0.7, 0.5, null); if (s < 14 && room(u, v + 9, this.wide(name, 0.65) / 2, 4)) labels.push([name, u, v + 6.5, '#39435c', 0.65, 0.5, halo]); return; }
      if (kind === 'street') { const w = this.wide(name, 0.62) / 2, e = Math.abs(Math.cos(a)) * w + 3, f = Math.abs(Math.sin(a)) * w + 3; if (!room(u, v, e, f)) return; c.save(); c.translate(u, v); c.rotate(a); this.text(name, 0, -2.2, '#4a4538', 0.62, 0.5, halo); c.restore(); return; }
      const size = kind === 'sight' ? 0.75 : 0.72, w = this.wide(name, size) / 2;
      if (room(u, v - (kind === 'sight' ? 8 : 0), w, 4)) labels.push([name, u, v - 2.5 - (kind === 'sight' ? 8 : 0), kind === 'sight' ? '#8a3d12' : '#5b6786', size, 0.5, halo]);
    });
    for (const l of labels) this.text(...l);
    // You are here
    if (!pick) { const [u, v] = px(car); this.ring(u, v, 6 + now / 180 % 6, 0.9, `rgba(226,57,47,${1 - now / 180 % 6 / 6})`); this.arrow(u, v, car.h, '#e2392f', 6); }

    // Panels
    const title = pick ? 'NEREDEN BAŞLAYALIM?' : 'HARİTA';
    this.box(5, 5, this.wide(title, 1.15) + 18, 17); this.ribbon(5 + 5, 5 + 13.6, 14, 1); this.text(title, 10, 9, WHITE, 1.15, 0, null);
    const hint = touch ? 'SÜRÜKLE: GEZ   İKİ PARMAK: YAKINLIK' : pick ? 'TIKLA: SEÇ   SÜRÜKLE: GEZ   TEKERLEK: YAKINLIK' : 'SÜRÜKLE: GEZ   TEKERLEK: YAKINLIK   M: KAPAT', wide = this.wide(hint, 0.75), x0 = this.wide(title, 1.15) + 30;
    if (x0 + wide + 70 < W) { this.box(x0, 5, wide + 14, 17, 'rgba(11,16,32,.55)'); this.text(hint, x0 + 7, 11, DIM, 0.75, 0, null); }
    this.button(pick ? 'GERİ' : 'KAPAT', W - 49, 5, 44, 17, act.close);
    const y = H / 2 - 28;
    this.button('+', W - 23, y, 18, 18, () => this.zoomMap(2), { big: 1.3 }); this.button('-', W - 23, y + 20, 18, 18, () => this.zoomMap(0.5), { big: 1.3 });
    this.button('', W - 23, y + 40, 18, 18, act.centre); this.ring(W - 14, y + 49, 3.6, 1, WHITE); this.disc(W - 14, y + 49, 1.4, WHITE);
    if (pick) { this.box(W / 2 - 100, H - 29, 200, 24, GLASS, 6, LINE); this.disc(W / 2 - 89, H - 17, 3, GREEN); this.text(pick.name, W / 2 - 82, H - 21, WHITE, 1.1, 0, null); this.button('YOLA ÇIK', W / 2 + 34, H - 26, 62, 18, act.start, { on: true }); }
    // How long a kilometre is, in the real country
    const real = s * SCALE / 1000, step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find(v => v / real > 26) || 200, long = step / real, yy = H - 9;
    this.box(5, yy - 9, long + 12, 14, 'rgba(11,16,32,.6)', 3); c.fillStyle = WHITE; c.fillRect(11, yy + 1, long, 1); c.fillRect(11, yy - 1, 0.8, 3); c.fillRect(10.2 + long, yy - 1, 0.8, 3); this.text(step < 1 ? step * 1000 + ' M' : step + ' KM', 11 + long / 2, yy - 6.5, WHITE, 0.7, 0.5, null);
  }

  // The map on the screen in the dash, heading up: rgba bytes, lowest row first, with no alpha so that they shine by themselves.
  // radio: the station when the radio is part of the screen
  dash(car, cars, { clock, temp, radio }) {
    const own = this.ctx;
    if (!this.nav) { this.nav = document.createElement('canvas'); this.nav.width = NAV.w; this.nav.height = NAV.h; this.navCtx = this.nav.getContext('2d', { willReadFrequently: true }); }
    const c = this.ctx = this.navCtx, W = NAV.w / 2, H = NAV.h / 2, top = 11, foot = radio ? 11 : 0;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.save(); c.beginPath(); c.rect(0, top, W, H - top - foot); c.clip();
    this.around(car, cars, W / 2, top + (H - top - foot) * 0.68, 76, this.near * 1.05);
    c.restore();
    c.fillStyle = INK; c.fillRect(0, 0, W, top); if (foot) c.fillRect(0, H - foot, W, foot);
    this.text(clock, 4, 2, WHITE, 1, 0, null); this.text(temp + '°C', W - 4, 2, WHITE, 1, 1, null);
    if (radio) this.text(radio, W / 2, H - 9, YELLOW, 1, 0.5, null);
    this.ctx = own;
    const d = new Uint32Array(c.getImageData(0, 0, NAV.w, NAV.h).data.buffer), o = this.navPixels ||= new Uint32Array(NAV.w * NAV.h);
    for (let y = 0; y < NAV.h; y++) for (let x = 0; x < NAV.w; x++) o[(NAV.h - 1 - y) * NAV.w + x] = d[y * NAV.w + x] & 0xffffff;
    return this.navBytes ||= new Uint8Array(o.buffer);
  }
  // The map round the car, heading up, with the traffic on it; (cx, cy) is the car, r how far the picture reaches
  around(car, cars, cx, cy, r, s) {
    const c = this.ctx, cos = Math.cos(-car.h), sin = Math.sin(-car.h);
    c.save(); c.translate(cx, cy); c.rotate(-car.h);
    drawMap(c, car.x, car.z, s, r);
    c.restore();
    for (const q of cars) { const dx = (q.x - car.x) / s, dz = (q.z - car.z) / s; if (Math.abs(dx) < r && Math.abs(dz) < r) { const u = cx + dx * cos - dz * sin, v = cy + dx * sin + dz * cos; this.disc(u, v, 1.7, INK); this.disc(u, v, 1.1, '#fff'); } }
    this.arrow(cx, cy, 0, '#e2392f', 5);
  }

  // Closer in the streets than on the open road
  watch(car, town, dt) { const want = clamp((town ? 2.4 : 4.6) + Math.abs(car.forward) * 0.09, 2.4, 8); this.near += (want - this.near) * Math.min(1, dt * 1.2); }

  radar(car, cars, cx, cy, r) {
    const c = this.ctx, s = Math.sin(-car.h), k = Math.cos(-car.h);
    this.disc(cx, cy, r + 2.4, GLASS);
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TURN); c.clip();
    this.around(car, cars, cx, cy, r, this.near);
    c.restore();
    this.ring(cx, cy, r + 0.9, 1.8, WHITE);
    const nx = cx + s * (r + 1), ny = cy - k * (r + 1);
    this.disc(nx, ny, 5, INK); this.text('K', nx, ny - 2.8, WHITE, 0.8, 0.5, null);
  }

  // ---------- Driving ----------

  // screen: where the map in the dash is to be seen, which then takes the place of the radar; null when it is out of sight
  drive({ car, at, dir, cars, notices, arrival, clock, inside, screen, when, blink, beams, running, locked, dt }) {
    const { w: W, h: H } = this, portrait = H > W, r = portrait ? 30 : 36, town = townAt(at.s);
    this.watch(car, town, dt);
    // Where we are and what comes next, in real kilometres
    const next = STOPS[runOf(at.s).id].filter(p => (p.s - at.s) * dir > (p.s ? 60 : -1) && p.name !== town?.name).sort((a, b) => (a.s - b.s) * dir)[0], number = numberAt(at.s), street = sideAt(car.x, car.z), on = street && street.d < street.half + 1 && street.of.name ? street.of.name : null;
    const first = on || town?.name || (next ? next.name : ''), km = next ? Math.max(1, Math.round(Math.abs(next.s - at.s) * SCALE / 1000)) + ' KM' : '', second = !next ? '' : on || town ? next.name + '  ' + km : km;
    const wide = Math.max(this.wide(first), this.wide(second, 0.8)), badge = number ? this.wide(number) + 9 : 0;
    this.box(6, 6, badge + wide + (badge ? 19 : 14), 24);
    if (number) this.sign(number, 11, 12);
    this.text(first, badge + (badge ? 17 : 13), 10, WHITE, 1, 0, null); this.text(second, badge + (badge ? 17 : 13), 20.5, DIM, 0.8, 0, null);

    const ww = this.wide(when); this.box(W - ww - 20, 6, ww + 14, 15); this.text(when, W - 13, 10, WHITE, 1, 1, null);

    const rx = portrait ? W - r - 9 : r + 9, ry = portrait ? 36 + r : H - r - 10;
    if (screen) this.radarBox = screen;
    else { this.radar(car, cars, rx, ry, r); this.radarBox = { x0: rx - r, x1: rx + r, y0: ry - r, y1: ry + r }; }
    const dx = portrait ? r + 9 : W - r - 10, dy = portrait ? 44 + r : H - r - 9;
    if (!inside) this.dial(car, dx, dy, r, clock, { beams, running }); // the driver's seat has real instruments
    const bx = inside ? W / 2 : dx, by = inside ? 13 : dy - r - 8, gap = inside ? 12 : 9;
    [-1, 1].forEach((d, i) => { if (blink[i]) { const c = this.ctx; c.fillStyle = GREEN; c.beginPath(); c.moveTo(bx + d * (gap + 9), by); c.lineTo(bx + d * gap, by - 5.5); c.lineTo(bx + d * gap, by + 5.5); c.fill(); } });

    // Speed limit as the roadside disc
    const limit = String(limitAt(at.s)), lx = inside && !portrait ? W - 20 : portrait ? dx + r + 17 : dx - r - 16, ly = inside && !portrait ? H - 20 : dy + r - 12, over = Math.abs(car.forward) * 3.6 > +limit + 10;
    this.disc(lx, ly, 12.6, 'rgba(11,16,32,.6)'); this.disc(lx, ly, 11.6, over && clock % 0.8 < 0.4 ? YELLOW : '#d8261c'); this.disc(lx, ly, 8.7, '#fff');
    this.text(limit, lx, ly - (limit.length > 2 ? 3.2 : 3.9), INK, limit.length > 2 ? 0.92 : 1.12, 0.5, null);
    if (locked) this.text(locked, W / 2, H - 9, DIM, 0.7, 0.5);

    let ny = portrait ? H * 0.3 : 34;
    for (const n of notices) { const w = this.wide(n.text) + 18; this.ctx.globalAlpha = Math.min(1, n.t * 3); this.box(W / 2 - w / 2, ny, w, 15, GLASS, 7.5); this.text(n.text, W / 2, ny + 4, n.color || YELLOW, 1, 0.5, null); this.ctx.globalAlpha = 1; ny += 18; }
    if (arrival?.t > 0) this.arrival(arrival, W / 2, portrait ? H * 0.58 : inside ? ny + 2 : H - 44);
  }

  // The name of the place, on a sign that slides in and out
  arrival({ kind, name, t }, x, y) {
    const w = Math.max(this.wide(name, 1.5), this.wide(kind, 0.8)) + 28, k = Math.min(1, t * 4, (4 - t) * 4);
    y += (1 - k) ** 2 * (y < this.h / 2 ? -50 : 50);
    this.ctx.globalAlpha = Math.max(0, k);
    this.box(x - w / 2, y, w, 31, SIGN, 5); this.ctx.strokeStyle = 'rgba(255,255,255,.9)'; this.ctx.lineWidth = 1; this.ctx.beginPath(); this.ctx.roundRect(x - w / 2 + 1.8, y + 1.8, w - 3.6, 27.4, 3.6); this.ctx.stroke();
    this.text(kind, x, y + 6, '#c6dafb', 0.8, 0.5, null);
    this.text(name, x, y + 14.5, WHITE, 1.5, 0.5, null);
    this.ctx.globalAlpha = 1;
  }

  // Round instrument: engine speed on the rim, road speed in the middle, the gear below it
  dial(car, cx, cy, r, clock, { beams, running }) {
    const { spec } = car, rev = Math.min(1, car.rpm / spec.redline), manual = spec.box === 'manual', late = manual && rev > 0.92 && car.gear > 0 && car.gear < spec.ratios.length, A = Math.PI * 0.75, B = Math.PI * 1.5, R = r - 4;
    this.disc(cx, cy, r + 1.6, GLASS); this.ring(cx, cy, r + 1.2, 0.8, LINE);
    this.ring(cx, cy, R, 3, 'rgba(255,255,255,.13)', A, A + B); this.ring(cx, cy, R, 3, 'rgba(255,81,71,.45)', A + B * 0.88, A + B);
    if (rev > 0.01) this.ring(cx, cy, R, 3, rev > 0.88 ? RED : rev > 0.72 ? YELLOW : ACCENT, A, A + B * rev);
    this.text(Math.round(Math.abs(car.forward) * 3.6), cx, cy - 13, WHITE, 2.5, 0.5, null);
    this.text('KM/S', cx, cy + 8.5, DIM, 0.75, 0.5, null);
    const gear = car.gear < 0 ? 'R' : car.gear || 'N', hot = late && clock % 0.2 < 0.1;
    this.box(cx - 6.5, cy + 17, 13, 13, hot ? RED : 'rgba(255,255,255,.1)', 3); this.text(gear, cx, cy + 19.3, hot || !manual ? WHITE : YELLOW, 1.2, 0.5, null);
    if (beams) this.disc(cx - 14, cy + 23.5, 2, beams > 1 ? '#5a9cff' : GREEN);
    if (!running) this.disc(cx + 14, cy + 23.5, 2, RED);
  }

  // ---------- Menus ----------

  shade(a) { this.ctx.fillStyle = `rgba(8,12,26,${a})`; this.ctx.fillRect(0, 0, this.w, this.h); }

  title(items, selected, touch, version, about) {
    const { w: W, h: H, ctx: c } = this, portrait = H > W, s = W >= 300 ? 5 : 4, x = 26, y = Math.round(H * 0.085), wide = portrait ? W : 232;
    const shade = c.createLinearGradient(0, 0, wide * 1.25, 0); shade.addColorStop(0, 'rgba(8,12,26,.9)'); shade.addColorStop(0.7, 'rgba(8,12,26,.62)'); shade.addColorStop(1, 'rgba(8,12,26,0)');
    c.fillStyle = portrait ? 'rgba(8,12,26,.6)' : shade; c.fillRect(0, 0, portrait ? W : wide * 1.25, H);
    FLAG.forEach((col, i) => { c.fillStyle = col; c.fillRect(10, y + i * 7 * s / 3, 3, 7 * s / 3); });
    this.pixels('CORVANE', x, y, WHITE, s);
    this.text('TÜRKİYE ROADS', x, y + 7 * s + 8, ACCENT, 1.5, 0, null);
    const step = Math.min(21, Math.max(17, (H - y - 7 * s - 48) / items.length)), top = Math.max(y + 7 * s + 32, Math.min(H * 0.4, H - items.length * step - 24));
    this.menu(items, selected, x - 8, top, 190, step);
    this.text(touch ? 'DOKUN' : 'FARE VEYA OKLAR + ENTER', x, H - 13, DIM, 0.75, 0, null);
    if (!portrait) { const w = Math.max(...about.map((t, i) => this.wide(t, i ? 0.8 : 1.1))) + 20; this.box(W - w - 8, 8, w, 27); this.text(about[0], W - 18, 12.5, WHITE, 1.1, 1, null); this.text(about[1], W - 18, 24.5, DIM, 0.8, 1, null); }
    // The licences ask for these names to be on show
    const y2 = portrait ? H - 32 : H - 13;
    this.text('© OPENSTREETMAP   © COPERNICUS / DLR   V' + version, W - 8, y2, 'rgba(247,244,236,.75)', 0.7, 1);
  }

  // Rows of a menu; hits are where they can be clicked
  menu(items, selected, x, y, w, step = 18) {
    const h = step - 2;
    this.hits = items.map((item, i) => {
      const yy = y + i * step, on = i === selected, mid = yy + h / 2 - 3.5;
      this.box(x, yy, w, h, on ? 'rgba(47,195,201,.24)' : SOFT, 4, on ? 'rgba(47,195,201,.7)' : null);
      if (on) this.box(x, yy + 3, 2, h - 6, ACCENT, 1);
      this.text(item.label, x + 9, mid, on ? WHITE : '#d3d9e6', 1, 0, null);
      if (item.value) {
        const v = String(item.value()), part = item.part?.();
        const vw = part === undefined ? this.wide(v) : 46;
        this.text('>', x + w - 7, mid, on ? ACCENT : DIM, 1, 1, null); this.text('<', x + w - 23 - vw, mid, on ? ACCENT : DIM, 1, 0, null);
        if (part === undefined) this.text(v, x + w - 15.5 - vw / 2, mid, on ? YELLOW : DIM, 1, 0.5, null);
        else { this.box(x + w - 14 - vw, yy + h / 2 - 1.5, vw - 2, 3, 'rgba(255,255,255,.16)', 1.5); if (part) this.box(x + w - 14 - vw, yy + h / 2 - 1.5, (vw - 2) * part, 3, on ? YELLOW : DIM, 1.5); }
      } else if (on) this.text('>', x + w - 7, mid, ACCENT, 1, 1, null);
      return { x0: x, x1: x + w, y0: yy, y1: yy + step };
    });
  }

  panel({ title, color, lines }, items, selected) {
    const { w: W, h: H } = this, w = Math.min(W - 12, lines.length ? 330 : 250), small = 0.82, text = lines.flatMap(l => this.lines(l, w - 28, small)), step = Math.min(18, Math.max(14, (H - 44 - text.length * 10) / items.length));
    const h = 32 + text.length * 10 + (text.length ? 6 : 0) + items.length * step + 5, x = (W - w) / 2, y = Math.max(4, (H - h) / 2);
    this.shade(0.5);
    this.box(x, y, w, h, 'rgba(11,16,32,.88)', 8, LINE);
    this.ribbon(x + 14, y + 23, 30, 1.6);
    this.text(title, x + 14, y + 10, color, 1.4, 0, null);
    text.forEach((l, i) => this.text(l, x + 14, y + 32 + i * 10, '#c5ccdc', small, 0, null));
    this.menu(items, selected, x + 8, y + 32 + text.length * 10 + (text.length ? 6 : 0), w - 16, step);
  }

  garage(spec, items, selected, touch, inside) {
    const { w: W, h: H } = this, portrait = H > W, w = portrait ? W - 12 : 172, x = 6, step = portrait ? 18 : Math.min(18, (H - 128) / items.length);
    const peak = Math.max(...spec.torque.map(([n, t]) => n * t)) / 9549 * 1.36, most = Math.max(...spec.torque.map(q => q[1])), pull = { front: 'ÖNDEN ÇEKİŞ', rear: 'ARKADAN İTİŞ', all: '4 ÇEKER' }[spec.drive];
    this.box(x, 6, w, 112, GLASS, 7, LINE);
    this.text(spec.brand, x + 10, 13, ACCENT, 0.9, 0, null);
    this.text(spec.name, x + 10, 23, WHITE, Math.min(1.7, (w - 20) / this.wide(spec.name)), 0, null);
    this.text(spec.type, x + 10, 39, DIM, 0.8, 0, null);
    this.ribbon(x + 10, 49, 26, 1.4);
    [[Math.round(peak) + ' BG', 'GÜÇ'], [Math.round(most) + ' NM', 'TORK'], [spec.mass + ' KG', 'AĞIRLIK']].forEach(([v, l], i) => { const u = x + 10 + i * (w - 20) / 3; this.text(v, u, 56, WHITE, 1, 0, null); this.text(l, u, 66, DIM, 0.65, 0, null); });
    [['GÜÇ', peak / 230], ['YOL TUTUŞ', (spec.mu - 0.75) / 0.28], ['KONFOR', spec.soft / 1.4]].forEach(([label, v], i) => { const y = 77 + i * 9; this.text(label, x + 10, y, '#c5ccdc', 0.7, 0, null); this.box(x + 62, y + 1, w - 72, 3, 'rgba(255,255,255,.14)', 1.5); this.box(x + 62, y + 1, (w - 72) * clamp(v, 0.03, 1), 3, i ? ACCENT : YELLOW, 1.5); });
    this.text(`${spec.fuel}  ${spec.ratios.length > 1 ? spec.ratios.length + ' İLERİ ' : ''}${spec.box === 'manual' ? 'MANUEL' : 'OTOMATİK'}  ${pull}`, x + 10, 106, YELLOW, 0.7, 0, null);
    const y = portrait ? H - items.length * step - 24 : 121;
    this.box(x, y, w, items.length * step + 4, GLASS, 7, LINE);
    this.menu(items, selected, x + 4, y + 3, w - 8, step);
    this.text(touch ? 'SÜRÜKLE: ÇEVİR   İKİ PARMAK: YAKINLIK' : inside ? 'FAREYLE SÜRÜKLE: BAKIN' : 'FAREYLE SÜRÜKLE: ÇEVİR   TEKERLEK: YAKINLIK', portrait ? W / 2 : (W + w) / 2, H - 13, WHITE, 0.8, 0.5);
  }
}
