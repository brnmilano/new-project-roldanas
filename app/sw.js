// Guarda os arquivos do app para abrir mesmo sem internet.
var CACHE = 'dm-roldanas-v2';
var FILES = ['./', 'index.html', 'style.css', 'core.js', 'app.js', 'vendor/xlsx.full.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'vendor/fonts/archivo-latin.woff2', 'vendor/icons/whatsapp.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});
// Rede primeiro (para receber atualizações); sem internet, usa a cópia guardada.
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match(e.request); })
  );
});
