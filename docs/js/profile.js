import { CARS, MODES, defaults, unlocked } from './data.js';
import { TRACKS } from './course-data.js';
import { readGhost } from './ghost.js';
const validTrack = (id) => TRACKS.some((t) => t.id === id);
const validCar = (id) => CARS.some((c) => c.id === id);
const natural = (x, max = 1e9) => (Number.isSafeInteger(x) && x >= 0 ? Math.min(max, x) : 0);
export function snapshot(profile) {
  const ghosts = {};
  for (const track of TRACKS) {
    const ghost = readGhost(track.id, track.length);
    if (ghost) ghosts[track.id] = ghost;
  }
  return { game: 'Velocity X', version: 6, profile, ghosts };
}
export function decode(text) {
  if (text.length > 4000000) throw Error('File too large');
  const input = JSON.parse(text),
    v = input.profile || input;
  if (
    !validCar(v?.car) ||
    !Array.isArray(v.careerCleared) ||
    typeof v.name !== 'string' ||
    !Number.isInteger(v.credits)
  )
    throw Error('Choose a Velocity X driver file.');
  const p = JSON.parse(JSON.stringify(defaults));
  if (typeof v.missionDay === 'string' && /^[0-9/-]{1,16}$/.test(v.missionDay))
    p.missionDay = v.missionDay;
  p.name = v.name.slice(0, 20);
  p.credits = natural(v.credits);
  p.xp = natural(v.xp);
  p.cups = natural(v.cups);
  p.tournaments = natural(v.tournaments);
  p.explored = v.explored === true;
  p.careerCleared = [...new Set(v.careerCleared.filter(validTrack))];
  p.events = [
    ...new Set(
      (Array.isArray(v.events) ? v.events : p.careerCleared.map((t) => '0-' + t)).filter(
        (x) => typeof x === 'string' && /^[0-4]-/.test(x) && validTrack(x.slice(2)),
      ),
    ),
  ];
  p.car = unlocked(
    p,
    CARS.find((c) => c.id === v.car),
  )
    ? v.car
    : p.car;
  p.earned = Array.isArray(v.earned)
    ? v.earned.filter((k) => typeof k === 'string' && /^[a-z]+$/.test(k)).slice(0, 60)
    : [];
  for (const key of ['daily', 'weekly'])
    for (const [k, n] of Object.entries(v[key] || {}))
      if (/^[0-9/-]{1,16}$/.test(k)) p[key][k] = natural(n);
  for (const k in p.totals) p.totals[k] = natural(v.totals?.[k]);
  for (const k in p.settings) {
    const a = v.settings?.[k],
      b = p.settings[k];
    if (typeof a !== typeof b) continue;
    if (
      typeof a === 'boolean' ||
      (typeof a === 'number' && a >= 0 && a <= 1) ||
      (typeof a === 'string' && /^[ a-zA-Z0-9-]{1,18}$/.test(a))
    )
      p.settings[k] = a;
  }
  p.settings.difficulty =
    { Easy: 'Beginner', Normal: 'Amateur', Hard: 'Professional' }[p.settings.difficulty] ||
    p.settings.difficulty;
  if (!['Eco', 'Auto', 'Low', 'Medium', 'High', 'Ultra', 'Extreme'].includes(p.settings.quality))
    p.settings.quality = 'Auto';
  if (!['Arcade', 'Sport', 'Simulation'].includes(p.settings.driving)) p.settings.driving = 'Arcade';
  if (!['Beginner', 'Amateur', 'Professional', 'Expert', 'Legendary'].includes(p.settings.difficulty))
    p.settings.difficulty = 'Amateur';
  if (!['-5', '0', '6', '12'].includes(p.settings.fov)) p.settings.fov = '0';
  for (const c of CARS) {
    const a = v.custom?.[c.id];
    if (!a) continue;
    const out = { upgrades: {} };
    for (const k of ['paint', 'neon'])
      if (typeof a[k] === 'string' && /^#[0-9a-f]{6}$/i.test(a[k])) out[k] = a[k];
    for (const k of [
      'wrap',
      'rimStyle',
      'stripe',
      'wheels',
      'finish',
      'interior',
      'height',
      'spoiler',
      'bodyKit',
      'tint',
      'pipe',
      'vinyl',
      'compound',
    ])
      out[k] = natural(a[k], k === 'finish' ? 4 : k === 'bodyKit' ? 3 : 2);
    if (typeof a.plate === 'string')
      out.plate = a.plate
        .replace(/[^a-z0-9 -]/gi, '')
        .toUpperCase()
        .slice(0, 9);
    for (const k of [
      'engine',
      'acceleration',
      'handling',
      'nitro',
      'turbo',
      'tyres',
      'transmission',
      'brakes',
      'suspension',
    ])
      out.upgrades[k] = natural(a.upgrades?.[k], 5);
    p.custom[c.id] = out;
  }
  if (Array.isArray(v.records))
    p.records = v.records
      .filter(
        (r) =>
          r &&
          validTrack(r.track) &&
          validCar(r.car) &&
          Number.isFinite(r.time) &&
          r.time > 0 &&
          (MODES.some((m) => m.id === r.mode) || r.mode === 'multi'),
      )
      .slice(0, 150)
      .map((r) => ({
        time: r.time,
        track: r.track,
        mode: r.mode,
        place: natural(r.place, 8),
        car: r.car,
        date: natural(r.date, 1e14),
        best: Number.isFinite(r.best) ? r.best : null,
        name: String(r.name).slice(0, 20),
      }));
  const ghosts = {};
  for (const t of TRACKS)
    if (input.ghosts?.[t.id]) {
      const data = JSON.stringify(input.ghosts[t.id]);
      if (readGhost(t.id, t.length, { getItem: () => data })) ghosts[t.id] = data;
    }
  return { profile: p, ghosts };
}
export function download(name, blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
