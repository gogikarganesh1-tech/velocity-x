import { TRACKS } from './course-data.js';
import {
  CARS,
  MODES,
  ACH,
  load,
  save,
  level,
  stats,
  unlocked,
  reward,
  day,
  clock,
  safe,
} from './data.js';
import { icon, logo } from './icons.js';
import { Visuals } from './render.js';
import { Race } from './race.js';
import { RaceAudio } from './audio.js';
import { RoomClient } from './network.js';

const $ = (selector) => document.querySelector(selector);
const profile = load(),
  audio = new RaceAudio();
let visuals,
  race,
  page = 'hub',
  selected = 8,
  mode = 'classic',
  vehicle = 0,
  modal = '',
  result,
  prize,
  room,
  lobbyTimer,
  showroomFrame;
const track = () => TRACKS[selected],
  car = () => CARS.find((c) => c.id === profile.car) || CARS[0];
const setup = (c) =>
  (profile.custom[c.id] ||= c.rounds
    ? { bodyKit: 2, spoiler: 1, wheels: 1, neon: '#34dfff' }
    : { spoiler: Number(c.modelIndex >= 7) });
const number = (n) => n.toLocaleString();
const carImage = (c) => './assets/models/rear-' + String(c.modelIndex + 1).padStart(2, '0') + '.webp';
const image = (t) => (t.id === 'neon' ? './assets/neon-hero.webp' : './assets/track-' + t.id + '.webp');
const modeName = () => MODES.find((m) => m.id === mode)?.name || 'Multiplayer';
const button = (action, label, glyph = '', kind = '', value = '', disabled = false) =>
  '<button class="btn ' +
  kind +
  '" data-action="' +
  action +
  '" data-value="' +
  value +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  (glyph ? icon(glyph) : '') +
  label +
  '</button>';
const small = (action, label, glyph) =>
  '<button class="icon" data-action="' +
  action +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(glyph) +
  '</button>';
const link = (action, label, glyph) =>
  '<button class="link" data-action="' + action + '">' + icon(glyph, 15) + label + '</button>';
const meta = (glyph, label) => '<span>' + icon(glyph, 15) + label + '</span>';
const heading = (title, extra = '') =>
  '<div class="bar"><h1 class="display">' + title + '</h1>' + extra + '</div>';
const section = (title, extra = '') =>
  '<div class="sechead"><h2 class="sectionname">' + title + '</h2>' + extra + '</div>';
const meter = (v) =>
  '<div class="meter"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i></div>';
const wallet = (n) => '<span class="wallet">' + icon('credit') + number(n) + '</span>';
const footer = () =>
  '<footer class="footer"><div class="keyhelp"><span><kbd>W A S D</kbd> Drive</span><span><kbd>Space</kbd> Drift</span><span><kbd>Shift</kbd> Nitro</span></div><div>' +
  link('help', 'Controls', 'pad') +
  link('board', 'Leaderboard', 'leader') +
  link('online', 'Multiplayer', 'network') +
  '</div></footer>';
