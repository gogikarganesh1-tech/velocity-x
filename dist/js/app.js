import { dailyMission } from './strategy.js';
import { ghostKey } from './ghost.js';
import { week, contract, seasons, points, cupOrder } from './season.js';
import { skies, weatherList } from './conditions.js';
import { snapshot, decode, download } from './profile.js';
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
const track = () =>
    mode === 'roam'
      ? {
          ...TRACKS[8],
          title: 'Apex Bay',
          country: 'Open district',
          location: 'Apex Bay',
          weather: 'Clear',
          lengthKm: 0,
        }
      : TRACKS[selected],
  car = () => CARS.find((c) => c.id === profile.car) || CARS[0];
const setup = (c) =>
  (profile.custom[c.id] ||= c.rounds
    ? { bodyKit: 2, spoiler: 1, wheels: 1, neon: '#34dfff' }
    : { spoiler: Number(c.modelIndex >= 7) });
const number = (n) => n.toLocaleString();
const art = (path) => window.VX_PACK?.url(path) || path;
const carImage = (c) =>
  art('./assets/models/rear-' + String(CARS.indexOf(c) + 1).padStart(2, '0') + '.webp');
const image = (t) => art('./assets/track-' + t.id + '.webp');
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
  link('driver', 'Driver', 'user') +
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
const tour = [
  TRACKS[8],
  TRACKS[15],
  TRACKS[14],
  TRACKS[13],
  ...TRACKS.slice(16),
  ...TRACKS.slice(9, 13),
  ...TRACKS.slice(0, 8),
];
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
            : i >= 13
              ? '<span class="sel fresh">' + String(i + 1).padStart(2, '0') + '</span>'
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
    '<h3>Multiplayer</h3><p>Requires a separate running room server.</p></button></div>'
  );
}
let seasonIndex = 0,
  assignment = null,
  cup = null,
  backup = null;
