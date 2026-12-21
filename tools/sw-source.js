const prefix = 'vx:' + new URL(self.registration.scope).pathname + ':';
const key = prefix + version;
const url = (p) => new URL(p, self.registration.scope).href;
const known = new Set(files.map(url));
const core = files.filter((f) => !f.endsWith('.vxz') || f.endsWith('vx-01.vxz'));
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(key)
      .then((cache) => cache.addAll(core.map((p) => new Request(url(p), { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(prefix) && k !== key).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
async function getAsset(path) {
  const cache = await caches.open(key);
  const saved = await cache.match(path);
  if (saved) return saved;
  const response = await fetch(new Request(path, { cache: 'reload' }));
  if (response.ok) {
    try {
      await cache.put(path, response.clone());
    } catch {}
  }
  return response;
}
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const u = new URL(event.request.url);
  u.search = '';
  u.hash = '';
  if (u.href === self.registration.scope) u.href = url('./index.html');
  if (known.has(u.href)) event.respondWith(getAsset(u.href));
});
self.addEventListener('message', (event) => {
  if (event.data !== 'garage' || !event.ports[0]) return;
  const port = event.ports[0];
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(key);
        const cars = files.filter((f) => f.endsWith('.vxz'));
        for (const [i, f] of cars.entries()) {
          const path = url(f);
          if (!(await getAsset(path)).ok || !(await cache.match(path))) throw Error();
          port.postMessage({ count: i + 1, total: cars.length });
        }
      } catch {
        port.postMessage({ error: true });
      }
    })(),
  );
});
