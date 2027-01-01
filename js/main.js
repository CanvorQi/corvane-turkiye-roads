import { CARS, GARAGE, MAKERS, PAINT, PAINT_NAMES, TUNING, setting, tuned as tunedCar } from './cars.js';
import { makeCar, place, shift, step } from './physics.js';
import * as world from './world.js';
import { SPAN, landChunk, pieces, roadPiece, sideRoad } from './scenery.js';
import { IDENTITY, Renderer, camera, mul, perspective, pose } from './gl.js';
import { carMesh, keepKit, lampKit, wheel, wheelR, wheelX } from './body.js';
import { quad } from './models.js';
import { cockpitMesh, moving, screenOf, seat, steeringMesh, turned } from './cockpit.js';
import { HOURS, WEATHERS, Weather, showHour } from './sky.js';
import { STATIONS } from './radio.js';
import { T } from './textures.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Hud, YELLOW } from './hud.js';
import { Intro } from './intro.js';
import { LOOKING, PIXELS, loadSettings, saveSettings, settingsItems } from './settings.js';
import { HEADS, LAMPS } from './signs.js';
import { LEVELS, Traffic, asSeen, phase } from './traffic.js';
import { FLEET, paintOf, plainVehicle } from './fleet.js';
import { Life } from './life.js';

export const VERSION = '1.8';
const { CHUNK, JUNCTIONS, STEP, TOWNS, road } = world, SIDES = [...world.SIDES, ...world.STREETS];
// Where a drive can begin
const STARTS = ['İZMİR', 'SELÇUK', 'AYDIN', 'NAZİLLİ', 'DENİZLİ', 'ÇARDAK', 'DİNAR', 'KEÇİBORLU', 'ISPARTA', 'EĞİRDİR', 'BURDUR', 'ÇELTİKÇİ', 'AĞLASUN', 'SANDIKLI', 'AFYONKARAHİSAR', 'ŞUHUT', 'SENİRKENT', 'ULUBORLU', 'AKŞEHİR', 'ILGIN', 'KONYA', 'BEYŞEHİR', 'ŞARKİKARAAĞAÇ', 'GELENDOST', 'ÇUMRA', 'KARAMAN', 'BOZKIR', 'SEYDİŞEHİR', 'KUŞADASI', 'SÖKE', 'URLA', 'SEFERİHİSAR', 'ALAÇATI', 'ÇEŞME', 'AKSEKİ', 'MANAVGAT', 'SERİK', 'ANTALYA', 'BUCAK', 'ÇİNE', 'MUĞLA', 'TAVAS', 'KEMER', 'FİNİKE', 'KAŞ', 'FETHİYE', 'KÖYCEĞİZ', 'MANİSA', 'SALİHLİ', 'ALAŞEHİR', 'ACIPAYAM', 'KORKUTELİ', 'KULA', 'UŞAK', 'BANAZ', 'KÜTAHYA', 'ESKİŞEHİR', 'SİVRİHİSAR', 'POLATLI', 'ANKARA', 'AKHİSAR', 'BALIKESİR', 'DURSUNBEY', 'TAVŞANLI', 'BAYAT', 'CİHANBEYLİ', 'KULU', 'BOZÜYÜK', 'İNEGÖL', 'BURSA', 'GEMLİK', 'YALOVA', 'İZMİT', 'GEBZE', 'KADIKÖY', 'İSTANBUL', 'SUSURLUK', 'BANDIRMA', 'KARACABEY', 'ADAPAZARI', 'DÜZCE', 'BOLU', 'GEREDE', 'KIZILCAHAMAM', 'SİLİVRİ', 'ÇORLU', 'LÜLEBURGAZ', 'BABAESKİ', 'KIRKLARELİ', 'EDİRNE', 'UZUNKÖPRÜ', 'TEKİRDAĞ', 'MALKARA', 'KEŞAN', 'GELİBOLU', 'ECEABAT', 'LAPSEKİ', 'ÇANAKKALE', 'EZİNE', 'AYVACIK', 'EDREMİT', 'BİGA'];
const townOf = name => TOWNS.find(t => t.name === name && t.size > 1), townSpot = name => world.PLACES.find(p => p.name === name && p.size > 1);
const FOV = 0.95, HEAD = -0.12, CHASE = 0, COCKPIT = 1, HOOD = 2;
const SAVE = 'corvane-turkiye';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const VIEWS = ['DIŞ KAMERA', 'SÜRÜCÜ GÖZÜ', 'KAPUT KAMERASI'], KINDS = ['', 'KÖY', 'İLÇE MERKEZİ', 'İL MERKEZİ'], BELDE = ['ORTAKLAR', 'ALAÇATI', 'GÜMÜLDÜR', 'ÖZDERE', 'ILDIR', 'BALIKLIOVA', 'SİDE', 'KALKAN', 'GÖCEK', 'AKYAKA']; // BELDE: signposted like a district, but none

const view = document.getElementById('view'), overlay = document.getElementById('hud');
const settings = loadSettings(), hud = new Hud(overlay), audio = new Audio(), traffic = new Traffic(), life = new Life();
let state = 'gate', items = [], selected = 0, panel = null, onRoad = false, intro = null;
let car, dir = 1, at = null, clock = 0, notices = [], arrival = null, place0 = null, quarter0 = null, r, rolled = 0;
const cam = { view: CHASE, x: 0, y: 0, z: 0, h: 0, pitch: 0, swing: 0, look: 0, turn: 0, tilt: 0 };
// Looking about with the mouse: angles away from straight on, how close the camera follows, seconds since the last move
const free = { x: 0, y: 0, zoom: 1, idle: 0, was: 2 };
// The car on show in the garage: angle round it, height and distance of the eye, or a look round inside
const stage = { a: 0.75, up: 0.16, far: 6.6, held: false, inside: false, x: 0, y: 0 };
const inGarage = () => state === 'garage' || state === 'workshop';
const cabin = () => (inMenu() ? inGarage() && stage.inside : cam.view === COCKPIT);
const save = load(), meshes = new Map(), near = new Map(), far = new Map(), roads = Array(pieces).fill(null), sides = SIDES.map(() => null);
const weather = new Weather(save.weather);
let hour = HOURS[save.hour], sky = weather.look(hour, 3000);
// The road as the tyres feel it today
const land = { ...world, surface(x, z) { const s = world.surface(x, z); return { ...s, grip: s.grip * weather.grip(car.y) }; } };

function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* private mode or damaged save */ }
  return { tune: s.tune && typeof s.tune === 'object' ? s.tune : {}, car: CARS[s.car] ? s.car : 'lodos', paint: PAINT[s.paint] ? s.paint : 0, from: STARTS.includes(s.from) ? s.from : STARTS[0], hour: HOURS[s.hour] ? s.hour : 2, weather: WEATHERS[s.weather] ? s.weather : 0, station: STATIONS[s.station] ? s.station : 1 };
}
function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* not kept */ } }

const say = (text, color) => { notices.unshift({ text, color, t: 2.6 }); notices.length = Math.min(notices.length, 3); };
const quiet = () => !notices.length;

function applySettings() {
  audio.setVolumes(settings.music / 10, settings.effects / 10, settings.radio / 10);
  traffic.count = LEVELS[settings.traffic].cars;
  resize();
}

