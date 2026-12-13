import { TRACKS } from './course-data.js';

export const CARS = [
  'Vanta R1',
  'Kairo GT',
  'Strada RS',
  'Aster R4',
  'Solis RX',
  'Kestrel GT',
  'Veloce 6',
  'Onyx R',
  'Apex V8',
  'Arden V12',
  'Spectra GT',
  'Aurelia R',
  'Ion X1',
  'Mirage XR',
  'Zenith One',
].map((name, i) => ({
  id: 'vx-' + (i + 1),
  name,
  modelIndex: i,
  class: 'DCBAS'[Math.floor(i / 3)],
  color: [
    '#ff581c',
    '#17b8cf',
    '#afbddb',
    '#9488f1',
    '#efaa41',
    '#5acf97',
    '#e34963',
    '#677791',
    '#22aade',
    '#bbd6ee',
    '#ab72ff',
    '#e68a3c',
    '#cce752',
    '#57d3cd',
    '#d9dee4',
  ][i],
  speed: 246 + i * 7,
  accel: 12 + i * 0.45,
  handling: 71 + (i % 5) * 4,
  nitro: 66 + i * 2,
}));
// Special editions share a chassis with the base model but have their own tuning and save slots.
for (const [base, name, color, rounds, speed, accel, handling, nitro] of [
  [6, 'Veloce Circuit', '#2572ff', 1, 322, 16.8, 98, 90],
  [10, 'Spectra Ice', '#effaff', 3, 349, 18.7, 96, 102],
  [14, 'Zenith Eclipse', '#ea1849', 5, 376, 20, 100, 110],
])
  CARS.push({
    ...CARS[base],
    id: 'club-' + rounds,
    name,
    color,
    rounds,
    class: 'X',
    speed,
    accel,
    handling,
    nitro,
  });
