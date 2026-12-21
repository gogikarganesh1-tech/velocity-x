import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARS, MODES, defaults, stats, reward, load } from '../dist/js/data.js';
import { getCourse, TRACKS } from '../dist/js/course-data.js';
import { Simulation } from '../dist/js/simulation.js';
import { conditions } from '../dist/js/conditions.js';
import { seasons, contract, clears, points, cupOrder } from '../dist/js/season.js';
import { snapshot, decode } from '../dist/js/profile.js';
const gas = { gas: 1, brake: 0, steer: 0, drift: false, nitro: false };
function run(mode, extra = {}) {
  const s = new Simulation(getCourse('warangal'), mode, stats(CARS[24]), {
    ...defaults.settings,
    ...extra,
  });
  for (let i = 0; i < 60 * 240 && !s.done; i++) s.step(1 / 60, gas);
  return s;
}
test('20 circuits × five seasons and single-use bonuses', () => {
  const p = structuredClone(defaults);
  for (let n = 0; n < seasons.length; n++)
    for (let i = 0; i < TRACKS.length; i++) {
      const e = contract(n, i),
        r = {
          mode: e.mode,
          track: TRACKS[i].id,
          place: 1,
          complete: true,
          competitive: true,
          win: true,
          drift: 0,
          stunts: 0,
          time: 60,
        };
      assert.ok(clears(e, r));
      assert.ok(!clears(e, { ...r, complete: false }));
      assert.equal(reward(p, r, e).seasonPrize, i === 19 ? 3000 : 500);
      assert.equal(reward(p, r, e).seasonPrize, 0);
    }
  assert.equal(p.events.length, 100);
  assert.equal(p.careerCleared.length, 20);
  assert.ok(p.earned.includes('hundred'));
});
test('special events finish and award correct objectives', () => {
  const sprint = run('drag');
  assert.ok(sprint.player.s >= 402 && sprint.player.s < 406);
  assert.equal(sprint.drivers.length, 2);
  assert.equal(sprint.traffic.length, 0);
  assert.equal(run('endurance').final.lapTimes.length, 5);
  assert.equal(run('stunt').done, true);
  assert.equal(run('checkpoint').checkpoint, 8);
  assert.equal(run('cup').laps, 1);
  assert.equal(new Set(cupOrder(19)).size, 3);
  assert.equal(points(1) + points(2) + points(3), 22);
});
test('all time gates expire when parked and restrict progression', () => {
  const s = new Simulation(getCourse('iceland'), 'checkpoint', stats(CARS[0]), defaults.settings);
  for (let i = 0; i < 2700 && !s.done; i++) s.step(1 / 60, { ...gas, gas: 0 });
  assert.equal(s.final.reason, 'Checkpoint missed');
  assert.equal(s.final.complete, false);
});
test('changing weather affects grip, visibility and moisture', () => {
  const climate = conditions(getCourse('warangal'), { sky: 'Midnight', forecast: 'Changing' });
  assert.equal(climate.night, true);
  assert.ok(climate.sample(30).traction < climate.sample(0).traction);
  assert.ok(climate.sample(30).density > climate.sample(0).density);
  assert.ok(climate.sample(30).wetness > 0.99);
  const snow = conditions(getCourse('mumbai'), { forecast: 'Snowfall' });
  assert.equal(snow.snow, true);
});
test('gear selection, field size and traffic density are respected', () => {
  const s = new Simulation(getCourse('mumbai'), 'quick', stats(CARS[21]), {
    ...defaults.settings,
    manual: true,
    traffic: 'Busy',
    rivals: '7',
  });
  assert.equal(s.drivers.length, 8);
  assert.equal(s.traffic.length, 6);
  s.changeGear(1);
  s.step(1 / 60, gas);
  assert.equal(s.gear, 2);
  s.changeGear(-1);
  s.step(1 / 60, gas);
  assert.equal(s.gear, 1);
});
test('profile import preserves career, settings and cars, rejects malformed input', () => {
  const p = structuredClone(defaults);
  p.car = 'vx-25';
  p.settings.quality = 'Extreme';
  p.name = 'Ganesh';
  p.careerCleared = ['tokyo'];
  p.events = ['0-tokyo'];
  p.custom[p.car] = { paint: '#3311cc', stripe: 1, upgrades: { turbo: 4 } };
  const v = decode(JSON.stringify(snapshot(p))).profile;
  assert.equal(v.name, p.name);
  assert.equal(v.car, p.car);
  assert.equal(v.custom[p.car].upgrades.turbo, 4);
  assert.deepEqual(v.events, p.events);
  assert.equal(v.settings.quality, 'Extreme');
  assert.throws(() => decode('{}'));
  delete p.events;
  assert.deepEqual(decode(JSON.stringify(p)).profile.events, ['0-tokyo']);
});