// ---------- Flow. Menu items: { label, act } or { label, value, adj } ----------
function show(next, list = [], info = null, pick = 0) {
  state = next; items = list; selected = pick; panel = info;
  document.body.classList.toggle('driving', next === 'drive');
  input.release();
  if (next === 'drive') grab(); else if (document.pointerLockElement) document.exitPointerLock();
}
function today() { hour = HOURS[save.hour]; weather.set(save.weather); }
function title(pick = 0) {
  onRoad = false; // whether the menus were opened from a drive
  today();
  fit();
  show('title', [
    { label: 'YOLA ÇIK', act: () => pickStart(() => title()) },
    { label: 'SAAT', value: () => showHour(HOURS[save.hour]), adj: d => { save.hour = (save.hour + d + HOURS.length) % HOURS.length; store(); today(); } },
    { label: 'HAVA', value: () => WEATHERS[save.weather], adj: d => { save.weather = (save.weather + d + WEATHERS.length) % WEATHERS.length; store(); today(); } },
    { label: 'GARAJ', act: garage },
    { label: 'HARİTA', act: () => openMap(() => title(4)) },
    { label: 'AYARLAR', act: () => openSettings(() => title(5)) },
  ], null, pick);
}
function openSettings(back) {
  show('settings', [...settingsItems(settings, applySettings), { label: 'HAKKINDA', act: () => about(back) }, { label: 'GERİ', act: back }], { title: 'AYARLAR', color: YELLOW, lines: [], at: 0.24 });
}
function about(back) {
  show('about', [{ label: 'GERİ', act: () => openSettings(back) }], { title: 'HAKKINDA', color: YELLOW, at: 0.9, lines: [
    'CORVANE: TÜRKİYE ROADS ' + VERSION + ' - BIHUNE GAMES', 'YOLLAR VE YERLEŞİMLER: (C) OPENSTREETMAP KATKICILARI, ODBL.',
    'YÜKSEKLİK: COPERNICUS WORLDDEM-30 KULLANILARAK ÜRETİLMİŞTİR. (C) DLR E.V. 2010-2014 VE (C) AIRBUS DEFENCE AND SPACE GMBH 2014-2018. AB VE ESA TARAFINDAN COPERNICUS KAPSAMINDA SAĞLANMIŞTIR, TÜM HAKLARI SAKLIDIR.',
    'LEVHALAR: KGM KARAYOLU TRAFİK İŞARETLEME STANDARTLARI.', 'ARABALAR, MARKALAR VE TESİSLER KURGUSALDIR.',
  ] });
}
function garage() {
  const flip = d => { save.car = GARAGE[(GARAGE.indexOf(save.car) + d + GARAGE.length) % GARAGE.length]; store(); fit(); };
  if (!inGarage()) Object.assign(stage, { a: 0.75, up: 0.16, far: 6.6, held: false, inside: false, x: 0, y: 0 });
  const maker = d => { const m = MAKERS[(MAKERS.indexOf(CARS[save.car].brand) + d + MAKERS.length) % MAKERS.length]; save.car = GARAGE.find(k => CARS[k].brand === m); store(); fit(); };
  show('garage', [
    { label: 'MARKA', value: () => CARS[save.car].brand, adj: maker },
    { label: 'ARABA', value: () => `${GARAGE.indexOf(save.car) + 1}/${GARAGE.length}`, adj: flip },
    { label: 'RENK', value: () => PAINT_NAMES[save.paint], adj: d => { save.paint = (save.paint + d + PAINT.length) % PAINT.length; store(); } },
    { label: 'BAKIŞ', value: () => (stage.inside ? 'İÇERİDEN' : 'DIŞARIDAN'), adj: () => { stage.inside = !stage.inside; stage.x = view.width > view.height ? -0.42 : 0; stage.y = 0; } },
    { label: 'ARAÇ AYARI', act: () => workshop(garage) },
    { label: 'YOLA ÇIK', act: () => pickStart(garage) },
    { label: 'GERİ', act: () => title(3) },
  ]);
}
// Settings that belong to this car alone; they work at once, also in the middle of a drive
function workshop(back) {
  const apply = () => { store(); car.spec = tunedCar(save.car, save.tune[save.car]); };
  show('workshop', [
    ...TUNING.map(t => ({ label: t.label, value: () => t.show(setting(save.tune[save.car], t)), adj: d => { const set = save.tune[save.car] ||= {}; set[t.key] = Math.max(t.least, Math.min(t.most, setting(set, t) + d)); apply(); } })),
    { label: 'FABRİKA AYARI', act: () => { delete save.tune[save.car]; apply(); } },
    { label: 'GERİ', act: back },
  ]);
}
let leaveMap = null;
function openMap(back) { leaveMap = back; if (onRoad) hud.openMap(car.x, car.z, 6); else hud.openMap(0, 0); audio.beep([587], 0.05); show('map'); }
// The same map before a drive, to choose where it begins
function pickStart(back) { openMap(back); state = 'pick'; }
function choosePlace(name) { if (name === save.from) return; save.from = name; store(); fit(); audio.beep([520], 0.05); }
// The next place in the direction of an arrow: near, and not too far to the side
function stepPlace(dx, dz) {
  const p = townSpot(save.from), far = q => { const x = q.x - p.x, z = q.z - p.z, on = x * dx + z * dz; return on > 0 ? on + 2 * Math.abs(x * dz - z * dx) : Infinity; };
  const best = STARTS.map(townSpot).sort((a, b) => far(a) - far(b))[0];
  if (far(best) < Infinity) { choosePlace(best.name); hud.view.x = best.x; hud.view.z = best.z; }
}
const mapActs = { close: () => closeMap(), start: () => { audio.beep([660]); start(); }, centre: () => { const p = state === 'pick' ? townSpot(save.from) : car; hud.openMap(p.x, p.z, Math.min(hud.view.s, 12)); } };
function closeMap() { audio.beep([440], 0.05); leaveMap(); }

function fit() {
  car = makeCar(tunedCar(save.car, save.tune[save.car]));
  const from = townOf(save.from).s, run = world.runOf(from), fork = world.FORKS.find(l => Math.abs(l.s - from - 24) < 120), s = clamp(fork ? fork.s + 140 : from + 24, run.from + 70, run.to - 60); // not right at a turn
  dir = s > run.to - 300 ? -1 : 1;
  const p = world.point(s, world.lane(s, dir));
  place(car, world, p.x, p.z, world.heading(s, dir));
  at = world.project(car.x, car.z);
  traffic.clear();
  cam.swing = 0; cam.dist = null; cam.follow = car.h; free.x = free.y = 0;
}
function start() {
  input.manual = car.spec.box === 'manual';
  document.body.classList.toggle('manual', input.manual);
  notices = []; place0 = null; arrival = null; onRoad = true;
  signal = 0; hazard = false; high = false; running = true;
  today();
  traffic.clear(); traffic.populate(at.s, true); traffic.streets(0, car, true);
  show('drive');
  if (STATIONS[save.station].id) say(radioSays(), '#f6efdc');
  say(input.manual ? (input.touch ? 'VİTES - / VİTES + İLE DEĞİŞTİR' : 'E: VİTES BÜYÜT   Q: KÜÇÜLT') : 'İYİ YOLCULUKLAR');
}
function pauseMenu(pick = 0) {
  show('pause', [
    { label: 'DEVAM', act: () => show('drive') },
    { label: 'HARİTA', act: () => openMap(() => pauseMenu(1)) },
    { label: 'RADYO', value: () => STATIONS[save.station].short, adj: tuneTo },
    { label: 'ARAÇ AYARI', act: () => workshop(() => pauseMenu(3)) },
    { label: 'AYARLAR', act: () => openSettings(() => pauseMenu(4)) },
    { label: 'YOLA DÖN', act: () => { recover(); show('drive'); } },
    { label: 'ANA EKRAN', act: () => title() },
  ], { title: 'MOLA', color: YELLOW, at: 0.48, lines: input.touch ? ['HARİTA İÇİN RADARA DOKUN.'] : ['W A S D: SÜR  BOŞLUK: EL FRENİ  E / Q: VİTES  I: KONTAK', 'Z / X: SİNYAL  F: DÖRTLÜ  H: KORNA  K: SELEKTÖR', 'L: FARLAR  J: UZUN FAR  N: SİLECEK  T: RADYO', 'M: HARİTA  C: KAMERA  V: ARKAYA BAK  R: YOLA DÖN', 'FARE: BAKIN  TEKERLEK: UZAKLIK  TIKLA: ÖNE DÖN  Y: BAKIŞI SABİTLE'] }, pick);
}
// Controls of the driver besides the pedals
let signal = 0, armed = false, hazard = false, lightMode = 0, high = false, wipers = 0, running = true, wipe = null, ticked = false, stroke = 0;
const LIGHTS = ['FARLAR: OTOMATİK', 'FARLAR: AÇIK', 'FARLAR: KAPALI'], WIPERS = ['SİLECEK: OTOMATİK', 'SİLECEK: AÇIK', 'SİLECEK: KAPALI'];
const dusk = () => sky.night > 0.25 || weather.rain > 0.2 || weather.mist > 0.45;
const flashing = () => state === 'drive' && input.held('KeyK');
// 0 off, 1 dipped, 2 full beam
const beams = () => (flashing() ? 2 : (lightMode === 1 || !lightMode && dusk()) ? (high ? 2 : 1) : 0);
const winking = () => clock * 1.45 % 1 < 0.5;
const blinks = () => { const on = winking(); return [on && (hazard || signal < 0), on && (hazard || signal > 0)]; };
function setSignal(d) { signal = signal === d ? 0 : d; armed = false; audio.click(); }
function tuneTo(d) { save.station = (save.station + d + STATIONS.length) % STATIONS.length; store(); audio.tune(); }
const radioSays = () => { const q = STATIONS[save.station]; return q.id ? q.name + ' ' + q.at + ' - ' + q.what : q.name; };
// Signals go out by themselves once the wheel has come back, relays tick, wipers sweep
function equipment(dt) {
  if (signal && car.steer * signal > 0.3) armed = true;
  if (signal && armed && Math.abs(car.steer) < 0.06) { signal = 0; armed = false; }
  const on = (signal || hazard) && winking();
  if (!!on !== ticked) { ticked = !!on; if (signal || hazard) audio.tick(on); }
  const wanted = running && (wipers === 1 || !wipers && weather.rain > 0.08), T0 = weather.rain > 0.5 ? 1.5 : 2.6;
  if (wanted) wipe = (wipe ?? 0) + dt; else if (wipe !== null) { const left = T0 - wipe % T0; wipe = left < dt * 1.5 ? null : wipe + dt; }
  if (wipe !== null && Math.floor(wipe / T0 * 2) !== stroke) { stroke = Math.floor(wipe / T0 * 2); if (cam.view !== CHASE) audio.wipe(); }
  rim += (turned(car) - rim) * Math.min(1, 12 * dt);
  // Whatever hangs from the mirror
  for (const [i, pull] of [[0, -car.ay * 0.07], [1, car.ax * 0.07]]) { swing[i + 2] += ((clamp(pull, -0.7, 0.7) - swing[i]) * 70 - swing[i + 2] * 2.6) * dt; swing[i] += swing[i + 2] * dt; }
}
const swing = [0, 0, 0, 0];
let rim = 0; // angle of the steering wheel

