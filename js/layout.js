// Parts of the bodywork, used to cut the doors and lids: at = hinge while hanging, centre = where it leaves from, z0..z1 = its length along the car
const HUB = 0.34, layouts = new Map();
export function layout(spec) {
  if (layouts.has(spec.look) && layouts.get(spec.look).half === spec.half) return layouts.get(spec.look);
  const { half: L, wide: X, belt, axle, look: k, cabin: [c0, , , c3] } = spec, parts = {};
  const deck = Math.min(c3, L - k.tail[0][0] - 0.01), mid = (a, b) => (a + b) / 2, side = X * k.shoulder;
  const add = (name, at, centre, z0, z1) => { parts[name] = { at, centre, z0, z1 }; };

  // Doors are cut at the first two window pillars
  const along = s => c0 + (c3 - c0) * s, cuts = [c0 + 0.14];
  k.win.forEach((w, i) => {
    if (i + 1 < k.win.length || k.doors === 4) cuts.push(along(i + 1 < k.win.length ? (w[1] + k.win[i + 1][0]) / 2 : w[1] + 0.02));
    else if (k.win.length === 1) cuts.push(along(w[1] + 0.03));
  });
  if (k.doors) for (const [name, s] of [['doorL', -1], ['doorR', 1]]) add(name, [s * side, 0, cuts[0]], [s * X, 0.55, mid(cuts[0], cuts[1])], cuts[0], cuts[1]);

  const nose = k.nose[1][0] - L, tail = L - k.tail[k.tail.length - 2][0];
  if (c0 - nose > 0.4) add('hood', [0, belt, c0], [0, belt, mid(nose, c0)], nose, c0);
  if (tail - deck > 0.25) add('trunk', [0, belt, deck], [0, belt, mid(deck, tail)], deck, tail);
  if (k.bumper !== 'none') {
    add('bumperF', [0, 0.42, -L], [0, 0.42, -L]);
    add('bumperR', [0, 0.42, L], [0, 0.42, L]);
  }
  for (const [name, s] of [['mirrorL', -1], ['mirrorR', 1]]) add(name, [s * side, belt, c0 + 0.34], [s * side, belt + 0.09, c0 + 0.34]);
  for (const [name, s, z] of [['wheelFL', -1, -axle], ['wheelFR', 1, -axle], ['wheelRL', -1, axle], ['wheelRR', 1, axle]]) {
    add(name, [s * (X - 0.14), HUB, z], [s * (X - 0.14), HUB, z]);
  }
  const out = { half: L, cuts, deck, parts };
  layouts.set(spec.look, out);
  return out;
}