export const unlocked = (p, c) => !c.rounds || p.careerCleared.length >= c.rounds;
export const MODES = [
  ['classic', 'Classic race', 'flag', 'Three laps against five AI rivals.'],
  ['quick', 'Quick race', 'bolt', 'One lap to reach the podium.'],
  ['career', 'Career', 'trophy', 'Place in the top three on each circuit.'],
  ['trial', 'Time trial', 'clock', 'Race two laps. Beat your saved personal-best ghost.'],
  ['knockout', 'Knockout', 'shield', 'The last driver drops out every 20 seconds.'],
  ['drift', 'Drift challenge', 'drift', 'Earn 900 drift points in 90 seconds.'],
  ['free', 'Free drive', 'road', 'Explore the track. End your drive from the pause menu.'],
  ['police', 'Police chase', 'siren', 'Evade pursuing cars for 75 seconds.'],
].map(([id, name, icon, desc]) => ({ id, name, icon, desc }));
export const defaults = {
  name: 'Rookie',
  car: 'vx-1',
  credits: 1000,
  xp: 0,
  careerCleared: [],
  custom: {},
  records: [],
  daily: {},
  earned: [],
  totals: { races: 0, wins: 0, drift: 0, stunts: 0 },
  settings: {
    quality: 'Auto',
    dayCycle: true,
    difficulty: 'Normal',
    assist: true,
    autoGas: true,
    tilt: false,
    haptics: true,
    master: 0.75,
    effects: 0.85,
    music: 0.24,
  },
};
export function load() {
  let v;
  try {
    v = JSON.parse(localStorage.getItem('velocity-x.v1'));
  } catch {}
  const d = JSON.parse(JSON.stringify(defaults));
  if (!v || typeof v !== 'object') return d;
  for (const k of Object.keys(d)) {
    if (Array.isArray(d[k])) {
      if (Array.isArray(v[k])) d[k] = v[k];
    } else if (d[k] && typeof d[k] === 'object') d[k] = { ...d[k], ...v[k] };
    else if (typeof d[k] === typeof v[k]) d[k] = v[k];
  } // Older profiles stored the number of sequential rounds cleared.
  const legacyCount = Number.isInteger(v.career) ? Math.max(0, Math.min(TRACKS.length, v.career)) : 0;
  d.careerCleared = TRACKS.filter(
    (track, i) => i < legacyCount || d.careerCleared.includes(track.id),
  ).map((track) => track.id);
  if (!CARS.some((c) => c.id === d.car && unlocked(d, c))) d.car = 'vx-1';
  return d;
}
export function save(p) {
  try {
    localStorage.setItem('velocity-x.v1', JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export const level = (p) => 1 + Math.floor(p.xp / 500);

export function stats(c, v = {}) {
  const u = v.upgrades || {};
  return {
    max: (c.speed / 3.6) * (1 + 0.03 * (u.engine || 0)),
    accel: c.accel * (1 + 0.07 * (u.acceleration || 0)),
    handling: (c.handling / 80) * (1 + 0.06 * (u.handling || 0)),
    nitro: c.nitro * (1 + 0.08 * (u.nitro || 0)),
  };
}
export const ACH = [
  ['first', 'First ignition', 'Finish your first event.', 200, (p) => p.totals.races >= 1],
  ['win', 'Pole position', 'Win a race.', 400, (p) => p.totals.wins >= 1],
  ['slide', 'Sideways', 'Collect 1,000 drift points.', 350, (p) => p.totals.drift >= 1000],
  ['air', 'Airborne', 'Land three stunts.', 300, (p) => p.totals.stunts >= 3],
  [
    'five',
    'Collector',
    'Finish events in five different cars.',
    500,
    (p) => new Set(p.records.map((r) => r.car)).size >= 5,
  ],
  [
    'champ',
    'Champion',
    'Clear the eight original career rounds.',
    1000,
    (p) => TRACKS.slice(0, 8).every((t) => p.careerCleared.includes(t.id)),
  ],
  [
    'tour',
    'World tour',
    'Clear all thirteen rounds.',
    1600,
    (p) => p.careerCleared.length === TRACKS.length,
  ],
];
export const day = () => new Date().toLocaleDateString('en-CA');
export function awards(p) {
  const a = [];
  for (const [id, n, , v, test] of ACH)
    if (!p.earned.includes(id) && test(p)) {
      p.earned.push(id);
      p.credits += v;
      a.push(n);
    }
  return a;
}
export function reward(p, r) {
  const before = p.careerCleared.length;
  let credits = 0,
    xp = 0,
    daily = 0;
  if (r.complete && r.mode !== 'free') {
    credits = 260 + (6 - r.place) * 50 + Math.min(160, Math.floor(r.drift / 10));
    xp = 95 + (r.win ? 65 : 0);
    p.credits += credits;
    p.xp += xp;
    p.totals.races++;
    p.totals.wins += Number(r.competitive && r.win);
    p.totals.drift += r.drift;
    p.totals.stunts += r.stunts;
    if (
      r.mode === 'career' &&
      r.place <= 3 &&
      TRACKS.some((t) => t.id === r.track) &&
      !p.careerCleared.includes(r.track)
    )
      p.careerCleared.push(r.track);
    const date = day(),
      n = (p.daily[date] || 0) + 1;
    p.daily = { [date]: n };
    if (n === 2) {
      daily = 400;
      p.credits += daily;
    }
    p.records.unshift({
      date: Date.now(),
      name: p.name,
      car: p.car,
      track: r.track,
      mode: r.mode,
      place: r.place,
      time: r.time,
    });
    p.records = p.records.slice(0, 150);
  }
  return {
    credits,
    xp,
    daily,
    achievements: awards(p),
    cars: CARS.filter((c) => c.rounds > before && unlocked(p, c)).map((c) => c.name),
  };
}
export const clock = (t) =>
  Math.floor(t / 60) +
  ':' +
  String(Math.floor(t % 60)).padStart(2, '0') +
  '.' +
  String(Math.floor((t % 1) * 100)).padStart(2, '0');
export const safe = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