// Back in the right-hand lane at the nearest point, facing the way we were going
function recover() {
  const { s } = world.closest(car.x, car.z), run = world.runOf(s), t = clamp(s, run.from + 20, run.to - 20), way = Math.cos(wrap(car.h - world.heading(t))) >= 0 ? 1 : -1, p = world.point(t, world.lane(t, way));
  place(car, world, p.x, p.z, world.heading(t, way));
  dir = way;
  traffic.cars = traffic.cars.filter(c => Math.abs(c.s - t) > 25);
  cam.dist = null; cam.follow = car.h;
}

function adjust(d) {
  const item = items[selected];
  if (!item?.adj) return;
  item.adj(d);
  audio.beep([d > 0 ? 520 : 440], 0.05);
}
function choose() {
  const item = items[selected];
  if (!item) return;
  if (item.adj) { adjust(1); return; }
  audio.beep([660]);
  item.act();
}
// The first key or click unlocks sound, then the studio ident plays; the next one skips it
function wake() {
  audio.unlock();
  if (state === 'gate') { intro = new Intro(audio); state = 'intro'; return true; }
  if (state === 'intro' && intro.t > 0.4) { title(); return true; }
  return state === 'intro';
}

function press(code) {
  if (wake()) return;
  if (code === 'KeyB') { audio.mute(); return; }
  if (state === 'pick') {
    const d = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[code];
    if (d) stepPlace(...d);
    else hud.mapKey(code);
    if (code === 'Enter' || code === 'Space') { audio.beep([660]); start(); }
    if (['Escape', 'KeyP', 'KeyM'].includes(code)) closeMap();
    return;
  }
  if (state === 'map') {
    if (hud.mapKey(code)) return;
    if (['KeyM', 'Escape', 'KeyP', 'Enter', 'Space'].includes(code)) closeMap();
    return;
  }
  if (code === 'KeyM' && ['drive', 'pause', 'title'].includes(state)) { const was = state; openMap(was === 'drive' ? () => show('drive') : was === 'pause' ? () => pauseMenu() : () => title()); return; }
  if (state === 'drive') {
    if (code === 'Escape' || code === 'KeyP') pauseMenu();
    if (code === 'KeyG') { settings.pixels = (settings.pixels + 1) % PIXELS.length; applySettings(); say('GÖRÜNTÜ: ' + PIXELS[settings.pixels].name); }
    if (code === 'KeyC') { cam.view = (cam.view + 1) % 3; say(VIEWS[cam.view]); }
    if (code === 'KeyR') recover();
    if (code === 'KeyY') { if (settings.look) { free.was = settings.look; settings.look = 0; } else settings.look = free.was; saveSettings(settings); if (settings.look) grab(); else if (document.pointerLockElement) document.exitPointerLock(); say(settings.look ? 'BAKIŞ: ' + LOOKING[settings.look] : 'BAKIŞ SABİTLENDİ'); }
    if (code === 'KeyZ' || code === 'KeyX') setSignal(code === 'KeyZ' ? -1 : 1);
    if (code === 'KeyF') { hazard = !hazard; audio.click(); }
    if (code === 'KeyL') { lightMode = (lightMode + 1) % 3; audio.click(); say(LIGHTS[lightMode]); }
    if (code === 'KeyJ') { high = !high; audio.click(); say(high ? 'UZUN FAR' : 'KISA FAR'); }
    if (code === 'KeyN') { wipers = (wipers + 1) % 3; audio.click(); say(WIPERS[wipers]); }
    if (code === 'KeyT') { tuneTo(1); say(radioSays()); }
    if (code === 'KeyI') { running = !running; if (running) audio.starter(); else audio.click(); say(running ? 'MOTOR ÇALIŞTI' : 'KONTAK KAPALI'); }
    if (code === 'KeyH' || code === 'KeyK') traffic.nudge(seen());
    if ((code === 'KeyE' || code === 'KeyQ') && car.spec.box === 'manual') { if (shift(car, code === 'KeyE' ? 1 : -1)) audio.shift(); else if (!car.busy) audio.refuse(); }
    return;
  }
  if (code === 'Escape' && performance.now() - loose < 250) return; // the same key that let the mouse go
  if (code === 'Escape' || code === 'KeyP') { if (state === 'pause') show('drive'); else if (state !== 'title') items.at(-1).act(); return; }
  const move = d => { selected = (selected + d + items.length) % items.length; audio.beep([440], 0.04); };
  if (code === 'ArrowUp' || code === 'KeyW') move(-1);
  if (code === 'ArrowDown' || code === 'KeyS') move(1);
  if (code === 'ArrowLeft' || code === 'KeyA') adjust(-1);
  if (code === 'ArrowRight' || code === 'KeyD') adjust(1);
  if (code === 'Enter' || code === 'Space') choose();
}
const input = new Input({ key: press, gesture: () => audio.unlock() });

