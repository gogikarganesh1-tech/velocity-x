// A stop is requested from the cockpit. Service begins at the next timing line.
// Keep a reserve at zero so a driver can still reach the pits under their own power.
export function requestStop(s) {
  if (s.mode !== 'endurance' || s.done || s.pitTime || s.lap >= s.laps) return false;
  s.boxNext = !s.boxNext;
  s.emit(s.boxNext ? 'box' : 'cancelBox');
  return true;
}
export function crossLine(s) {
  if (s.mode !== 'endurance' || !s.boxNext || s.lapTimes.length >= s.laps) return;
  s.pitTime = 2.6 + 1.7 * s.damage;
  s.boxNext = false;
  s.boost = '';
  s.player.b.collisionResponse = false;
  s.player.b.velocity.set(0, 0, 0);
  s.emit('service');
}
export function runningCosts(s, dt, gas) {
  if (s.mode !== 'endurance') return;
  if (s.pitTime > 0) {
    s.pitTime = Math.max(0, s.pitTime - dt);
    if (!s.pitTime) {
      Object.assign(s, { fuel: 1, damage: 0, wear: 0, nitro: 100, pits: s.pits + 1 });
      s.player.b.collisionResponse = true;
      s.emit('release');
    }
    return;
  }
  const distance = (Math.abs(s.speed) * dt) / s.track.length;
  const old = s.fuel;
  s.fuel = Math.max(0, s.fuel - distance * (0.199 + gas * 0.094 + (s.boost ? 0.098 : 0)));
  s.wear = Math.min(1, s.wear + distance * (0.182 + 0.28 * Math.abs(s.steer) + (s.drifting ? 0.72 : 0)));
  if (old > 0.23 && s.fuel <= 0.23 && !s.boxNext && s.lap < s.laps) s.emit('lowFuel');
}
export function pursuit(s, dt) {
  const level = Math.min(5, 1 + Math.floor((s.time + Math.min(10, s.near * 2)) / 15));
  if (level !== s.wanted) {
    s.wanted = level;
    s.emit('wanted', level);
  }
  const close = s.drivers
    .slice(1)
    .some((q) => Math.abs(q.s - s.player.s) < 8 && Math.abs(q.lane - s.player.lane) < 3);
  const heat = close ? (6.5 + level * 1.65) * (Math.abs(s.speed) < 12 ? 1.45 : 1) : s.boost ? -12 : -5;
  s.heat = Math.max(0, Math.min(100, s.heat + dt * heat));
  if (s.heat >= 100) s.result('Busted', false);
  else if (s.time >= 75) s.result('Escaped');
}
export const missions = [
  { name: 'Thread the gap', text: 'Make two close passes in one race', won: (r) => r.near >= 2 },
  {
    name: 'Clean run',
    text: 'Finish a circuit race without contact',
    won: (r) => r.competitive && r.hits === 0 && r.lapTimes?.length,
  },
  { name: 'Sideways', text: 'Score 250 drift points in one event', won: (r) => r.drift >= 250 },
  { name: 'Flight time', text: 'Spend 1 second airborne in one event', won: (r) => r.airtime >= 1 },
  {
    name: 'Hot pursuit',
    text: 'Escape a five-star police chase',
    won: (r) => r.mode === 'police' && r.win,
  },
  {
    name: 'Pole to podium',
    text: 'Place in the top three in a circuit race',
    won: (r) => r.competitive && r.place <= 3 && r.lapTimes?.length,
  },
  {
    name: 'Night shift',
    text: 'Find all the gates in Apex Bay',
    won: (r) => r.mode === 'roam' && r.win,
  },
];
export const dailyMission = (date = new Date()) => missions[date.getDay()];
