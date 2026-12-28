// How a heavy car behaves on a real road. SI units throughout: metres, kilograms, newtons.
// The world supplies ground(x, z), surface(x, z) and slope(x, z); it also owns collisions.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const G = 9.81, AIR = 0.6;          // AIR: half the density of air
const WHEEL = 0.31, TRACK = 0.75;   // tyre radius, half the track
const TURN = 15;                    // sideways pull in m/s2 that full steering asks for at speed
const TAU = Math.PI * 2;
// The map is ten times smaller than the country, so its bends are far tighter than real ones: sideways the tyres hold more as speed rises
const hold = v => 1 + 1.05 * clamp((v - 14) / 22, 0, 1);

// Sideways force by slip angle: rises to 1 at about 10 degrees, then fades as the tyre slides
export const tyre = slip => Math.sin(1.5 * Math.atan(slip * 10));

// Furthest the front wheels turn, in radians: full lock when parking, a few degrees on the open road
export const lock = (spec, v) => Math.min(0.56, (spec.axle * 2 * TURN * hold(v) / (v * v + 1) + 0.008) * (spec.turn || 1));

export function torque(spec, rpm) {
  const t = spec.torque;
  if (rpm <= t[0][0]) return t[0][1] * clamp(rpm / t[0][0], 0.3, 1);
  for (let i = 1; i < t.length; i++) if (rpm <= t[i][0]) return mix(t[i - 1][1], t[i][1], (rpm - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
  return 0;
}

const ratio = (spec, gear) => (gear < 0 ? spec.back : spec.ratios[gear - 1]) * spec.final;
export const rpmAt = (spec, gear, v) => Math.abs(v) / WHEEL * ratio(spec, gear) * 60 / TAU;

export function makeCar(spec) {
  return {
    spec, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, yaw: 0, steer: 0, delta: 0, gas: 0, brake: 0,
    gear: 1, rpm: spec.idle, busy: 0, wait: 0, ax: 0, ay: 0, forward: 0, slide: 0,
    pitch: 0, roll: 0, vy: 0, vp: 0, vr: 0, wheels: [0, 0, 0, 0], shock: 0, rough: 0,
  };
}

// Puts the car down at rest
export function place(c, world, x, z, h) {
  Object.assign(c, makeCar(c.spec), { x, z, h });
  const w = wheelHeights(c, world);
  c.wheels = w;
  c.y = (w[0] + w[1] + w[2] + w[3]) / 4;
  c.pitch = Math.atan((w[0] + w[1] - w[2] - w[3]) / 2 / (c.spec.axle * 2));
  c.roll = Math.atan((w[1] + w[3] - w[0] - w[2]) / 2 / (TRACK * 2));
}

// Front left, front right, rear left, rear right
function wheelHeights(c, world) {
  const sin = Math.sin(c.h), cos = Math.cos(c.h), a = c.spec.axle;
  return [[-TRACK, a], [TRACK, a], [-TRACK, -a], [TRACK, -a]].map(([u, f]) => world.ground(c.x + cos * u + sin * f, c.z + sin * u - cos * f));
}

function engage(c, gear) {
  c.gear = gear;
  c.busy = c.spec.shift;
  c.wait = c.spec.shift + 0.9;
}

// The driver's own shift; only a manual car listens. False when the box refuses
export function shift(c, d) {
  const { spec } = c, g = c.gear + d;
  if (spec.box !== 'manual' || c.busy || g < -1 || g > spec.ratios.length) return false;
  if (g < 0 && c.forward > 1.5 || g > 0 && c.forward < -1.5) return false;
  if (d < 0 && g > 0 && rpmAt(spec, g, c.forward) > spec.redline * 1.02) return false;
  engage(c, g);
  return true;
}

function automatic(c, pedal) {
  const { spec, gear: g, forward: v } = c;
  if (pedal < 0 && v < 0.4) { if (g !== -1) engage(c, -1); return; }
  if (g < 1) { if (pedal > 0 && v > -0.6) engage(c, 1); return; }
  if (c.wait > 0) return;
  const rpm = rpmAt(spec, g, v), up = mix(0.36, 0.84, c.gas) * spec.redline, down = mix(0.3, 0.62, c.gas) * spec.redline;
  if (g < spec.ratios.length && rpm > up) engage(c, g + 1);
  else if (g > 1 && (rpmAt(spec, g - 1, v) < down || rpm < spec.idle * 1.5)) engage(c, g - 1);
}

// Moves c for dt seconds (at most 1/60). throttle: -1 brake .. 1 gas; steer: -1 left .. 1 right
export function step(c, dt, { throttle, steer, handbrake }, world) {
  const { spec } = c, base = spec.axle * 2, a = base * (1 - spec.bal), b = base * spec.bal, m = spec.mass, inertia = m * a * b * 1.15;
  const sin = Math.sin(c.h), cos = Math.cos(c.h), vf = c.vx * sin - c.vz * cos, vl = c.vx * cos + c.vz * sin, v = Math.abs(vf);
  c.forward = vf;

  // Gearbox and pedals. In reverse an automatic swaps the pedals; a manual keeps gas on gas
  c.busy = Math.max(0, c.busy - dt); c.wait = Math.max(0, c.wait - dt);
  if (spec.box === 'auto') automatic(c, throttle);
  const back = c.gear < 0, wish = back && spec.box === 'auto' ? -throttle : throttle;
  const toward = (p, q, up, down) => (q > p ? Math.min(q, p + up * dt) : Math.max(q, p - down * dt));
  c.gas = toward(c.gas, Math.max(0, wish), 2.2, 5);
  c.brake = toward(c.brake, Math.max(0, -wish), 3, 8);

  // The faster the car, the harder the wheel is to wind on; letting it come back stays easy
  const easing = Math.sign(steer) !== Math.sign(c.steer) || Math.abs(steer) < Math.abs(c.steer);
  const rate = easing ? 13.3 / (1 + v / 32) : 7 / (1 + (v / 26) ** 1.5);
  c.steer = toward(c.steer, steer, rate, rate);
  const drift = v > 4 ? Math.atan2(vl, v) : 0;
  c.delta = c.steer * lock(spec, v) + (vf > 0 ? clamp(drift, -0.3, 0.3) * 0.5 : 0);

  // Engine: an automatic clutch slips below pulling speed, so nothing ever stalls
  let drive = 0;
  const turning = c.gear ? rpmAt(spec, c.gear, vf) : 0;
  if (c.gear && !c.busy) {
    const low = Math.abs(c.gear) === 1 ? 1900 : c.gear === 2 ? 1300 : 0, rpm = Math.max(turning, low * c.gas);
    const pull = turning > spec.redline ? 0 : torque(spec, rpm) * c.gas;
    const hold = v > 1 ? (12 + turning * 0.008) * (1 - c.gas) + (turning > spec.redline ? 90 : 0) : 0; // engine braking
    drive = (pull * (back ? -1 : 1) - hold * Math.sign(vf)) * ratio(spec, c.gear) * 0.9 / WHEEL;
  }
  const show = c.gear && !c.busy ? Math.max(turning, spec.idle, (Math.abs(c.gear) === 1 ? 1900 : 0) * c.gas) : Math.max(spec.idle, c.gear ? turning : c.gas * spec.redline * 0.95);
  c.rpm += (Math.min(show, spec.redline * 1.03) - c.rpm) * Math.min(1, dt * (c.busy ? 7 : 14));

  // Weight on each axle and what the surface allows
  const road = world.surface(c.x, c.z), grip = spec.mu * road.grip, shiftW = m * c.ax * spec.height / base;
  const Nf = Math.max(0.15, spec.bal - shiftW / (m * G)) * m * G, Nr = m * G - Nf, F = grip * Nf, R = grip * Nr;
  c.rough = road.rough;

  // Along the car. Anti-lock and traction control keep both axles inside their grip
  const still = v < 0.35, brakes = c.brake * m * G * 1.05, front = { front: 1, rear: 0, all: 0.5 }[spec.drive];
  const stop = q => (still ? 0 : -Math.sign(vf) * q);
  let lf = drive * front + stop(brakes * 0.66), lr = drive * (1 - front) + stop(brakes * 0.34);
  lf = clamp(lf, -F * 0.93, F * 0.93); lr = clamp(lr, -R * 0.9, R * 0.9);
  if (handbrake && !still) lr = -Math.sign(vf) * R * 0.85;

  // Across the car, with whatever grip is left
  const cd = Math.cos(c.delta), sd = Math.sin(c.delta), pace = Math.max(2, v), dir = vf < 0 ? -1 : 1;
  const left = (l, N) => Math.sqrt(Math.max(0.12, 1 - (l / (N || 1)) ** 2));
  const more = 1 + (hold(v) - 1) * Math.min(1, road.grip) ** 3, sf = -F * more * left(lf, F) * tyre(Math.atan2(vl + c.yaw * a, pace) - c.delta * dir);
  const sr = -R * (1.06 + 0.16 * (hold(v) - 1)) * more * left(lr, R) * tyre(Math.atan2(vl - c.yaw * b, pace));

  const [gx, gz] = world.slope(c.x, c.z), hill = -m * G * (gx * sin - gz * cos), side = -m * G * (gx * cos + gz * sin);
  const resist = still ? 0 : Math.sign(vf) * (m * G * (0.012 + road.drag) + AIR * spec.cda * vf * vf);
  // With the wheel held hard over at speed the car slows by itself until it fits the bend
  const wide = vf < 0 ? 0 : clamp((Math.abs(c.steer) - 0.8) / 0.2, 0, 1) * clamp((v - 24) / 10, 0, 1) * m * 5;
  let along = (lf * cd - sf * sd + lr + hill - resist - wide) / m, across = (lf * sd + sf * cd + sr + side) / m;

  // Standing still on a slope: the car holds itself until told to go
  if (v < 0.5 && !c.gas) { c.vx = c.vz = c.yaw = 0; along = across = 0; }
  c.vx += (sin * along + cos * across) * dt; c.vz += (-cos * along + sin * across) * dt;
  c.yaw += (((sf * cd + lf * sd) * a - sr * b) / inertia) * dt;
  // Stability control catches the tail early
  if (Math.abs(drift) > 0.06 && !handbrake && vf > 0) c.yaw += (drift - Math.sign(drift) * 0.06) * Math.min(34, v * 1.4) * dt;
  c.yaw *= 1 - 0.8 * dt;

  // At walking pace tyres simply roll where they point
  const slow = 1 - clamp((v - 2) / 4, 0, 1);
  if (slow) {
    c.yaw += (vf * Math.tan(c.delta) / base - c.yaw) * slow * Math.min(1, 20 * dt);
    const kill = vl * slow * Math.min(1, 12 * dt);
    c.vx -= cos * kill; c.vz -= sin * kill;
  }
  c.h += c.yaw * dt;
  c.h = Math.atan2(Math.sin(c.h), Math.cos(c.h));
  c.x += c.vx * dt; c.z += c.vz * dt;
  const ease = Math.min(1, 8 * dt);
  c.ax += (along - hill / m - c.ax) * ease; c.ay += (across - side / m - c.ay) * ease;
  c.slide = Math.max(Math.abs(vl - c.yaw * b), Math.abs(vl + c.yaw * a) * 0.5);

  // Body on its springs over four wheels
  const w = wheelHeights(c, world), was = c.wheels, k = 78 / spec.soft, d = 2 * 0.42 * Math.sqrt(k);
  const heave = q => (q[0] + q[1] + q[2] + q[3]) / 4, nose = q => (q[0] + q[1] - q[2] - q[3]) / 2 / base, lean = q => (q[1] + q[3] - q[0] - q[2]) / 2 / (TRACK * 2);
  const sprung = (pos, vel, to, rate, reach) => { vel += (k * (to - pos) + d * (rate - vel)) * dt; pos += vel * dt; return Math.abs(pos - to) > reach ? [to + Math.sign(pos - to) * reach, rate] : [pos, vel]; };
  const before = c.vy;
  [c.y, c.vy] = sprung(c.y, c.vy, heave(w), clamp((heave(w) - heave(was)) / dt, -12, 12), 0.09);
  [c.pitch, c.vp] = sprung(c.pitch, c.vp, nose(w) + c.ax * 0.0048 * spec.soft, clamp((nose(w) - nose(was)) / dt, -4, 4), 0.07);
  [c.roll, c.vr] = sprung(c.roll, c.vr, lean(w) + c.ay / more * 0.0085 * spec.soft, clamp((lean(w) - lean(was)) / dt, -4, 4), 0.09);
  c.shock = Math.max(c.shock * (1 - 6 * dt), Math.min(1, Math.abs(c.vy - before) / dt / 60));
  c.wheels = w;
}