// ---------- Mouse and fingers ----------
const spotAt = e => { const b = overlay.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * hud.w, (e.clientY - b.top) / b.height * hud.h]; };
const held = new Map(); // pointers that are down: id -> [x, y]
let dragged = 0, loose = -1e9;
// While driving the mouse belongs to the game, so that it can turn without end; the browser may refuse, then dragging does it
function grab() { if (settings.look && !input.touch && !document.pointerLockElement) try { overlay.requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed here */ } }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'drive' && settings.look) { loose = performance.now(); pauseMenu(); } });
function lookBy(du, dv) {
  if (!settings.look) return;
  const k = 0.0005 * settings.sense;
  free.x += du * k; free.y += dv * k; free.idle = 0;
}
overlay.addEventListener('pointerdown', e => { if (!held.size) dragged = 0; held.set(e.pointerId, spotAt(e)); if (!document.pointerLockElement) try { overlay.setPointerCapture(e.pointerId); } catch { /* already gone */ } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => held.delete(e.pointerId));
overlay.addEventListener('pointermove', e => {
  if (document.pointerLockElement) { if (state === 'drive') lookBy(e.movementX, e.movementY); return; }
  const [x, y] = spotAt(e), was = held.get(e.pointerId);
  hud.pointer = e.pointerType === 'mouse' ? { x, y } : null;
  if (!was) { // only passing over
    const hit = hud.hits.findIndex(q => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1);
    if (items[hit] && hit !== selected) selected = hit;
    overlay.style.cursor = state === 'map' || state === 'pick' ? hud.buttonAt(x, y) || state === 'pick' && hud.spots.some(q => Math.hypot(q[1] - x, q[2] - y) < 12) ? 'pointer' : 'grab' : items[hit] ? 'pointer' : inGarage() ? 'grab' : 'default';
    return;
  }
  const du = x - was[0], dv = y - was[1], other = [...held].find(([id]) => id !== e.pointerId)?.[1];
  dragged += Math.hypot(du, dv); held.set(e.pointerId, [x, y]);
  if (dragged < 3) return;
  const pinch = other ? Math.hypot(x - other[0], y - other[1]) / Math.max(4, Math.hypot(was[0] - other[0], was[1] - other[1])) : 1;
  if (state === 'map' || state === 'pick') { if (other) { hud.dragMap(du / 2, dv / 2); hud.zoomMap(pinch, (x + other[0]) / 2, (y + other[1]) / 2); hud.view.s = hud.view.goal; } else hud.dragMap(du, dv); }
  else if (inGarage() && !onRoad) { if (other) stage.far = clamp(stage.far / pinch, 4.2, 11); else turnStage(du, dv); }
  else if (state === 'drive') lookBy(du * 3, dv * 3);
});
function turnStage(du, dv) {
  stage.held = true;
  if (stage.inside) { stage.x = clamp(stage.x - du * 0.007, -2.6, 2.6); stage.y = clamp(stage.y - dv * 0.007, -0.7, 0.8); }
  else { stage.a -= du * 0.012; stage.up = clamp(stage.up + dv * 0.008, 0.02, 1.35); }
}
addEventListener('wheel', e => {
  const k = Math.exp(-Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 100) * 0.26);
  if (state === 'map' || state === 'pick') hud.zoomMap(k * k, ...spotAt(e));
  else if (inGarage() && !onRoad) stage.far = clamp(stage.far / k, 4.2, 11);
  else if (state === 'drive') free.zoom = clamp(free.zoom / k, 0.7, 2.6);
}, { passive: true });

overlay.addEventListener('click', e => {
  if (wake() || dragged > 3) return;
  if (state === 'drive' && document.pointerLockElement) { free.x = free.y = 0; return; }
  const [x, y] = spotAt(e);
  if (state === 'pick' || state === 'map') {
    const act = hud.buttonAt(x, y), near = hud.spots.map(q => [Math.hypot(q[1] - x, q[2] - y), q[0]]).sort((a, b) => a[0] - b[0])[0];
    if (act) act(); else if (state === 'pick' && near?.[0] < (input.touch ? 20 : 12)) choosePlace(near[1]);
    return;
  }
  if (state === 'drive') { const b = hud.radarBox; if (b && x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) openMap(() => show('drive')); else grab(); return; }
  const hit = hud.hits.findIndex(q => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1);
  if (hit < 0 || !items[hit]) return;
  selected = hit;
  if (items[hit].adj) adjust(x > (hud.hits[hit].x0 + hud.hits[hit].x1) / 2 + 20 ? 1 : -1); else choose();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'drive') pauseMenu(); });

// ---------- Camera ----------
const inMenu = () => !onRoad;
const seen = () => asSeen(car, at, Math.cos(wrap(car.h - world.heading(at.s))), hazard);
function moveCamera(dt) {
  const c = car, { spec } = c;
  if (cam.fly) { Object.assign(cam, cam.fly); return; } // set from the console with #debug
  const wide = view.width > view.height;
  if (inMenu() && !cabin()) {
    if (!inGarage()) {
      const a = c.h + Math.PI + 0.75 + Math.sin(clock * 0.16) * 0.5, d = 6.6, x = c.x + Math.sin(a) * d * -1, z = c.z + Math.cos(a) * d;
      Object.assign(cam, { x, z, y: Math.max(world.ground(x, z) + 0.7, c.y + 1.5), h: a - 0.3, pitch: -0.12 });
      return;
    }
    // Round the car, which stands beside the menu
    if (!stage.held) stage.a += dt * 0.25;
    const a = c.h + Math.PI + stage.a, d = stage.far, flat = d * Math.cos(stage.up), x = c.x - Math.sin(a) * flat, z = c.z + Math.cos(a) * flat, eye = c.y + 0.65, y = Math.max(world.ground(x, z) + 0.35, eye + d * Math.sin(stage.up));
    Object.assign(cam, { x, z, y, h: a - (wide ? 0.27 : 0), pitch: -Math.atan2(y - eye, flat) + (wide ? 0 : 0.05) });
    return;
  }
  const inside = cabin(), behind = !inMenu() && (input.held('KeyV') || (c.gear < 0 && c.forward < -1));
  if (!inMenu()) {
    // The view the mouse has turned to; it comes back by itself, or at once when it is locked
    free.idle += dt;
    if (cam.view === CHASE) { free.x = wrap(free.x); free.y = clamp(free.y, -0.2, 1.15); } else { free.x = clamp(free.x, -2.6, 2.6); free.y = clamp(free.y, -0.6, 0.8); }
    if (!settings.look || settings.look === 2 && free.idle > 2 && Math.abs(c.forward) > 3) { const k = Math.exp(-dt * (settings.look ? 2.6 : 8)); free.x *= k; free.y *= k; if (Math.abs(free.x) + Math.abs(free.y) < 0.004) free.x = free.y = 0; }
  }
  if (inside || cam.view !== CHASE && !inMenu()) {
    cam.turn += ((behind ? Math.PI : 0) - cam.turn) * Math.min(1, 10 * dt);
    if (cam.turn < 0.01) cam.turn = 0;
    const by = inMenu() ? stage : free;
    cam.look = cam.turn + by.x; cam.tilt = HEAD - by.y;
    const s = inside ? seat(spec) : { x: 0, y: spec.belt + 0.28, z: spec.cabin[0] - 0.1 }, ex = s.x * (1 + Math.cos(cam.turn)) / 2, f = -s.z;
    cam.eye = [ex, s.y, s.z];
    const sp = Math.sin(c.pitch), cp = Math.cos(c.pitch), fx = Math.sin(c.h), fz = -Math.cos(c.h), along = f * cp - s.y * sp;
    Object.assign(cam, { h: c.h + cam.look, pitch: cam.tilt + c.pitch * Math.cos(cam.look), x: c.x + Math.cos(c.h) * ex + fx * along, z: c.z + Math.sin(c.h) * ex + fz * along, y: c.y + s.y * cp + f * sp });
    return;
  }
  // The chase camera trails a little, which is what makes a car look heavy
  cam.follow = wrap(cam.follow + wrap(c.h - cam.follow) * Math.min(1, 6.5 * dt));
  cam.swing += ((behind ? Math.PI : 0) - cam.swing) * Math.min(1, 7 * dt);
  cam.h = cam.follow + cam.swing + free.x;
  let want = (4.4 + spec.half) * free.zoom + clamp(c.ax * 0.14, -0.5, 0.5) + Math.abs(c.forward) * 0.03;
  // Not through a house
  const walls = world.wallsNear(c.x, c.z, want + 1);
  if (walls.length) for (let d = 2.5; d < want; d += 0.5) if (world.blocked(walls, c.x - Math.sin(cam.h) * d * Math.cos(free.y), c.z + Math.cos(cam.h) * d * Math.cos(free.y))) { want = Math.max(2.4, d - 0.5); if (cam.dist > want) cam.dist = want; break; }
  cam.dist = cam.dist == null ? want : cam.dist + (want - cam.dist) * Math.min(1, 3 * dt);
  const flat = cam.dist * Math.cos(free.y), x = c.x - Math.sin(cam.h) * flat, z = c.z + Math.cos(cam.h) * flat, tilt = c.pitch * Math.cos(cam.swing + free.x);
  const y = Math.max(c.y + 2.35 * Math.sqrt(free.zoom) + Math.sin(free.y) * cam.dist - Math.sin(tilt) * cam.dist * 0.8, world.ground(x, z) + (free.y < 0 ? 0.5 : 1.1));
  cam.x = x; cam.z = z; cam.y += (y - cam.y) * Math.min(1, 12 * dt);
  if (Math.abs(cam.y - y) > 6) cam.y = y;
  cam.pitch = -0.13 + tilt * 0.8 - free.y;
}

