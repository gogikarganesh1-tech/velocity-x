import * as THREE from '../vendor/three.module.js';

const templates = new Map();
const shared = new Map();
let loader;
const PAINTS = [
  '#ff581c',
  '#19bdcb',
  '#a6b5cd',
  '#a38aff',
  '#f9bf35',
  '#35bb89',
  '#ba4267',
  '#55769b',
  '#1fb3df',
  '#cddbef',
  '#9b65ee',
  '#ed8c43',
  '#dbef58',
  '#64dae9',
  '#bdedef',
];
const ALLOYS = ['#969a9e', '#35373c', '#ab8056'];
const finite = (value, alternative = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : alternative;
function asset(key, factory) {
  if (!shared.has(key)) shared.set(key, factory());
  return shared.get(key);
}
const box = () => asset('box', () => new THREE.BoxGeometry());
const cylinder = () => asset('cylinder', () => new THREE.CylinderGeometry(1, 1, 1, 16));
function fixed(name, color, metalness, roughness, light = false) {
  return asset('mat_' + name, () =>
    light
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, metalness, roughness }),
  );
}
function part(root, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  root.add(m);
  return m;
}
function profile(index) {
  // Compact closed loft for distant cars and the first frame before the GLB resolves.
  return asset('shell_' + index, () => {
    const t = Math.floor(index / 3);
    const rings = [
      [-2.0, 0.77, 0.54],
      [-1.72, 0.94, 0.68],
      [-1.32, 0.98, 0.76],
      [-0.65, 0.91, 0.64],
      [0.02, 0.85, 0.61],
      [0.83, 0.91, 0.66],
      [1.36, 0.95, 0.69],
      [1.78, 0.86, 0.53],
      [2.04, 0.75, 0.43],
    ];
    const pos = [],
      ids = [];
    for (const [z, w, h] of rings) {
      for (const [x, y] of [
        [-0.82, 0.22],
        [-1, 0.5],
        [-0.88, 0.87],
        [-0.48, 1],
        [0, 0.96],
        [0.48, 1],
        [0.88, 0.87],
        [1, 0.5],
        [0.82, 0.22],
        [0, 0.12],
      ])
        pos.push(x * w * (1 + t * 0.018), 0.13 + y * (h - 0.08), z * (1 + t * 0.019));
    }
    const n = 10;
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n),
          c = b + n,
          d = a + n;
        ids.push(a, c, b, a, d, c);
      }
    for (let i = 1; i < n - 1; i++) {
      ids.push(0, i, i + 1);
      const k = (rings.length - 1) * n;
      ids.push(k, k + i + 1, k + i);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(ids);
    geo.computeVertexNormals();
    return geo;
  });
}
function cabin(index) {
  return asset('cabin_' + index, () => {
    const pos = [],
      ix = [],
      level = Math.floor(index / 3),
      z = (index % 3) * 0.05;
    for (const [p, w, y] of [
      [-1.35, 0.74, 0.65],
      [-0.66, 0.53, 1.23 - level * 0.03],
      [-0.04, 0.49, 1.25 - level * 0.03],
      [0.89, 0.72, 0.66],
    ]) {
      for (const [side, h] of [
        [-1, 0.63],
        [-w / 0.77, y],
        [w / 0.77, y],
        [1, 0.63],
      ])
        pos.push(side * 0.77, h, p + z);
    }
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const a = j * 4 + i;
        ix.push(a, a + 5, a + 1, a, a + 4, a + 5);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  });
}
function lowMesh(index, paint, rim, tail) {
  const g = new THREE.Group(),
    dark = fixed('carbon', '#242a32', 0.28, 0.59),
    tire = fixed('tire', '#121820', 0.05, 0.91),
    glass = fixed('glass', '#42596d', 0.48, 0.18);
  glass.side = THREE.DoubleSide;
  part(g, profile(index), paint, 0, 0, 0);
  part(g, cabin(index), glass, 0, 0, 0);
  const wheelGroups = [];
  for (const side of [-1, 1]) {
    for (const z of [-1.31, 1.29]) {
      const wheel = new THREE.Group();
      wheel.position.set(side * (0.865 + Math.floor(index / 3) * 0.014), 0.335, z);
      g.add(wheel);
      const ax = new THREE.Group();
      wheel.add(ax);
      ax.rotation.z = Math.PI / 2;
      part(ax, cylinder(), tire, 0, 0, 0, 0.335, 0.235, 0.335);
      part(ax, cylinder(), rim, 0, -side * 0.121, 0, 0.23, 0.012, 0.23);
      wheelGroups.push(wheel);
    }
    const f = part(
      g,
      box(),
      fixed('head', '#d0f7ff', 0, 0, true),
      side * 0.55,
      0.487,
      2.033,
      0.37,
      0.047,
      0.047,
    );
    f.rotation.z = -side * 0.14;
    part(g, box(), tail, side * 0.49, 0.481, -2.02, 0.49, 0.046, 0.04);
    part(g, box(), dark, side * 0.86, 0.215, 0, 0.13, 0.07, 1.8);
  }
  part(g, box(), dark, 0, 0.251, -2.005, 1.66, 0.144, 0.13);
  part(g, box(), dark, 0, 0.233, 2.012, 1.52, 0.077, 0.15);
  const wing = new THREE.Group();
  part(wing, box(), dark, 0, 0.834, -1.69, 1.78, 0.056, 0.205);
  for (const s of [-1, 1]) part(wing, box(), dark, s * 0.52, 0.754, -1.69, 0.064, 0.15, 0.08);
  g.add(wing);
  return { g, wing, wheelGroups };
}
// Detail lives on the cached near model and shares geometry across the fleet.
function addCockpit(model, index) {
  const cabin = new THREE.Group();
  cabin.name = 'cockpit_detail';
  const trim = fixed('cabin', '#282b33', 0.12, 0.73);
  const leather = fixed('leather', '#464750', 0.04, 0.82);
  const screen = fixed('display', '#89d7ec', 0, 0, true);
  const seat = asset('seat', () => new THREE.CapsuleGeometry(0.19, 0.13, 4, 12));
  const steering = asset('steering', () => new THREE.TorusGeometry(0.105, 0.014, 8, 24));
  const offset = ((index % 3) - 1) * 0.095 + Math.floor(index / 3) * 0.025;
  for (const x of [-0.28, 0.28]) {
    part(cabin, box(), leather, x, 0.695, -0.24 + offset, 0.35, 0.07, 0.39);
    const back = part(cabin, seat, leather, x, 0.81, -0.39 + offset, 0.9, 0.63, 0.24);
    back.rotation.x = -0.23;
    part(cabin, box(), trim, x, 0.978, -0.44 + offset, 0.19, 0.108, 0.12);
  }
  part(cabin, box(), trim, 0, 0.82, 0.31 + offset, 1.07, 0.11, 0.22);
  part(cabin, box(), leather, 0, 0.747, -0.033 + offset, 0.15, 0.1, 0.61);
  part(cabin, steering, trim, -0.28, 0.86, 0.14 + offset).rotation.x = 0.22;
  part(cabin, box(), trim, -0.28, 0.86, 0.14 + offset, 0.19, 0.026, 0.021);
  part(cabin, box(), screen, -0.28, 0.895, 0.285 + offset, 0.14, 0.03, 0.012);
  // Fluted console, leather bolsters, illuminated vents and a passenger display.
  const alloy = fixed('satin-trim', '#929ca4', 0.85, 0.25);
  const dark = fixed('display-black', '#060a0c', 0.12, 0.21);
  part(cabin, box(), dark, 0.022, 0.846, 0.182 + offset, 0.203, 0.154, 0.019);
  for (let i = 0; i < 4; i++)
    part(
      cabin,
      box(),
      screen,
      -0.04 + 0.034 * i,
      0.83 + 0.011 * i,
      0.17 + offset,
      0.02,
      0.028 + i * 0.014,
      0.003,
    );
  for (const d of [-1, 1]) {
    part(cabin, box(), alloy, d * 0.084, 0.799, -0.05 + offset, 0.008, 0.008, 0.378);
    for (let i = 0; i < 3; i++)
      part(cabin, box(), dark, d * 0.43, 0.802 + i * 0.012, 0.19 + offset, 0.115, 0.006, 0.015);
    for (const e of [-1, 1])
      part(cabin, box(), trim, d * 0.28 + e * 0.149, 0.766, -0.23 + offset, 0.059, 0.083, 0.33);
  }
  part(cabin, cylinder(), alloy, 0, 0.819, -0.014 + offset, 0.029, 0.063, 0.029);
  model.add(cabin);
}

