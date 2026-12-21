export class RoomClient {
  constructor(url) {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
      throw Error('Enter an HTTP or HTTPS server address.');
    if (u.search || u.hash) throw Error('Enter a server address without parameters.');
    this.base = u.href.replace(/\/$/, '');
    this.credentials = {};
    this.offset = 0;
  }
  async post(path, data = {}) {
    const c = new AbortController(),
      timer = setTimeout(() => c.abort(), ['/backup', '/restore'].includes(path) ? 20000 : 5500);
    try {
      const r = await fetch(this.base + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...this.credentials, ...data }),
        signal: c.signal,
      });
      const v = await r.json();
      if (!r.ok) throw Error(v.error || 'Connection failed');
      if (v.players) {
        this.latest = v;
        this.offset = v.serverTime - Date.now();
      }
      return v;
    } finally {
      clearTimeout(timer);
    }
  }
  async join(data) {
    const v = await this.post('/join', data);
    this.credentials = { id: v.id, room: v.room, token: v.token };
    return v;
  }
  async sync(state) {
    if (this.pending) return;
    this.pending = true;
    try {
      return await this.post('/sync', { state });
    } finally {
      this.pending = false;
    }
  }
  async leave() {
    try {
      await this.post('/leave');
    } catch {}
  }
  get peers() {
    return this.latest?.players.filter((q) => q.id !== this.credentials.id) || [];
  }
  get countdown() {
    return Math.max(0, (this.latest.start - Date.now() - this.offset) / 1000);
  }
}
