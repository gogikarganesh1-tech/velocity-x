import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stats, defaults, CARS, reward, MODES } from '../dist/js/data.js';
import { createTrack } from '../dist/js/tracks.js';
import { createDistrict } from '../dist/js/district.js';
import { Simulation } from '../dist/js/simulation.js';
import { levels, lineChoice } from '../dist/js/dynamics.js';
import { snapshot, decode } from '../dist/js/profile.js';
const full = { steer: 0, gas: 1, brake: 0, drift: false };
function run(sim, seconds, keys = {}) {
  for (let i = 0; i < seconds * 60 && !sim.done; i++) sim.step(1 / 60, { ...full, ...keys });
  return sim;
}
function race(mode = 'quick', overrides = {}, mods = {}, car = 0) {
  const settings = { ...defaults.settings, ...overrides };
  const tr =
    mode === 'roam'
      ? createDistrict(null)
      : createTrack('warangal', null, 'Medium', false, true, { ...settings, descent: mode === 'descent' });
  return new Simulation(tr, mode, stats(CARS[car], mods), settings);
}
test('all event types have unique IDs and the special race fields use their own rules', () => {
  assert.equal(MODES.length, 21);
  assert.equal(new Set(MODES.map((m) => m.id)).size, 21);
  assert.equal(race('duel').drivers[1].name, 'Vega');
  assert.equal(race('rush').traffic.length, 10);
  assert.equal(race('storm').drivers.length, 5);
  assert.equal(race('tour', { rivals: 1 }).drivers.length, 2);
  assert.equal(race('works').drivers.length, 5);
  assert.deepEqual([...new Set(CARS.map((c) => c.drive))].sort(), ['AWD', 'FWD', 'RWD']);
});
test('Arcade, Sport and Simulation have different steering at speed', () => {
  const read = ['Arcade', 'Sport', 'Simulation'].map((driving) => {
    const s = race('trial', { driving });
    s.player.b.velocity.z = 56;
    run(s, 0.28, { steer: 1 });
    assert.equal(s.suspension.length, 4);
    assert.ok(s.suspension.every((b) => Number.isFinite(b.y) && Math.abs(b.y) <= 0.068));
    return Math.abs(s.player.b.velocity.x);
  });
  assert.ok(read[0] > read[1] && read[1] > read[2], read.join());
});
test('steering into the skid reduces yaw and differentials affect slide angle', () => {
  const cases = ['FWD', 'RWD'].map((drive) => {
    const s = race('trial', { driving: 'Sport' });
    s.stats.drive = drive;
    s.player.b.velocity.z = 32;
    run(s, 0.4, { steer: 1, drift: true });
    const slip = Math.abs(s.skid);
    run(s, 0.19, { steer: -1 });
    assert.ok(Math.abs(s.skid) < slip);
    return slip;
  });
  assert.ok(cases[1] > cases[0]);
});
test('wet compounds, upgraded brakes and transmission affect the simulated car', () => {
  const stop = (mods) => {
    const s = race('trial', { forecast: 'Heavy rain' }, mods);
    s.player.b.velocity.z = 40;
    run(s, 0.5, { brake: 1, gas: 0 });
    return s.speed;
  };
  assert.ok(stop({ compound: 2 }) < stop({ compound: 1 }));
  assert.ok(stop({ upgrades: { brakes: 5 } }) < stop({}));
  assert.ok(stats(CARS[0], { upgrades: { transmission: 4 } }).shiftTime < stats(CARS[0]).shiftTime);
});
test('advanced opponents change line when approaching a slower car', () => {
  const s = race();
  const q = s.drivers[1];
  q.lane = 0;
  q.s = 0;
  s.player.s = 11;
  s.player.lane = 0;
  assert.ok(Math.abs(lineChoice(q, [s.player], s.track, 0, 65, 24).target) > 3);
  assert.ok(
    levels.Beginner < levels.Amateur &&
      levels.Professional < levels.Expert &&
      levels.Legendary > levels.Expert,
  );
});
test('time attacks expire while stationary, a valid finish pays the bonus', () => {
  const lost = run(race('attack'), 120, { gas: 0 });
  assert.equal(lost.final.win, false);
  const won = run(race('attack'), 120);
  assert.ok(won.final.win && won.final.bonus >= 600);
});
test('descent travels to a lower gate and concludes before a full lap', () => {
  const s = run(race('descent'), 160);
  assert.ok(s.final.complete);
  assert.ok(s.track.sample(0).y - s.track.sample(s.player.s).y > 64);
  assert.ok(s.player.s / s.track.length >= 0.72 && s.player.s / s.track.length < 0.725);
});
test('new races can finish and slow traffic challenge requires three close passes', () => {
  for (const m of ['storm', 'duel', 'tour', 'works']) {
    const s = run(race(m), 240);
    assert.ok(s.done && s.final.complete && s.final.competitive, m);
  }
  const s = race('rush');
  s.near = 2;
  s.result('finish');
  assert.equal(s.final.win, false);
  const q = race('rush');
  q.near = 3;
  q.result('finish');
  assert.equal(q.final.win, true);
});
test('district supports independent movement, map boundaries, checkpoints and replay poses', () => {
  const s = run(race('roam'), 6);
  assert.equal(s.visits, 1);
  assert.ok(s.track.pos.z > -112);
  run(s, 0.34, { steer: 1 });
  assert.ok(s.track.pos.x < 0);
  run(s, 24);
  assert.ok(Math.max(Math.abs(s.track.pos.x), Math.abs(s.track.pos.z)) <= 466);
  s.reset();
  assert.equal(s.track.pos.z, -214);
  assert.ok(s.replay.every((f) => Number.isFinite(f.heading) && Number.isFinite(f.x)));
  for (const g of s.track.gates) {
    if (g.hit) continue;
    Object.assign(s.track.pos, { x: g.x, z: g.z });
    run(s, 0.03);
  }
  assert.equal(s.visits, 12);
  assert.ok(s.final.win);
  const p = structuredClone(defaults);
  reward(p, { ...s.final, track: 'neon' });
  assert.ok(p.explored && p.earned.includes('gatekeeper'));
});
test('a 4.0 save imports with previous cars and cash, then round-trips new options', () => {
  const p = structuredClone(defaults);
  p.settings.difficulty = 'Hard';
  p.credits = 18924;
  p.car = 'vx-25';
  p.custom['vx-25'] = { paint: '#be244b', upgrades: { engine: 4 } };
  const legacy = decode(JSON.stringify({ version: 4, game: 'Velocity X', profile: p })).profile;
  assert.equal(legacy.settings.difficulty, 'Professional');
  assert.equal(legacy.credits, p.credits);
  assert.equal(legacy.car, 'vx-25');
  assert.equal(legacy.custom['vx-25'].upgrades.engine, 4);
  legacy.tournaments = 2;
  legacy.explored = true;
  Object.assign(legacy.custom['vx-25'], { plate: 'APEX 05', tint: 2, compound: 1, finish: 4 });
  const newer = decode(JSON.stringify(snapshot(legacy))).profile;
  assert.equal(newer.tournaments, 2);
  assert.equal(newer.custom['vx-25'].finish, 4);
  assert.equal(newer.custom['vx-25'].plate, 'APEX 05');
  assert.equal(newer.custom['vx-25'].tint, 2);
});