// ---------- Drawing ----------
// Builds pieces of the world around the camera, a few milliseconds at a time, and forgets those left behind. What is needed is
// only looked up again after some metres
let queue = [], scanned = null;
function stream(budget) {
  const t0 = performance.now();
  if (!scanned || scanned.pixels !== settings.pixels || Math.hypot(scanned.x - cam.x, scanned.z - cam.z) > 20) { scanned = { x: cam.x, z: cam.z, pixels: settings.pixels }; queue = needed(); }
  let n = 0;
  while (n < queue.length) { queue[n++][1](); if (performance.now() - t0 > budget) break; }
  queue.splice(0, n);
  return queue.length;
}
function needed() {
  const look = PIXELS[settings.pixels], ci = Math.floor(cam.x / CHUNK), cj = Math.floor(cam.z / CHUNK), wanted = [];
  const seek = (cache, reach, detail, tax) => {
    const n = Math.ceil(reach / CHUNK);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const d = Math.hypot((i + 0.5) * CHUNK - cam.x, (j + 0.5) * CHUNK - cam.z), k = i + ',' + j;
      if (d < reach && !cache.has(k)) wanted.push([d + tax, () => cache.set(k, { x: (i + 0.5) * CHUNK, z: (j + 0.5) * CHUNK, mesh: r.mesh(landChunk(i, j, detail)) })]);
    }
    for (const [k, c] of cache) if (Math.hypot(c.x - cam.x, c.z - cam.z) > reach + CHUNK * 2) { r.free(c.mesh); cache.delete(k); }
  };
  seek(near, look.near, 1, 0);
  seek(far, look.far, 5, 250);
  const strips = (list, middle, make) => list.forEach((q, k) => {
    const p = middle(k);
    if (!p) return;
    const d = Math.hypot(p.x - cam.x, p.z - cam.z);
    if (!q && d < look.far) wanted.push([d - 200, () => { list[k] = { x: p.x, z: p.z, mesh: r.mesh(make(k)) }; }]);
    if (q && d > look.far + CHUNK * 2) { r.free(q.mesh); list[k] = null; }
  });
  strips(roads, k => road[k * SPAN + SPAN / 2] || road[k * SPAN], roadPiece);
  strips(sides, k => SIDES[k].pts[SIDES[k].pts.length >> 1], k => sideRoad(SIDES[k]));
  return wanted.sort((a, b) => a[0] - b[0]);
}

const meshFor = (kind, make) => { const k = `${kind}/${save.car}/${save.paint}`; if (!meshes.has(k)) meshes.set(k, r.mesh(make(car.spec, PAINT[save.paint]))); return meshes.get(k); };

