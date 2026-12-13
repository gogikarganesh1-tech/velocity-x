// Normalised ratios keep the six-speed gearbox in sync with each car's upgrades.
const edges = [0, 0.16, 0.29, 0.44, 0.6, 0.78, 1.08];
export function gearbox(speed, max, throttle, previous = 1) {
  const ratio = Math.abs(speed) / Math.max(1, max);
  let gear = previous;
  while (gear < 6 && ratio > edges[gear] + 0.012) gear++;
  while (gear > 1 && ratio < edges[gear - 1] - 0.04) gear--;
  const band = Math.max(0, (ratio - edges[gear - 1]) / (edges[gear] - edges[gear - 1]));
  const rev = (gear === 1 ? 0.13 : 0.46) + band * (gear === 1 ? 0.81 : 0.48) + throttle * 0.06;
  return { gear, rpm: Math.round(Math.min(1, rev) * 8500) };
}
export function grip(track) {
  if (track.weather === 'Snowfall') return 0.72;
  if (track.weather.includes('rain')) return 0.85;
  return 1;
}
