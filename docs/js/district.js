import { bayTraffic, moveTraffic, streetLife } from './bay.js';
import * as T from '../vendor/three.module.js';
import { conditions } from './conditions.js';
import { softBoxes } from './studio.js';
import { highRise, asphalt } from './atmosphere.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const gap = 112,
  edge = 466;
const random = (i) => {
  const n = Math.sin(i * 47.37) * 7331.216;
  return n - Math.floor(n);
};
export function createDistrict(scene, settings = {}) {
  const pos = { x: 0, z: -214, y: 0, heading: 0 };
  const blocks = [],
    gates = [
      [0, -112],
      [112, 0],
      [224, -224],
      [-224, -224],
      [-336, 112],
      [-112, 224],
      [224, 336],
      [336, 112],
      [-448, -112],
      [112, -448],
      [448, 224],
      [-224, 448],
    ].map(([x, z]) => ({ x, z }));
  for (let x = -4; x < 4; x++)
    for (let z = -4; z < 4; z++)
      if (Math.abs(x + 0.5) + Math.abs(z + 0.5) > 1)
        blocks.push({ x: (x + 0.5) * gap, z: (z + 0.5) * gap });
  const track = {
    id: 'bay',
    index: 8,
    theme: 'city',
    art: 'neon',
    length: 100000,
    width: 34,
    night: true,
    weather: 'Clear',
    pos,
    cityCars: bayTraffic(settings.traffic),
    blocks,
    gates,
    obstacles: [],
    shortcuts: [],
    ramps: [],
    mapPoints: [
      { x: -edge, z: -edge },
      { x: edge, z: edge },
    ],
    sample(s) {
      let d = s - (pos.s || 0);
      return {
        x: pos.x + d * Math.sin(pos.heading),
        y: 0,
        z: pos.z + d * Math.cos(pos.heading),
        heading: pos.heading,
      };
    },
    update(t) {
      moveTraffic(track.cityCars, t);
      track.animateCity?.(t);
      for (const g of gates)
        if (g.obj) {
          g.obj.visible = !g.hit;
          g.obj.position.y = 0.26 + Math.sin(t * 2.2) * 0.16;
          g.obj.rotation.y = t * 0.85;
        }
    },
    dispose() {},
  };
  track.climate = conditions(track, { ...settings, sky: 'Night', forecast: 'Clear' });
  if (!scene) return track;
  scene.background = new T.Color('#443964');
  scene.fog = new T.FogExp2('#473665', 0.0042);
  scene.environment = softBoxes(true);
  scene.add(new T.HemisphereLight(0xa6cfff, 0x725d77, 1.65));
  const key = new T.DirectionalLight(0xfca39a, 1.45);
  key.position.set(120, 160, -250);
  scene.add(key);
  track.animateCity = streetLife(scene, blocks, track.cityCars, settings.quality === 'Low');
  const cube = new T.BoxGeometry(),
    batches = new Map(),
    prop = new T.Object3D();
  const basic = (c) => new T.MeshBasicMaterial({ color: c });
  const steel = new T.MeshStandardMaterial({ color: 0x252938 }),
    cyan = basic('#46e7ff'),
    hot = basic('#ff354d'),
    cream = basic('#ffc594'),
    lane = basic('#c6bfab'),
    sidewalk = new T.MeshStandardMaterial({ color: 0x595b66 });
  let seed = 140;
  const low = settings.quality === 'Low';
  const aggregate = asphalt(() => random(seed++), low);
  aggregate.repeat.set(65, 65);
  const road = new T.MeshStandardMaterial({
    color: 0x525262,
    roughnessMap: aggregate,
    roughness: 1.03,
    bumpMap: low ? null : aggregate,
    bumpScale: 0.008,
    metalness: 0.19,
    envMapIntensity: 0.18,
  });
  road.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 pavement = texture2D(roughnessMap,vRoughnessMapUv).rgb;
      diffuseColor.rgb*= .34+pavement.r*.7+pavement.b*.4;
      vec2 joint=abs(fract(vRoughnessMapUv)-.5);
      diffuseColor.rgb*=.78+.22*smoothstep(.0,.008,min(joint.x,joint.y));
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor+.22,.39,.94);`,
      );
  };
  const windowArt = document.createElement('canvas');
  windowArt.width = 1536;
  windowArt.height = 96;
  const g = windowArt.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const x = i * 192;
    const tint = ['#3f566e', '#8d6e62', '#12466a', '#354b69'][i % 4];
    const grad = g.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, '#253247');
    grad.addColorStop(0.22, tint);
    grad.addColorStop(0.94, '#101522');
    g.fillStyle = grad;
    g.fillRect(x, 0, 192, 96);
    g.fillStyle = '#a8b9cb30';
    g.fillRect(x + 7, 7, 10, 74);
    for (let j = 0; j < 4; j++) {
      g.fillStyle = '#1f212b';
      g.fillRect(x + j * 48, 0, 4, 96);
      g.fillStyle = '#ede0c3';
      g.fillRect(x + j * 48 + 8, 12, 35, 2);
      g.fillStyle = '#222639';
      g.fillRect(x + j * 48 + 9, 60 + random(j + i) * 16, 28, 22);
    }
    g.fillStyle = ['#ff4657', '#58ceff', '#ffdea3', '#c4acee'][i % 4];
    g.textAlign = 'center';
    g.font = 'italic 900 20px sans-serif';
    g.fillText(
      ['APEX BAY', '05', 'NOVA', 'VELOCITY', 'NORTH', 'STUDIO', 'MOTOR CLUB', 'V X'][i],
      x + 96,
      49,
      178,
    );
  }
  const display = new T.CanvasTexture(windowArt);
  display.colorSpace = T.SRGBColorSpace;
  display.anisotropy = 4;
  const shops = new T.MeshBasicMaterial({ map: display });
  const paint = basic('#e2ad57');
  function box(m, x, y, z, w, h, l) {
    if (!batches.has(m)) batches.set(m, []);
    prop.position.set(x, y, z);
    prop.scale.set(w, h, l);
    prop.updateMatrix();
    batches.get(m).push(prop.matrix.clone());
  }
  box(road, 0, -0.22, 0, 960, 0.42, 960);
  const glass = [0, 1, 2, 3].map((k) => {
    let seed = k * 157;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    highRise(c.getContext('2d'), 256, 512, k, true, () => random(++seed));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({ map });
  });
  // A shared block layout keeps crosswalks and store fronts outside the driving lanes.
  function marking(m, u, v, w, l) {
    box(m, u, 0.025, v, w, 0.018, l);
    box(m, v, 0.025, u, l, 0.018, w);
  }
  for (let i = -4; i <= 4; i++) {
    const u = i * gap;
    for (let j = -4; j < 4; j++) {
      const v = (j + 0.5) * gap;
      for (const d of [-1, 1]) {
        marking(paint, u + d * 0.23, v, 0.16, 68);
        marking(lane, u + d * 15.5, v, 0.24, 78);
        for (let k = -30; k <= 30; k += 10) marking(lane, u + d * 7.7, v + k, 0.21, 4.4);
        marking(lane, u + d * 7.95, v + 34 * d, 14.8, 0.43);
        for (let k = -13; k <= 13; k += 2) marking(lane, u + k, v + d * 37.2, 0.78, 3.6);
      }
    }
  }
  for (let d of [-1, 1]) {
    box(steel, d * 468, 0.61, 0, 2, 1.24, 938);
    box(hot, d * 467, 1.26, 0, 2, 0.08, 938);
    box(steel, 0, 0.61, d * 468, 938, 1.24, 2);
    box(hot, 0, 1.26, d * 467, 938, 0.08, 2);
  }
  blocks.forEach(({ x, z }, i) => {
    const tint = [cyan, hot, cream][i % 3];
    box(sidewalk, x, 0.11, z, 78, 0.21, 78);
    box(steel, x, 2, z, 75, 4, 75);
    box(shops, x, 1.66, z, 75.15, 2.82, 75.15);
    for (const d of [-1, 1]) {
      box(steel, x + d * 38.4, 5.3, z, 0.28, 10.6, 0.28);
      box(steel, x + d * 40.7, 10.54, z, 4.8, 0.2, 0.26);
      box(cream, x + d * 42.5, 10.34, z, 1.45, 0.21, 0.44);
      box(steel, x, 5.3, z + d * 38.4, 0.28, 10.6, 0.28);
      box(steel, x, 10.54, z + d * 40.7, 0.26, 0.2, 4.8);
      box(cream, x, 10.34, z + d * 42.5, 0.44, 0.21, 1.45);
      for (const off of [-32, 32]) {
        box(steel, x + d * 38.4, 4.8, z + off, 0.3, 9.6, 0.3);
        box(tint, x + d * 38.4, 7.3, z + off, 1.8, 4.4, 0.16);
        box(steel, x + off, 4.8, z + d * 38.4, 0.3, 9.6, 0.3);
        box(tint, x + off, 7.3, z + d * 38.4, 0.16, 4.4, 1.8);
      }
    }

    box(tint, x, 3.3, z, 75.4, 0.32, 75.4);
    for (let j of [-1, 1])
      for (let k of [-1, 1]) {
        const h = 17 + random(i * 49 + j * 3 + k) * 99;
        const u = x + 18 * j,
          v = z + 18 * k;
        box(glass[(i + 2 + j * k) % 4], u, h / 2 + 4, v, 32, h, 32);
        box(steel, u, h + 4, v, 33, 1.25, 33);
        box(tint, u, h + 3, v, 32.5, 0.22, 32.5);
        box(steel, u, h + 6, v, 15, 4, 18);
        box(steel, x + j * 38, 3, z + k * 38, 0.32, 6, 0.32);
        box(cream, x + j * 38, 6, z + k * 38, 1.2, 0.56, 1.2);
      }
  });
  for (let j = 0; j < 72; j++) {
    const a = j * 2.4,
      h = 65 + random(j + 16) * 167;
    box(glass[j % 4], Math.cos(a) * 725, h / 2, Math.sin(a) * 725, 50, h, 56);
  }
  for (const [m, ms] of batches) {
    const o = new T.InstancedMesh(cube, m, ms.length);
    ms.forEach((x, i) => o.setMatrixAt(i, x));
    scene.add(o);
  }
  const frame = new T.TorusGeometry(5, 0.19, 8, 40);
  for (const g of gates) {
    const o = (g.obj = new T.Group()),
      hoop = new T.Mesh(frame, cyan);
    hoop.position.y = 3.8;
    o.add(hoop);
    const bar = new T.Mesh(cube, cream);
    bar.position.y = 20;
    bar.scale.set(0.18, 21, 0.18);
    o.add(bar);
    o.position.set(g.x, 0, g.z);
    scene.add(o);
  }
  track.dispose = () => {
    display.dispose();
    aggregate.dispose();
    for (const m of glass) m.map.dispose();
    scene.traverse((x) => {
      if (x.isInstancedMesh) x.dispose();
    });
  };
  return track;
}
export function driveDistrict(sim, dt, input, dyn) {
  const t = sim.track,
    p = t.pos,
    b = sim.player.b;
  const speed = clamp(sim.speed, -8, sim.boost ? 61 : 44);
  b.velocity.z = speed;
  const yaw = (-sim.steer * clamp(speed * 0.13, -1.4, 1.8)) / (1 + 0.00045 * speed ** 2);
  p.heading += dt * yaw * (sim.drifting ? 1.72 : 1) * dyn.steering;
  sim.skid = sim.slip;
  const dx = Math.sin(p.heading - sim.slip * 0.27) * speed * dt,
    dz = Math.cos(p.heading - sim.slip * 0.27) * speed * dt;
  let x = p.x + dx,
    z = p.z + dz;
  const hit = (u, v) =>
    Math.max(Math.abs(u), Math.abs(v)) > edge ||
    t.blocks.some((o) => Math.abs(o.x - u) < 39.6 && Math.abs(o.z - v) < 39.6);
  moveTraffic(t.cityCars, sim.time);
  for (const car of t.cityCars)
    if (!sim.crashAge && Math.hypot(car.x - x, car.z - z) < 3.05) {
      sim.crash(0.09 + Math.min(0.13, Math.abs(speed - car.speed) * 0.003));
      b.velocity.z *= 0.6;
      break;
    }
  if (hit(x, z)) {
    if (!hit(x, p.z) && Math.abs(dx) > 0.08) z = p.z;
    else if (!hit(p.x, z) && Math.abs(dz) > 0.08) x = p.x;
    else {
      x = p.x;
      z = p.z;
      b.velocity.z = speed > 0 ? -4 : 2;
    }
    if (!sim.crashAge && Math.abs(speed) > 6) sim.crash(0.17);
  }
  p.x = x;
  p.z = z;
  sim.player.s += Math.abs(speed) * dt;
  p.s = sim.player.s;
  sim.player.lane = 0;
  if (sim.drifting) sim.drift += dt * Math.abs(speed);
  for (const g of t.gates)
    if (!g.hit && Math.hypot(p.x - g.x, p.z - g.z) < 7) {
      g.hit = true;
      sim.visits++;
      sim.nitro = 100;
      sim.emit('beacon', sim.visits);
    }
  if (sim.recordAt <= sim.time) {
    sim.replay.push({
      ...p,
      t: sim.time,
      damage: sim.damage,
      l: 0,
      h: 0,
      k: sim.skid,
      speed,
      boost: sim.boost,
      steer: sim.steer,
      pack: [],
    });
    if (sim.replay.length > 1200) sim.replay.shift();
    sim.recordAt = sim.time + 0.12;
  }
  if (sim.visits === t.gates.length) sim.result('Apex Bay explored');
}
export function districtMap(g, tr, w, h, mini = true, record = null, view = 0, rear = false) {
  const p = record || tr.pos;
  g.save();
  g.fillStyle = mini ? '#111623cc' : '#313d55';
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  const k = mini ? Math.min(w, h) / 980 : Math.min(w, h) / [185, 135, 280, 980][view % 4];
  g.scale(-k, -k);
  if (!mini && view !== 3) {
    g.rotate(p.heading + (rear ? Math.PI : 0));
    g.translate(-p.x, -p.z);
  }
  g.strokeStyle = '#ff7a67';
  g.lineWidth = mini ? 5 : 1.5;
  g.strokeRect(-467, -467, 934, 934);
  for (const o of tr.blocks) {
    g.fillStyle = '#111725';
    g.fillRect(o.x - 39, o.z - 39, 78, 78);
    if (!mini) {
      g.fillStyle = '#1a2234';
      g.strokeStyle = '#6d84ab';
      g.lineWidth = 0.7;
      for (let x of [-35, 2])
        for (let z of [-35, 2]) {
          g.fillRect(o.x + x, o.z + z, 33, 33);
          g.strokeRect(o.x + x, o.z + z, 33, 33);
        }
    }
  }
  if (!mini) {
    g.setLineDash([4, 5]);
    g.lineWidth = 0.36;
    g.strokeStyle = '#cfcbc3';
    for (let i = -448; i <= 448; i += 112) {
      g.beginPath();
      g.moveTo(i, -467);
      g.lineTo(i, 467);
      g.moveTo(-467, i);
      g.lineTo(467, i);
      g.stroke();
    }
    g.setLineDash([]);
  }
  if (!mini)
    for (const car of tr.cityCars) {
      g.save();
      g.translate(car.x, car.z);
      g.rotate(-car.yaw);
      g.fillStyle = '#ffd486';
      g.fillRect(-1.25, -2.5, 2.5, 5);
      g.restore();
    }
  for (const o of tr.gates)
    if (!o.hit) {
      g.beginPath();
      g.strokeStyle = '#56efff';
      g.lineWidth = mini ? 7 : 1.1;
      g.arc(o.x, o.z, mini ? 12 : 6, 0, Math.PI * 2);
      g.stroke();
    }
  g.translate(p.x, p.z);
  g.rotate(-p.heading);
  if (mini || view === 3) {
    g.beginPath();
    g.moveTo(0, 21);
    g.lineTo(15, -19);
    g.lineTo(0, -12);
    g.lineTo(-15, -19);
    g.closePath();
    g.fillStyle = '#ff3848';
    g.fill();
  } else {
    g.fillStyle = '#fe253c';
    g.fillRect(-1.65, -3.3, 3.3, 6.6);
    g.fillStyle = '#0d1525';
    g.fillRect(-1.39, -1.4, 2.78, 3.36);
    g.fillStyle = 'white';
    g.fillRect(-1.35, 2.8, 2.7, 0.5);
  }
  g.restore();
}
