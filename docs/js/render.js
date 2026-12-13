import { finishPass } from './finish.js';
import * as T from '../vendor/three.module.js';
import { makeCar, updateCarVisual, disposeCar } from './cars.js';
import { createTrack } from './tracks.js';
import { getCourse } from './course-data.js';
import { CARS } from './data.js';
import { RoadCanvas } from './software.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const names = ['Chase', 'Cockpit', 'Hood', 'Cinematic chase'];
const vec = (x, y, z) => new T.Vector3(x, y, z);
function glRenderer() {
  const canvas = document.createElement('canvas');
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;
    const r = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.22;
    return r;
  } catch {
    return null;
  }
}
function studio(scene) {
  scene.background = new T.Color('#0b121d');
  scene.fog = new T.FogExp2('#132337', 0.041);
  scene.add(new T.HemisphereLight(0xe1f4ff, 0xa2adb2, 1.48));
  for (const [col, x, y, z, power] of [
    [0xffe2cc, -3, 3, 4, 2.5],
    [0x78dafa, 3, 3, -3, 2.6],
    [0xfffffc, -1, 5, -1, 1.9],
  ]) {
    const l = new T.DirectionalLight(col, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const podium = new T.Mesh(
    new T.CylinderGeometry(3.1, 3.16, 0.115, 72),
    new T.MeshStandardMaterial({ color: '#252e3a', metalness: 0.55, roughness: 0.31 }),
  );
  podium.position.y = -0.067;
  scene.add(podium);
  const ring = new T.Mesh(
    new T.TorusGeometry(3.05, 0.01, 6, 96),
    new T.MeshBasicMaterial({ color: '#55d6e2' }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.006;
  scene.add(ring);
  const floor = new T.Mesh(
    new T.PlaneGeometry(200, 200),
    new T.MeshStandardMaterial({ color: '#192436', roughness: 0.71 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.127;
  scene.add(floor);
  const images = Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const light = g.createLinearGradient(0, 0, 0, 128);
    light.addColorStop(0, '#111620');
    light.addColorStop(0.4, '#4c626f');
    light.addColorStop(0.78, '#202b39');
    light.addColorStop(1, '#0b1016');
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = i % 2 === 0 ? '#fff5e1' : '#cfeaf7';
    g.fillRect(4, 15, 120, 11);
    g.fillRect(18, 32, 100, 3);
    g.fillStyle = '#88acc5';
    g.fillRect(13, 68, 15, 46);
    g.fillStyle = '#698494';
    g.fillRect(78, 65, 40, 12);
    return c;
  });
  const env = new T.CubeTexture(images);
  env.colorSpace = T.SRGBColorSpace;
  env.needsUpdate = true;
  scene.environment = env;
}
const PA = new T.Vector3(),
  PB = new T.Vector3(),
  PC = new T.Vector3(),
  norm = new T.Vector3(),
  worldA = new T.Vector3(),
  worldB = new T.Vector3(),
  worldC = new T.Vector3();
const sun = vec(-0.43, 0.82, 0.34).normalize(),
  studioTint = new T.Color(),
  normalTransform = new T.Matrix3();
function garageSoftware(g, car, camera, w, h) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#24313d');
  sky.addColorStop(0.54, '#30424c');
  sky.addColorStop(1, '#12202a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const halo = g.createRadialGradient(w * 0.49, h * 0.52, 0, w * 0.49, h * 0.52, w * 0.52);
  halo.addColorStop(0, '#70818b55');
  halo.addColorStop(1, '#10182200');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#273640';
  g.strokeStyle = '#46929c';
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.7, w * 0.46, h * 0.095, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  camera.updateMatrixWorld();
  car.updateMatrixWorld(true);
  car.traverse((n) => {
    if (n.isLOD) n.update(camera);
  });
  const all = [];
  const w2 = w / 2,
    h2 = h / 2;
  car.traverseVisible((m) => {
    if (!m.isMesh || !m.geometry || m.name === 'contact_shadow') return;
    const pos = m.geometry.attributes.position,
      normal = m.geometry.attributes.normal,
      idx = m.geometry.index;
    if (!pos) return;
    const pd = new Array(pos.count),
      nd = normal ? new Array(pos.count) : null,
      normals = normalTransform.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      PA.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).project(camera);
      pd[i] = [(PA.x + 1) * w2, (1 - PA.y) * h2, PA.z];
      if (normal) {
        norm.fromBufferAttribute(normal, i).applyMatrix3(normals).normalize();
        nd[i] = [norm.x, norm.y, norm.z];
      }
    }
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mat?.color) return;
    const base = studioTint.copy(mat.color).convertLinearToSRGB(),
      R = base.r * 255,
      G = base.g * 255,
      B = base.b * 255,
      metal = mat.metalness || 0,
      emission = mat.isMeshBasicMaterial || mat.emissive?.getHex() > 0;
    const count = idx?.count || pos.count;
    for (let j = 0; j < count; j += 3) {
      const ia = idx ? idx.getX(j) : j,
        ib = idx ? idx.getX(j + 1) : j + 1,
        ic = idx ? idx.getX(j + 2) : j + 2,
        a = pd[ia],
        b = pd[ib],
        c = pd[ic];
      if (!c || a[2] < -1 || b[2] < -1 || c[2] < -1) continue;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 0.36 || (area > 0 && mat.side !== T.DoubleSide)) continue;
      if (nd) {
        norm
          .set(
            nd[ia][0] + nd[ib][0] + nd[ic][0],
            nd[ia][1] + nd[ib][1] + nd[ic][1],
            nd[ia][2] + nd[ib][2] + nd[ic][2],
          )
          .normalize();
      } else {
        worldA.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld);
        worldB.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld);
        worldC.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
        norm.copy(worldB).sub(worldA).cross(worldC.sub(worldA)).normalize();
      }
      const diffuse = emission
          ? 1.05
          : 0.62 + 0.3 * Math.max(0, norm.y) + 0.42 * Math.max(0, norm.dot(sun)),
        stripe = emission
          ? 3
          : metal *
            (7 + 42 * Math.pow(Math.max(0, Math.abs(norm.z * 0.33 + norm.x * 0.79 + norm.y * 0.6)), 8));
      const rgb =
        'rgba(' +
        Math.min(255, (R * diffuse + stripe) | 0) +
        ',' +
        Math.min(255, (G * diffuse + stripe * 1.1) | 0) +
        ',' +
        Math.min(255, (B * diffuse + stripe * 1.17) | 0) +
        ',' +
        (mat.transparent ? mat.opacity : 1) +
        ')';
      all.push([a, b, c, rgb, a[2] + b[2] + c[2]]);
    }
  });
  all.sort((a, b) => b[4] - a[4]);
  for (const [a, b, c, col] of all) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.lineTo(c[0], c[1]);
    g.closePath();
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 0.65;
    g.stroke();
  }
}
function cockpitGroup() {
  const group = new T.Group(),
    panel = new T.Mesh(
      new T.BoxGeometry(0.75, 0.08, 0.2),
      new T.MeshStandardMaterial({ color: '#111922', metalness: 0.14, roughness: 0.7 }),
    );
  panel.position.set(0, -0.23, -0.36);
  group.add(panel);
  const wheel = new T.Mesh(
    new T.TorusGeometry(0.12, 0.018, 8, 36),
    new T.MeshStandardMaterial({ color: '#252f38', roughness: 0.65 }),
  );
  wheel.position.set(-0.02, -0.21, -0.34);
  wheel.rotation.x = -0.16;
  group.add(wheel);
  group.userData.wheel = wheel;
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 0.667;
    const spoke = new T.Mesh(new T.BoxGeometry(0.114, 0.021, 0.022), panel.material);
    spoke.rotation.z = a;
    spoke.position.set(0.052 * Math.cos(a), 0.052 * Math.sin(a), 0);
    wheel.add(spoke);
  }
  const stripe = new T.Mesh(
    new T.BoxGeometry(0.018, 0.03, 0.037),
    new T.MeshBasicMaterial({ color: '#ff3150' }),
  );
  stripe.position.y = 0.12;
  wheel.add(stripe);
  for (const x of [-0.15, 0.15]) {
    const l = new T.Mesh(
      new T.BoxGeometry(0.11, 0.007, 0.015),
      new T.MeshBasicMaterial({ color: '#4ecad2' }),
    );
    l.position.set(x, -0.186, -0.39);
    group.add(l);
  }
  group.visible = false;
  return group;
}
export class Visuals {
  constructor() {
    this.renderer = glRenderer();
    this.canvas = this.renderer?.domElement || document.createElement('canvas');
    this.ctx = this.renderer ? null : this.canvas.getContext('2d', { alpha: false });
    this.camera = new T.PerspectiveCamera(58, 1, 0.09, 1500);
    this.kind = null;
    this.host = null;
    this.track = null;
    this.cars = [];
    this.peers = new Map();
    this.cameraIndex = 0;
    this.elapsed = 0;
    this.pixel = 1;
    this.doors = false;
    this.average = 1 / 60;
    this.age = 0;
    this.camPos = vec(0, 0, 0);
    this.focus = vec(0, 0, 0);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onLost?.();
    });
    this.canvas.addEventListener('webglcontextrestored', () => location.reload());
  }
  setQuality(settings = {}) {
    const auto = settings.quality === 'Auto' || !settings.quality;
    this.adaptive = auto;
    this.quality = auto
      ? matchMedia('(pointer:coarse)').matches || navigator.hardwareConcurrency <= 4
        ? 'Medium'
        : 'High'
      : settings.quality;
    this.pixel = Math.min(
      devicePixelRatio || 1,
      { Low: 0.8, Medium: 1, High: 1.4, Ultra: 2 }[this.quality] || 1,
    );
    if (this.renderer) {
      this.renderer.shadowMap.enabled = ['High', 'Ultra'].includes(this.quality);
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    }
  }
  mount(host) {
    this.host = host;
    host.append(this.canvas);
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    this.width = this.height = 0;
    this.resize();
  }
  resize() {
    if (!this.host) return;
    const w = Math.max(1, Math.round(this.host.clientWidth)),
      h = Math.max(1, Math.round(this.host.clientHeight));
    if (w === this.width && h === this.height && this.ratio === this.pixel) return;
    this.width = w;
    this.height = h;
    this.ratio = this.pixel;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.setPixelRatio(this.pixel);
      this.renderer.setSize(w, h, false);
    } else {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }
  clean() {
    this.finishPass?.dispose();
    this.finishPass = null;
    this.headlamp = null;
    for (const c of this.cars) disposeCar(c);
    this.cars = [];
    for (const c of this.peers.values()) disposeCar(c);
    this.peers.clear();
    this.track?.dispose?.();
    this.track = null;
    this.scene?.environment?.dispose?.();
    this.scene?.traverse((x) => {
      if (x.geometry) x.geometry.dispose?.();
      if (x.material) {
        for (const m of Array.isArray(x.material) ? x.material : [x.material]) m.dispose?.();
      }
    });
    if (this.cockpit) {
      this.camera.remove(this.cockpit);
      this.cockpit = null;
    }
    this.scene = null;
    this.kind = null;
    this.roadCanvas = null;
    this.canvas.onpointerdown =
      this.canvas.onpointermove =
      this.canvas.onpointerup =
      this.canvas.onpointercancel =
        null;
    this.canvas.remove();
    this.host = null;
  }
  garage(host, spec, custom = {}, settings = {}, mini = false) {
    this.clean();
    this.kind = 'garage';
    this.mini = mini;
    this.setQuality(settings);
    this.scene = new T.Scene();
    if (this.renderer) studio(this.scene);
    this.car = makeCar(spec, { ...custom, showroom: true });
    this.cars.push(this.car);
    this.scene.add(this.car);
    this.mount(host);
    this.angle = 0.66;
    this.doors = false;
    this.camera.fov = 36;
    this.camera.updateProjectionMatrix();
    let last = null;
    this.canvas.onpointerdown = (e) => {
      this.canvas.setPointerCapture?.(e.pointerId);
      last = e.clientX;
    };
    this.canvas.onpointermove = (e) => {
      if (last !== null) {
        this.angle += (e.clientX - last) * 0.014;
        last = e.clientX;
      }
    };
    this.canvas.onpointercancel = this.canvas.onpointerup = () => {
      last = null;
    };
    this.frameGarage(0);
  }
  frameGarage(dt) {
    if (this.kind !== 'garage' || !this.host?.isConnected) return;
    this.elapsed += dt;
    this.angle += dt * (this.mini ? 0.11 : 0.09);
    this.resize();
    const dist = this.mini ? 5.9 : Math.max(5.8, 6.85 / this.camera.aspect);
    this.camera.position.set(Math.sin(this.angle) * dist, 1.43, Math.cos(this.angle) * dist);
    this.camera.lookAt(0, 0.53, 0);
    updateCarVisual(this.car, { speed: 0, doors: this.doors, time: this.elapsed }, dt);
    if (this.renderer) this.renderer.render(this.scene, this.camera);
    else garageSoftware(this.ctx, this.car, this.camera, this.width, this.height);
  }
  race(host, id, spec, custom = {}, settings = {}) {
    this.clean();
    this.kind = 'race';
    this.setQuality(settings);
    this.scene = new T.Scene();
    this.trackId = id;
    this.first = true;
    this.age = 0;
    this.cameraIndex = 0;
    this.looking = false;
    this.camera.fov = 59;
    this.camera.updateProjectionMatrix();
    this.mount(host);
    this.track = this.renderer
      ? createTrack(id, this.scene, this.quality, settings.dayCycle)
      : getCourse(id);
    if (this.renderer) {
      this.camera.position.set(0, 4, 0);
      this.scene.add(this.camera);
      this.cockpit = cockpitGroup();
      this.camera.add(this.cockpit);
      this.initEffects();
      if (this.quality === 'Ultra')
        this.finishPass = finishPass(
          this.renderer,
          this.camera,
          ['city', 'shore', 'future'].includes(this.track.theme),
        );
      if (this.quality !== 'Low') {
        this.headlamp = new T.SpotLight(0xc9ebff, 185, 35, 0.46, 0.6, 1.4);
        this.scene.add(this.headlamp, this.headlamp.target);
      }
    } else this.roadCanvas = new RoadCanvas(this.ctx, this.track.art, spec, custom);
    return this.track;
  }
  populate(sim, spec, custom = {}) {
    [...sim.drivers, ...sim.traffic].forEach((v, i) => {
      const c = i ? CARS[(i * 2 + 1) % 15] : spec;
      v.model = c.modelIndex;
      v.paint = i ? c.color : custom.paint || c.color;
      if (!this.renderer) return;
      const m = makeCar(c, i ? {} : custom);
      v.mesh = m;
      this.cars.push(m);
      this.scene.add(m);
      if (i && sim.mode === 'police' && v.index < 10) {
        const bar = new T.Mesh(
          new T.BoxGeometry(0.67, 0.085, 0.21),
          new T.MeshBasicMaterial({ color: '#2b87ff' }),
        );
        bar.position.set(0, 1.38, 0);
        m.add(bar);
        m.userData.siren = bar;
      }
    });
    this.renderRace(sim, 0);
  }
  rear() {
    this.looking = !this.looking;
    this.first = true;
    return this.looking ? 'Rear view' : names[this.cameraIndex];
  }
  cameraNext() {
    this.looking = false;
    this.cameraIndex = (this.cameraIndex + 1) % 4;
    this.first = true;
    return names[this.cameraIndex];
  }
  initEffects() {
    const total = this.quality === 'Low' ? 72 : 156;
    this.slots = Array.from({ length: total }, () => ({
      life: 0,
      x: 0,
      y: -500,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));
    this.slot = 0;
    this.pos = new Float32Array(total * 3);
    this.colors = new Float32Array(total * 3);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.BufferAttribute(this.colors, 3));
    this.particles = new T.Points(
      g,
      new T.PointsMaterial({
        size: 0.2,
        vertexColors: true,
        transparent: true,
        opacity: 0.79,
        depthWrite: false,
      }),
    );
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
    this.skids = new Float32Array(280 * 6);
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(this.skids, 3));
    this.lines = new T.LineSegments(
      sg,
      new T.LineBasicMaterial({ color: '#172029', transparent: true, opacity: 0.8 }),
    );
    this.lines.frustumCulled = false;
    this.scene.add(this.lines);
    this.markIndex = 0;
    this.previous = null;
    this.rain = null;
    if (this.trackId === 'valley') {
      const count = this.quality === 'Low' ? 45 : 135;
      const p = new Float32Array(count * 6);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(p, 3));
      this.rain = new T.Points(
        geo,
        new T.PointsMaterial({
          size: 0.085,
          color: '#f4faff',
          transparent: true,
          opacity: 0.76,
          depthWrite: false,
        }),
      );
      this.rain.frustumCulled = false;
      this.scene.add(this.rain);
      this.rainSeed = Array.from({ length: count }, () => [
        Math.random() * 25 - 12.5,
        Math.random() * 15,
        Math.random() * 33 - 16.5,
      ]);
    }
  }
  fx(sim, pose, dt) {
    const sparks = sim.crashAge > 0.53;
    const count = sparks ? 6 : sim.drifting ? 3 : sim.shortcut ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const k = this.slot++ % this.slots.length,
        s = this.slots[k],
        a = pose.heading,
        side = i % 2 ? 0.78 : -0.78;
      Object.assign(s, {
        x: pose.x + Math.cos(a) * side - Math.sin(a) * 1.4,
        y: pose.y + 0.2,
        z: pose.z - Math.sin(a) * side - Math.cos(a) * 1.4,
        life: 0.32 + Math.random() * 0.63,
        vx: (Math.random() - 0.5) * (sparks ? 12 : 2),
        vy: (sparks ? 5 : 1.4) * Math.random() + 0.4,
        vz: (Math.random() - 0.5) * 4,
      });
      this.colors.set(
        sparks ? [1, 0.58, 0.18] : sim.shortcut ? [0.65, 0.52, 0.37] : [0.63, 0.69, 0.76],
        k * 3,
      );
    }
    this.slots.forEach((s, i) => {
      s.life -= dt;
      if (s.life > 0) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
      }
      this.pos.set([s.x, s.life > 0 ? s.y : -5000, s.z], i * 3);
    });
    this.particles.geometry.attributes.position.needsUpdate = true;
    this.particles.geometry.attributes.color.needsUpdate = true;
    if (sim.drifting && !sim.air) {
      if (this.previous) {
        for (const side of [-0.72, 0.72]) {
          const a = this.previous,
            p = pose,
            k = this.markIndex++ % 280;
          this.skids.set(
            [
              a.x + Math.cos(a.heading) * side,
              a.y + 0.043,
              a.z - Math.sin(a.heading) * side,
              p.x + Math.cos(p.heading) * side,
              p.y + 0.043,
              p.z - Math.sin(p.heading) * side,
            ],
            k * 6,
          );
        }
        this.lines.geometry.attributes.position.needsUpdate = true;
      }
      this.previous = pose;
    } else this.previous = null;
    if (this.rain) {
      const arr = this.rain.geometry.attributes.position.array;
      this.rainSeed.forEach(([dx, dy, dz], i) => {
        const x = pose.x + dx,
          y = pose.y + ((((dy - this.age * 3) % 15) + 15) % 15),
          z = pose.z + dz;
        arr.set([x, y, z, x + Math.sin(this.age + dz), y - 0.53, z + 0.12], i * 6);
      });
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
  }
  replayPose(r) {
    const a = this.track.sample(r.s);
    return {
      x: a.x + Math.cos(a.heading) * r.l,
      y: a.y + r.h + (this.track.surfaceOffset?.(r.s, r.l) || 0),
      z: a.z - Math.sin(a.heading) * r.l,
      heading: a.heading,
    };
  }
  renderRace(sim, dt, record = null, peers = []) {
    this.resize();
    this.age += dt;
    this.track.update?.(this.age, dt);
    if (!this.renderer) {
      this.roadCanvas.draw(
        sim,
        this.track,
        this.width,
        this.height,
        this.looking ? 4 : this.cameraIndex,
        dt,
        record,
        peers,
      );
      return;
    }
    let playerPose;
    for (const q of [...sim.drivers, ...sim.traffic]) {
      const m = q.mesh;
      if (!m) continue;
      m.visible = q.active !== false;
      if (!m.visible) continue;
      const local = q === sim.player,
        p = local && record ? this.replayPose(record) : sim.pose(q);
      if (local) playerPose = p;
      const phase = local && sim.air ? clamp(sim.air / sim.airDuration, 0, 1) * Math.PI * 2 : 0,
        pitch = Math.atan2(
          this.track.sample((local && record ? record.s : q.s) + 3).y -
            this.track.sample((local && record ? record.s : q.s) - 3).y,
          6,
        );
      m.position.set(p.x, p.y + 0.025, p.z);
      m.rotation.set(
        -pitch,
        p.heading + (local ? (record?.k ?? sim.skid) : 0) + (local && sim.trick === 'spin' ? phase : 0),
        local && sim.trick === 'roll' ? phase : 0,
        'YXZ',
      );
      updateCarVisual(
        m,
        {
          accel: local ? sim.accel : 0,
          speed: q.b.velocity.z,
          steer: local ? sim.steer : 0,
          brake: local && sim.braking,
          height: local ? (record?.h ?? sim.height) : 0,
          drift: local && sim.drifting,
          boost: local && !!sim.boost,
          damage: local ? sim.damage : 0,
          time: this.age,
        },
        dt,
      );
      if (m.userData.siren)
        m.userData.siren.material.color.setHex(Math.floor(this.age * 8) % 2 ? 0x2675ff : 0xff3b38);
    }
    for (const peer of peers) {
      let m = this.peers.get(peer.id);
      if (!m) {
        m = makeCar(CARS[peer.model || 0] || CARS[0], { ghost: peer.ghost });
        this.scene.add(m);
        this.peers.set(peer.id, m);
      }
      const p = this.track.sample(peer.s);
      m.position.set(
        p.x + Math.cos(p.heading) * peer.lane,
        p.y +
          0.03 +
          (peer.height || 0) +
          (peer.ghost ? this.track.surfaceOffset?.(peer.s, peer.lane) || 0 : 0),
        p.z - Math.sin(p.heading) * peer.lane,
      );
      m.rotation.y = p.heading + (peer.skid || 0);
      m.visible = true;
      updateCarVisual(m, { speed: peer.speed, time: this.age }, dt);
    }
    for (const [id, m] of this.peers) if (!peers.some((v) => v.id === id)) m.visible = false;
    const p = playerPose || sim.pose(),
      h = p.heading,
      k = record ? 3 : this.looking ? 4 : this.cameraIndex;
    const front = k === 1 || k === 2 || k === 4,
      back = k === 4 ? 1.95 : k === 0 ? 7.3 : k === 3 ? 9.6 : k === 2 ? -1.04 : -0.24,
      side = record ? 3.8 * Math.cos(sim.t * 0.55) : k === 3 ? 2.6 : 0,
      up = k === 0 ? 2.95 : k === 3 ? 3.35 : k === 2 ? 0.87 : 1.1;
    sim.player.mesh.visible = !front;
    this.cockpit.visible = k === 1;
    this.cockpit.userData.wheel.rotation.z = -sim.steer * 0.98;
    const a = this.track.sample((record?.s ?? sim.player.s) + (k === 4 ? -19 : front ? 19 : 8)),
      lane = record?.l ?? sim.player.lane;
    this.focus.set(
      a.x + Math.cos(a.heading) * lane,
      (front ? a.y : p.y) + (front ? 0.98 : 0.51),
      a.z - Math.sin(a.heading) * lane,
    );
    this.camPos.set(
      p.x - Math.sin(h) * back + Math.cos(h) * side,
      p.y + up + (sim.crashAge > 0 && !record ? (Math.random() - 0.5) * sim.crashAge * 0.36 : 0),
      p.z - Math.cos(h) * back - Math.sin(h) * side,
    );
    this.camera.position.lerp(this.camPos, this.first ? 1 : 1 - Math.exp(-dt * (front ? 32 : 12)));
    this.camera.lookAt(this.focus);
    this.first = false;
    const fov = 55 + 13 * clamp(Math.abs(sim.speed) / (sim.stats.max || 60), 0, 1) + (sim.boost ? 5 : 0);
    if (Math.abs(this.camera.fov - fov) > 0.12) {
      this.camera.fov += (fov - this.camera.fov) * 0.15;
      this.camera.updateProjectionMatrix();
    }
    if (this.headlamp) {
      const lamp = this.headlamp;
      lamp.position.set(p.x + Math.sin(h) * 2.25, p.y + 0.58, p.z + Math.cos(h) * 2.25);
      const target = this.track.sample((record?.s ?? sim.player.s) + 16);
      lamp.target.position.set(
        target.x + Math.cos(target.heading) * lane,
        target.y,
        target.z - Math.sin(target.heading) * lane,
      );
      lamp.intensity = this.track.night ? 240 : 110;
    }
    if (!record) this.fx(sim, p, dt);
    if (this.finishPass) this.finishPass.draw(this.scene, Math.abs(sim.speed) / sim.stats.max);
    else this.renderer.render(this.scene, this.camera);
  }
  adapt(dt) {
    if (!this.adaptive || !this.renderer || dt <= 0 || dt > 0.18) return;
    this.average = 0.98 * this.average + 0.02 * dt;
    if (this.age > 2 && this.average > 0.035 && this.pixel > 0.65) {
      this.pixel = Math.max(0.65, this.pixel - 0.08);
      this.average = 0.023;
    } else if (
      this.age > 4 &&
      this.average < 0.0166 &&
      this.pixel < Math.min(1.4, devicePixelRatio || 1)
    ) {
      this.pixel += 0.025;
      this.average = 0.021;
    }
  }
}