function contactShadow() {
  const texture = asset('contact-shadow-texture', () => {
    const size = 32,
      pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const radius = Math.hypot(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1);
        pixels[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0, 1 - radius * radius) ** 2);
      }
    const map = new THREE.DataTexture(pixels, size, size);
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  });
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: 0.73,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shadow = new THREE.Mesh(
    asset('shadow-plane', () => new THREE.PlaneGeometry(2.9, 5.2)),
    material,
  );
  shadow.name = 'contact_shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  return shadow;
}

// Some web servers send .gz with Content-Encoding and the browser decodes it first.
export async function readCar(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error('Vehicle unavailable');
  const data = await response.arrayBuffer();
  if (new DataView(data).getUint32(0, true) === 0x46546c67) return data;
  return new Response(
    new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
}
async function template(index) {
  if (!templates.has(index)) {
    const path = './assets/models/vx-' + String(index + 1).padStart(2, '0') + '.vxz';
    const promise = (async () => {
      loader ||= import('../vendor/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader());
      const gltf = await loader;
      const data = window.VX_PACK ? await window.VX_PACK.read(path) : await readCar(path);
      const model = (await gltf.parseAsync(data, '')).scene;
      addCockpit(model, index);
      return model;
    })();
    templates.set(index, promise);
    promise.catch(() => templates.delete(index));
  }
  return templates.get(index);
}
function legitimateColor(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}
function carbon() {
  return asset('weave', () => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#1d2029',
      metalness: 0.53,
      roughness: 0.39,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 weavePos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nweavePos=position;',
        );
      shader.fragmentShader =
        'varying vec3 weavePos;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    vec2 fiber=vec2(weavePos.x+weavePos.z,weavePos.y-weavePos.z)*245.;
    float atten=1.-smoothstep(.4,2.,length(fwidth(fiber)));
    diffuseColor.rgb*=1.+atten*.36*sin(fiber.x+fiber.y)*sin(fiber.x-fiber.y);`,
        );
    };
    return mat;
  });
}
function lighting(state, high) {
  const L = 2.272 + 0.029 * Math.floor(state.index / 3) - 0.05 * (state.index % 3);
  state.indicators = [];
  for (const side of [-1, 1]) {
    const m = new THREE.MeshBasicMaterial({ color: '#151014' });
    state.indicators.push(m);
    part(high, box(), m, side * 0.724, 0.532, -L - 0.055, 0.114, 0.018, 0.015);
    if (state.kit === 2) part(high, box(), carbon(), side * 0.886, 0.192, -L + 0.116, 0.018, 0.135, 0.3);
  }
  if (state.special) {
    const wing = high.getObjectByName('wing');
    wing.scale.set(1.034, 1.045, 1);
    part(wing, box(), carbon(), 0, 0.9, -1.77, 1.85, 0.018, 0.19);
  }
}
function finishCar(high, state, spec, setup) {
  const i = state.index;
  const L =
    2.272 +
    0.029 * Math.floor(i / 3) -
    0.05 * (i % 3) +
    (spec.category === 'Muscle' ? 0.104 : spec.category === 'Electric' ? -0.055 : 0);
  if (setup.spoiler === 2) {
    const w = high.getObjectByName('wing');
    part(w, box(), carbon(), 0, 1.074, -1.79, 2.03, 0.047, 0.28);
    for (const d of [-1, 1]) {
      part(w, box(), carbon(), d * 0.61, 0.96, -1.76, 0.035, 0.24, 0.15);
      part(w, box(), carbon(), d * 1.01, 1.069, -1.79, 0.026, 0.19, 0.398);
    }
  }
  if (setup.bodyKit === 3) {
    for (const d of [-1, 1]) {
      part(high, box(), carbon(), d * 0.959, 0.158, 0, 0.143, 0.058, 2.12);
      for (let j = 1; j <= 3; j++)
        part(high, box(), carbon(), d * 0.134 * j, 0.193, -L - 0.05, 0.022, 0.135, 0.28);
      part(high, box(), carbon(), d * 0.894, 0.212, L - 0.38, 0.112, 0.034, 0.49).rotation.x = -0.15;
    }
  }
  if (setup.rimStyle) {
    const ring = asset('rim-lip', () => new THREE.TorusGeometry(0.221, 0.008, 6, 36));
    for (const node of state.spins) {
      const d = node.name.endsWith('L') ? 1 : -1;
      const face = part(
        node,
        cylinder(),
        setup.rimStyle === 2 ? carbon() : state.rim,
        d * 0.151,
        0,
        0,
        1,
        1,
        1,
      );
      const r = setup.rimStyle === 2 ? 0.206 : 0.063;
      face.scale.set(r, 0.012, r);
      face.rotation.z = Math.PI / 2;
      part(node, ring, state.rim, d * 0.137, 0, 0).rotation.y = Math.PI / 2;
      part(
        node,
        cylinder(),
        fixed('locknut', '#e43a26', 0.8, 0.22),
        d * 0.164,
        0,
        0,
        0.033,
        0.016,
        0.033,
      ).rotation.z = Math.PI / 2;
    }
  }
  const cv = document.createElement('canvas');
  cv.width = 384;
  cv.height = 90;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, 384, 90);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#94969a';
  ctx.strokeRect(3, 3, 378, 84);
  ctx.fillStyle = '#f22836';
  ctx.fillRect(8, 7, 20, 76);
  ctx.textAlign = 'center';
  ctx.font = '800 62px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(setup.plate || 'VX  06', 200, 68, 324);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  state.plate = new THREE.MeshBasicMaterial({ map });
  const plate = part(
    high,
    asset('plate5', () => new THREE.PlaneGeometry(0.503, 0.113)),
    state.plate,
    0,
    0.417,
    -L - 0.138,
  );
  plate.rotation.y = Math.PI;
  plate.castShadow = false;
  const black = fixed('tungsten', '#18181c', 0.71, 0.32);
  const finish = fixed(
    'pipes' + setup.pipe,
    ['#777983', '#171b22', '#c48648'][setup.pipe || 0],
    0.86,
    0.28,
  );
  const ring = asset('lip5', () => new THREE.TorusGeometry(0.06, 0.009, 6, 28));
  for (const d of [-1, 1]) {
    if (spec.category !== 'Electric') {
      for (const x of [0.59, 0.738])
        part(high, ring, finish, d * x, 0.283, -L + 0.111 * (x / 0.88) ** 2 - 0.14);
    }
    if (setup.bodyKit === 2) {
      part(high, box(), black, d * 0.925, 0.124, 0.04, 0.136, 0.042, 1.93);
      part(high, box(), black, d * 0.776, 0.144, L - 0.035, 0.37, 0.032, 0.18);
    }
  }
}
function addExhaust(group) {
  const flame = asset('flame', () => new THREE.ConeGeometry(0.074, 0.83, 10));
  const bloom = fixed('flame', '#57d8ff', 0, 0, true),
    hot = fixed('core', '#ecf8ff', 0, 0, true);
  const fire = new THREE.Group();
  for (const x of [-0.736, -0.59, 0.59, 0.736]) {
    const outer = part(fire, flame, bloom, x, 0.28, -2.61, 1, 1, 1);
    outer.rotation.x = -Math.PI / 2;
    outer.castShadow = false;
    const core = part(fire, flame, hot, x, 0.28, -2.46, 0.65, 0.58, 0.65);
    core.rotation.x = -Math.PI / 2;
    core.castShadow = false;
  }
  fire.visible = false;
  group.add(fire);
  return fire;
}
/**
 * Returns a renderable metre-scale car synchronously. World-forward is local +Z.
 * The near model loads once per model index; geometry and neutral materials are shared.
 */
export function makeCar(spec = {}, custom = {}) {
  const index = Math.max(0, Math.min(24, Math.floor(finite(spec.modelIndex)))),
    group = new THREE.Group();
  const hex = legitimateColor(custom.paint, legitimateColor(spec.color, PAINTS[index])),
    rimHex = ALLOYS[Math.max(0, Math.min(2, Math.floor(finite(custom.wheels))))];
  const finish = Math.floor(index / 3);
  const paint = new THREE.MeshPhysicalMaterial({
    color: hex,
    metalness: 0.585 + finish * 0.022,
    roughness: 0.205,
    clearcoat: 1,
    clearcoatRoughness: 0.104,
    envMapIntensity: 1.03,
    side: THREE.DoubleSide,
  });
  const glazing = new THREE.MeshPhysicalMaterial({
    color: '#0d1420',
    metalness: 0.56,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.65,
    side: THREE.FrontSide,
    transparent: true,
    opacity: [0.81, 0.48, 0.96][custom.tint || 0],
    depthWrite: false,
  });
  const rim = new THREE.MeshStandardMaterial({
    color: rimHex,
    metalness: 0.84,
    roughness: 0.29,
    side: THREE.DoubleSide,
  });
  const tail = new THREE.MeshStandardMaterial({
    color: '#5f1023',
    emissive: '#ff193a',
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const cabin = new THREE.MeshStandardMaterial({
    color: ['#1d2026', '#a41834', '#bf8b5a'][custom.interior || 0],
    roughness: 0.69,
  });
  const lamp = new THREE.MeshStandardMaterial({
    color: 0x9ddbff,
    emissive: 0xc7efff,
    emissiveIntensity: 3.2,
  });
  const rotor = new THREE.MeshStandardMaterial({
    color: 0x36353d,
    roughness: 0.53,
    metalness: 0.49,
    emissive: 0xff3206,
    emissiveIntensity: 0,
  });
  const surface = custom.finish || 0;
  if (surface === 1) {
    paint.roughness = 0.57;
    paint.metalness = 0.27;
    paint.clearcoat = 0.15;
  }
  if (surface === 2) {
    paint.roughness = 0.08;
    paint.metalness = 1;
    paint.envMapIntensity = 1.32;
  }
  if (surface === 4) {
    paint.sheen = 0.52;
    paint.sheenColor.set(hex);
    paint.roughness = 0.086;
    paint.metalness = 0.32;
  }
  if (surface === 3) {
    paint.iridescence = 1;
    paint.iridescenceIOR = 1.5;
    paint.iridescenceThicknessRange = [175, 510];
    paint.roughness = 0.19;
  }
  const coat = paint.clearcoat,
    rough = paint.roughness;
  const wear = { value: new THREE.Vector3() };
  if (custom.driver || custom.showroom || custom.stripe || custom.vinyl || custom.wrap) {
    paint.onBeforeCompile = (shader) => {
      shader.uniforms.wear = wear;
      shader.vertexShader =
        'varying vec3 localP;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
    localP=position;`,
        );
      shader.fragmentShader =
        'varying vec3 localP;uniform vec3 wear;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    ${custom.wrap === 1 ? 'float cutIce = smoothstep(.48,.51,fract(.44*localP.z+.58*abs(localP.x)-.3*localP.y)); diffuseColor.rgb=mix(vec3(.023,.079,.15),vec3(.57,.86,.92),cutIce); if(fract(.44*localP.z+.58*abs(localP.x)-.3*localP.y)<.053)diffuseColor.rgb=vec3(.029,.53,.87);' : custom.wrap === 2 ? 'float shiftLine=localP.z+.57*abs(localP.x)-.35*localP.y; diffuseColor.rgb=mix(vec3(.016,.012,.034),vec3(.99,.092,.008),smoothstep(-1.22,1.,shiftLine)); if(fract(shiftLine*1.34)<.13&&shiftLine<.38)diffuseColor.rgb=vec3(.99,.46,.036);' : ''}
    ${custom.stripe ? 'if(abs(abs(localP.x)-.142)<.065)diffuseColor.rgb=' + (custom.stripe === 1 ? 'vec3(.94)' : 'vec3(.006)') + ';' : ''}
    ${custom.vinyl === 1 ? 'if(abs(localP.x)>.71 && abs(localP.z)<1.2 && abs(localP.y-.36+.092*localP.z)<.048)diffuseColor.rgb=vec3(.88,.78,.5);' : custom.vinyl === 2 ? 'if(abs(localP.x)>.72 && abs(localP.z)<.72 && localP.y<.6 && fract(5.*localP.z+2.*localP.y)<.42)diffuseColor.rgb=vec3(.007);' : ''}
    vec2 p=vec2(localP.x+localP.z*.73,localP.y+.33*localP.z);
    vec2 uv=p*85.;
    float n=fract(sin(dot(floor(uv),vec2(15.4,83.2)))*43758.);
    float bead=length(fract(uv)-vec2(n,1.-n));
    float dirt=wear.y*(1.-smoothstep(.12,.71,localP.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.135,.052),dirt*(.32+.48*n));
    float scratch=abs(sin(315.*p.y+sin(4.*p.x)*6.));
    float cut=step(scratch,.12)*step(.55,abs(localP.x))*step(.63,fract(3.*p.x+n*.13));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.58,.61),cut*wear.x);
    totalEmissiveRadiance+=wear.z*vec3(.42,.6,.73)*step(.8,n)*(1.-smoothstep(.04,.17,bead));`,
        );
    };
  }
  const low = lowMesh(index, paint, rim, tail),
    lod = new THREE.LOD();
  lod.addLevel(low.g, 0);
  group.add(lod);
  const wing = custom.spoiler === undefined ? index >= 7 : Boolean(custom.spoiler);
  low.wing.visible = wing;
  const state = {
    special: !!spec.rounds,
    electric: spec.category === 'Electric',
    lamp,
    rotor,
    cabin,
    rough,
    coat,
    wear,
    heat: 0,
    legs: [],
    index,
    low,
    lod,
    paint,
    rim,
    glazing,
    tail,
    hex: new THREE.Color(hex),
    wing,
    kit: finite(custom.bodyKit),
    exhaust: addExhaust(group),
    axles: [],
    spins: [],
    doors: [],
    doorFrac: 0,
    wheelAngle: 0,
    damage: -1,
    closed: false,
    high: null,
  };
  if (!custom.ghost) {
    state.shadow = contactShadow();
    group.add(state.shadow);
  }
  if (custom.ghost) {
    state.ghostMaterial = new THREE.MeshBasicMaterial({
      color: '#d8a3ff',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    low.g.traverse((n) => {
      if (n.isMesh) {
        n.material = state.ghostMaterial;
        n.castShadow = false;
      }
    });
  }
  if (custom.neon) {
    const material = new THREE.MeshBasicMaterial({
      color: legitimateColor(custom.neon, '#33dfff'),
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const g = asset('underlight', () => new THREE.CircleGeometry(1, 28));
    const halo = part(group, g, material, 0, 0.039, 0, 0.99, 1.9, 1);
    halo.rotation.x = -Math.PI / 2;
    halo.castShadow = false;
    const strips = [];
    for (const s of [-1, 1])
      strips.push(part(group, box(), material, s * 0.9, 0.185, 0, 0.033, 0.027, 1.69));
    state.glow = material;
  }
  group.name = spec.name || 'Velocity X';
  group.userData.vehicle = state;
  // Callers can await readiness for photo mode or tests. Fallback stays usable on failure.
  group.userData.modelReady = template(index)
    .then((base) => {
      if (state.closed) return false;
      const high = base.clone(true);
      state.bonnet = high.getObjectByName('bonnet');
      state.boot = high.getObjectByName('boot');
      state.hatch = high.getObjectByName('wing');
      state.drop = (custom.height || 0) * 0.023;
      state.bay = high.getObjectByName('engine_bay');
      state.bay.visible = !!custom.showroom;
      paint.customProgramCacheKey = () =>
        'vx6paint' +
        (custom.wrap || 0) +
        (custom.vinyl || 0) +
        (custom.stripe || 0) +
        '_' +
        Boolean(custom.driver || custom.showroom);
      high.traverse((n) => {
        if (n.name.startsWith('door_')) state.doors.push(n);
        if (n.name.startsWith('spin_')) state.spins.push(n);
        if (n.name.startsWith('axle_')) state.legs.push({ node: n, y: n.position.y });
        if (n.name.startsWith('axle_F')) state.axles.push(n);
        if (n.name === 'wing') n.visible = state.wing;
        if (n.name === 'aero') n.visible = state.kit > 0;
        if (n.name === 'cockpit_detail' && state.ghostMaterial) n.visible = false;
        if (!n.isMesh) return;
        n.castShadow = !state.ghostMaterial;
        n.receiveShadow = !state.ghostMaterial;
        if (state.ghostMaterial) {
          n.material = state.ghostMaterial;
          return;
        }
        const customized = (mat) =>
          mat === fixed('leather', '#464750', 0.04, 0.82)
            ? cabin
            : mat.name === 'vx_lamp'
              ? lamp
              : mat.name === 'vx_rotor'
                ? rotor
                : mat.name === 'vx_carbon'
                  ? carbon()
                  : mat.name === 'vx_paint'
                    ? paint
                    : mat.name === 'vx_rim'
                      ? rim
                      : mat.name === 'vx_glass'
                        ? glazing
                        : mat.name === 'vx_tail'
                          ? tail
                          : mat;
        n.material = Array.isArray(n.material) ? n.material.map(customized) : customized(n.material);
        if (n.material === glazing) n.castShadow = false;
      });
      if (!state.ghostMaterial) {
        lighting(state, high);
        if (custom.driver || custom.showroom) finishCar(high, state, spec, custom);
      }
      state.high = high;
      state.damage = -1;
      // Keep near and distant representations in separate LOD slots.
      lod.remove(low.g);
      lod.levels.length = 0;
      lod.addLevel(high, 0);
      lod.addLevel(low.g, custom.showroom ? Infinity : custom.distance || 48, 0.1);
      return true;
    })
    .catch(() => false);
  return group;
}
export function updateCarVisual(group, telemetry = {}, dt = 1 / 60) {
  const s = group?.userData.vehicle;
  if (!s || s.closed) return;
  const elapsed = finite(telemetry.time),
    speed = finite(telemetry.speed);
  dt = Math.min(0.15, Math.max(0, finite(dt)));
  s.wheelAngle = (s.wheelAngle + (speed * dt) / 0.34) % (Math.PI * 2);
  for (const node of s.spins) node.rotation.x = s.wheelAngle;
  for (const node of s.axles) node.rotation.y = -finite(telemetry.steer) * 0.49;
  s.doorFrac += ((telemetry.doors ? 1 : 0) - s.doorFrac) * (1 - Math.exp(-4 * dt));
  for (const door of s.doors) door.rotation.x = 1.1 * s.doorFrac;
  const spring =
    speed > 1 ? Math.sin(elapsed * speed * 0.18) * 0.008 + Math.cos(elapsed * 13) * 0.003 : 0;
  const compression = finite(telemetry.impact) * 0.04;
  const damp = 1 - Math.exp(-5 * dt);
  if (s.bonnet) s.bonnet.rotation.x += (-1.06 * Number(!!telemetry.bonnet) - s.bonnet.rotation.x) * damp;
  if (s.boot) s.boot.rotation.x += (Number(!!telemetry.boot) * 1.08 - s.boot.rotation.x) * damp;
  if (s.hatch)
    s.hatch.position.y +=
      ((telemetry.boot
        ? 0.61
        : Math.min(0.19, Math.max(0, (speed - 23) * 0.006)) +
          (telemetry.brake && speed > 22 ? 0.07 : 0)) -
        s.hatch.position.y) *
      damp;
  s.lod.position.y = spring - compression - (s.drop || 0);
  s.lod.rotation.z +=
    (finite(telemetry.steer) * Math.min(0.047, Math.abs(speed) * 0.00065) - s.lod.rotation.z) *
    (1 - Math.exp(-5 * dt));
  // Keep tyre contact patches on the road while the sprung mass dives and rolls.
  const dive = Math.max(-0.022, Math.min(0.028, -finite(telemetry.accel) * 0.00087));
  s.lod.rotation.x += (dive - s.lod.rotation.x) * (1 - Math.exp(-8 * dt));
  for (const [i, { node, y }] of s.legs.entries()) {
    node.position.y =
      y +
      (telemetry.travel?.[i]?.y || 0) +
      (s.drop || 0) +
      compression -
      spring -
      node.position.x * s.lod.rotation.z +
      node.position.z * s.lod.rotation.x;
  }
  s.indicators?.forEach((mat, i) => {
    const on = finite(telemetry.steer) * (i ? -1 : 1) > 0.52 && elapsed % 0.62 < 0.32;
    mat.color.setHex(on ? 0xff9900 : 0x2e1611);
    if (on) mat.color.multiplyScalar(3);
  });
  const damage = Math.min(1, Math.max(0, finite(telemetry.damage)));
  if (Math.abs(damage - s.damage) > 0.015) {
    s.damage = damage;
    if (s.hatch) s.hatch.rotation.z = damage * damage * 0.09;
    s.paint.color.copy(s.hex).multiplyScalar(1 - damage * 0.42);
    s.paint.roughness = s.rough + 0.35 * damage;
    s.paint.clearcoat = s.coat * (1 - 0.76 * damage);
    if (s.high) {
      const body = s.high.getObjectByName('coachwork');
      if (body) {
        body.scale.z = 1 - damage * 0.035;
        body.rotation.z = damage * 0.007;
      }
    }
  }
  if (s.shadow) {
    const height = Math.max(0, finite(telemetry.height));
    s.shadow.position.y = 0.012 - height;
    s.shadow.material.opacity = 0.73 / (1 + height * 1.5);
  }
  s.tail.emissiveIntensity = telemetry.brake ? 6 : 1.45;
  s.lamp.emissiveIntensity =
    telemetry.lights === false ? 0 : (1.9 + 2.1 * (telemetry.darkness ?? 0.6)) * (1 - 0.6 * damage);
  s.lamp.color.setHex(telemetry.lights === false ? 0x253241 : 0xb8f5ff);
  s.heat = THREE.MathUtils.clamp(s.heat + dt * (telemetry.brake && speed > 12 ? 0.91 : -0.35), 0, 1);
  s.rotor.emissiveIntensity = s.heat * 1.6;
  s.wear.value.x = damage;
  s.wear.value.y = telemetry.dust ? Math.min(1, s.wear.value.y + dt * speed * 0.0015) : 0;
  s.wear.value.z = telemetry.wet ? 1 : 0;
  s.exhaust.visible = !s.electric && Boolean(telemetry.boost);
  if (s.exhaust.visible) {
    const color =
      telemetry.boost === 'shockwave' ? 0xc23cff : telemetry.boost === 'perfect' ? 0xff9420 : 0x39c7ff;
    s.exhaust.children[0].material.color.setHex(color);
    const pulse = 0.97 + 0.12 * Math.sin(elapsed * 46);
    s.exhaust.scale.set(1, pulse, pulse);
    s.exhaust.position.z = -2.05 * (1 - pulse);
  }
}
export function disposeCar(group) {
  const s = group?.userData.vehicle;
  if (!s || s.closed) return;
  s.closed = true;
  group.removeFromParent();
  s.indicators?.forEach((m) => m.dispose());
  s.plate?.map.dispose();
  s.plate?.dispose();
  s.lamp.dispose();
  s.rotor.dispose();
  s.cabin.dispose();
  s.paint.dispose();
  s.rim.dispose();
  s.glazing.dispose();
  s.tail.dispose();
  s.shadow?.material.dispose();
  s.ghostMaterial?.dispose();
  s.glow?.dispose();
  group.clear();
}
