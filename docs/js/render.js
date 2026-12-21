import { createDistrict, districtMap } from './district.js';
import { conditions } from './conditions.js';
import { finishPass } from './finish.js';
import * as T from '../vendor/three.module.js';
import { makeCar, updateCarVisual, disposeCar } from './cars.js';
import { createTrack } from './tracks.js';
import { getCourse } from './course-data.js';
import { CARS } from './data.js';
import { RoadCanvas } from './software.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const names = [
  'Chase',
  'Cockpit',
  'Hood',
  'Cinematic chase',
  'Rear view',
  'Far chase',
  'Bumper',
  'Drone',
];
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
import { studio } from './studio.js';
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
function cockpitGroup(custom = {}) {
  const group = new T.Group(),
    panel = new T.Mesh(
      new T.BoxGeometry(1.67, 0.15, 0.2),
      new T.MeshStandardMaterial({ color: '#111922', metalness: 0.14, roughness: 0.7 }),
    );
  panel.position.set(0, -0.264, -0.445);
  group.add(panel);
  const trim = new T.Mesh(
    new T.BoxGeometry(0.78, 0.012, 0.025),
    new T.MeshStandardMaterial({
      color: [0x425266, 0xbd2338, 0xaf764b][custom.interior || 0],
      metalness: 0.36,
      roughness: 0.32,
    }),
  );
  trim.position.set(0, -0.183, -0.389);
  group.add(trim);
  const wheel = new T.Mesh(
    new T.TorusGeometry(0.12, 0.018, 8, 36),
    new T.MeshStandardMaterial({ color: '#252f38', roughness: 0.65 }),
  );
  wheel.position.set(0, -0.224, -0.34);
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
    l.position.set(x * 1.69, -0.181, -0.397);
    group.add(l);
  }
  // Fixed instrument cluster visible just behind the wheel rim.
  const display = document.createElement('canvas');
  display.width = 320;
  display.height = 100;
  const g = display.getContext('2d'),
    screen = new T.CanvasTexture(display);
  screen.colorSpace = T.SRGBColorSpace;
  group.userData.screen = screen;
  const instrument = new T.Mesh(
    new T.PlaneGeometry(0.146, 0.041),
    new T.MeshBasicMaterial({ map: screen, toneMapped: false }),
  );
  instrument.position.set(0, -0.161, -0.411);
  group.add(instrument);
  for (const side of [-1, 1]) {
    const pillar = new T.Mesh(new T.BoxGeometry(0.052, 0.59, 0.066), panel.material);
    pillar.position.set(side * 0.414, 0.023, -0.404);
    pillar.rotation.z = side * 0.35;
    group.add(pillar);
    const vent = new T.Mesh(
      new T.TorusGeometry(0.026, 0.003, 6, 18),
      new T.MeshStandardMaterial({ color: 0x667786, metalness: 0.85, roughness: 0.35 }),
    );
    vent.position.set(side * 0.173, -0.209, -0.341);
    group.add(vent);
    for (let i = -2; i <= 2; i++) {
      const blade = new T.Mesh(new T.BoxGeometry(0.046, 0.002, 0.005), vent.material);
      blade.position.set(vent.position.x, vent.position.y + i * 0.008, -0.339);
      group.add(blade);
    }
  }
  let last = '';
  group.userData.draw = (sim) => {
    const speed = Math.round(Math.abs(sim.speed) * 3.6),
      rpm = Math.min(24, Math.round(sim.rpm / 355)),
      gear = sim.gear || 1;
    const key = [speed, rpm, gear].join('-');
    if (last === key) return;
    last = key;
    g.fillStyle = '#080e14';
    g.fillRect(0, 0, 320, 100);
    for (let j = 0; j < 24; j++) {
      g.fillStyle = j >= rpm ? '#2c3543' : j > 18 ? '#ff284a' : '#42dffa';
      g.fillRect(5 + 13 * j, 6, 10, 11);
    }
    g.textAlign = 'center';
    g.fillStyle = '#fa3452';
    g.font = 'bold 51px sans-serif';
    g.fillText(gear, 52, 78);
    g.fillStyle = 'white';
    g.font = 'bold 66px sans-serif';
    g.fillText(speed, 160, 82);
    g.font = 'bold 19px sans-serif';
    g.fillText('KM/H', 267, 76);
    screen.needsUpdate = true;
  };
  group.visible = false;
  return group;
}
export class Visuals {
  constructor() {
    this.renderer = glRenderer();
    const gl = this.renderer?.getContext(),
      debug = gl?.getExtension('WEBGL_debug_renderer_info');
    this.cpuOnly = !!(
      debug &&
      /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    );
    this.canvas = this.renderer?.domElement || document.createElement('canvas');
    this.ctx = this.renderer
      ? null
      : this.canvas.getContext('2d', { alpha: false, willReadFrequently: true });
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
    this.adaptAfter = 2;
    this.average = 1 / 60;
    this.quality = auto
      ? matchMedia('(pointer:coarse)').matches || navigator.hardwareConcurrency <= 4
        ? 'Medium'
        : 'High'
      : settings.quality === 'Extreme'
        ? 'Ultra'
        : settings.quality;
    this.pixel = Math.min(
      devicePixelRatio || 1,
      { Low: 0.8, Medium: 1, High: 1.4, Ultra: 2 }[this.quality] || 1,
    );
    const maxPixels = { Low: 560000, Medium: 1050000, High: 1900000, Ultra: 2800000 }[this.quality];
    this.budget = settings.quality === 'Extreme' ? 4420000 : maxPixels;
    if (settings.battery) {
      this.pixel = Math.min(1, this.pixel);
      this.budget = Math.min(680000, this.budget);
    }
    if (this.renderer) {
      this.renderer.shadowMap.enabled =
        settings.shadows !== false && ['High', 'Ultra'].includes(this.quality);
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
      this.renderer.setPixelRatio(Math.min(this.pixel, Math.sqrt(this.budget / (w * h))));
      this.renderer.setSize(w, h, false);
    } else {
      const scale = this.kind === 'race' ? Math.min(1, Math.sqrt(585000 / (w * h))) : 1;
      this.canvas.width = Math.round(w * scale);
      this.canvas.height = Math.round(h * scale);
    }
  }
  clean() {
    this.studio?.dispose();
    this.studio = null;
    this.finishPass?.dispose();
    this.finishPass = null;
    this.headlamp = null;
    this.nextMirror = 0;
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
      this.mirrorTex?.dispose();
      this.mirrorTex = null;
      this.mirrorCam = null;
      this.cockpit.userData.screen.dispose();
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
    this.canvas.onwheel = null;
    this.canvas.remove();
    if (this.idleRenderer) {
      this.renderer = this.idleRenderer;
      this.canvas = this.renderer.domElement;
      this.ctx = null;
      this.idleRenderer = null;
    }
    this.photo = null;
    this.inside = false;
    this.boot = this.bonnet = false;
    this.host = null;
  }
  garage(host, spec, custom = {}, settings = {}, mini = false) {
    this.clean();
    this.kind = 'garage';
    this.mini = mini;
    this.still = !!settings.reduce;
    this.setQuality(settings);
    if (this.cpuOnly) this.budget = Math.min(this.budget, mini ? 850000 : 640000);
    this.scene = new T.Scene();
    if (this.renderer) this.renderer.toneMappingExposure = 1.22;
    if (this.renderer) this.studio = studio(this.scene, mini, this.quality);
    this.car = makeCar(spec, { ...custom, showroom: true });
    this.cars.push(this.car);
    this.scene.add(this.car);
    this.mount(host);
    this.angle = mini ? 0.93 : 0.89;
    this.zoom = 1;
    this.lights = true;
    this.elevation = mini ? 1.29 : 1.46;
    this.hold = 0;
    this.doors = false;
    this.camera.fov = 36;
    this.camera.updateProjectionMatrix();
    let last = null;
    this.canvas.onpointerdown = (e) => {
      this.canvas.setPointerCapture?.(e.pointerId);
      last = [e.clientX, e.clientY];
      this.hold = 4;
    };
    this.canvas.onpointermove = (e) => {
      if (last !== null) {
        this.angle += (e.clientX - last[0]) * 0.014;
        this.elevation = clamp(this.elevation + (e.clientY - last[1]) * 0.017, 0.37, 4.2);
        last = [e.clientX, e.clientY];
        this.hold = 4;
      }
    };
    this.canvas.onwheel = (e) => {
      if (this.mini) return;
      e.preventDefault();
      this.zoom = clamp(this.zoom + e.deltaY * 0.001, 0.64, 1.48);
    };
    this.canvas.onpointercancel = this.canvas.onpointerup = () => {
      last = null;
    };
    this.frameGarage(0);
  }
  frameGarage(dt) {
    if (this.kind !== 'garage' || !this.host?.isConnected) return;
    this.elapsed += dt;
    this.hold -= dt;
    if (this.hold < 0 && !this.inside && !this.still)
      this.angle += dt * (this.mini ? 0.073 * Math.cos(this.elapsed * 0.29) : 0.085);
    this.resize();
    const dist =
      (this.mini
        ? Math.max(5.55, 8.65 / this.camera.aspect)
        : Math.max(5.9, 8.73 / this.camera.aspect)) * this.zoom;
    this.camera.position.set(Math.sin(this.angle) * dist, this.elevation, Math.cos(this.angle) * dist);
    this.camera.lookAt(0, this.mini ? 0.58 : 0.565, 0.12);
    if (!this.inside && this.camera.fov !== 36) {
      this.camera.fov = 36;
      this.camera.updateProjectionMatrix();
    }
    if (this.inside) {
      this.camera.fov = 82;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(-0.255, 1.012, -0.19);
      this.camera.lookAt(-0.255 + 1.2 * Math.sin(this.angle), 0.755, 1.4);
    }
    updateCarVisual(
      this.car,
      {
        speed: 0,
        bonnet: this.bonnet,
        boot: this.boot,
        doors: this.doors,
        lights: this.lights,
        time: this.elapsed,
      },
      dt,
    );
    if (this.renderer) {
      this.studio.render(this.renderer, this.camera);
      this.renderer.render(this.scene, this.camera);
    } else garageSoftware(this.ctx, this.car, this.camera, this.width, this.height);
  }
  race(host, id, spec, custom = {}, settings = {}) {
    this.clean();
    this.kind = 'race';
    this.setQuality(settings);
    this.scene = new T.Scene();
    if (
      this.renderer &&
      (settings.quality === 'Eco' ||
        (this.cpuOnly && (!settings.quality || settings.quality === 'Auto')))
    ) {
      this.idleRenderer = this.renderer;
      this.renderer = null;
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    }
    this.trackId = id;
    this.settings = settings;
    this.first = true;
    this.age = 0;
    this.cameraIndex = 0;
    this.looking = false;
    this.camera.fov = 59;
    this.camera.updateProjectionMatrix();
    this.mount(host);
    this.track = settings.district
      ? createDistrict(this.renderer ? this.scene : null, settings)
      : this.renderer
        ? createTrack(id, this.scene, this.quality, settings.dayCycle, settings.weather, settings)
        : createTrack(id, null, this.quality, settings.dayCycle, settings.weather, settings);
    if (this.renderer) {
      this.camera.position.set(0, 4, 0);
      this.scene.add(this.camera);
      this.cockpit = cockpitGroup(custom);
      if (this.quality !== 'Low') {
        this.mirrorCam = new T.PerspectiveCamera(52, 3.5, 0.1, 340);
        this.mirrorTex = new T.WebGLRenderTarget(280, 80);
        const frame = new T.Mesh(
          new T.BoxGeometry(0.196, 0.062, 0.012),
          new T.MeshBasicMaterial({ color: 0x090c14 }),
        );
        frame.position.set(0.125, 0.189, -0.433);
        this.cockpit.add(frame);
        const mirror = new T.Mesh(
          new T.PlaneGeometry(0.187, 0.052),
          new T.MeshBasicMaterial({ map: this.mirrorTex.texture }),
        );
        mirror.position.z = 0.0063;
        mirror.scale.x = -1;
        frame.add(mirror);
      }
      this.camera.add(this.cockpit);
      this.initEffects();
      if (this.quality === 'Ultra')
        this.finishPass = finishPass(
          this.renderer,
          this.camera,
          settings.reflections !== false && this.track.climate.wet,
          settings,
        );
      if (this.quality !== 'Low') {
        this.headlamp = new T.SpotLight(0xc9ebff, 185, 35, 0.46, 0.6, 1.4);
        this.scene.add(this.headlamp, this.headlamp.target);
      }
    } else if (!settings.district)
      this.roadCanvas = new RoadCanvas(this.ctx, this.track.art, spec, custom);
    return this.track;
  }
  populate(sim, spec, custom = {}) {
    [...sim.drivers, ...sim.traffic].forEach((v, i) => {
      const works = sim.mode === 'works' ? CARS.filter((x) => x.make === spec.make && x !== spec) : [];
      const c =
        i && works.length
          ? works[(i - 1) % works.length]
          : i && sim.mode === 'duel'
            ? CARS[24]
            : i
              ? CARS[(i * 3 + this.track.index + 1) % 25]
              : spec;
      v.model = c.modelIndex;
      v.paint = i ? c.color : custom.paint || c.color;
      if (!this.renderer) return;
      const m = makeCar(
        c,
        i
          ? { distance: { Low: 14, Medium: 26, High: 38, Ultra: 48 }[this.quality] }
          : { ...custom, driver: true },
      );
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
    const sequence = this.renderer ? [0, 1, 2, 3, 5, 6, 7] : [0, 1, 2, 3];
    this.cameraIndex = sequence[(sequence.indexOf(this.cameraIndex) + 1) % sequence.length];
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
    if ((this.track.climate.snow || this.track.climate.sand) && this.settings.weather !== false) {
      const count = this.quality === 'Low' ? 45 : 135;
      const p = new Float32Array(count * 6);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(p, 3));
      this.rain = new T.Points(
        geo,
        new T.PointsMaterial({
          size: this.track.climate.sand ? 0.048 : 0.072,
          color: this.track.climate.sand ? '#ffba73' : '#f4faff',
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
    const spray =
      sim.speed > 18 &&
      this.settings.weather !== false &&
      !sim.air &&
      (this.track.climate.snow ||
        this.track.climate.sand ||
        this.track.climate.sample(this.age).wetness > 0.2);
    const count = sparks ? 6 : sim.drifting ? 3 : sim.shortcut || spray ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const k = this.slot++ % this.slots.length,
        s = this.slots[k],
        a = pose.heading,
        side = i % 2 ? 0.78 : -0.78;
      Object.assign(s, {
        x: pose.x + Math.cos(a) * side - Math.sin(a) * 1.4,
        y: pose.y + 0.2,
        z: pose.z - Math.sin(a) * side - Math.cos(a) * 1.4,
        life: (spray ? 0.08 : 0.32) + Math.random() * (spray ? 0.21 : 0.63),
        vx: (Math.random() - 0.5) * (sparks ? 12 : 2),
        vy: (sparks ? 5 : 1.4) * Math.random() + 0.4,
        vz: (Math.random() - 0.5) * 4,
      });
      this.colors.set(
        sparks
          ? [1, 0.58, 0.18]
          : sim.shortcut || this.track.theme === 'desert'
            ? [0.65, 0.52, 0.37]
            : [0.63, 0.69, 0.76],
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
    if ((sim.drifting || this.trackId === 'valley') && !sim.air) {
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
        const sand = this.track.climate.sand;
        const x =
            pose.x + (sand ? ((dx + 13 + this.age * 10) % 25) - 12.5 : dx + Math.sin(this.age + dy)),
          y =
            pose.y +
            (sand
              ? dy * 0.23 + Math.sin(this.age * 2 + dz) * 0.44
              : (((dy - this.age * 3) % 15) + 15) % 15),
          z = pose.z + dz;
        arr.set([x, y, z, x + Math.sin(this.age + dz), y - 0.53, z + 0.12], i * 6);
      });
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
  }
  replayPose(r) {
    if (this.track.pos) return { x: r.x, y: 0, z: r.z, heading: r.heading };
    const a = this.track.sample(r.s);
    return {
      x: a.x + Math.cos(a.heading) * r.l,
      y: a.y + r.h + (this.track.bank?.(r.s) || 0) * r.l + (this.track.surfaceOffset?.(r.s, r.l) || 0),
      z: a.z - Math.sin(a.heading) * r.l,
      heading: a.heading,
    };
  }
  renderRace(sim, dt, record = null, peers = []) {
    this.resize();
    this.age += dt;
    this.track.update?.(this.track.pos ? (record?.t ?? sim.time) : this.age, dt);
    const f = (((sim.player.s / this.track.length) % 1) + 1) % 1;
    if (this.renderer)
      this.renderer.toneMappingExposure +=
        ((f > 0.805 && f < 0.866 ? 1.57 : 1.17) - this.renderer.toneMappingExposure) *
        Math.min(1, dt * 4);
    if (!this.renderer) {
      if (this.track.pos) {
        districtMap(
          this.ctx,
          this.track,
          this.canvas.width,
          this.canvas.height,
          false,
          record,
          this.cameraIndex,
          this.looking,
        );
        return;
      }
      this.roadCanvas.draw(
        sim,
        this.track,
        this.canvas.width,
        this.canvas.height,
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
      if (
        q !== sim.player &&
        Math.abs(q.s - sim.player.s) > 290 &&
        Math.hypot(m.position.x - this.camera.position.x, m.position.z - this.camera.position.z) > 330
      ) {
        const pos = this.track.sample(q.s);
        if (Math.hypot(pos.x - this.camera.position.x, pos.z - this.camera.position.z) > 330)
          m.visible = false;
      }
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
        local && sim.trick === 'roll' ? phase : this.track.bank?.(q.s) || 0,
        'YXZ',
      );
      updateCarVisual(
        m,
        {
          travel: local ? sim.suspension : null,
          accel: local ? sim.accel : 0,
          impact: local && sim.landedAt ? Math.max(0, 1 - (sim.time - sim.landedAt) * 4) : 0,
          lights: !local || !this.shot || this.shot > 0.31,
          speed: q.b.velocity.z,
          steer: local ? sim.steer : 0,
          brake: local && sim.braking,
          height: local ? (record?.h ?? sim.height) : 0,
          drift: local && sim.drifting,
          boost: local ? sim.boost : q.boost,
          dust: this.track.theme === 'desert',
          wet: this.track.climate.sample(this.age).wetness > 0.21,
          damage: local ? sim.damage : 0,
          darkness: this.track.darkness ?? Number(this.track.night),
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
      k = record ? (Math.floor(sim.t / 6) % 2 ? 7 : 3) : this.looking ? 4 : this.cameraIndex;
    const front = k === 1 || k === 2 || k === 4 || k === 6,
      back =
        k === 5
          ? 10.8
          : k === 6
            ? -2.26
            : k === 7
              ? 13
              : k === 4
                ? 1.95
                : k === 0
                  ? 6.65
                  : k === 3
                    ? 9.6
                    : k === 2
                      ? -0.79
                      : -0.24,
      side = record ? 3.8 * Math.cos(sim.t * 0.55) : k === 3 ? 2.6 : 0,
      up =
        k === 5
          ? 3.51
          : k === 6
            ? 0.55
            : k === 7
              ? 11.5
              : k === 0
                ? 2.24
                : k === 3
                  ? 3.35
                  : k === 2
                    ? 1.003
                    : 1.1;
    sim.player.mesh.visible = !front || k === 2;
    this.cockpit.visible = k === 1;
    if (k === 1) this.cockpit.userData.draw(sim);
    this.cockpit.userData.wheel.rotation.z = -sim.steer * 0.98;
    const a = this.track.pos
        ? {
            x: p.x + Math.sin(h) * (k === 4 ? -19 : 19),
            y: 0,
            z: p.z + Math.cos(h) * (k === 4 ? -19 : 19),
            heading: h,
          }
        : this.track.sample((record?.s ?? sim.player.s) + (k === 4 ? -19 : front ? 19 : 8)),
      lane = record?.l ?? sim.player.lane;
    this.focus.set(
      a.x + Math.cos(a.heading) * lane,
      (front ? a.y : p.y) + (k === 2 ? -0.03 : front ? 0.98 : 0.51),
      a.z - Math.sin(a.heading) * lane,
    );
    this.camPos.set(
      p.x - Math.sin(h) * back + Math.cos(h) * side,
      p.y +
        up +
        (sim.crashAge > 0 && !record && this.settings.shake !== false && !this.settings.reduce
          ? (Math.random() - 0.5) * sim.crashAge * 0.36
          : 0),
      p.z - Math.cos(h) * back - Math.sin(h) * side,
    );
    if (this.photo) {
      const v = this.photo,
        a = h + v.yaw;
      this.camera.position.set(p.x + Math.sin(a) * v.range, p.y + v.height, p.z + Math.cos(a) * v.range);
      this.camera.lookAt(p.x, p.y + 0.61, p.z);
      this.camera.fov = v.fov;
      this.camera.updateProjectionMatrix();
      sim.player.mesh.visible = true;
      this.cockpit.visible = false;
      if (this.finishPass)
        this.finishPass.draw(this.scene, 0, Math.hypot(v.range, v.height - 0.61), v.aperture);
      else this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.shot) {
      const t = this.shot;
      const offset = (x, y, z) =>
        new T.Vector3(
          p.x + Math.cos(h) * x + Math.sin(h) * z,
          p.y + y,
          p.z - Math.sin(h) * x + Math.cos(h) * z,
        );
      let eye, aim;
      if (t < 1.32) {
        eye = offset(1.62, 0.675, 3.55 + t * 0.79);
        aim = offset(0.48, 0.545, 1.81);
      } else if (t < 2.37) {
        eye = offset(2.29, 0.42, 1.98 - (t - 1.32) * 0.99);
        aim = offset(0.9, 0.38, 1.32);
      } else {
        const f = (t - 2.37) / 2.43,
          a = 0.88 + (Math.PI - 0.88) * f,
          d = 4.76 + 1.77 * f;
        eye = offset(Math.sin(a) * d, 1.04 + 1.2 * f, Math.cos(a) * d);
        aim = offset(0, 0.55, f * f * 7.4);
        eye.y += Math.sin(Math.PI * f) * 1.08;
      }
      this.camera.position.copy(eye);
      this.camera.lookAt(aim);
      this.camera.fov = t < 2.37 ? 39 : 49;
      this.camera.updateProjectionMatrix();
      if (this.finishPass)
        this.finishPass.draw(this.scene, 0, eye.distanceTo(aim), this.settings.reduce ? 0 : 0.43);
      else this.renderer.render(this.scene, this.camera);
      return;
    }
    this.camera.position.lerp(this.camPos, this.first ? 1 : 1 - Math.exp(-dt * (front ? 32 : 12)));
    this.camera.lookAt(this.focus);
    if (!this.settings.reduce && !record && k !== 7) {
      this.camera.rotateZ((this.track.bank?.(sim.player.s) || 0) * 0.46 + sim.skid * 0.049);
    }
    const snap = this.first;
    this.first = false;
    const fov =
      (front ? 64 : 53) +
      Number(this.settings.fov || 0) +
      (this.settings.reduce
        ? 0
        : 10 * clamp(Math.abs(sim.speed) / (sim.stats.max || 60), 0, 1) + (sim.boost ? 5 : 0));
    if (snap || Math.abs(this.camera.fov - fov) > 0.12) {
      this.camera.fov += (fov - this.camera.fov) * (snap ? 1 : 1 - Math.exp(-dt * 9));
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
      const darkness = this.track.darkness ?? Number(this.track.night);
      lamp.intensity = (85 + 230 * darkness) * (1 - 0.55 * sim.damage);
      lamp.target.position.x -= Math.cos(h) * sim.steer * 1.98;
      lamp.target.position.z += Math.sin(h) * sim.steer * 1.98;
    }
    if (k === 1 && this.mirrorCam && (!this.adaptive || this.age >= (this.nextMirror || 0))) {
      this.nextMirror = this.age + 1 / 30;
      const camera = this.mirrorCam;
      camera.position.set(p.x - Math.sin(h) * 1.7, p.y + 1.27, p.z - Math.cos(h) * 1.7);
      camera.lookAt(p.x - Math.sin(h) * 16, p.y + 0.95, p.z - Math.cos(h) * 16);
      this.renderer.setRenderTarget(this.mirrorTex);
      this.renderer.render(this.scene, camera);
      this.renderer.setRenderTarget(null);
    }
    if (this.finishPass)
      this.finishPass.weather(
        this.age,
        this.settings.weather === false || this.settings.reduce
          ? 0
          : this.track.climate.sample(this.age).wetness,
      );
    if (!record) this.fx(sim, p, dt);
    if (this.finishPass) this.finishPass.draw(this.scene, Math.abs(sim.speed) / sim.stats.max);
    else this.renderer.render(this.scene, this.camera);
  }
  adapt(dt) {
    if (!this.adaptive || !this.renderer || dt <= 0 || dt > 0.18) return;
    this.average = 0.98 * this.average + 0.02 * dt;
    if (this.age < this.adaptAfter) return;
    const target = this.settings.battery ? 1 / 30 : 1 / 60;
    if (this.average > target * 1.19 && this.pixel > 0.61) {
      this.pixel = Math.max(0.61, this.pixel * (this.average > target * 1.75 ? 0.84 : 0.929));
      this.adaptAfter = this.age + 1.3;
      this.average = target;
    } else if (
      this.age > 4 &&
      this.average < target * 1.021 &&
      this.pixel < Math.min(1.4, devicePixelRatio || 1)
    ) {
      this.pixel = Math.min(this.pixel + 0.035, 1.4, devicePixelRatio || 1);
      this.adaptAfter = this.age + 3;
      this.average = target;
    }
  }
}
