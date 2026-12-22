/* Pitazo — historial: junta los torneos guardados en el celular (campeones, equipos y jugadores).
   Los jugadores y equipos se reconocen por el nombre, sin tildes ni mayúsculas, dentro del mismo deporte. */
(function (global) {
  'use strict';

  const nodo = typeof module !== 'undefined' && module.exports;
  const T = nodo ? require('./torneo.js') : global.Torneo;
  const D = nodo ? require('./deportes.js') : global.Deportes;

  const clave = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const METRICA = { goles: ['goles', 'Goles', 'Goleador'], baloncesto: ['puntos', 'Puntos', 'Máximo anotador'], tejo: ['puntos', 'Puntos', 'Más puntos'], voleibol: ['mvp', 'Veces figura', 'Figura'], ajedrez: null };
  const metrica = (t) => METRICA[D.familia(t)] || null;

  function subcampeon(t, camp) {
    if (!camp) return null;
    const f = t.partidos.find(p => p.fase === 'final');
    if (f) return f.local === camp ? f.visita : f.local;
    const s = T.tabla(t).find(r => r.eq !== camp && !r.retirado);
    return s ? s.eq : null;
  }
  // Mejores del torneo; si hay empate van todos.
  function mejores(t) {
    const m = metrica(t);
    if (!m || t.config.participante === 'jugador') return null;
    const l = Object.values(T.estadisticasJugadores(t)).filter(s => s[m[0]] > 0 && T.buscarJugador(t, s.id));
    if (!l.length) return null;
    const max = Math.max.apply(null, l.map(s => s[m[0]]));
    return { titulo: m[2], valor: max, jugadores: l.filter(s => s[m[0]] === max).map(s => ({ id: s.id, eq: s.eq, nombre: T.buscarJugador(t, s.id).jugador.nombre })) };
  }
  function fechaDe(t) {
    const fin = t.partidos.map(p => p.fin || 0).concat([0]);
    return Math.max.apply(null, fin) || t.creado || 0;
  }

  // Resumen de un deporte: { torneos, equipos, jugadores, metrica }.
  function resumen(todos, deporte) {
    const ts = todos.filter(t => t.deporte === deporte).sort((a, b) => fechaDe(b) - fechaDe(a));
    const eqs = {}, jgs = {}, m = ts.length ? metrica(ts[0]) : null;
    const torneos = ts.map(t => {
      const camp = T.campeon(t), sub = subcampeon(t, camp);
      const porEq = {};
      for (const e of t.equipos) {
        const k = clave(e.nombre); if (!k) continue;
        const r = eqs[k] || (eqs[k] = { nombre: e.nombre, ref: { t: t.id, eq: e.id }, torneos: 0, pj: 0, pg: 0, titulos: 0, _t: new Set() });
        if (!r._t.has(t.id)) { r._t.add(t.id); r.torneos++; }
        if (e.id === camp) r.titulos++;
        porEq[e.id] = r;
      }
      for (const p of t.partidos) {
        if (p.estado !== 'finalizado' || p.anulado) continue;
        const g = T.ganador(p, t);
        for (const id of [p.local, p.visita]) if (porEq[id]) { porEq[id].pj++; if (g === id) porEq[id].pg++; }
      }
      if (m && t.config.participante !== 'jugador') {
        const s = T.estadisticasJugadores(t), veces = {};
        for (const e of t.equipos) for (const j of e.jugadores || []) { const k = clave(j.nombre); veces[k] = (veces[k] || 0) + 1; }
        for (const e of t.equipos) for (const j of e.jugadores || []) {
          let k = clave(j.nombre); if (!k) continue;
          if (veces[k] > 1) k += '|' + clave(e.nombre); // dos personas con el mismo nombre en un torneo no se mezclan
          const r = jgs[k] || (jgs[k] = { nombre: j.nombre, equipos: [], torneos: 0, valor: 0, mvp: 0, titulos: 0, ref: { t: t.id, eq: e.id }, _t: new Set() });
          if (!r._t.has(t.id)) { r._t.add(t.id); r.torneos++; }
          if (!r.equipos.some(n => clave(n) === clave(e.nombre))) r.equipos.push(e.nombre);
          const x = s[j.id];
          if (x) { r.valor += x[m[0]] || 0; r.mvp += x.mvp || 0; }
          if (e.id === camp) r.titulos++;
        }
      }
      return { id: t.id, nombre: t.nombre, fecha: fechaDe(t), equipos: t.equipos.length, jugados: t.partidos.filter(p => p.estado === 'finalizado').length, partidos: t.partidos.length, campeon: camp, subcampeon: sub, mejores: mejores(t) };
    });
    const limpio = (o) => Object.values(o).map(r => { delete r._t; return r; });
    return {
      torneos, metrica: m,
      equipos: limpio(eqs).sort((a, b) => b.titulos - a.titulos || b.pg - a.pg || a.pj - b.pj || a.nombre.localeCompare(b.nombre)),
      jugadores: limpio(jgs).filter(j => j.valor > 0).sort((a, b) => b.valor - a.valor || a.torneos - b.torneos || a.nombre.localeCompare(b.nombre))
    };
  }

  const api = { resumen, subcampeon, mejores, clave };
  if (nodo) module.exports = api; else global.Historial = api;
})(typeof window !== 'undefined' ? window : globalThis);
