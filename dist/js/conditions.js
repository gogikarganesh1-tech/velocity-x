export const skies = ['Circuit', 'Sunrise', 'Morning', 'Afternoon', 'Sunset', 'Night', 'Midnight'];
export const weatherList = [
  'Circuit',
  'Clear',
  'Light rain',
  'Heavy rain',
  'Thunderstorm',
  'Snowfall',
  'Fog',
  'Sandstorm',
  'Changing',
];
const forecasts = {
  Clear: [1, 0.0016, 0, 0],
  'Light rain': [0.85, 0.0038, 0.33, 1],
  'Heavy rain': [0.77, 0.0065, 0.78, 1],
  Thunderstorm: [0.72, 0.008, 1, 1],
  Snowfall: [0.72, 0.006, 0.77, 0],
  Fog: [0.94, 0.011, 0, 0],
  Sandstorm: [0.76, 0.009, 0.78, 0],
  'Mountain mist': [0.9, 0.004, 0, 0],
  'Neon haze': [1, 0.0047, 0, 0],
  'Dry heat': [1, 0.0023, 0.22, 0],
};
export function conditions(tr, settings = {}) {
  const regional = !settings.forecast || settings.forecast === 'Circuit',
    label = regional ? tr.weather : settings.forecast;
  const sky = settings.sky || 'Circuit';
  const colors = [
    null,
    ['#59568c', '#ff996e', '#ad766b'],
    ['#397bd9', '#ffeec9', '#abc8de'],
    ['#258bef', '#cceeff', '#9dcaec'],
    ['#6b5281', '#ff8657', '#ed8862'],
    ['#0c1f55', '#583963', '#15234d'],
    ['#010820', '#172544', '#060c25'],
  ];
  const night = sky === 'Circuit' ? tr.night : skies.indexOf(sky) >= 5;
  const wet =
    label === 'Changing' ||
    !!forecasts[label]?.[3] ||
    (regional && ['city', 'future', 'shore'].includes(tr.theme));
  const color = colors[skies.indexOf(sky)];
  function sample(time) {
    const changing = label === 'Changing',
      k = changing ? 0.5 - 0.5 * Math.cos((time * Math.PI) / 30) : 1;
    const [traction, fog, particles, rain] = forecasts[changing ? 'Heavy rain' : label] || forecasts.Clear;
    return {
      traction: 1 + (traction - 1) * k,
      density: (night ? 0.0039 : 0.0016) * (1 - k) + fog * k,
      amount: particles * k,
      wetness: rain * k,
    };
  }
  return {
    weather: label,
    color,
    night,
    wet,
    sample,
    sand: label === 'Sandstorm' || label === 'Dry heat',
    snow: label === 'Snowfall',
    rain: label === 'Changing' || !!forecasts[label]?.[3],
  };
}
