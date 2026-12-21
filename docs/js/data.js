import { round, week } from './season.js';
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
    '#dc0b29',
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
    modelIndex: CARS.length,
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
for (const [name, color, category, tier, speed, accel, handling, nitro] of [
  ['Rook 68', '#f49621', 'Muscle', 'B', 304, 15.9, 73, 92],
  ['Iris E', '#16d4ba', 'Electric', 'A', 322, 19, 90, 87],
  ['Tempest GT', '#2a72fc', 'Supercar', 'A', 336, 17.8, 96, 101],
  ['Torq 71', '#922839', 'Muscle', 'A', 325, 17.4, 77, 99],
  ['Helio R', '#ffd434', 'Hypercar', 'S', 369, 20.2, 98, 109],
  ['Arclight EV', '#bebdf5', 'Electric', 'S', 361, 22, 95, 105],
  ['Vajra X', '#ef2148', 'Hypercar', 'X', 394, 21.7, 99, 113],
])
  CARS.push({
    id: 'vx-' + (CARS.length + 1),
    name,
    color,
    category,
    class: tier,
    modelIndex: CARS.length,
    speed,
    accel,
    handling,
    nitro,
  });
for (const c of CARS)
  c.category ||= [2, 8].includes(c.modelIndex)
    ? 'Muscle'
    : [10, 16].includes(c.modelIndex)
      ? 'Electric'
      : [12, 14, 15, 17].includes(c.modelIndex)
        ? 'Hypercar'
        : 'Supercar';
