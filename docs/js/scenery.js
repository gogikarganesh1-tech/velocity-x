import { landmarks } from './landmarks.js';
// Everything static is batched with the other track geometry.
export function worldTour(tr, parts) {
  landmarks(tr, parts);
  const {
    byRoad,
    wp,
    add,
    beam,
    box,
    cyl,
    cone,
    rockShape,
    white,
    warm,
    red,
    glow,
    metal,
    dark,
    trim,
    std,
    low,
  } = parts;
  const { length: L, id } = tr,
    h = tr.width / 2;
  // Raised fan stands on the outside of the start straight.
  const skin = std('#c18b69'),
    jerseys = [glow, red, white, trim, dark];
  for (const side of [-1, 1]) {
    for (let row = 0; row < (low ? 1 : 3); row++) {
      const lane = side * (h + 2.25 + row * 0.83),
        y = 1.1 + row * 0.52;
      byRoad(box, dark, 30, lane, y / 2, 0.87, y, 19);
      for (let i = 0; i < 22; i++) {
        const s = 21 + i * 0.84 + (row % 2) * 0.26,
          top = y + 1.22 + 0.12 * Math.sin(i * 71 + row);
        const shirt = jerseys[(i * 7 + row) % 5];
        byRoad(cyl, shirt, s, lane, top - 0.35, 0.37, 0.68, 0.37);
        byRoad(parts.headShape, skin, s, lane, top + 0.12, 0.29, 0.33, 0.29);
        if (!low)
          for (const sign of [-1, 1]) {
            beam(
              wp(s + sign * 0.14, lane, top - 0.09),
              wp(s + sign * 0.36, lane - side * 0.14, top + (i % 3 === 1 ? 0.39 : -0.37)),
              0.092,
              shirt,
            );
            byRoad(cyl, dark, s + sign * 0.09, lane, (y + top - 0.64) / 2, 0.125, top - y - 0.64, 0.125);
          }
      }
    }
    byRoad(box, trim, 30, side * (h + 1.79), 0.91, 0.075, 0.21, 19);
  }
  if (id === 'neon') {
    for (const start of [17, L * 0.59]) {
      for (let n = 0; n < 9; n++) {
        const s = start + n * 10.8,
          light = n % 3 ? glow : trim;
        for (const side of [-1, 1]) {
          const toe = wp(s, side * (h + 1), 0),
            elbow = wp(s, side * h, 5),
            peak = wp(s, side * h * 0.54, 10);
          beam(toe, elbow, 0.44, metal);
          beam(elbow, peak, 0.46, metal);
          beam(wp(s - 0.22, side * (h + 0.88), 0.4), wp(s - 0.22, side * h, 5), 0.15, light);
          beam(wp(s - 0.22, side * h, 5), wp(s - 0.22, side * h * 0.54, 10), 0.17, light);
        }
        byRoad(box, dark, s, 0, 10, h * 1.1, 0.43, 0.5);
        byRoad(box, light, s - 0.26, 0, 9.92, h * 1.1, 0.18, 0.1);
      }
    }
  }
  if (id === 'mountain') {
    for (const f of [0.055, 0.46, 0.73]) {
      const a = wp(f * L, -h - 16, 23),
        b = wp(f * L + 32, h + 16, 27);
      beam(a, b, 0.12, dark);
      for (const p of [a, b]) beam(p, { ...p, y: p.y - 32 }, 0.64, metal);
      for (let j = 1; j < 5; j++) {
        const x = a.x + ((b.x - a.x) * j) / 5,
          y = a.y + ((b.y - a.y) * j) / 5,
          z = a.z + ((b.z - a.z) * j) / 5;
        add(cyl, dark, x, y - 1, z, 0.15, 2, 0.15);
        add(box, red, x, y - 3, z, 3, 2.4, 2);
        add(box, metal, x, y - 2.72, z, 3.07, 1.19, 2.09);
      }
    }
  }
  if (id === 'desert') {
    const strata = ['#803524', '#a74b31', '#d98045'].map(parts.stoneMaterial);
    for (let i = 0; i < 55; i++) {
      const s = (0.022 + i * 0.012) * L;
      for (const side of [-1, 1]) {
        if ((i > 12 && i < 26) || i % 7 === 0) continue;
        const size = 14 + 6 * Math.sin(i * 71 + side),
          level = 8 + 4 * Math.sin(i * 1.6);
        for (let k = 0; k < 3; k++)
          byRoad(
            rockShape,
            strata[k],
            s,
            side * (h + size * 0.62 + 5),
            level * k,
            size - k * 2,
            level * 1.68,
            30 - k * 5,
          );
      }
    }
  }
  if (id === 'paradise') {
    for (let j = 0; j < 12; j++) {
      const s = (0.12 + j * 0.035) * L,
        lane = h + 27 + Math.sin(j * 15) * 12,
        a = wp(s, lane);
      add(rockShape, white, a.x, -5, a.z, 5, 3, 14);
      add(cyl, dark, a.x, 2, a.z, 0.19, 15, 0.19);
      add(parts.pyramid, j % 2 ? white : warm, a.x + 2, 2.5, a.z, 7, 14, 1, 0, 0.23);
    }
  }
  const turbines = [];
  if (id === 'valley')
    for (let i = 0; i < 13; i++) {
      const s = L * (0.045 + i * 0.071),
        lane = (i % 2 ? 1 : -1) * (h + 32);
      byRoad(cyl, white, s, lane, 17, 1.8, 44, 1.8);
      const hub = wp(s, lane, 39);
      hub.z -= 2;
      turbines.push(hub);
    }
  return turbines;
}
