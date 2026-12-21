import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getCourse } from '../dist/js/course-data.js';
import { Simulation } from '../dist/js/simulation.js';
import { CARS, defaults, stats, reward, day, save, load } from '../dist/js/data.js';
import { createDistrict } from '../dist/js/district.js';
import { RoomClient } from '../dist/js/network.js';
import { roomServer } from '../server/rooms.mjs';
import { storage } from '../server/storage.mjs';
import { pursuit } from '../dist/js/strategy.js';
import { snapshot, decode } from '../dist/js/profile.js';
import { readCar } from '../dist/js/cars.js';
import { readFileSync } from 'node:fs';
const gas = { gas: 1, brake: 0, steer: 0, drift: false };
function make(mode = 'endurance') {
  return new Simulation(getCourse('neon'), mode, stats(CARS[24]), {
    ...defaults.settings,
    traffic: 'Off',
  });
}
function drive(sim, seconds) {
  for (let i = 0; i < 60 * seconds && !sim.done; i++) sim.step(1 / 60, gas);
}
test('service can be cancelled, repairs the car, holds the line and costs race time', () => {
  const s = make();
  assert.ok(s.requestStop());
  s.requestStop();
  assert.ok(!s.boxNext);
  s.requestStop();
  s.damage = 0.5;
  s.wear = 0.6;
  s.fuel = 0.1;
  s.player.s = s.track.length - 0.01;
  s.player.b.velocity.z = 30;
  drive(s, 1 / 60);
  assert.ok(s.pitTime > 3);
  const at = s.player.s;
  drive(s, 2);
  s.tapNitro();
  assert.equal(s.boost, '');
  assert.equal(s.player.s, at);
  drive(s, 2);
  assert.equal(s.pits, 1);
  assert.ok(s.fuel > 0.98 && s.wear < 0.02);
  assert.equal(s.damage, 0);
  assert.equal(s.player.b.collisionResponse, true);
  assert.equal(make('quick').requestStop(), false);
});
test('a full endurance race wears tyres, consumes fuel and can finish on reserve', () => {
  const s = make();
  drive(s, 320);
  assert.ok(s.done);
  assert.equal(s.lapTimes.length, 5);
  assert.equal(s.fuel, 0);
  assert.ok(s.wear > 0.8);
  assert.ok(s.speed < s.stats.max * 0.48);
});
test('wanted levels ramp, contact causes arrest, a clean getaway completes the pursuit', () => {
  const s = make('police');
  for (let i = 0; i < 5; i++) {
    s.time = 15 * i;
    pursuit(s, 1 / 60);
    assert.equal(s.wanted, i + 1);
  }
  s.time = 75;
  pursuit(s, 1 / 60);
  assert.equal(s.final.reason, 'Escaped');
  const b = make('police');
  Object.assign(b.drivers[1], { s: 0, lane: -2 });
  for (let i = 0; i < 900 && !b.done; i++) pursuit(b, 1 / 60);
  assert.equal(b.final.reason, 'Busted');
  assert.equal(b.final.complete, false);
});
test('open district has 12 reachable gates and traffic responds to density', () => {
  const tr = createDistrict(null, { traffic: 'Busy' });
  assert.equal(tr.gates.length, 12);
  for (const p of tr.gates)
    assert.ok(!tr.blocks.some((o) => Math.abs(p.x - o.x) < 39.6 && Math.abs(p.z - o.z) < 39.6));
  tr.update(0);
  let start = tr.cityCars[0].x;
  tr.update(2);
  assert.notEqual(tr.cityCars[0].x, start);
  assert.equal(createDistrict(null, { traffic: 'Off' }).cityCars.length, 0);
});
test('daily mission pays once and survives driver export', () => {
  const p = structuredClone(defaults);
  const r = {
    mode: 'police',
    complete: true,
    win: true,
    competitive: true,
    hits: 0,
    drift: 300,
    near: 3,
    airtime: 3,
    place: 1,
    time: 75,
    stunts: 0,
    lapTimes: [44],
    track: 'neon',
  };
  if (new Date().getDay() === 6) r.mode = 'roam';
  assert.equal(reward(p, r).mission, 750);
  const q = decode(JSON.stringify(snapshot(p))).profile;
  assert.equal(q.missionDay, day());
  assert.equal(reward(q, r).mission, 0);
});
test('migration leaves v5 intact and writes progress to v6', () => {
  const old = JSON.stringify({ ...defaults, name: 'Prior', credits: 6789 });
  const db = new Map([['velocity-x.v5', old]]);
  global.localStorage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) };
  try {
    const p = load();
    assert.equal(p.credits, 6789);
    p.credits++;
    save(p);
    assert.equal(load().credits, 6790);
    assert.equal(db.get('velocity-x.v5'), old);
  } finally {
    delete global.localStorage;
  }
});
test('gzip and server-decoded models both parse as complete glTF binaries', async () => {
  const compressed = readFileSync('dist/assets/models/vx-21.vxz');
  const data = await readCar('data:application/octet-stream;base64,' + compressed.toString('base64'));
  const v = new DataView(data);
  assert.equal(v.getUint32(0, true), 0x46546c67);
  assert.equal(v.getUint32(8, true), data.byteLength);
  assert.deepEqual(
    await readCar('data:application/octet-stream;base64,' + Buffer.from(data).toString('base64')),
    data,
  );
});
async function clients(t) {
  let now = Date.now();
  const server = roomServer({ now: () => now });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  return {
    a: new RoomClient(url),
    b: new RoomClient(url),
    c: new RoomClient(url),
    tick: (ms) => (now += ms),
  };
}
test('public matchmaking isolates private drivers and ranks two laps using server time', async (t) => {
  const { a, b, c, tick } = await clients(t);
  const p = await c.join({ track: 'neon' }),
    open = await a.join({ track: 'neon', public: true, name: 'A' });
  assert.notEqual(p.room, open.room);
  const r = await b.join({ track: 'neon', public: true, name: 'B' });
  assert.equal(r.room, open.room);
  assert.ok(r.start);
  tick(6000);
  await assert.rejects(a.sync({ s: 15, lane: 0, speed: 20, finished: true }), /laps/);
  const length = getCourse('neon').length;
  for (let i = 1; i <= 5; i++) {
    tick(12000);
    await a.sync({ s: i * length * 0.4, lane: 0, speed: 56, finished: i === 5 });
    await b.sync();
  }
  const rows = (await b.post('/board', { track: 'neon' })).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'A');
  assert.equal(rows[0].time, 60.5);
});
test('driver backup works on another client and rejects stale changes', async (t) => {
  const { a, b } = await clients(t);
  const data = snapshot(structuredClone(defaults));
  const { key, revision } = await a.post('/backup', { data });
  assert.equal(revision, 1);
  const restored = await b.post('/restore', { key });
  assert.equal(restored.data.profile.credits, 1000);
  restored.data.profile.credits = 1234;
  await b.post('/backup', { key, revision, data: restored.data });
  await assert.rejects(a.post('/backup', { key, revision, data }), /changed/);
  await assert.rejects(a.post('/restore', { key: 'bad' }));
  assert.equal((await a.post('/restore', { key })).data.profile.credits, 1234);
});
test('persistent backups survive restart and keep only valid driver fields', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'vx6-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const data = snapshot({ ...structuredClone(defaults), extra: 'ignored' });
  const { key } = await storage(dir).backup({ data });
  const s = await storage(dir).restore(key);
  assert.equal(s.data.profile.name, 'Rookie');
  assert.equal(s.data.profile.extra, undefined);
});
