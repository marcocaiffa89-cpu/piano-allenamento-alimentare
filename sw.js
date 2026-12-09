// Service worker: rende la web app disponibile offline.
// build.py aggiorna VERSIONE a ogni build: il telefono scarica la nuova versione alla prossima apertura.
const VERSIONE = 'f0fa9e1e5f';
const CACHE = 'piano-' + VERSIONE;
const FILE = ['./', 'index.html', 'style.css', 'app.js', 'data.js', 'menu.js', 'pianifica.js', 'manifest.webmanifest',
  'icone/icona-192.png', 'icone/icona-512.png', 'icone/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE && n.startsWith('piano-')).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Font di Google: dalla cache se ci sono, altrimenti dalla rete e poi in cache.
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open('piano-font').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // File dell'app: prima la cache (veloce e offline), la nuova versione arriva col nuovo service worker.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).catch(() =>
    req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
