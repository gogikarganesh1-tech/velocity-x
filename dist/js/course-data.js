const specs = [
  [
    'tokyo',
    'Tokyo Afterdark',
    'Tokyo',
    'Japan',
    'Light rain',
    true,
    'Race beneath neon signs on the rain-slick streets of Tokyo.',
    '#36dce4',
    'city',
    23,
  ],
  [
    'dubai',
    'Dune Run',
    'Dubai',
    'UAE',
    'Clear',
    false,
    'Run the desert expressway from the golden dunes to a glass tower district.',
    '#ffae58',
    'desert',
    25,
  ],
  [
    'himalaya',
    'Summit Pass',
    'Himalayas',
    'Nepal',
    'Mountain mist',
    false,
    'Climb a pine-lined mountain pass through snowfields and rock tunnels.',
    '#a5e0fc',
    'snow',
    21,
  ],
  [
    'newyork',
    'Midtown Rush',
    'New York',
    'USA',
    'Dusk',
    false,
    'Cross the steel bridge into a downtown grid of brick and glass.',
    '#ff856a',
    'metro',
    24,
  ],
  [
    'island',
    'Pacific Run',
    'Pacific Islands',
    'Fiji',
    'Clear',
    false,
    'Skim the turquoise lagoon and cross the palm-lined island viaduct.',
    '#58e8b5',
    'tropic',
    22,
  ],
  [
    'europe',
    'Alpine Valley',
    'Alpine Foothills',
    'Austria',
    'Clear',
    false,
    'Follow open meadows through an Alpine village and forest.',
    '#b7db81',
    'country',
    22,
  ],
  [
    'cyber',
    'Neon Sector',
    'Nova City',
    'Future district',
    'Neon haze',
    true,
    'Race between magenta gateways on an elevated night circuit.',
    '#cb83ff',
    'future',
    24,
  ],
  [
    'coast',
    'Storm Coast',
    'Atlantic Coast',
    'Portugal',
    'Heavy rain',
    false,
    'Take the wet cliff road past the lighthouse and into the headland tunnel.',
    '#80bace',
    'shore',
    22,
  ],
  [
    'neon',
    'Neon Night City',
    'Marina Bay',
    'Singapore',
    'Neon haze',
    true,
    'Thread the light arches and take the elevated line above the harbour.',
    '#3beaff',
    'future',
    24,
  ],
  [
    'mountain',
    'Mountain Highway',
    'Dolomites',
    'Italy',
    'Golden hour',
    false,
    'Carry speed through climbing bends past the alpine cableway.',
    '#ffb356',
    'country',
    21,
  ],
  [
    'desert',
    'Desert Expressway',
    'Wadi Rum',
    'Jordan',
    'Dry heat',
    false,
    'Draft along the red cliffs and watch for the tightening canyon exit.',
    '#ff744f',
    'desert',
    26,
  ],
  [
    'paradise',
    'Coastal Paradise',
    'Kona',
    'Hawaii',
    'Sea breeze',
    false,
    'Follow the palm coast past the sails and across the water.',
    '#43efba',
    'tropic',
    23,
  ],
  [
    'valley',
    'Snow Valley',
    'Lapland',
    'Finland',
    'Snowfall',
    false,
    'Brake early on the icy switchbacks under the wind turbines.',
    '#a2cbff',
    'snow',
    22,
  ],
];
const routes = [
  [
    [0, 0],
    [0, 123],
    [45, 204],
    [166, 232],
    [254, 190],
    [273, 95],
    [334, 25],
    [302, -82],
    [205, -103],
    [153, -182],
    [57, -160],
    [0, -85],
  ],
  [
    [0, 0],
    [4, 118],
    [79, 207],
    [205, 240],
    [327, 188],
    [301, 118],
    [199, 65],
    [246, -53],
    [206, -152],
    [71, -170],
    [-43, -116],
  ],
  [
    [0, 0],
    [2, 98],
    [57, 187],
    [161, 204],
    [198, 134],
    [131, 85],
    [160, 21],
    [263, 3],
    [316, -71],
    [233, -135],
    [94, -112],
    [12, -81],
  ],
  [
    [0, 0],
    [1, 108],
    [37, 163],
    [153, 169],
    [207, 209],
    [292, 177],
    [299, 73],
    [223, 31],
    [223, -75],
    [169, -132],
    [53, -128],
    [1, -81],
  ],
  [
    [0, 0],
    [4, 103],
    [58, 172],
    [162, 173],
    [248, 125],
    [316, 134],
    [341, 50],
    [255, -18],
    [213, -105],
    [100, -155],
    [9, -112],
  ],
  [
    [0, 0],
    [3, 106],
    [90, 189],
    [167, 168],
    [199, 95],
    [288, 89],
    [348, 15],
    [284, -68],
    [183, -51],
    [141, -139],
    [56, -160],
    [-12, -89],
  ],
  [
    [0, 0],
    [0, 136],
    [58, 210],
    [180, 204],
    [228, 140],
    [183, 87],
    [248, 41],
    [329, 27],
    [313, -73],
    [235, -139],
    [149, -104],
    [67, -167],
    [0, -95],
  ],
  [
    [0, 0],
    [3, 100],
    [66, 177],
    [118, 216],
    [226, 187],
    [213, 102],
    [162, 53],
    [246, 3],
    [274, -92],
    [175, -137],
    [58, -120],
    [-10, -69],
  ],
  [
    [0, 0],
    [0, 175],
    [72, 246],
    [219, 254],
    [295, 166],
    [410, 156],
    [481, 55],
    [430, -74],
    [308, -132],
    [206, -85],
    [143, 36],
    [81, -51],
    [56, -134],
    [-38, -96],
  ],
  [
    [0, 0],
    [-9, 125],
    [67, 214],
    [172, 203],
    [226, 292],
    [352, 311],
    [436, 245],
    [378, 151],
    [254, 132],
    [211, 46],
    [307, 0],
    [397, -72],
    [310, -181],
    [190, -126],
    [82, -171],
    [7, -110],
  ],
  [
    [0, 0],
    [0, 260],
    [85, 352],
    [292, 356],
    [446, 272],
    [393, 126],
    [491, 24],
    [486, -134],
    [368, -248],
    [229, -187],
    [271, -51],
    [151, -22],
    [78, -142],
    [-6, -103],
  ],
  [
    [0, 0],
    [0, 117],
    [96, 187],
    [126, 298],
    [261, 306],
    [402, 207],
    [456, 60],
    [421, -121],
    [285, -190],
    [217, -62],
    [264, 43],
    [185, 83],
    [97, -25],
    [45, -120],
    [-40, -82],
  ],
  [
    [0, 0],
    [0, 156],
    [99, 255],
    [219, 198],
    [337, 295],
    [453, 205],
    [404, 100],
    [272, 99],
    [176, 133],
    [105, 63],
    [183, -15],
    [327, -37],
    [369, -153],
    [271, -217],
    [127, -134],
    [14, -95],
  ],
];
const amplitudes = [1.7, 3.5, 13, 2.4, 4, 7.5, 4.2, 9, 6, 19, 5, 7, 12];
const tau = Math.PI * 2;
export const wrapDistance = (s, L) => ((s % L) + L) % L;
const mix = (a, b, t) => a + (b - a) * t;
function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (-a + 3 * b - 3 * c + d)));
}
function makeRoute(controls, amplitude) {
  const N = controls.length,
    count = N * 40,
    raw = [],
    sums = [0];
  let L = 0;
  function point(k) {
    const i = Math.floor(k / 40) % N,
      t = (k % 40) / 40,
      f = (k / count) * tau;
    const [a, b, c, d] = [-1, 0, 1, 2].map((j) => controls[(i + j + N) % N]);
    return {
      x: cubic(a[0], b[0], c[0], d[0], t),
      z: cubic(a[1], b[1], c[1], d[1], t),
      y: 7 + amplitude * (0.64 * Math.sin(f) + 0.36 * Math.sin(2 * f)),
    };
  }
  for (let k = 0; k <= count; k++) {
    const a = point(k);
    if (k) {
      const b = raw[k - 1];
      L += Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y);
      sums.push(L);
    }
    raw.push(a);
  }
  const samples = Math.ceil(L / 1.6),
    pts = [];
  let k = 0;
  for (let i = 0; i < samples; i++) {
    const s = (i / samples) * L;
    while (k < count - 1 && sums[k + 1] < s) k++;
    const f = (s - sums[k]) / (sums[k + 1] - sums[k]),
      a = raw[k],
      b = raw[k + 1];
    pts.push({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f) });
  }
  for (let i = 0; i < samples; i++) {
    const a = pts[(i + samples - 1) % samples],
      b = pts[(i + 1) % samples];
    pts[i].heading = Math.atan2(b.x - a.x, b.z - a.z);
  }
  function sample(s) {
    const u = (wrapDistance(s, L) * samples) / L,
      k = Math.floor(u) % samples,
      f = u - Math.floor(u),
      a = pts[k],
      b = pts[(k + 1) % samples],
      diff = b.heading - a.heading;
    return {
      x: mix(a.x, b.x, f),
      y: mix(a.y, b.y, f),
      z: mix(a.z, b.z, f),
      heading: a.heading + Math.atan2(Math.sin(diff), Math.cos(diff)) * f,
    };
  }
  return {
    length: L,
    sample,
    mapPoints: Array.from({ length: 100 }, (_, i) => {
      const { x, z } = sample((i * L) / 100);
      return { x, z };
    }),
  };
}
const curves = routes.map((a, i) => makeRoute(a, amplitudes[i]));
export const TRACKS = specs.map(
  ([id, title, location, country, weather, night, description, accent, theme, width], i) => ({
    id,
    art: ['cyber', 'europe', 'dubai', 'island', 'himalaya'][i - 8] || id,
    title,
    name: title,
    location,
    country,
    weather,
    night,
    description,
    accent,
    theme,
    width,
    laps: 3,
    length: curves[i].length,
    lengthKm: +(curves[i].length / 1000).toFixed(2),
    mapPoints: curves[i].mapPoints,
  }),
);
export function getCourse(id) {
  const ix = typeof id === 'number' ? id : TRACKS.findIndex((t) => t.id === (id?.id ?? id));
  const i = ix >= 0 && ix < TRACKS.length ? ix : 0,
    { length, sample, mapPoints } = curves[i],
    width = TRACKS[i].width,
    h = width / 2;
  const ramps = [
    { s: length * 0.25, lane: -h * 0.53, width: 5.4, length: 12, height: 1.25, roll: true },
    { s: length * 0.69, lane: h * 0.5, width: 5.8, length: 13, height: 1.15, roll: false },
  ];
  const shortcuts = [{ start: length * 0.34, end: length * 0.43, lane: h - 0.7, width: 4.7 }];
  const obstacles = Array.from({ length: 9 }, (_, j) => ({
    s: length * (0.075 + j * 0.102),
    lane: (j % 2 ? 1 : -1) * (h - 1.3 - (j % 3) * 0.9),
    radius: j % 3 === 1 ? 0.49 : 0.4,
    kind: j % 3 === 1 ? 'barrel' : 'cone',
    broken: false,
    break() {
      this.broken = true;
    },
  }));
  function surfaceOffset(s, lane) {
    for (const r of ramps) {
      const d = wrapDistance(r.s - s + length / 2, length) - length / 2;
      if (Math.abs(lane - r.lane) <= r.width * 0.52) {
        if (d >= 0 && d < r.length) return r.height * (1 - d / r.length);
        if (d < 0 && d > -7) return r.height * (1 + d / 7);
      }
    }
    return 0;
  }
  return {
    ...TRACKS[i],
    index: i,
    length,
    mapPoints,
    sample,
    surfaceOffset,
    ramps,
    shortcuts,
    obstacles,
    update() {},
    dispose() {},
  };
}
