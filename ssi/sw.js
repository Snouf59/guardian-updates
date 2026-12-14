// Service worker : fonctionnement hors connexion.
// BUILD est remplacé par l'identifiant du commit lors de la publication (nouvelle version = nouveau cache).
const BUILD = '__BUILD__';
const SHELL = `ssi-shell-${BUILD}`;
const ASSETS = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/engine.js', 'js/scenarios.js', 'js/learn.js', 'js/quiz.js', 'js/audio.js', 'js/store.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/qsenord-logo.png',
  'fonts/inter-var-latin.woff2'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ssi-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); if (r.ok) caches.open(SHELL).then((c) => c.put('index.html', copy)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((r) => { const copy = r.clone(); if (r.ok) caches.open(SHELL).then((c) => c.put(req, copy)); return r; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
