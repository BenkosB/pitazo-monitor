/* Pitazo Monitor — sigue en vivo un torneo publicado desde Pitazo (solo lectura).
   Funciona igual como página web y como app Android. */
(function () {
  'use strict';

  const T = window.Torneo, ES = window.Escudos, Nube = window.Nube;
  const Cap = window.Capacitor;
  const nativo = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const AppP = nativo && Cap.Plugins ? Cap.Plugins.App : null;
  const Share = nativo && Cap.Plugins ? Cap.Plugins.Share : null;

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
  const PER = { 1: '1T', 2: '2T', 3: 'PR1', 4: 'PR2' };
  const FASE = { liga: 'Todos contra todos', semi: 'Semifinal', tercero: 'Tercer puesto', final: 'Final' };
  const RANGO = { liga: 0, semi: 1, tercero: 2, final: 3 };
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
  function fechaTxt(f) {
    if (!f || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(f)) return '';
    const d = new Date(f.length === 10 ? f + 'T00:00' : f);
    if (isNaN(d)) return '';
    const dia = d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
    return f.length === 10 ? dia : dia + ' ' + d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }
  function ordenados() {
    const idx = new Map(t.partidos.map((p, i) => [p, i]));
    return t.partidos.slice().sort((a, b) =>
      (RANGO[a.fase] - RANGO[b.fase]) || (a.jornada - b.jornada) ||
      ((a.fecha && b.fecha) ? (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0) : 0) || (idx.get(a) - idx.get(b)));
  }

  // Reloj en vivo: segundos jugados en el tiempo actual, sin depender de la hora de los celulares.
  function transcurrido(p) {
    const r = p.reloj || {};
    const dur = T.duracionTiempo(t.config, r.tiempo || 1);
    let s = typeof r.alPublicar === 'number' ? r.alPublicar : (r.transcurrido || 0);
    if (r.corriendo && ref) s += (ref.ahora - ref.actualizado) / 1000 + (Date.now() - ref.local) / 1000;
    return Math.min(Math.max(0, s), dur);
  }
  function segundosDesdePublicacion() {
    return ref ? (ref.ahora - ref.actualizado) / 1000 + (Date.now() - ref.local) / 1000 : 0;
  }

  // ---------- Conexión ----------
  // Los datos llegan del servidor: se fuerzan números donde se esperan números.
  function limpiar(d) {
    const num = (v, def) => { const n = Number(v); return isFinite(n) ? n : def; };
    if (!d || typeof d !== 'object') throw new Error('Datos del torneo dañados.');
    const def = T.configDefecto(), c = d.config || {};
    const cfg = {};
    for (const k in def) cfg[k] = typeof def[k] === 'number' ? num(c[k], def[k]) : typeof def[k] === 'boolean' ? !!(k in c ? c[k] : def[k]) : def[k];
    cfg.puntos = { g: num(c.puntos && c.puntos.g, 3), e: num(c.puntos && c.puntos.e, 1), p: num(c.puntos && c.puntos.p, 0) };
    d.config = cfg;
    d.nombre = String(d.nombre || 'Torneo');
    d.equipos = Array.isArray(d.equipos) ? d.equipos.filter(e => e && typeof e.id === 'string') : [];
    for (const e of d.equipos) { e.nombre = String(e.nombre || ''); e.jugadores = Array.isArray(e.jugadores) ? e.jugadores.filter(j => j && typeof j.id === 'string') : []; for (const j of e.jugadores) { j.nombre = String(j.nombre || ''); j.numero = j.numero == null || j.numero === '' ? null : num(j.numero, null); } }
    d.partidos = Array.isArray(d.partidos) ? d.partidos.filter(p => p && typeof p.id === 'string' && RANGO[p.fase] !== undefined) : [];
    d.partidos.forEach(p => { if (!p.estado) p.estado = 'pendiente'; });
    for (const p of d.partidos) {
      p.jornada = Math.round(num(p.jornada, 1));
      p.eventos = Array.isArray(p.eventos) ? p.eventos.filter(e => e && typeof e === 'object') : [];
      for (const e of p.eventos) { e.tiempo = num(e.tiempo, 1); e.seg = num(e.seg, 0); e.abs = num(e.abs, 0); e.ts = num(e.ts, 0); }
      p.reloj = p.reloj && typeof p.reloj === 'object' ? p.reloj : { tiempo: 1, transcurrido: 0 };
      p.reloj.tiempo = Math.round(num(p.reloj.tiempo, 1));
      if (p.penales) { const q = {}; q[p.local] = num(p.penales[p.local], 0); q[p.visita] = num(p.penales[p.visita], 0); p.penales = q; }
      if (p.fecha && typeof p.fecha !== 'string') p.fecha = '';
      if (p.lugar) p.lugar = String(p.lugar);
    }
    T.limpiarFaseFinal(d); // semifinales armadas antes de terminar todos contra todos (versiones anteriores)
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
        if (cambio || primera) render();
      }
    } catch (e) {
      error = e.message;
      if (primera && !t) { codigo = null; render(); toast(e.message); return; }
    }
    pintarEstado();
    programar();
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
    codigo = n; t = null; version = 0; escudos = {}; firmaLocal = null; error = '';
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
    if (!t) { cabecera('Pitazo Monitor', 'Torneos de fútbol sala en vivo'); vistaCodigo(); pintarEstado(); return; }
    const arriba = nav.pila[nav.pila.length - 1];
    if (arriba && arriba.tipo === 'partido') vistaPartido(arriba.id);
    else if (arriba && arriba.tipo === 'equipo') vistaEquipo(arriba.id);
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
      el.textContent = fmt(T.duracionTiempo(t.config, p.reloj.tiempo) - transcurrido(p));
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
    const m = T.marcador(p);
    const n = (eq) => T.faltasAcumuladas(p, eq, p.reloj.tiempo);
    const lim = t.config.faltasSinCastigo;
    const fal = (eq) => {
      const k = n(eq);
      return `<div class="f"><small>Faltas</small><div class="puntos">${Array.from({ length: lim }, (_, i) => `<i class="${i < k ? (k >= lim ? 'limite' : 'on') : ''}"></i>`).join('')}</div><b style="font-family:var(--disp);font-size:20px;color:#fff">${k}</b>${k > lim ? ' <span class="dp">Tiro libre sin barrera</span>' : ''}</div>`;
    };
    const dur = T.duracionTiempo(t.config, p.reloj.tiempo);
    const pen = p.penales ? `<div class="reloj"><span class="per">PENALES ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : '';
    return `<div class="marcador ${grande ? '' : 'chico'}" ${grande ? '' : `data-ver="${esc(p.id)}"`}>
      <div class="vivo-etq">● En vivo · ${esc(p.fase === 'liga' ? 'Jornada ' + p.jornada : FASE[p.fase])}</div>
      <div class="equipos"><div class="eqm">${escudo(p.local, grande ? 54 : 40)}<b>${esc(nombreEq(p.local))}</b></div>
      <div class="goles">${m[p.local]}<i>:</i>${m[p.visita]}</div>
      <div class="eqm">${escudo(p.visita, grande ? 54 : 40)}<b>${esc(nombreEq(p.visita))}</b></div></div>
      ${pen || `<div class="reloj"><div><div class="t ${p.reloj.corriendo ? '' : 'parado'}" data-reloj="${esc(p.id)}">${fmt(dur - transcurrido(p))}</div><div style="text-align:center;margin-top:4px"><span class="per">${PER[p.reloj.tiempo] || ''}${p.reloj.corriendo ? '' : ' · pausa'}</span></div></div></div>`}
      <div data-infer="${esc(p.id)}">${infer(p)}</div>
      ${grande ? `<div class="faltas">${fal(p.local)}${fal(p.visita)}</div>` : ''}</div>`;
  }

  function tarjetaPartido(p) {
    const m = T.marcador(p);
    const g = T.ganador(p);
    const res = p.estado === 'pendiente' ? 'vs' : `${m[p.local]} - ${m[p.visita]}`;
    const est = p.estado === 'envivo' ? '● En vivo' : p.estado === 'finalizado' ? 'Final' : (p.fase === 'liga' ? 'Jornada ' + p.jornada : FASE[p.fase]);
    const pen = p.penales ? `<div class="pen">Penales ${p.penales[p.local]}-${p.penales[p.visita]}</div>` : '';
    const cuando = [fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' · ');
    return `<button class="partido ${p.estado === 'envivo' ? 'vivo' : ''}" data-ver="${esc(p.id)}">
      <div class="lado ${g === p.local ? 'gana' : ''}">${escudo(p.local, 30)}<b>${esc(nombreEq(p.local))}</b></div>
      <div class="centro"><div class="res">${res}</div><div class="estado">${esc(est)}</div>${pen}</div>
      <div class="lado der ${g === p.visita ? 'gana' : ''}">${escudo(p.visita, 30)}<b>${esc(nombreEq(p.visita))}</b></div>${cuando ? `<div class="cuando">${esc(cuando)}</div>` : ''}</button>`;
  }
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
    for (const p of t.partidos) { const m = T.marcador(p); goles += m[p.local] + m[p.visita]; }
    let h = '';
    if (camp) h += `<div class="campeon">${escudo(camp, 90)}<div class="etq na" style="margin-top:10px">Campeón</div><h2>${esc(nombreEq(camp))}</h2></div>`;
    h += vivos.map(p => marcadorVivo(p, false)).join('');
    h += `<div class="portada"><h2>${esc(t.nombre)}</h2><p>${esc(faseActual())}</p>
      <div class="cifras"><div><b>${t.equipos.length}</b><span>equipos</span></div>
      <div><b>${t.partidos.filter(p => p.estado === 'finalizado').length}/${t.partidos.length}</b><span>partidos</span></div>
      <div><b>${goles}</b><span>goles</span></div></div></div>`;
    if (prox.length) h += `<div class="seccion">Próximos partidos</div>` + prox.map(tarjetaPartido).join('');
    if (ult.length) h += `<div class="seccion">Últimos resultados</div>` + ult.map(tarjetaPartido).join('');
    if (t.partidos.some(p => p.fase === 'liga')) {
      const tb = T.tabla(t).slice(0, 4);
      h += `<div class="seccion">Arriba en la tabla</div><div class="tabla-wrap"><table class="t"><tbody>` +
        tb.map(f => `<tr><td class="pos">${f.pos}</td><td class="izq"><div class="eqc">${escudo(f.eq, 22)}<span>${esc(nombreEq(f.eq))}</span></div></td><td>${f.pj} PJ</td><td class="pts">${f.pts}</td></tr>`).join('') + '</tbody></table></div>';
      const js = Object.values(T.estadisticasJugadores(t)).filter(s => s.goles > 0).sort((a, b) => b.goles - a.goles);
      if (js.length) h += `<div class="tarjeta" style="margin-top:12px;display:flex;gap:12px;align-items:center">${escudo(js[0].eq, 40)}<div style="flex:1"><div class="paso-t">Goleador</div><b>${esc(nombreJug(js[0].id))}</b><div class="nota" style="margin:0">${esc(nombreEq(js[0].eq))}</div></div><div class="goles" style="font-size:48px;color:var(--naranja);text-shadow:none">${js[0].goles}</div></div>`;
    } else if (!t.partidos.length) h += '<div class="vacio-msg"><strong>Aún no hay calendario</strong>El organizador todavía no ha programado los partidos.</div>';
    $view.innerHTML = h;
    enlazarVer();
  }

  // ---------- Partidos ----------
  function vistaPartidos() {
    cabecera('Partidos', t.nombre);
    const ord = ordenados();
    let h = '';
    for (const fase of ['final', 'tercero', 'semi']) {
      const ps = ord.filter(p => p.fase === fase);
      if (ps.length) h += `<div class="seccion">${FASE[fase]}</div>` + ps.map(tarjetaPartido).join('');
    }
    const jornadas = [...new Set(ord.filter(p => p.fase === 'liga').map(p => p.jornada))].sort((a, b) => a - b);
    for (const j of jornadas) {
      const ps = ord.filter(p => p.fase === 'liga' && p.jornada === j);
      const juegan = new Set(); ps.forEach(p => { juegan.add(p.local); juegan.add(p.visita); });
      const descansa = t.equipos.filter(e => !juegan.has(e.id));
      h += `<div class="seccion">Jornada ${j}</div>` + ps.map(tarjetaPartido).join('') +
        (descansa.length ? `<p class="nota" style="margin:-2px 4px 8px">Descansa: ${descansa.map(e => esc(e.nombre)).join(', ')}</p>` : '');
    }
    $view.innerHTML = h || '<div class="vacio-msg"><strong>Aún no hay calendario</strong>El organizador todavía no ha programado los partidos.</div>';
    enlazarVer();
  }

  function iconoEv(e) {
    if (e.tipo === 'gol' || e.tipo === 'autogol') return ICO.balon;
    if (e.tipo === 'amarilla') return '<span class="tarj a"></span>';
    if (e.tipo === 'roja') return '<span class="tarj r"></span>';
    if (e.tipo === 'tiempomuerto') return ICO.reloj;
    if (e.tipo === 'cambioarquero') return ICO.guante;
    return '<b style="font-family:var(--disp)">F</b>';
  }
  function textoEv(e) {
    const MOD = { penal: 'de penal', doblepenal: 'de doble penal', tirolibre: 'de tiro libre' };
    switch (e.tipo) {
      case 'gol': return `<b>Gol</b> ${e.rapido ? '' : esc(nombreJug(e.jugador))} ${e.modo && MOD[e.modo] ? MOD[e.modo] : ''}${e.asistencia ? `<small>Asistencia: ${esc(nombreJug(e.asistencia))}</small>` : ''}`;
      case 'autogol': return `<b>Autogol</b> ${esc(nombreJug(e.jugador))}`;
      case 'falta': return `Falta ${e.jugador ? esc(nombreJug(e.jugador)) : ''}`;
      case 'amarilla': return `Amarilla ${esc(nombreJug(e.jugador))}`;
      case 'roja': return `<b>Roja</b> ${esc(nombreJug(e.jugador))}${e.motivo === 'dobleamarilla' ? '<small>Doble amarilla</small>' : ''}`;
      case 'tiempomuerto': return 'Tiempo muerto';
      case 'cambioarquero': return `Arquero: ${esc(nombreJug(e.jugador))}`;
      default: return esc(e.tipo);
    }
  }
  function lineaTiempo(p) {
    const ev = p.eventos.slice().sort((a, b) => ((b.abs || 0) - (a.abs || 0)) || ((b.ts || 0) - (a.ts || 0)));
    if (!ev.length) return '<p class="nota" style="padding:10px 0">Aún no hay jugadas registradas.</p>';
    return `<ul class="linea-t">${ev.map(e => `<li class="${e.equipo === p.visita ? 'der' : ''}">
      <span class="min">${e.rapido ? '' : (PER[e.tiempo] || '') + ' ' + fmt(e.seg)}</span><span class="ico">${iconoEv(e)}</span>
      <span class="txt">${textoEv(e)}<small>${esc(nombreEq(e.equipo))}</small></span>${escudo(e.equipo, 18)}</li>`).join('')}</ul>`;
  }

  function vistaPartido(id) {
    const p = t.partidos.find(x => x.id === id);
    if (!p) { nav.pila.pop(); render(); return; }
    cabecera(p.fase === 'liga' ? 'Jornada ' + p.jornada : FASE[p.fase], nombreEq(p.local) + ' vs ' + nombreEq(p.visita));
    const m = T.marcador(p);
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
        <div class="goles">${p.estado === 'pendiente' ? '<i>vs</i>' : m[p.local] + '<i>:</i>' + m[p.visita]}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b></div></div>
        ${p.penales ? `<div class="reloj"><span class="per">Penales ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : ''}
        <div class="reloj"><span class="per">${p.estado === 'finalizado' ? 'Final' : 'Por jugar'}${cuando ? ' · ' + esc(cuando) : ''}</span></div></div>`;
    }
    if (p.estado === 'pendiente') {
      const susp = T.suspendidosPara(t, p);
      if (susp.length) h += `<div class="tarjeta"><h2>Suspendidos</h2>${susp.map(s => `<div style="display:flex;gap:8px;align-items:center;padding:4px 0">${escudo(s.equipo.id, 20)}<b style="flex:1">${esc(s.jugador.nombre)}</b><span class="etq">${esc(s.motivo)}</span></div>`).join('')}</div>`;
    } else {
      if (p.mvp) h += `<div class="tarjeta" style="display:flex;gap:10px;align-items:center"><span class="etq na">Figura</span><b>${esc(nombreJug(p.mvp))}</b></div>`;
      h += `<div class="tabla-wrap" style="margin-bottom:12px"><table class="t"><tbody>${fila('Faltas', a.f, b.f)}${fila('Amarillas', a.a, b.a)}${fila('Rojas', a.r, b.r)}${fila('Tiempos muertos', a.tm, b.tm)}</tbody></table></div>
        <div class="seccion">Jugadas</div><div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p)}</div>`;
    }
    $view.innerHTML = h;
  }

  // ---------- Tablas ----------
  const SUBT = { posiciones: 'Posiciones', goleadores: 'Goleadores', asistencias: 'Asistencias', arqueros: 'Arqueros', disciplina: 'Disciplina', figuras: 'Figuras', equipos: 'Equipos' };
  function vistaTablas() {
    cabecera('Tablas', t.nombre);
    const sub = nav.subTabla;
    let h = `<div class="subtabs">${Object.keys(SUBT).map(k => `<button class="chip ${k === sub ? 'on' : ''}" data-sub="${k}">${SUBT[k]}</button>`).join('')}</div>`;
    const js = Object.values(T.estadisticasJugadores(t));
    const nombreCol = (s) => `<td class="izq"><div class="eqc">${escudo(s.eq, 20)}<span>${esc(nombreJug(s.id))}</span></div></td>`;
    const ranking = (lista, campo, cols) => {
      if (!lista.length) return '<div class="vacio-msg">Todavía no hay datos.</div>';
      let pos = 0, prev = null;
      return `<div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Jugador</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>` +
        lista.map((s, i) => { if (s[campo] !== prev) { pos = i + 1; prev = s[campo]; } return `<tr><td class="pos">${pos}</td>${nombreCol(s)}${cols.map(c => `<td class="${c[2] || ''}">${c[1](s)}</td>`).join('')}</tr>`; }).join('') + '</tbody></table></div>';
    };
    if (sub === 'posiciones') {
      const tb = T.tabla(t), n = t.config.clasifican, terminada = T.ligaTerminada(t);
      h += `<div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th><th>Últimos</th></tr></thead><tbody>` +
        tb.map(f => `<tr class="${f.pos <= n ? 'clasif' : 'fuera'} ${f.pos === n && tb.length > n ? 'corte' : ''}"><td class="pos">${f.pos}</td><td class="izq"><div class="eqc">${escudo(f.eq, 22)}<span>${esc(nombreEq(f.eq))}</span></div></td>
          <td>${f.pj}</td><td>${f.pg}</td><td>${f.pe}</td><td>${f.pp}</td><td>${f.gf}</td><td>${f.gc}</td><td>${f.dg > 0 ? '+' : ''}${f.dg}</td><td class="pts">${f.pts}</td>
          <td><div class="forma">${f.forma.map(x => `<i class="${x}"></i>`).join('')}</div></td></tr>`).join('') + `</tbody></table></div>
        <div class="leyenda"><span>Los ${n} primeros ${terminada ? 'pasaron' : 'pasan'} a semifinal${tb.length > n ? `; ${terminada ? 'quedaron' : 'quedan'} eliminados los demás` : ''}</span></div>
        <p class="nota">Puntos: ganar ${t.config.puntos.g}, empatar ${t.config.puntos.e}. Desempate: diferencia de gol, goles a favor, resultado entre ellos y juego limpio.</p>`;
    } else if (sub === 'goleadores') {
      h += ranking(js.filter(s => s.goles > 0).sort((a, b) => b.goles - a.goles || a.penales - b.penales), 'goles', [['Goles', s => s.goles, 'pts'], ['Pen.', s => s.penales + s.dobles]]);
    } else if (sub === 'asistencias') {
      h += ranking(js.filter(s => s.asistencias > 0).sort((a, b) => b.asistencias - a.asistencias), 'asistencias', [['Asist.', s => s.asistencias, 'pts'], ['Goles', s => s.goles]]);
    } else if (sub === 'arqueros') {
      const l = js.filter(s => s.pjArquero > 0).map(s => Object.assign({ prom: s.recibidos / s.pjArquero }, s)).sort((a, b) => a.recibidos - b.recibidos || b.pjArquero - a.pjArquero || b.invictas - a.invictas);
      h += ranking(l, 'recibidos', [['PJ', s => s.pjArquero], ['GC', s => s.recibidos, 'pts'], ['Prom.', s => s.prom.toFixed(1)], ['Invicto', s => s.invictas]]);
      h += '<p class="nota">Valla menos vencida: primero el arquero al que menos goles le han hecho.</p>';
    } else if (sub === 'disciplina') {
      const susp = T.suspensiones(t);
      const l = js.filter(s => s.amarillas || s.rojas || s.faltas).map(s => Object.assign({ fpj: s.rojas * 3 + s.amarillas }, s)).sort((a, b) => b.fpj - a.fpj || b.faltas - a.faltas);
      h += ranking(l, 'fpj', [['<span class="tarj a"></span>', s => s.amarillas], ['<span class="tarj r"></span>', s => s.rojas], ['Faltas', s => s.faltas], ['', s => susp[s.id] && susp[s.id].pendientes > 0 ? '<span class="etq">Suspendido</span>' : '']]);
      h += `<p class="nota">Suspensión: roja = ${t.config.fechasRoja} fecha; cada ${t.config.amarillasSuspension} amarillas = 1 fecha.</p>`;
    } else if (sub === 'figuras') {
      h += ranking(js.filter(s => s.mvp > 0).sort((a, b) => b.mvp - a.mvp), 'mvp', [['Figura', s => s.mvp, 'pts'], ['Goles', s => s.goles]]);
    } else if (sub === 'equipos') {
      const se = T.estadisticasEquipos(t);
      const l = t.equipos.map(e => se[e.id]).filter(Boolean).sort((a, b) => b.gf - a.gf);
      h += `<div class="tabla-wrap"><table class="t"><thead><tr><th class="izq">Equipo</th><th>PJ</th><th>GF</th><th>1T</th><th>2T</th><th>GC</th><th>Faltas</th><th>Invicto</th></tr></thead><tbody>` +
        l.map(s => `<tr><td class="izq"><div class="eqc">${escudo(s.eq, 20)}<span>${esc(nombreEq(s.eq))}</span></div></td><td>${s.pj}</td><td class="pts">${s.gf}</td><td>${s.gf1}</td><td>${s.gf2}</td><td>${s.gc}</td><td>${s.faltas}</td><td>${s.invicto}</td></tr>`).join('') + '</tbody></table></div>';
    }
    $view.innerHTML = h;
    $$('[data-sub]').forEach(b => { b.onclick = () => { nav.subTabla = b.dataset.sub; render(); }; });
  }

  // ---------- Equipos ----------
  function vistaEquipos() {
    cabecera('Equipos', t.nombre);
    $view.innerHTML = t.equipos.length ? `<div class="lista-eq">${t.equipos.map(e => `<button class="eq-fila" data-eqv="${esc(e.id)}">${escudo(e.id, 40)}<div class="nom"><b>${esc(e.nombre)}</b><span>${(e.jugadores || []).length} jugadores</span></div>${ICO.chev}</button>`).join('')}</div>`
      : '<div class="vacio-msg"><strong>Aún no hay equipos</strong></div>';
    enlazarVer();
  }

  function vistaEquipo(id) {
    const e = equipo(id);
    if (!e) { nav.pila.pop(); render(); return; }
    cabecera(e.nombre, 'Equipo');
    const f = T.tabla(t).find(x => x.eq === id);
    const js = T.estadisticasJugadores(t);
    const susp = T.suspensiones(t);
    const ps = ordenados().filter(p => p.local === id || p.visita === id);
    const jug = (e.jugadores || []).slice().sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
    $view.innerHTML = `
      <div class="tarjeta" style="display:flex;gap:14px;align-items:center">${escudo(id, 70)}<div><h2 style="margin:0">${esc(e.nombre)}</h2>
        ${f ? `<p class="nota" style="margin:4px 0 0">${f.pos}.º · ${f.pts} pts · ${f.pg} G, ${f.pe} E, ${f.pp} P · DG ${f.dg > 0 ? '+' : ''}${f.dg}</p>` : ''}</div></div>
      <div class="seccion">Plantilla</div>
      <div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Jugador</th><th>Goles</th><th>Asist.</th><th><span class="tarj a"></span></th><th><span class="tarj r"></span></th></tr></thead><tbody>
        ${jug.map(j => { const s = js[j.id] || {}; return `<tr><td class="pos">${j.numero == null ? '' : esc(j.numero)}</td><td class="izq">${esc(j.nombre)}${j.arquero ? ' <span class="etq az">Arquero</span>' : ''}${susp[j.id] && susp[j.id].pendientes > 0 ? ' <span class="etq">Suspendido</span>' : ''}</td><td class="pts">${s.goles || 0}</td><td>${s.asistencias || 0}</td><td>${s.amarillas || 0}</td><td>${s.rojas || 0}</td></tr>`; }).join('') || '<tr><td colspan="6">Sin jugadores inscritos.</td></tr>'}
      </tbody></table></div>
      ${ps.length ? '<div class="seccion">Partidos</div>' + ps.map(tarjetaPartido).join('') : ''}`;
    enlazarVer();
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
