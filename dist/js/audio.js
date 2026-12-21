/** Velocity X procedural powertrain, environmental effects and original score. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const beat = 60 / 136;
const bassline = [35, 35, 38, 33, 31, 31, 33, 30];
const melody = [0, 7, 12, 7, 3, 10, 12, 15, 0, 7, 14, 10, 7, 3, 14, 10];
function approach(param, value, t, smoothing = 0.035) {
  param.setTargetAtTime(value, t, smoothing);
}
function output(ctx, destination, volume = 1) {
  const g = ctx.createGain();
  g.gain.value = volume;
  g.connect(destination);
  return g;
}
function filter(ctx, type, frequency, q, destination) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  f.connect(destination);
  return f;
}
function tone(ctx, type, freq, destination) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(destination);
  o.start();
  return o;
}
export class RaceAudio {
  constructor() {
    this.volumes = { master: 0.75, music: 0.28, effects: 0.85 };
    this.ctx = null;
    this.pending = null;
    this.active = false;
    this.gear = 1;
    this.rpm = 0.12;
    this.tick = 0;
    this.nextNote = 0;
    this.lastShift = -2;
    this.lastHit = -2;
    this.lastBoost = -2;
    this.gated = false;
  }
  async unlock() {
    if (this.pending) return this.pending;
    this.pending = this.open().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }
  async open() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return false;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new Context({ latencyHint: 'interactive' });
        this.build();
      }
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') await this.ctx.resume();
      this.gated = false;
      this.setVolumes(this.volumes);
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }
  build() {
    const c = this.ctx,
      limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 15;
    limiter.ratio.value = 5;
    limiter.connect(c.destination);
    this.master = output(c, limiter, this.volumes.master);
    this.fx = output(c, this.master, this.volumes.effects);
    this.music = output(c, this.master, this.volumes.music);
    this.driveBus = output(c, this.fx, this.volumes.engineMix ?? 0.88);
    this.airBus = output(c, this.fx, this.volumes.ambientMix ?? 0.64);
    this.rivals = Array.from({ length: 3 }, () => {
      const pan = c.createStereoPanner();
      pan.connect(this.driveBus);
      const level = output(c, pan, 0),
        motor = tone(c, 'triangle', 70, level);
      return { pan, level, motor };
    });
    this.motor = output(c, this.driveBus, 0);
    this.echo = output(c, this.driveBus, 0);
    this.tunnel = c.createDelay(0.4);
    this.tunnel.delayTime.value = 0.148;
    this.motor.connect(this.tunnel);
    this.tunnel.connect(this.echo);
    this.throat = filter(c, 'lowpass', 520, 0.8, this.motor);
    this.pistons = [
      tone(c, 'sawtooth', 48, output(c, this.throat, 0.59)),
      tone(c, 'triangle', 96, output(c, this.throat, 0.37)),
      tone(c, 'sawtooth', 145, output(c, this.throat, 0.11)),
    ];
    this.pistons[1].detune.value = 4;
    this.pistons[2].detune.value = -3;
    this.whine = output(c, this.driveBus, 0);
    this.turbo = tone(c, 'sine', 370, this.whine);
    const n = Math.floor(c.sampleRate * 1.25);
    this.noise = c.createBuffer(1, n, c.sampleRate);
    const buf = this.noise.getChannelData(0);
    let seed = 480217;
    for (let i = 0; i < n; i++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      buf[i] = seed / 0x80000000 - 1;
    }
    const bed = c.createBufferSource();
    bed.buffer = this.noise;
    bed.loop = true;
    this.wind = output(c, this.airBus, 0);
    this.windFilter = filter(c, 'bandpass', 740, 0.35, this.wind);
    bed.connect(this.windFilter);
    this.skid = output(c, this.fx, 0);
    this.scrub = filter(c, 'bandpass', 1850, 3, this.skid);
    bed.connect(this.scrub);
    this.rain = output(c, this.airBus, 0);
    bed.connect(filter(c, 'highpass', 3300, 0.3, this.rain));
    this.jet = output(c, this.fx, 0);
    this.jetFilter = filter(c, 'bandpass', 1280, 0.7, this.jet);
    bed.connect(this.jetFilter);
    bed.start();
    this.nextNote = c.currentTime + 0.03;
  }
  setVolumes(values = {}) {
    for (const key of ['master', 'engineMix', 'ambientMix', 'music', 'effects'])
      if (Number.isFinite(Number(values[key]))) this.volumes[key] = clamp(Number(values[key]), 0, 1);
    if (!this.master) return;
    const t = this.ctx.currentTime;
    approach(this.master.gain, this.gated ? 0 : this.volumes.master, t);
    approach(this.music.gain, this.volumes.music, t);
    approach(this.driveBus.gain, this.volumes.engineMix ?? 0.88, t);
    approach(this.airBus.gain, this.volumes.ambientMix ?? 0.64, t);
    approach(this.fx.gain, this.volumes.effects, t);
  }
  update(
    {
      powertrain,
      carClass = 'D',
      tunnel = false,
      speed = 0,
      speedMax = 75,
      throttle = 0,
      drift = false,
      boost = false,
      theme = '',
      active = true,
    } = {},
    dt = 1 / 60,
  ) {
    if (!this.ctx || this.ctx.state !== 'running' || this.gated || !this.motor) return;
    const t = this.ctx.currentTime,
      first = !this.active;
    this.active = Boolean(active);
    if (!active) {
      this.rivals.forEach((v) => approach(v.level.gain, 0, t));
      for (const channel of [this.motor, this.whine, this.wind, this.skid, this.rain, this.jet])
        approach(channel.gain, 0, t, 0.07);
      this.nextNote = t + 0.04;
      return;
    }
    const ratio = clamp(Math.abs(speed) / Math.max(speedMax, 1), 0, 1.5),
      gas = clamp(Number(throttle) || 0, 0, 1);
    const near = (powertrain?.drivers || [])
      .slice(1)
      .filter((v) => v.active)
      .map((v) => ({ v, d: v.s - powertrain.player.s }))
      .sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
    this.rivals.forEach(({ pan, level, motor }, i) => {
      const opposite = near[i];
      if (!opposite) {
        approach(level.gain, 0, t);
        return;
      }
      const { v, d } = opposite,
        offset = v.lane - powertrain.player.lane;
      approach(pan.pan, clamp(-offset / 7, -1, 1), t);
      approach(
        motor.frequency,
        Math.max(
          45,
          72 + v.b.velocity.z * 2.9 + clamp((v.b.velocity.z - speed) * -Math.sign(d), -22, 22),
        ),
        t,
        0.08,
      );
      approach(level.gain, Math.max(0, 1 - Math.hypot(d, offset) / 34) * 0.066, t, 0.08);
    });
    const gear = powertrain?.gear ?? 1;
    if (gear !== this.gear) {
      if (!first && t - this.lastShift > 0.15) this.event('shift');
      this.gear = gear;
    }
    const rev = (powertrain?.rpm ?? 1100) / 8500;
    this.rpm += (rev - this.rpm) * (1 - Math.exp(-clamp(dt, 0, 0.2) * 11));
    const electric = carClass === 'Electric',
      muscle = carClass === 'Muscle';
    const voice = powertrain?.stats.voice ?? 0;
    const tune = 0.92 + ((voice * 11) % 25) * 0.007;
    const timbre =
      {
        Electric: 2.17,
        Muscle: 0.68,
        Hypercar: 1.44,
        D: 0.92,
        C: 1.05,
        B: 0.86,
        A: 1.13,
        S: 1.22,
        X: 1.27,
      }[carClass] || 1;
    if (!electric && this.lastGas > 0.6 && gas < 0.12 && this.rpm > 0.55) {
      this.hiss(t, 0.092, 0.085, 780);
      this.note('triangle', 135, 51, t + 0.029, 0.12, 0.085, this.driveBus);
    }
    if (!electric && this.lastGas > 0.6 && gas < 0.12 && this.rpm > 0.55) {
      this.hiss(t + 0.07, 0.13, 0.046 + voice * 0.001, 2200 + voice * 35);
      this.note('sawtooth', 91 * tune, 36, t + 0.09, 0.09, 0.042, this.driveBus, 470);
    }
    if (powertrain?.mode === 'police' && t >= (this.nextSiren || 0)) {
      const cycle = 0.65 - 0.047 * powertrain.wanted;
      this.note('sine', 550, 920, t, cycle, 0.036, this.fx);
      this.note('sine', 920, 550, t + cycle, cycle, 0.036, this.fx);
      this.nextSiren = t + 2 * cycle;
    }
    this.lastGas = gas;
    approach(this.echo.gain, tunnel ? 0.54 : 0, t, 0.14);
    const hz = (31 + this.rpm * 99 + Math.sin(t * 34) * 1.3) * timbre * tune;
    this.pistons.forEach((o, i) =>
      approach(o.frequency, hz * (i + 1) * (1 + (i % 2) * 0.003 * (voice % 4)), t),
    );
    approach(
      this.motor.gain,
      (electric ? 0.14 : t - this.lastShift < 0.09 ? 0.41 : muscle ? 1.25 : 1) *
        (0.095 + gas * 0.08 + ratio * 0.065),
      t,
    );
    approach(this.throat.frequency, 310 + this.rpm * (1450 + voice * 22) + gas * 390, t);
    approach(
      this.whine.gain,
      (electric ? 0.045 : 0.008) + ratio * (electric ? 0.09 : 0.019) + (boost ? 0.036 : 0),
      t,
    );
    approach(this.turbo.frequency, 350 + this.rpm * 1750 + (boost ? 310 : 0), t, 0.09);
    approach(this.wind.gain, ratio * 0.18, t, 0.15);
    approach(this.windFilter.frequency, 340 + ratio * 1450, t, 0.1);
    approach(this.skid.gain, drift ? 0.27 * clamp(ratio * 4, 0, 1) : 0, t, 0.055);
    approach(this.scrub.frequency, 1450 + 280 * Math.sin(t * 11) + ratio * 320, t);
    approach(this.jet.gain, boost ? 0.24 : 0, t, 0.08);
    approach(this.jetFilter.frequency, 1000 + ratio * 1650, t, 0.08);
    approach(this.rain.gain, /tokyo|coast|rain|storm/i.test(String(theme)) ? 0.049 : 0, t, 0.36);
    approach(this.music.gain, this.volumes.music * (0.75 + 0.23 * ratio + (boost ? 0.19 : 0)), t, 0.21);
    if (this.volumes.music <= 0) {
      this.nextNote = t + 0.035;
      return;
    }
    if (first || this.nextNote < t - 0.12) this.nextNote = t + 0.025;
    while (this.nextNote < t + 0.105) {
      this.beat(this.tick++, this.nextNote);
      this.nextNote += beat / 4;
    }
  }
  note(type, freq, slide, start, dur, vol, destination = this.fx, cutoff = 0) {
    const c = this.ctx,
      o = c.createOscillator(),
      e = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, freq), start);
    if (slide > 0) o.frequency.exponentialRampToValueAtTime(slide, start + dur);
    e.gain.setValueAtTime(0.0001, start);
    e.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + Math.min(0.008, dur * 0.15));
    e.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    const f = cutoff ? filter(c, 'lowpass', cutoff, 0.65, e) : null;
    o.connect(f || e);
    e.connect(destination);
    o.onended = () => {
      o.disconnect();
      f?.disconnect();
      e.disconnect();
    };
    o.start(start);
    o.stop(start + dur + 0.015);
  }
  hiss(start, dur, vol, freq, type = 'bandpass', destination = this.fx) {
    const c = this.ctx,
      src = c.createBufferSource(),
      e = c.createGain();
    src.buffer = this.noise;
    src.loop = true;
    const f = filter(c, type, freq, 0.7, e);
    src.connect(f);
    e.connect(destination);
    e.gain.setValueAtTime(0.0001, start);
    e.gain.exponentialRampToValueAtTime(vol, start + 0.005);
    e.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.onended = () => {
      src.disconnect();
      e.disconnect();
      f.disconnect();
    };
    src.start(start, (start * 0.37) % this.noise.duration);
    src.stop(start + dur + 0.01);
  }
  beat(tick, t) {
    const slot = tick % 16,
      bar = Math.floor(tick / 16),
      root = bassline[bar % bassline.length];
    if (slot % 4 === 0) this.note('sine', 143, 43, t, 0.21, 0.61, this.music);
    if (slot === 4 || slot === 12) {
      this.hiss(t, 0.13, 0.32, 1850, 'bandpass', this.music);
      this.note('triangle', 179, 107, t, 0.095, 0.16, this.music);
    }
    if (slot % 2 === 0)
      this.hiss(
        t,
        slot === 14 ? 0.11 : 0.045,
        slot % 4 === 2 ? 0.115 : 0.066,
        7200,
        'highpass',
        this.music,
      );
    if ([0, 3, 6, 8, 11, 14].includes(slot))
      this.note('sawtooth', midi(root + (slot === 14 ? 7 : 0)), 0, t, 0.14, 0.22, this.music, 495);
    if (slot % 2 === 1) {
      const n = root + 24 + melody[(slot + bar * 2) % 16];
      this.note('triangle', midi(n), 0, t, 0.13, 0.092, this.music);
      if (slot % 4 === 3) this.note('sine', midi(n), 0, t + beat * 0.75, 0.16, 0.026, this.music);
    }
  }
  event(name) {
    if (!this.ctx || this.ctx.state !== 'running' || this.gated || !this.noise) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'collision':
        if (t - this.lastHit < 0.12) return;
        this.lastHit = t;
        this.hiss(t, 0.22, 0.69, 1550);
        this.note('triangle', 114, 32, t, 0.28, 0.44);
        break;
      case 'ignition':
        this.note('sawtooth', 44, 147, t, 0.55, 0.145, this.fx, 620);
        this.note('triangle', 52, 208, t, 0.6, 0.3);
        this.note('sawtooth', 146, 45, t + 0.52, 0.95, 0.16, this.fx, 600);
        break;
      case 'shift':
        this.note('triangle', 148, 41, t + 0.026, 0.096, 0.21);
        this.lastShift = t;
        this.hiss(t, 0.083, 0.19, 2700);
        this.note('triangle', 92, 43, t, 0.075, 0.17);
        break;
      case 'nitro':
      case 'perfect':
      case 'shockwave':
        if (t - this.lastBoost < 0.14) return;
        this.lastBoost = t;
        this.hiss(t, 0.45, 0.43, 2200);
        this.note('sine', 250, name === 'shockwave' ? 1200 : 730, t, 0.3, 0.11);
        break;
      case 'countdown':
        this.note('sine', 480, 440, t, 0.14, 0.36);
        break;
      case 'go':
        this.note('triangle', 690, 1050, t, 0.32, 0.33);
        break;
      case 'reward':
      case 'finish':
        [0, 4, 7, 12].forEach((n, i) => this.note('triangle', midi(67 + n), 0, t + i * 0.11, 0.32, 0.2));
        break;
      case 'stunt':
      case 'spin':
      case 'roll':
        this.note('sine', 390, 1100, t, 0.3, 0.12);
        this.hiss(t, 0.22, 0.12, 3800);
        break;
      case 'land':
        this.note('sine', 115, 41, t, 0.2, 0.27);
        break;
      case 'click':
        this.note('triangle', 570, 880, t, 0.063, 0.13);
        break;
    }
  }
  suspend() {
    this.active = false;
    this.gated = true;
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.value = 0;
    try {
      this.ctx.suspend()?.catch?.(() => {});
    } catch {}
  }
}
