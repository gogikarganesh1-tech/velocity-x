import { TRACKS } from './course-data.js';
export const seasons = [
  ['Ignition', 'career', 'Podium · 2 laps', 'Morning', 'Circuit', 'Amateur'],
  ['After hours', 'quick', 'Top two · 1 lap', 'Midnight', 'Light rain', 'Amateur'],
  ['Against time', 'checkpoint', 'Pass 8 timed gates', 'Sunset', 'Changing', 'Amateur'],
  ['Power run', 'drag', 'Win the 402 m sprint', 'Afternoon', 'Clear', 'Professional'],
  ['World final', 'classic', 'Win · 3 laps', 'Circuit', 'Circuit', 'Professional'],
];
export function contract(season, index) {
  const [title, mode, goal, sky, forecast, difficulty] = seasons[season];
  return {
    id: season + '-' + TRACKS[index].id,
    season,
    title,
    mode,
    goal,
    sky,
    forecast,
    difficulty,
    index,
  };
}
export function clears(event, r) {
  return (
    r.complete &&
    r.mode === event.mode &&
    TRACKS[event.index].id === r.track &&
    (event.season === 0 ? r.place <= 3 : event.season === 1 ? r.place <= 2 : r.win)
  );
}
export function round(profile, event, r) {
  if (!event || !clears(event, r) || profile.events.includes(event.id)) return 0;
  profile.events.push(event.id);
  if (!profile.careerCleared.includes(r.track)) profile.careerCleared.push(r.track);
  const bonus = profile.events.filter((k) => k.startsWith(event.season + '-')).length === 20 ? 3000 : 500;
  profile.credits += bonus;
  return bonus;
}
export const points = (place) => [0, 10, 7, 5, 3, 2, 1][place] || 0;
export const cupOrder = (start) => [start, (start + 7) % TRACKS.length, (start + 13) % TRACKS.length];
export const week = () => Math.floor((Date.now() + 3 * 86400000) / (7 * 86400000));
