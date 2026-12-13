import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import { createTrack, TRACKS, getCourse } from '../dist/js/tracks.js';
import { gearbox, grip } from '../dist/js/powertrain.js';
import { CARS, stats, defaults, reward, unlocked } from '../dist/js/data.js';
import { Simulation } from '../dist/js/simulation.js';
import { replayState } from '../dist/js/race.js';
import { readFileSync, existsSync } from 'node:fs';

test('existing drivers keep 15 cars, podiums unlock each edition exactly once', () => {
  const profile = structuredClone(defaults);
  const run = (idx, place) =>
    reward(profile, {
      track: TRACKS[idx].id,
      mode: 'career',
      place,
      complete: true,
      competitive: true,
      drift: 0,
      stunts: 0,
    });
  assert.equal(CARS.filter((c) => unlocked(profile, c)).length, 15);
  assert.deepEqual(run(8, 4).cars, []);
  assert.deepEqual(run(8, 3).cars, ['Veloce Circuit']);
  assert.deepEqual(run(8, 2).cars, []);
  assert.deepEqual(run(9, 2).cars, []);
  assert.deepEqual(run(0, 1).cars, ['Spectra Ice']);
  run(1, 2);
  assert.deepEqual(run(2, 3).cars, ['Zenith Eclipse']);
  assert.ok(CARS.every((c) => unlocked(profile, c)));
  for (let i = 3; i < 8; i++) run(i, 1);
  assert.ok(profile.earned.includes('champ'));
  assert.ok(!profile.earned.includes('tour'));
  for (let i = 10; i < 13; i++) run(i, 1);
  assert.ok(profile.earned.includes('tour'));
});

test('six-speed automatic has hysteresis, a rev limiter and weather traction', () => {
  assert.equal(gearbox(0, 100, 0).gear, 1);
  const up = gearbox(18, 100, 1);
  assert.equal(up.gear, 2);
  assert.equal(gearbox(16, 100, 0, up.gear).gear, 2);
  assert.equal(gearbox(10, 100, 0, up.gear).gear, 1);
  assert.deepEqual(gearbox(150, 100, 1), { gear: 6, rpm: 8500 });
  assert.ok(grip(getCourse('valley')) < grip(getCourse('tokyo')));
  assert.ok(grip(getCourse('tokyo')) < grip(getCourse('desert')));
});

test('3D circuits run a complete sun cycle and release their scene', () => {
  for (const t of TRACKS) {
    const scene = new T.Scene();
    const track = createTrack(t.id, scene, 'High', true);
    const sky = scene.getObjectByName('Sky').material.uniforms;
    const initial = sky.top.value.clone();
    track.update(75);
    assert.ok(!initial.equals(sky.top.value));
    track.update(150);
    assert.ok(initial.equals(sky.top.value));
    track.dispose();
    assert.equal(scene.children.length, 0);
  }
});

test('replay interpolates rivals independently and lap splits add up to finish time', () => {
  const s = new Simulation(getCourse('neon'), 'career', stats(CARS[2]), defaults.settings);
  for (let i = 0; i < 60 * 180 && !s.done; i++)
    s.step(1 / 60, { gas: 1, brake: 0, steer: 0, drift: false });
  assert.equal(s.final.lapTimes.length, 2);
  assert.ok(Math.abs(s.final.lapTimes.reduce((a, b) => a + b) - s.time) < 1 / 60);
  const [a, b] = s.replay,
    live = s.drivers[1].s;
  const frame = replayState(s, a, b, 0.5);
  assert.equal(frame.drivers[1].s, (a.pack[0][0] + b.pack[0][0]) / 2);
  assert.equal(frame.traffic.length, s.traffic.length);
  assert.equal(s.drivers[1].s, live);
  assert.ok(Number.isFinite(frame.pose(frame.drivers[1]).x));
});

test('all offline files and GitHub Pages copies match', () => {
  const sw = readFileSync('dist/sw.js', 'utf8');
  const files = JSON.parse(sw.match(/const files=(\[.*?\]);/)[1]);
  for (const f of [...files, './sw.js']) {
    assert.ok(existsSync('dist/' + f), f);
    assert.ok(readFileSync('dist/' + f).equals(readFileSync('docs/' + f)), f);
  }
  for (const f of ['finish', 'powertrain', 'scenery']) assert.ok(files.includes('./js/' + f + '.js'));
  for (const c of CARS)
    assert.ok(
      files.includes('./assets/models/vx-' + String(c.modelIndex + 1).padStart(2, '0') + '.glb'),
    );
});
