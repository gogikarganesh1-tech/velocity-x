import { worldTour } from './scenery.js';
import * as THREE from '../vendor/three.module.js';
import { TRACKS, getCourse } from './course-data.js';
export { TRACKS, getCourse };
const circuitDetails = [
  ['SHINJUKU LOOP', '#40d9ee'],
  ['DUNE EXPRESS', '#f2a647'],
  ['HIGH PASS', '#85bce1'],
  ['MIDTOWN LINK', '#ed805d'],
  ['LAGOON STRAIGHT', '#47d6b8'],
  ['ALPINE MEADOW', '#7fa54c'],
  ['NOVA GATE', '#cf70ff'],
  ['ATLANTIC HEADLAND', '#5898ad'],
  ['MARINA LINK', '#39e7ff'],
  ['DOLOMITI', '#ffb356'],
  ['RED CANYON', '#ff744f'],
  ['KONA BAY', '#43efba'],
  ['ARCTIC RIDGE', '#a2cbff'],
];
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
function seed(n) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
const palettes = [
  [
    '#0f2140',
    '#486377',
    '#28465c',
    '#929da7',
    '#55717f',
    '#213241',
    '#c2d7ff',
    '#adcdff',
    '#43ebfa',
    '#376459',
  ],
  [
    '#70b8dc',
    '#f3d0a8',
    '#d1b393',
    '#c0b2a7',
    '#d5bd96',
    '#d8a365',
    '#fff1c7',
    '#ffe6bd',
    '#ffaa4e',
    '#788755',
  ],
  [
    '#78acd3',
    '#e4f1f6',
    '#a9c3d4',
    '#a3acb5',
    '#d4e4e9',
    '#c5d5df',
    '#e7f3ff',
    '#eff6ff',
    '#83c8ee',
    '#385e57',
  ],
  [
    '#50557b',
    '#dfa580',
    '#9a8690',
    '#a99b9e',
    '#a49891',
    '#49434a',
    '#ffc8a6',
    '#ffe4d4',
    '#f6b052',
    '#415947',
  ],
  [
    '#51b9e3',
    '#d6f3eb',
    '#a3dfe3',
    '#b3b2a9',
    '#e6d7ac',
    '#78ab66',
    '#fff4cd',
    '#f7ffdd',
    '#48ced0',
    '#429667',
  ],
  [
    '#82c3ed',
    '#f9eac6',
    '#c5d6bc',
    '#aaa9a2',
    '#bdba9c',
    '#8db477',
    '#fff2c2',
    '#fff3d7',
    '#edb360',
    '#507f4d',
  ],
  [
    '#1d183b',
    '#61427c',
    '#403457',
    '#85809e',
    '#766f9b',
    '#251c37',
    '#c5b4ff',
    '#cabfff',
    '#c678fa',
    '#53516c',
  ],
  [
    '#5f7888',
    '#bdcdd1',
    '#9dadae',
    '#849095',
    '#a2a69e',
    '#6a7b6b',
    '#d5e2e9',
    '#dceaf0',
    '#9dcbcb',
    '#497363',
  ],
];
function surface(pos, uv, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
function paintTexture(w, h, paint) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) return null;
  paint(c, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function facade(index, night, rng) {
  return paintTexture(128, 256, (c, w, h) => {
    c.fillStyle = (
      night ? ['#172a41', '#233341', '#262c40', '#2b3745'] : ['#687783', '#7c7574', '#526b78', '#998273']
    )[index % 4];
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 18; row++) {
      c.fillStyle = night ? '#131e2b' : '#596068';
      c.fillRect(0, row * 15 + 13, w, 2);
      for (let col = 0; col < 8; col++) {
        const lit = rng(),
          x = col * 16 + 2,
          y = row * 15 + 2;
        c.fillStyle = night
          ? lit > 0.79
            ? '#f4c89d'
            : lit > 0.55
              ? '#a0d8e0'
              : lit > 0.36
                ? '#6791a6'
                : lit > 0.15
                  ? '#334c62'
                  : '#1b2c42'
          : lit > 0.74
            ? '#c5c4ae'
            : lit > 0.36
              ? '#8eafbb'
              : '#57717f';
        c.fillRect(x, y, 12, 9);
        c.fillStyle = night ? 'rgba(22,33,47,.55)' : 'rgba(39,60,70,.45)';
        c.fillRect(x + 6, y, 1, 9);
        if (lit > 0.55) c.fillRect(x, y + 1, 12, 2);
      }
    }
    c.fillStyle = 'rgba(6,15,27,.22)';
    for (let k = 0; k < 4; k++) c.fillRect(k * 32, 0, 2, h);
  });
}
function roadMap(rng) {
  const t = paintTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#82888d';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const q = Math.floor(62 + rng() * 128);
      c.fillStyle = 'rgba(' + q + ',' + q + ',' + q + ',' + (0.17 + rng() * 0.43) + ')';
      c.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1);
    }
    for (const lane of [15, 28, 53, 67, 94, 109]) {
      const g = c.createLinearGradient(lane - 5, 0, lane + 5, 0);
      g.addColorStop(0, 'rgba(30,33,39,0)');
      g.addColorStop(0.5, 'rgba(24,31,37,.2)');
      g.addColorStop(1, 'rgba(30,33,39,0)');
      c.fillStyle = g;
      c.fillRect(lane - 5, 0, 10, h);
    }
    c.strokeStyle = 'rgba(36,44,45,.24)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(4, 53);
    c.lineTo(27, 48);
    c.lineTo(47, 58);
    c.lineTo(72, 55);
    c.stroke();
  });
  if (t) t.wrapT = THREE.RepeatWrapping;
  return t;
}
function signTexture(words, bg, fg, vert = false) {
  const w = vert ? 64 : 256,
    h = vert ? 192 : 64;
  return paintTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = fg;
    c.lineWidth = 3;
    c.strokeRect(4, 4, w - 8, h - 8);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = fg;
    if (vert) {
      c.font = 'bold 39px sans-serif';
      const arr = Array.from(words);
      arr.forEach((l, i) => c.fillText(l, w / 2, ((i + 0.5) * (h - 16)) / arr.length + 8));
    } else {
      c.font = 'italic bold ' + (words.length > 13 ? 21 : 29) + 'px sans-serif';
      c.fillText(words, w / 2, h / 2 + 1, w - 15);
    }
  });
}
function envMap(p, night, city, rng) {
  if (typeof document === 'undefined') return null;
  const images = [];
  for (let face = 0; face < 6; face++) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, face === 3 ? p[5] : p[0]);
    grad.addColorStop(0.57, face === 2 ? p[0] : p[1]);
    grad.addColorStop(1, face === 2 ? p[1] : p[5]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    if (face !== 2 && face !== 3 && city)
      for (let k = 0; k < 20; k++) {
        const h = 6 + rng() * 36;
        ctx.fillStyle = night ? '#192c42' : '#627581';
        ctx.fillRect(k * 7, 82 - h, 7, h);
        ctx.fillStyle = night ? (k % 3 === 0 ? '#f2b77d' : '#60b9cd') : '#b1cdd3';
        for (let y = 82 - h + 2; y < 82; y += 5) ctx.fillRect(k * 7 + 2, y, 3, 1);
      }
    if (face === 0 || face === 2) {
      const g = ctx.createRadialGradient(83, 41, 1, 83, 41, 23);
      g.addColorStop(0, night ? '#d2e4ff' : '#fff4db');
      g.addColorStop(1, 'rgba(255,239,210,0)');
      ctx.fillStyle = g;
      ctx.fillRect(60, 18, 46, 46);
    }
    images.push(c);
  }
  const cube = new THREE.CubeTexture(images);
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}
export function createTrack(id, scene, quality = 'High', cycle = true) {
  const tr = getCourse(id);
  if (!scene) return tr;
  const { width, length: L, sample, theme, night, index } = tr,
    h = width / 2,
    p = palettes[TRACKS.findIndex((t) => t.id === tr.art)].slice(),
    rng = seed(7381 + index * 9271);
  if (index >= 8) {
    const skies = [
      ['#060a28', '#962575', '#332354'],
      ['#485fa3', '#ffb178', '#dc9368'],
      ['#47add5', '#ffce9f', '#df9462'],
      ['#0b83db', '#91f3ef', '#84d2ee'],
      ['#434f88', '#e6e5ff', '#bad2ed'],
    ];
    p.splice(0, 3, ...skies[index - 8]);
    p[8] = tr.accent;
  }
  const city = ['city', 'metro', 'future'].includes(theme),
    wet = ['city', 'future', 'shore'].includes(theme),
    low = String(quality).toLowerCase() === 'low';
  const root = new THREE.Group();
  root.name = tr.title;
  scene.add(root);
  const prev = { background: scene.background, environment: scene.environment, fog: scene.fog };
  const geos = new Set(),
    mats = new Set(),
    textures = new Set();
  const geo = (g) => (geos.add(g), g),
    mat = (m) => (mats.add(m), m),
    tex = (t) => (t && textures.add(t), t);
  const std = (color, opts = {}) =>
    mat(new THREE.MeshStandardMaterial({ color, roughness: 0.77, metalness: 0.06, ...opts }));
  const basic = (color, opts = {}) => mat(new THREE.MeshBasicMaterial({ color, ...opts }));
  const mesh = (g, m, name) => {
    const o = new THREE.Mesh(g, m);
    o.name = name;
    o.receiveShadow = true;
    root.add(o);
    return o;
  };
  const box = geo(new THREE.BoxGeometry(1, 1, 1)),
    cyl = geo(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
    cone = geo(new THREE.ConeGeometry(0.5, 1, 8)),
    pyramid = geo(new THREE.ConeGeometry(0.5, 1, 4)),
    rockShape = geo(new THREE.IcosahedronGeometry(0.5, 1)),
    plane = geo(new THREE.PlaneGeometry(1, 1));
  const tmp = new THREE.Object3D(),
    batches = new Map(),
    up = new THREE.Vector3(0, 1, 0);
  function batch(g, m) {
    let byMat = batches.get(g);
    if (!byMat) batches.set(g, (byMat = new Map()));
    let list = byMat.get(m);
    if (!list) byMat.set(m, (list = []));
    return list;
  }
  function add(g, m, x, y, z, sx, sy, sz, angle = 0, rz = 0) {
    tmp.position.set(x, y, z);
    tmp.rotation.set(0, angle, rz, 'YXZ');
    tmp.scale.set(sx, sy, sz);
    tmp.updateMatrix();
    batch(g, m).push(tmp.matrix.clone());
  }
  function beam(a, b, diam, m) {
    const d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
    tmp.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const dist = d.length();
    tmp.quaternion.setFromUnitVectors(up, d.normalize());
    tmp.scale.set(diam, dist, diam);
    tmp.updateMatrix();
    batch(cyl, m).push(tmp.matrix.clone());
  }
  function wp(s, lane = 0, lift = 0) {
    const q = sample(s);
    return {
      x: q.x + Math.cos(q.heading) * lane,
      y: q.y + lift,
      z: q.z - Math.sin(q.heading) * lane,
      heading: q.heading,
    };
  }
  function byRoad(g, m, s, lane, lift, sx, sy, sz, dyaw = 0, rz = 0) {
    const q = wp(s, lane, lift);
    add(g, m, q.x, q.y, q.z, sx, sy, sz, q.heading + dyaw, rz);
  }
  function ribbon(s0, s1, step, left, right, lift, m, name) {
    const n = Math.max(2, Math.ceil((s1 - s0) / step)),
      pos = [],
      uv = [],
      ix = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        s = lerp(s0, s1, f),
        lt = typeof left === 'function' ? left(f) : left,
        rt = typeof right === 'function' ? right(f) : right,
        v = typeof lift === 'function' ? lift(f) : lift;
      for (const [j, l] of [lt, rt].entries()) {
        const q = wp(s, l, v);
        pos.push(q.x, q.y, q.z);
        uv.push(j, (s - s0) / 16);
      }
      if (i < n) {
        const j = 2 * i;
        ix.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
    return mesh(geo(surface(pos, uv, ix)), m, name);
  }
  const ground = std(p[5]),
    verge = std(p[4]),
    rail = std(city ? '#546479' : '#859097', { metalness: 0.5 }),
    dark = std(night ? '#1c2939' : '#404955'),
    metal = std('#788b99', { metalness: 0.65, roughness: 0.38 });
  const white = basic(night ? '#bad3d9' : '#e9e4d4'),
    yellow = basic(night ? '#e2ad61' : '#c4934f'),
    glow = basic(p[8]),
    warm = basic('#ffc886'),
    red = basic('#ed713e');
  const [landmark, accent] = circuitDetails[index];
  const curbTexture = tex(
    paintTexture(32, 64, (ctx, w, h) => {
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#e9e9df';
      ctx.fillRect(0, h / 2, w, h / 2);
      ctx.fillStyle = '#11182735';
      ctx.fillRect(0, 0, 4, h);
      ctx.fillRect(w - 4, 0, 4, h);
      for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 1);
    }),
  );
  if (curbTexture) curbTexture.wrapT = THREE.RepeatWrapping;
  const curb = std(curbTexture ? '#dedede' : accent, { map: curbTexture, roughness: 0.65 });
  const road = std(p[3], {
    map: tex(roadMap(rng)),
    roughness: wet ? 0.29 : 0.76,
    metalness: wet ? 0.3 : 0.05,
    envMapIntensity: wet ? 0.8 : 0.3,
  });
  scene.background = new THREE.Color(p[1]);
  scene.fog = new THREE.FogExp2(p[2], night ? 0.0031 : theme === 'shore' ? 0.0027 : 0.0017);
  const env = tex(envMap(p, night, city, rng));
  if (env) scene.environment = env;
  const sky = mesh(
    geo(new THREE.SphereGeometry(1150, 24, 12)),
    mat(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          clock: { value: 0 },
          alt: { value: 0.32 },
          cloud: { value: night ? 0.06 : 0.28 },
          top: { value: new THREE.Color(p[0]) },
          bottom: { value: new THREE.Color(p[1]) },
          sun: { value: new THREE.Color(p[6]) },
        },
        vertexShader:
          'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}',
        fragmentShader:
          'uniform vec3 top,bottom,sun;uniform float clock,alt,cloud;varying vec3 dir;void main(){vec3 d=normalize(dir);float a=dot(d,normalize(vec3(.55,alt,-.7)));vec3 c=mix(bottom,top,smoothstep(-.02,.58,d.y));if(d.y>.01){vec2 s=d.xz/(d.y+.09)+vec2(clock*.017,0.);float n=sin(s.x*3.+sin(s.y*6.))+sin(s.y*8.+cos(s.x*4.))+sin(s.x*13.+s.y*17.)*.35;c=mix(c,sun,cloud*smoothstep(.45,2.,n)*smoothstep(.01,.27,d.y));}c+=sun*(pow(max(a,0.),100.)*.16+smoothstep(.9994,.99985,a)*.8);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }),
    ),
    'Sky',
  );
  sky.renderOrder = -20;
  sky.frustumCulled = false;
  const hemi = new THREE.HemisphereLight(p[7], night ? '#65809a' : '#a2a08b', night ? 1.65 : 1.85),
    sun = new THREE.DirectionalLight(p[6], night ? 1.8 : 2.55);
  sun.position.set(65, 110, -75);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(quality === 'Ultra' ? 2048 : 1024, quality === 'Ultra' ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 300 });
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.0002;
  root.add(hemi, sun, sun.target);
  const gp = mesh(geo(new THREE.PlaneGeometry(3300, 3300)), ground, 'Ground');
  gp.rotation.x = -Math.PI / 2;
  gp.position.y = -10;
  ribbon(0, L, 4, -h, h, 0, road, 'Road');
  const margin = city ? 21 : 36;
  const terrainRandom = seed(2917 + index);
  const terrainTexture = tex(
    paintTexture(64, 128, (ctx, w, h) => {
      const base = ctx.createLinearGradient(0, 0, w, 0);
      base.addColorStop(0, '#eeeeee');
      base.addColorStop(1, '#a0a0a0');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 720; i++) {
        ctx.fillStyle = terrainRandom() > 0.53 ? '#ffffff2b' : '#11111128';
        const stretch = theme === 'desert' ? 4 : 1;
        ctx.fillRect(
          terrainRandom() * w,
          terrainRandom() * h,
          1 + terrainRandom() * stretch,
          1 + terrainRandom() * 3,
        );
      }
    }),
  );
  if (terrainTexture) terrainTexture.wrapT = THREE.RepeatWrapping;
  const bank = std(theme === 'tropic' ? '#bcae84' : theme === 'shore' ? '#817c6f' : p[5], {
    map: terrainTexture,
  });
  function curbStrip(side, start, end) {
    const a = side * (h - 0.83),
      b = side * (h - 0.52);
    ribbon(start, end, 2, Math.min(a, b), Math.max(a, b), 0.035, curb, 'Painted curb');
  }
  for (const side of [-1, 1]) {
    const end = side > 0 ? tr.shortcuts[0].start - 9 : L;
    curbStrip(side, 0, end);
    if (side > 0) curbStrip(side, tr.shortcuts[0].end + 9, L);
    const apron = id === 'paradise' && side === 1 ? 2 : margin;
    const l = side === 1 ? h : -h - apron,
      r = side === 1 ? h + apron : -h;
    ribbon(0, L, 4, l, r, -0.055, city ? verge : ground, 'Verge');
    const pos = [],
      uv = [],
      ix = [],
      n = Math.ceil(L / 7);
    for (let i = 0; i <= n; i++) {
      const s = (L * i) / n,
        a = wp(s, side * (h + apron), -0.07),
        b = wp(s, side * (h + apron + (apron === 2 ? 5 : 18 + 6 * Math.sin(s * 0.037))));
      pos.push(a.x, a.y, a.z, b.x, -10.1, b.z);
      uv.push(0, s / 14, 1, s / 14);
      if (i < n) {
        const j = 2 * i;
        if (side > 0) ix.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
        else ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
      }
    }
    mesh(geo(surface(pos, uv, ix)), bank, 'Embankment');
    ribbon(0, L, 4, side * (h - 0.42) - 0.08, side * (h - 0.42) + 0.08, 0.025, white, 'Edge stripe');
    ribbon(0, L, 4, side * 0.14 - 0.045, side * 0.14 + 0.045, 0.028, yellow, 'Double yellow');
    for (let s = 2; s < L; s += 11) byRoad(box, white, s, side * width * 0.25, 0.04, 0.13, 0.025, 3.65);
  }
  const branch = tr.shortcuts[0],
    blend = (f) => Math.min(1, Math.max(0, Math.min(f, 1 - f) * 6));
  ribbon(
    branch.start - 9,
    branch.end + 9,
    2,
    h - 0.66,
    (f) => h - 0.63 + 6 * blend(f),
    0.026,
    road,
    'Bypass',
  );
  ribbon(
    branch.start - 9,
    branch.end + 9,
    2,
    (f) => h - 0.63 + 5.8 * blend(f),
    (f) => h - 0.5 + 5.8 * blend(f),
    0.041,
    yellow,
    'Bypass edge',
  );
  for (const r of tr.ramps) {
    ribbon(
      r.s - r.length,
      r.s,
      1,
      r.lane - r.width / 2,
      r.lane + r.width / 2,
      (f) => 0.05 + r.height * f,
      std('#525c65', { roughness: 0.42, metalness: 0.56 }),
      'Ramp',
    );
    for (const side of [-1, 1]) {
      const edge = r.lane + (side * r.width) / 2;
      ribbon(
        r.s - r.length,
        r.s,
        1,
        edge - 0.11,
        edge + 0.11,
        (f) => 0.065 + r.height * f,
        glow,
        'Ramp trim',
      );
      for (let j = 1; j < 5; j++)
        byRoad(
          box,
          white,
          r.s - r.length + (r.length * j) / 5,
          r.lane + side * 0.55,
          (r.height * j) / 5 + 0.09,
          0.17,
          0.04,
          1.4,
          side * 0.75,
        );
    }
    byRoad(box, dark, r.s, r.lane, r.height * 0.48, r.width, r.height * 0.96, 0.2);
  }
  const skins = Array.from({ length: 4 }, (_, i) => {
    const t = tex(facade(i, night, rng));
    return std(night ? '#d7e4eb' : '#e2dcce', {
      map: t,
      metalness: 0.27,
      roughness: night ? 0.4 : 0.65,
      emissive: night ? '#cde3fb' : '#000000',
      emissiveMap: t,
      emissiveIntensity: night ? 0.66 : 0,
    });
  });
  const cap = std(night ? '#273548' : '#697780'),
    brick = std('#c2a890'),
    roof = std(theme === 'snow' ? '#cadde3' : '#a25746'),
    windows = basic(night ? '#97d1d9' : '#b4cbd2'),
    shop = std(night ? '#3a515e' : '#839099', { metalness: 0.35, roughness: 0.32 });
  const canopies = [std('#b47053'), std('#487e85'), std('#775875')];
  const signs =
    theme === 'city'
      ? [
          ['夜行', '#09263d', '#49d9ed'],
          ['光速', '#133441', '#9ef8ee'],
          ['街道', '#b84647', '#ffdfae'],
          ['NEON 24', '#413d66', '#f3adff'],
          ['湾岸線', '#173550', '#9ae7ff'],
        ]
      : theme === 'future'
        ? [
            ['NOVA', '#312343', '#eaa9ff'],
            ['NEXUS', '#174452', '#68e0e5'],
            ['ORBIT', '#4b253d', '#f4a5d1'],
            ['SECTOR 8', '#1e3346', '#b4e7ff'],
          ]
        : [
            ['METRO', '#263e54', '#c4ebff'],
            ['EAST SIDE', '#4e4336', '#ffda98'],
            ['EXPRESS', '#324653', '#d9edf5'],
            ['MIDTOWN', '#48353a', '#ffb8aa'],
          ];
  const signM = (name, bg, fg, vert = false) =>
    basic('#ffffff', { map: tex(signTexture(name, bg, fg, vert)), side: THREE.DoubleSide });
  const signMats = signs.map(([w, b, f], i) => signM(w, b, f, theme === 'city' && i < 3));
  function building(s, lane, w, height, depth, style, details) {
    const side = Math.sign(lane),
      face = lane - side * (w / 2 + 0.15);
    byRoad(box, skins[style % 4], s, lane, height / 2 - 0.12, w, height, depth);
    byRoad(box, cap, s, lane, height - 0.1, w + 0.35, 0.7, depth + 0.25);
    if (height > 28 && style % 3 !== 1)
      byRoad(box, metal, s + depth * 0.1, lane, height + 1, w * 0.38, 2, depth * 0.46);
    if (theme === 'future') {
      for (const end of [-1, 1])
        byRoad(
          box,
          style % 2 ? glow : warm,
          s + end * depth * 0.485,
          face,
          height * 0.52,
          0.16,
          height * 0.93,
          0.16,
        );
      if (style % 3 === 0) byRoad(cyl, metal, s, lane, height + 3, 0.2, 6, 0.2);
    }
    if (!details) return;
    byRoad(box, shop, s, face, 2.2, 0.28, 4.2, depth * 0.91);
    for (const j of [-1, 0, 1])
      byRoad(box, windows, s + j * depth * 0.27, face - side * 0.18, 2.25, 0.036, 2.2, depth * 0.22);
    byRoad(box, canopies[style % 3], s, face - side * 0.8, 4.25, 1.6, 0.32, depth * 0.93);
    const si = style % signMats.length,
      vert = theme === 'city' && si < 3,
      sw = vert ? 2.7 : 5.5,
      sh = vert ? 7.8 : 2.4;
    byRoad(box, dark, s - depth * 0.33, face - side * 1.5, 5.4 + sh / 2, sw + 0.13, sh + 0.16, 0.25);
    byRoad(
      plane,
      signMats[si],
      s - depth * 0.33 - 0.15,
      face - side * 1.5,
      5.4 + sh / 2,
      sw,
      sh,
      1,
      Math.PI,
    );
    if (night)
      byRoad(box, style % 2 ? glow : warm, s, face - side * 1.59, 4.19, 0.12, 0.1, depth * 0.81);
  }
  if (city || (theme === 'desert' && id !== 'desert')) {
    const stride = low ? 27 : 22;
    for (const side of [-1, 1])
      for (let s = 10; s < L; s += stride) {
        const f = s / L;
        if ((!city && (f < 0.44 || f > 0.78)) || (f > 0.5 && f < 0.57) || (f > 0.805 && f < 0.866))
          continue;
        const w = 10 + 7 * rng(),
          d = stride * (0.69 + rng() * 0.22),
          height = 12 + rng() * (theme === 'future' ? 52 : theme === 'metro' ? 47 : 35),
          lane = side * (h + w / 2 + 5 + rng() * 2);
        building(s, lane, w, height, d, Math.floor(rng() * 25), true);
        if (!low && rng() > 0.35)
          building(
            s + 7,
            side * (h + 31 + rng() * 12),
            16 + rng() * 11,
            30 + rng() * 62,
            22,
            Math.floor(rng() * 31),
            false,
          );
      }
    const count = low ? 34 : 74;
    for (let j = 0; j < count; j++) {
      const a = (TAU * j) / count,
        dist = (index >= 8 ? 520 : 290) + rng() * 100,
        x = 140 + Math.cos(a) * dist,
        z = 30 + Math.sin(a) * dist;
      const w = 12 + rng() * 22,
        d = 13 + rng() * 19,
        height = 30 + rng() * 83,
        h2 = height * (0.2 + rng() * 0.2);
      add(box, skins[j % 4], x, height * 0.5 - 8, z, w, height, d, a);
      if (j % 3 === 0) {
        add(box, skins[(j + 1) % 4], x, height + h2 * 0.5 - 8, z, w * 0.63, h2, d * 0.7, a);
        add(cyl, metal, x, height + h2, z, 0.32, 16, 0.32);
      }
    }
  }
  const vegetation = [
      std(p[9]),
      std(theme === 'snow' ? '#46696a' : '#517c58'),
      std(theme === 'snow' ? '#537a74' : '#6c9965'),
    ],
    trunk = std('#7e6851'),
    snow = std('#e8eff3'),
    rock = std(theme === 'snow' ? '#788a96' : '#828e82');
  const leafGeo = geo(
      surface(
        [0, 0, 0, -0.5, -0.1, 0.48, 0, 0.19, 0.44, 0.5, -0.1, 0.48, 0, -0.35, 1],
        [],
        [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3],
      ),
    ),
    leaf = std('#448558', { side: THREE.DoubleSide });
  function tree(s, lane, height, palm) {
    const v = Math.floor(rng() * 3),
      { x, y, z } = wp(s, lane);
    if (palm) {
      add(cyl, trunk, x, y + height * 0.46, z, height * 0.039, height * 0.94, height * 0.039);
      for (let j = 0; j < 7; j++)
        add(
          leafGeo,
          leaf,
          x,
          y + height * 0.93,
          z,
          height * 0.34,
          height * 0.48,
          height * 0.58,
          (j * TAU) / 7 + s,
        );
    } else {
      add(cyl, trunk, x, y + height * 0.22, z, height * 0.068, height * 0.44, height * 0.068);
      if (theme === 'snow' || theme === 'country') {
        add(cone, vegetation[v], x, y + height * 0.54, z, height * 0.51, height * 0.82, height * 0.51);
        add(
          cone,
          theme === 'snow' ? snow : vegetation[(v + 1) % 3],
          x,
          y + height * 0.79,
          z,
          height * 0.35,
          height * 0.54,
          height * 0.35,
        );
      } else
        add(
          rockShape,
          vegetation[v],
          x,
          y + height * 0.66,
          z,
          height * 0.67,
          height * 0.67,
          height * 0.67,
        );
    }
  }
  if (!city) {
    const c =
        theme === 'snow'
          ? ['#8298a7', '#9eafbc', '#bdcbd2']
          : theme === 'desert'
            ? ['#e0ad74', '#d19965', '#b6845f']
            : ['#78958a', '#7e9b93', '#8fa9a0'],
      mountains = c.map((v) => std(v, { flatShading: true }));
    for (let j = 0; j < 55; j++) {
      const a = (j * TAU) / 55,
        r = (index >= 8 ? 620 : 340) + rng() * 220,
        ht =
          (theme === 'snow' ? 76 : theme === 'desert' ? 26 : 45) + rng() * (theme === 'snow' ? 150 : 58),
        w = 100 + rng() * 145,
        x = 140 + Math.cos(a) * r,
        z = 30 + Math.sin(a) * r;
      add(cone, mountains[j % 3], x, ht * 0.45 - 18, z, w, ht, w * (0.7 + rng() * 0.4), a);
      if (theme === 'snow') add(cone, snow, x, ht * 0.78 - 18, z, w * 0.35, ht * 0.35, w * 0.35, a);
    }
    for (const side of [-1, 1])
      for (let s = 2; s < L; s += low ? 19 : 13) {
        const f = s / L,
          lane = side * (h + 4 + rng() * 20);
        if ((f > 0.5 && f < 0.58) || (f > 0.805 && f < 0.866)) continue;
        if (
          ((theme === 'tropic' || theme === 'shore') && side > 0 && f > 0.1 && f < 0.63) ||
          (theme === 'desert' && rng() < 0.8)
        )
          continue;
        if ((theme === 'snow' || theme === 'shore') && rng() > 0.77)
          byRoad(rockShape, rock, s, lane, 1.2, 3 + rng() * 4, 2.7, 3.5);
        tree(s, lane, 4 + rng() * 8, theme === 'tropic' || theme === 'desert');
      }
    if (['country', 'tropic', 'shore'].includes(theme))
      for (let j = 0; j < 17; j++) {
        const s = (0.1 + j * 0.041) * L,
          lane = (j % 3 ? 1 : -1) * (h + 16 + rng() * 10);
        if (theme !== 'country' && lane > 0 && s < 0.6 * L) continue;
        const w = 5 + rng() * 3;
        byRoad(box, brick, s, lane, 2.1, w, 4.4, 7);
        byRoad(pyramid, roof, s, lane, 5.2, w * 1.55, 3, 10.7, Math.PI / 4);
        byRoad(box, shop, s, lane - Math.sign(lane) * (w * 0.5 + 0.02), 1.6, 0.05, 2.9, 1.5);
      }
    if (theme === 'shore' || theme === 'tropic') {
      const sea = mesh(
        geo(new THREE.PlaneGeometry(1700, 1700)),
        std(theme === 'tropic' ? '#35a7b0' : '#526e7a', { metalness: 0.44, roughness: 0.3 }),
        'Sea',
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(420, -5.4, 28);
      for (let j = 0; j < 90; j++) {
        const q = wp(rng() * L, h + 38 + rng() * 145);
        add(box, white, q.x, -5.36, q.z, 1.5 + rng() * 5, 0.025, 0.09 + rng() * 0.12, q.heading);
      }
    }
    if (theme === 'shore') {
      const s = 0.39 * L,
        l = h + 31;
      byRoad(cyl, white, s, l, 9, 3.5, 18, 3.5);
      byRoad(cyl, red, s, l, 13, 3.52, 2.7, 3.52);
      byRoad(cyl, dark, s, l, 18.4, 4.2, 0.8, 4.2);
      byRoad(cyl, warm, s, l, 19.6, 2.6, 2, 2.6);
      byRoad(cone, red, s, l, 21.3, 4.6, 1.8, 4.6);
    }
  }
  for (const side of [-1, 1])
    for (let s = 0; s < L; s += 7.8) {
      if (side === 1 && s > branch.start - 10 && s < branch.end + 10) continue;
      const edge = side * (h + 0.55);
      if (city || theme === 'desert') {
        byRoad(box, rail, s, edge, 0.36, 0.56, 0.72, 7.55);
        if (night && Math.floor(s / 7.8) % 3 === 0)
          byRoad(box, glow, s, edge - side * 0.295, 0.48, 0.07, 0.1, 2.6);
      } else {
        byRoad(box, metal, s, edge, 0.74, 0.16, 0.22, 7.8);
        byRoad(box, dark, s, edge, 0.43, 0.17, 0.85, 0.19);
      }
    }
  const lampPoints = [];
  for (let s = 11, j = 0; s < L; s += city ? 29 : 46, j++) {
    if (s / L > 0.8 && s / L < 0.87) continue;
    const side = j % 2 ? 1 : -1,
      lane = side * (h + 1.7);
    byRoad(cyl, metal, s, lane, 3.5, 0.19, 7, 0.19);
    byRoad(box, metal, s, lane - side * 1.1, 6.94, 2.3, 0.15, 0.17);
    byRoad(box, dark, s, lane - side * 2.15, 6.87, 0.57, 0.2, 1.26);
    byRoad(box, night ? glow : warm, s, lane - side * 2.15, 6.74, 0.46, 0.06, 1);
    lampPoints.push(wp(s, lane - side * 2.15, 6.55));
  }
  // A circuit-specific landmark sits over the bridge, clear of the racing surface.
  const gate = L * 0.54,
    gateSign = signM(landmark, '#192630', accent),
    trim = basic(accent);
  for (const side of [-1, 1]) {
    byRoad(box, dark, gate, side * (h + 2), 4.1, 1, 8.2, 1.15);
    byRoad(box, trim, gate - 0.59, side * (h + 2), 4.7, 0.14, 6.1, 0.09);
  }
  byRoad(box, dark, gate, 0, 8.05, width + 5, 1.65, 1.2);
  byRoad(box, trim, gate - 0.63, 0, 8.8, width + 4, 0.12, 0.08);
  byRoad(plane, gateSign, gate - 0.62, 0, 8.03, 7.6, 1.35, 1, Math.PI);

  const finish = signM('VELOCITY  X', '#13202d', '#ffb071'),
    bypass = signM('BYPASS', '#174341', '#f1e6be');
  for (const side of [-1, 1]) byRoad(box, dark, 0, side * (h + 0.9), 3.65, 0.7, 7.3, 0.75);
  byRoad(box, dark, 0, 0, 7.15, width + 2.5, 1.55, 1);
  byRoad(plane, finish, -0.52, 0, 7.19, 8.2, 1.26, 1, Math.PI);
  byRoad(plane, finish, 0.52, 0, 7.19, 8.2, 1.26, 1);
  for (const side of [-1, 1]) byRoad(box, glow, 0, side * width * 0.36, 7.1, 4, 0.1, 1.03);
  for (let j = 0; j < 22; j++)
    for (let k = 0; k < 2; k++)
      if ((j + k) % 2 === 0)
        byRoad(box, white, k * 0.65, -h + ((j + 0.5) * width) / 22, 0.05, width / 22, 0.02, 0.65);
  byRoad(box, metal, branch.start - 9, h + 1.25, 2.4, 0.23, 4.8, 0.23);
  byRoad(plane, bypass, branch.start - 9.15, h + 0.5, 4.2, 3.2, 1, 1, Math.PI);
  const b0 = L * 0.5,
    b1 = L * 0.57,
    beamMat = std(theme === 'metro' ? '#985e4d' : theme === 'future' ? '#6f638e' : '#647f89', {
      metalness: 0.55,
    });
  ribbon(b0, b1, 3, -h - 1.5, h + 1.5, -0.22, dark, 'Bridge deck');
  for (const s of [b0, b1]) {
    for (const side of [-1, 1]) byRoad(box, beamMat, s, side * (h + 1.55), 6, 0.85, 12, 1.2);
    byRoad(box, beamMat, s, 0, 10.5, width + 3.9, 0.56, 0.9);
  }
  for (const side of [-1, 1])
    for (let j = 1; j < 7; j++) {
      const f = j / 7;
      beam(
        wp(f < 0.5 ? b0 : b1, side * (h + 1.55), 11.7),
        wp(lerp(b0, b1, f), side * (h + 0.72), 0.95),
        0.11,
        metal,
      );
    }
  const t0 = L * 0.805,
    t1 = L * 0.866,
    wall = std(night ? '#3b485c' : '#747c80');
  ribbon(
    t0,
    t1,
    3,
    -h - 1.6,
    h + 1.6,
    6.7,
    std(night ? '#293544' : '#768187', { side: THREE.DoubleSide }),
    'Tunnel roof',
  );
  for (let s = t0; s < t1; s += 3.5) {
    for (const side of [-1, 1]) byRoad(box, wall, s, side * (h + 0.9), 3.3, 0.65, 6.6, 3.8);
    if (Math.floor((s - t0) / 3.5) % 3 === 0)
      for (const side of [-1, 1]) byRoad(box, glow, s, side * h * 0.7, 6.55, 2.1, 0.1, 0.28);
  }
  for (const s of [t0, t1]) {
    byRoad(box, dark, s, 0, 6.8, width + 3.3, 0.8, 1.5);
    for (const side of [-1, 1]) {
      byRoad(box, dark, s, side * (h + 0.72), 3.3, 0.95, 6.65, 1.35);
      byRoad(box, yellow, s - 0.73, side * (h + 0.62), 2.4, 0.19, 3.8, 0.06);
    }
  }
  for (const ob of tr.obstacles) {
    const q = wp(ob.s, ob.lane),
      obj = new THREE.Group();
    obj.position.set(q.x, q.y, q.z);
    obj.rotation.y = q.heading;
    root.add(obj);
    const part = (g, m, lift, sx, sy, sz) => {
      const v = new THREE.Mesh(g, m);
      v.position.y = lift;
      v.scale.set(sx, sy, sz);
      obj.add(v);
    };
    if (ob.kind === 'barrel') {
      part(cyl, red, 0.62, 0.82, 1.24, 0.82);
      part(cyl, white, 0.78, 0.84, 0.24, 0.84);
      part(cyl, dark, 0.08, 0.87, 0.12, 0.87);
    } else {
      part(box, dark, 0.065, 0.82, 0.13, 0.82);
      part(cone, red, 0.54, 0.68, 1, 0.68);
      part(cyl, white, 0.51, 0.38, 0.13, 0.38);
    }
    ob.break = () => {
      ob.broken = true;
      obj.visible = false;
      return { strength: ob.kind === 'barrel' ? 0.11 : 0.045 };
    };
  }
  if (wet && night && !low) {
    const shimmer = ['#44bfd9', '#ff9978', '#ad80de'].map((c) =>
      basic(c, { transparent: true, opacity: 0.12, depthWrite: false }),
    );
    for (let j = 0; j < 150; j++)
      byRoad(
        box,
        shimmer[j % 3],
        rng() * L,
        (rng() > 0.5 ? 1 : -1) * h * (0.54 + rng() * 0.43),
        0.042,
        0.06 + rng() * 0.23,
        0.004,
        2 + rng() * 5,
      );
  }
  let flyer = null;
  if (theme === 'metro' || theme === 'future') {
    flyer = new THREE.Group();
    const shell = new THREE.Mesh(box, metal),
      lamp = new THREE.Mesh(box, glow);
    shell.scale.set(2.7, 0.62, 5);
    lamp.position.set(0, -0.2, -2.52);
    lamp.scale.set(2, 0.21, 0.1);
    flyer.add(shell, lamp);
    root.add(flyer);
  }
  const hubs = worldTour(tr, {
    byRoad,
    wp,
    add,
    beam,
    box,
    cyl,
    cone,
    pyramid,
    rockShape,
    white,
    warm,
    red,
    glow,
    metal,
    dark,
    trim,
    std,
    low,
  });
  const rotors = hubs.map((p) => {
    const rotor = new THREE.Group();
    rotor.position.set(p.x, p.y, p.z);
    root.add(rotor);
    for (let j = 0; j < 3; j++) {
      const a = (j * TAU) / 3,
        blade = new THREE.Mesh(cone, white);
      blade.scale.set(1.85, 17, 1.25);
      blade.position.set(-Math.sin(a) * 8.5, Math.cos(a) * 8.5, 0);
      blade.rotation.z = a;
      rotor.add(blade);
    }
    return rotor;
  });
  for (const [g, mats] of batches)
    for (const [m, entries] of mats) {
      const o = new THREE.InstancedMesh(g, m, entries.length);
      entries.forEach((v, i) => o.setMatrixAt(i, v));
      o.computeBoundingSphere();
      o.receiveShadow = true;
      o.castShadow = !low && entries.length < 360 && g !== box;
      root.add(o);
    }
  batches.clear();
  let rain = null;
  if (theme === 'city' || theme === 'shore') {
    const n = low ? 85 : 260,
      arr = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (rng() - 0.5) * 44,
        y = rng() * 19,
        z = (rng() - 0.5) * 44;
      arr.set([x, y, z, x - 0.05, y - 0.48, z + 0.06], i * 6);
    }
    const g = geo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    rain = new THREE.LineSegments(
      g,
      mat(
        new THREE.LineBasicMaterial({
          color: night ? '#92becd' : '#c7d7dd',
          transparent: true,
          opacity: night ? 0.22 : 0.31,
          depthWrite: false,
        }),
      ),
    );
    rain.frustumCulled = false;
    root.add(rain);
    rain.onBeforeRender = (_r, _s, cam) => {
      rain.position.set(cam.position.x, cam.position.y - 7, cam.position.z);
      rain.updateMatrixWorld(true);
    };
  }
  let lastX = Infinity,
    lastZ = Infinity;
  const streetLights =
    night && !low
      ? [new THREE.PointLight(p[8], 50, 26, 1.6), new THREE.PointLight('#ffc0a1', 50, 26, 1.6)]
      : [];
  streetLights.forEach((l) => root.add(l));
  sky.onBeforeRender = (_r, _s, cam) => {
    const { x, z } = cam.position;
    if (Math.abs(x - lastX) + Math.abs(z - lastZ) < 9) return;
    lastX = x;
    lastZ = z;
    sun.target.position.set(x, 3, z);
    sun.position.set(x + 65, sun.position.y, z - 75);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    if (streetLights.length) {
      let a,
        b,
        da = Infinity,
        db = Infinity;
      for (const q of lampPoints) {
        const d = (q.x - x) ** 2 + (q.z - z) ** 2;
        if (d < da) {
          b = a;
          db = da;
          a = q;
          da = d;
        } else if (d < db) {
          b = q;
          db = d;
        }
      }
      [a, b].forEach((q, i) => {
        if (q) {
          streetLights[i].position.set(q.x, q.y, q.z);
          streetLights[i].updateMatrixWorld();
        }
      });
    }
  };
  const uniforms = sky.material.uniforms;
  const start = [uniforms.top.value, uniforms.bottom.value, scene.fog.color, hemi.color, sun.color].map(
    (c) => c.clone(),
  );
  const end = (
    night
      ? ['#318be0', '#ffcd94', '#c7a992', '#ffe9c9', '#ffdeac']
      : ['#050d2d', '#532b60', '#222849', '#6883ca', '#aed2ff']
  ).map((c) => new THREE.Color(c));
  const dusk = new THREE.Color('#ff7a45');
  tr.update = (time, dt = 1 / 60) => {
    uniforms.clock.value = time;
    for (const rotor of rotors) rotor.rotation.z = time * 0.52;
    if (cycle) {
      const blend = 0.5 - 0.5 * Math.cos((time * TAU) / 150),
        day = night ? blend : 1 - blend;
      const twilight = Math.pow(4 * day * (1 - day), 4);
      [uniforms.top.value, uniforms.bottom.value, scene.fog.color, hemi.color, sun.color].forEach(
        (c, i) => c.copy(start[i]).lerp(end[i], blend),
      );
      uniforms.bottom.value.lerp(dusk, twilight * 0.63);
      uniforms.sun.value.copy(sun.color).lerp(dusk, twilight * 0.6);
      uniforms.alt.value = 0.035 + 0.53 * Math.abs(day - 0.5) * 2;
      uniforms.cloud.value = 0.055 + day * 0.28;
      sun.position.y = 38 + day * 97;
      sun.intensity = 1.4 + 1.22 * day;
      hemi.intensity = 1.35 + day * 0.58;
      scene.environmentIntensity = 0.56 + 0.5 * day;
      for (const l of streetLights) l.intensity = 50 * (1 - day);
      for (const m of skins) if (m.emissiveMap) m.emissiveIntensity = 0.66 * (1 - day);
    }
    if (rain) {
      const a = rain.geometry.attributes.position;
      for (let i = 0; i < a.count; i += 2) {
        let y = a.getY(i) - Math.min(dt, 0.1) * 13;
        if (y < 0) y += 19;
        a.setY(i, y);
        a.setY(i + 1, y - 0.48);
      }
      a.needsUpdate = true;
    }
    if (flyer) {
      const q = wp(time * 19 + 61, h + 8, 19.5 + 1.4 * Math.sin(time * 0.5));
      flyer.position.set(q.x, q.y, q.z);
      flyer.rotation.y = q.heading;
    }
  };
  tr.dispose = () => {
    scene.remove(root);
    root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of textures) t.dispose();
    sun.shadow.dispose();
    scene.background = prev.background;
    scene.environment = prev.environment;
    scene.fog = prev.fog;
  };
  return tr;
}
