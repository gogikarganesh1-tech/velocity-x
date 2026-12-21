import {gunzipSync} from 'node:zlib';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CARS, defaults, stats } from '../dist/js/data.js';
import { TRACKS, getCourse } from '../dist/js/course-data.js';
import { Simulation } from '../dist/js/simulation.js';

test('25 chassis have distinct geometry, articulated wheels, doors and separate paint surfaces', () => {
  const shapes = new Set();
  for (let i = 1; i <= 25; i++) {
    const file = gunzipSync(readFileSync('dist/assets/models/vx-' + String(i).padStart(2, '0') + '.vxz'));
    assert.equal(file.toString('ascii', 0, 4), 'glTF');
    assert.equal(file.readUInt32LE(4), 2);
    assert.equal(file.readUInt32LE(8), file.length);
    const end = 20 + file.readUInt32LE(12);
    const json = JSON.parse(file.toString('utf8', 20, end));
    assert.equal(json.nodes.filter((n) => n.name.startsWith('door_')).length, 2);
    assert.equal(json.nodes.filter((n) => n.name.startsWith('spin_')).length, 4);
    assert.equal(json.nodes.filter((n) => n.name.startsWith('axle_')).length, 4);
    const mats = new Set(json.materials.map((m) => m.name));
    for (const mat of [
      'vx_glass',
      'vx_lamp',
      'vx_tail',
      'vx_rim',
      'vx_paint',
      'vx_carbon',
      'vx_rotor',
      'vx_caliper',
    ])
      assert.ok(mats.has(mat), mat);
    shapes.add(
      createHash('sha256')
        .update(file.subarray(end + 8))
        .digest('hex'),
    );
  }
  assert.equal(shapes.size, 25);
});
test('each garage slot and every track has a WebP preview', () => {
  const verify = (p) =>
    assert.equal(readFileSync('dist/assets/' + p + '.webp').toString('ascii', 8, 12), 'WEBP');
  for (let i = 0; i < CARS.length; i++) verify('models/rear-' + String(i + 1).padStart(2, '0'));
  for (const { id } of TRACKS) verify('track-' + id);
});
const race = (id = 'neon', extra = {}) =>
  new Simulation(getCourse(id), 'trial', stats(CARS[0], extra), defaults.settings);
const input = { gas: 1, steer: 0, brake: 0, drift: false };
test('both passing lanes on every circuit register in simulation', () => {
  for (const t of TRACKS) {
    const s = race(t.id);
    assert.equal(s.track.shortcuts.length, 2);
    for (const b of s.track.shortcuts) {
      s.player.s = (b.start + b.end) / 2;
      s.player.lane = b.lane;
      s.step(1 / 60, input);
      assert.ok(s.shortcut, t.id);
    }
  }
});
test('the aero upgrade adds braking force on the road while free flight ignores brake and throttle', () => {
  const a = race(),
    b = race('neon', { spoiler: 1 });
  a.player.b.velocity.z = b.player.b.velocity.z = 56;
  for (const s of [a, b]) s.step(1 / 60, { ...input, brake: 1, gas: 0 });
  assert.ok(b.speed < a.speed);
  for (const s of [a, b]) {
    s.height = 3;
    s.air = 0.1;
    s.vertical = 1;
    s.player.b.velocity.z = 45;
  }
  a.step(1 / 60, input);
  b.step(1 / 60, { ...input, brake: 1, gas: 0 });
  assert.ok(Math.abs(a.speed - b.speed) < 1e-5);
  for (let i = 0; i < 70; i++) a.step(1 / 60, input);
  assert.ok(a.landedAt > 0);
  assert.equal(a.height, 0);
});