function career4() {
  const done = profile.events.filter((k) => k.startsWith(seasonIndex + '-')).length;
  const [title, , goal, sky, weather] = seasons[seasonIndex];
  return (
    heading('Career', '<span class="pill">' + profile.events.length + ' / 100 events</span>') +
    '<div class="seasonTabs">' +
    seasons
      .map(([label], i) =>
        button(
          'season',
          String(i + 1).padStart(2, '0') + '  ' + label,
          '',
          i === seasonIndex ? 'primary' : '',
          i,
        ),
      )
      .join('') +
    '</div>' +
    '<div class="stage"><div><span class="glabel">Season 0' +
    (seasonIndex + 1) +
    ' · ' +
    (weather === 'Circuit' ? 'Local weather' : weather) +
    ' · ' +
    (sky === 'Circuit' ? 'Local time' : sky) +
    '</span><h2>' +
    title +
    '</h2><p>' +
    goal +
    ' · Earn 500 credits per new clear. Finish all twenty for a 3,000 credit finale.</p></div><b>' +
    done +
    ' / 20</b></div>' +
    meter(5 * done) +
    section('Race calendar') +
    '<div class="calendar">' +
    tour
      .map((t, i) => {
        const id = contract(seasonIndex, TRACKS.indexOf(t)).id;
        return (
          '<button data-action="seasonRace" data-value="' +
          TRACKS.indexOf(t) +
          '" class="round"><img alt="" src="' +
          image(t) +
          '"><div><span class="glabel">' +
          String(i + 1).padStart(2, '0') +
          ' / ' +
          safe(t.country) +
          '</span><h3>' +
          safe(t.title) +
          '</h3></div><strong>' +
          (profile.events.includes(id) ? icon('check') : '›') +
          '</strong></button>'
        );
      })
      .join('') +
    '</div>' +
    footer()
  );
}
function setupRace() {
  const select = (k, title, choices) =>
    '<div class="setting"><label for="custom-' +
    k +
    '">' +
    title +
    '</label><select data-setting="' +
    k +
    '" id="custom-' +
    k +
    '">' +
    choices
      .map((v) => '<option ' + (profile.settings[k] === v ? 'selected' : '') + '>' + v + '</option>')
      .join('') +
    '</select></div>';
  show(
    'setupRace',
    'Race setup',
    '<p>' +
      safe(track().title) +
      ' · ' +
      safe(modeName()) +
      '</p>' +
      select('sky', 'Time of day', skies) +
      select('forecast', 'Weather', weatherList) +
      select('traffic', 'Traffic', ['Off', 'Light', 'Normal', 'Busy']) +
      select('rivals', 'AI rivals', ['1', '2', '3', '4', '5', '6', '7']) +
      select('driving', 'Driving style', ['Arcade', 'Sport', 'Simulation']) +
      select('difficulty', 'Difficulty', [
        'Beginner',
        'Amateur',
        'Professional',
        'Expert',
        'Legendary',
      ]) +
      '<p class="muted">Arcade has the most steering assistance. Sport adds weight transfer and slip. Simulation disables auto-centering and needs more careful braking.</p>' +
      '<p class="muted">Circuit uses the regional lighting and weather. Seasons and specialist modes set their own event rules.</p><div class="actions">' +
      button('start', 'Start race', 'play', 'primary') +
      button('settings', 'Graphics & controls', 'settings') +
      '</div>',
  );
}
function history() {
  show(
    'history',
    'Race history',
    profile.records.length
      ? profile.records
          .slice(0, 60)
          .map(
            (r) =>
              '<div class="rec"><div><b>' +
              safe(
                r.mode === 'roam' ? 'Apex Bay' : TRACKS.find((t) => t.id === r.track)?.title || r.track,
              ) +
              '</b><small>' +
              safe(MODES.find((m) => m.id === r.mode)?.name || 'Multiplayer') +
              ' · ' +
              safe(CARS.find((c) => c.id === r.car)?.name || 'Car') +
              ' · ' +
              safe(new Date(r.date).toLocaleDateString()) +
              '</small></div><div>' +
              clock(r.time) +
              (r.best ? '<small>Lap ' + clock(r.best) + '</small>' : '') +
              '</div></div>',
          )
          .join('')
      : '<p>Complete your first event to record a time.</p>',
  );
}
function inspect() {
  show(
    'inspect',
    'Inspect car',
    '<p>' +
      safe(CARS[vehicle].name) +
      ' · ' +
      CARS[vehicle].category +
      '</p><div class="actions">' +
      ['bonnet', 'boot', 'inside']
        .map((k, i) =>
          button(
            'inspectPart',
            k === 'inside'
              ? visuals.inside
                ? 'Exterior view'
                : 'Interior view'
              : (visuals[k] ? 'Close ' : 'Open ') + k,
            'car',
            '',
            k,
          ),
        )
        .join('') +
      '</div><p class="muted">Drag the car to look around. Select Inspect to switch views again.</p>',
  );
}
function compare() {
  const row = (c) => {
    const s = stats(c, setup(c));
    return (
      '<section><img alt="" src="' +
      carImage(c) +
      '"><h3>' +
      c.name +
      '</h3><p>' +
      c.category +
      ' · ' +
      c.class +
      '</p><p>' +
      Math.round(s.max * 3.6) +
      ' km/h<br>' +
      s.accel.toFixed(1) +
      ' m/s²<br>' +
      Math.round(s.handling * 80) +
      ' handling<br>' +
      Math.round(s.nitro) +
      ' nitro</p></section>'
    );
  };
  const other = CARS[vehicle] === car() ? CARS[(vehicle + 1) % CARS.length] : car();
  show(
    'compare',
    'Compare cars',
    '<div class="compare4">' +
      row(CARS[vehicle]) +
      row(other) +
      '</div><p class="muted">Select a car in the garage to compare it with your equipped car. For the equipped car, the next model is shown.</p>',
  );
}
function photo() {
  if (!visuals.renderer || !race.sim) return;
  close();
  race.keys.active = false;
  const state = (visuals.photo = {
    yaw: 2.4,
    range: 5.95,
    height: 1.53,
    fov: 42,
    aperture: visuals.finishPass ? 0.35 : 0,
  });
  $('#drive').classList.add('taking');
  const panel = document.createElement('div');
  panel.id = 'photo4';
  panel.innerHTML =
    [
      ['yaw', 'Orbit', 0, 6.28],
      ['range', 'Distance', 3.6, 16],
      ['height', 'Height', 0.4, 8],
      ['fov', 'FOV', 25, 80],
      ...(visuals.finishPass ? [['aperture', 'Aperture', 0, 1]] : []),
    ]
      .map(
        ([k, n, l, h]) =>
          '<label>' +
          n +
          '<input type="range" min="' +
          l +
          '" max="' +
          h +
          '" value="' +
          state[k] +
          '" step=".01" data-photo="' +
          k +
          '"></label>',
      )
      .join('') +
    '<div>' +
    button('photoSave', 'Save', 'camera', 'primary') +
    button('photoExit', 'Back', 'left') +
    '</div>';
  const paint = () => visuals.renderRace(race.sim, 0, null, race.racePeers());
  panel.oninput = (e) => {
    state[e.target.dataset.photo] = +e.target.value;
    paint();
  };
  $('#drive').append(panel);
  paint();
}
function leavePhoto() {
  $('#photo4')?.remove();
  $('#drive').classList.remove('taking');
  visuals.photo = null;
  visuals.first = true;
  visuals.renderRace(race.sim, 0, null, race.racePeers());
  race.keys.active = true;
  paused();
}

