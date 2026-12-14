/* Pitazo Monitor — sigue en vivo un torneo publicado desde Pitazo (solo lectura).
   Funciona igual como página web y como app Android. */
(function () {
  'use strict';

  const T = window.Torneo, ES = window.Escudos, Nube = window.Nube, V = window.Vistas, DP = window.Deportes, TJ = window.Tarjeta;
  const Cap = window.Capacitor;
  const nativo = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const VERSION = '2.5.0';
  const AppP = nativo && Cap.Plugins ? Cap.Plugins.App : null;
  const Share = nativo && Cap.Plugins ? Cap.Plugins.Share : null;
  const FS = nativo && Cap.Plugins ? Cap.Plugins.Filesystem : null;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const $view = $('#view'), $title = $('#title'), $sub = $('#subtitle'), $back = $('#btnBack'), $acc = $('#acciones');
  const $toast = $('#toast'), $estado = $('#estado');

  const ICO = {
    chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    balon: '<svg class="balon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
    guante: '<svg viewBox="0 0 24 24"><path d="M7 21v-7l-2-3V7a1.5 1.5 0 0 1 3 0v3V4a1.5 1.5 0 0 1 3 0v6V3a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v9c0 3-2 5-4 6v1z"/></svg>',
    cambiar: '<svg viewBox="0 0 24 24"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>',
    compartir: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>'
  };
  const FASE = V.FASE, RANGO = V.RANGO;
  const per = (n) => V.per(t, n);
  const fam = () => DP.familia(t);
  const mk = (p) => T.marcador(p, t);
  function ctx() { return { t, esc, escudo, nombreEq, nombreJug, fmt, attrPartido: 'data-ver' }; }
  const WEB = 'https://benkosb.github.io/pitazo-monitor/';

  // ---------- Estado ----------
  let codigo = null;     // código del torneo que se sigue
  let t = null;          // torneo recibido
  let version = 0;
  let escudos = {};
  let firmaLocal = null; // firma de los escudos que ya tenemos
  let ref = null;        // { actualizado (ms servidor), ahora (ms servidor), local (ms de este equipo) }
  let ultimoOk = 0, error = '';
  const nav = { tab: 'inicio', pila: [], subTabla: 'posiciones' };
  let tPoll = null, tTick = null;
  let fotos = {};        // jugador → { h: firma, src }
  const cacheTarjetas = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function leerLS(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function escribirLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }

  let tToast = null;
  function toast(msg) { $toast.textContent = msg; $toast.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { $toast.hidden = true; }, 3200); }

  const equipo = (id) => t ? t.equipos.find(e => e.id === id) : null;
  const nombreEq = (id) => { const e = equipo(id); return e ? e.nombre : 'Equipo'; };
  function nombreJug(jid) {
    if (!t || !jid) return 'Sin identificar';
    const b = T.buscarJugador(t, jid);
    if (!b) return 'Sin identificar';
    return (b.jugador.numero != null && b.jugador.numero !== '' ? b.jugador.numero + ' · ' : '') + b.jugador.nombre;
  }
  function escudo(id, tam) {
    const e = equipo(id);
    if (e && e.escudo && e.escudo.tipo === 'img' && e.escudo.ref) {
      return ES.html({ escudo: escudos[id] ? { tipo: 'img', src: escudos[id] } : null }, tam);
    }
    return ES.html(e, tam);
  }
  function fmt(seg) {
    seg = Math.max(0, Math.round(seg));
    return String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
  }
  function fechaTxt(f) { return V.fechaTxt(f); }

  function ordenados() { return V.ordenados(t); }

  // Reloj en vivo: segundos jugados en el tiempo actual, sin depender de la hora de los celulares.
  function transcurrido(p) {
    const r = p.reloj || {};
    const dur = T.duracionTiempo(t.config, r.tiempo || 1);
    let s = typeof r.alPublicar === 'number' ? r.alPublicar : (r.transcurrido || 0);
    if (r.corriendo && ref) s += (ref.ahora - ref.actualizado) / 1000 + (Date.now() - ref.local) / 1000;
    s = Math.max(0, s);
    return t.config.relojDescendente !== false && dur > 0 ? Math.min(s, dur) : s;
  }
  // Texto del reloj: cuenta regresiva o minutos jugados (fútbol).
  function textoReloj(p) {
    const dur = T.duracionTiempo(t.config, p.reloj.tiempo);
    if (t.config.relojDescendente !== false) return dur > 0 ? fmt(dur - transcurrido(p)) : '—';
    return fmt(T.absoluto(t.config, p.reloj.tiempo, transcurrido(p)));
  }

  function segundosDesdePublicacion() {
    return ref ? (ref.ahora - ref.actualizado) / 1000 + (Date.now() - ref.local) / 1000 : 0;
  }

  // ---------- Conexión ----------
  // Los datos llegan del servidor: se fuerzan números donde se esperan números.
  function limpiar(d) {
    const num = (v, def) => { const n = Number(v); return isFinite(n) ? n : def; };
    if (!d || typeof d !== 'object') throw new Error('Datos del torneo dañados.');
    d.deporte = DP.DEPORTES[d.deporte] ? d.deporte : 'futsal';
    const def = T.configDefecto(d.deporte), c = d.config || {};
    const cfg = {};
    for (const k in def) cfg[k] = typeof def[k] === 'number' ? num(c[k], def[k]) : typeof def[k] === 'boolean' ? !!(k in c ? c[k] : def[k]) : def[k];
    cfg.formato = ['liga', 'grupos', 'eliminacion', 'suizo'].indexOf(c.formato) >= 0 ? c.formato : 'liga';
    cfg.participante = ['equipo', 'pareja', 'jugador'].indexOf(c.participante) >= 0 ? c.participante : (def.participante || 'equipo');
    const pd = def.puntos || {}, pc = c.puntos || {};
    cfg.puntos = {};
    for (const k in pd) cfg.puntos[k] = num(pc[k], pd[k]);
    d.config = cfg;
    d.nombre = String(d.nombre || 'Torneo');
    const LET = /^[A-H]$/;
    d.equipos = Array.isArray(d.equipos) ? d.equipos.filter(e => e && typeof e.id === 'string') : [];
    for (const e of d.equipos) {
      e.nombre = String(e.nombre || '');
      if (!LET.test(e.grupo || '')) delete e.grupo;
      e.jugadores = Array.isArray(e.jugadores) ? e.jugadores.filter(j => j && typeof j.id === 'string') : [];
      for (const j of e.jugadores) {
        j.nombre = String(j.nombre || ''); j.numero = j.numero == null || j.numero === '' ? null : num(j.numero, null);
        if (typeof j.conFoto !== 'string') delete j.conFoto;
        delete j.foto;
      }
    }
    d.partidos = Array.isArray(d.partidos) ? d.partidos.filter(p => p && typeof p.id === 'string' && RANGO[p.fase] !== undefined) : [];
    d.partidos.forEach(p => { if (['pendiente', 'envivo', 'finalizado'].indexOf(p.estado) < 0) p.estado = 'pendiente'; });
    for (const p of d.partidos) {
      p.jornada = Math.round(num(p.jornada, 1));
      if (!LET.test(p.grupo || '')) delete p.grupo;
      p.eventos = Array.isArray(p.eventos) ? p.eventos.filter(e => e && typeof e === 'object') : [];
      for (const e of p.eventos) { e.tiempo = num(e.tiempo, 1); e.seg = num(e.seg, 0); e.abs = num(e.abs, 0); e.ts = num(e.ts, 0); if ('valor' in e) e.valor = num(e.valor, 0); }
      p.reloj = p.reloj && typeof p.reloj === 'object' ? p.reloj : { tiempo: 1, transcurrido: 0 };
      p.reloj.tiempo = Math.round(num(p.reloj.tiempo, 1));
      if (p.penales) { const q = {}; q[p.local] = num(p.penales[p.local], 0); q[p.visita] = num(p.penales[p.visita], 0); p.penales = q; }
      if (Array.isArray(p.setsManual)) p.setsManual = p.setsManual.filter(x => Array.isArray(x)).map(x => [num(x[0], 0), num(x[1], 0)]); else delete p.setsManual;
      if (p.fecha && typeof p.fecha !== 'string') p.fecha = '';
      if (p.lugar) p.lugar = String(p.lugar);
      p.ajedrez = ['1-0', '0-1', 'tablas'].indexOf(p.ajedrez) >= 0 ? p.ajedrez : null;
      p.wo = !!p.wo; p.suizo = !!p.suizo; p.desempate = !!p.desempate;
    }
    d.byes = Array.isArray(d.byes) ? d.byes.filter(b => b && typeof b.equipo === 'string').map(b => ({ ronda: Math.round(num(b.ronda, 1)), equipo: b.equipo })) : [];
    if (d.llave && Array.isArray(d.llave.rondas) && Array.isArray(d.llave.primera)) {
      d.llave = { rondas: d.llave.rondas.filter(r => RANGO[r] !== undefined), primera: d.llave.primera.map(x => Array.isArray(x) ? [typeof x[0] === 'string' ? x[0] : null, typeof x[1] === 'string' ? x[1] : null] : [null, null]) };
    } else delete d.llave;
    T.normalizar(d);
    T.limpiarFaseFinal(d); // fase final armada antes de terminar la liga (versiones anteriores)
    return d;
  }

  function aplicar(r) {
    if (!r || !r.existe) return false;
    ref = { actualizado: Date.parse(r.actualizado), ahora: Date.parse(r.ahora), local: Date.now() };
    if (r.sin_cambios) return true;
    t = limpiar(r.datos);
    if (r.escudos) { escudos = r.escudos; firmaLocal = t.firmaEscudos || null; }
    version = r.version;
    return true;
  }

  async function consultar(primera) {
    clearTimeout(tPoll);
    if (!codigo) return;
    try {
      const r = await Nube.ver(codigo, primera ? 0 : version, primera || needEscudos());
      if (!r.existe) {
        if (primera) { error = 'No existe un torneo con el código ' + codigo + '.'; olvidar(codigo); codigo = null; t = null; render(); toast(error); return; }
        error = 'El organizador dejó de publicar este torneo.';
      } else {
        const cambio = !r.sin_cambios;
        aplicar(r); error = ''; ultimoOk = Date.now();
        if (needEscudos()) aplicar(await Nube.ver(codigo, 0, true)); // cambiaron las fotos de escudo
        if (primera) recordar(codigo, t.nombre);
        contarVista();
        if (cambio || primera) render();
      }
    } catch (e) {
      error = e.message;
      if (primera && !t) { codigo = null; render(); toast(e.message); return; }
    }
    pintarEstado();
    programar();
  }
  // Conteo anónimo: solo un identificador al azar de este dispositivo, sin datos personales.
  let ultimaVista = { codigo: null, hora: 0 };
  function contarVista() {
    if (!Nube.ping || (ultimaVista.codigo === codigo && Date.now() - ultimaVista.hora < 30 * 60000)) return;
    let id = leerLS('pitazo_mon_disp', '');
    if (!/^[a-z0-9]{8,40}$/.test(id)) { id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); escribirLS('pitazo_mon_disp', id); }
    ultimaVista = { codigo, hora: Date.now() };
    Nube.ping(id, nativo ? 'monitor' : 'monitor-web', VERSION, nativo && Cap.getPlatform ? Cap.getPlatform() : 'web', codigo).catch(() => { ultimaVista.hora = 0; });
  }
  // pide de nuevo los escudos si apareció un equipo con foto que no tenemos
  function needEscudos() { return !!(t && (t.firmaEscudos || null) !== firmaLocal); }

  function programar() {
    clearTimeout(tPoll);
    if (!codigo || document.hidden) return;
    const vivo = t && t.partidos.some(p => p.estado === 'envivo');
    tPoll = setTimeout(() => consultar(false), vivo ? 4000 : 20000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && codigo) consultar(false); else clearTimeout(tPoll); });
  window.addEventListener('online', () => { if (codigo) consultar(false); });

  function pintarEstado() {
    if (!codigo || !t) { $estado.hidden = true; return; }
    $estado.hidden = false;
    const hace = Math.round((Date.now() - ultimoOk) / 1000);
    if (error) { $estado.className = 'barra-estado mal'; $estado.textContent = error; return; }
    const vivo = t.partidos.some(p => p.estado === 'envivo');
    $estado.className = 'barra-estado' + (vivo ? '' : ' quieto');
    const pub = ref ? Math.round(segundosDesdePublicacion()) : 0;
    $estado.textContent = (vivo ? 'Partido en vivo · último cambio hace ' : 'Actualizado · último cambio hace ') + (pub < 60 ? pub + ' s' : pub < 3600 ? Math.round(pub / 60) + ' min' : Math.round(pub / 3600) + ' h') + (hace > 30 ? ' · revisado hace ' + hace + ' s' : '');
  }

  // Torneos seguidos (en este celular o navegador).
  function recordar(c, nombre) {
    const l = leerLS('pitazo_monitor_codigos', []).filter(x => x.c !== c);
    l.unshift({ c: c, n: String(nombre || '').slice(0, 60) });
    escribirLS('pitazo_monitor_codigos', l.slice(0, 8));
    escribirLS('pitazo_monitor_ultimo', c);
  }
  function olvidar(c) {
    escribirLS('pitazo_monitor_codigos', leerLS('pitazo_monitor_codigos', []).filter(x => x.c !== c));
    if (leerLS('pitazo_monitor_ultimo', null) === c) escribirLS('pitazo_monitor_ultimo', null);
  }

  function seguir(c) {
    const n = Nube.normalizarCodigo(c);
    if (!n) { toast('El código tiene 6 letras o números, por ejemplo QMB-482.'); return; }
    codigo = n; t = null; version = 0; escudos = {}; firmaLocal = null; error = ''; fotos = {};
    nav.tab = 'inicio'; nav.pila = [];
    try { history.replaceState(null, '', '#' + n.replace('-', '')); } catch (e) { /* sin historial */ }
    $view.innerHTML = '<div class="cargando">Buscando el torneo ' + esc(n) + '…</div>';
    consultar(true);
  }

  // ---------- Navegación ----------
  function ir(tab) { nav.tab = tab; nav.pila = []; render(); $view.scrollTop = 0; }
  function abrir(x) { nav.pila.push(x); render(); $view.scrollTop = 0; }
  function atras() {
    if (nav.pila.length) { nav.pila.pop(); render(); return true; }
    if (t && nav.tab !== 'inicio') { ir('inicio'); return true; }
    return false;
  }
  $back.onclick = atras;
  $$('#tabs button').forEach(b => { b.onclick = () => ir(b.dataset.tab); });

  function cabecera(titulo, sub) {
    $title.textContent = titulo; $sub.textContent = sub || '';
    $back.hidden = nav.pila.length === 0;
    $acc.innerHTML = t ? `<button class="icono" id="shr" aria-label="Compartir">${ICO.compartir}</button><button class="icono" id="cambiar" aria-label="Cambiar de torneo">${ICO.cambiar}</button>` : '';
    if ($('#cambiar')) $('#cambiar').onclick = () => { codigo = null; t = null; clearTimeout(tPoll); escribirLS('pitazo_monitor_ultimo', null); try { history.replaceState(null, '', '#'); } catch (e) { /* nada */ } render(); };
    if ($('#shr')) $('#shr').onclick = compartir;
  }

  async function compartir() {
    const texto = `Sigue el torneo «${t.nombre}» en vivo: ${WEB}#${codigo.replace('-', '')} (código ${codigo})`;
    try {
      if (Share) await Share.share({ title: t.nombre, text: texto });
      else if (navigator.share) await navigator.share({ title: t.nombre, text: texto });
      else { await navigator.clipboard.writeText(texto); toast('Enlace copiado.'); }
    } catch (e) { /* cancelado */ }
  }

  function render() {
    clearInterval(tTick); tTick = null;
    document.body.classList.toggle('sin-torneo', !t);
    $$('#tabs button').forEach(b => b.classList.toggle('activo', b.dataset.tab === nav.tab));
    const tabEq = $('#tabs [data-tab="equipos"]');
    if (tabEq && tabEq.lastChild) tabEq.lastChild.textContent = t ? DP.etiquetas(t).Varios : 'Equipos';
    if (!t) { cabecera('Pitazo Monitor', 'Torneos en vivo'); vistaCodigo(); pintarEstado(); return; }
    const arriba = nav.pila[nav.pila.length - 1];
    if (arriba && arriba.tipo === 'partido') vistaPartido(arriba.id);
    else if (arriba && arriba.tipo === 'equipo') vistaEquipo(arriba.id);
    else if (arriba && arriba.tipo === 'jugador') vistaJugador(arriba.id);
    else if (nav.tab === 'partidos') vistaPartidos();
    else if (nav.tab === 'tabla') vistaTablas();
    else if (nav.tab === 'equipos') vistaEquipos();
    else vistaInicio();
    pintarEstado();
    // reloj y cuentas regresivas de los partidos en vivo
    if (t.partidos.some(p => p.estado === 'envivo')) tTick = setInterval(tic, 500);
  }

  function tic() {
    $$('[data-reloj]').forEach(el => {
      const p = t.partidos.find(x => x.id === el.dataset.reloj);
      if (!p || p.estado !== 'envivo') return;
      el.textContent = textoReloj(p);
    });
    $$('[data-infer]').forEach(el => {
      const p = t.partidos.find(x => x.id === el.dataset.infer);
      if (p) { const h = infer(p); if (el.innerHTML !== h) el.innerHTML = h; }
    });
    pintarEstado();
  }

  function infer(p) {
    const s = transcurrido(p);
    const lista = T.inferioridades(t.config, p, T.absoluto(t.config, p.reloj.tiempo, s));
    let h = lista.map(x => `<div class="inferioridad"><span>${esc(nombreEq(x.equipo))} juega con uno menos</span><span>${fmt(x.restante)}</span></div>`).join('');
    if (p.tmActivo && typeof p.tmActivo.restante === 'number') {
      const rest = Math.ceil(p.tmActivo.restante - segundosDesdePublicacion());
      if (rest > 0) h += `<div class="cuentatm">Tiempo muerto de ${esc(nombreEq(p.tmActivo.equipo))}: ${rest} s</div>`;
    }
    return h;
  }

  // ---------- Código ----------
  function vistaCodigo() {
    const l = leerLS('pitazo_monitor_codigos', []);
    $view.innerHTML = `
      <div class="portada"><h2>Sigue el torneo en vivo</h2><p>Escribe el código que te compartió el organizador. Verás los partidos jugada a jugada, el calendario, las tablas y los equipos.</p></div>
      <div class="tarjeta"><h2>Código del torneo</h2>
        <input class="entrada codigo-in" id="cod" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="QMB-482" aria-label="Código del torneo">
        <button class="btn naranja ancho" id="ver" style="margin-top:12px">Ver torneo</button>
      </div>
      ${l.length ? `<div class="seccion">Torneos que sigues</div><div class="lista-eq">${l.map(x => `<button class="eq-fila" data-cod="${esc(x.c)}"><div class="nom"><b>${esc(x.n || x.c)}</b><span>${esc(x.c)}</span></div>${ICO.chev}</button>`).join('')}</div>` : ''}`;
    const inp = $('#cod');
    inp.oninput = () => {
      let v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (v.length > 3) v = v.slice(0, 3) + '-' + v.slice(3);
      inp.value = v;
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') seguir(inp.value); };
    $('#ver').onclick = () => seguir(inp.value);
    $$('[data-cod]').forEach(b => { b.onclick = () => seguir(b.dataset.cod); });
  }

  // ---------- Inicio ----------
  function marcadorVivo(p, grande) {
    const cfg = t.config, f = fam();
    const m = mk(p);
    const tam = grande ? 54 : 40;
    const cab = `<div class="vivo-etq">● En vivo · ${esc(V.nombreFase(p))}</div>`;
    const lados = (centro) => `<div class="equipos"><div class="eqm">${escudo(p.local, tam)}<b>${esc(nombreEq(p.local))}</b></div>
      <div class="goles">${centro}</div><div class="eqm">${escudo(p.visita, tam)}<b>${esc(nombreEq(p.visita))}</b></div></div>`;
    const attr = grande ? '' : `data-ver="${esc(p.id)}"`;
    if (f === 'voleibol') {
      const sets = T.setsDe(p, cfg);
      const fin = m[p.local] >= cfg.setsParaGanar || m[p.visita] >= cfg.setsParaGanar;
      const act = fin ? null : sets[sets.length - 1];
      const pad = cfg.marcaSets === 'juegos' ? T.padel(p, cfg) : null;
      const nomSet = t.deporte === 'voleibol' || pad ? 'Set' : 'Juego';
      const prev = sets.filter(x => x.ganador).map((x, i) => `<span class="per" style="margin:0 3px">${nomSet[0]}${i + 1} ${x.l}-${x.v}</span>`).join('');
      const juego = pad && !fin ? `<div class="reloj"><span class="per" style="font-size:22px">${pad.tiebreak || pad.superTB ? 'Muerte súbita ' + pad.juego.l + '-' + pad.juego.v : T.puntoPadel(pad.juego.l, pad.juego.v, cfg.puntoOro !== false) + ' - ' + T.puntoPadel(pad.juego.v, pad.juego.l, cfg.puntoOro !== false)}</span></div>` : '';
      return `<div class="marcador ${grande ? '' : 'chico'}" ${attr}>${cab}${lados(act ? act.l + '<i>:</i>' + act.v : m[p.local] + '<i>:</i>' + m[p.visita])}${juego}
        <div class="reloj"><span class="per">${fin ? 'Terminado' : nomSet.toUpperCase() + ' ' + sets.length} · ${pad || t.deporte === 'voleibol' ? 'Sets' : 'Juegos'} ${m[p.local]} - ${m[p.visita]}</span></div>
        ${prev ? `<div style="text-align:center;margin-top:8px">${prev}</div>` : ''}<div data-infer="${esc(p.id)}">${infer(p)}</div></div>`;
    }
    const pen = p.penales ? `<div class="reloj"><span class="per">PENALES ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : f === 'tejo' ? `<div class="reloj"><span class="per">A ${cfg.puntosMeta || 27} PUNTOS</span></div>` : '';
    let panel = '';
    if (grande && f === 'baloncesto') {
      const box = (eq) => {
        const n = T.faltasAcumuladas(p, eq, p.reloj.tiempo, cfg);
        const bon = cfg.posesionFaltas > 0 && n >= cfg.posesionFaltas ? '<span class="dp">2 TL y posesión</span>' : cfg.bonusFaltas > 0 && n >= cfg.bonusFaltas ? '<span class="dp">En bonus</span>' : '';
        const tm = T.tmBaloncesto(p, eq, p.reloj.tiempo, cfg);
        return `<div class="f"><small>Faltas de equipo</small><b style="font-family:var(--disp);font-size:20px;color:#fff">${n}</b> ${bon}<div class="tm">Tiempos muertos: ${tm.usados} de ${tm.max}</div></div>`;
      };
      panel = `<div class="faltas">${box(p.local)}${box(p.visita)}</div>`;
    } else if (grande && cfg.faltasSinCastigo > 0) {
      const lim = cfg.faltasSinCastigo;
      const fal = (eq) => {
        const k = T.faltasAcumuladas(p, eq, p.reloj.tiempo, cfg);
        return `<div class="f"><small>Faltas</small><div class="puntos">${Array.from({ length: lim }, (_, i) => `<i class="${i < k ? (k >= lim ? 'limite' : 'on') : ''}"></i>`).join('')}</div><b style="font-family:var(--disp);font-size:20px;color:#fff">${k}</b>${k > lim ? ' <span class="dp">Tiro libre sin barrera</span>' : ''}</div>`;
      };
      panel = `<div class="faltas">${fal(p.local)}${fal(p.visita)}</div>`;
    }
    const dur = T.duracionTiempo(cfg, p.reloj.tiempo);
    const reloj = dur <= 0 ? `<div class="reloj"><span class="per">PRÓRROGA · gana quien anote ${cfg.prorrogaPuntos || 2}</span></div>`
      : `<div class="reloj"><div><div class="t ${p.reloj.corriendo ? '' : 'parado'}" data-reloj="${esc(p.id)}">${textoReloj(p)}</div><div style="text-align:center;margin-top:4px"><span class="per">${per(p.reloj.tiempo)}${p.reloj.corriendo ? '' : ' · pausa'}</span></div></div></div>`;
    return `<div class="marcador ${grande ? '' : 'chico'}" ${attr}>${cab}${lados(m[p.local] + '<i>:</i>' + m[p.visita])}
      ${pen || reloj}<div data-infer="${esc(p.id)}">${infer(p)}</div>${panel}</div>`;
  }

  function tarjetaPartido(p) { return V.tarjetaPartido(ctx(), p, 'data-ver'); }

  function enlazarVer() {
    $$('[data-ver]').forEach(b => { b.onclick = () => abrir({ tipo: 'partido', id: b.dataset.ver }); });
    $$('[data-eqv]').forEach(b => { b.onclick = () => abrir({ tipo: 'equipo', id: b.dataset.eqv }); });
  }

  function faseActual() {
    if (T.campeon(t)) return 'Torneo terminado';
    const pend = ordenados().filter(p => p.estado !== 'finalizado');
    if (!t.partidos.length) return 'Inscripción de equipos';
    if (!pend.length) return 'Todos los partidos jugados';
    if (pend[0].fase === 'liga') {
      const js = Math.max.apply(null, t.partidos.filter(p => p.fase === 'liga').map(p => p.jornada));
      return 'Todos contra todos · Jornada ' + pend[0].jornada + ' de ' + js;
    }
    return 'Fase final · ' + FASE[pend[0].fase];
  }

  function vistaInicio() {
    cabecera(t.nombre, 'Código ' + codigo);
    const ord = ordenados();
    const vivos = ord.filter(p => p.estado === 'envivo');
    const prox = ord.filter(p => p.estado === 'pendiente').slice(0, 3);
    const ult = t.partidos.filter(p => p.estado === 'finalizado').sort((a, b) => (b.fin || 0) - (a.fin || 0)).slice(0, 3);
    const camp = T.campeon(t);
    let goles = 0;
    for (const p of t.partidos) { const m = mk(p); goles += m[p.local] + m[p.visita]; }
    let h = '';
    if (camp) h += `<div class="campeon">${escudo(camp, 90)}<div class="etq na" style="margin-top:10px">Campeón</div><h2>${esc(nombreEq(camp))}</h2></div>`;
    h += vivos.map(p => marcadorVivo(p, false)).join('');
    h += `<div class="portada"><h2>${esc(t.nombre)}</h2><p>${esc(faseActual())}</p>
      <div class="cifras"><div><b>${t.equipos.length}</b><span>${DP.etiquetas(t).varios}</span></div>
      <div><b>${t.partidos.filter(p => p.estado === 'finalizado').length}/${t.partidos.length}</b><span>partidos</span></div>
      <div><b>${String(goles).replace('.5', '½')}</b><span>${fam() === 'goles' ? 'goles' : fam() === 'voleibol' ? (t.deporte === 'voleibol' || t.config.marcaSets === 'juegos' ? 'sets' : 'juegos') : fam() === 'ajedrez' ? 'puntos jugados' : 'puntos'}</span></div></div></div>`;
    if (prox.length) h += `<div class="seccion">Próximos partidos</div>` + prox.map(tarjetaPartido).join('');
    if (ult.length) h += `<div class="seccion">Últimos resultados</div>` + ult.map(tarjetaPartido).join('');
    if (t.partidos.some(p => p.fase === 'liga')) {
      const tb = T.tabla(t).slice(0, 4);
      h += `<div class="seccion">Arriba en la tabla</div><div class="tabla-wrap"><table class="t"><tbody>` +
        tb.map(f => `<tr><td class="pos">${f.pos}</td><td class="izq"><div class="eqc">${escudo(f.eq, 22)}<span>${esc(nombreEq(f.eq))}</span></div></td><td>${f.pj} PJ</td><td class="pts">${f.pts}</td></tr>`).join('') + '</tbody></table></div>';
      const k = fam() === 'baloncesto' ? 'puntos' : fam() === 'goles' ? 'goles' : 'mvp';
      const js = Object.values(T.estadisticasJugadores(t)).filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]);
      if (js.length) h += `<div class="tarjeta" style="margin-top:12px;display:flex;gap:12px;align-items:center">${escudo(js[0].eq, 40)}<div style="flex:1"><div class="paso-t">${k === 'goles' ? 'Goleador' : k === 'puntos' ? 'Máximo anotador' : 'Más veces figura'}</div><b>${esc(nombreJug(js[0].id))}</b><div class="nota" style="margin:0">${esc(nombreEq(js[0].eq))}</div></div><div class="goles" style="font-size:48px;color:var(--naranja);text-shadow:none">${js[0][k]}</div></div>`;
    } else if (!t.partidos.length) h += '<div class="vacio-msg"><strong>Aún no hay calendario</strong>El organizador todavía no ha programado los partidos.</div>';
    $view.innerHTML = h;
    enlazarVer();
  }

  // ---------- Partidos ----------
  function vistaPartidos() {
    cabecera('Partidos', t.nombre);
    const ord = ordenados();
    let h = '';
    for (const fase of ['dieciseisavos', 'octavos', 'cuartos', 'semi', 'tercero', 'final']) {
      const ps = ord.filter(p => p.fase === fase);
      if (ps.length) h += `<div class="seccion">${FASE[fase]}</div>` + ps.map(tarjetaPartido).join('');
    }
    const jornadas = [...new Set(ord.filter(p => p.fase === 'liga').map(p => p.jornada))].sort((a, b) => a - b);
    for (const j of jornadas) {
      const ps = ord.filter(p => p.fase === 'liga' && p.jornada === j);
      const juegan = new Set(); ps.forEach(p => { juegan.add(p.local); juegan.add(p.visita); });
      const descansa = t.config.formato === 'grupos' ? [] : t.equipos.filter(e => !juegan.has(e.id));
      h += `<div class="seccion">Jornada ${j}</div>` + ps.map(tarjetaPartido).join('') +
        (descansa.length ? `<p class="nota" style="margin:-2px 4px 8px">Descansa: ${descansa.map(e => esc(e.nombre)).join(', ')}</p>` : '');
    }
    $view.innerHTML = h || '<div class="vacio-msg"><strong>Aún no hay calendario</strong>El organizador todavía no ha programado los partidos.</div>';
    enlazarVer();
  }

  function lineaTiempo(p) { return V.lineaTiempo(ctx(), p, false); }

  function vistaPartido(id) {
    const p = t.partidos.find(x => x.id === id);
    if (!p) { nav.pila.pop(); render(); return; }
    cabecera(V.nombreFase(p), nombreEq(p.local) + ' vs ' + nombreEq(p.visita));
    const f = fam();
    const m = mk(p);
    const st = (eq) => {
      const ev = p.eventos.filter(e => e.equipo === eq);
      return { f: ev.filter(e => e.tipo === 'falta').length, a: ev.filter(e => e.tipo === 'amarilla').length, r: ev.filter(e => e.tipo === 'roja').length, tm: ev.filter(e => e.tipo === 'tiempomuerto').length };
    };
    const a = st(p.local), b = st(p.visita);
    const fila = (n, x, y) => `<tr><td>${x}</td><td style="color:var(--tinta-2)">${n}</td><td>${y}</td></tr>`;
    let h = '';
    if (p.estado === 'envivo') h += marcadorVivo(p, true);
    else {
      const cuando = [fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' · ');
      h += `<div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${esc(nombreEq(p.local))}</b></div>
        <div class="goles" ${f === 'ajedrez' ? 'style="font-size:52px"' : ''}>${p.estado === 'pendiente' ? '<i>vs</i>' : f === 'ajedrez' ? V.resultadoAjedrez(p) : m[p.local] + '<i>:</i>' + m[p.visita]}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b></div></div>
        ${f === 'ajedrez' ? '<div class="reloj"><span class="per">Blancas · Negras</span></div>' : ''}
        ${p.penales && p.desempate ? `<div class="reloj"><span class="per">Pasa ${esc(nombreEq(T.ganador(p, t)))} por desempate</span></div>` : p.penales ? `<div class="reloj"><span class="per">Penales ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : ''}
        ${f === 'voleibol' && p.estado === 'finalizado' ? `<div class="reloj"><span class="per">${esc(V.detalleSets(t, p))}</span></div>` : ''}
        <div class="reloj"><span class="per">${p.estado === 'finalizado' ? 'Final' : 'Por jugar'}${cuando ? ' · ' + esc(cuando) : ''}</span></div></div>`;
    }
    if (p.estado === 'pendiente') {
      const susp = T.suspendidosPara(t, p);
      if (susp.length) h += `<div class="tarjeta"><h2>Suspendidos</h2>${susp.map(s => `<div style="display:flex;gap:8px;align-items:center;padding:4px 0">${escudo(s.equipo.id, 20)}<b style="flex:1">${esc(s.jugador.nombre)}</b><span class="etq">${esc(s.motivo)}</span></div>`).join('')}</div>`;
    } else if (f === 'ajedrez') {
      if (p.wo) h += '<p class="nota" style="text-align:center">Uno de los jugadores no se presentó.</p>';
    } else {
      if (p.mvp) h += `<div class="tarjeta" style="display:flex;gap:10px;align-items:center"><span class="etq na">Figura</span><b>${esc(nombreJug(p.mvp))}</b></div>`;
      const ft = f === 'tejo' ? [T.figurasTejo(p.local, [p]), T.figurasTejo(p.visita, [p])] : null;
      h += `<div class="tabla-wrap" style="margin-bottom:12px"><table class="t"><tbody>${ft ? fila('Moñonas', ft[0].monona, ft[1].monona) + fila('Embocinadas', ft[0].embocinada, ft[1].embocinada) + fila('Mechas', ft[0].mecha, ft[1].mecha) + fila('Manos', ft[0].mano, ft[1].mano) : ''}${f !== 'voleibol' && f !== 'tejo' ? fila('Faltas', a.f, b.f) : ''}${f !== 'baloncesto' && f !== 'tejo' ? fila('Amarillas', a.a, b.a) + fila('Rojas', a.r, b.r) : ''}${f !== 'tejo' && (f !== 'voleibol' || t.config.tmPorSet > 0) ? fila('Tiempos muertos', a.tm, b.tm) : ''}</tbody></table></div>
        <div class="seccion">Jugadas</div><div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p)}</div>`;
    }
    $view.innerHTML = h;
  }

  // ---------- Tablas ----------
  function vistaTablas() {
    cabecera('Tablas', t.nombre);
    const subs = V.subtablas(t);
    if (!subs[nav.subTabla]) nav.subTabla = 'posiciones';
    const sub = nav.subTabla;
    $view.innerHTML = `<div class="subtabs">${Object.keys(subs).map(k => `<button class="chip ${k === sub ? 'on' : ''}" data-sub="${k}">${subs[k]}</button>`).join('')}</div>` + V.tablasHTML(ctx(), sub);
    $$('[data-sub]').forEach(b => { b.onclick = () => { nav.subTabla = b.dataset.sub; render(); }; });
    enlazarVer();
  }

  // ---------- Equipos ----------
  function vistaEquipos() {
    cabecera(DP.etiquetas(t).Varios, t.nombre);
    $view.innerHTML = t.equipos.length ? `<div class="lista-eq">${t.equipos.map(e => `<button class="eq-fila" data-eqv="${esc(e.id)}">${escudo(e.id, 40)}<div class="nom"><b>${esc(e.nombre)}</b><span>${(e.jugadores || []).length} jugadores</span></div>${ICO.chev}</button>`).join('')}</div>`
      : '<div class="vacio-msg"><strong>Aún no hay equipos</strong></div>';
    enlazarVer();
  }

  function vistaEquipo(id) {
    const e = equipo(id);
    if (!e) { nav.pila.pop(); render(); return; }
    cabecera(e.nombre, 'Equipo');
    const f = T.tabla(t, e.grupo && t.config.formato === 'grupos' ? e.grupo : null).find(x => x.eq === id);
    const fm = fam();
    const cols = fm === 'baloncesto' ? [['Pts', 'puntos'], ['Faltas', 'faltas']] : fm === 'voleibol' ? [['Figura', 'mvp']] : fm === 'tejo' ? [['Pts', 'puntos'], ['Moñ.', 'monona'], ['Emb.', 'embocinada'], ['Mech.', 'mecha']] : fm === 'ajedrez' ? [] : [['Goles', 'goles'], ['Asist.', 'asistencias']];
    const tarj = fm === 'goles' || fm === 'voleibol';
    const indiv = DP.etiquetas(t).modo === 'jugador';
    const js = T.estadisticasJugadores(t);
    const susp = T.suspensiones(t);
    const ps = ordenados().filter(p => p.local === id || p.visita === id);
    const jug = (e.jugadores || []).slice().sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
    $view.innerHTML = `
      <div class="tarjeta" style="display:flex;gap:14px;align-items:center">${escudo(id, 70)}<div><h2 style="margin:0">${esc(e.nombre)}</h2>
        <p class="nota" style="margin:4px 0 0">${esc(DP.deporte(t.deporte).nombre)}${e.grupo && t.config.formato === 'grupos' ? ' · Grupo ' + esc(e.grupo) : ''}</p>
        ${f && (f.pj || f.bye) ? `<p class="nota" style="margin:2px 0 0">${f.pos}.º · ${V.num(f.pts)} pts · ${f.pg} G${fm === 'goles' || fm === 'ajedrez' ? ', ' + f.pe + (fm === 'ajedrez' ? ' T' : ' E') : ''}, ${f.pp} P</p>` : ''}</div></div>
      ${indiv && jug.length ? `<button class="btn naranja ancho" data-jug="${esc(jug[0].id)}">Ver su tarjeta</button>` : `
      <div class="seccion">${DP.etiquetas(t).modo === 'pareja' ? 'Integrantes' : 'Plantilla'}</div>
      <div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Jugador</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}${tarj ? '<th><span class="tarj a"></span></th><th><span class="tarj r"></span></th>' : ''}</tr></thead><tbody>
        ${jug.map(j => { const s = js[j.id] || {}; return `<tr class="fila-jug" data-jug="${esc(j.id)}"><td class="pos">${j.numero == null ? '' : esc(j.numero)}</td><td class="izq"><span class="avatar" data-av="${esc(j.id)}">${fotoSrc(j.id) ? `<img src="${esc(fotoSrc(j.id))}" alt="">` : ''}</span>${esc(j.nombre)}${j.arquero && fm === 'goles' ? ' <span class="etq az">Arquero</span>' : ''}${susp[j.id] && susp[j.id].pendientes > 0 ? ' <span class="etq">Suspendido</span>' : ''}</td>${cols.map((c, i) => `<td class="${i ? '' : 'pts'}">${s[c[1]] || 0}</td>`).join('')}${tarj ? `<td>${s.amarillas || 0}</td><td>${s.rojas || 0}</td>` : ''}</tr>`; }).join('') || '<tr><td colspan="6">Sin jugadores inscritos.</td></tr>'}
      </tbody></table></div>
      ${jug.length ? '<p class="nota">Toca un jugador para ver su tarjeta, sus logros y sus partidos.</p>' : ''}`}
      ${ps.length ? '<div class="seccion">Partidos</div>' + ps.map(tarjetaPartido).join('') : ''}`;
    enlazarVer();
    $$('[data-jug]').forEach(r => { r.onclick = () => abrir({ tipo: 'jugador', id: r.dataset.jug }); });
    cargarFotos(jug).then((nuevas) => {
      if (!nuevas) return;
      $$('[data-av]').forEach(a => { const s = fotoSrc(a.dataset.av); if (s && !a.firstChild) a.innerHTML = `<img src="${esc(s)}" alt="">`; });
    });
  }

  // ---------- Fotos y tarjeta del jugador ----------
  function fotoSrc(jid) {
    const b = T.buscarJugador(t, jid);
    const f = fotos[jid];
    return b && b.jugador.conFoto && f && f.h === b.jugador.conFoto ? f.src : null;
  }

  async function cargarFotos(jugadores) {
    const faltan = jugadores.filter(j => j.conFoto && !(fotos[j.id] && fotos[j.id].h === j.conFoto)).map(j => j.id);
    if (!faltan.length || !codigo) return false;
    const cod = codigo;
    try {
      const r = await Nube.fotos(cod, faltan.slice(0, 100));
      if (cod !== codigo) return false;
      for (const id of faltan) {
        const b = T.buscarJugador(t, id);
        if (r && typeof r[id] === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(r[id]) && b) fotos[id] = { h: b.jugador.conFoto, src: r[id] };
      }
      return true;
    } catch (e) { return false; }
  }

  function srcEscudo(eid) {
    const e = equipo(eid);
    if (!e || !e.escudo) return null;
    if (e.escudo.tipo === 'img' && e.escudo.ref) return escudos[eid] || null;
    if (e.escudo.tipo === 'img') return null;
    if (e.escudo.tipo === 'gen') return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ES.svg(e.escudo, 100));
    return null;
  }

  async function vistaJugador(jid) {
    const info = TJ.datos(t, jid);
    if (!info) { nav.pila.pop(); render(); return; }
    cabecera(info.jugador.nombre, info.equipo.nombre);
    const clave = jid + '|' + JSON.stringify([info.valoracion, info.atributos, info.jugador.numero, info.jugador.nombre, info.jugador.conFoto || '', t.firmaEscudos || '', info.posicion]);
    $view.innerHTML = TJ.perfilHTML(ctx(), info, cacheTarjetas[clave] || '') + `<button class="btn naranja ancho" id="tjShare" style="margin-top:12px">${ICO.compartir} Compartir tarjeta</button>`;
    $('#tjShare').onclick = () => compartirTarjeta(info, clave);
    if (cacheTarjetas[clave]) return;
    await cargarFotos([info.jugador]);
    const src = await TJ.imagen(info, { foto: fotoSrc(jid), escudoSrc: srcEscudo(info.equipo.id), tam: 600 });
    cacheTarjetas[clave] = src;
    const arriba = nav.pila[nav.pila.length - 1];
    if (!arriba || arriba.tipo !== 'jugador' || arriba.id !== jid) return;
    const im = $('#tarjetaImg'); if (im) im.src = src;
  }

  async function compartirTarjeta(info, clave) {
    const src = cacheTarjetas[clave];
    if (!src) { toast('La tarjeta aún se está dibujando.'); return; }
    const archivo = ('tarjeta-' + info.jugador.nombre).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.png';
    if (FS && Share) {
      try {
        const w = await FS.writeFile({ path: archivo, data: src.split(',')[1], directory: 'CACHE' });
        await Share.share({ title: 'Tarjeta de ' + info.jugador.nombre, url: w.uri, dialogTitle: 'Compartir' });
      } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast('No se pudo compartir la imagen.'); }
      return;
    }
    try {
      const bin = atob(src.split(',')[1]), n = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) n[i] = bin.charCodeAt(i);
      const blob = new Blob([n], { type: 'image/png' });
      const file = new File([blob], archivo, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Tarjeta de ' + info.jugador.nombre }); return; }
    } catch (e) { if (/abort/i.test(String(e && e.name))) return; }
    const a = document.createElement('a'); a.href = src; a.download = archivo; document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Arranque ----------
  if (AppP) AppP.addListener('backButton', () => { if (!atras()) AppP.exitApp(); });
  setInterval(pintarEstado, 5000);

  const desdeEnlace = Nube.normalizarCodigo((location.hash || '').slice(1));
  const ultimo = leerLS('pitazo_monitor_ultimo', null);
  if (desdeEnlace) seguir(desdeEnlace);
  else if (ultimo) seguir(ultimo);
  else render();
  window.addEventListener('hashchange', () => { const c = Nube.normalizarCodigo((location.hash || '').slice(1)); if (c && c !== codigo) seguir(c); });
})();
