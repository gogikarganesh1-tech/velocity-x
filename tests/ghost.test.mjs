import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GhostRecorder,readGhost,saveGhost,ghostPose} from '../dist/js/ghost.js';
import {Simulation} from '../dist/js/simulation.js';
import {CARS,defaults,stats} from '../dist/js/data.js';
import {getCourse} from '../dist/js/course-data.js';

function memory() {
  const items = new Map();
  return {getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value)};
}

test('a completed time trial saves a replayable ghost for its own circuit', () => {
  const course = getCourse('tokyo');
  const sim = new Simulation(course, 'trial', stats(CARS[0]), defaults.settings);
  const recorder = new GhostRecorder(sim.player);
  for (let i = 0; i < 7200 && !sim.done; i++) {
    sim.step(1 / 60, {gas:1, steer:0, brake:0, drift:false, nitro:false});
    recorder.record(sim, sim.done);
  }
  assert.ok(sim.done);
  const storage = memory();
  assert.ok(saveGhost('tokyo', course.length, sim.time, 0, recorder.samples, storage));
  const ghost = readGhost('tokyo', course.length, storage);
  assert.equal(ghostPose(ghost, 0).s, 0);
  assert.ok(ghostPose(ghost, sim.time / 2).s > 0);
  assert.ok(Math.abs(ghostPose(ghost, sim.time).s - sim.player.s) < .01);
  assert.equal(ghostPose(ghost, sim.time + 1), null);
  assert.equal(readGhost('dubai', course.length, storage), null);
  assert.equal(readGhost('tokyo', course.length + 1, storage), null);
});

test('slower times leave the saved best intact, and long recordings stay bounded', () => {
  const storage = memory(), recorder = new GhostRecorder({s:0,lane:0});
  const sim = {time:0, player:{s:0,lane:0}, height:0, skid:0};
  for (let i = 1; i <= 6000; i++) {
    sim.time = i / 4;
    sim.player.s = i;
    recorder.record(sim, i === 6000);
  }
  assert.ok(recorder.samples.length <= 1200);
  assert.equal(recorder.samples[0][0], 0);
  assert.equal(recorder.samples.at(-1)[0], 1500);
  assert.ok(saveGhost('coast', 2000, 1500, 1, recorder.samples, storage));
  assert.equal(saveGhost('coast', 2000, 1600, 2, [[0,0,0,0,0],[1600,4000,0,0,0]], storage), false);
  assert.equal(readGhost('coast', 2000, storage).model, 1);
  assert.ok(saveGhost('coast', 2000, 1490, 2, [[0,0,0,0,0],[1490,4000,0,0,0]], storage));
  assert.equal(readGhost('coast', 2000, storage).model, 2);
});
