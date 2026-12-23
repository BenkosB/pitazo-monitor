/* Pitazo Monitor — avisos de gol e inicio de partido (solo en la app de Android).
   El celular se suscribe en Firebase al tema de cada torneo; Pitazo no guarda quién recibe avisos. */
(function (global) {
  'use strict';

  const CLAVE = 'pitazo_monitor_avisos';
  const Cap = global.Capacitor;
  const FM = Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins ? Cap.Plugins.FirebaseMessaging : null;

  const QUITAR = CLAVE + '_quitar'; // bajas que no alcanzaron a llegar a Firebase por falta de conexión
  function leer(k) { try { const l = JSON.parse(localStorage.getItem(k || CLAVE) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function guardar(l, k) { try { localStorage.setItem(k || CLAVE, JSON.stringify(l)); } catch (e) { /* sin espacio */ } }
  const tema = (c) => 'pitazo_' + c.replace('-', '');
  const activo = (c) => leer().indexOf(c) >= 0;

  async function canal() {
    await FM.createChannel({ id: 'partidos', name: 'Goles e inicio de partidos', description: 'Avisos de los torneos que sigues', importance: 4, vibration: true });
  }
  // Devuelve 'ok' o 'sin-permiso'; lanza un error si no hay conexión con Firebase.
  async function activar(c) {
    let p = await FM.checkPermissions();
    if (p.receive !== 'granted') p = await FM.requestPermissions();
    if (p.receive !== 'granted') return 'sin-permiso';
    await canal();
    await FM.getToken();
    await FM.subscribeToTopic({ topic: tema(c) });
    guardar(leer().filter(x => x !== c).concat([c]));
    guardar(leer(QUITAR).filter(x => x !== c), QUITAR);
    return 'ok';
  }
  async function desactivar(c) {
    await FM.unsubscribeFromTopic({ topic: tema(c) });
    guardar(leer().filter(x => x !== c));
  }
  // Al dejar de seguir un torneo: se apaga de una vez aquí y, si no hay conexión, la baja se reintenta al abrir la app.
  async function soltar(c) {
    if (!FM || !activo(c)) return;
    guardar(leer().filter(x => x !== c));
    guardar(leer(QUITAR).filter(x => x !== c).concat([c]), QUITAR);
    await bajas();
  }
  async function bajas() {
    for (const c of leer(QUITAR)) {
      try { await FM.unsubscribeFromTopic({ topic: tema(c) }); if (!activo(c)) guardar(leer(QUITAR).filter(x => x !== c), QUITAR); } catch (e) { /* se reintenta la próxima vez */ }
    }
  }
  // Al abrir la app renueva las suscripciones, por si Firebase cambió la dirección del celular.
  async function iniciar(alTocar, alLlegar) {
    if (!FM) return;
    FM.addListener('notificationActionPerformed', (e) => {
      const d = (e && e.notification && e.notification.data) || {};
      if (/^[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(d.codigo || '')) alTocar(d.codigo, String(d.partido || ''));
    });
    FM.addListener('notificationReceived', (e) => { const n = (e && e.notification) || {}; if (n.title) alLlegar(n.title + (n.body ? ': ' + n.body : '')); });
    await bajas();
    const l = leer();
    if (!l.length) return;
    try { await canal(); await FM.getToken(); for (const c of l) await FM.subscribeToTopic({ topic: tema(c) }); } catch (e) { /* se reintenta la próxima vez */ }
  }

  global.Avisos = { disponible: !!FM, activo, activar, desactivar, soltar, iniciar };
})(window);
