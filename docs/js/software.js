/* Road-frame perspective renderer for machines without a WebGL2 context. */
const tau = Math.PI * 2;
const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
const wrap = (v, l) => ((v % l) + l) % l;
const hash = (n) => {
  const a = Math.sin(n * 93.118 + 7.41) * 43358.372;
  return a - Math.floor(a);
};
const themes = {
  tokyo: ['#0c1634', '#54728d', '#222c38', '#222e3e', '#16c9e3', '#e43371', 'city'],
  cyber: ['#1e1235', '#a567a6', '#2c233d', '#291d3a', '#ec50de', '#3bdde0', 'city'],
  newyork: ['#495f83', '#f3a383', '#47474e', '#4a4243', '#ffc88a', '#d16968', 'city'],
  dubai: ['#6eaac5', '#ffd299', '#59524e', '#c49c70', '#fbc782', '#8be0ef', 'desert'],
  himalaya: ['#5c9bc4', '#d9ebed', '#545c63', '#aac4cb', '#bce1ec', '#54839c', 'mountain'],
  island: ['#419ac9', '#aadbcf', '#655d54', '#64856c', '#7edecb', '#6f9d5d', 'island'],
  europe: ['#76a9c6', '#f5e8c3', '#65645f', '#65794d', '#d9cd8d', '#7a9a57', 'country'],
  coast: ['#3f596b', '#a9c0c9', '#414f54', '#515f60', '#bed0de', '#86a6b2', 'coast'],
};
const poly = (g, col, pts) => {
  if (!pts.length || pts.some((p) => !p)) return;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillStyle = col;
  g.fill();
};
const line = (g, col, w, x1, y1, x2, y2) => {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
};
function gradient(g, x1, y1, x2, y2, stops) {
  const grad = g.createLinearGradient(x1, y1, x2, y2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  return grad;
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function tint(hex, f, n = 0) {
  const raw = parseInt((hex || '#e95b32').replace('#', ''), 16);
  return (
    'rgb(' + [16, 8, 0].map((s) => Math.round(clamp(((raw >> s) & 255) * f + n, 0, 255))).join(',') + ')'
  );
}
const signs = ['中央', 'NOVA', '走行', 'NIGHT', '光', 'MOTEL', '未来', 'R-7', '昇', 'APEX'];
function blockTexture(theme, index) {
  const c = canvas(172, 284),
    g = c.getContext('2d', { willReadFrequently: true }),
    night = theme === themes.tokyo || theme === themes.cyber;
  const wall = night ? '#22374a' : '#627b83',
    side = night ? '#101e2c' : '#40545a',
    w = 147;
  const a = index % 2 === 0 ? theme[4] : theme[5],
    b = index % 2 === 1 ? theme[4] : theme[5];
  poly(g, side, [
    [17, 18],
    [w, 6],
    [162, 22],
    [162, 280],
    [14, 280],
  ]);
  g.fillStyle = gradient(g, 12, 0, w, 80, [
    [0, wall],
    [0.65, night ? '#172838' : '#687d7e'],
    [1, side],
  ]);
  g.fillRect(11, 25, w - 16, 255);
  for (let i = 0; i < 12; i++) {
    const y = 33 + i * 19;
    g.fillStyle = night ? '#15202d' : '#445658';
    g.fillRect(12, y + 12, w - 16, 3);
    for (let j = 0; j < 8; j++) {
      const k = hash(i * 14 + j + index * 450);
      g.fillStyle =
        k > 0.83
          ? '#f5d5a6'
          : k > 0.62
            ? '#90c6d2'
            : k > 0.33
              ? night
                ? '#456577'
                : '#9eb2b2'
              : night
                ? '#243740'
                : '#607979';
      g.fillRect(16 + j * 14.8, y, 10, 9);
      g.fillStyle = '#2a404d';
      g.fillRect(16 + j * 14.8, y + 4, 10, 1);
    }
  }
  g.fillStyle = night ? '#11171f' : '#33454c';
  g.fillRect(9, 230, w, 49);
  g.fillStyle = night ? '#559ba9' : '#c3bcac';
  g.fillRect(17, 242, 35, 34);
  g.fillRect(75, 242, 60, 34);
  g.fillStyle = a;
  g.fillRect(8, 227, w + 1, 4);
  if (night) {
    g.shadowColor = a;
    g.shadowBlur = 5;
  }
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i === 1 ? b : a;
    g.fillRect(114 + i * 4, 40, 1.8, 145 - index * 3);
  }
  g.shadowBlur = 0;
  const sx = index % 2 ? 18 : 67,
    sy = 32 + index * 14;
  g.fillStyle = night ? '#13222b' : '#294052';
  g.fillRect(sx, sy, 26, 103);
  g.strokeStyle = a;
  g.lineWidth = 1.8;
  g.strokeRect(sx + 1, sy + 1, 24, 101);
  g.fillStyle = a;
  g.font = 'bold 17px sans-serif';
  g.textAlign = 'center';
  const brand = signs[(index * 3) % signs.length];
  Array.from(brand)
    .slice(0, 5)
    .forEach((ch, i) => g.fillText(ch, sx + 13, sy + 19 + i * 17, 19));
  g.fillStyle = night ? '#293b50' : '#7f827b';
  g.fillRect(5, 199, 146, 22);
  g.font = 'bold 11px sans-serif';
  g.fillStyle = b;
  g.fillText(
    signs[(index + 3) % signs.length] + '  //  ' + String(index + 1).padStart(2, '0'),
    78,
    214,
    127,
  );
  return c;
}
function foliage(kind, index) {
  const c = canvas(126, 210),
    g = c.getContext('2d', { willReadFrequently: true }),
    pine = kind === 'mountain' || kind === 'coast',
    palm = kind === 'island';
  if (palm) {
    g.strokeStyle = '#535b46';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(59, 204);
    g.quadraticCurveTo(72, 121, 58 + index * 2, 49);
    g.stroke();
    const cx = 58 + index * 2,
      cy = 50;
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10,
        dx = Math.cos(a) * 63,
        dy = Math.sin(a) * 24;
      g.fillStyle = j % 2 ? '#477849' : '#669658';
      g.beginPath();
      g.moveTo(cx, cy);
      g.quadraticCurveTo(cx + dx * 0.52, cy + dy - 35, cx + dx, cy + dy + 28);
      g.quadraticCurveTo(cx + dx * 0.43, cy + dy - 11, cx, cy);
      g.fill();
    }
  } else if (pine) {
    g.fillStyle = '#4f433c';
    g.fillRect(59, 144, 9, 60);
    for (let row = 0; row < 5; row++) {
      const y = 15 + row * 24,
        b = 24 + row * 6;
      poly(g, row % 2 ? '#314f4a' : '#45655b', [
        [62, y],
        [62 - b, y + 58],
        [62 - b * 0.5, y + 53],
        [62 + b * 0.7, y + 63],
        [62 + b, y + 57],
      ]);
      if (kind === 'mountain')
        poly(g, '#adc4c7', [
          [62, y],
          [62 - b * 0.43, y + 26],
          [62, y + 20],
          [62 + b * 0.45, y + 30],
        ]);
    }
  } else {
    g.fillStyle = '#4e4c37';
    g.fillRect(58, 104, 11, 99);
    for (let i = 0; i < 52; i++) {
      const y = 28 + hash(i * 6 + index) * 110,
        x = 64 + Math.cos(i) * Math.sin(((y - 14) / 157) * Math.PI) * (18 + hash(i + 12) * 23);
      g.fillStyle = ['#31482c', '#586e3f', '#6f844a', '#435e35'][i % 4];
      g.beginPath();
      g.ellipse(x, y, 12 + hash(i + 25) * 10, 11 + hash(i + 91) * 8, 0.2, 0, tau);
      g.fill();
    }
  }
  return c;
}
function bodyPath(g, paint, points) {
  poly(g, paint, points);
}
/* Original layered rear sprites. Dimensions and aero surfaces vary by chassis class and model. */
function carSprite(color, index) {
  const c = canvas(470, 255),
    g = c.getContext('2d', { willReadFrequently: true });
  g.translate(235, 0);
  const tier = Math.floor(index / 3),
    roof = 32 + tier * 4,
    rear = 174 + tier * 3,
    wide = 175 + (index % 3) * 3;
  const paint = gradient(g, -130, 60, 60, 201, [
    [0, tint(color, 0.6)],
    [0.16, tint(color, 1.05, 42)],
    [0.35, tint(color, 0.78)],
    [0.52, tint(color, 1.06, 22)],
    [0.83, tint(color, 0.7)],
    [1, tint(color, 0.32)],
  ]);
  const floor = g.createRadialGradient(0, 217, 9, 0, 217, 207);
  floor.addColorStop(0, '#0009');
  floor.addColorStop(0.65, '#0006');
  floor.addColorStop(1, '#0000');
  g.save();
  g.scale(1, 0.13);
  g.fillStyle = floor;
  g.restore();
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, 1);
    g.fillStyle = gradient(g, 139, 0, 186, 0, [
      [0, '#0f1316'],
      [0.45, '#182024'],
      [0.85, '#333e42'],
      [1, '#11171b'],
    ]);
    g.beginPath();
    g.roundRect(139, 135, 48, 90, [19, 14, 8, 8]);
    g.fill();
    for (let j = 0; j < 6; j++) line(g, '#445056', 1.3, 145 + j * 6, 210, 142 + j * 6, 220);
    g.restore();
  }
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(-wide, 197);
  g.quadraticCurveTo(-207, 175, -193, 135);
  g.quadraticCurveTo(-186, 111, -154, 106);
  g.lineTo(-113, roof + 24);
  g.quadraticCurveTo(-100, roof - 6, -58, roof - 8);
  g.quadraticCurveTo(5, roof - 16, 69, roof - 5);
  g.quadraticCurveTo(105, roof - 2, 119, roof + 25);
  g.lineTo(158, 105);
  g.quadraticCurveTo(204, 111, 200, 162);
  g.lineTo(181, 199);
  g.quadraticCurveTo(3, 222, -wide, 197);
  g.fill();
  const glass = gradient(g, -80, 36, 52, 110, [
    [0, '#1a303e'],
    [0.19, '#627d8e'],
    [0.32, '#293f49'],
    [0.74, '#151e25'],
    [1, '#0e1922'],
  ]);
  g.fillStyle = glass;
  g.beginPath();
  g.moveTo(-125, 101);
  g.lineTo(-99, roof + 22);
  g.quadraticCurveTo(-89, roof + 3, -58, roof + 3);
  g.quadraticCurveTo(2, roof - 3, 66, roof + 6);
  g.quadraticCurveTo(92, roof + 8, 104, roof + 23);
  g.lineTo(127, 101);
  g.quadraticCurveTo(3, 91, -125, 101);
  g.fill();
  for (let j = 0; j < 4; j++) {
    g.strokeStyle = '#b7d2dd30';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-100 - j * 3, 76 + j * 5);
    g.quadraticCurveTo(0, 65 + j * 5, 103 + j * 4, 76 + j * 5);
    g.stroke();
  }
  g.strokeStyle = tint(color, 1.03, 61);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-166, 111);
  g.quadraticCurveTo(-78, 95, 1, 102);
  g.quadraticCurveTo(85, 96, 168, 111);
  g.stroke();
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    bodyPath(g, tint(color, 0.65), [
      [109, 95],
      [158, 100],
      [174, 107],
      [150, 109],
      [120, 102],
    ]);
    bodyPath(g, tint(color, 1.06, 24), [
      [121, 96],
      [159, 98],
      [172, 104],
      [148, 104],
    ]);
    bodyPath(g, '#18252c', [
      [169, 113],
      [188, 116],
      [199, 126],
      [157, 119],
    ]);
    bodyPath(g, tint(color, 0.5), [
      [122, 123],
      [191, 130],
      [195, 155],
      [177, 172],
      [149, 157],
      [99, 152],
    ]);
    bodyPath(g, '#171b1e', [
      [118, 154],
      [191, 149],
      [181, 167],
      [150, 181],
      [105, 176],
    ]);
    for (let j = 0; j < 4; j++) line(g, '#4a5457', 1.4, 126 + j * 10, 160, 118 + j * 10, 170);
    g.restore();
  }
  g.fillStyle = gradient(g, 0, 143, 0, 210, [
    [0, '#263238'],
    [0.25, '#151c20'],
    [0.7, '#242e34'],
    [1, '#0e171c'],
  ]);
  g.beginPath();
  g.moveTo(-181, 171);
  g.quadraticCurveTo(-87, 185, -65, 165);
  g.lineTo(65, 165);
  g.quadraticCurveTo(109, 183, 184, 171);
  g.lineTo(175, 196);
  g.quadraticCurveTo(0, 224, -176, 196);
  g.fill();
  g.fillStyle = tint(color, 0.6);
  g.beginPath();
  g.moveTo(-173, 188);
  g.quadraticCurveTo(0, 208, 171, 188);
  g.lineTo(155, 198);
  g.quadraticCurveTo(0, 216, -155, 198);
  g.fill();
  for (let j = -3; j <= 3; j++) {
    const x = j * 23;
    bodyPath(g, '#11191d', [
      [x - 4, 191],
      [x + 4, 190],
      [x + 8, 209],
      [x + 1, 213],
    ]);
  }
  const bars = index % 3;
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.lineJoin = 'round';
    g.lineCap = 'butt';
    function light(stroke, width) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(10, 145);
      g.lineTo(93, 145);
      g.lineTo(121, 134 - bars * 3);
      g.lineTo(181, 130 - bars * 2);
      if (bars !== 1) g.lineTo(173, 141);
      g.stroke();
    }
    light('#2c111c', 13);
    g.shadowColor = '#ff3542';
    g.shadowBlur = 8;
    light('#ff3e51', 5);
    g.shadowBlur = 0;
    light('#ffac98', 1.6);
    g.fillStyle = '#1b252c';
    g.beginPath();
    g.ellipse(120, 188, 16, 7, 0, 0, tau);
    g.fill();
    g.strokeStyle = '#78858b';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
  }
  if (tier >= 2 || index % 3 === 2) {
    g.fillStyle = '#253037';
    g.fillRect(-98, 94, 7, 17);
    g.fillRect(91, 94, 7, 17);
    g.fillStyle = gradient(g, 0, 88, 0, 101, [
      [0, '#92a1a5'],
      [0.25, '#303c42'],
      [1, '#141c21'],
    ]);
    g.beginPath();
    g.moveTo(-169, 88);
    g.quadraticCurveTo(0, 95, 166, 88);
    g.lineTo(167, 95);
    g.quadraticCurveTo(0, 108, -168, 95);
    g.fill();
  }
  g.fillStyle = '#1e272b';
  g.fillRect(-23, 160, 46, 13);
  g.fillStyle = '#d1dde0';
  g.font = 'bold 9px sans-serif';
  g.textAlign = 'center';
  g.fillText('VX  ' + String(index + 1).padStart(2, '0'), 0, 170);
  return c;
}
export class RoadCanvas {
  constructor(ctx, id, spec, custom = {}) {
    this.g = ctx;
    this.id = id;
    this.theme = themes[id] || themes.tokyo;
    this.night = id === 'tokyo' || id === 'cyber';
    this.wet = this.night || id === 'coast';
    this.time = 0;
    this.camera = 0;
    this.sprites = new Map();
    this.baked = new Map();
    this.art = new Image();
    const sky = './assets/track-' + id + '.webp';
    this.art.src = window.VX_PACK?.url(sky) || sky;
    this.spec = spec;
    this.custom = custom;
    const kind = this.theme[6];
    this.scenery = Array.from({ length: 8 }, (_, i) =>
      kind === 'city' || kind === 'desert' ? blockTexture(this.theme, i) : foliage(kind, i),
    );
  }
  sprite(color, index) {
    if (!this.baked.has(index)) {
      const tex = new Image(),
        path = './assets/models/chase-' + String(index + 1).padStart(2, '0') + '.webp';
      tex.src = window.VX_PACK?.url(path) || path;
      this.baked.set(index, tex);
    }
    const tex = this.baked.get(index);
    if (
      tex.complete &&
      tex.naturalWidth &&
      !(this.spec.modelIndex === index && this.custom.paint && this.custom.paint !== this.spec.color)
    )
      return tex;
    const key = color + ':' + index;
    if (!this.sprites.has(key)) this.sprites.set(key, carSprite(color, index));
    return this.sprites.get(key);
  }
  draw(sim, track, w, h, k, dt, record, peers) {
    if (k === 4 && !record) {
      // Mirror the route's local coordinates so low-power devices also get a rear camera.
      const flip = (v) => ({ ...v, s: -v.s, lane: -v.lane });
      const reverse = {
        ...track,
        sample: (s) => {
          const a = track.sample(-s);
          return { ...a, heading: a.heading + Math.PI };
        },
        obstacles: track.obstacles.map(flip),
        ramps: track.ramps.map(flip),
      };
      const player = flip(sim.player);
      return this.draw(
        {
          ...sim,
          player,
          drivers: [player, ...sim.drivers.slice(1).map(flip)],
          traffic: sim.traffic.map(flip),
        },
        reverse,
        w,
        h,
        5,
        dt,
        null,
        peers.map(flip),
      );
    }
    if (!w || !h) return;
    const g = this.g,
      t = this.theme,
      L = track.length;
    this.time += dt;
    const wx = track.climate,
      airNow = wx?.sample(this.time);
    if (wx) {
      this.wet = wx.rain ? airNow.wetness > 0.2 : wx.wet;
      this.night = wx.night;
    }
    const particles = sim.settings?.weather !== false;
    const s = record?.s ?? sim.player.s,
      playerLane = record?.l ?? sim.player.lane,
      air = record?.h ?? sim.height ?? 0;
    const camera = record ? 3 : k,
      far = 173,
      front = camera === 1 || camera === 2 || camera === 5,
      behind = front ? -0.16 : camera === 3 ? 8.8 : 6.45;
    const base = track.sample(s - behind),
      lane = playerLane + (camera === 3 ? 1.8 : 0),
      cameraY = base.y + (front ? 1.1 : camera === 3 ? 3.1 : 2.7) + air * 0.65;
    const sin = Math.sin(base.heading),
      cos = Math.cos(base.heading),
      ox = base.x + cos * lane,
      oz = base.z - sin * lane;
    const horizon = h * (camera === 1 ? 0.45 : 0.405),
      f = h * (camera === 3 ? 0.87 : 0.93) * (sim.boost ? 0.94 : 1);
    const project = (v, x = 0, y = 0) => {
      const cx = v.x + Math.cos(v.heading) * x - ox,
        cz = v.z - Math.sin(v.heading) * x - oz,
        z = cx * sin + cz * cos;
      if (z < 0.75) return null;
      const scale = f / z;
      return [w * 0.5 + (-cx * cos + cz * sin) * scale, horizon + (cameraY - v.y - y) * scale, scale, z];
    };
    const at = (dist, l = 0, y = 0) => project(track.sample(dist), l, y);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = gradient(g, 0, 0, 0, horizon + 40, [
      [0, t[0]],
      [1, t[1]],
    ]);
    g.fillRect(0, 0, w, h);
    if (this.art.complete && this.art.naturalWidth) {
      const aw = this.art.naturalWidth,
        ah = this.art.naturalHeight;
      const cut = ah * (this.night ? 0.63 : 0.66),
        drawH = horizon + 16,
        drawW = Math.max(w * 1.3, (drawH * aw) / cut);
      let pan = (drawW - w) * (0.5 + 0.43 * Math.sin(base.heading));
      g.drawImage(this.art, 0, 0, aw, cut, -pan, 0, drawW, drawH);
      g.fillStyle = this.night ? '#13344933' : '#b6c5b32c';
      g.fillRect(0, 0, w, drawH);
    }
    g.fillStyle = gradient(g, 0, horizon - 4, 0, h, [
      [0, t[1]],
      [0.09, t[3]],
      [1, t[3]],
    ]);
    g.fillRect(0, horizon - 4, w, h - horizon + 4);
    const edge = track.width * 0.5,
      step = 4.7,
      start = s - behind + 1,
      end = start + far;
    const road = (v, x) => project(v, x, 0.02);
    // Absolute segment boundaries keep lane dashes, barriers and wet reflections attached to the surface.
    const near = Math.floor(start / step),
      last = Math.ceil(end / step);
    const roadRows = [],
      things = [];
    for (let i = last; i >= near; i--) {
      const ss = i * step,
        sa = Math.max(start, ss),
        a = track.sample(sa),
        b = track.sample(ss + step),
        fa = road(a, edge),
        ra = road(a, -edge),
        fb = road(b, edge),
        rb = road(b, -edge);
      if (!fa || !ra || !fb || !rb) continue;
      const n = Math.floor(wrap(ss, L) / step),
        tile = i - near,
        odd = n % 2 !== 0,
        dark = this.night;
      const middle = project(a),
        d = middle?.[3] || far;
      roadRows.push({
        d,
        go: () => {
          poly(g, dark ? (odd ? '#30404e' : '#31414f') : odd ? '#575c5e' : '#595e5f', [fa, ra, rb, fb]);
          for (const side of [-1, 1]) {
            const inside = side * edge,
              edge1 = inside + side * 0.28,
              outer = inside + side * 0.8;
            poly(g, n % 4 < 2 ? (this.night ? '#99b6bf' : '#e0d9c4') : t[4], [
              road(a, edge1),
              road(a, outer),
              road(b, outer),
              road(b, edge1),
            ]);
            poly(g, dark ? '#c4d6d8' : '#e6dcbe', [
              road(a, inside - side * 0.2),
              road(a, inside - side * 0.09),
              road(b, inside - side * 0.09),
              road(b, inside - side * 0.2),
            ]);
            if (n % 4 < 2) {
              const x = side * edge * 0.35;
              poly(g, dark ? '#a8c2cc' : '#dddac5', [
                road(a, x),
                road(a, x + 0.13),
                road(b, x + 0.13),
                road(b, x),
              ]);
            }
            if (this.wet && tile < 45) {
              const r = hash(n * 7 + side),
                x = side * edge * (0.5 + 0.47 * r);
              poly(g, side === 1 ? '#4daaba36' : '#ed687138', [
                road(a, x),
                road(a, x + (0.08 + r * 0.47)),
                road(b, x + 0.12),
                road(b, x - 0.05),
              ]);
            }
          }
          if (this.wet && n % 3 === 1) {
            for (let j = 0; j < 3; j++) {
              const x = (hash(n * 12 + j) - 0.5) * edge * 1.85;
              const pt = road(a, x);
              if (pt && pt[1] < h + 3) {
                line(
                  g,
                  this.night ? '#b2e0ed22' : '#dfedeb26',
                  Math.max(0.3, pt[2] * 0.012),
                  pt[0],
                  pt[1],
                  pt[0] + pt[2] * (0.2 + hash(n - j)),
                  pt[1],
                );
              }
            }
          }
          if (n % Math.round(L / step) === 0) {
            for (let j = 0; j < 16; j++)
              poly(g, j % 2 ? '#eef3ef' : '#2a3134', [
                road(a, -edge + (j * edge) / 8),
                road(a, -edge + ((j + 1) * edge) / 8),
                road(b, -edge + ((j + 1) * edge) / 8),
                road(b, -edge + (j * edge) / 8),
              ]);
          }
        },
      });
      if (n % 4 === 0 || n % 5 === 1) {
        const side = n % 4 === 0 ? 1 : -1,
          random = hash(Math.floor(n / 3) + side * 72),
          offset = edge + 3 + random * 6;
        const obj = project(a, side * offset);
        if (!obj || obj[3] < 4) continue;
        const city = t[6] === 'city' || t[6] === 'desert';
        let height = city ? 11 + random * 20 : 6 + random * 7;
        if (t[6] === 'desert' && random < 0.3) height *= 0.6;
        const sprite = this.scenery[Math.floor(random * 8) % 8],
          scale = obj[2],
          bh = height * scale,
          bw = bh * (city ? 0.54 : 0.49);
        if (obj[0] + bw > -3 && obj[0] - bw < w + 3)
          things.push({
            d: obj[3],
            go: () => g.drawImage(sprite, obj[0] - bw / 2, obj[1] - bh, bw, bh),
          });
      }
      if (n % 7 === 0) {
        const side = n % 14 === 0 ? 1 : -1,
          p = project(a, side * (edge + 1.7));
        if (p && p[3] > 2) {
          const sc = p[2];
          things.push({
            d: p[3],
            go: () => {
              const x = p[0],
                y = p[1],
                ht = 5.5 * sc;
              line(g, this.night ? '#4d626b' : '#73848a', Math.max(0.7, 0.09 * sc), x, y, x, y - ht);
              line(
                g,
                '#829298',
                Math.max(0.8, 0.1 * sc),
                x,
                y - ht,
                x + side * 1.6 * sc,
                y - ht - 0.22 * sc,
              );
              g.fillStyle = this.night ? '#c1f5fd' : '#e0edf1';
              g.fillRect(
                x + side * 1.35 * sc - 0.19 * sc,
                y - ht - 0.24 * sc,
                0.52 * sc,
                Math.max(1, 0.09 * sc),
              );
            },
          });
        }
      }
    }
    roadRows.forEach((row) => row.go());
    if (this.wet) {
      const sheen = gradient(g, w * 0.07, 0, w * 0.93, 0, [
        [0, '#36e8ff4a'],
        [0.32, '#2d91ff1e'],
        [0.51, '#0d112818'],
        [0.8, '#f2218750'],
        [1, '#ff446f31'],
      ]);
      g.fillStyle = sheen;
      g.fillRect(0, horizon, w, h - horizon);
    }
    const localId = track.id;
    if (['warangal', 'neon', 'hyderabad', 'mumbai', 'iceland'].includes(localId)) {
      const stone = localId === 'warangal',
        bridge = localId === 'mumbai';
      const shade = stone
        ? '#b57b4a'
        : bridge
          ? '#e2f3fa'
          : localId === 'iceland'
            ? '#fd5629'
            : localId === 'neon'
              ? '#75efff'
              : '#e8adff';
      const step = stone ? 90 : bridge ? 130 : 29;
      for (let i = Math.ceil(s / step); i * step - s < far; i++) {
        const y = i * step,
          span = track.width / 2;
        const a = at(y, span),
          b = at(y, -span),
          c = at(y, span * 0.56, 10),
          d = at(y, -span * 0.56, 10);
        if (!a || !b || !c || !d || a[3] < 4) continue;
        things.push({
          d: a[3],
          go: () => {
            const px = a[2],
              draw = (p, q, weight, col) =>
                line(g, col, Math.max(0.9, weight * px), p[0], p[1], q[0], q[1]);
            if (bridge || stone) {
              const x = [a[0], a[1] - px * (stone ? 9 : 22)],
                z = [b[0], b[1] - px * (stone ? 9 : 22)];
              draw(a, x, 1.13, shade);
              draw(b, z, 1.13, shade);
              draw(x, z, 1, shade);
              if (stone)
                for (let j = 0; j < 4; j++)
                  draw(
                    [x[0] - px * j, x[1] - 0.56 * px * j],
                    [z[0] + px * j, z[1] - 0.56 * px * j],
                    0.43,
                    j % 2 ? '#834627' : '#f3c269',
                  );
              if (bridge)
                for (let j = 1; j < 10; j++)
                  for (const side of [-1, 1]) {
                    const toe = at(y + j * 5, side * span);
                    if (toe) draw(side < 0 ? z : x, toe, 0.067, shade);
                  }
            } else
              for (const [p, q] of [
                [a, c],
                [c, d],
                [d, b],
              ]) {
                draw(p, q, 0.43, '#121727');
                draw(p, q, 0.155, shade);
              }
          },
        });
      }
    }
    const dist = (objS) => wrap(objS - s + L * 0.5, L) - L * 0.5;
    for (const o of track.obstacles || []) {
      const dd = dist(o.s);
      if (o.broken || dd < -1 || dd > far) continue;
      const a = at(s + dd, o.lane);
      if (a) {
        const sc = a[2];
        things.push({
          d: a[3],
          go: () => {
            const x = a[0],
              y = a[1];
            g.fillStyle = '#26323a';
            g.fillRect(x - 0.41 * sc, y - 0.08 * sc, 0.82 * sc, 0.1 * sc);
            if (o.kind === 'barrel') {
              g.fillStyle = '#d66d34';
              g.fillRect(x - 0.35 * sc, y - 0.9 * sc, 0.7 * sc, 0.87 * sc);
              g.fillStyle = '#eecc93';
              g.fillRect(x - 0.35 * sc, y - 0.61 * sc, 0.7 * sc, 0.17 * sc);
            } else {
              poly(g, '#ed7437', [
                [x, y - 0.8 * sc],
                [x + 0.29 * sc, y],
                [x - 0.29 * sc, y],
              ]);
              poly(g, '#f4debc', [
                [x - 0.12 * sc, y - 0.48 * sc],
                [x + 0.12 * sc, y - 0.48 * sc],
                [x + 0.18 * sc, y - 0.31 * sc],
                [x - 0.18 * sc, y - 0.31 * sc],
              ]);
            }
          },
        });
      }
    }
    for (const rpm of track.ramps || []) {
      const dd = dist(rpm.s);
      if (dd < -1 || dd > far) continue;
      const rs = s + dd,
        hw = rpm.width / 2,
        a = at(rs - rpm.length, rpm.lane - hw),
        b = at(rs - rpm.length, rpm.lane + hw),
        c = at(rs, rpm.lane + hw, rpm.height),
        d = at(rs, rpm.lane - hw, rpm.height);
      if (a && b && c && d)
        things.push({
          d: (a[3] + c[3]) * 0.5,
          go: () => {
            poly(g, '#8d7550', [a, b, c, d]);
            for (let j = 1; j < 6; j++) {
              const u = j / 6,
                x = rs - rpm.length + u * rpm.length;
              const v = at(x, rpm.lane - hw, rpm.height * u),
                w = at(x, rpm.lane + hw, rpm.height * u);
              if (v && w) line(g, '#f7bc65', Math.max(1, v[2] * 0.09), v[0], v[1], w[0], w[1]);
            }
          },
        });
    }
    const pack = [
      ...(sim.drivers || []).filter((q) => q !== sim.player),
      ...(sim.traffic || []),
      ...(peers || []),
    ];
    for (const q of pack) {
      const dd = dist(q.s);
      if (q.active === false || dd < -1 || dd > far) continue;
      const a = at(
        s + dd,
        q.lane,
        0.025 + (q.height || 0) + (q.ghost ? track.surfaceOffset?.(q.s, q.lane) || 0 : 0),
      );
      if (!a || a[3] < 0.7) continue;
      const index = q.model ?? q.index ?? 1,
        col = q.paint || ['#d74d69', '#279cbe', '#c68dfa', '#b7bec4', '#eeae35', '#398d7f'][index % 6];
      things.push({
        d: a[3],
        go: () => {
          g.save();
          if (q.ghost) g.globalAlpha = 0.43;
          this.paintCar(
            a[0],
            a[1],
            a[2] * 2.65,
            q.ghost ? '#d8a3ff' : col,
            index,
            false,
            q.skid || 0,
            q.height || 0,
          );
          g.restore();
        },
      });
    }
    things.sort((a, b) => b.d - a.d).forEach((item) => item.go());
    if (!front) {
      const a = at(s, playerLane, air + (track.surfaceOffset?.(s, playerLane) || 0));
      if (a) {
        const spin =
          sim.air && sim.trick === 'roll'
            ? Math.sin(Math.PI * 2 * clamp(sim.air / sim.airDuration, 0, 1))
            : 0;
        const x = a[0],
          y = a[1],
          sw = clamp(a[2] * 2.95, 62, w * 0.59);
        if (sim.drifting) {
          for (let j = 0; j < 11; j++) {
            const f = wrap(this.time * 1.4 + j / 11, 1);
            g.fillStyle = 'rgba(166,181,190,' + (1 - f) * 0.15 + ')';
            g.beginPath();
            g.ellipse(
              x + (j % 2 ? 1 : -1) * sw * (0.35 + f * 0.23),
              y - f * sw * 0.12,
              sw * (0.04 + 0.135 * f),
              sw * (0.025 + 0.052 * f),
              0,
              0,
              tau,
            );
            g.fill();
          }
        }
        this.paintCar(
          x,
          y,
          sw,
          this.custom.paint || this.spec.color || '#fe652c',
          this.spec.modelIndex || 0,
          !!sim.boost,
          (record?.k ?? sim.skid ?? 0) + spin * 0.8,
          air,
        );
      }
    } else if (camera !== 5) {
      const col = this.custom.paint || this.spec.color || '#fa682c',
        y = h * 0.91;
      const hood = gradient(g, 0, h * 0.8, 0, h, [
        [0, tint(col, 1.04, 19)],
        [0.49, tint(col, 0.66)],
        [1, tint(col, 0.34)],
      ]);
      g.fillStyle = hood;
      g.beginPath();
      g.moveTo(-w * 0.06, h);
      g.lineTo(w * 0.16, y + 0.01 * h);
      g.quadraticCurveTo(w * 0.5, y - 0.079 * h, w * 0.84, y + 0.01 * h);
      g.lineTo(w * 1.04, h);
      g.fill();
      if (camera === 1) {
        const dash = gradient(g, 0, h * 0.84, 0, h, [
          [0, '#344047'],
          [0.2, '#151f25'],
          [1, '#0d1319'],
        ]);
        g.fillStyle = dash;
        g.beginPath();
        g.moveTo(0, h * 0.89);
        g.quadraticCurveTo(w * 0.52, h * 0.8, w, h * 0.9);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.fill();
        g.strokeStyle = '#242c31';
        g.lineWidth = h * 0.055;
        g.beginPath();
        g.arc(w * 0.5, h * 1.12, h * 0.24, Math.PI * 1.05, Math.PI * 1.95);
        g.stroke();
      }
    }
    if (wx?.color && this.night) {
      g.fillStyle = '#0a124956';
      g.fillRect(0, 0, w, h);
    }
    if (wx?.color && !this.night) {
      g.fillStyle = wx.color[1] + '29';
      g.fillRect(0, 0, w, h);
    }
    if (airNow && airNow.density > 0.005) {
      g.fillStyle = gradient(g, 0, h * 0.13, 0, h * 0.9, [
        [0, '#00000000'],
        [0.38, wx.sand ? '#e68e3988' : '#acc6dc70'],
        [1, '#00000000'],
      ]);
      g.fillRect(0, 0, w, h);
    }
    if (particles && wx?.snow) {
      g.fillStyle = '#ffffffbb';
      for (let i = 0; i < 120; i++)
        g.fillRect(
          w * hash(i) + 12 * Math.sin(this.time + i),
          wrap(hash(i + 11) * h + this.time * (55 + (i % 9) * 7), h),
          2,
          2,
        );
    }
    if (particles && this.wet && wx?.rain) {
      const count = this.id === 'coast' ? 50 : 28;
      g.strokeStyle = '#c6e7ed35';
      g.lineWidth = 0.8;
      g.beginPath();
      for (let i = 0; i < count; i++) {
        const x = wrap(hash(i * 17) * w + this.time * (35 + (i % 8)), w),
          y = wrap(hash(i * 29) * h + this.time * (180 + (i % 11) * 11), h);
        g.moveTo(x, y);
        g.lineTo(x - 3, y + 6 + Math.max(0, sim.speed || 0) * 0.055);
      }
      g.stroke();
    }
    if (sim.crashAge > 0.5) {
      g.fillStyle = '#ffc57b';
      for (let j = 0; j < 14; j++) {
        const x = w * 0.5 + (hash(j * 3 + Math.floor(this.time * 20)) - 0.5) * w * 0.34,
          y = h * 0.75 - hash(j * 5) * h * 0.16;
        g.fillRect(x, y, 2.3, 1);
      }
    }
  }
  paintCar(x, y, w, color, index, boost, angle, air) {
    const g = this.g,
      h = w * (255 / 470);
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(5,9,12,' + (air ? 0.2 : 0.45) + ')';
    g.beginPath();
    g.ellipse(0, 0, w * 0.44, h * 0.075, 0, 0, tau);
    g.fill();
    g.translate(0, -h * 0.43);
    g.rotate(clamp(angle, -0.62, 0.62) * 0.15);
    g.transform(1, 0, clamp(angle, -0.55, 0.55) * 0.28, 1, 0, 0);
    if (boost) {
      for (const side of [-1, 1]) {
        const x = side * w * 0.255,
          base = h * 0.18;
        const flame = gradient(g, 0, base, 0, base + h * 0.55, [
          [0, '#f6fdff'],
          [0.22, '#4ce9ff'],
          [0.68, '#249cffb0'],
          [1, '#4474ff00'],
        ]);
        poly(g, flame, [
          [x - w * 0.032, base],
          [x + w * 0.032, base],
          [x + w * 0.025, base + h * 0.22],
          [x, base + h * (0.35 + 0.14 * Math.sin(this.time * 34))],
          [x - w * 0.02, base + h * 0.18],
        ]);
      }
    }
    const shell = this.sprite(color, index);
    if (this.wet && w > 55 && !air) {
      g.save();
      g.translate(0, h * 0.53);
      g.scale(1, -0.58);
      g.globalAlpha *= 0.18;
      g.drawImage(shell, -w * 0.5, -h, w, h);
      g.restore();
    }
    g.drawImage(shell, -w / 2, -h * 0.46, w, h);
    g.restore();
  }
}
