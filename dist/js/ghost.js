// Store one compact trajectory per circuit, independently from the replay buffer.
export const ghostKey = (id) => 'velocity-x.ghost.6.' + id;
const limit = 1200;
const round = (value) => Math.round(value * 100) / 100;

export class GhostRecorder {
  constructor(player) {
    this.samples = [[0, round(player.s), round(player.lane), 0, 0]];
    this.interval = 0.12;
  }

  record(sim, finishing = false) {
    const last = this.samples.at(-1);
    if (sim.time <= last[0] || (!finishing && sim.time - last[0] < this.interval)) return;
    this.samples.push([
      sim.time,
      round(sim.player.s),
      round(sim.player.lane),
      round(sim.height),
      round(sim.skid),
    ]);
    if (this.samples.length > limit) {
      this.samples = this.samples.filter((_, i, all) => i % 2 === 0 || i === all.length - 1);
      this.interval *= 2;
    }
  }
}

export function readGhost(trackId, length, storage) {
  try {
    const store = storage ?? localStorage;
    const v = JSON.parse(
      store.getItem(ghostKey(trackId)) ??
        store.getItem('velocity-x.ghost.5.' + trackId) ??
        store.getItem('velocity-x.ghost.1.' + trackId),
    );
    if (
      !v ||
      v.length !== length ||
      !Number.isFinite(v.time) ||
      v.time <= 0 ||
      !Number.isInteger(v.model) ||
      v.model < 0 ||
      v.model > 24 ||
      !Array.isArray(v.samples) ||
      v.samples.length < 2 ||
      v.samples.length > limit
    )
      return null;
    if (v.samples[0][0] !== 0 || v.samples.at(-1)[0] !== v.time) return null;
    return v.samples.every(
      (row, i) =>
        Array.isArray(row) &&
        row.length === 5 &&
        row.every(Number.isFinite) &&
        (i === 0 || row[0] > v.samples[i - 1][0]),
    )
      ? v
      : null;
  } catch {
    return null;
  }
}

export function saveGhost(trackId, length, time, model, samples, storage) {
  try {
    if (samples.length < 2 || samples.at(-1)[0] !== time) return false;
    const previous = readGhost(trackId, length, storage);
    if (previous && previous.time <= time) return false;
    (storage ?? localStorage).setItem(
      ghostKey(trackId),
      JSON.stringify({ length, time, model, samples }),
    );
    return true;
  } catch {
    return false;
  }
}

export function ghostPose(ghost, time) {
  if (!ghost || time > ghost.time) return null;
  const samples = ghost.samples;
  let from = 0,
    to = samples.length - 1;
  while (to - from > 1) {
    const middle = (from + to) >> 1;
    if (samples[middle][0] <= time) from = middle;
    else to = middle;
  }
  const a = samples[from],
    b = samples[to],
    interval = b[0] - a[0];
  const blend = Math.max(0, Math.min(1, (time - a[0]) / interval));
  const mix = (index) => a[index] + (b[index] - a[index]) * blend;
  return {
    id: 'trial-ghost',
    ghost: true,
    model: ghost.model,
    s: mix(1),
    lane: mix(2),
    height: mix(3),
    skid: mix(4),
    speed: (b[1] - a[1]) / interval,
  };
}
