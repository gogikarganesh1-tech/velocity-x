// Fixed 60 Hz inputs. Speeds in metres per second and angles in radians.
const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
export const levels = {
  Beginner: 0.8,
  Amateur: 1,
  Professional: 1.1,
  Expert: 1.18,
  Legendary: 1.26,
  Easy: 0.8,
  Normal: 1,
  Hard: 1.1,
};
export function response(sim, input, dt) {
  const v = Math.abs(sim.speed),
    s = sim.stats,
    mode = sim.settings.driving,
    real = mode === 'Simulation' ? 1 : mode === 'Sport' ? 0.5 : 0;
  const transfer = clamp((sim.accel || 0) * 0.006, -0.16, 0.14);
  const slide = sim.drifting ? 1 : 0;
  const bias = s.drive === 'RWD' ? 1 : s.drive === 'FWD' ? -1 : 0;
  const tyre =
    (1 - 0.21 * (sim.wear || 0)) *
    (1 - 0.065 * (sim.damage || 0)) *
    (s.tyre || 1) *
    (sim.grip < 0.95 ? s.wet || 1 : 1);
  const drag = clamp(v / s.max, 0, 1.4);
  const lateral = Math.min(1, (Math.abs(sim.steer) * v) / 50);
  const traction =
    (1 - real * lateral * lateral * 0.32) * tyre * sim.grip * (1 + transfer * bias) * (!bias ? 1.12 : 1);
  const steering = 1 / (1 + drag * drag * (0.12 + 0.51 * real));
  const attitude = sim.slip || 0;
  const counter = attitude * input.steer > 0;
  const yawTarget =
    -sim.steer *
    (slide ? 0.38 + 0.1 * bias + 0.12 * real : 0.069) *
    (1 + real * 0.32) *
    (1 + (0.98 - sim.grip) * 0.55);
  sim.slip =
    attitude +
    (yawTarget - attitude) * (1 - Math.exp(-dt * (counter ? 10 : 5 - real * 2) * (s.damping || 1)));
  return { real, bias, tyre, traction, steering, slide, counter, drag };
}
export function cornerLoads(sim, vx, dt) {
  const n = (sim.suspension ||= Array.from({ length: 4 }, () => ({ y: 0, v: 0 })));
  const pitch = clamp(-sim.accel * 0.0013, -0.019, 0.036),
    roll = clamp((vx - (sim.prevVx || 0)) * 0.009, -0.038, 0.038);
  sim.prevVx = vx;
  for (let i = 0; i < 4; i++) {
    const b = n[i],
      compression = sim.air ? -0.03 : sim.landedAt && sim.time - sim.landedAt < 0.095 ? 0.052 : 0;
    const t =
      (i % 2 === 0 ? pitch : -pitch) +
      (i < 2 ? roll : -roll) +
      compression +
      0.004 * Math.sin(sim.player.s * 0.8 + i);
    b.v += (170 * (t - b.y) - 19 * b.v * (sim.stats.damping || 1)) * dt;
    b.y = clamp(b.y + dt * b.v, -0.06, 0.068);
  }
  return n;
}
export function lineChoice(q, pack, tr, lane, goal, speed) {
  const max = tr.width * 0.39;
  const left = Math.min(max, lane + 3.55),
    right = Math.max(-max, lane - 3.55);
  let target = lane,
    best = -Infinity;
  for (const l of [lane, left, right]) {
    let score = -0.27 * Math.abs(l - lane) - 0.13 * Math.abs(l - q.lane);
    for (const o of pack) {
      if (q === o || o.active === false) continue;
      const d = o.s - q.s;
      if (d < -5 || d > 42) continue;
      const projected = d + (o.b.velocity.z - speed) * 0.55;
      const side = Math.abs(l - (o.lane + o.b.velocity.x * 0.24));
      if (side < 2.7 && projected < 23) score -= (2.7 - side) * (23 - Math.max(0, projected)) * 0.45;
    }
    if (score > best) {
      best = score;
      target = l;
    }
  }
  return { target, goal: goal * (best < -7 ? 0.69 : 1) };
}
