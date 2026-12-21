const map = {
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'drift',
  ShiftLeft: 'nitro',
  ShiftRight: 'nitro',
  KeyE: 'upgear',
  KeyQ: 'downgear',
  KeyV: 'rear',
  KeyC: 'camera',
  KeyR: 'reset',
  KeyP: 'pit',
  Escape: 'pause',
};
export class Controls {
  constructor(surface, settings, action) {
    Object.assign(this, {
      keys: new Set(),
      points: new Map(),
      padLast: {},
      touch: matchMedia('(pointer:coarse)').matches,
      tilt: 0,
      active: false,
      settings,
      action,
    });
    const edge = (a) => {
      if (a === 'nitro') action('boost');
      if (['rear', 'camera', 'reset', 'pit', 'pause', 'upgear', 'downgear'].includes(a)) action(a);
    };
    window.addEventListener('keydown', (e) => {
      const a = map[e.code];
      if (!this.active || !a || e.target?.matches?.('select,input')) return;
      e.preventDefault();
      this.touch = false;
      if (!e.repeat) edge(a);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    surface.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-drive]');
      if (!b || !this.active) return;
      e.preventDefault();
      this.touch = true;
      edge(b.dataset.drive);
      b.setPointerCapture?.(e.pointerId);
      this.points.set(e.pointerId, b);
      b.classList.add('pressed');
    });
    const up = (e) => {
      const b = this.points.get(e.pointerId);
      this.points.delete(e.pointerId);
      if (b && ![...this.points.values()].includes(b)) b.classList.remove('pressed');
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      surface.addEventListener(ev, up);
    this.edge = edge;
    window.addEventListener('deviceorientation', (e) => {
      const a = screen.orientation?.angle ?? window.orientation ?? 0;
      this.tilt = Math.max(
        -1,
        Math.min(1, ((a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma) || 0) / 28),
      );
    });
    const blur = () => {
      this.clear();
      if (this.active) action('autoPause');
    };
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) blur();
    });
  }
  clear() {
    this.keys.clear();
    for (const b of this.points.values()) b.classList.remove('pressed');
    this.points.clear();
    this.padLast = {};
  }
  state() {
    const a = new Set([...this.keys].map((k) => map[k]));
    for (const b of this.points.values()) a.add(b.dataset.drive);
    let pad;
    try {
      pad = Array.from(navigator.getGamepads?.() || []).find(Boolean);
    } catch {}
    const b = (i) => pad?.buttons[i]?.value || 0;
    for (const [k, i] of [
      ['rear', 5],
      ['downgear', 4],
      ['upgear', 1],
      ['camera', 3],
      ['reset', 8],
      ['pause', 9],
      ['nitro', 0],
    ]) {
      const v = b(i) > 0.3;
      if (this.active && v && !this.padLast[k]) this.edge(k);
      this.padLast[k] = v;
    }
    const axis = pad?.axes[0] || 0,
      steer =
        Number(a.has('right')) - Number(a.has('left')) ||
        (Math.abs(axis) > 0.1 ? axis : this.touch && this.settings.tilt ? this.tilt : 0),
      brake = a.has('brake') ? 1 : b(6);
    return {
      steer,
      brake,
      gas: brake ? 0 : a.has('gas') || (this.touch && this.settings.autoGas) ? 1 : b(7),
      drift: a.has('drift') || b(2) > 0.3,
      nitro: a.has('nitro') || b(0) > 0.3,
    };
  }
}