import { load, save } from '../dist/js/data.js';
import { readGhost, saveGhost } from '../dist/js/ghost.js';
test('5.0 keeps the earlier local profile and trial ghost unchanged after migration', (t) => {
  const store = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const old = JSON.stringify({ ...defaults, credits: 4570, settings: { difficulty: 'Hard' } }),
    ghost = JSON.stringify({
      length: 2500,
      time: 96,
      model: 0,
      samples: [
        [0, 0, 0, 0, 0],
        [96, 5000, 0, 0, 0],
      ],
    });
  store.set('velocity-x.v1', old);
  store.set('velocity-x.ghost.1.coast', ghost);
  const p = load();
  assert.equal(p.credits, 4570);
  assert.equal(p.settings.difficulty, 'Professional');
  p.credits += 62;
  assert.equal(save(p), true);
  assert.equal(load().credits, 4632);
  assert.equal(readGhost('coast', 2500).time, 96);
  assert.ok(
    saveGhost('coast', 2500, 89, 0, [
      [0, 0, 0, 0, 0],
      [89, 5000, 0, 0, 0],
    ]),
  );
  assert.equal(readGhost('coast', 2500).time, 89);
  assert.equal(store.get('velocity-x.v1'), old);
  assert.equal(store.get('velocity-x.ghost.1.coast'), ghost);
});
