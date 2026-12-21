import { districtMap } from './district.js';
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
  async start(track, mode, car, room = null, rules = {}) {
    this.stop();
    const token = this.token;
    this.options = { driving: 'Arcade', ...this.profile.settings, ...rules };
    if (this.options.reduce) {
      this.options.blur = false;
      this.options.cinema = false;
      this.options.shake = false;
    }
    document.querySelector('#drive').classList.toggle('reduce', !!this.options.reduce);
    Object.assign(this, { track, mode, car, room });
    $('#top').hidden = $('#menu').hidden = true;
    $('#drive').hidden = false;
    $('#drive').classList.toggle(
      'touch-ui',
      matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0,
    );
    $('#drive').dataset.mode = mode;
    $('#count').textContent = '';
    $('#drive').insertAdjacentHTML(
      'beforeend',
      '<div class="loadmsg">Loading circuit<br>' +
        safe(track.title) +
        '<progress max=3 value=0 aria-label="Loading race"></progress></div>',
    );
    $('.loadmsg').style.setProperty(
      '--art',
      'url("' +
        (window.VX_PACK?.url('./assets/track-' + track.id + '.webp') ||
          './assets/track-' + track.id + '.webp') +
        '")',
    );
    this.state = 'loading';
    this.audio.setVolumes(this.profile.settings);
    this.audio.unlock();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (token !== this.token) return;
    try {
      const opts = this.profile.custom[car.id] || {},
        data = this.visual.race($('#view'), track.id, car, opts, this.options);
      $('.loadmsg progress').value = 1;
      this.sim = new Simulation(data, mode, stats(car, opts), this.options, (e, a) => this.event(e, a));
      this.ghost = this.mode === 'trial' ? readGhost(track.id, data.length) : null;
      this.ghostRecorder = this.mode === 'trial' ? new GhostRecorder(this.sim.player) : null;
      this.visual.populate(this.sim, car, opts);
      $('.loadmsg progress').value = 2;
      if (this.visual.renderer) {
        const carReady = await this.sim.player.mesh.userData.modelReady;
        if (this.token !== token) return;
        if (!carReady)
          this.ui.toast(
            'Using the lightweight car. Download models in Settings for full offline detail.',
          );
      }
      $('.loadmsg progress').value = 3;
      this.build();
      this.fpsAge = 0;
      this.fpsCount = 0;
      if (
        this.visual.renderer &&
        !room &&
        this.options.cinema &&
        !matchMedia('(prefers-reduced-motion:reduce)').matches
      ) {
        this.introTime = 4.8;
        $('#drive').classList.add('cinema');
        $('#drive').insertAdjacentHTML(
          'beforeend',
          '<div id="sequence"><div><span class="introTag">' +
            safe(track.country) +
            ' · ' +
            safe(this.options.forecast === 'Circuit' ? track.weather : this.options.forecast) +
            '</span><small>' +
            safe(track.title) +
            '</small><strong>' +
            safe(car.name) +
            '</strong></div><button class="btn" data-action="skip">Skip intro</button></div>',
        );
        this.audio.event('ignition');
      }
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
  skipIntro() {
    this.introTime = 0;
    this.visual.first = true;
    this.visual.shot = 0;
    $('#drive').classList.remove('cinema');
    $('#sequence')?.remove();
  }
  build() {
    const chip = (id, l, cls = '') =>
      '<div class="hudchip ' + cls + '"><small>' + l + '</small><b id="' + id + '"></b></div>';
    $('#hud').innerHTML =
      '<div class="hudrow">' +
      chip('rank', this.mode === 'trial' ? 'Ghost best' : 'Position') +
      chip('lap', 'Lap') +
      chip('timer', 'Race time') +
      chip(
        'score',
        { drag: 'Metres', checkpoint: 'Gate', stunt: 'Style', police: 'Heat' }[this.mode] || 'Drift',
        'score',
      ) +
      '</div><div class="hudtools">' +
      iconButton('rear', 'Look back', 'rear') +
      iconButton('camera', 'Change camera', 'camera') +
      iconButton('pauseRace', 'Pause race', 'pause') +
      '</div><div class="mapbox"><canvas width="200" height="136" id="map" aria-label="Circuit mini-map"></canvas></div><div class="gauge"><div id="revs"><i></i></div><small id="rpm"></small><div><span id="gear"></span><b id="speed" class="speed">0</b> <small>KM/H</small></div><div class="meter"><i id="nitro"></i></div><small id="meterLabel">Nitro</small><div id="integrity"></div></div>';
    if (this.mode === 'endurance')
      $('.hudtools').insertAdjacentHTML(
        'afterbegin',
        '<button class="icon pit" data-action="pit" aria-label="Request pit stop">PIT</button>',
      );
    if (this.profile.settings.showFPS)
      $('#hud').insertAdjacentHTML('beforeend', '<small id="perf"></small>');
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
      (this.options.manual ? touch('downgear', '−', 'left') + touch('upgear', '+', 'right') : '') +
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
    if (this.mode === 'roam') {
      districtMap($('#map').getContext('2d'), this.sim.track, 200, 136);
      return;
    }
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
        : ['free', 'roam', 'rush', 'attack', 'drift', 'police'].includes(this.mode)
          ? '—'
          : (this.room
              ? 1 +
                this.room.latest.order.filter((id) => id !== this.room.credentials.id).length +
                peers.filter((v) => !v.finished && v.s > s.player.s).length
              : s.position) +
            ' / ' +
            (this.room
              ? new Set([...this.room.latest.order, ...this.room.latest.players.map((v) => v.id)]).size
              : s.drivers.filter((v) => v.active).length);
    $('#lap').textContent = s.laps ? s.lap + ' / ' + s.laps : '∞';
    if (this.mode === 'roam' || this.mode === 'descent') {
      $('#lap').previousElementSibling.textContent = this.mode === 'roam' ? 'Gates' : 'Remaining';
      $('#lap').textContent =
        this.mode === 'roam'
          ? s.visits + ' / ' + s.track.gates.length
          : Math.max(0, Math.ceil(s.track.length * 0.72 - s.player.s)) + ' m';
    }
    if (this.mode === 'attack') $('#timer').previousElementSibling.textContent = 'Time left';
    $('#timer').textContent = clock(
      this.mode === 'attack'
        ? Math.max(0, s.targetTime - s.time)
        : this.mode === 'checkpoint'
          ? Math.max(0, s.sectorTime)
          : this.mode === 'stunt'
            ? Math.max(0, 100 - s.time)
            : s.time,
    );
    if (['checkpoint', 'stunt'].includes(this.mode))
      $('#timer').previousElementSibling.textContent = 'Time left';
    if (this.mode === 'drag')
      $('#lap').textContent = Math.min(402, Math.max(0, Math.floor(s.player.s))) + ' m';
    if (this.mode === 'drag') $('#lap').previousElementSibling.textContent = 'Sprint';
    $('#gear').textContent = s.speed < -0.1 ? 'R' : s.gear;
    $('#rpm').textContent = Math.round(s.rpm / 10) * 10 + ' RPM';
    const rev = $('#revs i');
    rev.style.width = s.rpm / 85 + '%';
    rev.style.setProperty('--rpm-size', 850000 / s.rpm + '%');
    $('#speed').textContent = Math.round(Math.abs(s.speed) * 3.6);
    $('#score').textContent = this.mode === 'police' ? Math.round(s.heat) + '%' : Math.floor(s.drift);
    if (this.mode === 'police') {
      $('#rank').previousElementSibling.textContent = 'Wanted';
      $('#rank').textContent = '★'.repeat(s.wanted);
      $('#lap').previousElementSibling.textContent = 'Escape';
      $('#lap').textContent = Math.ceil(Math.max(0, 75 - s.time)) + 's';
    }
    if (this.mode === 'endurance') {
      const pit = $('.pit');
      pit.disabled = s.pitTime > 0 || s.lap === s.laps;
      pit.textContent = s.pitTime ? s.pitTime.toFixed(1) : s.boxNext ? 'BOX ✓' : 'PIT';
      pit.setAttribute('aria-pressed', String(s.boxNext));
      $('#rank').previousElementSibling.textContent = s.pitTime ? 'Service' : 'Position';
      $('#score').previousElementSibling.textContent = 'Tyres';
      $('#score').textContent = Math.round(100 - 100 * s.wear) + '%';
      $('#gear').textContent = s.pitTime ? 'P' : $('#gear').textContent;
    }
    if (this.mode === 'checkpoint') $('#score').textContent = s.checkpoint + ' / 8';
    if (this.mode === 'stunt') $('#score').textContent = s.style + ' / 600';
    if (this.mode === 'drag')
      $('#score').textContent = Math.max(0, Math.ceil(402 - s.player.s)) + ' left';
    if (this.mode === 'rush') {
      $('#score').previousElementSibling.textContent = 'Close passes';
      $('#score').textContent = s.near + ' / 3';
    }
    if (this.mode === 'tour') {
      $('#score').previousElementSibling.textContent = 'Qualify';
      $('#score').textContent = 'P' + [1, 2, 2, 3, 4][s.drivers.length - 2];
    }
    $('#integrity').textContent =
      (this.mode === 'endurance'
        ? s.pitTime
          ? 'SERVICE'
          : Math.ceil(s.fuel * 100) + '% FUEL'
        : this.options.driving.toUpperCase()) +
      '  /  ' +
      Math.round(100 - s.damage * 100) +
      '% BODY';
    if (this.mode === 'police')
      $('#integrity').textContent =
        'HEAT ' + Math.round(s.heat) + '% · ' + Math.round(100 - s.damage * 100) + '% BODY';
    if (this.mode === 'endurance' && innerWidth < 760)
      $('#integrity').textContent =
        (s.pitTime ? 'PIT' : Math.ceil(100 * s.fuel) + '% FUEL') +
        ' · ' +
        Math.round(100 - s.wear * 100) +
        '% TYRES';
    $('#nitro').style.width = s.nitro + '%';
    $('#meterLabel').textContent =
      s.boost === 'nitro' && s.boostAge > 0.3 && s.boostAge < 0.98
        ? 'Tap boost again'
        : s.boost ||
          (s.drafting ? 'Slipstream' : s.shortcut ? 'Shortcut' : 'Nitro ' + Math.round(s.nitro) + '%');
    $('#fx').className = s.boost && !this.options.reduce ? 'boost ' + s.boost : '';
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
    if (e === 'beacon') {
      this.message('Light gate ' + p + ' / ' + this.sim.track.gates.length + ' · Nitro restored');
      this.audio.event('perfect');
    }
    if (e === 'lap') this.message('Lap ' + this.sim.lapTimes.length + ' · ' + clock(p));
    const names = {
      box: 'Pit at next lap line',
      cancelBox: 'Pit cancelled',
      service: 'Refuel · Tyres · Repairs',
      release: 'Go! Service complete',
      lowFuel: 'Low fuel · Tap PIT or press P',
      wanted: 'Wanted level ' + p,
      nitro: 'Nitro',
      perfect: 'Perfect nitro',
      shockwave: 'Shockwave',
      roll: 'Barrel roll',
      jump: 'Airborne',
      spin: '360° spin',
      gate: 'Gate ' + p + ' / 8',
      closePass: 'Near miss · +6 nitro',
      land: 'Landing ×' + this.sim.combo + ' · +15 nitro',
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
    if (this.options.battery && raw < 0.032) return;
    this.last = t;
    if (!['racing', 'countdown', 'replay'].includes(this.state)) return;
    const dt = clamp(raw, 0, 0.15);
    this.visual.adapt(dt);
    if (this.profile.settings.showFPS) {
      this.fpsAge += raw;
      this.fpsCount++;
      if (this.fpsAge >= 1) {
        $('#perf').textContent = Math.round(this.fpsCount / this.fpsAge) + ' FPS';
        this.fpsAge = 0;
        this.fpsCount = 0;
      }
    }
    if (this.introTime > 0) {
      this.introTime -= Math.min(raw, 0.5);
      this.visual.shot = 4.8 - this.introTime;
      this.visual.renderRace(this.sim, dt);
      if (this.introTime <= 0) this.skipIntro();
      return;
    }
    if (this.state === 'replay') {
      this.playTime +=
        dt *
        (this.options.cinema && !this.options.reduce && this.playTime > this.sim.time - 1.5 ? 0.48 : 1);
      const a = this.sim.replay;
      if (this.playTime >= a.at(-1).t) {
        this.endReplay();
        return;
      }
      while (this.ri < a.length - 2 && a[this.ri + 1].t <= this.playTime) this.ri++;
      const first = a[this.ri],
        next = a[this.ri + 1],
        k = clamp((this.playTime - first.t) / Math.max(0.001, next.t - first.t), 0, 1),
        f = { t: this.playTime };
      for (const key of this.mode === 'roam'
        ? ['x', 'z', 'heading', 's', 'l', 'h', 'k']
        : ['s', 'l', 'h', 'k'])
        f[key] = first[key] + (next[key] - first[key]) * k;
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
    const remaining = this.sim.laps * this.sim.track.length - this.sim.player.s;
    const photoFinish =
      this.sim.laps &&
      remaining < 29 &&
      remaining > 0 &&
      this.sim.speed > 18 &&
      !this.options.reduce &&
      this.options.cinema &&
      !this.room;
    const slow = !this.options.reduce && this.sim.air && this.sim.air < 0.4 && !this.room;
    this.acc += dt * (photoFinish ? 0.52 : slow ? 0.78 : 1);
    while (this.acc >= 1 / 60 && !this.sim.done) {
      this.sim.step(1 / 60, input);
      if (!this.sim.done) this.ghostRecorder?.record(this.sim);
      this.acc -= 1 / 60;
    }
    this.visual.renderRace(this.sim, dt, null, this.racePeers());
    if (this.state !== 'racing') return;
    this.audio.update(
      {
        powertrain: this.sim,
        carClass: this.car.category || this.car.class,
        tunnel:
          (this.sim.player.s / this.sim.track.length) % 1 > 0.805 &&
          (this.sim.player.s / this.sim.track.length) % 1 < 0.866,
        speed: Math.abs(this.sim.speed),
        speedMax: this.sim.stats.max,
        throttle: this.sim.pitTime ? 0 : input.gas,
        drift: this.sim.drifting,
        boost: !!this.sim.boost,
        theme: this.sim.track.climate?.rain ? 'rain' : this.track.id,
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
            if (v.players.length < 2 && !v.order.length) this.sim.result('Other drivers left', false);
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
    if (this.introTime > 0) {
      this.skipIntro();
      if (a !== 'autoPause') return;
    }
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
    if (a === 'upgear' || a === 'downgear') this.sim.changeGear(a === 'upgear' ? 1 : -1);
    if (a === 'pit' && this.state === 'racing') this.sim.requestStop();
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
    $('#drive').dataset.mode = mode;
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
    this.skipIntro();
    this.token++;
    cancelAnimationFrame(this.raf);
    this.keys.active = false;
    this.keys.clear();
    this.audio.update({ active: false }, 0.02);
    clearTimeout(this.msgTimer);
    this.visual.clean();
    this.state = 'idle';
    $('#hud').replaceChildren();
    $('#touch').replaceChildren();
    $('#event').textContent = '';
    this.sim = null;
    this.room = null;
    this.ghost = null;
    this.ghostRecorder = null;
    $('#hud').hidden = $('#touch').hidden = false;
    $('.replaybtn')?.remove();
    $('#fx').className = '';
  }
}
