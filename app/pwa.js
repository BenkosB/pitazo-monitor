/* Pitazo web (iPhone): registra el service worker para que la app abra sin internet. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && location.hostname !== 'localhost')) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo sin conexión */ });
  });
})();