// The other vehicles with their shadows and brake lights, and the lamps of the traffic lights
const placed = o => { const c = Math.cos(o.h), s = Math.sin(o.h), t = Math.tan(o.pitch || 0); return (u, y, v) => [o.x + c * u - s * v, o.y + y - v * t, o.z + s * u + c * v]; };
const patch = (o, u, y, v) => placed(o)(u, y, v);
// Lamps on a body: at(u, y, v) finds a point on it
function lampsOf(b, at, spec, { brake, tail, left, right, reverse, head }) {
  const kit = lampKit(spec), light = (points, c) => { for (const p of points) b.push(...at(...p), 0, 0, T.GLOW, ...c, 1); };
  if (tail && !brake) light(kit.tail, [0.72, 0.05, 0.04]);
  if (brake) light(kit.brake, [1, 0.12, 0.07]);
  if (reverse) light(kit.reverse, [1, 1, 0.95]);
  if (left) light(kit.left, [1, 0.58, 0.08]);
  if (right) light(kit.right, [1, 0.58, 0.08]);
  if (head) light(kit.head, head > 1 ? [1, 1, 1] : [1, 0.95, 0.8]);
}
// Bodies of the traffic, one for each model and in any colour. They are made by a worker, all of them while the menus are up;
// a car whose body is not there yet stays out of sight for that moment. Without a worker they are made here, one at a time
const bodies = new Map(), asked = new Set(), made = [];
const bodyKey = (model, paint) => (FLEET[model].build ? model + '/' + paint : model);
let builder = null, built = 0;
try {
  builder = new Worker(new URL('./builder.js', import.meta.url), { type: 'module' });
  builder.onmessage = e => made.push(e.data);
  builder.onerror = () => { builder = null; asked.clear(); };
} catch { /* made here instead */ }
function askBody(model, paint) {
  const k = bodyKey(model, paint);
  if (asked.has(k)) return;
  asked.add(k); builder.postMessage([model, paint]);
}
function bodyOf(o) {
  const m = bodies.get(bodyKey(o.model, o.paint));
  if (m) { r.paint(paintOf(o.paint)); return m; }
  if (builder) askBody(o.model, o.paint);
  else if (built !== clock) { built = clock; made.push({ model: o.model, paint: o.paint, data: plainVehicle(o.model, o.paint) }); }
  return null;
}
// Two at most go to the graphics card with each picture
function takeBodies() { for (const q of made.splice(0, 2)) { bodies.set(bodyKey(q.model, q.paint), r.mesh(q.data)); if (q.lamps) keepKit(FLEET[q.model].spec, q.lamps); } }
// Street lamps and lit forecourts near the camera, found again whenever it enters another chunk
let lampKey = '', lampList = [], parkKey = '', parked = [];
// Cars at the kerb within reach, with the slope they stand on
function gatherParked(eye) {
  const ci = Math.floor(eye.x / CHUNK), cj = Math.floor(eye.z / CHUNK);
  if (parkKey === ci + ',' + cj) return;
  parkKey = ci + ',' + cj; parked = [];
  for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) for (const o of world.objects(i, j)) if (o.kind === 'car') {
    const s = Math.sin(o.h), c = Math.cos(o.h);
    o.pitch ??= Math.atan2(world.ground(o.x + s, o.z - c) - world.ground(o.x - s, o.z + c), 2);
    parked.push(o);
  }
}
function shine(eye) {
  const ci = Math.floor(eye.x / CHUNK), cj = Math.floor(eye.z / CHUNK), cones = [], bulbs = [], power = clamp(sky.night * 1.15, 0, 1);
  if (beams()) cones.push([car.x + Math.sin(car.h) * car.spec.half, car.y + 0.6, car.z - Math.cos(car.h) * car.spec.half, (beams() > 1 ? 1.7 : 1) * Math.max(0.12, power), Math.sin(car.h), -Math.cos(car.h)]);
  if (power < 0.1) return { cones, bulbs };
  if (lampKey !== ci + ',' + cj) {
    lampKey = ci + ',' + cj; lampList = [];
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const o of world.objects(i, j)) {
      if (o.kind === 'lamp') lampList.push([o.x + Math.sin(o.h) * 2.35, o.y + 8.2, o.z - Math.cos(o.h) * 2.35, true]);
      if (o.kind === 'canopy') lampList.push([o.x, o.y + 4.8, o.z, false], [o.x + 5, o.y + 4.8, o.z + 5, false]);
    }
  }
  const from = q => Math.hypot(q[0] - eye.x - Math.sin(eye.h) * 18, q[2] - eye.z + Math.cos(eye.h) * 18);
  for (const q of [...lampList].sort((a, b) => from(a) - from(b)).slice(0, 10)) bulbs.push([q[0], q[1] - 3, q[2], power]);
  for (const c of traffic.all().map(c => [Math.hypot(c.x - eye.x, c.z - eye.z), c]).filter(q => q[0] < 130).sort((a, b) => a[0] - b[0]).slice(0, 6 - cones.length)) { const o = c[1]; cones.push([o.x + Math.sin(o.h) * o.half, o.y + 0.6, o.z - Math.cos(o.h) * o.half, 0.75 * power, Math.sin(o.h), -Math.cos(o.h)]); }
  return { cones, bulbs };
}
// Rain and snow in the air around the camera
const SPECKS = Array.from({ length: 460 }, (_, i) => [1, 2, 3].map(k => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1));
function falling(b, eye) {
  if (weather.rain < 0.03) return;
  const cold = weather.snowAt(eye.y), W = 22, H = 12, mod = (v, m) => ((v % m) + m) % m, cos = Math.cos(eye.h), sin = Math.sin(eye.h), cx = eye.x + sin * 9.5, cz = eye.z - cos * 9.5, tone = sky.light.map(v => Math.min(1, v * 0.85 + 0.08));
  const count = Math.round(SPECKS.length * weather.rain * (cold > 0.5 ? 1 : 0.85)), vx = 1.2 - car.vx, vz = -car.vz;
  for (let i = 0; i < count; i++) {
    const [a, c, d] = SPECKS[i], flake = i / count < cold, fall = flake ? 1.7 : 10.5, sway = flake ? Math.sin(clock * 1.3 + i) * 0.5 : 0;
    const x = cx - W / 2 + mod(a * W + clock * 1.2 + sway - cx, W), z = cz - W / 2 + mod(d * W - cz, W), y = eye.y - 5 + mod(c * H - clock * fall * (0.85 + a * 0.3) - eye.y, H);
    if (Math.hypot(x - eye.x, z - eye.z) < 1.4) continue;
    if (flake) { const s = 0.026; quad(b, [[x - cos * s, y - s, z - sin * s], [x + cos * s, y - s, z + sin * s], [x + cos * s, y + s, z + sin * s], [x - cos * s, y + s, z - sin * s]], T.WHITE, tone.map(v => Math.min(1, v * 1.15)), 1, 1, 0.9); continue; }
    const t = 0.042, w = 0.0085, ex = x + vx * t, ey = y - fall * t, ez = z + vz * t;
    quad(b, [[ex - cos * w, ey, ez - sin * w], [ex + cos * w, ey, ez + sin * w], [x + cos * w, y, z + sin * w], [x - cos * w, y, z - sin * w]], T.WHITE, tone.map(v => Math.min(1, v * 1.12)), 1, 1, 0.62);
  }
}
function others(eye, look, seen) {
  const fxs = [], dark = dusk(), side = [Math.cos(eye.h), Math.sin(eye.h)];
  gatherParked(eye); takeBodies();
  if (sky.night > 0.3) for (const [x, y, z, own] of lampList) if (own) quad(fxs, [[x - side[0] * 0.2, y - 0.07, z - side[1] * 0.2], [x + side[0] * 0.2, y - 0.07, z + side[1] * 0.2], [x + side[0] * 0.2, y + 0.07, z + side[1] * 0.2], [x - side[0] * 0.2, y + 0.07, z - side[1] * 0.2]], T.GLOW, [1, 0.86, 0.58]);
  life.show(clock, eye, Math.min(look.far, sky.far), seen, (name, make, x, y, z, h, pitch, roll) => { if (!meshes.has(name)) meshes.set(name, r.mesh(make())); r.draw(meshes.get(name), pose(x, y, z, h, pitch, roll)); });
  // Steam over the hot springs
  for (const o of world.SPRINGS) {
    if (Math.hypot(o.x - eye.x, o.z - eye.z) > Math.min(look.near, sky.far) || !seen(o, 20)) continue;
    for (let i = 0; i < 12; i++) {
      const u = (clock * 0.09 + i / 12) % 1, w = 0.7 + u * 2.4, across = ((i * 5) % 12 - 5.5) * 1.5, x = o.x + Math.cos(o.h) * across - Math.sin(o.h) * 5 + u * 3, z = o.z + Math.sin(o.h) * across + Math.cos(o.h) * 5, y = o.y + 0.9 + u * 9;
      quad(fxs, [[x - side[0] * w, y - w * 0.6, z - side[1] * w], [x + side[0] * w, y - w * 0.6, z + side[1] * w], [x + side[0] * w, y + w * 0.6, z + side[1] * w], [x - side[0] * w, y + w * 0.6, z - side[1] * w]], T.WHITE, sky.light.map(v => Math.min(1, v * 0.9 + 0.06)), 1, 1, 0.3 * Math.min(1, u * 6) * (1 - u));
    }
  }
  for (const o of parked) {
    const d = Math.hypot(o.x - eye.x, o.z - eye.z), X = 0.86, L = 2.1;
    if (d > Math.min(230, sky.far) || !seen(o, 5)) continue;
    const mesh = bodyOf(o, d);
    if (!mesh) continue;
    r.draw(mesh, pose(o.x, o.y, o.z, o.h, o.pitch));
    quad(fxs, [patch(o, -X, 0.04, L), patch(o, X, 0.04, L), patch(o, X, 0.04, -L), patch(o, -X, 0.04, -L)], T.WHITE, [0.03, 0.03, 0.04], 1, 1, 0.6);
  }
  for (const o of traffic.all()) {
    const d = Math.hypot(o.x - eye.x, o.z - eye.z);
    if (d > Math.min(look.near * 1.25, sky.far) || !seen(o, 9)) continue;
    const mesh = bodyOf(o, d);
    if (!mesh) continue;
    r.draw(mesh, pose(o.x, o.y, o.z, o.h, o.pitch));
    const wink = (clock * 1.4 + o.paint * 0.17) % 1 < 0.5;
    if (!o.f.build) lampsOf(fxs, placed(o), o.f.spec, { brake: o.a < -0.7 || o.v < 0.1, tail: dark, left: o.left && wink, right: o.right && wink, head: dark ? 1 : 0 });
    else if (o.a < -0.7 || o.v < 0.1 || dark) for (const e of [-1, 1]) { const x = e * (o.wide - 0.24), v = o.half + 0.1; quad(fxs, [patch(o, x - 0.13, 0.8, v), patch(o, x + 0.13, 0.8, v), patch(o, x + 0.13, 0.92, v), patch(o, x - 0.13, 0.92, v)], T.GLOW, o.a < -0.7 || o.v < 0.1 ? [1, 0.12, 0.07] : [0.62, 0.05, 0.04]); }
    if (d > 220) continue;
    const X = o.wide + 0.04, L = o.half + 0.05;
    quad(fxs, [patch(o, -X, 0.045, L), patch(o, X, 0.045, L), patch(o, X, 0.045, -L), patch(o, -X, 0.045, -L)], T.WHITE, [0.03, 0.03, 0.04], 1, 1, 0.6);

  }
  for (const j of JUNCTIONS) {
    const m = road[Math.round(j.s / STEP)];
    if (Math.hypot(m.x - eye.x, m.z - eye.z) > 420) continue;
    const { light } = phase(j, traffic.time);
    for (const o of j.signals) {
      for (const [u, y] of HEADS) for (const [dy, name] of LAMPS) {
        if (name !== light) continue;
        const q = (a, b) => patch({ ...o, pitch: 0 }, u + a, y + dy + b, 0.17), e = 0.1;
        quad(fxs, [q(-e, -e), q(e, -e), q(e, e), q(-e, e)], T.GLOW, { red: [1, 0.14, 0.1], amber: [1, 0.7, 0.1], green: [0.2, 1, 0.5] }[name]);
      }
    }
  }
  r.drawDynamic(fxs);
}

