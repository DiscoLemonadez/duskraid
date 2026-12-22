/* Keeps a copy of the game on the phone so it opens without internet. New versions load whenever you're online.
   The cache name changes with every release (written by gfx/tools/release.py), and the old caches are dropped.
   Art files have a content hash in their names (art/units/wolf.<hash>.webp, listed by art/manifest.json), so a stored
   copy is always the right one: they come from the cache first. The page, its manifests and everything else come from
   the network first; the stored copy is used when the network fails or answers with an error (404/500), and a page that
   takes longer than 4 s to load is answered from the cache meanwhile. */
const NAME = 'duskraid-b3865cd2a8';
const FILES = ['./', 'index.html', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const put = (req, res) => caches.open(NAME).then(c => c.put(req, res)).catch(() => {});   /* full storage etc: just don't keep it */
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('duskraid-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const saved = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
  /* hashed art: never changes under its name */
  if (/\/art\/(units|props|ground)\/[^/]+\.[0-9a-f]{10}\.webp$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) put(req, r.clone()); return r; })));
    return;
  }
  const fresh = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { put(req, r.clone()); return r; } return saved().then(s => s || r); });
  if (req.mode !== 'navigate') { e.respondWith(fresh.catch(() => saved().then(r => r || Response.error()))); return; }
  const slow = new Promise(done => setTimeout(() => saved().then(r => r && done(r)), 4000));
  e.respondWith(Promise.race([fresh, slow]).catch(() => saved().then(r => r || Response.error())));
  e.waitUntil(fresh.catch(() => {}));
});
