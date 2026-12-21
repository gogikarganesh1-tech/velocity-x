// Original race scenery. Locations are fictional closed routes.
export function landmarks(track, parts) {
  const {
    byRoad: B,
    wp: P,
    beam: line,
    box,
    cyl,
    cone,
    pyramid,
    glow,
    metal,
    dark,
    white,
    trim,
    std,
    basic,
    tree,
    signM,
    plane,
    skins,
    low,
  } = parts;
  const { id, length: L, width } = track,
    h = width / 2;
  const girder = (s, x, y, a, b, c, mat = dark, d = 0.27) => line(P(s, x, y), P(a, b, c), d, mat);
  const pillar = (s, x, t, w, m) => B(box, m, s, x, t / 2 - 1, w, t + 2, w);
  const beam = (s, y, w, m) => B(box, m, s, 0, y, w, 0.54, 1.05);
  if (id === 'warangal') {
    const sandstone = std('#9a583b'),
      gold = std('#e7aa59'),
      stripe = std('#593629'),
      ivory = std('#ceb08c');
    for (const s of [69, 152, 0.38 * L, 0.71 * L]) {
      for (const side of [-1, 1]) {
        const a = side * (h + 1.7);
        pillar(s, a, 10, 1.45, sandstone);
        for (let j = 0; j < 17; j++) {
          const sz = j === 0 || j > 13 ? 2.55 : 1.56 + 0.155 * Math.cos(j * 1.38);
          B(box, j % 3 === 1 ? stripe : ivory, s, a, 0.34 + 0.55 * j, sz, 0.18, sz);
        }
        for (let j = 0; j < 7; j++) B(cyl, gold, s - 1.18, a, 2.2 + 0.802 * j, 0.72, 0.44, 0.72);
        for (let j = 0; j < 5; j++) B(box, sandstone, s, a, 9.3 + j * 0.33, 3 + j * 0.99, 0.325, 2.22);
        B(pyramid, gold, s, a, 12.5, 2, 3.2, 2, Math.PI / 4);
      }
      for (let j = 0; j < 4; j++)
        beam(s, 9.7 + j * 0.56, width + 6 + j * 1.4, [stripe, sandstone, gold, sandstone][j]);
      for (let x = -12; x <= 12; x += 1.2) B(box, ivory, s - 0.61, x, 10.29, 0.73, 0.38, 0.25);
    }
    for (let j = 0; j < 64; j++) {
      const s = 54 + j * 4.4;
      for (const side of [-1, 1]) pillar(s, (h + 5) * side, 2.5 + Math.sin(s) * 0.3, 3.88, sandstone);
    }
    B(plane, signM('WARANGAL', '#5b2415', '#ffc764'), 67.92, 0, 9, 9, 1.38, 1, Math.PI);
  }
  if (id === 'mumbai') {
    for (const z of [85, 202, L * 0.56]) {
      for (const side of [-1, 1]) {
        const x = (h + 0.85) * side;
        girder(z, x, 0, z, x * 0.6, 48, white, 1.19);
        girder(z, x, 0, z, x * 1.33, 48, white, 1.28);
        for (let j = 1; j <= 10; j++)
          for (let k of [-1, 1]) {
            girder(z, x * 0.72, 46 - j * 1.52, z + k * (12 + j * 4.29), x, 0.62, white, 0.081);
          }
      }
      beam(z, 35, width * 1.24, white);
      beam(z, 29, width * 1.24, white);
    }
    for (let j = 0; j < 31; j++)
      pillar(j * 9 + 80, -55 - 8 * Math.sin(j), 30 + Math.sin(j * 8) * 16, 8, skins[j % 4]);
  }
  if (id === 'hyderabad') {
    const pink = basic('#ff478a');
    for (let j = 0; j < 18; j++) {
      const s = 46 + j * 7.3;
      for (const side of [-1, 1]) {
        girder(s, side * h, 0, s + 10, side * 4, 13, metal, 0.69);
        girder(s - 0.35, side * h, 0.31, s + 9.65, side * 4, 13, j % 2 ? pink : glow, 0.28);
      }
      beam(s + 10, 13, 8, j % 2 ? glow : pink);
    }
    B(plane, signM('HYDERABAD', '#181237', '#a4ecff'), 66, 0, 9, 13, 2.6, 1, Math.PI);
  }
  if (id === 'london' || id === 'paris') {
    const paris = id === 'paris',
      sign = signM(paris ? 'PARIS' : 'LONDON', paris ? '#672341' : '#153652', '#ffe9b4');
    for (const side of [-1, 1]) {
      pillar(67, side * (h + 1), 8, 0.53, metal);
      for (let i = 0; i < 10; i++) pillar(46 + i * 10, side * (h + 4), 3.4, 0.2, metal);
    }
    beam(67, 7, width + 2.6, metal);
    B(plane, sign, 66.62, 0, 7, 8, 1.77, 1, Math.PI);
  }
  if (id === 'london') {
    const n = 44,
      s = 127,
      x = 34;
    const at = (a, r) => P(s, x + r * Math.cos(a), 36 + r * Math.sin(a));
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2,
        b = ((j + 1) / n) * Math.PI * 2;
      line(at(a, 30), at(b, 30), 0.59, white);
      line(at(a, 28), at(b, 28), 0.34, white);
      line(at(a, 29), at(0, 0), 0.095, white);
      B(box, glow, s, x + 30 * Math.cos(a), 36 + 30 * Math.sin(a), 2.4, 1.54, 1.8);
    }
    for (let j of [-1, 1]) line(P(s, x + j * 12, 0), at(0, 0), 1.21, white);
    pillar(85, -19, 39, 8, std('#a37a53'));
    B(pyramid, dark, 85, -19, 47, 12, 17, 12, Math.PI / 4);
    for (let i = 0; i < 12; i++) {
      let a = (i * Math.PI) / 6;
      B(box, white, 80.87, -19 + 3 * Math.cos(a), 34 + 3 * Math.sin(a), 0.52, 0.52, 0.13);
    }
    girder(80.85, -19, 34, 80.85, -20, 36, white);
    girder(80.85, -19, 34, 80.85, -17, 34, white);
  }
  if (id === 'paris') {
    const iron = std('#43241f'),
      s = 126,
      x = -32;
    for (let j = 0; j < 30; j++) {
      const w = 1 + 13 * (1 - j / 30) ** 2,
        n = 1 + 13 * (1 - (j + 1) / 30) ** 2,
        y = j * 3;
      for (let a of [-1, 1])
        for (let b of [-1, 1]) {
          girder(s + a * w, x + b * w, y, s + a * n, x + b * n, y + 3, iron, 0.84);
          girder(s + a * w, x + b * w, y, s + a * n, x - b * n, y + 3, iron, 0.21);
          girder(s + a * w, x + b * w, y, s - a * n, x + b * n, y + 3, iron, 0.21);
        }
      if ([6, 13, 28].includes(j)) B(box, iron, s, x, y, 2 * w + 2, 1.55, 2 * w + 2);
    }
    B(cyl, metal, s, x, 94, 0.39, 14, 0.39);
  }
  if (id === 'rainforest') {
    for (let s = 0; s < L; s += low ? 16 : 6) {
      for (const d of [-1, 1]) {
        const x = d * (h + 7 + 4 * Math.sin(s)),
          y = 15 + 6 * Math.sin(s * 3);
        tree(s, x, y, true);
        tree(s, x * 1.43, y + 4, false);
        if (!low) girder(s, x, y * 0.84, s + 2, x * 0.69, 5, dark, 0.084);
      }
    }
  }
  if (id === 'iceland') {
    const fire = basic('#ff4a08'),
      charcoal = std('#251d25'),
      magma = basic('#ffab1f');
    for (let s = 1; s < L; s += low ? 10 : 4) {
      for (let d of [-1, 1]) {
        const x = d * (h + 8 + Math.sin(s * 0.36) * 2.2);
        B(cyl, charcoal, s, x, 1, 6, 9 + 6 * Math.sin(s * 0.16), 6);
        girder(s, d * (h + 1), 0.29, s + (low ? 10 : 4), d * (h + 1), 0.29, fire, 0.42);
        B(box, magma, s, x * 0.8, 0.1, 0.79, 0.24, 3.6, s * 0.42);
      }
    }
    for (let s of [120, 320, L * 0.75]) {
      B(cone, charcoal, s, -71, 24, 103, 76, 103);
      for (let j = 0; j < 12; j++)
        girder(s, -71, 62, s + Math.cos(j) * 42, -71 + Math.sin(j) * 42, 1, fire, 1.8);
    }
  }
}
