/* Pitazo Árbitro — la libreta del árbitro (el papel doblado: una mitad por equipo).
   Lo oficial lo anota el coordinador en Pitazo; aquí el árbitro lleva sus propias anotaciones y su
   cronómetro, y las compara con lo oficial. Entra con el mismo link de árbitro que comparte el organizador
   y solo lee el partido: nunca escribe en él. Lo único que envía son las novedades, que el coordinador aprueba. */
(function () {
  'use strict';

  const T = window.Torneo, ES = window.Escudos, Nube = window.Nube, V = window.Vistas, DP = window.Deportes;
  const Cap = window.Capacitor;
  const nativo = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plug = (n) => (nativo && Cap.Plugins ? Cap.Plugins[n] : null);
  const AppP = plug('App'), Share = plug('Share'), Haptics = plug('Haptics'), Despierto = plug('KeepAwake');
  const VERSION = '1.5.0';
  const CLAVE = 'pitazo_arbitro_v1';
  const CADA = 15000; // consulta de lo oficial mientras hay un partido abierto

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const $vista = $('#vista'), $tit = $('#titulo'), $sub = $('#sub'), $atras = $('#atras'), $acc = $('#acciones');
  const $hoja = $('#hoja'), $panel = $('.hoja-panel', $hoja), $aviso = $('#aviso'), $pest = $('#pestanas');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICO = {
    mas: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    pausa: '<svg viewBox="0 0 24 24"><path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/></svg>',
    balon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
    mano: '<svg viewBox="0 0 24 24"><path d="M5 12l4 4 10-10"/></svg>',
    compartir: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    recargar: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>',
    hoja: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3"/></svg>',
    t: '<svg viewBox="0 0 24 24"><path d="M5 5h14M12 5v14"/></svg>'
  };
  const TIPOS = {
    gol: { et: 'Gol', corto: 'Gol' },
    autogol: { et: 'Autogol', corto: 'AG' },
    amarilla: { et: 'Amarilla', corto: '' },
    azul: { et: 'Azul', corto: '' },
    roja: { et: 'Roja', corto: '' },
    falta: { et: 'Falta', corto: 'F' },
    tiempomuerto: { et: 'T. muerto', corto: 'TM' }
  };

  // ---------- Datos guardados en el celular ----------
  let db = { links: {}, libretas: {} };
  try { const d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); if (d && typeof d === 'object') db = { links: d.links || {}, libretas: d.libretas || {} }; } catch (e) { /* datos dañados: se empieza de cero */ }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(db)); return true; } catch (e) {
      // Sin espacio: se quitan los escudos con imagen de los torneos guardados y se reintenta.
      for (const l of Object.values(db.links)) for (const eq of (l.torneo && l.torneo.equipos) || []) if (eq.escudo && eq.escudo.tipo === 'img') eq.escudo = null;
      try { localStorage.setItem(CLAVE, JSON.stringify(db)); return true; } catch (e2) { aviso('El celular no tiene espacio para guardar.'); return false; }
    }
  }

  let estado = { vista: 'inicio', token: null, pid: null, pest: 'libreta' };
  let tAviso = null, tReloj = null, tOficial = null;

  function aviso(txt, ms) {
    $aviso.textContent = txt; $aviso.hidden = false;
    clearTimeout(tAviso); tAviso = setTimeout(() => { $aviso.hidden = true; }, ms || 2600);
  }
  function vibrar() {
    try { if (Haptics) Haptics.impact({ style: 'MEDIUM' }); else if (navigator.vibrate) navigator.vibrate(30); } catch (e) { /* sin vibración */ }
  }
  function despierto(si) {
    if (!Despierto) return;
    try { if (si) Despierto.keepAwake(); else Despierto.allowSleep(); } catch (e) { /* no disponible */ }
  }

  // ---------- Links de árbitro ----------
  function tokenDe(txt) {
    const s = String(txt || '').trim();
    const m = s.match(/#([A-Za-z0-9]{16,64})\s*$/) || s.match(/^([A-Za-z0-9]{16,64})$/);
    if (m) return m[1];
    const m2 = s.match(/(?:planillar|arbitro)\.html#([A-Za-z0-9%]+)/);
    return m2 ? decodeURIComponent(m2[1]).replace(/[^A-Za-z0-9]/g, '').slice(0, 64) : null;
  }
  async function cargarLink(token) {
    const r = await Nube.linkVer(token);
    if (!r || !r.valido || (r.tipo !== 'arbitro' && r.tipo !== 'consulta') || !r.datos) {
      const m = r && r.motivo === 'vencido' ? 'Este link ya venció. Pide uno nuevo al organizador.' : r && r.motivo === 'revocado' ? 'El organizador desactivó este link.' : 'Ese link no es un link de árbitro válido.';
      const e = new Error(m); e.definitivo = !!(r && (r.motivo === 'vencido' || r.motivo === 'revocado')); throw e;
    }
    const t = r.datos;
    if (!t || !Array.isArray(t.equipos) || !Array.isArray(t.partidos)) throw new Error('Los datos del torneo no se pudieron leer.');
    for (const e of t.equipos) {
      if (e.escudo && e.escudo.tipo === 'img' && e.escudo.ref) e.escudo = r.escudos && r.escudos[e.id] ? { tipo: 'img', src: r.escudos[e.id] } : null;
      // Las fotos de jugadores no hacen falta en la libreta.
      for (const j of e.jugadores || []) { delete j.foto; delete j.fotoRef; }
    }
    T.normalizar(t);
    const prev = db.links[token] || {};
    db.links[token] = { token, nombre: r.nombre || prev.nombre || '', expira: r.expira || null, partidos: (r.partidos || []).filter(id => t.partidos.some(p => p.id === id)), torneo: t, informes: Array.isArray(r.informes) ? r.informes : [], cargado: Date.now(), agregado: prev.agregado || Date.now() };
    avisarRespuestas(prev.informes, db.links[token]);
    guardar();
    return db.links[token];
  }

  // ---------- Ayudas del partido ----------
  const L = () => db.links[estado.token];
  const tor = () => (L() ? L().torneo : null);
  const par = () => { const t = tor(); return t ? t.partidos.find(p => p.id === estado.pid) : null; };
  const equipo = (id) => { const t = tor(); return t ? t.equipos.find(e => e.id === id) : null; };
  const nombreEq = (id) => { const e = equipo(id); return e ? e.nombre : 'Por definir'; };
  const escudo = (id, tam) => { const e = equipo(id); return e ? ES.html(e, tam) : ''; };
  const familia = () => DP.deporte(tor().deporte).familia;
  function libreta() {
    const k = estado.token + ':' + estado.pid;
    if (!db.libretas[k]) db.libretas[k] = { notas: [], reloj: { periodo: 1, acum: 0, corriendo: false, desde: null } };
    return db.libretas[k];
  }
  function segReloj(r) { return Math.floor((r.acum || 0) + (r.corriendo && r.desde ? (Date.now() - r.desde) / 1000 : 0)); }
  const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  function nombrePeriodo(n, cfg) {
    const per = cfg.periodos || 2;
    if (n <= per) return per === 2 ? n + 'T' : per === 1 ? 'T' : n + 'P';
    return 'PR' + (n - per);
  }
  function jugadorDe(eqId, jid) { const e = equipo(eqId); return e && jid ? (e.jugadores || []).find(j => j.id === jid) : null; }
  function convocados(p, eqId) { return p.convocados && Array.isArray(p.convocados[eqId]) ? new Set(p.convocados[eqId]) : null; }
  function suspendidos(p) {
    try { return new Set(T.suspendidosPara(tor(), p).map(s => s.jugador.id)); } catch (e) { return new Set(); }
  }
  // Para comparar: goles a favor de cada equipo (el autogol cuenta para el rival).
  function resumen(eventos, p, numDe, cfg) {
    const per = cfg.periodos || 2;
    const r = {};
    for (const eq of [p.local, p.visita]) r[eq] = { goles: 0, golNums: [], amarillas: [], azules: [], rojas: [], faltas: {}, tm: 0 };
    for (const e of eventos) {
      const eq = e.equipo; if (!r[eq]) continue;
      const otro = eq === p.local ? p.visita : p.local;
      if (e.tipo === 'gol') { r[eq].goles++; r[eq].golNums.push(numDe(e)); }
      else if (e.tipo === 'autogol') { r[otro].goles++; r[otro].golNums.push('AG'); }
      else if (e.tipo === 'amarilla') r[eq].amarillas.push(numDe(e));
      else if (e.tipo === 'azul') r[eq].azules.push(numDe(e));
      else if (e.tipo === 'roja') r[eq].rojas.push(numDe(e));
      else if (e.tipo === 'falta') { const k = Math.min(e.tiempo || e.periodo || 1, per); r[eq].faltas[k] = (r[eq].faltas[k] || 0) + 1; }
      else if (e.tipo === 'tiempomuerto') r[eq].tm++;
    }
    return r;
  }
  const lista = (a) => a.map(x => x == null ? '?' : String(x)).sort((x, y) => x.localeCompare(y, 'es', { numeric: true })).join(' ');
  function comparar() {
    const p = par(), t = tor(), cfg = t.config;
    const numOf = (e) => { const j = jugadorDe(e.equipo, e.jugador); return j && j.numero != null ? j.numero : null; };
    const of = resumen(p.eventos || [], p, numOf, cfg);
    const mia = resumen(libreta().notas.map(n => ({ tipo: n.tipo, equipo: n.equipo, tiempo: n.periodo })), p, () => null, cfg);
    // En la libreta el número es el anotado (puede no estar inscrito).
    for (const eq of [p.local, p.visita]) { mia[eq].golNums = []; mia[eq].amarillas = []; mia[eq].azules = []; mia[eq].rojas = []; }
    for (const n of libreta().notas) {
      const otro = n.equipo === p.local ? p.visita : p.local;
      if (n.tipo === 'gol') mia[n.equipo].golNums.push(n.numero);
      else if (n.tipo === 'autogol') mia[otro].golNums.push('AG');
      else if (n.tipo === 'amarilla') mia[n.equipo].amarillas.push(n.numero);
      else if (n.tipo === 'azul') mia[n.equipo].azules.push(n.numero);
      else if (n.tipo === 'roja') mia[n.equipo].rojas.push(n.numero);
    }
    const filas = [];
    const per = cfg.periodos || 2;
    for (const eq of [p.local, p.visita]) {
      const a = mia[eq], b = of[eq], n = nombreEq(eq);
      filas.push({ eq, que: 'Goles', mia: a.goles, of: b.goles, ok: a.goles === b.goles });
      if (a.golNums.length || b.golNums.length) filas.push({ eq, que: 'Goles de', mia: lista(a.golNums) || '—', of: lista(b.golNums) || '—', ok: lista(a.golNums) === lista(b.golNums), sub: true });
      filas.push({ eq, que: 'Amarillas', mia: lista(a.amarillas) || '—', of: lista(b.amarillas) || '—', ok: lista(a.amarillas) === lista(b.amarillas) });
      if (cfg.tarjetaAzul) filas.push({ eq, que: 'Azules', mia: lista(a.azules) || '—', of: lista(b.azules) || '—', ok: lista(a.azules) === lista(b.azules) });
      filas.push({ eq, que: 'Rojas', mia: lista(a.rojas) || '—', of: lista(b.rojas) || '—', ok: lista(a.rojas) === lista(b.rojas) });
      for (let k = 1; k <= per; k++) filas.push({ eq, que: 'Faltas ' + nombrePeriodo(k, cfg), mia: a.faltas[k] || 0, of: b.faltas[k] || 0, ok: (a.faltas[k] || 0) === (b.faltas[k] || 0) });
      filas.push({ eq, que: 'T. muertos', mia: a.tm, of: b.tm, ok: a.tm === b.tm });
      filas.forEach(f => { if (f.eq === eq) f.nombre = n; });
    }
    return { filas, difs: filas.filter(f => !f.ok).length, of, mia };
  }

  // ---------- Novedades y observaciones ----------
  // Se escriben aquí, se comparan con lo oficial y se envían; el coordinador las aprueba o las devuelve.
  const MAX_NOV = window.Novedades.MAX;
  const informeDe = (l, pid) => ((l && l.informes) || []).find(i => i.partido === pid) || null;
  function borrador() { const lb = libreta(); if (!lb.nov) lb.nov = { texto: '', nombre: '', cola: null };
    const i = informeDe(L(), estado.pid);
    if (!lb.nov.texto.trim() && i && i.texto && $hoja.hidden) lb.nov.texto = i.texto; // otro celular con el mismo link
    return lb.nov;
  }
  function estadoNovedades() {
    const i = informeDe(L(), estado.pid), n = borrador();
    if (n.cola) return { k: 'cola', et: 'Se enviarán cuando haya señal' };
    if (n.error) return { k: 'mal', et: n.error };
    if (!i) return n.texto.trim() ? { k: 'borrador', et: 'Escritas, sin enviar' } : { k: 'nada', et: 'Sin escribir' };
    if (i.estado === 'devuelto') return { k: 'mal', et: 'Devueltas: ' + (i.motivo || 'revísalas') };
    if (n.texto.trim() !== i.texto) return { k: 'borrador', et: 'Tienes cambios sin enviar' };
    return i.estado === 'aprobado' ? { k: 'bien', et: 'Aprobadas por el coordinador' } : { k: 'espera', et: 'Enviadas, falta que las aprueben' };
  }
  function avisarRespuestas(antes, l) {
    for (const i of l.informes) {
      const a = (antes || []).find(x => x.id === i.id);
      if (!a || a.estado === i.estado || a.version >= i.version) continue;
      if (i.estado === 'aprobado') aviso('El coordinador aprobó tus novedades.', 5000);
      else if (i.estado === 'devuelto') aviso('El coordinador devolvió tus novedades: ' + (i.motivo || ''), 7000);
    }
  }
  function tarjetaNovedades() {
    const e = estadoNovedades(), i = informeDe(L(), estado.pid), n = borrador();
    const color = { bien: 'var(--verde)', mal: 'var(--rojo)', cola: 'var(--oro)', borrador: 'var(--oro)' }[e.k];
    return `<div class="tarjeta"><h2>Novedades y observaciones</h2>
      <p class="nota" ${color ? `style="color:${color}"` : ''}><b>${esc(e.et)}</b></p>
      ${n.texto.trim() ? `<p style="white-space:pre-wrap;margin:0 0 8px">${esc(n.texto.trim())}</p>` : ''}
      ${i && i.estado === 'aprobado' && i.final !== i.texto ? `<p class="nota"><b>En la planilla quedó así:</b></p><p style="white-space:pre-wrap;margin:0 0 8px">${esc(i.final || '(sin novedades)')}</p>` : ''}
      ${i && i.estado === 'aprobado' && i.motivo ? `<p class="nota">Mensaje del coordinador: ${esc(i.motivo)}</p>` : ''}
      <button class="btn ${e.k === 'nada' || e.k === 'mal' || e.k === 'borrador' ? 'oro' : ''} ancho" data-nov>${ICO.hoja} ${e.k === 'nada' ? 'Escribir novedades' : 'Ver o corregir'}</button></div>`;
  }
  function enlazarNovedades() { $$('[data-nov]').forEach(b => { b.onclick = () => hojaNovedades(false); }); }

  function hojaNovedades(alTerminar) {
    const p = par(), n = borrador(), i = informeDe(L(), estado.pid), e = estadoNovedades();
    const nombre = n.nombre || (i && i.arbitro) || L().nombre || (p.oficiales || {}).arbitro || '';
    abrirHoja(`<h3>Novedades y observaciones</h3>
      <p class="nota">${alTerminar ? '<b>El partido terminó.</b> ' : ''}Incidentes, protestas, lesiones o informe arbitral. El coordinador las aprueba y salen en la planilla.</p>
      ${e.k === 'mal' ? `<p class="nota" style="color:var(--rojo)"><b>${esc(e.et)}</b></p>` : ''}
      <label class="campo">Novedades<textarea id="nvTxt" rows="9" maxlength="${MAX_NOV}" placeholder="Ej.: al minuto 15 del segundo tiempo se suspendió el partido 5 minutos por falta de luz.">${esc(n.texto)}</textarea></label>
      <p class="nota" id="nvMsg" role="status"></p>
      <label class="campo">Tu nombre<input id="nvNom" maxlength="60" autocomplete="name" value="${esc(nombre)}"></label>
      <div class="fila"><button class="btn" data-no>Guardar y cerrar</button><button class="btn oro" data-env>Enviar</button></div>
      <button class="btn-link" data-sin style="width:100%;margin-top:6px">No hubo novedades</button>`, (pn) => {
      const tx = $('#nvTxt', pn), nm = $('#nvNom', pn), msg = $('#nvMsg', pn);
      const contar = () => { msg.textContent = tx.value.length > MAX_NOV - 300 ? 'Quedan ' + (MAX_NOV - tx.value.length) + ' letras.' : 'Se guarda mientras escribes.' + (window.Novedades.necesitaHoja(tx.value) ? ' Es largo: saldrá completo en una hoja adicional de la planilla.' : ''); msg.style.color = ''; };
      const leer = () => { n.texto = tx.value.slice(0, MAX_NOV); n.nombre = nm.value.trim(); guardar(); };
      tx.oninput = () => { leer(); contar(); }; nm.oninput = leer; contar();
      $('[data-no]', pn).onclick = () => { leer(); cerrarHoja(); render(); };
      $('[data-sin]', pn).onclick = () => { if (!tx.value.trim()) tx.value = 'Sin novedades.'; else { msg.textContent = 'Ya escribiste algo: bórralo si no hubo novedades.'; msg.style.color = 'var(--rojo)'; return; } leer(); $('[data-env]', pn).click(); };
      $('[data-env]', pn).onclick = async (ev) => {
        leer();
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'Comparando…';
        const tk = estado.token, pid = estado.pid;
        try { await cargarLink(tk); delete L().sinRed; } catch (err) {
          if (err.definitivo) { msg.textContent = err.message; msg.style.color = 'var(--rojo)'; b.disabled = false; b.textContent = 'Enviar'; return; }
        }
        if ($hoja.hidden || estado.pid !== pid || !par()) return; // la persona cerró o cambió de partido
        if (par().estado === 'pendiente') { msg.textContent = 'El coordinador todavía no ha empezado este partido.'; msg.style.color = 'var(--rojo)'; b.disabled = false; b.textContent = 'Enviar'; return; }
        const difs = familia() === 'goles' && libreta().notas.length && !par().wo ? comparar().filas.filter(f => !f.ok) : [];
        if (difs.length) { hojaDiferencias(difs); return; }
        if (!n.texto.trim()) { msg.textContent = 'Escribe las novedades o toca «No hubo novedades».'; msg.style.color = 'var(--rojo)'; b.disabled = false; b.textContent = 'Enviar'; return; }
        enviarNovedades([]);
      };
    });
  }
  // Pregunta qué hacer cuando la libreta y lo oficial no dicen lo mismo.
  function hojaDiferencias(difs) {
    const p = par(), cmp = comparar(), of = T.marcador(p, tor());
    const mia = cmp.mia[p.local].goles + ' - ' + cmp.mia[p.visita].goles, ofi = of[p.local] + ' - ' + of[p.visita];
    abrirHoja(`<h3>Tu libreta no coincide con lo oficial</h3>
      <p class="nota">${mia !== ofi ? `Tu libreta dice <b>${esc(mia)}</b> y lo oficial dice <b>${esc(ofi)}</b>. ` : ''}${p.estado !== 'finalizado' ? 'El coordinador aún no termina el partido: lo oficial puede cambiar. ' : ''}Desmarca lo que no quieras reportar.</p>
      ${difs.map((f, k) => `<label class="dif"><input type="checkbox" data-d="${k}" checked><span><b>${esc(f.que)}</b> · ${esc(f.nombre)}<small>Tu libreta: <b>${esc(f.mia)}</b> · Oficial: <b>${esc(f.of)}</b></small></span></label>`).join('')}
      <p class="nota" id="dfMsg" role="status"></p>
      <button class="btn oro ancho" data-env style="margin-bottom:8px">Enviar y reportar la diferencia</button>
      <div class="fila"><button class="btn" data-lib>Corregir mi libreta</button><button class="btn" data-no>Volver</button></div>`, (pn) => {
      const marcadas = () => $$('[data-d]', pn).filter(c => c.checked).map(c => difs[+c.dataset.d]);
      const bt = $('[data-env]', pn);
      $$('[data-d]', pn).forEach(c => { c.onchange = () => { bt.textContent = marcadas().length ? 'Enviar y reportar la diferencia' : 'Enviar sin reportar diferencias'; }; });
      $('[data-lib]', pn).onclick = () => { cerrarHoja(); ir({ pest: 'libreta' }); };
      $('[data-no]', pn).onclick = () => hojaNovedades(false);
      bt.onclick = () => {
        const m = marcadas();
        if (!m.length && !borrador().texto.trim()) { $('#dfMsg', pn).textContent = 'No queda nada por enviar: escribe novedades o marca una diferencia.'; $('#dfMsg', pn).style.color = 'var(--rojo)'; return; }
        enviarNovedades(m.map(f => ({ equipo: String(f.nombre || ''), que: String(f.que), mia: String(f.mia), of: String(f.of) })));
      };
    });
  }
  async function enviarNovedades(difs) {
    const n = borrador(), k = estado.token + ':' + estado.pid;
    n.cola = { texto: n.texto.trim(), difs, nombre: n.nombre || L().nombre || '' }; delete n.error;
    guardar(); cerrarHoja();
    const r = await despachar(k);
    aviso(r === 'ok' ? 'Novedades enviadas. El coordinador debe aprobarlas.' : r === 'red' ? 'Sin conexión: se enviarán solas cuando vuelva la señal.' : r, 5000);
    if (estado.vista === 'partido') render();
  }
  // Envía lo que quedó en cola. Devuelve 'ok', 'red' (se reintenta) o el mensaje de error.
  const enCurso = new Set();
  async function despachar(k) {
    const lb = db.libretas[k], n = lb && lb.nov, tk = k.slice(0, k.indexOf(':')), pid = k.slice(k.indexOf(':') + 1);
    if (!n || !n.cola || enCurso.has(k)) return 'red';
    enCurso.add(k);
    const c = n.cola;
    try {
      const i = await Nube.informeEnviar(tk, pid, c.texto, c.difs, c.nombre);
      const l = db.links[tk];
      if (l) l.informes = (l.informes || []).filter(x => x.partido !== pid).concat([i]);
      if (n.cola === c) n.cola = null;
      guardar(); return 'ok';
    } catch (e) {
      if (!e.status || e.status >= 500 || /Demasiados intentos/.test(e.message)) return 'red';
      n.cola = null; n.error = e.message; guardar(); return e.message;
    } finally { enCurso.delete(k); }
  }
  async function despacharCola() {
    let hubo = false;
    for (const k of Object.keys(db.libretas)) if (db.libretas[k].nov && db.libretas[k].nov.cola && await despachar(k) === 'ok') hubo = true;
    if (hubo) { aviso('Se enviaron tus novedades pendientes.', 4000); if ($hoja.hidden) render(); }
  }

  // ---------- Navegación ----------
  function ir(v) { Object.assign(estado, v); render(); }
  $atras.onclick = () => volver();
  function volver() {
    if (!$hoja.hidden) { cerrarHoja(); return true; }
    if (estado.vista === 'partido') { ir({ vista: 'inicio', pid: null }); return true; }
    return false;
  }
  if (AppP) AppP.addListener('backButton', () => { if (!volver()) AppP.exitApp(); });
  $$('#pestanas [data-p]').forEach(b => { b.onclick = () => ir({ pest: b.dataset.p }); });

  function abrirHoja(html, enlazar) {
    $panel.innerHTML = html; $hoja.hidden = false;
    if (enlazar) enlazar($panel);
  }
  function cerrarHoja() { $hoja.hidden = true; $panel.innerHTML = ''; }
  $hoja.addEventListener('click', (e) => { if (e.target === $hoja) cerrarHoja(); });

  function render() {
    clearInterval(tReloj); tReloj = null;
    document.body.classList.remove('libreta');
    $acc.innerHTML = '';
    if (estado.vista === 'partido' && par()) { vistaPartido(); marcarDiferencias(); return; }
    estado.vista = 'inicio';
    despierto(false); pararOficial();
    vistaInicio();
  }

  // ---------- Inicio: los partidos asignados ----------
  function vistaInicio() {
    $tit.textContent = 'Pitazo Árbitro'; $sub.textContent = 'Tu libreta de partido'; $atras.hidden = true; $pest.hidden = true;
    $acc.innerHTML = `<button class="icono" id="recargar" aria-label="Actualizar partidos">${ICO.recargar}</button>`;
    $('#recargar').onclick = () => actualizarTodos(true);
    const links = Object.values(db.links).sort((a, b) => (b.agregado || 0) - (a.agregado || 0));
    let h = '';
    if (!links.length) {
      h += `<div class="tarjeta"><h2>Bienvenido</h2><p>Pídele al organizador del torneo el <b>link de árbitro</b> de tus partidos y pégalo aquí.</p>
        <p class="nota">Lo oficial lo sigue anotando el coordinador en Pitazo. Aquí llevas tu propia libreta y tu cronómetro, la app te avisa si algo no coincide con lo oficial, y al final envías las novedades del partido.</p></div>`;
    }
    for (const l of links) {
      const t = l.torneo;
      h += `<div class="grupo-t">${esc(t.nombre)}<button class="btn-link" data-quitar="${esc(l.token)}">Quitar</button></div>`;
      if (l.error) h += `<p class="nota" style="color:var(--rojo)">${esc(l.error)}</p>`;
      const ps = l.partidos.map(id => t.partidos.find(p => p.id === id)).filter(Boolean);
      if (!ps.length) h += '<p class="nota">Este link no tiene partidos asignados.</p>';
      for (const p of ps) {
        const eq = (id) => t.equipos.find(e => e.id === id);
        const m = p.estado !== 'pendiente' ? T.marcador(p, t) : null;
        const est = p.estado === 'finalizado' ? '<span class="chip fin">Terminado</span>' : p.estado !== 'pendiente' ? '<span class="chip vivo">En juego</span>' : '';
        const cuando = [V.fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' · ');
        const nl = (db.libretas[l.token + ':' + p.id] || { notas: [] }).notas.length;
        h += `<button class="part" data-abrir="${esc(l.token)}|${esc(p.id)}">${ES.html(eq(p.local), 36)}
          <span class="eqs"><b>${esc(eq(p.local) ? eq(p.local).nombre : 'Por definir')}${m ? ' ' + m[p.local] + '-' + m[p.visita] + ' ' : ' vs '}${esc(eq(p.visita) ? eq(p.visita).nombre : 'Por definir')}</b>
          <span>${esc(cuando || V.nombreFase(p))} ${est}${nl ? ` <span class="chip">Libreta: ${nl}</span>` : ''}</span></span>${ES.html(eq(p.visita), 36)}</button>`;
      }
    }
    h += `<button class="btn oro ancho" id="agregar" style="margin-top:8px">${ICO.mas} Agregar link de árbitro</button>
      <p class="nota centro" style="margin:20px 0 6px">Tema de la pantalla (el claro se lee mejor al sol)</p>
      <div class="fila">${window.Tema.OPCIONES.map(([k, n]) => `<button class="btn ${window.Tema.leer() === k ? 'oro' : ''}" data-tema-op="${k}" style="font-size:15px;padding:8px">${n}</button>`).join('')}</div>
      <p class="nota centro" style="margin-top:18px">Pitazo Árbitro ${VERSION} · <a href="https://benkosb.github.io/pitazo-monitor/privacidad.html" target="_blank" rel="noopener noreferrer">Política de privacidad</a></p>`;
    $vista.innerHTML = h;
    $('#agregar').onclick = hojaAgregar;
    $$('[data-tema-op]').forEach(b => { b.onclick = () => { window.Tema.fijar(b.dataset.temaOp); render(); }; });
    $$('[data-abrir]').forEach(b => { b.onclick = () => { const [tk, pid] = b.dataset.abrir.split('|'); ir({ vista: 'partido', token: tk, pid, pest: 'libreta' }); }; });
    $$('[data-quitar]').forEach(b => {
      b.onclick = () => {
        const tk = b.dataset.quitar;
        abrirHoja(`<h3>¿Quitar este torneo?</h3><p class="nota">Se borran de este celular sus partidos y tus libretas. Lo oficial no cambia.</p>
          <div class="fila"><button class="btn" data-no>Cancelar</button><button class="btn rojo" data-si>Quitar</button></div>`, (pn) => {
          $('[data-no]', pn).onclick = cerrarHoja;
          $('[data-si]', pn).onclick = () => {
            delete db.links[tk];
            for (const k of Object.keys(db.libretas)) if (k.startsWith(tk + ':')) delete db.libretas[k];
            guardar(); cerrarHoja(); render();
          };
        });
      };
    });
  }

  function hojaAgregar() {
    abrirHoja(`<h3>Agregar link de árbitro</h3>
      <p class="nota">Es el link que te manda el organizador por WhatsApp (termina en <b>arbitro.html#…</b> o <b>planillar.html#…</b>).</p>
      <label class="campo">Link<input id="lnk" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…/arbitro.html#…"></label>
      <p class="nota" id="lnkMsg" role="status"></p>
      <div class="fila">${navigator.clipboard && navigator.clipboard.readText ? '<button class="btn" id="pegar">Pegar</button>' : '<button class="btn" data-no>Cancelar</button>'}<button class="btn oro" id="okL">Agregar</button></div>`, (pn) => {
      const msg = $('#lnkMsg', pn);
      if ($('[data-no]', pn)) $('[data-no]', pn).onclick = cerrarHoja;
      if ($('#pegar', pn)) $('#pegar', pn).onclick = async () => { try { $('#lnk', pn).value = (await navigator.clipboard.readText()).trim(); } catch (e) { msg.textContent = 'No se pudo leer el portapapeles: pega el link a mano.'; } };
      $('#okL', pn).onclick = async (ev) => {
        const tk = tokenDe($('#lnk', pn).value);
        if (!tk) { msg.textContent = 'Ese texto no parece un link de árbitro. Cópialo completo.'; msg.style.color = 'var(--rojo)'; return; }
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'Abriendo…'; msg.textContent = '';
        try {
          const l = await cargarLink(tk);
          cerrarHoja();
          aviso(l.partidos.length === 1 ? 'Partido agregado.' : l.partidos.length + ' partidos agregados.');
          if (l.partidos.length === 1) ir({ vista: 'partido', token: tk, pid: l.partidos[0], pest: 'libreta' }); else render();
        } catch (e) {
          msg.textContent = /fetch|network|Failed|tiempo/i.test(e.message) ? 'Sin conexión. Revisa los datos o el wifi e inténtalo de nuevo.' : e.message;
          msg.style.color = 'var(--rojo)'; b.disabled = false; b.textContent = 'Agregar';
        }
      };
    });
  }

  async function actualizarTodos(avisar) {
    let ok = 0, mal = 0;
    for (const tk of Object.keys(db.links)) {
      try { await cargarLink(tk); delete db.links[tk].error; ok++; } catch (e) { mal++; if (db.links[tk] && e.definitivo) { db.links[tk].error = e.message; guardar(); } }
    }
    if (ok) await despacharCola();
    if (avisar) aviso(mal && !ok ? 'Sin conexión: se muestran los datos guardados.' : 'Partidos actualizados.');
    if (estado.vista === 'inicio') render();
  }

  // ---------- Partido ----------
  function vistaPartido() {
    const p = par(), t = tor();
    $atras.hidden = false; $pest.hidden = false;
    $tit.textContent = nombreEq(p.local) + ' vs ' + nombreEq(p.visita);
    $sub.textContent = [t.nombre, V.nombreFase(p)].filter(Boolean).join(' · ');
    $$('#pestanas [data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === estado.pest));
    seguirOficial();
    if (estado.pest === 'libreta' && familia() !== 'goles') estado.pest = 'oficial';
    $$('#pestanas [data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === estado.pest));
    // Al terminar el partido se piden las novedades, una sola vez.
    const lb = libreta();
    if (p.estado === 'finalizado' && !p.wo && !lb.pedidas && $hoja.hidden) {
      lb.pedidas = true; guardar();
      if (!informeDe(L(), p.id) && !borrador().cola) setTimeout(() => { if ($hoja.hidden && par() && par().id === p.id) hojaNovedades(true); }, 300);
    }
    if (estado.pest === 'oficial') return vistaOficial();
    if (estado.pest === 'equipos') return vistaEquipos();
    vistaLibreta();
  }

  function vistaLibreta() {
    const p = par(), t = tor(), cfg = t.config, lb = libreta();
    document.body.classList.add('libreta');
    despierto(true);
    $acc.innerHTML = `<button class="icono" id="compartir" aria-label="Compartir mi libreta">${ICO.compartir}</button>`;
    $('#compartir').onclick = compartirLibreta;
    const r = lb.reloj;
    const lim = cfg.faltasSinCastigo || cfg.bonusFaltas || 5;
    const mitad = (eq) => {
      const notas = lb.notas.filter(n => n.equipo === eq).slice().reverse();
      const otro = eq === p.local ? p.visita : p.local;
      const goles = lb.notas.filter(n => (n.tipo === 'gol' && n.equipo === eq) || (n.tipo === 'autogol' && n.equipo === otro)).length;
      const per = Math.min(r.periodo, cfg.periodos || 2);
      const fal = lb.notas.filter(n => n.tipo === 'falta' && n.equipo === eq && Math.min(n.periodo, cfg.periodos || 2) === per).length;
      const tm = lb.notas.filter(n => n.tipo === 'tiempomuerto' && n.equipo === eq && n.periodo === r.periodo).length;
      let dots = ''; for (let i = 1; i <= lim; i++) dots += `<i class="${fal >= i ? 'on' : ''}"></i>`;
      return `<section class="mitad" aria-label="${esc(nombreEq(eq))}">
        <div class="mitad-cab">${escudo(eq, 34)}<span class="nom">${esc(nombreEq(eq))}</span><span class="gol" aria-label="Goles en tu libreta">${goles}</span></div>
        <div class="faltas ${fal >= lim ? 'lleno' : ''}">Faltas ${esc(nombrePeriodo(per, cfg))}: ${dots} <b style="color:var(--texto)">${fal}</b>${fal > lim ? ' (+' + (fal - lim) + ')' : ''}<span style="margin-left:auto">TM: <b style="color:var(--texto)">${tm}</b></span></div>
        <div class="botonera ${cfg.tarjetaAzul ? 'cuatro' : ''}">
          <button class="ba gol" data-a="gol|${esc(eq)}">${ICO.balon}Gol</button>
          <button class="ba ama" data-a="amarilla|${esc(eq)}"><span class="mk"></span>Amarilla</button>
          ${cfg.tarjetaAzul ? `<button class="ba azu" data-a="azul|${esc(eq)}"><span class="mk"></span>Azul</button>` : ''}
          <button class="ba roj" data-a="roja|${esc(eq)}"><span class="mk"></span>Roja</button>
          <button class="ba" data-a="falta|${esc(eq)}">${ICO.mano}Falta</button>
          <button class="ba" data-a="autogol|${esc(eq)}">${ICO.balon}Autogol</button>
          <button class="ba" data-a="tiempomuerto|${esc(eq)}">${ICO.t}T. muerto</button>
        </div>
        <div class="notas">${notas.length ? notas.map(chip).join('') : '<span class="nota" style="margin:0">Sin anotaciones.</span>'}</div>
      </section>`;
    };
    const cmp = comparar();
    const m = T.marcador(p, t);
    const pie = p.estado === 'pendiente' && !(p.eventos || []).length
      ? `<button class="pie-of" data-ofi>Oficial: el coordinador aún no empieza el partido.</button>`
      : `<button class="pie-of ${cmp.difs ? 'mal' : 'bien'}" data-ofi>Oficial <b>${m[p.local]} - ${m[p.visita]}</b> · ${cmp.difs ? cmp.difs + (cmp.difs === 1 ? ' dato no coincide' : ' datos no coinciden') + ' — ver' : 'todo coincide con tu libreta'}</button>`;
    const en = estadoNovedades();
    const pieNov = p.estado === 'pendiente' ? '' : `<button class="pie-of nov ${en.k}" data-nov>${ICO.hoja}<span><b>Novedades</b> · ${esc(en.et)}</span></button>`;
    $vista.innerHTML = `<div class="reloj">
        <button class="per" id="per" aria-label="Cambiar periodo">${esc(nombrePeriodo(r.periodo, cfg))}</button>
        <div class="t" id="tReloj">${mmss(segReloj(r))}<small>${esc('de ' + (r.periodo > (cfg.periodos || 2) ? (cfg.minutosProrroga || 5) : (cfg.minutosTiempo || 20)) + ' min')}</small></div>
        <button class="play ${r.corriendo ? 'pausa' : ''}" id="play" aria-label="${r.corriendo ? 'Pausar' : 'Iniciar'} cronómetro">${r.corriendo ? ICO.pausa : ICO.play}</button>
      </div>
      <div class="mitades">${mitad(p.local)}${mitad(p.visita)}</div>${pie}${pieNov}`;
    enlazarNovedades();
    $('#play').onclick = () => {
      if (r.corriendo) { r.acum = segReloj(r); r.corriendo = false; r.desde = null; } else { r.corriendo = true; r.desde = Date.now(); }
      vibrar(); guardar(); render();
    };
    $('#per').onclick = hojaPeriodo;
    $('[data-ofi]').onclick = () => ir({ pest: 'oficial' });
    $$('[data-a]').forEach(b => { b.onclick = () => { const [tipo, eq] = b.dataset.a.split('|'); anotar(tipo, eq); }; });
    $$('[data-nota]').forEach(b => { b.onclick = () => hojaNota(b.dataset.nota); });
    tReloj = setInterval(() => { const el = $('#tReloj'); if (el && el.firstChild) el.firstChild.nodeValue = mmss(segReloj(lb.reloj)); }, 500);
  }
  function chip(n) {
    const tp = TIPOS[n.tipo] || { corto: n.tipo };
    const mk = n.tipo === 'amarilla' ? '<span class="mk" style="background:var(--amarilla)"></span>' : n.tipo === 'azul' ? '<span class="mk" style="background:var(--azul)"></span>' : n.tipo === 'roja' ? '<span class="mk" style="background:var(--rojo)"></span>' : '';
    const quien = n.numero != null && n.numero !== '' ? '#' + esc(n.numero) : '';
    return `<button class="nt" data-nota="${esc(n.id)}">${mk}${esc(tp.corto)} ${quien} <small>${esc(n.min)}</small></button>`;
  }

  function anotar(tipo, eq) {
    vibrar();
    const p = par(), e = equipo(eq) || { jugadores: [] };
    const conv = convocados(p, eq), sus = suspendidos(p);
    const js = (e.jugadores || []).slice().sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
    const presentes = js.filter(j => !conv || conv.has(j.id)), otros = js.filter(j => conv && !conv.has(j.id));
    const boton = (j, aus) => `<button class="num ${aus ? 'aus' : ''} ${sus.has(j.id) ? 'sus' : ''}" data-j="${esc(j.id)}"><b>${j.numero == null ? '–' : esc(j.numero)}</b><span>${esc(j.nombre.split(' ')[0])}${sus.has(j.id) ? ' · susp.' : ''}</span></button>`;
    const titulo = { gol: 'Gol de', autogol: 'Autogol de', amarilla: 'Amarilla a', azul: 'Azul a', roja: 'Roja a', falta: 'Falta de', tiempomuerto: 'Tiempo muerto de' }[tipo];
    if (tipo === 'tiempomuerto') { registrar(tipo, eq, null, null); return; }
    abrirHoja(`<h3>${esc(titulo)} ${esc(nombreEq(eq))}</h3>
      <p class="nota" style="margin:0">Toca el número del jugador.</p>
      <div class="numeros">${presentes.map(j => boton(j, false)).join('')}
        <button class="num" data-otro><b>#</b><span>Otro número</span></button></div>
      ${otros.length ? `<details><summary class="nota">No llegaron, según el coordinador (${otros.length})</summary><div class="numeros">${otros.map(j => boton(j, true)).join('')}</div></details>` : ''}
      <div class="fila" style="margin-top:6px"><button class="btn" data-no>Cancelar</button><button class="btn oro" data-sin>${tipo === 'falta' ? 'Solo falta de equipo' : 'Sin número'}</button></div>`, (pn) => {
      $('[data-no]', pn).onclick = cerrarHoja;
      $('[data-sin]', pn).onclick = () => { cerrarHoja(); registrar(tipo, eq, null, null); };
      $$('[data-j]', pn).forEach(b => { b.onclick = () => { const j = js.find(x => x.id === b.dataset.j); cerrarHoja(); registrar(tipo, eq, j ? j.numero : null, j ? j.id : null); }; });
      $('[data-otro]', pn).onclick = () => {
        abrirHoja(`<h3>${esc(titulo)} ${esc(nombreEq(eq))}</h3><label class="campo">Número de la camiseta<input id="nOtro" inputmode="numeric" maxlength="3" autocomplete="off"></label>
          <div class="fila"><button class="btn" data-no>Cancelar</button><button class="btn oro" data-si>Anotar</button></div>`, (p2) => {
          const inp = $('#nOtro', p2); inp.focus();
          $('[data-no]', p2).onclick = cerrarHoja;
          $('[data-si]', p2).onclick = () => {
            const v = inp.value.replace(/\D/g, '').slice(0, 3);
            if (!v) { inp.focus(); return; }
            const j = js.find(x => String(x.numero) === v);
            cerrarHoja(); registrar(tipo, eq, +v, j ? j.id : null);
          };
        });
      };
    });
  }
  function registrar(tipo, eq, numero, jid) {
    const lb = libreta(), s = segReloj(lb.reloj);
    lb.notas.push({ id: T.uid(), tipo, equipo: eq, numero: numero == null ? null : numero, jugador: jid || null, periodo: lb.reloj.periodo, seg: s, min: nombrePeriodo(lb.reloj.periodo, tor().config) + ' ' + mmss(s), ts: Date.now() });
    guardar(); vibrar();
    const tp = TIPOS[tipo].et;
    aviso(`${tp}${numero != null ? ' #' + numero : ''} · ${nombreEq(eq)}`, 1600);
    render();
  }
  function hojaNota(id) {
    const lb = libreta(), n = lb.notas.find(x => x.id === id);
    if (!n) return;
    abrirHoja(`<h3>${esc(TIPOS[n.tipo].et)}${n.numero != null ? ' #' + esc(n.numero) : ''}</h3>
      <p class="nota">${esc(nombreEq(n.equipo))} · ${esc(n.min)}${n.jugador && jugadorDe(n.equipo, n.jugador) ? ' · ' + esc(jugadorDe(n.equipo, n.jugador).nombre) : ''}</p>
      <div class="fila"><button class="btn" data-no>Cerrar</button><button class="btn rojo" data-borrar>Borrar anotación</button></div>`, (pn) => {
      $('[data-no]', pn).onclick = cerrarHoja;
      $('[data-borrar]', pn).onclick = () => { lb.notas = lb.notas.filter(x => x.id !== id); guardar(); cerrarHoja(); aviso('Anotación borrada.'); render(); };
    });
  }
  function hojaPeriodo() {
    const cfg = tor().config, lb = libreta(), r = lb.reloj;
    const total = (cfg.periodos || 2) + (cfg.minutosProrroga ? 2 : 0);
    let ops = ''; for (let n = 1; n <= total; n++) ops += `<button class="num ${n === r.periodo ? 'sus' : ''}" data-per="${n}" style="${n === r.periodo ? 'border-color:var(--oro)' : ''}"><b>${esc(nombrePeriodo(n, cfg))}</b><span>${n > (cfg.periodos || 2) ? 'Prórroga' : 'Tiempo ' + n}</span></button>`;
    abrirHoja(`<h3>Periodo y cronómetro</h3><p class="nota">Al cambiar de periodo, tu cronómetro vuelve a cero.</p>
      <div class="numeros">${ops}</div>
      <div class="fila"><button class="btn" data-no>Cerrar</button><button class="btn" data-cero>Poner en 00:00</button></div>`, (pn) => {
      $('[data-no]', pn).onclick = cerrarHoja;
      $('[data-cero]', pn).onclick = () => { Object.assign(r, { acum: 0, corriendo: false, desde: null }); guardar(); cerrarHoja(); render(); };
      $$('[data-per]', pn).forEach(b => { b.onclick = () => { Object.assign(r, { periodo: +b.dataset.per, acum: 0, corriendo: false, desde: null }); guardar(); cerrarHoja(); render(); }; });
    });
  }
  async function compartirLibreta() {
    const p = par(), t = tor(), lb = libreta();
    const linea = (n) => `${n.min}  ${TIPOS[n.tipo].et}${n.numero != null ? ' #' + n.numero : ''}${n.jugador && jugadorDe(n.equipo, n.jugador) ? ' (' + jugadorDe(n.equipo, n.jugador).nombre + ')' : ''}`;
    let txt = `Libreta del árbitro${L().nombre ? ' ' + L().nombre : ''}\n${t.nombre}\n${nombreEq(p.local)} vs ${nombreEq(p.visita)}${p.fecha ? ' · ' + V.fechaTxt(p.fecha) : ''}\n`;
    const cmp = comparar();
    txt += `Marcador en mi libreta: ${cmp.mia[p.local].goles} - ${cmp.mia[p.visita].goles}\n`;
    for (const eq of [p.local, p.visita]) {
      const ns = lb.notas.filter(n => n.equipo === eq);
      txt += `\n${nombreEq(eq)}\n` + (ns.length ? ns.map(linea).join('\n') : 'Sin anotaciones') + '\n';
    }
    if (borrador().texto.trim()) txt += '\nNovedades\n' + borrador().texto.trim() + '\n';
    try {
      if (Share) await Share.share({ title: 'Libreta del árbitro', text: txt, dialogTitle: 'Compartir libreta' });
      else if (navigator.share) await navigator.share({ title: 'Libreta del árbitro', text: txt });
      else { await navigator.clipboard.writeText(txt); aviso('Libreta copiada.'); }
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) aviso('No se pudo compartir.'); }
  }

  // ---------- Lo oficial (lo que anota el coordinador) ----------
  function vistaOficial() {
    const p = par(), t = tor(), cfg = t.config;
    const l = L();
    $acc.innerHTML = `<button class="icono" id="recOf" aria-label="Actualizar lo oficial">${ICO.recargar}</button>`;
    $('#recOf').onclick = () => consultarOficial(true);
    const m = T.marcador(p, t);
    const hace = l.cargado ? Math.max(0, Math.round((Date.now() - l.cargado) / 1000)) : null;
    let h = `<div class="tarjeta"><div class="marc"><span class="eq">${escudo(p.local, 44)}${esc(nombreEq(p.local))}</span><b>${p.estado === 'pendiente' && !(p.eventos || []).length ? 'vs' : m[p.local] + ' - ' + m[p.visita]}</b><span class="eq">${escudo(p.visita, 44)}${esc(nombreEq(p.visita))}</span></div>
      <p class="nota centro">${p.wo && p.wo !== true ? 'W.O.: ' + esc(V.textoWO({ nombreEq }, p)) + '.' : p.estado === 'finalizado' ? 'Partido terminado.' : p.aplazado ? 'Partido aplazado.' : p.estado === 'pendiente' ? 'El coordinador aún no empieza el partido.' : 'Partido en juego.'} ${hace != null ? 'Actualizado hace ' + (hace < 60 ? hace + ' s' : Math.round(hace / 60) + ' min') + '.' : ''}${l.sinRed ? ' <b style="color:var(--rojo)">Sin conexión.</b>' : ''}</p></div>`;
    if (p.estado !== 'pendiente') h += tarjetaNovedades();
    if (familia() === 'goles') {
      const cmp = comparar();
      h += `<div class="tarjeta"><h2>Tu libreta vs. lo oficial</h2>${cmp.difs ? `<p class="nota" style="color:var(--rojo)"><b>${cmp.difs} ${cmp.difs === 1 ? 'dato no coincide' : 'datos no coinciden'}.</b> Avísale al coordinador o revisa tu libreta.</p>` : '<p class="nota" style="color:var(--verde)"><b>Todo coincide.</b></p>'}`;
      for (const eq of [p.local, p.visita]) {
        h += `<table class="comp"><thead><tr><th>${esc(nombreEq(eq))}</th><th>Tu libreta</th><th>Oficial</th></tr></thead><tbody>${cmp.filas.filter(f => f.eq === eq).map(f => `<tr class="${f.ok ? '' : 'mal'}"><td>${f.sub ? '&nbsp;&nbsp;' : ''}${esc(f.que)}</td><td>${esc(f.mia)}</td><td>${esc(f.of)}</td></tr>`).join('')}</tbody></table><div style="height:10px"></div>`;
      }
      h += '<p class="nota">Los números son de camiseta. «AG» es autogol.</p></div>';
    } else {
      h += `<div class="tarjeta"><p class="nota">La libreta es para fútbol, fútbol sala y microfútbol. En ${esc(DP.deporte(t.deporte).nombre.toLowerCase())} puedes seguir aquí lo oficial.</p></div>`;
    }
    const evs = (p.eventos || []).filter(e => TIPOS[e.tipo] || e.tipo === 'canasta').slice().sort((a, b) => (a.tiempo - b.tiempo) || ((a.seg || 0) - (b.seg || 0)));
    h += `<div class="tarjeta"><h2>Anotaciones oficiales</h2>${evs.length ? evs.map(e => {
      const j = jugadorDe(e.equipo, e.jugador);
      const mk = e.tipo === 'amarilla' ? '<span class="mk" style="background:var(--amarilla)"></span>' : e.tipo === 'azul' ? '<span class="mk" style="background:var(--azul)"></span>' : e.tipo === 'roja' ? '<span class="mk" style="background:var(--rojo)"></span>' : '<span class="mk"></span>';
      return `<div class="ev"><span class="min">${esc(nombrePeriodo(e.tiempo || 1, cfg))} ${esc(mmss(e.seg || 0))}</span>${mk}<span><b>${esc((TIPOS[e.tipo] || { et: e.tipo }).et)}</b> ${j ? (j.numero != null ? '#' + esc(j.numero) + ' ' : '') + esc(j.nombre) : ''} <small class="nota">${esc(nombreEq(e.equipo))}</small></span></div>`;
    }).join('') : '<p class="nota">Todavía no hay anotaciones.</p>'}</div>`;
    $vista.innerHTML = h;
    enlazarNovedades();
  }
  function seguirOficial() {
    if (tOficial) return;
    consultarOficial(false);
    tOficial = setInterval(() => { if (!document.hidden) consultarOficial(false); }, CADA);
  }
  function pararOficial() { clearInterval(tOficial); tOficial = null; }
  let consultando = false;
  async function consultarOficial(avisar) {
    if (consultando || !estado.token) return;
    consultando = true;
    const tk = estado.token;
    const foto = () => JSON.stringify([par() || null, informeDe(L(), estado.pid)]);
    const antes = foto();
    let cambio = true;
    try {
      await cargarLink(tk);
      cambio = antes !== foto();
      if (db.links[tk]) { delete db.links[tk].sinRed; delete db.links[tk].error; }
      despacharCola();
      if (avisar) aviso('Lo oficial está al día.');
    } catch (e) {
      if (db.links[tk]) { if (e.definitivo) db.links[tk].error = e.message; else db.links[tk].sinRed = true; }
      if (avisar) aviso(e.definitivo ? e.message : 'Sin conexión: se muestra lo último que llegó.', 4000);
    }
    consultando = false;
    // Repinta sin interrumpir: no se toca la pantalla si hay una hoja abierta.
    if (estado.vista === 'partido' && $hoja.hidden && par() && (cambio || estado.pest === 'oficial')) render();
    else marcarDiferencias();
  }
  function marcarDiferencias() {
    const b = $('#pestanas [data-p="oficial"]');
    if (!b || !par() || familia() !== 'goles') return;
    b.classList.toggle('alerta', comparar().difs > 0);
  }

  // ---------- Equipos y datos del partido ----------
  function vistaEquipos() {
    const p = par(), t = tor(), sus = suspendidos(p), cfg = t.config;
    const of = p.oficiales || {};
    let h = `<div class="tarjeta"><h2>El partido</h2>
      <p style="margin:0">${esc([V.fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' · ') || 'Sin fecha ni cancha.')}</p>
      <p class="nota">${esc(V.nombreFase(p))}${p.grupo ? ' · Grupo ' + esc(p.grupo) : ''}${t.config.categoria ? ' · ' + esc(t.config.categoria) : ''}</p>
      ${Object.keys(of).length ? `<p class="nota">${[['arbitro', 'Árbitro'], ['arbitro2', 'Segundo'], ['arbitro3', 'Tercero'], ['crono', 'Cronometrador'], ['coord', 'Coordinador']].filter(([k]) => of[k]).map(([k, et]) => et + ': <b style="color:var(--texto)">' + esc(of[k]) + '</b>').join(' · ')}</p>` : ''}
      <p class="nota">${esc(nombrePeriodo(1, cfg) === '1T' ? (cfg.periodos || 2) + ' tiempos de ' + (cfg.minutosTiempo || 20) + ' min' : (cfg.periodos || 1) + ' periodos de ' + (cfg.minutosTiempo || 10) + ' min')}${cfg.faltasSinCastigo ? ' · ' + cfg.faltasSinCastigo + ' faltas acumuladas por tiempo' : ''}${cfg.amarillasSuspension ? ' · ' + cfg.amarillasSuspension + ' amarillas = 1 fecha' : ''}</p></div>`;
    for (const eq of [p.local, p.visita]) {
      const e = equipo(eq); if (!e) continue;
      const conv = convocados(p, eq), cu = e.cuerpo || {};
      const js = (e.jugadores || []).slice().sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
      h += `<div class="tarjeta"><h2 style="display:flex;align-items:center;gap:8px">${escudo(eq, 30)}${esc(e.nombre)}</h2>
        ${cu.dt || cu.delegado || cu.color ? `<p class="nota" style="margin-top:0">${[cu.dt ? 'D.T.: ' + esc(cu.dt) : '', cu.at ? 'Asistente: ' + esc(cu.at) : '', cu.delegado ? 'Delegado: ' + esc(cu.delegado) : '', cu.color ? 'Uniforme: ' + esc(cu.color) : ''].filter(Boolean).join(' · ')}</p>` : ''}
        ${js.length ? js.map(j => `<div class="jug"><span class="n">${j.numero == null ? '–' : esc(j.numero)}</span><span class="x">${esc(j.nombre)}</span>
          ${j.arquero ? '<span class="tag a">Arquero</span>' : ''}${sus.has(j.id) ? '<span class="tag r">Suspendido</span>' : ''}${conv && !conv.has(j.id) ? '<span class="tag g">No llegó</span>' : ''}</div>`).join('') : '<p class="nota">Sin jugadores inscritos.</p>'}</div>`;
    }
    const reglas = DP.deporte(t.deporte).reglas;
    if (reglas) h += `<div class="tarjeta"><h2>Reglas</h2><p class="nota" style="margin:0">${esc(reglas)}</p></div>`;
    $vista.innerHTML = h;
  }

  // Conteo anónimo para el panel del administrador: solo un identificador al azar de este celular.
  let ultimoPing = 0;
  function contar() {
    if (!Nube.ping || Date.now() - ultimoPing < 30 * 60000) return;
    let id = '';
    try { id = localStorage.getItem('pitazo_arb_disp') || ''; } catch (e) { /* sin almacenamiento */ }
    if (!/^[a-z0-9]{8,40}$/.test(id)) { id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('pitazo_arb_disp', id); } catch (e) { /* sin almacenamiento */ } }
    ultimoPing = Date.now();
    Nube.ping(id, 'arbitro', VERSION, nativo && Cap.getPlatform ? Cap.getPlatform() : 'web').catch(() => { ultimoPing = 0; });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; contar(); if (estado.vista === 'partido') consultarOficial(false); });
  // En el navegador: el link trae el código después de #; se agrega solo y se quita de la barra de direcciones.
  async function linkDeLaDireccion() {
    const tk = !nativo && location.hash ? tokenDe(location.hash.slice(1)) : null;
    if (!tk) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* sin historial */ }
    $vista.innerHTML = '<p class="nota centro">Abriendo tu link…</p>';
    try {
      const l = await cargarLink(tk);
      ir(l.partidos.length === 1 ? { vista: 'partido', token: tk, pid: l.partidos[0], pest: 'libreta' } : { vista: 'inicio' });
    } catch (e) {
      render();
      aviso(/fetch|network|Failed/i.test(e.message) ? 'Sin conexión. Revisa los datos o el wifi y vuelve a abrir el link.' : e.message, 6000);
    }
    return true;
  }
  linkDeLaDireccion().then((usado) => { if (!usado) render(); });
  contar();
  if (Object.keys(db.links).length) actualizarTodos(false);
})();
