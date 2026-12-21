// Optional, single-process persistence. Driver keys are returned only to the creator.
import { randomBytes, createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { decode } from '../dist/js/profile.js';
import { TRACKS } from '../dist/js/course-data.js';

export function storage(folder) {
  const memory = new Map();
  async function read(name) {
    if (!folder) return memory.get(name);
    try {
      return JSON.parse(await readFile(join(folder, name + '.json'), 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
  async function write(name, data) {
    if (!folder) {
      if (!memory.has(name) && memory.size >= 200) throw Error('Storage full');
      memory.set(name, data);
      return;
    }
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const dest = join(folder, name + '.json'),
      tmp = dest + '.tmp';
    await writeFile(tmp, JSON.stringify(data), { mode: 0o600 });
    await rename(tmp, dest);
  }
  let queue = Promise.resolve();
  function serial(job) {
    const work = queue.then(job);
    queue = work.catch(() => {});
    return work;
  }
  function keyName(key) {
    if (typeof key !== 'string' || !/^[a-f0-9]{48}$/.test(key)) throw Error('Enter a valid driver key.');
    return 'driver-' + createHash('sha256').update(key).digest('hex');
  }
  return {
    async restore(key) {
      const save = await read(keyName(key));
      if (!save) throw Error('Backup not found.');
      return save;
    },
    backup(q) {
      const key = q.key || randomBytes(24).toString('hex'),
        name = keyName(key);
      const { profile, ghosts } = decode(JSON.stringify(q.data));
      const data = {
        game: 'Velocity X',
        version: 6,
        profile,
        ghosts: Object.fromEntries(Object.entries(ghosts).map(([k, g]) => [k, JSON.parse(g)])),
      };
      return serial(async () => {
        const old = await read(name);
        if (q.key && !old) throw Error('Backup not found.');
        if (old && q.revision !== old.revision)
          throw Error('Backup changed. Load the latest save before updating it.');
        const revision = (old?.revision || 0) + 1;
        await write(name, { data, revision });
        return { key, revision, persistent: !!folder };
      });
    },
    board(track) {
      if (!TRACKS.some((t) => t.id === track)) throw Error('Unknown track');
      return read('board-' + track).then((rows) => rows || []);
    },
    finish(track, player, ms) {
      return serial(async () => {
        const rows = await this.board(track);
        rows.push({ name: player.name, model: player.model, time: ms / 1000 });
        await write('board-' + track, rows.sort((a, b) => a.time - b.time).slice(0, 30));
      });
    },
  };
}
