import { pursuit, crossLine, runningCosts, requestStop } from './strategy.js';
import { response, cornerLoads, levels, lineChoice } from './dynamics.js';
import { driveDistrict } from './district.js';
import { gearbox, grip } from './powertrain.js';
import { World, Body, Box, Vec3 } from '../vendor/cannon-es.js';
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (s, L) => ((s % L) + L) % L,
  delta = (a, b, L) => wrap(a - b + L / 2, L) - L / 2;
export class Simulation {
  constructor(track, mode, stats, settings, emit = () => {}) {
    Object.assign(this, {
      track,
      mode,
      stats,
      settings,
      emit,
      time: 0,
      nitro: 100,
      drift: 0,
      stunts: 0,
      damage: 0,
      hits: 0,
      wanted: 1,
      fuel: 1,
      wear: 0,
      pits: 0,
      pitTime: 0,
      boxNext: false,
      boost: '',
      boostAge: 0,
      cooldown: 0,
      crashAge: 0,
      height: 0,
      air: 0,
      vertical: 0,
      checkpoint: 0,
      lap: 1,
      nextCut: 20,
      heat: 0,
      done: false,
      replay: [],
      recordAt: 0,
      steer: 0,
      braking: false,
      skid: 0,
      stuck: 0,
    });
    this.targetTime = 7 + track.length / Math.max(25, Math.min(67, stats.max * 0.62));
    this.near = 0;
    this.district = mode === 'roam';
    this.visits = 0;
    this.airtime = 0;
    this.combo = 0;
    this.style = 0;
    this.comboUntil = 0;
    this.sectorTime = 16 + track.length / 170;
    this.manualGear = 1;
    this.overtakes = 0;
    this.laps =
      {
        rush: 1,
        attack: 1,
        storm: 1,
        duel: 2,
        tour: 1,
        works: 1,
        quick: 1,
        cup: 1,
        endurance: 5,
        checkpoint: 2,
        classic: 3,
        career: 2,
        trial: 2,
        multi: 2,
      }[mode] || 0;
    this.neutralTime = 0;
    this.gear = 1;
    this.rpm = 1100;
    this.lapTimes = [];
    this.lapStart = 0;
    this.grip = grip(track);
    this.shift = 0;
    this.world = new World({ gravity: new Vec3(0, 0, 0) });
    this.world.defaultContactMaterial.restitution = 0.18;
    this.world.defaultContactMaterial.friction = 0.12;
    this.player = this.vehicle('You', -2, 0, 0);
    this.drivers = [this.player];
    this.traffic = [];
    const count =
      mode === 'duel'
        ? 1
        : mode === 'storm'
          ? 4
          : mode === 'tour'
            ? Number(settings.rivals) || 5
            : mode === 'works'
              ? 4
              : mode === 'descent'
                ? 3
                : mode === 'drag'
                  ? 1
                  : mode === 'cup'
                    ? 5
                    : ['classic', 'quick', 'career', 'knockout', 'endurance'].includes(mode)
                      ? Math.max(mode === 'knockout' ? 2 : 1, Math.min(7, Number(settings.rivals) || 5))
                      : mode === 'police'
                        ? 2
                        : 0;
    for (let i = 0; i < count; i++)
      this.drivers.push(
        this.vehicle(
          mode === 'duel' ? 'Vega' : ['Rei', 'Sora', 'Axel', 'Nico', 'Asha', 'Dev', 'Maya'][i],
          (i % 2 ? 1 : -1) * 3.9,
          mode === 'drag' ? 0 : mode === 'police' ? -18 - i * 8 : 6 + Math.floor(i / 2) * 8,
          i + 1,
        ),
      );
    const density =
      mode === 'rush'
        ? 10
        : mode === 'roam' || mode === 'attack' || mode === 'duel'
          ? 0
          : ({ Off: 0, Light: 1, Normal: 3, Busy: 6 }[settings.traffic] ?? 3);
    if (!['multi', 'trial', 'drag'].includes(mode))
      for (let i = 0; i < density; i++)
        this.traffic.push(
          this.vehicle(
            'Traffic',
            track.width * (i % 2 ? 0.29 : -0.29),
            150 + (i * track.length) / density,
            i + 10,
          ),
        );
  }
  vehicle(name, lane, s, index) {
    const b = new Body({
      mass: index ? 1250 : 1150,
      shape: new Box(new Vec3(1, 0.6, 2.1)),
      linearDamping: 0,
      fixedRotation: true,
    });
    b.position.set(lane, 0, s);
    b.linearFactor.set(1, 0, 1);
    this.world.addBody(b);
    b.addEventListener('collide', (e) => {
      if (
        index === 0 &&
        this.time > 1 &&
        !this.crashAge &&
        Math.abs(e.contact.getImpactVelocityAlongNormal()) > 1.5
      )
        this.crash(clamp(Math.abs(e.contact.getImpactVelocityAlongNormal()) * 0.009, 0.035, 0.31));
    });
    return { name, b, index, s, lane, active: true, finish: Infinity };
  }
  get speed() {
    return this.player.b.velocity.z;
  }
  get position() {
    return (
      1 +
      this.drivers.slice(1).filter((d) => d.active && (d.finish < Infinity || d.s > this.player.s))
        .length
    );
  }
  pose(v = this.player) {
    if (this.district) return { ...this.track.pos };
    const p = this.track.sample(v.s);
    return {
      x: p.x + Math.cos(p.heading) * v.lane,
      y:
        p.y +
        (this.track.bank?.(v.s) || 0) * v.lane +
        (this.track.surfaceOffset?.(v.s, v.lane) || 0) +
        (v === this.player ? this.height : 0),
      z: p.z - Math.sin(p.heading) * v.lane,
      heading: p.heading,
    };
  }
  crash(n) {
    this.hits++;
    this.crashAge = 0.7;
    this.damage = clamp(this.damage + n, 0, 1);
    this.player.b.velocity.z *= 1 - n;
    this.emit('collision');
    if (this.damage > 0.96) this.reset(true);
  }
  requestStop() {
    return requestStop(this);
  }
  reset(wreck = false) {
    if (this.pitTime) return;
    const p = this.player;
    if (this.district) Object.assign(this.track.pos, { x: 0, z: -214, heading: 0 });
    p.lane = p.b.position.x = 0;
    p.b.velocity.set(0, 0, Math.max(8, this.speed * 0.45));
    this.height = this.air = this.skid = this.stuck = 0;
    if (wreck) this.damage = 0.12;
    this.emit('reset');
  }
  tapNitro() {
    if (this.done || this.cooldown || this.pitTime || this.fuel === 0) return;
    if (this.boost === 'nitro' && this.boostAge >= 0.3 && this.boostAge <= 0.98) {
      this.boost = this.full ? 'shockwave' : 'perfect';
      this.emit(this.boost);
    } else if (!this.boost && this.nitro >= 12) {
      this.full = this.nitro > 91;
      this.boost = 'nitro';
      this.boostAge = 0;
      this.emit('nitro');
    }
  }
  changeGear(n) {
    if (this.settings.manual) this.manualGear = clamp(this.manualGear + n, 1, 6);
  }
  result(reason, complete = true) {
    if (this.done) return;
    this.done = true;
    const place = this.position;
    const win = this.district
      ? this.visits === this.track.gates.length
      : this.mode === 'attack'
        ? complete && this.time <= this.targetTime
        : this.mode === 'rush'
          ? complete && this.near >= 3
          : this.mode === 'checkpoint'
            ? complete
            : this.mode === 'stunt'
              ? this.style >= 600
              : this.mode === 'drift'
                ? this.drift >= 900
                : this.mode === 'police'
                  ? reason === 'Escaped'
                  : place === 1;
    this.final = {
      reason,
      podium: this.drivers
        .filter((q) => q.active)
        .sort((a, b) => a.finish - b.finish || b.s - a.s)
        .slice(0, 3)
        .map((q) => q.name),
      complete,
      place,
      win,
      near: this.near,
      hits: this.hits,
      damage: this.damage,
      pits: this.pits,
      airtime: this.airtime,
      style: this.style,
      bonus:
        (win
          ? { duel: 1000, rush: 650, attack: 600, storm: 700, descent: 600, roam: 800 }[this.mode] || 0
          : 0) + Math.min(500, this.near * 20 + Math.floor(this.airtime * 15) + this.stunts * 30),
      competitive: [
        'duel',
        'storm',
        'descent',
        'works',
        'tour',
        'drag',
        'cup',
        'endurance',
        'quick',
        'classic',
        'career',
        'knockout',
        'multi',
      ].includes(this.mode),
      time: this.time,
      lapTimes: [...this.lapTimes],
      drift: Math.floor(this.drift),
      stunts: this.stunts,
      mode: this.mode,
    };
    this.emit('finish', this.final);
  }
  step(dt, input) {
    if (this.done) return;
    const p = this.player,
      b = p.b,
      tr = this.track,
      L = tr.length,
      v = this.speed;
    this.time += dt;
    runningCosts(this, dt, input.gas);
    if (this.pitTime) input = { gas: 0, brake: 0, steer: 0, drift: false };
    if (!this.fuel) this.boost = '';
    if (tr.climate) this.grip = tr.climate.sample(this.time).traction;
    this.airtime += this.air ? dt : 0;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.crashAge = Math.max(0, this.crashAge - dt);
    this.braking = Boolean(input.brake);
    this.steer += (input.steer - this.steer) * Math.min(1, dt * 8);
    this.drifting = input.drift && Math.abs(this.steer) > 0.12 && v > 9 && !this.air;
    if (this.boost) {
      this.boostAge += dt;
      this.nitro = Math.max(
        0,
        this.nitro - (dt * (this.boost === 'shockwave' ? 33 : 19) * 66) / this.stats.nitro,
      );
      if (!this.nitro || (this.boostAge > 1.15 && !input.nitro && this.boost === 'nitro')) {
        this.boost = '';
        this.cooldown = 0.3;
      }
    } else
      this.nitro = clamp(
        this.nitro + dt * (2.2 + (this.drifting ? 9 : 0) + (this.drafting ? 6 : 0)),
        0,
        100,
      );
    this.drafting = this.drivers
      .slice(1)
      .some((q) => q.active && q.s - p.s > 4 && q.s - p.s < 28 && Math.abs(q.lane - p.lane) < 2.8);
    const x = wrap(p.s, L),
      sh = tr.shortcuts?.find(
        (a) =>
          (a.start < a.end ? x >= a.start && x < a.end : x >= a.start || x < a.end) &&
          Math.abs(p.lane - a.lane) < a.width * 0.65,
      );
    this.shortcut = !!sh;
    const dyn = response(this, input, dt);
    const max =
      this.stats.max *
      (1 - 0.14 * this.damage) *
      (this.fuel > 0 ? 1 : 0.39) *
      (this.boost === 'shockwave' ? 1.5 : this.boost === 'perfect' ? 1.38 : this.boost ? 1.25 : 1) *
      (this.drafting ? 1.08 : 1) *
      (sh ? 1.12 : 1);
    const gas = this.boost ? 1 : input.gas;
    const engine = gearbox(v, this.stats.max, gas, this.gear);
    let coupling = 1;
    if (this.settings.manual) {
      engine.gear = this.manualGear;
      const rpm = Math.abs(v) / this.stats.max / [0, 0.188, 0.316, 0.47, 0.63, 0.82, 1.09][engine.gear];
      engine.rpm = clamp(1000 + rpm * 7500, 1000, 8500);
      coupling = rpm > 1.005 ? 0.015 : clamp((rpm + 0.08) * 1.9, 0.15, 1);
      if (engine.gear === 1 && rpm < 0.4) coupling = 1;
    }
    this.shift =
      engine.gear !== this.gear ? this.stats.shiftTime || 0.095 : Math.max(0, this.shift - dt);
    this.gear = engine.gear;
    this.rpm += (engine.rpm - this.rpm) * (1 - Math.exp(-dt * 13));
    const grade = (tr.sample(p.s + 3).y - tr.sample(p.s - 3).y) / 6;
    let acc =
      gas *
        this.stats.accel *
        (1 - 0.22 * this.damage) *
        (this.fuel > 0 ? 1 : 0.6) *
        coupling *
        (this.shift > 0 ? 0.45 : 1) *
        (1 - 0.45 * clamp(v / max, 0, 1)) *
        (this.boost ? 1.85 : 1) -
      Math.sign(v) * (1 + 0.0011 * v * v + Number(this.drifting)) -
      (input.brake || 0) * (v > 1 ? 32 * this.grip : 5);
    if (!this.air) {
      if (acc > 0) {
        const friction = (17.8 - 6.6 * dyn.real) * dyn.traction * (this.boost ? 1.72 : 1);
        acc = Math.min(acc, friction) * (1 - 0.19 * dyn.real * dyn.slide);
      }
      if (v > 1 && input.brake) acc *= (this.stats.brakePower || 1) * dyn.tyre * (1 - 0.37 * dyn.real);
      acc -= dyn.real * 0.00039 * v * Math.abs(v);
    }
    if (Math.abs(v) > 1 && !this.air) acc -= grade * 9.81;
    // Driveline drag on lift-off and contact-limited braking. In the air only drag remains.
    if (!gas && !input.brake && v > 1) acc -= 0.68 + (1.25 * this.rpm) / 8500;
    const load = 1 + (this.stats.downforce || 0) * Math.min(1.65, (v / this.stats.max) ** 2);
    if (this.air) acc = -0.00048 * v * Math.abs(v);
    else if (v > 1 && input.brake) acc -= input.brake * 15 * (load - 1) * this.grip;
    if (v > max) acc -= (v - max) * 3;
    if (!gas && !input.brake && Math.abs(v) < 0.1) b.velocity.z = 0;
    else b.velocity.z = clamp(v + acc * dt, -7, max + 3);
    if (this.pitTime) b.velocity.set(0, 0, 0);
    this.accel = (b.velocity.z - v) / dt;
    cornerLoads(this, b.velocity.x, dt);
    if (this.district) {
      driveDistrict(this, dt, input, dyn);
      return;
    }
    const a = tr.sample(p.s).heading,
      c = tr.sample(p.s + 5).heading;
    const curvature = Math.atan2(Math.sin(c - a), Math.cos(c - a)) / 5;
    this.neutralTime = Math.abs(input.steer) < 0.08 ? this.neutralTime + dt : 0;
    const center =
      dyn.real < 1 && this.settings.assist && this.neutralTime > 1.2 && !this.air && v > 6
        ? clamp(-p.lane * 0.8, -4, 4)
        : 0;
    const want =
      center -
      this.steer *
        Math.min(16, Math.abs(v) * 0.5) *
        this.stats.handling *
        dyn.steering *
        (1 + dyn.bias * 0.044) *
        (this.drifting ? 1.3 : 1) *
        (v < 0 ? -1 : 1);
    if (!this.air)
      b.velocity.x +=
        (want - b.velocity.x) *
          Math.min(
            1,
            dt *
              (this.drifting ? 2.6 : 6) *
              this.grip *
              load *
              dyn.tyre *
              (this.stats.damping || 1) *
              (dyn.counter ? 1.27 : 1),
          ) +
        clamp(-curvature * v * v * ((this.settings.assist ? 0.09 : 0.34) + 0.38 * dyn.real), -18, 18) *
          dt;
    this.skid = this.slip;
    if (this.drifting) this.drift += dt * Math.abs(this.steer) * v * 1.35;
    const diff = levels[this.settings.difficulty] || 1;
    const nearby = [...this.traffic, ...this.drivers];
    for (const q of this.drivers.slice(1)) {
      if (!q.active) continue;
      const gap = q.s - p.s;
      const now = tr.sample(q.s),
        ahead = tr.sample(q.s + 32);
      const bend = Math.abs(
        Math.atan2(Math.sin(ahead.heading - now.heading), Math.cos(ahead.heading - now.heading)),
      );
      const corner = Math.max(0.71, 1 - bend * 0.28) * Math.sqrt(this.grip);
      let goal =
        this.mode === 'police'
          ? clamp(
              v + (-gap - (q.index === 1 ? 3 : 10 - this.wanted * 3)) * (0.29 + this.wanted * 0.09),
              17,
              this.stats.max * (1 + 0.055 * this.wanted),
            )
          : this.stats.max *
            (0.74 + 0.023 * q.index) *
            diff *
            corner *
            (this.settings.autoDifficulty === false ? 1 : clamp(1 - gap * 0.0008, 0.88, 1.1));
      if (this.mode === 'endurance' && q.s >= 3 * L && !q.serviced) {
        q.pitTime = (q.pitTime ?? 3.05) - dt;
        q.b.collisionResponse = false;
        q.b.velocity.set(0, 0, 0);
        if (q.pitTime > 0) continue;
        q.serviced = true;
        q.b.collisionResponse = true;
      }
      const persona = q.index % 3;
      const attack = bend < 0.26 && this.time > 2.8 && (this.time + q.index * 3) % (12 + persona) < 2.1;
      q.boost = attack ? 'nitro' : '';
      if (attack) goal *= 1.19;
      if (this.mode === 'drag') goal = this.stats.max * diff * 0.91;
      if (
        !['Legendary', 'Expert'].includes(this.settings.difficulty) &&
        Math.sin(this.time * 0.53 + q.index * 2.4) > 0.994
      )
        goal *= 0.84;
      let dest =
        this.mode === 'police' && Math.abs(gap) < 25
          ? p.lane + (q.index === 2 ? this.steer * (5 - this.wanted) : 0)
          : Math.sin(q.s * 0.004 + q.index * 2) * tr.width * 0.26;
      if (this.mode !== 'police') {
        const turn = Math.sin(ahead.heading - now.heading);
        dest = dest * 0.54 + turn * tr.width * 0.32 + Math.sin(q.s * 0.02 + q.index) * 0.52;
        if (gap > 0 && gap < 12 && persona === 1) dest = dest * 0.5 + p.lane * 0.5;
        if (
          persona === 2 &&
          tr.shortcuts.some((s) => wrap(q.s, L) > s.start - 22 && wrap(q.s, L) < s.end)
        ) {
          dest = tr.width * 0.408;
          goal *= 1.11;
        }
      }
      for (const o of [
        ...tr.obstacles,
        ...this.traffic,
        ...this.drivers.filter((d) => d.active && d !== q && this.mode !== 'police'),
      ]) {
        const d = delta(o.s, q.s, L);
        if (!o.broken && d > 0 && d < 22 && Math.abs(dest - o.lane) < 2.8) dest += dest > 0 ? -3.8 : 3.8;
      }
      if (this.mode !== 'police') {
        const choice = lineChoice(q, nearby, tr, dest, goal, q.b.velocity.z);
        dest = choice.target;
        goal = choice.goal;
      }
      if (this.mode === 'duel') goal *= 1.17;
      if (this.mode === 'drag') dest = -3.9;
      dest = clamp(dest, -tr.width * 0.42, tr.width * 0.42);
      q.b.velocity.x = clamp((dest - q.lane) * 1.6, -8, 8);
      q.b.velocity.z +=
        clamp(
          goal - q.b.velocity.z,
          -13,
          (this.mode === 'drag' ? this.stats.accel * 0.61 : 10.3 + persona * 0.84) *
            (attack ? 1.55 : 1) *
            diff,
        ) * dt;
    }
    for (const q of this.traffic) {
      q.b.velocity.z += (15 + (q.index % 3) * 2 - q.b.velocity.z) * Math.min(1, dt * 2);
      q.b.velocity.x *= Math.exp(-3 * dt);
    }
    const pack = [...this.drivers, ...this.traffic].filter((q) => q.active);
    for (const q of pack) q.b.position.z = p.s + delta(q.s, p.s, L);
    const last = pack.map((q) => q.b.position.z),
      old = p.s;
    if (this.pitTime) b.velocity.set(0, 0, 0);
    this.world.step(dt);
    pack.forEach((q, i) => {
      q.s += q.b.position.z - last[i];
      q.lane = q.b.position.x;
    });
    if (v > 18 && !this.air && !this.crashAge)
      for (const q of [...this.traffic, ...this.drivers.slice(1)]) {
        const d = delta(q.s, p.s, L),
          offset = Math.abs(q.lane - p.lane);
        if (q.ahead && d <= 0 && d > -3 && offset > 2.06 && offset < 3.6) {
          this.near++;
          this.nitro = Math.min(100, this.nitro + 6);
          this.style += 45;
          this.emit('closePass');
        }
        q.ahead = d > 0 && d < 6;
      }
    const edge = Math.max(tr.width / 2 - 1, sh ? Math.abs(sh.lane) + sh.width * 0.4 : 0);
    if (Math.abs(p.lane) > edge) {
      p.lane = clamp(p.lane, -edge, edge);
      b.position.x = p.lane;
      if (!this.crashAge && Math.abs(b.velocity.x) > 2 && v > 8) this.crash(0.09);
      b.velocity.x *= -0.3;
    }
    if (!this.air && !this.crashAge)
      for (const o of tr.obstacles)
        if (
          !o.broken &&
          Math.abs(delta(p.s, o.s, L)) < (o.radius || 1) + 1.7 &&
          Math.abs(p.lane - o.lane) < (o.radius || 1) + 0.85
        ) {
          o.break?.();
          this.crash(0.12);
          break;
        }
    if (!this.air && v > 17)
      for (const r of tr.ramps) {
        const d = delta(p.s, r.s, L);
        if (d >= 0 && d < Math.max(1.5, p.s - old + 0.5) && Math.abs(p.lane - r.lane) < r.width * 0.55) {
          this.air = 0.001;
          this.vertical = 9 + Math.min(5, v * 0.06);
          this.airDuration = (2 * this.vertical) / 18;
          this.trick = r.roll ? 'roll' : input.drift ? 'spin' : 'jump';
          this.emit(this.trick);
          break;
        }
      }
    if (this.air) {
      this.air += dt;
      this.vertical -= 18 * dt;
      this.height += this.vertical * dt;
      if (this.height <= 0) {
        this.landedAt = this.time;
        this.combo = this.time < this.comboUntil ? Math.min(4, this.combo + 1) : 1;
        this.comboUntil = this.time + 15;
        this.style += Math.round((this.trick === 'jump' ? 80 : 260) * this.combo + this.air * 95);
        this.air = this.height = 0;
        if (this.trick !== 'jump') this.stunts++;
        this.nitro = clamp(this.nitro + 15, 0, 100);
        this.emit('land');
      }
    }
    this.stuck = input.gas && Math.abs(v) < 2 && this.time > 5 ? this.stuck + dt : 0;
    if (this.stuck > 3) this.reset();
    if (p.s >= (this.lapTimes.length + 1) * L) {
      const crossing =
        this.time -
        dt +
        dt * clamp(((this.lapTimes.length + 1) * L - old) / Math.max(0.001, p.s - old), 0, 1);
      this.lapTimes.push(crossing - this.lapStart);
      this.lapStart = crossing;
      crossLine(this);
      if (this.lapTimes.length !== this.laps) this.emit('lap', this.lapTimes.at(-1));
    }
    const lastGate = this.checkpoint;
    this.checkpoint = Math.max(this.checkpoint, Math.floor(p.s / (L / 4)));
    this.lap = Math.min(this.laps || 999, 1 + Math.floor(this.checkpoint / 4));
    if (this.laps)
      for (const q of this.drivers.slice(1))
        if (q.s >= this.laps * L && q.finish === Infinity) q.finish = this.time;
    if (this.recordAt <= this.time) {
      this.replay.push({
        t: this.time,
        damage: this.damage,
        s: p.s,
        l: p.lane,
        h: this.height,
        k: this.skid,
        speed: v,
        boost: this.boost,
        braking: this.braking,
        drifting: !!this.drifting,
        steer: this.steer,
        trick: this.trick,
        air: this.air,
        airDuration: this.airDuration,
        pack: [...this.drivers.slice(1), ...this.traffic].map((d) => [
          d.s,
          d.lane,
          d.active,
          d.b.velocity.z,
        ]),
      });
      if (this.replay.length > 1200) this.replay.shift();
      this.recordAt = this.time + 0.12;
    }
    if (this.mode === 'police') pursuit(this, dt);
    if (this.mode === 'descent' && this.player.s >= L * 0.72) this.result('Valley gate');
    if (this.mode === 'attack' && this.time > this.targetTime) this.result('Time expired', false);
    if (this.mode === 'drag' && this.player.s >= 402) this.result('402 m complete');
    if (this.mode === 'stunt' && (this.time >= 100 || this.style >= 600))
      this.result(this.style >= 600 ? 'Stunt target cleared' : 'Time up');
    if (this.mode === 'checkpoint') {
      this.sectorTime -= dt;
      if (this.sectorTime <= 0) return this.result('Checkpoint missed', false);
      if (this.checkpoint > lastGate) {
        this.sectorTime += 2 + L / 170;
        this.emit('gate', this.checkpoint);
      }
    }
    if (this.mode === 'drift' && this.time >= 90)
      this.result(this.drift >= 900 ? 'Drift target cleared' : 'Session complete');
    if (this.mode === 'knockout' && this.time >= this.nextCut) {
      this.nextCut += 20;
      const list = this.drivers.filter((q) => q.active).sort((a, b) => a.s - b.s);
      if (list[0] === p) this.result('Knocked out');
      else {
        const q = list[0];
        q.active = false;
        this.world.removeBody(q.b);
        this.emit('elimination', q.name);
        if (list.length === 2) this.result('Last driver standing');
      }
    }
    if (this.laps && this.checkpoint >= this.laps * 4)
      this.result(this.mode === 'rush' && this.near < 3 ? 'Close pass target missed' : 'Finish line');
  }
}
