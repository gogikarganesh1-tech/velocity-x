import { GhostRecorder, readGhost, saveGhost, ghostPose } from './ghost.js';
import { Simulation, clamp } from './simulation.js';
import { Controls } from './controls.js';
import { stats, clock, safe } from './data.js';
import { icon } from './icons.js';
const $ = (s) => document.querySelector(s);
const iconButton = (a, n, ic) =>
  '<button class="icon" data-action="' +
  a +
  '" aria-label="' +
  n +
  '" title="' +
  n +
  '">' +
  icon(ic) +
  '</button>';
// Draw a snapshot without changing live Cannon bodies or duplicating finish rewards.
export function replayState(sim, a, b, t) {
  const lerp = (x, y) => x + (y - x) * t;
  const other = [...sim.drivers.slice(1), ...sim.traffic].map((v, i) => {
    const start = a.pack[i],
      end = b.pack[i];
    return {
      ...v,
      s: lerp(start[0], end[0]),
      lane: lerp(start[1], end[1]),
      active: start[2],
      b: { velocity: { z: lerp(start[3], end[3]) } },
    };
  });
  const speed = lerp(a.speed, b.speed),
    player = { ...sim.player, b: { velocity: { z: speed } } };
  return {
    ...sim,
    ...a,
    player,
    speed,
    drivers: [player, ...other.slice(0, sim.drivers.length - 1)],
    traffic: other.slice(sim.drivers.length - 1),
    pose: (v) => sim.pose(v),
    crashAge: 0,
    accel: 0,
    shortcut: false,
  };
}
export class Race {
  constructor(visual, audio, profile, ui) {
    Object.assign(this, { visual, audio, profile, ui, state: 'idle', token: 0 });
    this.keys = new Controls($('#drive'), profile.settings, (a) => this.action(a));
    this.frame = this.frame.bind(this);
  }
  async start(track, mode, car, room = null) {
    this.stop();
    const token = this.token;
    Object.assign(this, { track, mode, car, room });
    $('#top').hidden = $('#menu').hidden = true;
    $('#drive').hidden = false;
    $('#drive').classList.toggle(
      'touch-ui',
      matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0,
    );
    $('#count').textContent = '';
    $('#drive').insertAdjacentHTML(
      'beforeend',
      '<div class="loadmsg">Loading circuit<br>' + safe(track.title) + '</div>',
    );
    $('.loadmsg').style.setProperty(
      '--art',
      'url("./assets/' + (track.id === 'neon' ? 'neon-hero' : 'track-' + track.id) + '.webp")',
    );
    this.state = 'loading';
    this.audio.setVolumes(this.profile.settings);
    this.audio.unlock();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (token !== this.token) return;
    try {
      const opts = this.profile.custom[car.id] || {},
        data = this.visual.race($('#view'), track.id, car, opts, this.profile.settings);
      this.sim = new Simulation(data, mode, stats(car, opts), this.profile.settings, (e, a) =>
        this.event(e, a),
      );
      this.ghost = this.mode === 'trial' ? readGhost(track.id, data.length) : null;
      this.ghostRecorder = this.mode === 'trial' ? new GhostRecorder(this.sim.player) : null;
      this.visual.populate(this.sim, car, opts);
      this.build();
      this.acc = 0;
      this.last = performance.now();
      this.count = room ? room.countdown : 3.1;
      this.num = 0;
      this.syncAt = 0;
      this.errors = 0;
      this.hudAt = 0;
      this.state = 'countdown';
      this.keys.active = true;
      this.updateHUD();
      this.raf = requestAnimationFrame(this.frame);
    } catch (e) {
      this.ui.exit();
      this.ui.toast('Unable to load this circuit. ' + e.message);
    } finally {
      $('.loadmsg')?.remove();
    }
  }
  build() {
    const chip = (id, l, cls = '') =>
      '<div class="hudchip ' + cls + '"><small>' + l + '</small><b id="' + id + '"></b></div>';
    $('#hud').innerHTML =
      '<div class="hudrow">' +
      chip('rank', this.mode === 'trial' ? 'Ghost best' : 'Position') +
      chip('lap', 'Lap') +
      chip('timer', 'Race time') +
      chip('score', this.mode === 'police' ? 'Heat' : 'Drift', 'score') +
      '</div><div class="hudtools">' +
      iconButton('rear', 'Look back', 'rear') +
      iconButton('camera', 'Change camera', 'camera') +
      iconButton('pauseRace', 'Pause race', 'pause') +
      '</div><div class="mapbox"><canvas width="200" height="136" id="map" aria-label="Circuit mini-map"></canvas></div><div class="gauge"><div id="revs"><i></i></div><small id="rpm"></small><div><span id="gear"></span><b id="speed" class="speed">0</b> <small>KM/H</small></div><div class="meter"><i id="nitro"></i></div><small id="meterLabel">Nitro</small></div>';
    const touch = (a, l, ic) =>
      '<button class="drivebtn ' +
      (a === 'nitro' ? 'hot' : '') +
      '" data-drive="' +
      a +
      '" aria-label="' +
      l +
      '">' +
      icon(ic, 20) +
      l +
      '</button>';
    $('#touch').innerHTML =
      '<div class="drivectls left">' +
      touch('left', 'Left', 'left') +
      touch('right', 'Right', 'right') +
      '</div><div class="drivectls right">' +
      touch('brake', 'Brake', 'pause') +
      (!this.profile.settings.autoGas ? touch('gas', 'Gas', 'play') : '') +
      touch('drift', 'Drift', 'drift') +
      touch('nitro', 'Nitro', 'bolt') +
      '</div>';
    const pts = this.sim.track.mapPoints,
      x = pts.map((v) => v.x),
      z = pts.map((v) => v.z);
    this.bounds = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
    $('#event').className = '';
    $('#fx').className = '';
  }
  map() {
    const c = $('#map'),
      g = c.getContext('2d'),
      [a, b, y, z] = this.bounds,
      k = Math.min(178 / (b - a), 118 / (z - y)),
      pt = (p) => [100 + (p.x - (a + b) / 2) * k, 68 - (p.z - (y + z) / 2) * k];
    g.clearRect(0, 0, 200, 136);
    g.beginPath();
    for (const p of this.sim.track.mapPoints) g.lineTo(...pt(p));
    g.closePath();
    g.strokeStyle = '#91aeb8';
    g.lineWidth = 4;
    g.stroke();
    for (const v of [...this.sim.drivers.slice(1), ...this.racePeers(), this.sim.player])
      if (v.active !== false) {
        g.beginPath();
        g.arc(...pt(this.sim.track.sample(v.s)), v === this.sim.player ? 5 : 3.5, 0, Math.PI * 2);
        g.fillStyle = v === this.sim.player ? '#ff712e' : v.ghost ? '#d8a3ff' : '#65dce6';
        g.fill();
      }
  }
  updateHUD() {
    const s = this.sim,
      peers = this.room?.peers || [];
    $('#rank').textContent =
      this.mode === 'trial'
        ? this.ghost
          ? clock(this.ghost.time)
          : '—'
        : ['free', 'drift', 'police'].includes(this.mode)
          ? '—'
          : (this.room ? 1 + peers.filter((v) => v.finished || v.s > s.player.s).length : s.position) +
            ' / ' +
            (this.room ? peers.length + 1 : s.drivers.filter((v) => v.active).length);
    $('#lap').textContent = s.laps ? s.lap + ' / ' + s.laps : '∞';
    $('#timer').textContent = clock(s.time);
    $('#gear').textContent = s.speed < -0.1 ? 'R' : s.gear;
    $('#rpm').textContent = Math.round(s.rpm / 10) * 10 + ' RPM';
    const rev = $('#revs i');
    rev.style.width = s.rpm / 85 + '%';
    rev.style.setProperty('--rpm-size', 850000 / s.rpm + '%');
    $('#speed').textContent = Math.round(Math.abs(s.speed) * 3.6);
    $('#score').textContent = this.mode === 'police' ? Math.round(s.heat) + '%' : Math.floor(s.drift);
    $('#nitro').style.width = s.nitro + '%';
    $('#meterLabel').textContent =
      s.boost === 'nitro' && s.boostAge > 0.3 && s.boostAge < 0.98
        ? 'Tap boost again'
        : s.boost ||
          (s.drafting ? 'Slipstream' : s.shortcut ? 'Shortcut' : 'Nitro ' + Math.round(s.nitro) + '%');
    $('#fx').className = s.boost ? 'boost ' + s.boost : '';
    this.map();
  }
  message(t) {
    const e = $('#event');
    e.textContent = t;
    e.className = 'on';
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => (e.className = ''), 1100);
  }
  event(e, p) {
    if (e === 'finish') {
      this.state = 'results';
      this.keys.active = false;
      this.keys.clear();
      this.audio.update({ active: false }, 0.02);
      this.audio.event('reward');
      this.finished(p);
      return;
    }
    if (e === 'lap') this.message('Lap ' + this.sim.lapTimes.length + ' · ' + clock(p));
    const names = {
      nitro: 'Nitro',
      perfect: 'Perfect nitro',
      shockwave: 'Shockwave',
      roll: 'Barrel roll',
      jump: 'Airborne',
      spin: '360° spin',
      land: 'Landing · +15 nitro',
      reset: 'Back on track',
      elimination: p + ' eliminated',
    };
    if (names[e]) this.message(names[e]);
    this.audio.event({ roll: 'stunt', spin: 'stunt', perfect: 'nitro', shockwave: 'nitro' }[e] || e);
    if (e === 'collision' && this.profile.settings.haptics) navigator.vibrate?.(30);
  }
  racePeers() {
    const ghost = ghostPose(this.ghost, this.sim.time);
    return ghost ? [ghost] : this.room?.peers || [];
  }
  async finished(r) {
    if (this.ghostRecorder && r.complete) {
      this.ghostRecorder.record(this.sim, true);
      r.ghostSaved = saveGhost(
        this.track.id,
        this.sim.track.length,
        r.time,
        this.car.modelIndex,
        this.ghostRecorder.samples,
      );
    }
    if (this.room && r.complete) {
      const net = this.room;
      try {
        while (net.pending) await new Promise((done) => setTimeout(done, 25));
        if (net !== this.room) return;
        const v = await net.sync(this.packet(true));
        r.place = Math.max(1, 1 + v.order.indexOf(v.id));
        r.win = r.place === 1;
      } catch {
        r.complete = false;
        r.reason = 'Connection lost';
      }
    }
    this.updateHUD();
    this.ui.finished({ ...r, track: this.track.id });
  }
  packet(finished = false) {
    return { s: this.sim.player.s, lane: this.sim.player.lane, speed: this.sim.speed, finished };
  }
  frame(t) {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (t - this.last) / 1000;
    this.last = t;
    if (!['racing', 'countdown', 'replay'].includes(this.state)) return;
    const dt = clamp(raw, 0, 0.15);
    this.visual.adapt(dt);
    if (this.state === 'replay') {
      this.playTime += dt;
      const a = this.sim.replay;
      if (this.playTime >= a.at(-1).t) {
        this.endReplay();
        return;
      }
      while (this.ri < a.length - 2 && a[this.ri + 1].t <= this.playTime) this.ri++;
      const first = a[this.ri],
        next = a[this.ri + 1],
        k = clamp((this.playTime - first.t) / Math.max(0.001, next.t - first.t), 0, 1),
        f = {};
      for (const key of ['s', 'l', 'h', 'k']) f[key] = first[key] + (next[key] - first[key]) * k;
      this.visual.renderRace(replayState(this.sim, first, next, k), dt, f);
      return;
    }
    if (this.state === 'countdown') {
      this.keys.state();
      this.count = this.room ? this.room.countdown : this.count - dt;
      const n = Math.ceil(this.count);
      if (this.num !== n) {
        this.audio.event(n > 0 ? 'countdown' : 'go');
        this.num = n;
      }
      $('#count').textContent = n > 0 ? n : 'GO';
      if (this.count <= 0) {
        this.state = 'racing';
        this.goUntil = t + 600;
      }
      this.visual.renderRace(this.sim, dt, null, this.racePeers());
      return;
    }
    if (t > this.goUntil) $('#count').textContent = '';
    const input = this.keys.state();
    if (this.state !== 'racing') return;
    const slow = this.sim.air && this.sim.air < 0.4 && !this.room;
    this.acc += dt * (slow ? 0.78 : 1);
    while (this.acc >= 1 / 60 && !this.sim.done) {
      this.sim.step(1 / 60, input);
      if (!this.sim.done) this.ghostRecorder?.record(this.sim);
      this.acc -= 1 / 60;
    }
    this.visual.renderRace(this.sim, dt, null, this.racePeers());
    this.audio.update(
      {
        powertrain: this.sim,
        speed: Math.abs(this.sim.speed),
        speedMax: this.sim.stats.max,
        throttle: input.gas,
        drift: this.sim.drifting,
        boost: !!this.sim.boost,
        theme: this.track.id,
        active: this.state === 'racing',
      },
      dt,
    );
    if (t > this.hudAt) {
      this.updateHUD();
      this.hudAt = t + 70;
    }
    if (this.room && t > this.syncAt && !this.room.pending && this.state === 'racing') {
      const net = this.room;
      this.syncAt = t + 150;
      net
        .sync(this.packet())
        .then((v) => {
          if (v && this.room === net) {
            this.errors = 0;
            if (v.players.length < 2) this.sim.result('Other drivers left', false);
          }
        })
        .catch(() => {
          if (this.room === net && ++this.errors >= 4) this.sim.result('Connection lost', false);
        });
    }
  }
  action(a) {
    if (a === 'pause' && this.state === 'paused') {
      this.resume();
      return;
    }
    if (!['racing', 'countdown'].includes(this.state)) return;
    if (a === 'pause' || a === 'autoPause') {
      if (this.room) {
        if (a === 'pause') this.ui.onlineControls();
        return;
      }
      this.old = this.state;
      this.state = 'paused';
      this.keys.clear();
      this.audio.suspend();
      this.ui.paused();
      return;
    }
    if (a === 'rear' || a === 'camera') {
      this.message(a === 'rear' ? this.visual.rear() : this.visual.cameraNext());
      const rear = $('[data-action="rear"]');
      rear.classList.toggle('looking', this.visual.looking);
      rear.setAttribute('aria-pressed', this.visual.looking);
    }
    if (a === 'reset' && this.state === 'racing') this.sim.reset();
    if (a === 'boost' && this.state === 'racing') this.sim.tapNitro();
  }
  resume() {
    if (this.state !== 'paused') return;
    this.ui.close();
    this.audio.unlock();
    this.last = performance.now();
    this.state = this.old;
  }
  replay() {
    if (this.sim.replay.length < 2) return;
    this.ui.close();
    this.state = 'replay';
    $('#hud').hidden = $('#touch').hidden = true;
    $('#fx').className = '';
    $('#count').textContent = '';
    $('#drive').insertAdjacentHTML(
      'beforeend',
      '<button class="replaybtn" data-action="endReplay">End replay</button>',
    );
    this.visual.first = true;
    this.visual.looking = false;
    this.ri = 0;
    this.playTime = this.sim.replay[0].t;
  }
  endReplay() {
    this.state = 'results';
    $('.replaybtn')?.remove();
    $('#hud').hidden = $('#touch').hidden = false;
    this.ui.results();
  }
  stop() {
    this.token++;
    cancelAnimationFrame(this.raf);
    this.keys.active = false;
    this.keys.clear();
    this.audio.update({ active: false }, 0.02);
    clearTimeout(this.msgTimer);
    this.visual.clean();
    this.state = 'idle';
    this.sim = null;
    this.room = null;
    this.ghost = null;
    this.ghostRecorder = null;
    $('#hud').hidden = $('#touch').hidden = false;
    $('.replaybtn')?.remove();
    $('#fx').className = '';
  }
}