function toast(message) {
  const e = $('#toast');
  e.textContent = message;
  e.className = 'on';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (e.className = ''), 3000);
}
function persist() {
  if (!save(profile)) toast('Storage unavailable. Progress lasts for this session.');
}
const tour = [...TRACKS.slice(8), ...TRACKS.slice(0, 8)];
function route(t) {
  const points = t.mapPoints.map((p) => [Math.round(p.x), Math.round(-p.z)]);
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]);
  const box = [
    Math.min(...x) - 30,
    Math.min(...y) - 30,
    Math.max(...x) - Math.min(...x) + 60,
    Math.max(...y) - Math.min(...y) + 60,
  ];
  return `<svg class="route" aria-hidden="true" viewBox="${box.join(' ')}"><polygon points="${points.join(' ')}" fill="none" stroke="white" stroke-width="2" vector-effect="non-scaling-stroke"/><circle r="21" fill="#ff3054"/></svg>`;
}
function cards(list = tour, career = false) {
  return (
    '<div class="tracks">' +
    list
      .map((t) => {
        const i = TRACKS.indexOf(t);
        const cleared = profile.careerCleared.includes(t.id),
          active = !career && i === selected;
        return (
          '<button class="track ' +
          (active ? 'selected' : '') +
          '" data-action="' +
          (career ? 'careerRun' : 'track') +
          '" data-value="' +
          i +
          '" aria-label="' +
          safe(t.title) +
          '"><div class="thumb"><img loading="lazy" alt="" src="' +
          image(t) +
          '">' +
          route(t) +
          (active
            ? '<span class="sel">' + icon('check', 10) + ' Selected</span>'
            : i >= 8
              ? '<span class="sel fresh">NEW</span>'
              : '') +
          '</div><div class="cardbody"><span class="loc">' +
          icon('pin', 12) +
          safe(t.country) +
          '</span><h3 class="cardname">' +
          safe(t.title) +
          '</h3><div class="cardmeta">' +
          meta('road', t.lengthKm.toFixed(2) + ' km') +
          meta(
            career ? 'flag' : t.weather.includes('rain') ? 'rain' : 'sun',
            career ? 'Round ' + (i + 1) + (cleared ? ' · Cleared' : '') : safe(t.weather),
          ) +
          '</div></div></button>'
        );
      })
      .join('') +
    '</div>'
  );
}
function modeCards() {
  return (
    '<div class="modegrid">' +
    MODES.map(
      (m) =>
        '<button class="modecard ' +
        (m.id === mode ? 'chosen' : '') +
        '" data-action="mode" data-value="' +
        m.id +
        '" aria-pressed="' +
        (m.id === mode) +
        '">' +
        icon(m.icon, 22) +
        '<h3>' +
        m.name +
        '</h3><p>' +
        m.desc +
        '</p></button>',
    ).join('') +
    '<button class="modecard online-card" data-action="online">' +
    icon('network', 22) +
    '<h3>Multiplayer</h3><p>Create or join a room with friends.</p></button></div>'
  );
}
function hub() {
  const t = track(),
    active = car(),
    raceType = MODES.find((m) => m.id === mode),
    modeCount = MODES.length + 1;
  const today = Math.min(2, profile.daily[day()] || 0);
  return `<div class="race-layout">
  <section class="hero">
   <div class="hero-bg" style="background-image:url(${selected ? image(t) : './assets/tokyo-hero.webp'})"></div>
   <div class="edition"><i></i>WORLD TOUR &nbsp; / &nbsp; 02</div>
   <div class="herocopy">
    <span class="glabel">${safe(t.weather)} · ${safe(t.country)}</span>
    <h1 class="${t.title.length > 14 ? 'long' : ''}">${t.id === 'neon' ? 'Neon <br>Night City' : safe(t.title)}</h1>
    <div class="meta">${meta('pin', safe(t.location))}${meta('road', t.lengthKm.toFixed(2) + ' km')}</div>
    <div class="actions">${button('start', 'Start race', 'play', 'primary')}${button('modes', 'Change mode', 'layers', 'secondary')}</div>
   </div>
   <div class="pager"><small>${tour.indexOf(t) + 1} / ${TRACKS.length}</small>${small('prev', 'Previous circuit', 'left')}${small('next', 'Next circuit', 'right')}</div>
  </section>
  <aside class="race-sidebar" aria-label="Race setup">
   <button class="setup-card" data-action="modes">
    <span class="glabel">Race mode</span>
    <strong>${icon(raceType.icon, 20)}${raceType.name}</strong>
    <span>${raceType.desc}</span>
    <span class="setup-link">${modeCount} modes ${icon('right', 15)}</span>
   </button>
   <button class="setup-card setup-car" data-action="garage">
    <span class="glabel">Active car · Class ${active.class}</span>
    <strong>${active.name}</strong>
    <img src="${carImage(active)}" alt="">
    <span class="setup-link">Open garage ${icon('right', 15)}</span>
   </button>
  </aside>
 </div>
 ${section('World circuits')}${cards()}
 <section class="panel daily-card" aria-label="Daily challenge">
  <div><span class="glabel">Daily challenge</span><h3>Double finish</h3><span class="muted">Complete two events today</span></div>
  <div><div class="row"><b>${today} / 2</b>${wallet(400)}</div>${meter(today * 50)}</div>
 </section>${footer()}`;
}
function garage() {
  const c = CARS[vehicle],
    v = setup(c),
    s = stats(c, v);
  const stat = (label, value, width) =>
    '<div class="stat"><span>' + label + '</span>' + meter(width) + '<b>' + value + '</b></div>';
  const options = (key, label, values) =>
    '<div class="formlabel">' +
    label +
    '</div><div class="options">' +
    values
      .map(
        ([val, name]) =>
          '<button class="option ' +
          ((v[key] ?? 0) == val ? 'chosen' : '') +
          '" data-action="cosmetic" data-value="' +
          key +
          '|' +
          val +
          '">' +
          name +
          '</button>',
      )
      .join('') +
    '</div>';
  return (
    heading(
      'Garage',
      '<span class="pill">' +
        CARS.filter((x) => unlocked(profile, x)).length +
        ' / ' +
        CARS.length +
        ' unlocked</span>',
    ) +
    '<div class="garagegrid"><div class="garagebox"><div id="garage"></div><div class="garagecap"><span class="glabel">Class ' +
    c.class +
    '</span><h2 class="modelname">' +
    c.name +
    '</h2></div><div class="garagefoot row"><small>Drag to rotate</small>' +
    button('doors', 'Open doors', 'car') +
    '</div></div><section class="panel"><span class="glabel">Performance</span><h3>' +
    c.name +
    '</h3>' +
    stat('Top speed', Math.round(s.max * 3.6), s.max / 1.12) +
    stat('Acceleration', s.accel.toFixed(1), s.accel * 4) +
    stat('Handling', Math.round(s.handling * 80), s.handling * 72) +
    stat('Nitro', Math.round(s.nitro), s.nitro) +
    '<p class="muted">Speed in km/h · Acceleration in m/s²</p><div class="actions">' +
    (!unlocked(profile, c)
      ? button(
          'career',
          'Clear ' + c.rounds + ' career round' + (c.rounds === 1 ? '' : 's'),
          'trophy',
          'primary',
        )
      : button(
          'equip',
          c.id === profile.car ? 'Equipped' : 'Equip car',
          'check',
          'primary',
          '',
          c.id === profile.car,
        ) + button('upgrades', 'Upgrades', 'settings')) +
    '</div></section></div>' +
    section('Vehicle selection') +
    '<div class="fleet">' +
    CARS.map(
      (x, i) =>
        '<button class="' +
        (i === vehicle ? 'chosen' : '') +
        '" data-action="vehicle" data-value="' +
        i +
        '" aria-pressed="' +
        (i === vehicle) +
        '"><img src="' +
        carImage(x) +
        '" alt="" loading="lazy"><small>Class ' +
        x.class +
        (profile.car === x.id
          ? ' · Equipped'
          : !unlocked(profile, x)
            ? ' · Clear ' + x.rounds + ' round' + (x.rounds === 1 ? '' : 's')
            : '') +
        '</small><strong>' +
        x.name +
        '</strong></button>',
    ).join('') +
    '</div>' +
    section('Customization') +
    '<div class="panel"><div class="formlabel">Paint</div><div class="swatches">' +
    [...new Set([c.color, '#ff581c', '#23c7df', '#dee8f0', '#37414d', '#a674f2', '#91d658', '#e54f76'])]
      .map(
        (color) =>
          '<button aria-label="Paint ' +
          color +
          '" style="background:' +
          color +
          '" class="swatch ' +
          ((v.paint || c.color) === color ? 'chosen' : '') +
          '" data-action="paint" data-value="' +
          color +
          '"></button>',
      )
      .join('') +
    '</div>' +
    options('wheels', 'Wheels', [
      [0, 'Alloy'],
      [1, 'Graphite'],
      [2, 'Bronze'],
    ]) +
    options('bodyKit', 'Body kit', [
      [0, 'Standard'],
      [1, 'Sport'],
      [2, 'Aero'],
    ]) +
    options('spoiler', 'Rear wing', [
      [0, 'Street'],
      [1, 'Track'],
    ]) +
    options('neon', 'Underglow', [
      [0, 'Off'],
      ['#34dfff', 'Cyan'],
      ['#ff6534', 'Orange'],
    ]) +
    '</div>' +
    footer()
  );
}
function ready() {
  if (visuals) return;
  visuals = new Visuals();
  race = new Race(visuals, audio, profile, {
    toast,
    exit,
    close,
    paused,
    results,
    onlineControls: () =>
      show(
        'onlineControls',
        'Online race',
        '<p>The race clock is live.</p><div class="actions">' +
          button('close', 'Keep racing', 'play', 'primary') +
          button('exit', 'Leave race', 'close') +
          '</div>',
      ),
    finished: (r) => {
      result = r;
      prize = reward(profile, result);
      persist();
      results();
    },
  });
}
function draw(reset = false) {
  cancelAnimationFrame(showroomFrame);
  if (visuals?.kind === 'garage') visuals.clean();
  $('#top').innerHTML =
    '<button class="brand" data-action="hub" aria-label="Velocity X race hub">' +
    logo +
    '<span>VELOCITY<i>X</i></span><b class="version">2.0</b></button><nav aria-label="Main navigation">' +
    [
      ['hub', 'Race hub', 'hub'],
      ['events', 'Modes', 'layers'],
      ['garage', 'Garage', 'car'],
      ['career', 'Career', 'trophy'],
    ]
      .map(
        ([id, name, glyph]) =>
          '<button class="navitem ' +
          (page === id ? 'active' : '') +
          '" data-action="' +
          id +
          '">' +
          icon(glyph) +
          name +
          '</button>',
      )
      .join('') +
    '</nav><div class="headtools">' +
    wallet(profile.credits) +
    '<button class="profile" data-action="driver" aria-label="Driver profile"><span class="avatar">' +
    icon('user') +
    '</span><small>LV. ' +
    String(level(profile)).padStart(2, '0') +
    '</small></button>' +
    small('settings', 'Settings', 'settings') +
    '</div>';
  const content =
    page === 'hub'
      ? hub()
      : page === 'garage'
        ? garage()
        : page === 'events'
          ? heading('Game modes') + modeCards() + footer()
          : page === 'career'
            ? heading(
                'Career championship',
                '<span class="pill">' +
                  profile.careerCleared.length +
                  ' / ' +
                  TRACKS.length +
                  ' rounds</span>',
              ) +
              '<p class="muted">Race the rounds in any order. Finish in the top three to clear a round. Unlock Class X cars at 1, 3 and 5 clears.</p>' +
              cards(TRACKS, true) +
              footer()
            : heading('World circuits', button('hub', 'Race hub', 'hub')) + cards() + footer();
  $('#menu').innerHTML = '<div class="wrap">' + content + '</div>';
  if (reset) window.scrollTo(0, 0);
  const host = $('#garage');
  if (!host) return;
  let last = 0;
  const frame = (now) => {
    if (!host.isConnected || !$('#drive').hidden) return;
    showroomFrame = requestAnimationFrame(frame);
    const r = host.getBoundingClientRect();
    if (
      document.hidden ||
      r.bottom < 0 ||
      r.top > innerHeight ||
      now - last < (visuals && !visuals.renderer ? 110 : 32)
    )
      return;
    ready();
    if (visuals.host !== host) {
      const c = CARS[vehicle];
      visuals.garage(host, c, setup(c), profile.settings);
    }
    visuals.frameGarage(Math.min(0.07, (now - last) / 1000));
    last = now;
  };
  showroomFrame = requestAnimationFrame(frame);
}
let priorFocus;
function show(id, title, body, wide = false) {
  const o = $('#overlay'),
    d = $('#dialog');
  if (o.hidden) priorFocus = document.activeElement;
  modal = id;
  o.hidden = false;
  d.className = wide ? 'wide' : '';
  d.innerHTML =
    '<div class="dialoghead"><h2 id="modalTitle">' +
    safe(title) +
    '</h2>' +
    (['pause', 'results'].includes(id) ? '' : small('close', 'Close', 'close')) +
    '</div>' +
    body;
  d.focus({ preventScroll: true });
}
function close() {
  if (modal === 'lobby' && room) {
    clearInterval(lobbyTimer);
    room.leave();
    room = null;
  }
  modal = '';
  $('#overlay').hidden = true;
  priorFocus?.isConnected && priorFocus.focus({ preventScroll: true });
}
function details() {
  const t = track();
  show(
    'details',
    t.title,
    '<img class="photosmall" alt="" src="' +
      image(t) +
      '"><p>' +
      safe(t.description) +
      '</p><div class="actions">' +
      button('start', 'Start race', 'play', 'primary') +
      button('modes', 'Game modes', 'layers') +
      '</div>',
  );
}
function modes() {
  show('modes', 'Choose a race mode', modeCards(), true);
}
function help() {
  show(
    'help',
    'Driving controls',
    '<div class="rec">Accelerate / brake & reverse <b>W / S or ↑ / ↓</b></div><div class="rec">Steer <b>A / D or ← / →</b></div><div class="rec">Drift / nitro <b>Space / Shift</b></div><div class="rec">Look back <b>V</b></div><div class="rec">Camera / reset / pause <b>C / R / Esc</b></div><p>Hold drift while steering. Tap nitro again during the timing window for perfect nitro or a full-bar shockwave. Hold drift on a straight ramp for a 360. Angled ramps trigger barrel rolls.</p><p>On mobile, rotate to landscape and use both thumbs. On gamepad use the left stick and triggers, A for nitro, X for drift, Y for camera, View to reset and Menu to pause.</p>',
  );
}
function settings() {
  const s = profile.settings;
  const row = (key, title, control) =>
    '<div class="setting"><label for="' + key + '">' + title + '</label>' + control + '</div>';
  const select = (key, title, choices) =>
    row(
      key,
      title,
      '<select id="' +
        key +
        '" data-setting="' +
        key +
        '">' +
        choices
          .map((x) => '<option ' + (x === s[key] ? 'selected' : '') + '>' + x + '</option>')
          .join('') +
        '</select>',
    );
  const check = (key, title) =>
    row(
      key,
      title,
      '<input id="' +
        key +
        '" data-setting="' +
        key +
        '" type="checkbox" ' +
        (s[key] ? 'checked' : '') +
        '>',
    );
  const range = (key, title) =>
    row(
      key,
      title,
      '<input id="' +
        key +
        '" data-setting="' +
        key +
        '" type="range" min="0" max="1" step=".05" value="' +
        s[key] +
        '">',
    );
  show(
    'settings',
    'Settings',
    select('quality', 'Graphics quality', ['Auto', 'Low', 'Medium', 'High', 'Ultra']) +
      select('difficulty', 'AI difficulty', ['Easy', 'Normal', 'Hard']) +
      check('dayCycle', 'Day / night cycle (3D)') +
      check('assist', 'Steering assist') +
      check('autoGas', 'Touch auto-accelerate') +
      check('tilt', 'Tilt steering') +
      check('haptics', 'Collision vibration') +
      range('master', 'Master volume') +
      range('music', 'Music') +
      range('effects', 'Sound effects') +
      '<div class="actions">' +
      button('fullscreen', 'Full screen', 'screen') +
      button('driver', 'Driver profile', 'user') +
      button('help', 'Controls', 'pad') +
      '</div>',
  );
}
function driver() {
  show(
    'driver',
    'Driver profile',
    '<form id="driverForm"><label for="driverName">Driver name</label><div class="actions"><input id="driverName" maxlength="20" value="' +
      safe(profile.name) +
      '" required><button class="btn">Save name</button></div></form><p>Level ' +
      level(profile) +
      ' · ' +
      number(profile.xp) +
      ' XP · ' +
      profile.totals.wins +
      ' wins</p>' +
      meter((profile.xp % 500) / 5) +
      '<div class="actions">' +
      button('ach', 'Achievements', 'trophy') +
      button('board', 'Leaderboard', 'leader') +
      '</div>',
  );
}
function board(t = track().id, m = 'quick') {
  const records = profile.records
    .filter((r) => r.track === t && r.mode === m)
    .sort((a, b) => a.time - b.time)
    .slice(0, 10);
  show(
    'board',
    'Local leaderboard',
    '<div class="tabbar"><select id="boardTrack" aria-label="Leaderboard circuit">' +
      TRACKS.map(
        (x) =>
          '<option value="' + x.id + '" ' + (x.id === t ? 'selected' : '') + '>' + x.title + '</option>',
      ).join('') +
      '</select><select id="boardMode" aria-label="Leaderboard event">' +
      MODES.filter((x) => ['quick', 'classic', 'career', 'trial'].includes(x.id))
        .map(
          (x) =>
            '<option value="' +
            x.id +
            '" ' +
            (x.id === m ? 'selected' : '') +
            '>' +
            x.name +
            '</option>',
        )
        .join('') +
      '</select></div>' +
      (records.length
        ? records
            .map(
              (r, i) =>
                '<div class="rec"><b>' +
                (i + 1) +
                '. ' +
                safe(r.name) +
                '</b><span>' +
                clock(r.time) +
                '</span></div>',
            )
            .join('')
        : '<p>Complete an event to post a time on this device.</p>'),
  );
}
function upgrades() {
  const c = CARS[vehicle],
    u = (setup(c).upgrades ||= {});
  show(
    'upgrades',
    c.name + ' upgrades',
    ['engine', 'acceleration', 'handling', 'nitro']
      .map((k) => {
        const n = u[k] || 0,
          cost = 200 + 200 * n;
        return (
          '<div class="rec"><span style="text-transform:capitalize">' +
          k +
          '<small>Level ' +
          n +
          ' / 5</small></span>' +
          button(
            'upgrade',
            n >= 5 ? 'Max level' : number(cost),
            'credit',
            '',
            k,
            n >= 5 || profile.credits < cost,
          ) +
          '</div>'
        );
      })
      .join('') +
      '<p>' +
      wallet(profile.credits) +
      '</p>',
  );
}
function paused() {
  show(
    'pause',
    'Race paused',
    '<p>' +
      safe(track().title) +
      ' · ' +
      modeName() +
      '</p><div class="actions">' +
      button('resume', 'Resume race', 'play', 'primary') +
      button('start', 'Restart', 'flag') +
      button('exit', 'Race hub', 'hub') +
      (race.mode === 'free' ? button('endDrive', 'Finish drive', 'check') : '') +
      '</div>',
  );
}
function results() {
  const r = result;
  show(
    'results',
    'Race results',
    '<span class="glabel">' +
      safe(track().title) +
      '</span><h3 class="result">' +
      safe(r.reason) +
      '</h3><p>' +
      (r.competitive ? 'Position ' + r.place : modeName()) +
      '</p><div class="facts"><div><small>Time</small><b>' +
      clock(r.time) +
      '</b></div><div><small>Drift points</small><b>' +
      r.drift +
      '</b></div><div><small>Stunts</small><b>' +
      r.stunts +
      '</b></div></div><p>' +
      prize.credits +
      ' race credits · ' +
      prize.xp +
      ' XP' +
      (prize.daily ? ' · Daily bonus +400' : '') +
      '</p>' +
      (r.lapTimes?.length ? '<p>Best lap · ' + clock(Math.min(...r.lapTimes)) + '</p>' : '') +
      (prize.cars.length ? '<p class="glabel">New car · ' + prize.cars.join(', ') + '</p>' : '') +
      (r.ghostSaved ? '<p>New personal-best ghost saved for this circuit.</p>' : '') +
      (prize.achievements.length ? '<p>Unlocked · ' + prize.achievements.join(', ') + '</p>' : '') +
      '<div class="actions">' +
      button('exit', 'Race hub', 'hub', 'primary') +
      (r.mode === 'multi' ? '' : button('start', 'Race again', 'flag')) +
      button('replay', 'Replay', 'camera', '', '', race.sim.replay.length < 2) +
      '</div>',
  );
}
async function start(network = null) {
  if (modal === 'lobby') modal = '';
  close();
  ready();
  cancelAnimationFrame(showroomFrame);
  await race.start(track(), network ? 'multi' : mode, car(), network);
}
function exit() {
  if (room) {
    room.leave();
    room = null;
  }
  clearInterval(lobbyTimer);
  close();
  race?.stop();
  $('#drive').hidden = true;
  $('#top').hidden = $('#menu').hidden = false;
  page = 'hub';
  draw(true);
}
function online() {
  show(
    'online',
    'Multiplayer rooms',
    '<p>Connect to a room server to race real drivers. Leave the room code blank to create a room.</p><form id="roomForm"><div class="setting"><label for="server">Server address</label><input id="server" type="url" placeholder="https://room-server" required></div><div class="setting"><label for="roomCode">Room code</label><input id="roomCode" maxlength="6" placeholder="ABC123"></div><div class="actions"><button class="btn primary" type="submit">Connect</button></div><p id="roomStatus" role="status"></p></form><p class="muted">The source download includes the room server and setup instructions.</p>',
  );
}
function lobby(v) {
  show(
    'lobby',
    'Room ' + v.room,
    '<p>' +
      safe(TRACKS.find((t) => t.id === v.track)?.title || v.track) +
      ' · 2 laps</p>' +
      v.players
        .map(
          (p) =>
            '<div class="rec"><b>' +
            safe(p.name) +
            '</b><small>' +
            (p.id === v.host ? 'Host' : 'Driver') +
            '</small></div>',
        )
        .join('') +
      '<div class="actions">' +
      (v.host === v.id
        ? button('roomStart', 'Start race', 'play', 'primary', '', v.players.length < 2)
        : '') +
      button('close', 'Leave room', 'close') +
      '</div>' +
      (v.players.length < 2 ? '<p>Share the server address and room code with another driver.</p>' : ''),
  );
}
async function poll() {
  const net = room;
  if (!net || modal !== 'lobby' || net.pending) return;
  try {
    const v = await net.sync();
    if (room !== net || !v) return;
    if (v.start) {
      clearInterval(lobbyTimer);
      selected = TRACKS.findIndex((t) => t.id === v.track);
      await start(net);
    } else if (
      v.players.length !== document.querySelectorAll('#dialog .rec').length ||
      (v.host === v.id && !$('#dialog [data-action=roomStart]'))
    )
      lobby(v);
  } catch {
    close();
    toast('Room service disconnected.');
  }
}
document.addEventListener('submit', async (e) => {
  if (e.target.id === 'driverForm') {
    e.preventDefault();
    profile.name = $('#driverName').value.trim().slice(0, 20) || 'Rookie';
    persist();
    driver();
  }
  if (e.target.id === 'roomForm') {
    e.preventDefault();
    const b = e.target.querySelector('button');
    b.disabled = true;
    try {
      const net = new RoomClient($('#server').value.trim());
      const v = await net.join({
        track: track().id,
        name: profile.name,
        model: car().modelIndex,
        room: $('#roomCode').value.trim(),
      });
      if (modal !== 'online') {
        net.leave();
        return;
      }
      room = net;
      lobby(v);
      lobbyTimer = setInterval(poll, 600);
    } catch (err) {
      if ($('#roomStatus')) $('#roomStatus').textContent = err.message;
    } finally {
      b.disabled = false;
    }
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target,
    k = el.dataset.setting;
  if (k) {
    let v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
    if (k === 'tilt' && v) {
      try {
        if (!window.DeviceOrientationEvent) throw Error();
        if (
          typeof DeviceOrientationEvent.requestPermission === 'function' &&
          (await DeviceOrientationEvent.requestPermission()) !== 'granted'
        )
          throw Error();
      } catch {
        el.checked = false;
        v = false;
        toast('Tilt steering is unavailable. Use the steering buttons.');
      }
    }
    profile.settings[k] = v;
    persist();
    audio.setVolumes(profile.settings);
    if (k === 'quality') draw();
    return;
  }
  if (el.id === 'boardMode' || el.id === 'boardTrack')
    board($('#boardTrack').value, $('#boardMode').value);
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  const { action: a, value: v } = b.dataset;
  if (['hub', 'events', 'garage', 'career', 'circuits'].includes(a)) {
    close();
    page = a;
    if (a === 'garage') vehicle = CARS.indexOf(car());
    draw(true);
    return;
  }
  const c = CARS[vehicle];
  switch (a) {
    case 'close':
      close();
      break;
    case 'details':
      details();
      break;
    case 'modes':
      modes();
      break;
    case 'settings':
      settings();
      break;
    case 'help':
      help();
      break;
    case 'driver':
      driver();
      break;
    case 'board':
      board();
      break;
    case 'ach':
      show(
        'ach',
        'Achievements',
        ACH.map(
          ([id, n, d, credits]) =>
            '<div class="rec"><div><b>' +
            n +
            '</b><small>' +
            d +
            '</small></div><span>' +
            icon(profile.earned.includes(id) ? 'check' : 'credit') +
            ' ' +
            credits +
            '</span></div>',
        ).join(''),
      );
      break;
    case 'mode':
      mode = v;
      close();
      page = 'hub';
      draw(true);
      break;
    case 'prev':
    case 'next':
      selected = TRACKS.indexOf(
        tour[(tour.indexOf(track()) + tour.length + (a === 'prev' ? -1 : 1)) % tour.length],
      );
      draw();
      break;
    case 'track':
      selected = +v;
      page = 'hub';
      draw();
      details();
      break;
    case 'careerRun':
      selected = +v;
      mode = 'career';
      await start();
      break;
    case 'vehicle':
      vehicle = +v;
      draw();
      break;
    case 'doors':
      if (visuals?.kind === 'garage') {
        visuals.doors = !visuals.doors;
        b.innerHTML = icon('car') + (visuals.doors ? 'Close doors' : 'Open doors');
      }
      break;
    case 'equip':
      if (!unlocked(profile, c)) break;
      profile.car = c.id;
      persist();
      draw();
      toast(c.name + ' equipped');
      break;
    case 'paint':
    case 'cosmetic':
      {
        const o = setup(c);
        if (a === 'paint') o.paint = v;
        else {
          const [key, val] = v.split('|');
          o[key] = val.startsWith('#') ? val : Number(val);
        }
        persist();
        draw();
      }
      break;
    case 'upgrades':
      upgrades();
      break;
    case 'upgrade': {
      const u = (setup(c).upgrades ||= {}),
        n = u[v] || 0,
        cost = 200 + 200 * n;
      if (n < 5 && profile.credits >= cost) {
        profile.credits -= cost;
        u[v] = n + 1;
        persist();
        draw();
        upgrades();
      }
      break;
    }
    case 'fullscreen':
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          try {
            await screen.orientation?.lock?.('landscape');
          } catch {}
        } else toast('Rotate to landscape or install the game on your Home Screen.');
      } catch {
        toast('Full screen is unavailable in this browser.');
      }
      break;
    case 'start':
      setup(car());
      await start();
      break;
    case 'rear':
      race.action('rear');
      break;
    case 'camera':
      race.action('camera');
      break;
    case 'pauseRace':
      race.action('pause');
      break;
    case 'resume':
      race.resume();
      break;
    case 'exit':
      exit();
      break;
    case 'endDrive':
      close();
      race.sim.result('Drive complete');
      break;
    case 'replay':
      race.replay();
      break;
    case 'endReplay':
      race.endReplay();
      break;
    case 'online':
      online();
      break;
    case 'roomStart':
      try {
        await room.post('/start');
        await poll();
      } catch (err) {
        toast(err.message);
      }
      break;
  }
});
$('#overlay').addEventListener('click', (e) => {
  if (e.target.id === 'overlay' && !['pause', 'results'].includes(modal)) close();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal && !['pause', 'results'].includes(modal)) {
    e.preventDefault();
    close();
  }
});
draw();
if ('serviceWorker' in navigator && isSecureContext)
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
