/* Pitazo web — guarda la app en el celular para que funcione sin internet.
   Solo maneja los archivos propios; las llamadas al servidor (Supabase, Gemini) pasan directo. */
'use strict';
const CACHE = 'pitazo-2.1.1-mxm8egya';
const ARCHIVOS = ["./","index.html","manifest.webmanifest","pwa.js","styles.css","icono-180.png","icono-192.png","icono-512.png","deportes.js","torneo.js","escudos.js","vistas.js","tarjeta.js","planilla.js","nube.js","app.js","fonts/atkinson-hyperlegible-latin-400-normal.woff2","fonts/atkinson-hyperlegible-latin-700-normal.woff2","fonts/saira-extra-condensed-latin-700-normal.woff2","fonts/saira-extra-condensed-latin-800-normal.woff2"];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pitazo-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const r = ev.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  // Primero lo guardado (abre al instante y sin señal); en segundo plano se actualiza.
  ev.respondWith(caches.open(CACHE).then(async (c) => {
    const guardado = await c.match(r, { ignoreSearch: true });
    const red = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    if (guardado) { ev.waitUntil(red); return guardado; }
    const res = await red;
    return res || c.match('./index.html');
  }));
});