function scene(eye, fov, rect = null) {
  const [w, h] = rect ? rect.slice(2) : [view.width, view.height], look = PIXELS[settings.pixels], tan = Math.tan(fov / 2), lens = perspective(fov, w / h, 0.35, 5200);
  if (rect) lens[0] *= -1;
  const vp = mul(lens, camera(0, 0, 0, eye.h, eye.pitch)), fx = Math.sin(eye.h), fz = -Math.cos(eye.h), spread = Math.tan(fov / 2) * w / h * 1.1 + 0.05;
  r.begin(vp, [eye.x, eye.y, eye.z], sky, shine(eye), [eye.h, eye.pitch, tan * w / h * (rect ? -1 : 1), tan], rect);
  const seen = (o, size) => { const dx = o.x - eye.x, dz = o.z - eye.z, along = dx * fx + dz * fz; return along > -size && Math.abs(dx * fz - dz * fx) < (Math.max(0, along) + size) * spread + size; };
  const draw = o => r.draw(o.mesh);
  // From near to far, so that what is hidden costs little; the mirror leaves out the small things far off
  const away = q => Math.hypot(q.x - eye.x, q.z - eye.z), most = rect ? 500 : Infinity;
  for (const [, c] of [...near.values()].filter(c => seen(c, 125)).map(c => [away(c), c]).sort((a, b) => a[0] - b[0])) draw(c);
  for (const [k, c] of far) if (!near.has(k) && seen(c, 125)) draw(c);
  for (const q of roads) if (q && seen(q, 100) && away(q) < most) draw(q);
  for (const q of sides) if (q && seen(q, 200) && away(q) < most) draw(q);

  r.bare();
  others(eye, look, seen);

  const c = car, { spec } = c, inside = cabin() || cam.view !== CHASE && !inMenu(), air = [];
  if (rect) return; // the mirror looks out of the back, past the car itself
  falling(air, eye);
  if (inside) { r.drawDynamic(air); return; }
  r.draw(meshFor('body', carMesh), pose(c.x, c.y, c.z, c.h, c.pitch, c.roll));
  const cos = Math.cos(c.h), sin = Math.sin(c.h);
  const R = wheelR(spec);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([k, e], i) => {
    const u = k * wheelX(spec), f = e * spec.axle, y = c.y + Math.sin(c.pitch) * f + Math.sin(c.roll) * u;
    r.draw(meshFor(k < 0 ? 'left' : 'right', q => wheel([], 0, 0, 0, q.look.rim, R, k)), pose(c.x + cos * u + sin * f, clamp(c.wheels[i], y - 0.09, y + 0.09) + R, c.z + sin * u - cos * f, c.h + (e > 0 ? c.delta : 0), -rolled));
  });
  // Shadow and brake lights
  const fxs = [], foot = (u, f) => { const x = c.x + cos * u + sin * f, z = c.z + sin * u - cos * f, i = f > 0 ? 0 : 2, y = (c.wheels[i] + c.wheels[i + 1]) / 2 + (c.wheels[i + 1] - c.wheels[i]) / 1.5 * u; return [x, y + 0.035, z]; }, X = spec.wide + 0.03, L = spec.half + 0.05;
  quad(fxs, [foot(-X, -L), foot(X, -L), foot(X, L), foot(-X, L)], T.WHITE, [0.03, 0.03, 0.04], 1, 1, 0.6);
  {
    const m = pose(c.x, c.y, c.z, c.h, c.pitch, c.roll), p = (x, y, z) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]), [left, right] = blinks();
    lampsOf(fxs, p, spec, { brake: c.brake > 0.05, tail: beams() > 0, left, right, reverse: c.gear < 0 && running, head: beams() });
  }
  fxs.push(...air);
  r.drawDynamic(fxs);
}

let navAt = -1, navBox = null;
// The dashboard goes on top of the road, then the road behind goes into the mirror
function interior(fov) {
  const { spec } = car, s = seat(spec), w = view.width, h = view.height, vp = mul(perspective(fov, w / h, 0.05, 20), camera(...cam.eye, cam.look, cam.tilt));
  const [sx, sy, sz] = sky.sun, ch = Math.cos(car.h), sh = Math.sin(car.h);
  r.layer(vp, cam.eye, sky.light.map((v, i) => v * 0.9 + sky.night * [0.13, 0.12, 0.11][i]), [sx * ch + sz * sh, sy, sz * ch - sx * sh]);
  r.draw(meshFor('inside', cockpitMesh), IDENTITY);
  r.draw(meshFor('wheel', steeringMesh), pose(...s.wheel, 0, -0.35, -rim));
  const buf = [];
  moving(buf, spec, {
    speed: Math.abs(car.forward) / spec.max, rev: car.rpm / spec.redline * 0.9, kmh: Math.round(Math.abs(car.forward) * 3.6), gear: car.gear, still: Math.abs(car.forward) < 0.3 && !car.gas,
    station: STATIONS[save.station], clock: showHour(hour), temp: weather.temperature(hour, car.y), blink: blinks(), beams: beams(), running, held: input.held('Space'), sway: swing,
    rain: weather.rain, snow: weather.snowAt(car.y), wipe, time: clock,
  });
  r.drawDynamic(buf);
  // The map on the screen, a few times a second
  const m = screenOf(spec), sheet = [], fresh = clock - navAt > 0.06 || clock < navAt;
  if (fresh) navAt = clock;
  quad(sheet, [[m.x0, m.y1, m.z], [m.x1, m.y1, m.z], [m.x1, m.y0, m.z], [m.x0, m.y0, m.z]], T.WHITE, [1, 1, 1]); // a canvas has its first row on top
  r.picture(sheet, fresh ? hud.dash(car, traffic.all(), { clock: showHour(hour), temp: weather.temperature(hour, car.y), radio: spec.inside.screen ? STATIONS[save.station].name : null }) : null);
  const spot = (u, v, z) => { const q = [0, 1, 3].map(i => vp[i] * u + vp[4 + i] * v + vp[8 + i] * z + vp[12 + i]); return [(q[0] / q[2] + 1) / 2 * hud.w, (1 - q[1] / q[2]) / 2 * hud.h]; };
  const [a0, b0] = spot(m.x0, m.y1, m.z), [a1, b1] = spot(m.x1, m.y0, m.z);
  // On a narrow upright display the screen can lie outside the picture; then the radar stays
  navBox = Math.abs(cam.look) > 0.5 || Math.abs(cam.tilt - HEAD) > 0.3 ? { x0: 0, x1: 0, y0: 0, y1: 0 } : a0 > -4 && a1 < hud.w + 4 && b0 > 0 && b1 < hud.h ? { x0: a0, x1: a1, y0: b0, y1: b1 } : null;
  if (Math.abs(cam.look) > 0.22 || Math.abs(cam.tilt - HEAD) > 0.3) return; // the picture in the glass only fits when seen from about straight on
  const { x, y, z, w: mw, h: mh } = s.mirror;
  const on = (u, v) => { const q = [0, 1, 3].map(i => vp[i] * u + vp[4 + i] * v + vp[8 + i] * z + vp[12 + i]); return [Math.round((q[0] / q[2] + 1) / 2 * w), Math.round((q[1] / q[2] + 1) / 2 * h)]; };
  const [x0, y0] = on(x - mw, y - mh), [x1, y1] = on(x + mw, y + mh);
  if (x0 < 0 || y0 < 0 || x1 > w || y1 > h || x1 - x0 < 8 || y1 - y0 < 4) return;
  scene({ ...cam, h: car.h + Math.PI, pitch: -0.03 - car.pitch }, 0.3, [x0, y0, x1 - x0, y1 - y0]);
}

// ---------- Loop ----------
function resize() {
  const look = PIXELS[settings.pixels], W = innerWidth, H = innerHeight, a = W / H, rows = Math.round(Math.min(look.rows, Math.min(W, H) * (devicePixelRatio || 1)) * (look.clean ? detail : 1));
  const fitTo = (short, long) => (a >= 1 ? [Math.min(long, Math.round(short * a)), short] : [short, Math.min(long, Math.round(short / a))]);
  [view.width, view.height] = fitTo(rows, rows * 2.4);
  view.style.imageRendering = look.clean ? 'auto' : 'pixelated';
  r.setClean(!!look.clean);
  // Text and gauges are always sharp, whatever the 3D resolution
  const d = Math.min(devicePixelRatio || 1, 1440 / Math.min(W, H));
  hud.resize(Math.round(W * d), Math.round(H * d));
}

