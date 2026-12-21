const version="velocity-x-9df1d15c24e1";const files=["./apex.css","./assets/icon-192.png","./assets/icon-512.png","./assets/icon.svg","./assets/models/chase-01.webp","./assets/models/chase-02.webp","./assets/models/chase-03.webp","./assets/models/chase-04.webp","./assets/models/chase-05.webp","./assets/models/chase-06.webp","./assets/models/chase-07.webp","./assets/models/chase-08.webp","./assets/models/chase-09.webp","./assets/models/chase-10.webp","./assets/models/chase-11.webp","./assets/models/chase-12.webp","./assets/models/chase-13.webp","./assets/models/chase-14.webp","./assets/models/chase-15.webp","./assets/models/chase-16.webp","./assets/models/chase-17.webp","./assets/models/chase-18.webp","./assets/models/chase-19.webp","./assets/models/chase-20.webp","./assets/models/chase-21.webp","./assets/models/chase-22.webp","./assets/models/chase-23.webp","./assets/models/chase-24.webp","./assets/models/chase-25.webp","./assets/models/rear-01.webp","./assets/models/rear-02.webp","./assets/models/rear-03.webp","./assets/models/rear-04.webp","./assets/models/rear-05.webp","./assets/models/rear-06.webp","./assets/models/rear-07.webp","./assets/models/rear-08.webp","./assets/models/rear-09.webp","./assets/models/rear-10.webp","./assets/models/rear-11.webp","./assets/models/rear-12.webp","./assets/models/rear-13.webp","./assets/models/rear-14.webp","./assets/models/rear-15.webp","./assets/models/rear-16.webp","./assets/models/rear-17.webp","./assets/models/rear-18.webp","./assets/models/rear-19.webp","./assets/models/rear-20.webp","./assets/models/rear-21.webp","./assets/models/rear-22.webp","./assets/models/rear-23.webp","./assets/models/rear-24.webp","./assets/models/rear-25.webp","./assets/models/vx-01.vxz","./assets/models/vx-02.vxz","./assets/models/vx-03.vxz","./assets/models/vx-04.vxz","./assets/models/vx-05.vxz","./assets/models/vx-06.vxz","./assets/models/vx-07.vxz","./assets/models/vx-08.vxz","./assets/models/vx-09.vxz","./assets/models/vx-10.vxz","./assets/models/vx-11.vxz","./assets/models/vx-12.vxz","./assets/models/vx-13.vxz","./assets/models/vx-14.vxz","./assets/models/vx-15.vxz","./assets/models/vx-16.vxz","./assets/models/vx-17.vxz","./assets/models/vx-18.vxz","./assets/models/vx-19.vxz","./assets/models/vx-20.vxz","./assets/models/vx-21.vxz","./assets/models/vx-22.vxz","./assets/models/vx-23.vxz","./assets/models/vx-24.vxz","./assets/models/vx-25.vxz","./assets/neon-hero.webp","./assets/tokyo-hero.webp","./assets/track-coast.webp","./assets/track-cyber.webp","./assets/track-desert.webp","./assets/track-dubai.webp","./assets/track-europe.webp","./assets/track-himalaya.webp","./assets/track-hyderabad.webp","./assets/track-iceland.webp","./assets/track-island.webp","./assets/track-london.webp","./assets/track-mountain.webp","./assets/track-mumbai.webp","./assets/track-neon.webp","./assets/track-newyork.webp","./assets/track-paradise.webp","./assets/track-paris.webp","./assets/track-rainforest.webp","./assets/track-tokyo.webp","./assets/track-valley.webp","./assets/track-warangal.webp","./index.html","./js/app.js","./js/atmosphere.js","./js/audio.js","./js/bay.js","./js/cars.js","./js/conditions.js","./js/controls.js","./js/course-data.js","./js/data.js","./js/district.js","./js/dynamics.js","./js/finish.js","./js/ghost.js","./js/icons.js","./js/landmarks.js","./js/network.js","./js/outdoors.js","./js/powertrain.js","./js/profile.js","./js/race.js","./js/render.js","./js/scenery.js","./js/season.js","./js/simulation.js","./js/software.js","./js/strategy.js","./js/studio.js","./js/tracks.js","./manifest.webmanifest","./style.css","./tour.css","./vendor/BufferGeometryUtils.js","./vendor/GLTFLoader.js","./vendor/LICENSE-barlow.txt","./vendor/LICENSE-cannon.txt","./vendor/LICENSE-inter.txt","./vendor/LICENSE-three.txt","./vendor/barlow-condensed-700.woff2","./vendor/barlow-condensed-800-italic.woff2","./vendor/cannon-es.js","./vendor/inter-variable.woff2","./vendor/three.module.js"];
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