function hub() {
  const t = track(),
    active = car(),
    raceType = MODES.find((m) => m.id === mode),
    modeCount = MODES.length + 1;
  const today = Math.min(2, profile.daily[day()] || 0);
  const spec = stats(active, setup(active));
  return `<section class="apexHero" aria-label="Apex showroom">
  <div id="modelPreview" aria-label="Drag to rotate ${active.name}" style="background-image:url(${carImage(active)})"></div>
  <div class="apexL">
    <div class="eyebrow"><i></i> BEYOND LIMITS <em>/</em> 06</div>
    <button data-action="modes" class="apexMode">${icon(raceType.icon, 18)} ${raceType.name} ${icon('right', 14)}</button>
    <h1 class="${t.title.length > 17 ? 'smaller' : ''}">${mode === 'roam' ? 'Apex Bay' : t.id === 'neon' ? 'Neon <br>Night City' : safe(t.title)}</h1>
    <div class="apexMeta">${meta('pin', safe(t.country))}${meta('road', mode === 'roam' ? '12 gates' : (t.lengthKm * (mode === 'descent' ? 0.72 : 1)).toFixed(2) + ' km')}${meta(t.weather.includes('rain') ? 'rain' : 'sun', safe(profile.settings.forecast === 'Circuit' ? t.weather : profile.settings.forecast))}</div>
    <div class="apexGo">${button('start', 'Start race', 'play', 'primary')}${button('raceSettings', 'Race setup', 'settings', 'secondary')}</div>
  </div>
  <div class="apexCorner">${small('prev', 'Previous circuit', 'left')}<span>${String(tour.indexOf(TRACKS[selected]) + 1).padStart(2, '0')} <em>/ 20</em></span>${small('next', 'Next circuit', 'right')}</div>
  <div class="apexDock">
   <button data-action="garage" aria-label="Open garage"><i>${active.class}</i><div><small>${active.category} &nbsp; / &nbsp; ${active.drive}</small><strong>${active.name}</strong></div>${icon('right', 18)}</button>
   <div class="apexStats"><div><small>Top speed</small><strong>${Math.round(spec.max * 3.6)} <b>KM/H</b></strong></div><div><small>Handling</small><strong>${Math.round(spec.handling * 80)}</strong></div><div><small>Nitro</small><strong>${Math.round(spec.nitro)}</strong></div></div>
  </div></section>
 <div class="launch6" aria-label="Featured events">
 ${[
   ['police', 'Hot pursuit', '5 wanted levels', 'siren'],
   ['endurance', 'Endurance', 'Pit strategy', 'clock'],
   ['roam', 'Apex Bay', '12 light gates', 'pin'],
   ['online', 'Online', 'Find a race', 'network'],
 ]
   .map(
     ([id, title, subtitle, glyph]) =>
       `<button data-action="${id === 'online' ? 'online' : 'mode'}" data-value="${id}">${icon(glyph, 21)}<span><strong>${title}</strong><small>${subtitle}</small></span>${icon('right', 14)}</button>`,
   )
   .join('')}
 </div>
 <div class="regionsTitle">${section('World circuits')}<div class="filters" aria-label="Filter circuits">${[
   ['all', 'All 20'],
   ['india', 'India'],
   ['night', 'Night'],
   ['wild', 'Nature'],
 ]
   .map(
     ([k, t]) =>
       '<button data-action="filter" data-value="' +
       k +
       '" aria-pressed="' +
       (k === 'all') +
       '">' +
       t +
       '</button>',
   )
   .join('')}</div></div>${cards()}
 <section class="panel daily-card"><div><span class="glabel">Mission of the day</span><h3>${dailyMission().name}</h3><span class="muted">${dailyMission().text}</span></div><div class="row">${profile.missionDay === day() ? 'Completed' : wallet(750)}</div></section>
 <section class="panel daily-card" aria-label="Daily challenge">
  <div><span class="glabel">Daily challenge</span><h3>Double finish</h3><span class="muted">Complete two events today</span></div>
  <div><div class="row"><b>${today} / 2</b>${wallet(400)}</div>${meter(today * 50)}</div>
 </section><section class="panel daily-card"><div><span class="glabel">Weekly challenge</span><h3>Seven finishes</h3><span class="muted">Complete seven events this week</span></div><div><div class="row"><b>${Math.min(7, profile.weekly[week()] || 0)} / 7</b>${wallet(1400)}</div>${meter(((profile.weekly[week()] || 0) * 100) / 7)}</div></section>${footer()}`;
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
    button('zoom', 'Zoom') +
    button('lamps', 'Lights off') +
    button('ignition', 'Rev', 'bolt') +
    button('doors', 'Doors', 'car') +
    '</div></div><section class="panel"><span class="glabel">Performance</span><h3>' +
    c.name +
    '</h3>' +
    stat('Top speed', Math.round(s.max * 3.6), s.max / 1.12) +
    stat('Acceleration', s.accel.toFixed(1), s.accel * 4) +
    stat('Handling', Math.round(s.handling * 80), s.handling * 72) +
    stat('Nitro', Math.round(s.nitro), s.nitro) +
    '<p class="muted">' +
    c.category +
    ' · ' +
    c.drive +
    '<br>' +
    c.make +
    ' · km/h · m/s²</p><div class="actions">' +
    button('inspect', 'Inspect', 'camera') +
    button('compare', 'Compare', 'layers') +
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
    options('finish', 'Finish', [
      [0, 'Metallic'],
      [1, 'Matte'],
      [2, 'Chrome'],
      [3, 'Pearl'],
      [4, 'Gloss'],
    ]) +
    options('stripe', 'Racing stripes', [
      [0, 'None'],
      [1, 'White'],
      [2, 'Carbon'],
    ]) +
    options('tint', 'Glass', [
      [0, 'Smoke'],
      [1, 'Clear'],
      [2, 'Midnight'],
    ]) +
    options('compound', 'Tyre compound', [
      [0, 'Road'],
      [1, 'Dry slick'],
      [2, 'Wet'],
    ]) +
    options('wrap', 'Full wrap', [
      [0, 'Paint'],
      [1, 'Glacier'],
      [2, 'Afterburn'],
    ]) +
    options('vinyl', 'Side vinyl', [
      [0, 'None'],
      [1, 'Gold pinstripe'],
      [2, 'Carbon slashes'],
    ]) +
    (c.category === 'Electric'
      ? ''
      : options('pipe', 'Exhaust tips', [
          [0, 'Titanium'],
          [1, 'Graphite'],
          [2, 'Bronze'],
        ])) +
    '<label class="formlabel" for="plate5">Registration plate</label><div class="row"><input id="plate5" maxlength="9" placeholder="VX  06" value="' +
    safe(v.plate || '') +
    '">' +
    button('plate5', 'Apply', 'check') +
    '</div>' +
    options('height', 'Ride height', [
      [0, 'Standard'],
      [1, 'Sport'],
      [2, 'Low'],
    ]) +
    options('interior', 'Interior', [
      [0, 'Graphite'],
      [1, 'Crimson'],
      [2, 'Saddle'],
    ]) +
    options('wheels', 'Wheels', [
      [0, 'Alloy'],
      [1, 'Graphite'],
      [2, 'Bronze'],
    ]) +
    options('rimStyle', 'Rim profile', [
      [0, 'Standard'],
      [1, 'Centre lock'],
      [2, 'Aero disc'],
    ]) +
    options('bodyKit', 'Body kit', [
      [0, 'Standard'],
      [1, 'Sport'],
      [2, 'Aero'],
      [3, 'Clubsport'],
    ]) +
    options('spoiler', 'Rear wing', [
      [0, 'Street'],
      [1, 'Track'],
      [2, 'GT wing'],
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
      if (cup && r.mode === 'tour') {
        cup.out = !r.complete || r.place > [4, 3, 2, 2, 1][cup.i];
        if (!cup.out && cup.i === 4) {
          profile.tournaments++;
          profile.credits += 3300;
        }
      }
      if (cup && ['cup', 'works'].includes(r.mode)) {
        cup.score += points(r.place);
        if (cup.i === 2 && cup.score >= 21) {
          profile.cups++;
          profile.credits += 1800;
        }
      }
      prize = reward(profile, result, assignment);
      persist();
      results();
    },
  });
}
function draw(reset = false) {
  document.body.classList.toggle('calm', !!profile.settings.reduce);
  cancelAnimationFrame(showroomFrame);
  if (visuals?.kind === 'garage') visuals.clean();
  $('#top').innerHTML =
    '<button class="brand" data-action="hub" aria-label="Velocity X race hub">' +
    logo +
    '<span>VELOCITY <i>X</i></span><b class="version">6.0</b></button><nav aria-label="Main navigation">' +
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
            ? career4()
            : heading('World circuits', button('hub', 'Race hub', 'hub')) + cards() + footer();
  $('#menu').innerHTML = '<div class="wrap">' + content + '</div>';
  if (page === 'hub') $('#menu .wrap').classList.add('home5');
  if (reset) window.scrollTo(0, 0);
  const host = $('#garage') || $('#modelPreview');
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
      now - last <
        (host.id === 'modelPreview'
          ? profile.settings.battery
            ? 132
            : 40
          : visuals && !visuals.renderer
            ? 132
            : 32)
    )
      return;
    ready();
    if (visuals.host !== host) {
      const mini = host.id === 'modelPreview';
      if (mini && !visuals.renderer) {
        cancelAnimationFrame(showroomFrame);
        return;
      }
      const c = mini ? car() : CARS[vehicle];
      visuals.garage(host, c, setup(c), profile.settings, mini);
    }
    if (
      visuals.cpuOnly &&
      visuals.hold <= 0 &&
      visuals.car?.userData.vehicle.high &&
      now - last < 350 &&
      host.id === 'modelPreview'
    )
      return;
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
      button('raceSettings', 'Setup', 'settings') +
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
    '<p>Endurance • Press P or tap PIT before the end of lap 3. You stop at the line for fuel, tyres and repairs. Tap again before the line to cancel. Empty tanks limit speed.</p><p>In Apex Bay, follow the cyan gates on the minimap. Steer freely at intersections. Use R to return to the start. Find twelve gates to finish or end your drive from Pause.</p>' +
      '<div class="rec">Manual shift <b>Q / E</b></div><div class="rec">Accelerate / brake & reverse <b>W / S or ↑ / ↓</b></div><div class="rec">Steer <b>A / D or ← / →</b></div><div class="rec">Drift / nitro <b>Space / Shift</b></div><div class="rec">Look back <b>V</b></div><div class="rec">Camera / reset / pause <b>C / R / Esc</b></div><p>Hold drift while steering. Tap nitro again during the timing window for perfect nitro or a full-bar shockwave. Hold drift on a straight ramp for a 360. Angled ramps trigger barrel rolls.</p><p>On mobile, rotate to landscape and use both thumbs. On gamepad use the left stick and triggers, A for nitro, X for drift, Y for camera, View to reset and Menu to pause.</p>',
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
    select('quality', 'Graphics quality', ['Auto', 'Eco', 'Low', 'Medium', 'High', 'Ultra', 'Extreme']) +
      '<p class="muted">Eco uses a lighter 2D race view. Auto chooses Eco for software graphics. Choose Medium or higher for full 3D on those systems.</p>' +
      select('driving', 'Driving style', ['Arcade', 'Sport', 'Simulation']) +
      check('battery', 'Battery saver · 30 FPS cap') +
      select('difficulty', 'AI difficulty', [
        'Beginner',
        'Amateur',
        'Professional',
        'Expert',
        'Legendary',
      ]) +
      select('fov', 'Camera FOV offset', ['-5', '0', '6', '12']) +
      check('manual', 'Manual gears · Q / E') +
      check('autoDifficulty', 'Adaptive opponents') +
      check('shake', 'Crash camera shake') +
      check('reduce', 'Reduce motion & flashes') +
      button('raceSettings', 'Race setup', 'settings') +
      button('driver', 'Progress & saves', 'user') +
      check('cinema', 'Race introduction') +
      check('showFPS', 'Frame rate display') +
      check('shadows', 'Dynamic shadows · High / Ultra') +
      check('weather', 'Weather particles') +
      check('reflections', 'Road reflections · Ultra') +
      check('bloom', 'Bloom · Ultra') +
      check('blur', 'Speed blur · Ultra') +
      check('ao', 'Ambient occlusion · Ultra') +
      check('dayCycle', 'Day / night cycle (3D)') +
      check('assist', 'Steering assist') +
      check('autoGas', 'Touch auto-accelerate') +
      check('tilt', 'Tilt steering') +
      check('haptics', 'Collision vibration') +
      range('master', 'Master volume') +
      range('engineMix', 'Engine') +
      range('ambientMix', 'Wind & weather') +
      range('music', 'Music') +
      range('effects', 'Sound effects') +
      '<div class="actions">' +
      (!window.VX_PACK &&
      !window.Capacitor?.isNativePlatform?.() &&
      isSecureContext &&
      'serviceWorker' in navigator
        ? button('offline', 'Download all cars · Offline', 'car')
        : '') +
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
      button('history', 'History', 'clock') +
      button('cloud', 'Cloud save', 'network') +
      button('export', 'Export save', 'car') +
      button('import', 'Import save', 'user') +
      '<input id="importFile" type="file" accept=".json,application/json" hidden>' +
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
      MODES.filter((x) =>
        ['quick', 'classic', 'career', 'trial', 'drag', 'checkpoint', 'endurance'].includes(x.id),
      )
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
    [
      'engine',
      'acceleration',
      'handling',
      'nitro',
      'turbo',
      'tyres',
      'brakes',
      'suspension',
      'transmission',
    ]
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
      (visuals.renderer ? button('photo', 'Photo mode', 'camera') : '') +
      button('start', 'Restart', 'flag') +
      button('exit', 'Race hub', 'hub') +
      (['free', 'roam'].includes(race.mode) ? button('endDrive', 'Finish drive', 'check') : '') +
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
      (r.competitive && r.podium && r.mode !== 'multi'
        ? '</h3><div class="podium4">' +
          r.podium
            .map(
              (n, i) =>
                '<div class="pod' + i + '"><small>' + safe(n) + '</small><b>' + (i + 1) + '</b></div>',
            )
            .join('') +
          '</div><h3 hidden>'
        : '') +
      '</h3><p>' +
      (r.mode === 'roam' && r.win
        ? 'All twelve gates discovered'
        : r.competitive
          ? 'Position ' + r.place
          : modeName()) +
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
      (prize.mission ? ' · Daily mission +750' : '') +
      (prize.daily ? ' · Daily bonus +400' : '') +
      (prize.weekly ? ' · Weekly bonus +1,400' : '') +
      (prize.seasonPrize ? ' · Season bonus +' + prize.seasonPrize : '') +
      '</p><p>' +
      r.near +
      ' near misses · ' +
      r.airtime.toFixed(1) +
      ' s airtime · ' +
      r.style +
      ' style points' +
      (cup && r.mode === 'tour'
        ? '</p><h3>Elimination ' +
          (cup.i + 1) +
          ' / 5</h3><p>' +
          (cup.out
            ? 'Eliminated'
            : cup.i === 4
              ? 'Tournament won · +3,300 credits'
              : 'Qualified · next target P' + [4, 3, 2, 2, 1][cup.i + 1])
        : cup
          ? '</p><h3>Round ' +
            (cup.i + 1) +
            ' / 3 · ' +
            cup.score +
            ' points</h3><p>' +
            (cup.i === 2
              ? cup.score >= 21
                ? 'Cup won · +1,800 credits'
                : '21 points needed for the cup'
              : 'Target · 21 points')
          : '') +
      '</p>' +
      (r.lapTimes?.length ? '<p>Best lap · ' + clock(Math.min(...r.lapTimes)) + '</p>' : '') +
      (prize.cars.length ? '<p class="glabel">New car · ' + prize.cars.join(', ') + '</p>' : '') +
      (r.ghostSaved ? '<p>New personal-best ghost saved for this circuit.</p>' : '') +
      (prize.achievements.length ? '<p>Unlocked · ' + prize.achievements.join(', ') + '</p>' : '') +
      '<div class="actions">' +
      (cup && !cup.out && cup.i < cup.order.length - 1
        ? button('cupNext', 'Next round', 'play', 'primary')
        : '') +
      (assignment ? button('calendar', 'Race calendar', 'trophy') : '') +
      button('exit', 'Race hub', 'hub', 'primary') +
      (r.mode === 'multi' ? '' : button('start', cup ? 'Restart cup' : 'Race again', 'flag')) +
      button('replay', 'Replay', 'camera', '', '', race.sim.replay.length < 2) +
      '</div>',
  );
}
async function start(network = null) {
  if (modal === 'lobby') modal = '';
  close();
  ready();
  cancelAnimationFrame(showroomFrame);
  if (!network && ['cup', 'works', 'tour'].includes(mode)) {
    const startIndex = cup?.order[0] ?? selected;
    selected = startIndex;
    cup = {
      score: 0,
      i: 0,
      order:
        mode === 'tour' ? [0, 4, 9, 13, 17].map((i) => (startIndex + i) % 20) : cupOrder(startIndex),
    };
  }
  await race.start(
    track(),
    network ? 'multi' : mode,
    car(),
    network,
    network
      ? { sky: 'Circuit', forecast: 'Circuit' }
      : mode === 'tour'
        ? { rivals: '5' }
        : mode === 'descent'
          ? { descent: true, traffic: 'Light', sky: 'Sunrise' }
          : mode === 'storm'
            ? { forecast: 'Thunderstorm', sky: 'Midnight' }
            : mode === 'roam'
              ? { district: true, sky: 'Night', forecast: 'Clear' }
              : assignment
                ? { ...assignment, rivals: '5', traffic: 'Normal' }
                : {},
  );
}
function exit() {
  if (assignment) mode = 'classic';
  assignment = null;
  cup = null;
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
const serviceURL = () => {
  try {
    return localStorage.getItem('vx6.service') || '';
  } catch {
    return '';
  }
};
function serviceInput() {
  return (
    '<label for="server">Server address</label><input id="server" type="url" placeholder="https://your-server" required value="' +
    safe(serviceURL()) +
    '">'
  );
}
function service() {
  const net = new RoomClient($('#server').value.trim());
  const u = new URL(net.base);
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))
    throw Error('Use HTTPS or localhost for driver backups.');
  return net;
}
function remember(net) {
  try {
    localStorage.setItem('vx6.service', net.base);
  } catch {}
}
let linkInfo = null;
function cloud() {
  show(
    'cloud',
    'Cloud save',
    `<p>Back up this driver and ghosts on a trusted Velocity X server. A private driver key lets you restore progress on another device. Anyone with the key can read and change the save.</p>
 <form id="cloudForm">${serviceInput()}<label for="cloudKey">Private driver key</label><input type="password" id="cloudKey" autocomplete="off" maxlength="48" placeholder="Leave blank for a new backup">
 <div class="actions"><button class="btn primary" value="backup">Back up</button><button class="btn" value="restore">Load backup</button></div>
 <p class="muted">Load an existing backup once before updating it on a new device. No server? Use Export save in Driver profile.</p><p role="status" id="cloudStatus"></p></form>`,
  );
  if (linkInfo?.base === $('#server').value) $('#cloudKey').value = linkInfo.key;
}
function online() {
  show(
    'online',
    'Online racing',
    `<p>${safe(TRACKS[selected].title)} · 2 laps</p>
 <form id="roomForm">${serviceInput()}<div class="actions"><button class="btn primary" type="submit" value="match">Find race</button><button class="btn" type="submit" value="board">Public times</button></div>
 <p class="muted">Public matches start automatically when a second driver joins this circuit. Your name and finish time appear on this server’s leaderboard.</p>
 <label for="roomCode">Private room</label><input id="roomCode" maxlength="6" placeholder="Leave blank to create">
 <div class="actions"><button class="btn" type="submit" value="private">Create or join</button></div><p id="roomStatus" role="status"></p></form><p class="muted">Use the same Velocity X server as your friends. GitHub Pages hosts solo play. The server is included in the source.</p>`,
  );
}
function lobby(v) {
  show(
    'lobby',
    v.public ? 'Public match' : 'Room ' + safe(v.room),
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
      (!v.public && v.host === v.id
        ? button('roomStart', 'Start race', 'play', 'primary', '', v.players.length < 2)
        : '') +
      button('close', 'Leave room', 'close') +
      '</div>' +
      (v.public
        ? '<p>Waiting for a second driver on this circuit…</p>'
        : v.players.length < 2
          ? '<p>Share the server address and room code with another driver.</p>'
          : ''),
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
      if (selected < 0) {
        selected = 8;
        throw Error('Unknown track');
      }
      mode = 'quick';
      assignment = null;
      cup = null;
      await start(net);
    } else if (
      v.players.length !== document.querySelectorAll('#dialog .rec').length ||
      (!v.public && v.host === v.id && !$('#dialog [data-action=roomStart]'))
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
  if (e.target.id === 'cloudForm') {
    e.preventDefault();
    const form = e.target,
      key = $('#cloudKey').value.trim(),
      status = $('#cloudStatus');
    const disabled = (val) => form.querySelectorAll('input,button').forEach((b) => (b.disabled = val));
    try {
      const net = service();
      disabled(true);
      status.textContent = 'Connecting…';
      if (e.submitter?.value === 'restore') {
        const r = await net.post('/restore', { key });
        if (!form.isConnected) return;
        backup = decode(JSON.stringify(r.data));
        backup.link = { base: net.base, key, revision: r.revision };
        remember(net);
        show(
          'restore',
          'Restore driver',
          '<p>Replace this driver with ' +
            safe(backup.profile.name) +
            ' and ' +
            number(backup.profile.credits) +
            ' credits?</p><div class="actions">' +
            button('confirmImport', 'Restore', 'check', 'primary') +
            button('close', 'Cancel') +
            '</div>',
        );
      } else {
        if (key && (key !== linkInfo?.key || net.base !== linkInfo.base))
          throw Error('Load this backup before updating it.');
        const r = await net.post('/backup', {
          key,
          revision: key ? linkInfo.revision : undefined,
          data: snapshot(profile),
        });
        if (!form.isConnected) return;
        remember(net);
        linkInfo = { base: net.base, key: r.key, revision: r.revision };
        $('#cloudKey').value = r.key;
        $('#cloudKey').type = 'text';
        status.textContent =
          'Backup saved. Copy the private key above and keep it safe.' +
          (r.persistent ? '' : ' This server uses temporary storage.');
      }
    } catch (err) {
      status.textContent = err.message;
    } finally {
      disabled(false);
    }
    return;
  }
  if (e.target.id === 'roomForm') {
    e.preventDefault();
    const form = e.target,
      action = e.submitter?.value;
    form.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      const net = new RoomClient($('#server').value.trim());
      if (action === 'board') {
        const r = await net.post('/board', { track: TRACKS[selected].id });
        if (!form.isConnected) return;
        remember(net);
        show(
          'times',
          'Public times',
          '<p>' +
            safe(TRACKS[selected].title) +
            ' · Two laps · Server timing</p>' +
            (r.rows
              .slice(0, 30)
              .map(
                (v, i) =>
                  '<div class="rec"><b>' +
                  (i + 1) +
                  ' · ' +
                  safe(v.name) +
                  '</b><span>' +
                  clock(Number(v.time)) +
                  '</span></div>',
              )
              .join('') || '<p>No public finishes yet.</p>') +
            button('online', 'Back', 'left'),
        );
        return;
      }
      const v = await net.join({
        public: action === 'match',
        track: TRACKS[selected].id,
        name: profile.name,
        model: car().modelIndex,
        room: $('#roomCode').value.trim(),
      });
      if (!form.isConnected) {
        net.leave();
        return;
      }
      remember(net);
      room = net;
      lobby(v);
      lobbyTimer = setInterval(poll, 600);
    } catch (err) {
      if ($('#roomStatus')) $('#roomStatus').textContent = err.message;
    } finally {
      form.querySelectorAll('button').forEach((b) => (b.disabled = false));
    }
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target,
    k = el.dataset.setting;
  if (el.id === 'importFile' && el.files?.length) {
    try {
      backup = decode(await el.files[0].text());
      show(
        'restore',
        'Import progress',
        '<p>Replace the current driver and matching ghosts with ' +
          safe(backup.profile.name) +
          ' and ' +
          number(backup.profile.credits) +
          ' credits?</p><div class="actions">' +
          button('confirmImport', 'Import', 'check', 'primary') +
          button('close', 'Cancel') +
          '</div>',
      );
    } catch (err) {
      toast('Invalid driver file');
    }
    return;
  }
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
    if (['quality', 'reduce', 'sky', 'forecast', 'driving', 'battery'].includes(k)) draw();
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
    case 'offline': {
      b.disabled = true;
      b.textContent = 'Preparing download…';
      const channel = new MessageChannel();
      let timeout;
      const end = (text) => {
        clearTimeout(timeout);
        b.disabled = false;
        b.textContent = text;
        channel.port1.close();
      };
      const stall = () => {
        clearTimeout(timeout);
        timeout = setTimeout(() => end('Download interrupted · Retry'), 45000);
      };
      stall();
      channel.port1.onmessage = ({ data }) => {
        if (data.error) return end('Check storage and connection · Retry');
        if (data.count === data.total) return end('All 25 cars saved offline');
        b.textContent = 'Saving cars · ' + data.count + ' / ' + data.total;
        stall();
      };
      navigator.serviceWorker.ready
        .then((reg) => reg.active.postMessage('garage', [channel.port2]))
        .catch(() => end('Download unavailable · Retry'));
      break;
    }
    case 'filter':
      document
        .querySelectorAll('.filters button')
        .forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      document.querySelectorAll('[data-action=track]').forEach((el) => {
        const t = TRACKS[+el.dataset.value];
        el.hidden =
          v === 'india'
            ? t.country !== 'India'
            : v === 'night'
              ? !t.night
              : v === 'wild'
                ? !['country', 'tropic', 'desert', 'shore', 'snow'].includes(t.theme)
                : false;
      });
      break;
    case 'raceSettings':
      setupRace();
      break;
    case 'season':
      seasonIndex = Number(v);
      draw();
      break;
    case 'seasonRace':
      selected = Number(v);
      assignment = contract(seasonIndex, selected);
      mode = assignment.mode;
      await start();
      break;
    case 'calendar':
      exit();
      page = 'career';
      draw(true);
      break;
    case 'cupNext':
      selected = cup.order[++cup.i];
      close();
      await race.start(track(), mode, car(), null, mode === 'tour' ? { rivals: String(5 - cup.i) } : {});
      break;
    case 'photo':
      photo();
      break;
    case 'photoExit':
      leavePhoto();
      break;
    case 'photoSave':
      visuals.renderRace(race.sim, 0, null, race.racePeers());
      visuals.canvas.toBlob((blob) => {
        if (blob) download('Velocity-X-' + track().id + '.png', blob);
        else toast('Capture failed');
      });
      break;
    case 'inspect':
      if (visuals?.kind === 'garage') inspect();
      else toast('Loading the garage');
      break;
    case 'inspectPart':
      close();
      visuals[v] = !visuals[v];
      visuals.hold = 8;
      if (v !== 'inside') {
        visuals.inside = false;
        visuals.elevation = 2.64;
        visuals.angle = v === 'bonnet' ? 0.68 : 2.48;
      } else visuals.angle = visuals.inside ? 0 : 0.8;
      break;
    case 'compare':
      compare();
      break;
    case 'history':
      history();
      break;
    case 'cloud':
      cloud();
      break;
    case 'export':
      download(
        'Velocity-X-6-Save.json',
        new Blob([JSON.stringify(snapshot(profile))], { type: 'application/json' }),
      );
      break;
    case 'import':
      $('#importFile').click();
      break;
    case 'confirmImport': {
      if (!backup) break;
      if (!save(backup.profile)) {
        toast('Save storage unavailable');
        break;
      }
      let ghostError = false;
      try {
        for (const [key, data] of Object.entries(backup.ghosts))
          localStorage.setItem(ghostKey(key), data);
      } catch {
        ghostError = true;
      }
      linkInfo = backup.link || null;
      Object.assign(profile, backup.profile);
      if (race) {
        race.profile = profile;
        race.keys.settings = profile.settings;
      }
      backup = null;
      close();
      page = 'hub';
      draw(true);
      toast(ghostError ? 'Progress imported. Some ghosts could not be stored.' : 'Driver restored');
      break;
    }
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
      if (v === 'career') {
        page = 'career';
        close();
        draw(true);
        break;
      }
      mode = v;
      if (mode === 'descent') selected = 2;
      if (mode === 'rush') selected = 9;
      close();
      page = 'hub';
      draw(true);
      break;
    case 'prev':
    case 'next':
      if (mode === 'roam' || mode === 'descent') mode = 'quick';
      selected = TRACKS.indexOf(
        tour[(tour.indexOf(track()) + tour.length + (a === 'prev' ? -1 : 1)) % tour.length],
      );
      draw();
      break;
    case 'track':
      if (mode === 'roam' || mode === 'descent') mode = 'quick';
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
    case 'skip':
      race.skipIntro();
      break;
    case 'zoom':
      if (visuals?.kind === 'garage') {
        visuals.zoom = visuals.zoom < 0.95 ? 1 : 0.72;
        b.textContent = visuals.zoom < 0.95 ? 'Fit car' : 'Zoom';
      }
      break;
    case 'lamps':
      if (visuals?.kind === 'garage') {
        visuals.lights = !visuals.lights;
        b.textContent = visuals.lights ? 'Lights off' : 'Lights on';
      }
      break;
    case 'ignition':
      audio.setVolumes(profile.settings);
      await audio.unlock();
      audio.event('ignition');
      break;
    case 'doors':
      if (visuals?.kind === 'garage') {
        visuals.doors = !visuals.doors;
        b.innerHTML = icon('car') + (visuals.doors ? 'Close' : 'Doors');
      }
      break;
    case 'equip':
      if (!unlocked(profile, c)) break;
      profile.car = c.id;
      persist();
      draw();
      toast(c.name + ' equipped');
      break;
    case 'plate5':
      setup(c).plate = $('#plate5')
        .value.toUpperCase()
        .replace(/[^A-Z0-9 -]/g, '')
        .trim()
        .slice(0, 9);
      persist();
      draw();
      toast('Plate updated');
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
    case 'pit':
      race.action('pit');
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
  if (visuals?.photo && e.key === 'Escape') {
    leavePhoto();
    return;
  }
  if (race?.introTime > 0 && e.code === 'Enter') {
    e.preventDefault();
    race.skipIntro();
    return;
  }
  if (e.key === 'Escape' && modal && !['pause', 'results'].includes(modal)) {
    e.preventDefault();
    close();
  }
});
draw();
if (
  !window.VX_PACK &&
  !window.Capacitor?.isNativePlatform?.() &&
  'serviceWorker' in navigator &&
  isSecureContext
)
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