function advance(dt, controls) {
  const n = Math.max(1, Math.ceil(dt * 120));
  if (settings.flow) hour = (hour + dt * 10 / 3600) % 24; // ten times real time, as the road is a tenth of its length
  weather.step(dt);
  traffic.care = 1 - 0.12 * weather.rain - 0.25 * weather.mist - 0.1 * weather.coverAt(car.y);
  if (!running) { if (controls.throttle > 0 && quiet()) say(input.touch ? 'KONTAK KAPALI' : 'KONTAK KAPALI: I'); controls = { ...controls, throttle: car.forward > 0.5 ? Math.min(0, controls.throttle) : 0 }; }
  traffic.step(dt, seen()); traffic.streets(dt, car);
  for (let k = 0; k < n; k++) {
    step(car, dt / n, controls, land); rolled = (rolled + car.forward * dt / n / wheelR(car.spec)) % (2 * Math.PI);
    const hit = Math.max(world.collide(car), traffic.collide(car), life.collide(car));
    if (hit > 1.5) audio.thud(hit);
  }
  if (!running) car.rpm = 0;
  equipment(dt);
  traffic.populate(at.s);
  for (const e of traffic.events.splice(0)) audio.horn(Math.hypot(e.x - car.x, e.z - car.z));
  at = world.project(car.x, car.z) || at;
  const way = Math.cos(wrap(car.h - world.heading(at.s)));
  if (Math.abs(way) > 0.5 && Math.abs(car.forward) > 2) dir = way > 0 ? 1 : -1;
  // Past either end, or far out in the fields
  const away = world.project(car.x, car.z) ? 0 : world.closest(car.x, car.z).d;
  if (away > 500) { recover(); say('YOLA GERİ DÖNDÜN'); } else if (away > 150 && quiet() && !world.sideAt(car.x, car.z) && !SIDES.some(q => Math.hypot(q.pts.at(-1).x - car.x, q.pts.at(-1).z - car.z) < 150)) say(input.touch ? 'YOLA DÖNMEK İÇİN: YOL' : 'YOLA DÖNMEK İÇİN: R');
  const tip = world.TIPS.find(t => t.dir === dir && Math.abs(at.s - t.s) < 25);
  if (tip && quiet()) say(world.townAt(tip.s - tip.dir * 8).name + ': YOLUN SONU');
}

// The sign with the name of the place, once on the way in
function arrive(dt) {
  const t = world.townAt(at.s);
  if (t && t.name !== place0) { place0 = t.name; arrival = { kind: BELDE.includes(t.name) ? 'BELDE' : KINDS[t.size], name: t.name, t: 4 }; }
  if (!t) place0 = null;
  // Behind the main road the plate names the neighbourhood instead
  const q = t && Math.abs(at.lat) > world.halfWidth(at.s) + 4 && !arrival ? world.quarterOf(at) : null;
  if (q && q !== quarter0) { quarter0 = q; arrival = { kind: t.name, name: q.name + ' MAH.', t: 4 }; }
  if (arrival && (arrival.t -= dt) <= 0) arrival = null;
}
// How strongly another car sweeps past, for the sound of it
function rush() {
  let k = 0;
  const vx = car.vx, vz = car.vz;
  for (const o of traffic.all()) { const d = Math.hypot(o.x - car.x, o.z - car.z); if (d < 26) k = Math.max(k, (1 - d / 26) ** 2 * Math.min(1, Math.hypot(Math.sin(o.h) * o.v - vx, -Math.cos(o.h) * o.v - vz) / 40) * (o.f.heavy ? 1.3 : 0.9)); }
  return k;
}

// When the graphics card cannot follow, the picture gets coarser step by step, and finer again once there is room.
// The middle of forty frames counts, so that a single hitch changes nothing
let detail = 1, paces = [], paceAt = 0, tried = 0, patience = 15000;
function keepUp(now) {
  if (paceAt && now - paceAt < 250) paces.push(now - paceAt);
  paceAt = now;
  if (paces.length < 40) return;
  const mid = paces.sort((a, b) => a - b)[20], was = detail;
  paces = [];
  if (mid > 21) { if (tried && now - tried < 5000) patience = Math.min(patience * 2, 240000); detail = Math.max(0.5, detail * 0.85); tried = now; }
  else if (mid < 17.5 && detail < 1 && now - tried > patience) { detail = Math.min(1, detail / 0.85); tried = now; }
  if (detail !== was) resize();
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.05);
  last = now; clock += dt;
  input.poll();
  if (state === 'drive') { advance(dt, input.drive()); arrive(dt); keepUp(now); }
  notices = notices.filter(n => (n.t -= dt) > 0);
  render(dt, 5);
}
function render(dt, budget) {
  sky = weather.look(hour, PIXELS[settings.pixels].far);
  if (state !== 'drive') weather.wind += dt;
  if (state !== 'gate' && state !== 'intro' && state !== 'map' && state !== 'pick') {
    moveCamera(dt);
    life.step(state === 'pause' ? 0 : dt, clock, car);
    stream(budget);
    const fov = (view.height > view.width ? FOV * 1.25 : FOV) * (cabin() ? 1.1 : 1);
    scene(cam, fov);
    if (cabin()) interior(fov);
  }
  // The gauges are drawn thirty times a second at most
  if (state === 'drive' && hudState === state && clock - hudAt < 0.03) { sound(); return; }
  const since = Math.min(0.1, clock - hudAt);
  hudAt = clock; hudState = state;
  hud.clear();
  if (state === 'gate') { hud.shade(1); hud.pixels('BIHUNE GAMES', hud.w / 2, hud.h * 0.42, '#f6efdc', 2, 0.5); if (clock % 1 < 0.6) hud.text(input.touch ? 'DOKUN' : 'BİR TUŞA BAS VEYA TIKLA', hud.w / 2, hud.h * 0.56, YELLOW, 1, 0.5); }
  else if (state === 'intro') { if (intro.draw(hud, dt)) title(); }
  else if (state === 'title') hud.title(items, selected, input.touch, VERSION, [`${car.spec.brand} ${car.spec.name}`, save.from]);
  else if (inGarage()) hud.garage(car.spec, items, selected, input.touch, stage.inside && !onRoad);
  else if (state === 'map' || state === 'pick') hud.fullMap(car, input.touch, state === 'pick' ? { name: save.from, starts: STARTS } : null, mapActs);
  else if (panel) hud.panel(panel, items, selected);
  else hud.drive({ car, at, dir, cars: traffic.all(), notices, arrival, clock, inside: cam.view === COCKPIT, screen: cam.view === COCKPIT ? navBox : null, when: showHour(hour) + '  ' + weather.temperature(hour, car.y) + '°C', blink: blinks(), beams: beams(), running, dt: since, locked: settings.look && !input.touch && !document.pointerLockElement ? 'FAREYLE BAKINMAK İÇİN TIKLA' : null });
  sound();
}
let hudAt = 0, hudState = '';
function sound() {
  audio.update(state === 'drive' ? car : null, inMenu() ? 'menu' : null, state === 'drive' ? rush() : 0, { station: onRoad ? STATIONS[save.station].id : null, rain: onRoad ? weather.rain * (1 - weather.snowAt(car.y)) : 0, inside: cam.view === COCKPIT, running, shore: onRoad ? life.shore : 0, gulls: sky.night < 0.4 && weather.rain < 0.3, horn: state === 'drive' && (input.held('KeyH') || input.pressed('horn')) });
}

try {
  r = new Renderer(view);
  if (builder) for (const [model, f] of Object.entries(FLEET).sort((a, b) => b[1].share - a[1].share)) askBody(model, 0);

  fit();
  applySettings();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
  if (location.hash.startsWith('#debug')) window.game = { free, stage, bodies, get detail() { return detail; }, get car() { return car; }, get at() { return at; }, get state() { return state; }, cam, near, far, roads, sides, world, press, advance, render, place, hud, traffic, life, settings, applySettings, title, start, save, weather, set hour(v) { hour = v; }, get hour() { return hour; }, get gear() { return { signal, hazard, high, running, beams: beams(), wipe }; }, get items() { return items.map(i => i.label); } };
} catch (e) {
  console.error(e);
  document.getElementById('error').hidden = false;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Service worker:', e));
