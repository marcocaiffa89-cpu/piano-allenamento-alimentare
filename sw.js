// Service worker: rende la web app disponibile offline.
// build.py aggiorna VERSIONE a ogni build: il telefono scarica la nuova versione alla prossima apertura.
const VERSIONE = '9269dc6226';
const CACHE = 'piano-stacco-' + VERSIONE;
const FILE = ['./', 'index.html', 'style.css', 'app.js', 'data.js', 'menu.js', 'anim.js', 'pianifica.js', 'manifest.webmanifest', 'pwa.js', 'font/font.css',
  'font/barlow-400.woff2', 'font/barlow-500.woff2', 'font/barlow-600.woff2', 'font/barlow-700.woff2',
  'font/barlow-condensed-600.woff2', 'font/barlow-condensed-700.woff2',
  'icone/stacco-32.png', 'icone/stacco-192.png', 'icone/stacco-512.png', 'icone/stacco-maskable-512.png', 'icone/stacco-apple-touch-icon.png'];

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
  if (url.origin !== location.origin) return;
  // Foto degli esercizi: si scaricano quando servono e restano in una cache a parte (non cambiano tra le versioni).
  if (url.pathname.includes('/anim/')) {
    e.respondWith(caches.open('stacco-foto-1').then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  // File dell'app: prima la cache (veloce e offline), la nuova versione arriva col nuovo service worker.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).catch(() =>
    req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
