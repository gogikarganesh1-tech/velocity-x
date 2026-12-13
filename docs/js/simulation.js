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
    this.laps = { quick: 1, classic: 3, career: 2, trial: 2, multi: 2 }[mode] || 0;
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
    const count = ['classic', 'quick', 'career', 'knockout'].includes(mode)
      ? 5
      : mode === 'police'
        ? 2
        : 0;
    for (let i = 0; i < count; i++)
      this.drivers.push(
        this.vehicle(
          ['Rei', 'Sora', 'Axel', 'Nico', 'Asha'][i],
          (i % 2 ? 1 : -1) * 3.9,
          mode === 'police' ? -18 - i * 8 : 6 + Math.floor(i / 2) * 8,
          i + 1,
        ),
      );
    if (!['multi', 'trial'].includes(mode))
      for (let i = 0; i < 3; i++)
        this.traffic.push(
          this.vehicle(
            'Traffic',
            track.width * (i % 2 ? 0.29 : -0.29),
            150 + (i * track.length) / 3,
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
        this.crash(0.12);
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
    const p = this.track.sample(v.s);
    return {
      x: p.x + Math.cos(p.heading) * v.lane,
      y: p.y + (this.track.surfaceOffset?.(v.s, v.lane) || 0) + (v === this.player ? this.height : 0),
      z: p.z - Math.sin(p.heading) * v.lane,
      heading: p.heading,
    };
  }
  crash(n) {
    this.crashAge = 0.7;
    this.damage = clamp(this.damage + n, 0, 1);
    this.player.b.velocity.z *= 1 - n;
    this.emit('collision');
    if (this.damage > 0.96) this.reset();
  }
  reset() {
    const p = this.player;
    p.lane = p.b.position.x = 0;
    p.b.velocity.set(0, 0, Math.max(8, this.speed * 0.45));
    this.height = this.air = this.skid = this.stuck = 0;
    this.damage = 0.12;
    this.emit('reset');
  }
  tapNitro() {
    if (this.done || this.cooldown) return;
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
  result(reason, complete = true) {
    if (this.done) return;
    this.done = true;
    const place = this.position;
    const win =
      this.mode === 'drift'
        ? this.drift >= 900
        : this.mode === 'police'
          ? reason === 'Escaped'
          : place === 1;
    this.final = {
      reason,
      complete,
      place,
      win,
      competitive: ['quick', 'classic', 'career', 'knockout', 'multi'].includes(this.mode),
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
    const max =
      this.stats.max *
      (this.boost === 'shockwave' ? 1.5 : this.boost === 'perfect' ? 1.38 : this.boost ? 1.25 : 1) *
      (this.drafting ? 1.08 : 1) *
      (sh ? 1.12 : 1);
    const gas = this.boost ? 1 : input.gas;
    const engine = gearbox(v, this.stats.max, gas, this.gear);
    this.shift = engine.gear !== this.gear ? 0.095 : Math.max(0, this.shift - dt);
    this.gear = engine.gear;
    this.rpm += (engine.rpm - this.rpm) * (1 - Math.exp(-dt * 13));
    const grade = (tr.sample(p.s + 3).y - tr.sample(p.s - 3).y) / 6;
    let acc =
      gas *
        this.stats.accel *
        (this.shift > 0 ? 0.45 : 1) *
        (1 - 0.45 * clamp(v / max, 0, 1)) *
        (this.boost ? 1.85 : 1) -
      Math.sign(v) * (1 + 0.0011 * v * v + Number(this.drifting)) -
      (input.brake || 0) * (v > 1 ? 32 * this.grip : 5);
    if (Math.abs(v) > 1 && !this.air) acc -= grade * 9.81;
    if (v > max) acc -= (v - max) * 3;
    if (!gas && !input.brake && Math.abs(v) < 0.1) b.velocity.z = 0;
    else b.velocity.z = clamp(v + acc * dt, -7, max + 3);
    this.accel = (b.velocity.z - v) / dt;
    const a = tr.sample(p.s).heading,
      c = tr.sample(p.s + 5).heading;
    const curvature = Math.atan2(Math.sin(c - a), Math.cos(c - a)) / 5;
    this.neutralTime = Math.abs(input.steer) < 0.08 ? this.neutralTime + dt : 0;
    const center =
      this.settings.assist && this.neutralTime > 1.2 && !this.air && v > 6
        ? clamp(-p.lane * 0.8, -4, 4)
        : 0;
    const want =
      center -
      this.steer *
        Math.min(16, Math.abs(v) * 0.5) *
        this.stats.handling *
        (this.drifting ? 1.3 : 1) *
        (v < 0 ? -1 : 1);
    b.velocity.x +=
      (want - b.velocity.x) * Math.min(1, dt * (this.drifting ? 2.6 : 6) * this.grip) +
      clamp(-curvature * v * v * (this.settings.assist ? 0.09 : 0.34), -18, 18) * dt;
    this.skid += (-this.steer * (this.drifting ? 0.36 : 0.085) - this.skid) * Math.min(1, dt * 5);
    if (this.drifting) this.drift += dt * Math.abs(this.steer) * v * 1.35;
    const diff = { Easy: 0.82, Normal: 1, Hard: 1.13 }[this.settings.difficulty] || 1;
    for (const q of this.drivers.slice(1)) {
      if (!q.active) continue;
      const gap = q.s - p.s;
      const now = tr.sample(q.s),
        ahead = tr.sample(q.s + 32);
      const bend = Math.abs(
        Math.atan2(Math.sin(ahead.heading - now.heading), Math.cos(ahead.heading - now.heading)),
      );
      const corner = Math.max(0.71, 1 - bend * 0.28) * Math.sqrt(this.grip);
      const goal =
        this.mode === 'police'
          ? clamp(v + (-gap - 2) * 0.58, 17, max * 1.22)
          : this.stats.max *
            (0.74 + 0.023 * q.index) *
            diff *
            corner *
            clamp(1 - gap * 0.0008, 0.88, 1.1);
      let dest =
        this.mode === 'police' && Math.abs(gap) < 25
          ? p.lane
          : Math.sin(q.s * 0.004 + q.index * 2) * tr.width * 0.26;
      for (const o of [
        ...tr.obstacles,
        ...this.traffic,
        ...this.drivers.filter((d) => d.active && d !== q && this.mode !== 'police'),
      ]) {
        const d = delta(o.s, q.s, L);
        if (!o.broken && d > 0 && d < 22 && Math.abs(dest - o.lane) < 2.8) dest += dest > 0 ? -3.8 : 3.8;
      }
      dest = clamp(dest, -tr.width * 0.42, tr.width * 0.42);
      q.b.velocity.x = clamp((dest - q.lane) * 1.6, -8, 8);
      q.b.velocity.z += clamp(goal - q.b.velocity.z, -10, 11 * diff) * dt;
    }
    for (const q of this.traffic) {
      q.b.velocity.z += (15 + (q.index % 3) * 2 - q.b.velocity.z) * Math.min(1, dt * 2);
      q.b.velocity.x *= Math.exp(-3 * dt);
    }
    const pack = [...this.drivers, ...this.traffic].filter((q) => q.active);
    for (const q of pack) q.b.position.z = p.s + delta(q.s, p.s, L);
    const last = pack.map((q) => q.b.position.z),
      old = p.s;
    this.world.step(dt);
    pack.forEach((q, i) => {
      q.s += q.b.position.z - last[i];
      q.lane = q.b.position.x;
    });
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
      if (this.lapTimes.length !== this.laps) this.emit('lap', this.lapTimes.at(-1));
    }
    this.checkpoint = Math.max(this.checkpoint, Math.floor(p.s / (L / 4)));
    this.lap = Math.min(this.laps || 999, 1 + Math.floor(this.checkpoint / 4));
    if (this.laps)
      for (const q of this.drivers.slice(1))
        if (q.s >= this.laps * L && q.finish === Infinity) q.finish = this.time;
    if (this.recordAt <= this.time) {
      this.replay.push({
        t: this.time,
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
    if (this.mode === 'police') {
      this.heat = clamp(
        this.heat +
          dt *
            (this.drivers.slice(1).some((q) => Math.abs(q.s - p.s) < 8 && Math.abs(q.lane - p.lane) < 3)
              ? 11
              : -3),
        0,
        100,
      );
      if (this.heat >= 100) this.result('Busted', false);
      else if (this.time >= 75) this.result('Escaped');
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
    if (this.laps && this.checkpoint >= this.laps * 4) this.result('Finish line');
  }
}
