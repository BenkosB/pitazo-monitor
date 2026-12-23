/* Pitazo — novedades y observaciones de los partidos. Son privadas: viven en t.novedades (texto oficial, el que
   sale en la planilla) y t.informes (lo que mandan los árbitros), y nunca van en lo que se publica en el monitor. */
(function (global) {
  'use strict';

  const MAX = 6000;
  const recorta = (s) => String(s == null ? '' : s).trim().slice(0, MAX);

  // Las versiones anteriores guardaban el texto dentro del partido.
  function migrar(t) {
    let hubo = false;
    for (const p of t.partidos || []) {
      if (p.novedades === undefined) continue;
      const x = recorta(p.novedades);
      t.novedades = t.novedades || {};
      if (x && !t.novedades[p.id]) t.novedades[p.id] = { texto: x, v: 0, sucio: true };
      delete p.novedades; hubo = true;
    }
    return hubo;
  }
  const texto = (t, pid) => ((t.novedades || {})[pid] || {}).texto || '';
  const otro = (t, pid) => ((t.novedades || {})[pid] || {}).otro || null;

  function fijar(t, pid, x) {
    x = recorta(x);
    const n = (t.novedades || {})[pid];
    if ((n ? n.texto : '') === x && !(n && n.otro)) return false;
    t.novedades = t.novedades || {};
    // Al guardar después de ver el texto del otro administrador, se parte de su versión.
    t.novedades[pid] = { texto: x, v: n ? (n.otro ? n.otro.v : n.v) : 0, sucio: true };
    return true;
  }
  // Respuesta del servidor para un texto: { partido, texto, version } o con conflicto.
  function recibirTexto(t, r) {
    if (!r || typeof r.partido !== 'string') return false;
    t.novedades = t.novedades || {};
    const n = t.novedades[r.partido], x = recorta(r.texto);
    if (n && n.sucio && n.texto !== x && (n.v || 0) !== r.version) {
      if (n.otro && n.otro.v === r.version) return false;
      n.otro = { texto: x, v: r.version }; return true;
    }
    if (n && !n.sucio && n.v === r.version && n.texto === x) return false;
    if (n && n.sucio && n.texto !== x) return false; // lo de aquí es más nuevo y aún no se ha enviado
    t.novedades[r.partido] = { texto: x, v: r.version };
    return true;
  }
  const porEnviar = (t) => Object.keys(t.novedades || {}).filter(id => t.novedades[id].sucio && !t.novedades[id].otro);

  // Guarda un informe del árbitro. Devuelve true si es nuevo o cambió.
  function recibirInforme(t, i) {
    if (!i || typeof i.id !== 'string' || typeof i.partido !== 'string') return false;
    t.informes = t.informes || {};
    const a = t.informes[i.id];
    if (a && a.version >= i.version) return false;
    t.informes[i.id] = i;
    return true;
  }
  const deEste = (t, pid) => Object.values(t.informes || {}).filter(i => i.partido === pid).sort((a, b) => String(a.actualizado).localeCompare(String(b.actualizado)));
  const pendientes = (t, pid) => Object.values(t.informes || {}).filter(i => i.estado === 'enviado' && (pid ? i.partido === pid : (t.partidos || []).some(p => p.id === i.partido)));

  // Los dos textos, sin repetir lo que ya está.
  function unir(a, b) {
    a = String(a || '').trim(); b = String(b || '').trim();
    if (!a || b.indexOf(a) >= 0) return b;
    if (!b || a.indexOf(b) >= 0) return a;
    return a + '\n' + b;
  }

  // Parte el texto en renglones de ese ancho. medir(s) da el ancho de s con la letra que se va a usar.
  function renglones(s, medir, ancho) {
    const out = [];
    for (const parrafo of String(s || '').trim().split(/\n+/)) {
      let cur = '';
      for (let w of parrafo.split(/\s+/).filter(Boolean)) {
        if (cur && medir(cur + ' ' + w) <= ancho) { cur += ' ' + w; continue; }
        if (cur) out.push(cur);
        while (medir(w) > ancho) { // palabra más larga que el renglón: se corta
          let k = w.length - 1;
          while (k > 1 && medir(w.slice(0, k)) > ancho) k--;
          out.push(w.slice(0, k)); w = w.slice(k);
        }
        cur = w;
      }
      if (cur) out.push(cur);
    }
    return out;
  }
  // Espacio de novedades en la primera hoja de la planilla. Si el texto necesita más, sale una hoja adicional.
  const CUADRO = { ancho: 548, filas: 6, letra: "400 8px 'Atkinson Hyperlegible', sans-serif" };
  let lapiz = null;
  function necesitaHoja(s) {
    if (!lapiz) lapiz = document.createElement('canvas').getContext('2d');
    lapiz.font = CUADRO.letra;
    return renglones(s, (w) => lapiz.measureText(w).width, CUADRO.ancho).length > CUADRO.filas;
  }

  const api = { CUADRO, renglones, necesitaHoja, MAX, migrar, texto, otro, fijar, recibirTexto, recibirInforme, porEnviar, deEste, pendientes, unir };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.Novedades = api;
})(typeof window !== 'undefined' ? window : globalThis);