for (const c of CARS) {
  c.drive =
    c.category === 'Electric'
      ? 'AWD'
      : c.category === 'Muscle'
        ? 'RWD'
        : ['RWD', 'AWD', 'FWD', 'AWD', 'RWD'][c.modelIndex % 5];
  c.make = ['Aster', 'Strada', 'Arden', 'Zenith', 'Kairo'][c.modelIndex % 5];
}
import { dailyMission } from './strategy.js';
export const unlocked = (p, c) => !c.rounds || p.careerCleared.length >= c.rounds;
export const MODES = [
  ['classic', 'Classic race', 'flag', 'Three laps against AI rivals.'],
  ['quick', 'Quick race', 'bolt', 'One lap to reach the podium.'],
  ['career', 'Career', 'trophy', 'Place in the top three on each circuit.'],
  ['trial', 'Time trial', 'clock', 'Race two laps. Beat your saved personal-best ghost.'],
  ['knockout', 'Knockout', 'shield', 'The last driver drops out every 20 seconds.'],
  ['drift', 'Drift challenge', 'drift', 'Earn 900 drift points in 90 seconds.'],
  ['free', 'Free drive', 'road', 'Explore the track. End your drive from the pause menu.'],
  ['drag', 'Drag sprint', 'bolt', 'Race one rival over 402 m. Launch hard and time the nitro.'],
  [
    'endurance',
    'Endurance',
    'clock',
    'Five laps. Request a pit stop before the end of lap 3 to refuel, repair and change tyres.',
  ],
  ['checkpoint', 'Checkpoint', 'pin', 'Beat eight sector deadlines over two laps.'],
  ['stunt', 'Stunt challenge', 'star', 'Score 600 points in 100 seconds with ramps and airtime.'],
  ['cup', 'Championship', 'trophy', 'Three circuits, one lap each. Earn 21 series points to win.'],
  [
    'roam',
    'Open district',
    'pin',
    'Free steering through Apex Bay. Find all twelve light gates in any order.',
  ],
  [
    'duel',
    'Boss duel',
    'bolt',
    'Two laps against Vega, the Apex champion. Win for 1,000 extra credits.',
  ],
  [
    'rush',
    'Highway traffic',
    'road',
    'Complete one lap in busy traffic with at least three close passes.',
  ],
  ['storm', 'Storm chase', 'rain', 'Beat four rivals in a midnight thunderstorm.'],
  ['descent', 'Mountain descent', 'road', 'Race downhill from Summit Pass to the valley gate.'],
  ['attack', 'Time attack', 'clock', 'Beat the circuit target on a single flying run.'],
  ['works', 'Factory series', 'car', 'Three races against cars from your own marque. Earn 21 points.'],
  [
    'tour',
    'Apex tournament',
    'trophy',
    'A five-round knockout. Finish in the top four, then three, two, two and first.',
  ],
  [
    'police',
    'Police chase',
    'siren',
    'Survive 75 seconds. Five wanted levels. Use nitro to break contact.',
  ],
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
  missionDay: '',
  weekly: {},
  events: [],
  cups: 0,
  tournaments: 0,
  explored: false,
  earned: [],
  totals: { races: 0, wins: 0, drift: 0, stunts: 0 },
  settings: {
    quality: 'Auto',
    driving: 'Arcade',
    engineMix: 0.88,
    ambientMix: 0.64,
    battery: false,
    sky: 'Circuit',
    forecast: 'Circuit',
    traffic: 'Normal',
    rivals: '5',
    fov: '0',
    manual: false,
    reduce: false,
    shake: true,
    autoDifficulty: true,
    reflections4: true,
    cinema: true,
    shadows: true,
    reflections: true,
    bloom: true,
    blur: true,
    ao: true,
    weather: true,
    showFPS: false,
    dayCycle: true,
    difficulty: 'Amateur',
    assist: true,
    autoGas: true,
    tilt: false,
    haptics: true,
    master: 0.75,
    effects: 0.85,
    music: 0.24,
  },
};
// Migrate a previous profile on first use. Keep the previous releases playable independently.
const saveKey = 'velocity-x.v6';
export function load() {
  let v;
  try {
    v = JSON.parse(
      localStorage.getItem(saveKey) ??
        localStorage.getItem('velocity-x.v5') ??
        localStorage.getItem('velocity-x.v1'),
    );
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
  if (!Array.isArray(v.events)) d.events = d.careerCleared.map((id) => '0-' + id);
  d.settings.difficulty =
    { Easy: 'Beginner', Normal: 'Amateur', Hard: 'Professional', Expert: 'Expert' }[
      d.settings.difficulty
    ] || d.settings.difficulty;
  if (!CARS.some((c) => c.id === d.car && unlocked(d, c))) d.car = 'vx-1';
  return d;
}
export function save(p) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export const level = (p) => 1 + Math.floor(p.xp / 500);

export function stats(c, v = {}) {
  const u = v.upgrades || {};
  return {
    voice: c.modelIndex,
    category: c.category,
    drive: c.drive,
    make: c.make,
    tyre: 1 + 0.03 * (u.tyres || 0) + 0.015 * Number(v.compound === 1),
    wet: v.compound === 2 ? 1.18 : v.compound === 1 ? 0.92 : 1,
    brakePower: 1 + 0.047 * (u.brakes || 0),
    damping: 1 + 0.07 * (u.suspension || 0),
    shiftTime: 0.095 - 0.011 * (u.transmission || 0),
    downforce: 0.095 + 0.006 * c.modelIndex + (v.spoiler ? 0.046 : 0),
    max: (c.speed / 3.6) * (1 + 0.03 * (u.engine || 0)),
    accel: c.accel * (1 + 0.037 * (u.turbo || 0)) * (1 + 0.07 * (u.acceleration || 0)),
    handling: (c.handling / 80) * (1 + 0.06 * (u.handling || 0)),
    nitro: c.nitro * (1 + 0.08 * (u.nitro || 0)),
  };
}
export const ACH = [
  ['champion', 'Crown breaker', 'Win the Apex tournament.', 2500, (p) => p.tournaments > 0],
  ['gatekeeper', 'Explorer', 'Find all twelve light gates in Apex Bay.', 950, (p) => p.explored],
  ['league', 'Cup winner', 'Win a championship.', 1250, (p) => p.cups > 0],
  ['hundred', 'Centurion', 'Clear 100 season events.', 5000, (p) => p.events.length >= 100],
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
    'Clear all twenty circuits.',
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
export function reward(p, r, event = null) {
  const before = p.careerCleared.length;
  let weekly = 0,
    seasonPrize = 0;
  let credits = 0,
    xp = 0,
    daily = 0,
    mission = 0;
  if (r.mode === 'roam' && r.win) p.explored = true;
  if (r.complete && r.mode !== 'free' && (r.mode !== 'roam' || r.win)) {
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
    if (p.missionDay !== date && dailyMission().won(r)) {
      p.credits += 750;
      mission = 750;
      p.missionDay = date;
    }
    if (n === 2) {
      daily = 400;
      p.credits += daily;
    }
    const key = week(),
      nWeek = (p.weekly[key] || 0) + 1;
    p.weekly = { [key]: nWeek };
    if (nWeek === 7) {
      weekly = 1400;
      p.credits += weekly;
    }
    if (event) seasonPrize = round(p, event, r);
    else if (r.mode === 'career' && r.place <= 3 && !p.events.includes('0-' + r.track))
      p.events.push('0-' + r.track);
    credits += r.bonus || 0;
    p.credits += r.bonus || 0;
    p.records.unshift({
      date: Date.now(),
      name: p.name,
      car: p.car,
      track: r.track,
      mode: r.mode,
      best: r.lapTimes?.length ? Math.min(...r.lapTimes) : null,
      place: r.place,
      time: r.time,
    });
    p.records = p.records.slice(0, 150);
  }
  return {
    credits,
    xp,
    daily,
    mission,
    weekly,
    seasonPrize,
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
