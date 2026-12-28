import test from 'node:test';
import assert from 'node:assert/strict';
import * as world from '../js/world.js';
import { landChunk } from '../js/scenery.js';

const { BAY, BAYS, CHUNK, JUNCTIONS, LENGTH, STEP, TOWNS, road } = world;
// The road's own chunks and those its edges reach into
const chunks = new Set(road.flatMap(p => [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]].map(([x, z]) => Math.floor((p.x + x) / CHUNK) + ',' + Math.floor((p.z + z) / CHUNK))));
const all = [...chunks].flatMap(k => world.objects(...k.split(',').map(Number))), signs = all.filter(o => o.kind === 'sign');

test('every place has its name at both ways in, and signs stand clear of the carriageway', () => {
  for (const t of TOWNS) assert.ok(signs.filter(o => o.type === 'town' && o.text === t.name).length >= (t.from > 6 && t.to < LENGTH - 6 ? 2 : 1), t.name);
  for (const o of signs) { const p = world.project(o.x, o.z); if (p) assert.ok(Math.abs(p.lat) - (o.wide || o.size || 0.9) / 2 > world.halfWidth(p.s) + 0.3, `${o.type} ${o.text || ''} at s ${p.s | 0}`); }
});

test('limit signs match the limit that follows them', () => {
  const limits = signs.filter(o => o.type === 'limit');
  assert.ok(limits.length > 40);
  for (const o of limits) assert.ok([4, 12, 20, 36].some(d => world.limitAt(Math.max(0, Math.min(LENGTH, o.s + d * o.dir))) === +o.text), `${o.text} at s ${o.s | 0}`);
});

test('stations and rest areas are level with the road and free to drive in', () => {
  assert.ok(BAYS.some(b => b.kind === 'fuel') && BAYS.some(b => b.kind === 'rest'));
  for (const b of BAYS) for (let s = b.from + STEP; s < b.to - STEP; s += 4) for (const out of [1, 8, 20, BAY - 1]) {
    const p = world.point(s, b.side * (world.halfWidth(s) + out));
    assert.ok(Math.abs(world.ground(p.x, p.z) - p.y) < 0.3, `${b.name}: ${(world.ground(p.x, p.z) - p.y).toFixed(2)} m at s ${s | 0}, ${out} m out`);
    assert.ok(world.terrain(p.x, p.z) < p.y, `${b.name} buried`);
  }
});

test('lights stand at each junction for both directions, and every kind of thing can be drawn', () => {
  for (const j of JUNCTIONS) assert.equal(j.signals.length, 2, j.name);
  const seen = new Set();
  for (const k of chunks) {
    const [i, j] = k.split(',').map(Number), kinds = world.objects(i, j).filter(o => !seen.has(o.kind + o.type));
    if (!kinds.length) continue;
    kinds.forEach(o => seen.add(o.kind + o.type));
    const m = landChunk(i, j, 1);
    assert.ok(m.length && m.every(Number.isFinite), `chunk ${k}`);
  }
});
