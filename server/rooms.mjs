import { TRACKS } from '../dist/js/course-data.js';
import http from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { storage } from './storage.mjs';

export function roomServer({ now = Date.now, origins = [], folder = null } = {}) {
  const rooms = new Map(),
    db = storage(folder),
    rates = new Map();
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && origins.length && !origins.includes(origin)) {
      res.writeHead(403);
      return res.end();
    }
    const h = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': origin || '*',
      Vary: 'Origin',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    const send = (s, v) => {
      res.writeHead(s, h);
      res.end(JSON.stringify(v));
    };
    if (req.method === 'OPTIONS') return send(204, {});
    const path = req.url;
    if (
      req.method !== 'POST' ||
      !['/join', '/start', '/sync', '/leave', '/board', '/backup', '/restore'].includes(path)
    )
      return send(404, { error: 'Unknown room action' });
    try {
      const cloud = path === '/backup' || path === '/restore';
      if (cloud || path === '/join') {
        const t = now(),
          key = req.socket.remoteAddress;
        for (const [k, r] of rates) if (t >= r.expires) rates.delete(k);
        const rate = rates.get(key) || { expires: t + 60000, count: 0 };
        rates.set(key, rate);
        if (++rate.count > 40) return send(429, { error: 'Please wait before retrying.' });
      }
      const limit = path === '/backup' ? 4000000 : 4096;
      let size = 0;
      const chunks = [];
      for await (const c of req) {
        size += c.length;
        if (size > limit) throw Error('Message too large');
        chunks.push(c);
      }
      const q = JSON.parse(Buffer.concat(chunks).toString()),
        t = now();
      if (path === '/backup') return send(200, await db.backup(q));
      if (path === '/restore') return send(200, await db.restore(q.key));
      if (path === '/board') return send(200, { rows: await db.board(q.track) });
      for (const [code, r] of rooms) {
        for (const [id, p] of r.players) if (t - p.seen > 30000 && !p.finished) r.players.delete(id);
        if (!r.players.size || t - r.changed > 1800000) rooms.delete(code);
        else if (!r.players.has(r.host)) r.host = r.players.keys().next().value;
      }
      let room = rooms.get(String(q.room || '').toUpperCase()),
        p,
        token;
      if (path === '/join') {
        const track = TRACKS.some((t) => t.id === q.track) ? q.track : 'tokyo';
        const open = q.public === true;
        if (open)
          room = [...rooms.values()].find(
            (r) => r.open && r.track === track && !r.start && r.players.size < 6,
          );
        else if (room?.open) throw Error('Choose Find race for public rooms');
        if (!room) {
          if (q.room && !open) throw Error('Room not found');
          if (rooms.size >= 100) throw Error('Server full');
          const code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
          room = { code, track, open, players: new Map(), start: 0, order: [], changed: t };
          rooms.set(code, room);
        }
        if (room.start || room.players.size >= 6) throw Error('Room is racing or full');
        token = randomBytes(24).toString('hex');
        p = {
          id: randomUUID(),
          token,
          name: String(q.name || 'Driver').slice(0, 20),
          model: Math.max(0, Math.min(24, +q.model || 0)) | 0,
          s: 0,
          lane: 0,
          speed: 0,
          seen: t,
          finished: false,
        };
        room.players.set(p.id, p);
        room.host ||= p.id;
        if (open && room.players.size >= 2) room.start = t + 5500;
      } else {
        p = room?.players.get(q.id);
        if (!p || p.token !== q.token) throw Error('Room session expired');
        p.seen = t;
        if (path === '/leave') {
          room.players.delete(p.id);
          return send(200, { left: true });
        }
        if (path === '/start') {
          if (room.players.size < 2 || room.host !== p.id)
            throw Error('Two drivers and the host are required');
          room.start ||= t + 4500;
        }
        if (q.state && path === '/sync' && room.start && t >= room.start && !p.finished) {
          const a = q.state;
          if ([a.s, a.lane, a.speed].every(Number.isFinite)) {
            const elapsed = (t - room.start) / 1000;
            const length = TRACKS.find((t) => t.id === room.track).length;
            if (
              room.open &&
              (a.s > elapsed * 180 + 10 || a.s > p.s + 180 * ((t - (p.last || room.start)) / 1000) + 25)
            )
              throw Error('Invalid race distance');
            p.last = t;
            p.s = Math.max(-50, Math.min(20000, a.s));
            p.lane = Math.max(-22, Math.min(22, a.lane));
            p.speed = Math.max(-8, Math.min(180, a.speed));
            if (a.finished) {
              if (room.open && p.s < 2 * length - 1) throw Error('Two laps required');
              p.finished = true;
              room.order.push(p.id);
              if (room.open) await db.finish(room.track, p, t - room.start);
            }
          }
        }
      }
      room.changed = t;
      send(200, {
        room: room.code,
        public: room.open,
        track: room.track,
        serverTime: t,
        start: room.start,
        host: room.host,
        id: p.id,
        ...(token ? { token } : {}),
        order: room.order,
        players: [...room.players.values()].map(({ token, seen, last, ...v }) => v),
      });
    } catch (e) {
      send(400, { error: e.code ? 'Storage unavailable' : e.message });
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 8787;
  roomServer({
    folder: process.env.VX_DATA || '.velocity-data',
    origins: (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean),
  }).listen(port, '0.0.0.0', () => console.log('Velocity X rooms on port ' + port));
}
