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
const ALLOYS = ['#c4cdd5', '#596774', '#bc9060'];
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

async function template(index) {
  if (!templates.has(index)) {
    const path = '../assets/models/vx-' + String(index + 1).padStart(2, '0') + '.glb';
    const promise = (async () => {
      loader ||= import('../vendor/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader());
      const model = (await (await loader).loadAsync(new URL(path, import.meta.url).href)).scene;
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
  const L = 2.02 + Math.floor(state.index / 3) * 0.045 + (state.index % 3) * 0.035;
  state.indicators = [];
  for (const side of [-1, 1]) {
    const signal = new THREE.MeshBasicMaterial({ color: '#ff9412' });
    state.indicators.push(signal);
    for (const [z, y] of [
      [-L * 1.029, 0.487],
      [L * 1.02, 0.467],
    ]) {
      const strip = part(high, box(), signal, 0.708 * side, y, z, 0.13, 0.02, 0.013);
      strip.castShadow = false;
    }
    if (state.kit === 2) {
      const fin = part(high, box(), carbon(), side * 0.836, 0.268, -L * 1.025, 0.046, 0.185, 0.34);
      fin.rotation.z = -side * 0.24;
      part(high, box(), state.paint, side * 0.928, 0.165, 0, 0.088, 0.055, 1.93);
    }
  }
  // Recessed centre grille and a slim painted surround connect the two intakes.
  const nose = asset('nose' + state.index, () => {
    const points = [],
      indices = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 16 - 1,
        x = 0.88 * u,
        edge = Math.abs(u) ** 4,
        z = L * (1.034 - 0.066 * edge);
      points.push(
        x,
        0.214 + 0.02 * edge,
        z,
        x,
        0.26 + 0.045 * edge,
        z + 0.004,
        x,
        0.423 + 0.069 * edge,
        z - 0.011,
        x,
        0.467 + 0.074 * edge,
        z - 0.018,
      );
      if (i)
        for (const j of [0, 2]) {
          const k = i * 4 + j;
          indices.push(k - 4, k, k + 1, k - 4, k + 1, k - 3);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
  part(high, nose, state.paint, 0, 0, 0);
  part(high, box(), carbon(), 0, 0.347, L * 1.015, 0.55, 0.165, 0.06);
  for (const side of [-1, 1]) {
    const fin = part(high, box(), state.paint, side * 0.271, 0.336, L * 1.023, 0.038, 0.19, 0.052);
    fin.rotation.z = side * 0.32;
  }
  if (state.special) {
    // A raised twin-plane wing, end plates and blade inserts for the career cars.
    const wing = high.getObjectByName('wing');
    if (wing) {
      wing.scale.set(1.12, 1.14, 1);
      for (const side of [-1, 1]) {
        part(wing, box(), state.paint, side * 0.907, 0.898, -L * 0.8, 0.01, 0.146, 0.332);
        part(high, box(), state.paint, side * 0.944, 0.275, -0.22, 0.074, 0.14, 0.52).rotation.x = -0.2;
      }
      part(wing, box(), carbon(), 0, 0.845, -L * 0.75, 1.76, 0.025, 0.22);
    }
  }
}
function addExhaust(group) {
  const flame = asset('flame', () => new THREE.ConeGeometry(0.1, 0.75, 8));
  const bloom = fixed('flame', '#57d8ff', 0, 0, true),
    hot = fixed('core', '#ecf8ff', 0, 0, true);
  const fire = new THREE.Group();
  for (const x of [-0.56, 0.56]) {
    const outer = part(fire, flame, bloom, x, 0.27, -2.35, 1, 1, 1);
    outer.rotation.x = -Math.PI / 2;
    outer.castShadow = false;
    const core = part(fire, flame, hot, x, 0.27, -2.22, 0.65, 0.58, 0.65);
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
  const index = Math.max(0, Math.min(14, Math.floor(finite(spec.modelIndex)))),
    group = new THREE.Group();
  const hex = legitimateColor(custom.paint, legitimateColor(spec.color, PAINTS[index])),
    rimHex = ALLOYS[Math.max(0, Math.min(2, Math.floor(finite(custom.wheels))))];
  const finish = Math.floor(index / 3);
  const paint = new THREE.MeshPhysicalMaterial({
    color: hex,
    metalness: 0.44 + finish * 0.055,
    roughness: 0.23,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });
  const glazing = new THREE.MeshPhysicalMaterial({
    color: '#507089',
    metalness: 0.3,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
    side: THREE.FrontSide,
    transparent: true,
    opacity: 0.69,
    depthWrite: false,
  });
  const rim = new THREE.MeshStandardMaterial({
    color: rimHex,
    metalness: 0.73,
    roughness: 0.29,
    side: THREE.DoubleSide,
  });
  const tail = new THREE.MeshStandardMaterial({
    color: '#5f1023',
    emissive: '#ff193a',
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const low = lowMesh(index, paint, rim, tail),
    lod = new THREE.LOD();
  lod.addLevel(low.g, 0);
  group.add(lod);
  const wing = custom.spoiler === undefined ? index >= 7 : Boolean(custom.spoiler);
  low.wing.visible = wing;
  const state = {
    special: !!spec.rounds,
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
          mat.name === 'vx_carbon'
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
      if (!state.ghostMaterial) lighting(state, high);
      state.high = high;
      state.damage = -1;
      // Keep near and distant representations in separate LOD slots.
      lod.remove(low.g);
      lod.levels.length = 0;
      lod.addLevel(high, 0);
      lod.addLevel(low.g, custom.showroom ? Infinity : 48);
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
  s.lod.position.y = spring;
  s.lod.rotation.z +=
    (finite(telemetry.steer) * Math.min(0.047, Math.abs(speed) * 0.00065) - s.lod.rotation.z) *
    (1 - Math.exp(-5 * dt));
  // Keep tyre contact patches on the road while the sprung mass dives and rolls.
  const dive = Math.max(-0.022, Math.min(0.028, -finite(telemetry.accel) * 0.00087));
  s.lod.rotation.x += (dive - s.lod.rotation.x) * (1 - Math.exp(-8 * dt));
  for (const { node, y } of s.legs) {
    node.position.y =
      y - spring - node.position.x * s.lod.rotation.z + node.position.z * s.lod.rotation.x;
  }
  s.indicators?.forEach((mat, i) => {
    const on = finite(telemetry.steer) * (i ? -1 : 1) > 0.52 && elapsed % 0.62 < 0.32;
    mat.color.setHex(on ? 0xff9900 : 0x2e1611);
    if (on) mat.color.multiplyScalar(3);
  });
  const damage = Math.min(1, Math.max(0, finite(telemetry.damage)));
  if (Math.abs(damage - s.damage) > 0.015) {
    s.damage = damage;
    s.paint.color.copy(s.hex).multiplyScalar(1 - damage * 0.42);
    s.paint.roughness = 0.23 + 0.35 * damage;
    s.paint.clearcoat = 1 - 0.76 * damage;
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
  s.tail.emissiveIntensity = telemetry.brake ? 3.2 : 0.85;
  s.exhaust.visible = Boolean(telemetry.boost);
  if (s.exhaust.visible) {
    const pulse = 0.9 + 0.12 * Math.sin(elapsed * 46);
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
  s.paint.dispose();
  s.rim.dispose();
  s.glazing.dispose();
  s.tail.dispose();
  s.shadow?.material.dispose();
  s.ghostMaterial?.dispose();
  s.glow?.dispose();
  group.clear();
}
