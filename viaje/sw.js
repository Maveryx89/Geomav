// Service worker: la app abre sin señal.
// - Cascarón (HTML, JS, mapa, librería): cache-first, se renueva en segundo plano.
// - Fotos públicas de Supabase Storage: cache-first (se ven offline una vez vistas).
// - Datos (REST/Auth de Supabase): nunca pasan por aquí; la app los guarda en IndexedDB.
const V = 'viaje-v3';
const SHELL = ['./', 'index.html', 'app.js', 'tour.js', 'manual.html', 'geo.js', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'portada.jpg',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js'];
const FOTOS = 'viaje-fotos-v1';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== FOTOS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co')) {
    if (!u.pathname.startsWith('/storage/v1/object/public/')) return; // datos: red directa
    e.respondWith(caches.open(FOTOS).then(c => c.match(r).then(hit => hit || fetch(r).then(res => {
      if (res.ok) c.put(r, res.clone());
      return res;
    }))));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: u.origin === location.origin }).then(hit => {
    const net = fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => hit || (r.mode === 'navigate' ? caches.match('index.html') : undefined));
    return hit || net;
  }));
});
