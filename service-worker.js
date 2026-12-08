/* Soul Encounters App · service worker
   Network-first: anyone who is online always gets the newest App straight
   from the server, so an update reaches them on their very next visit.
   Whatever was fetched is kept as an offline copy and used only when there
   is no connection. Browsers that still hold the earlier cache-first worker
   pick this one up automatically and refresh once. */
const CACHE_NAME = 'soul-encounters-v3';

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      const old = keys.filter(key => key !== CACHE_NAME);
      return Promise.all(old.map(key => caches.delete(key)))
        .then(() => self.clients.claim())
        .then(() => {
          if (!old.length) return;
          return self.clients.matchAll({ type: 'window' }).then(wins => {
            /* Not awaited on purpose: the refreshed page is served by this
               worker, which only starts answering once activation is done. */
            wins.forEach(w => { w.navigate(w.url).catch(() => {}); });
          });
        });
    })
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;            /* audio/video seeking */
  if (new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req).then(res => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() =>
      caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
    )
  );
});
