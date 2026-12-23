/* Pitazo Monitor — sigue en vivo un torneo publicado desde Pitazo (solo lectura).
   Funciona igual como página web y como app Android. */
(function () {
  'use strict';

  const T = window.Torneo, ES = window.Escudos, Nube = window.Nube, V = window.Vistas, DP = window.Deportes, TJ = window.Tarjeta, Envivo = window.Envivo, QR = window.qrcode;
  const Cap = window.Capacitor;
  const nativo = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const VERSION = '3.4.1';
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
    compartir: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    vivo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>',
    noticia: '<svg viewBox="0 0 24 24"><path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/></svg>',
    campana: '<svg viewBox="0 0 24 24"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg>',
    mas: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    listo: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
    abrir: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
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
      p.transmision = limpiarTransmision(p.transmision); if (!p.transmision) delete p.transmision;
    }
    d.transmision = limpiarTransmision(d.transmision); if (!d.transmision) delete d.transmision;
    d.noticias = (Array.isArray(d.noticias) ? d.noticias : []).filter(n => n && typeof n.id === 'string' && typeof n.titulo === 'string')
      .map(n => ({ id: n.id, titulo: n.titulo.slice(0, 200), texto: String(n.texto || '').slice(0, 6000), fecha: num(n.fecha, 0), partido: typeof n.partido === 'string' ? n.partido : null, auto: !!n.auto && !n.editada }))
      .sort((a, b) => b.fecha - a.fecha).slice(0, 200);
    d.byes = Array.isArray(d.byes) ? d.byes.filter(b => b && typeof b.equipo === 'string').map(b => ({ ronda: Math.round(num(b.ronda, 1)), equipo: b.equipo })) : [];
    if (d.llave && Array.isArray(d.llave.rondas) && Array.isArray(d.llave.primera)) {
      d.llave = { rondas: d.llave.rondas.filter(r => RANGO[r] !== undefined), primera: d.llave.primera.map(x => Array.isArray(x) ? [typeof x[0] === 'string' ? x[0] : null, typeof x[1] === 'string' ? x[1] : null] : [null, null]) };
    } else delete d.llave;
    T.normalizar(d);
    T.limpiarFaseFinal(d); // fase final armada antes de terminar la liga (versiones anteriores)
    return d;
  }

  function limpiarTransmision(x) {
    if (!x || typeof x !== 'object' || !Envivo) return null;
    const a = Envivo.analizar(x.url);
    return a ? { url: a.url, plataforma: a.plataforma } : null;
  }

  // Equipos y partidos ya recibidos, con su huella, para pedir al servidor solo lo que cambió.
  let piezas = {}, sinCambiosRPC = false;
  function huellas() { const h = {}; for (const id in piezas) h[id] = piezas[id].h; return h; }
  // Arma los datos completos: lo que llega como {igual: true} se toma de lo que ya teníamos.
  function reconstruir(d) {
    const nuevas = {};
    for (const k of ['equipos', 'partidos']) {
      if (!Array.isArray(d[k])) continue;
      for (let i = 0; i < d[k].length; i++) {
        const x = d[k][i];
        if (!x || typeof x.id !== 'string') continue;
        if (x.igual) {
          if (!piezas[x.id]) return false; // falta una pieza: hay que pedir todo
          d[k][i] = JSON.parse(piezas[x.id].e); nuevas[x.id] = piezas[x.id];
        } else {
          const h = x.h; delete x.h;
          if (typeof h === 'string') nuevas[x.id] = { h: h, e: JSON.stringify(x) };
        }
      }
    }
    piezas = nuevas;
    return true;
  }

  function aplicar(r) {
    if (!r || !r.existe) return false;
    ref = { actualizado: Date.parse(r.actualizado), ahora: Date.parse(r.ahora), local: Date.now() };
    if (r.sin_cambios) return true;
    if (r.datos && !reconstruir(r.datos)) return false;
    t = limpiar(r.datos);
    if (r.escudos) { escudos = r.escudos; firmaLocal = t.firmaEscudos || null; }
    version = r.version;
    return true;
  }

  async function consultar(primera) {
    clearTimeout(tPoll);
    if (!codigo) return;
    try {
      if (primera) piezas = {};
      const r = await pedir(primera ? 0 : version, primera || needEscudos());
      if (!r.existe) {
        if (primera) { error = 'No existe un torneo con el código ' + codigo + '.'; olvidar(codigo); codigo = null; t = null; render(); toast(error); return; }
        error = 'El organizador dejó de publicar este torneo.';
      } else {
        const cambio = !r.sin_cambios;
        if (!aplicar(r)) { piezas = {}; aplicar(await pedir(0, true)); } // faltaba una pieza
        error = ''; ultimoOk = Date.now();
        if (needEscudos()) aplicar(await pedir(0, true)); // cambiaron las fotos de escudo
        if (primera && (!deLista || siguiendo(codigo))) recordar(codigo, t.nombre);
        contarVista();
        if (partidoAviso && partidoAviso.c === codigo) {
          const a = partidoAviso; partidoAviso = null;
          if (t.partidos.some(p => p.id === a.partido)) nav.pila = [{ tipo: 'partido', id: a.partido }];
        }
        if (cambio || primera) render();
      }
    } catch (e) {
      error = e.message;
      if (primera && !t) { codigo = null; render(); toast(e.message); return; }
    }
    pintarEstado();
    programar();
  }
  // Pide el torneo por cambios; si el servidor aún no tiene esa función, usa la consulta de siempre.
  async function pedir(ver, conEscudos) {
    if (!sinCambiosRPC && Nube.verCambios) {
      try { return await Nube.verCambios(codigo, ver, conEscudos, huellas()); } catch (e) {
        if (e.status !== 404) throw e;
        sinCambiosRPC = true;
      }
    }
    piezas = {};
    return Nube.ver(codigo, ver, conEscudos);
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
    tPoll = setTimeout(() => consultar(false), vivo ? 5000 : 30000);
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
    escribirLS('pitazo_monitor_codigos', l.slice(0, 20));
  }
  const siguiendo = (c) => leerLS('pitazo_monitor_codigos', []).some(x => x.c === c);
  function olvidar(c) {
    window.Avisos.soltar(c);
    escribirLS('pitazo_monitor_codigos', leerLS('pitazo_monitor_codigos', []).filter(x => x.c !== c));
  }

  let deLista = false; // se abrió desde la lista pública: no se guarda hasta tocar «Seguir»
  function seguir(c, lista) {
    const n = Nube.normalizarCodigo(c);
    if (!n) { toast('El código tiene 6 letras o números, por ejemplo QMB-482.'); return; }
    deLista = !!lista;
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
    if (codigo) { salir(); return true; }
    return false;
  }
  function salir() {
    codigo = null; t = null; clearTimeout(tPoll); nav.tab = 'inicio'; nav.pila = [];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* nada */ }
    render(); $view.scrollTop = 0;
  }
  $back.onclick = atras;
  $$('#tabs button').forEach(b => { b.onclick = () => ir(b.dataset.tab); });

  function cabecera(titulo, sub) {
    $title.textContent = titulo; $sub.textContent = sub || '';
    $back.hidden = nav.pila.length === 0 && !t;
    const claro = document.documentElement.getAttribute('data-tema') === 'claro';
    const bTema = `<button class="icono" id="tema" aria-label="${claro ? 'Usar tema oscuro' : 'Usar tema claro'}">${claro ? ICO_LUNA : ICO_SOL}</button>`;
    $acc.innerHTML = bTema + (t ? `<button class="icono" id="shr" aria-label="Compartir">${ICO.compartir}</button><button class="icono" id="cambiar" aria-label="Ver otros torneos">${ICO.cambiar}</button>` : '');
    $('#tema').onclick = () => { window.Tema.fijar(claro ? 'oscuro' : 'claro'); render(); };
    if ($('#cambiar')) $('#cambiar').onclick = salir;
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
    const arriba = nav.pila[nav.pila.length - 1];
    const tabVivo = $('#tabs [data-tab="envivo"]');
    if (tabVivo) tabVivo.hidden = !(t && transmisiones().length);
    if (nav.tab === 'envivo' && !(t && transmisiones().length)) nav.tab = 'inicio';
    if (!(t && nav.tab === 'envivo' && !arriba)) ocultarEscenario();
    if (arriba && arriba.tipo === 'noticias') { vistaNoticias(); pintarEstado(); return; }
    if (!t) { cabecera('Pitazo Monitor', 'Torneos en vivo'); vistaCodigo(); pintarEstado(); return; }
    if (arriba && arriba.tipo === 'partido') vistaPartido(arriba.id);
    else if (arriba && arriba.tipo === 'equipo') vistaEquipo(arriba.id);
    else if (arriba && arriba.tipo === 'jugador') vistaJugador(arriba.id);
    else if (nav.tab === 'partidos') vistaPartidos();
    else if (nav.tab === 'tabla') vistaTablas();
    else if (nav.tab === 'equipos') vistaEquipos();
    else if (nav.tab === 'envivo') vistaEnVivo();
    else if (nav.tab === 'noticias') vistaNoticias();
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
  const ICO_SOL = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const ICO_LUNA = '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  // Lista de torneos públicos. Se guarda la última para mostrarla de una vez y se refresca cada minuto.
  const dir = { lista: null, error: '', q: '', dep: '', mun: '', hora: 0, pidiendo: false };
  const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function limpiarDir(l) {
    const n = (v) => Math.max(0, Math.round(Number(v)) || 0);
    return (Array.isArray(l) ? l : []).filter(x => x && Nube.normalizarCodigo(x.codigo) && x.nombre).slice(0, 300).map(x => ({ codigo: Nube.normalizarCodigo(x.codigo), nombre: String(x.nombre).slice(0, 80),
      deporte: DP.DEPORTES[x.deporte] ? x.deporte : 'futsal', municipio: String(x.municipio || '').slice(0, 60), equipos: n(x.equipos), partidos: n(x.partidos), jugados: n(x.jugados), vivos: n(x.vivos),
      proximo: /^\d{4}-\d{2}-\d{2}/.test(x.proximo || '') ? x.proximo : '' }));
  }
  async function cargarDir(forzar) {
    if (dir.pidiendo || (!forzar && dir.lista && Date.now() - dir.hora < 60000)) return;
    dir.pidiendo = true;
    try {
      dir.lista = limpiarDir((await Nube.torneosPublicos()).torneos); dir.error = ''; dir.hora = Date.now();
      escribirLS('pitazo_monitor_dir', dir.lista);
    } catch (e) { dir.error = e.message; }
    dir.pidiendo = false;
    if (!codigo && !nav.pila.length) pintarDir();
  }
  setInterval(() => { if (!codigo && !nav.pila.length && !document.hidden) cargarDir(false); }, 30000);

  function filaTorneo(x) {
    const sig = siguiendo(x.codigo), hoy = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
    const est = x.vivos ? `<span class="tp-vivo"><i class="punto-vivo"></i>${x.vivos === 1 ? 'Partido en vivo' : x.vivos + ' partidos en vivo'}</span>`
      : x.partidos && x.jugados === x.partidos ? 'Terminado' : x.proximo && x.proximo.slice(0, 10) >= hoy ? 'Próximo: ' + esc(fechaTxt(x.proximo)) : x.partidos ? x.jugados + ' de ' + x.partidos + ' partidos' : 'Por empezar';
    return `<div class="tarjeta tp"><button class="tp-abrir" data-pub="${esc(x.codigo)}">${DP.icono(x.deporte, 34)}<span class="tp-txt"><b>${esc(x.nombre)}</b>
      <small>${esc([DP.deporte(x.deporte).corto, x.municipio].filter(Boolean).join(' · '))}</small><small>${est}</small></span></button>
      <button class="btn ${sig ? 'claro' : 'naranja'} tp-seg" data-seg="${esc(x.codigo)}" aria-pressed="${sig}">${sig ? ICO.listo + ' Siguiendo' : ICO.mas + ' Seguir'}</button></div>`;
  }
  function pintarDir() {
    const c = $('#dir'); if (!c) return;
    if (!dir.lista) { c.innerHTML = dir.error ? `<p class="nota">No se pudo cargar la lista: ${esc(dir.error)}</p><button class="btn suave ancho" id="dirRe">Reintentar</button>` : '<p class="nota">Cargando torneos…</p>'; if ($('#dirRe')) $('#dirRe').onclick = () => { dir.error = ''; pintarDir(); cargarDir(true); }; return; }
    const todos = dir.lista, deps = DP.ORDEN.filter(d => todos.some(x => x.deporte === d));
    const muns = new Map(); for (const x of todos) if (x.municipio && !muns.has(plano(x.municipio))) muns.set(plano(x.municipio), x.municipio);
    if (dir.dep && deps.indexOf(dir.dep) < 0) dir.dep = '';
    if (dir.mun && !muns.has(dir.mun)) dir.mun = '';
    const q = plano(dir.q);
    const l = todos.filter(x => (!dir.dep || x.deporte === dir.dep) && (!dir.mun || plano(x.municipio) === dir.mun) && (!q || plano(x.nombre + ' ' + x.municipio + ' ' + DP.deporte(x.deporte).nombre).indexOf(q) >= 0));
    if ($('#dirBus')) $('#dirBus').hidden = todos.length < 5 && !dir.q;
    $('#dirFil').innerHTML = (deps.length > 1 ? `<div class="subtabs"><button class="chip ${dir.dep ? '' : 'on'}" data-dep="">Todos</button>${deps.map(d => `<button class="chip ${dir.dep === d ? 'on' : ''}" data-dep="${d}">${esc(DP.deporte(d).corto)}</button>`).join('')}</div>` : '') +
      (muns.size > 1 ? `<label class="campo">Municipio<select id="dirMun"><option value="">Todos</option>${[...muns].sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([k, n]) => `<option value="${esc(k)}" ${dir.mun === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : '');
    c.innerHTML = l.length ? l.map(filaTorneo).join('') : `<div class="vacio-msg">${todos.length ? '<strong>Nada con ese filtro</strong>Prueba con otro nombre, deporte o municipio.' : '<strong>Todavía no hay torneos públicos</strong>Si te dieron un código, escríbelo abajo.'}</div>`;
    if (dir.error) c.insertAdjacentHTML('beforeend', '<p class="nota">Sin conexión: esta es la última lista que llegó.</p>');
    $$('[data-dep]').forEach(b => { b.onclick = () => { dir.dep = b.dataset.dep; pintarDir(); }; });
    if ($('#dirMun')) $('#dirMun').onchange = (e) => { dir.mun = e.target.value; pintarDir(); };
    $$('[data-pub]').forEach(b => { b.onclick = () => seguir(b.dataset.pub, true); });
    $$('[data-seg]').forEach(b => { b.onclick = () => { const x = todos.find(y => y.codigo === b.dataset.seg); alternarSeguir(x.codigo, x.nombre); pintarSeguidos(); pintarDir(); }; });
  }
  function alternarSeguir(c, nombre) {
    if (siguiendo(c)) {
      olvidar(c);
      toast((dir.lista || []).some(x => x.codigo === c) ? 'Dejaste de seguir «' + nombre + '».' : 'Dejaste de seguir «' + nombre + '». Para volver a verlo necesitas el código ' + c + '.');
    } else { recordar(c, nombre); toast(window.Avisos.disponible ? 'Sigues «' + nombre + '». Ábrelo para activar los avisos de los partidos.' : 'Sigues «' + nombre + '». Lo encuentras arriba, en Torneos que sigues.'); }
  }
  function pintarSeguidos() {
    const c = $('#seguidos'); if (!c) return;
    const l = leerLS('pitazo_monitor_codigos', []);
    const vivo = (cod) => ((dir.lista || []).find(x => x.codigo === cod) || {}).vivos;
    c.innerHTML = l.length ? `<div class="seccion">Torneos que sigues</div><div class="lista-eq">${l.map(x => `<button class="eq-fila" data-cod="${esc(x.c)}"><div class="nom"><b>${esc(x.n || x.c)}</b><span>${vivo(x.c) ? '<i class="punto-vivo"></i>En vivo · ' : ''}${esc(x.c)}</span></div>${ICO.chev}</button>`).join('')}</div>` : '';
    $$('[data-cod]').forEach(b => { b.onclick = () => seguir(b.dataset.cod); });
  }

  function vistaCodigo() {
    if (!dir.lista) { const g = leerLS('pitazo_monitor_dir', null); if (g) dir.lista = limpiarDir(g).map(x => Object.assign(x, { vivos: 0 })); }
    $view.innerHTML = `
      <div class="portada"><h2>Torneos en vivo</h2><p>Entra a un torneo para ver los partidos jugada a jugada, el calendario, las tablas y los equipos. Síguelo para tenerlo a mano.</p></div>
      <div id="seguidos"></div>
      <div class="seccion">Torneos públicos</div>
      <div id="dirBus" hidden><input class="entrada" id="dirQ" type="search" autocomplete="off" placeholder="Buscar por nombre o municipio" aria-label="Buscar torneo" value="${esc(dir.q)}"></div>
      <div id="dirFil"></div>
      <div id="dir"></div>
      <div class="tarjeta" style="margin-top:18px"><h2>¿Tienes un código?</h2><p class="nota" style="margin:0 0 10px">Algunos torneos solo se ven con el código que comparte el organizador.</p>
        <input class="entrada codigo-in" id="cod" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="QMB-482" aria-label="Código del torneo">
        <button class="btn naranja ancho" id="ver" style="margin-top:12px">Ver torneo</button>
      </div>
      <div class="tarjeta"><b>¿Eres delegado de un equipo?</b><p class="nota" style="margin:2px 0 8px">Pega el link que te envió el organizador para ver tu equipo y pedir cambios de nómina.</p>
        <div class="fila-btns"><input class="entrada" id="lnkDlg" inputmode="url" autocomplete="off" spellcheck="false" placeholder="Link o código del delegado" style="flex:1;min-width:0"><button class="btn suave" id="irDlg">Entrar</button></div></div>
      <button class="tarjeta acceso-not" id="verNoticias"><span class="ico-not">${ICO.noticia}</span><div><b>Noticias deportivas</b><span>Locales, regionales, nacionales y mundiales</span></div>${ICO.chev}</button>
      <p class="nota" style="text-align:center;margin-top:16px"><a href="${WEB}privacidad.html" target="_blank" rel="noopener noreferrer">Política de privacidad</a></p>`;
    const inp = $('#cod');
    inp.oninput = () => {
      let v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (v.length > 3) v = v.slice(0, 3) + '-' + v.slice(3);
      inp.value = v;
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') seguir(inp.value); };
    $('#ver').onclick = () => seguir(inp.value);
    $('#dirQ').oninput = (e) => { dir.q = e.target.value; pintarDir(); };
    pintarSeguidos(); pintarDir(); cargarDir(false).then(() => { if (!codigo && !nav.pila.length) pintarSeguidos(); });
    $('#verNoticias').onclick = () => abrir({ tipo: 'noticias' });
    $('#irDlg').onclick = () => {
      const v = $('#lnkDlg').value.trim();
      const tk = (v.indexOf('#') >= 0 ? v.slice(v.lastIndexOf('#') + 1) : v).replace(/[^A-Za-z0-9]/g, '');
      if (tk.length < 16 || tk.length > 64) { toast('Pega el link completo que te envió el organizador.'); return; }
      location.href = 'inscribir.html#' + tk;
    };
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
      const juego = pad && !fin ? `<div class="reloj"><span class="per" style="font-size:22px">${pad.tiebreak || pad.superTB ? 'Muerte súbita ' + pad.juego.l + '-' + pad.juego.v : T.puntoPadel(pad.juego.l, pad.juego.v, cfg.puntoOro !== false && !cfg.puntoEstrella) + ' - ' + T.puntoPadel(pad.juego.v, pad.juego.l, cfg.puntoOro !== false && !cfg.puntoEstrella)}</span></div>` : '';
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

  // Avisos de gol e inicio de partido: solo en la app instalada.
  function tarjetaAvisos() {
    if (!window.Avisos.disponible || T.campeon(t)) return '';
    const si = window.Avisos.activo(codigo);
    const que = fam() === 'goles' ? 'los goles y el inicio de cada partido' : 'el inicio de cada partido';
    return `<div class="tarjeta"><b>${si ? 'Avisos activados' : '¿Quieres que te avise?'}</b>
      <p class="nota" style="margin:2px 0 10px">${si ? 'Este celular recibe' : 'Recibe en este celular'} ${que} de este torneo, aunque la app esté cerrada.</p>
      <button class="btn ${si ? 'suave' : ''} ancho" id="bAvisos">${ICO.campana} ${si ? 'Quitar avisos' : 'Activar avisos'}</button></div>`;
  }
  function enlazarAvisos() {
    const b = $('#bAvisos'); if (!b) return;
    b.onclick = async () => {
      const c = codigo;
      b.disabled = true;
      try {
        if (window.Avisos.activo(c)) { await window.Avisos.desactivar(c); toast('Ya no recibirás avisos de este torneo.'); }
        else if (await window.Avisos.activar(c) === 'ok') { if (!siguiendo(c) && t) recordar(c, t.nombre); toast('Listo: te avisaremos en este celular.'); }
        else toast('Android tiene bloqueadas las notificaciones de Pitazo Monitor. Actívalas en los ajustes del celular.');
      } catch (e) { toast('No se pudo cambiar. Revisa tu internet e intenta de nuevo.'); }
      if (codigo === c && t && !nav.pila.length && nav.tab === 'inicio') render(); else b.disabled = false;
    };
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
    h += `<button class="btn ${siguiendo(codigo) ? 'claro' : 'naranja'} ancho" id="bSeguir" aria-pressed="${siguiendo(codigo)}" style="margin-bottom:12px">${siguiendo(codigo) ? ICO.listo + ' Siguiendo este torneo' : ICO.mas + ' Seguir este torneo'}</button>`;
    h += tarjetaAvisos();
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
    $('#bSeguir').onclick = () => { alternarSeguir(codigo, t.nombre); if (siguiendo(codigo)) toast(window.Avisos.disponible ? 'Ya lo sigues. Si quieres, activa los avisos de los partidos.' : 'Ya lo sigues: queda guardado en este navegador.'); render(); };
    enlazarAvisos();
    enlazarVer();
  }

  // ---------- Transmisiones en vivo ----------
  // El reproductor vive fuera de #view para que no se reinicie cada vez que llega un cambio del torneo.
  const $esc = $('#escenario');
  let vivoSel = null;
  function transmisiones() {
    if (!t) return [];
    const l = [];
    const ps = t.partidos.filter(p => p.transmision).sort((a, b) => (a.estado === 'envivo' ? 0 : a.estado === 'pendiente' ? 1 : 2) - (b.estado === 'envivo' ? 0 : b.estado === 'pendiente' ? 1 : 2));
    for (const p of ps) l.push({ clave: p.id, p, tr: p.transmision, etiqueta: nombreEq(p.local) + ' vs ' + nombreEq(p.visita) });
    if (t.transmision) l.push({ clave: 'torneo', p: null, tr: t.transmision, etiqueta: 'Transmisión del torneo' });
    return l;
  }
  function elegida(l) {
    return l.find(x => x.clave === vivoSel) || l.find(x => x.p && x.p.estado === 'envivo') || l.find(x => !x.p) || l[0];
  }
  function ocultarEscenario() {
    if ($esc.hidden && !$esc.dataset.clave) return;
    $esc.hidden = true; $esc.replaceChildren(); $esc.dataset.clave = '';
  }
  function qrDe(url) {
    try { const q = QR(0, 'M'); q.addData(url); q.make(); return q.createDataURL(6, 8); } catch (e) { return ''; }
  }
  function mostrarEscenario(item) {
    const a = Envivo.analizar(item.tr.url);
    if (!a) { ocultarEscenario(); return; }
    const clave = item.clave + '|' + a.url;
    $esc.hidden = false;
    if ($esc.dataset.clave === clave) return; // ya está sonando: no se recarga
    $esc.dataset.clave = clave;
    const plat = Envivo.PLATAFORMAS[a.plataforma];
    if (a.embed) {
      const f = document.createElement('iframe');
      f.src = Envivo.reproductor(a, nativo ? WEB : '');
      f.title = 'Transmisión en vivo · ' + plat.nombre;
      f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
      f.setAttribute('allowfullscreen', '');
      f.setAttribute('referrerpolicy', 'strict-origin');
      const caja = document.createElement('div'); caja.className = 'video-caja'; caja.appendChild(f);
      $esc.replaceChildren(caja);
    } else {
      $esc.innerHTML = `<div class="vivo-externo" style="--plat:${esc(plat.color)}">
        <div class="ve-txt"><div class="vivo-etq">● En vivo en ${esc(plat.nombre)}</div><b>${esc(item.etiqueta)}</b>
          <p>${esc(plat.nombre)} no permite ver sus transmisiones dentro de otras páginas. Ábrela en la app o escanea el código con otro celular.</p>
          <a class="btn naranja" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${ICO.abrir} Abrir en ${esc(plat.nombre)}</a></div>
        <img class="ve-qr" src="${esc(qrDe(a.url))}" alt="Código QR de la transmisión" width="150" height="150"></div>`;
    }
  }
  function vistaEnVivo() {
    const l = transmisiones();
    const it = elegida(l);
    cabecera('En vivo', t.nombre);
    mostrarEscenario(it);
    const a = Envivo.analizar(it.tr.url);
    let h = '';
    if (l.length > 1) h += `<div class="chips">${l.map(x => `<button class="chip${x === it ? ' on' : ''}" data-tr="${esc(x.clave)}">${x.p && x.p.estado === 'envivo' ? '<span class="punto-vivo"></span>' : ''}${esc(x.etiqueta)}</button>`).join('')}</div>`;
    if (it.p) {
      if (it.p.estado === 'envivo') h += marcadorVivo(it.p, false);
      else h += tarjetaPartido(it.p);
    } else {
      const vivos = ordenados().filter(p => p.estado === 'envivo');
      h += vivos.map(p => marcadorVivo(p, false)).join('');
    }
    if (a && a.embed) h += `<a class="btn suave ancho" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" style="margin-top:6px">${ICO.abrir} Ver en ${esc(Envivo.nombre(a.plataforma))}</a><p class="nota">El video empieza sin sonido: tócalo para activar el audio.</p>`;
    $view.innerHTML = h;
    $$('[data-tr]').forEach(b => { b.onclick = () => { vivoSel = b.dataset.tr; render(); }; });
    enlazarVer();
  }

  // ---------- Noticias ----------
  const AMBITOS = [['local', 'Local'], ['regional', 'Regional'], ['nacional', 'Nacional'], ['mundial', 'Mundial']];
  const cacheNot = {};
  let subNot = null, abiertaNot = null;
  function haceTxt(ms) {
    const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (m < 60) return 'hace ' + Math.max(1, m) + ' min';
    const h = Math.round(m / 60);
    return h < 24 ? 'hace ' + h + ' h' : 'hace ' + Math.round(h / 24) + ' d';
  }
  async function cargarNoticias(amb, forzar) {
    const c = cacheNot[amb];
    if (c && (c.cargando || (!forzar && Date.now() - c.hora < 10 * 60000))) return;
    cacheNot[amb] = Object.assign({}, c, { cargando: true });
    try {
      const r = await Nube.noticias(amb, 40);
      cacheNot[amb] = { hora: Date.now(), lista: Array.isArray(r.noticias) ? r.noticias : [] };
    } catch (e) {
      cacheNot[amb] = { hora: Date.now() - 9 * 60000, lista: (c && c.lista) || [], error: 'No se pudieron cargar las noticias. Revisa la conexión.' };
    }
    const arriba = nav.pila[nav.pila.length - 1];
    if ((nav.tab === 'noticias' || (arriba && arriba.tipo === 'noticias')) && subNot === amb) render();
  }
  function vistaNoticias() {
    const delTorneo = t && t.noticias && t.noticias.length;
    if (!subNot || (subNot === 'torneo' && !delTorneo)) subNot = delTorneo ? 'torneo' : 'local';
    cabecera('Noticias', t ? t.nombre : 'Deportes');
    const pest = (delTorneo ? [['torneo', 'Torneo']] : []).concat(AMBITOS);
    let h = `<div class="subtabs envolver">${pest.map(x => `<button class="chip ${x[0] === subNot ? 'on' : ''}" data-sn="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    if (subNot === 'torneo') {
      h += t.noticias.map(n => {
        const pp = n.partido && t.partidos.find(p => p.id === n.partido);
        const parr = n.texto.split(/\n\n+/).filter(Boolean);
        const abierta = abiertaNot === n.id;
        return `<article class="tarjeta noticia-t"><div class="nota" style="margin:0 0 4px">${esc(fechaLarga(n.fecha))}</div>
          ${pp ? `<div class="not-eqs">${escudo(pp.local, 24)}${escudo(pp.visita, 24)}</div>` : ''}
          <h3 class="not-tit">${esc(n.titulo)}</h3>${(abierta ? parr : parr.slice(0, 1)).map(x => `<p class="not-txt">${esc(x)}</p>`).join('')}
          <div class="fila-btns">${parr.length > 1 ? `<button class="btn suave" data-leer="${esc(n.id)}">${abierta ? 'Ver menos' : 'Leer completa'}</button>` : ''}${pp ? `<button class="btn suave" data-ver="${esc(pp.id)}">Ver partido</button>` : ''}</div></article>`;
      }).join('');
    } else {
      const c = cacheNot[subNot];
      if (!c || (!c.lista && c.cargando)) { h += '<div class="cargando">Cargando noticias…</div>'; cargarNoticias(subNot); }
      else {
        if (Date.now() - c.hora > 10 * 60000) cargarNoticias(subNot);
        if (c.error) h += `<p class="nota" style="color:var(--rojo)">${esc(c.error)}</p>`;
        h += (c.lista || []).filter(n => /^https:\/\//i.test(n.enlace || '')).map(n => `<a class="tarjeta nota-medio" href="${esc(n.enlace)}" target="_blank" rel="noopener noreferrer">
          ${n.imagen && /^https:\/\//.test(n.imagen) ? `<img src="${esc(n.imagen)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
          <div class="nm-txt"><b>${esc(n.titulo)}</b>${n.resumen ? `<p>${esc(n.resumen)}</p>` : ''}<span>${esc(n.medio || '')} · ${esc(haceTxt(Date.parse(n.publicada)))}</span></div></a>`).join('') ||
          '<div class="vacio-msg"><strong>Sin noticias por ahora</strong>Vuelve en un rato: se actualizan cada media hora.</div>';
        h += '<p class="nota" style="text-align:center">Titulares de los medios; al tocar uno se abre la nota completa en su página.</p>';
      }
    }
    $view.innerHTML = h;
    $$('.nota-medio img').forEach(img => { img.addEventListener('error', () => img.remove(), { once: true }); });
    $$('[data-sn]').forEach(b => { b.onclick = () => { subNot = b.dataset.sn; render(); $view.scrollTop = 0; }; });
    $$('[data-leer]').forEach(b => { b.onclick = () => { abiertaNot = abiertaNot === b.dataset.leer ? null : b.dataset.leer; render(); }; });
    enlazarVer();
  }
  function fechaLarga(ms) { try { return new Date(ms).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return ''; } }

  // ---------- Partidos ----------
  function vistaPartidos() {
    cabecera('Partidos', t.nombre);
    const ord = ordenados();
    let h = '';
    for (const fase of ['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi', 'tercero', 'final']) {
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
      return { f: ev.filter(e => e.tipo === 'falta').length, a: ev.filter(e => e.tipo === 'amarilla').length, z: ev.filter(e => e.tipo === 'azul').length, r: ev.filter(e => e.tipo === 'roja').length, tm: ev.filter(e => e.tipo === 'tiempomuerto').length };
    };
    const a = st(p.local), b = st(p.visita);
    const fila = (n, x, y) => `<tr><td>${x}</td><td style="color:var(--tinta-2)">${n}</td><td>${y}</td></tr>`;
    let h = '';
    if (p.estado === 'envivo') h += marcadorVivo(p, true);
    else {
      const cuando = [fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' · ');
      h += `<div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${esc(nombreEq(p.local))}</b></div>
        <div class="goles" ${f === 'ajedrez' ? 'style="font-size:52px"' : ''}>${p.estado === 'pendiente' ? '<i>vs</i>' : f === 'ajedrez' ? V.resultadoAjedrez(p) : p.wo && t.deporte === 'basket3x3' ? V.resultadoWO3x3(p) : m[p.local] + '<i>:</i>' + m[p.visita]}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b></div></div>
        ${f === 'ajedrez' ? '<div class="reloj"><span class="per">Blancas · Negras</span></div>' : ''}
        ${p.penales && p.desempate ? `<div class="reloj"><span class="per">Pasa ${esc(nombreEq(T.ganador(p, t)))} por desempate</span></div>` : p.penales ? `<div class="reloj"><span class="per">Penales ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : ''}
        ${f === 'voleibol' && p.estado === 'finalizado' ? `<div class="reloj"><span class="per">${esc(V.detalleSets(t, p))}</span></div>` : ''}
        <div class="reloj"><span class="per">${p.estado === 'finalizado' ? (p.wo && f !== 'ajedrez' ? 'W.O.' : 'Final') : p.aplazado ? 'Aplazado' + (p.aplazado.motivo ? ': ' + esc(p.aplazado.motivo) : '') : 'Por jugar'}${cuando ? ' · ' + esc(cuando) : ''}</span></div></div>`;
    }
    if (p.estado === 'pendiente') {
      const susp = T.suspendidosPara(t, p);
      if (susp.length) h += `<div class="tarjeta"><h2>Suspendidos</h2>${susp.map(s => `<div style="display:flex;gap:8px;align-items:center;padding:4px 0">${escudo(s.equipo.id, 20)}<b style="flex:1">${esc(s.jugador.nombre)}</b><span class="etq">${esc(s.motivo)}</span></div>`).join('')}</div>`;
    } else if (f === 'ajedrez') {
      if (p.wo) h += '<p class="nota" style="text-align:center">Uno de los jugadores no se presentó.</p>';
    } else if (p.wo) {
      h += `<p class="nota" style="text-align:center">${esc(V.textoWO({ nombreEq }, p))}.</p>`;
    } else {
      if (p.mvp) h += `<div class="tarjeta" style="display:flex;gap:10px;align-items:center"><span class="etq na">Figura</span><b>${esc(nombreJug(p.mvp))}</b></div>`;
      const ft = f === 'tejo' ? [T.figurasTejo(p.local, [p]), T.figurasTejo(p.visita, [p])] : null;
      h += `<div class="tabla-wrap" style="margin-bottom:12px"><table class="t"><tbody>${ft ? fila('Moñonas', ft[0].monona, ft[1].monona) + fila('Embocinadas', ft[0].embocinada, ft[1].embocinada) + fila('Mechas', ft[0].mecha, ft[1].mecha) + fila('Manos', ft[0].mano, ft[1].mano) : ''}${f !== 'voleibol' && f !== 'tejo' ? fila('Faltas', a.f, b.f) : ''}${f !== 'baloncesto' && f !== 'tejo' ? fila('Amarillas', a.a, b.a) + (t.config.tarjetaAzul || a.z || b.z ? fila('Azules', a.z, b.z) : '') + fila('Rojas', a.r, b.r) : ''}${f !== 'tejo' && (f !== 'voleibol' || t.config.tmPorSet > 0) ? fila('Tiempos muertos', a.tm, b.tm) : ''}</tbody></table></div>
        <div class="seccion">Jugadas</div><div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p)}</div>`;
    }
    h += V.alineacionesHTML({ t, esc, nombreEq }, p);
    const tr = p.transmision || (p.estado === 'envivo' && t.transmision);
    if (tr) h = `<button class="btn rojo-vivo ancho" id="verTr" style="margin-bottom:12px">${ICO.vivo} Ver la transmisión en ${esc(Envivo.nombre(tr.plataforma))}</button>` + h;
    $view.innerHTML = h;
    if ($('#verTr')) $('#verTr').onclick = () => { vivoSel = p.transmision ? p.id : 'torneo'; ir('envivo'); };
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
        ${jug.map(j => { const s = js[j.id] || {}; return `<tr class="fila-jug" data-jug="${esc(j.id)}"><td class="pos">${j.numero == null ? '' : esc(j.numero)}</td><td class="izq"><span class="avatar" data-av="${esc(j.id)}">${fotoSrc(j.id) ? `<img src="${esc(fotoSrc(j.id))}" alt="">` : ''}</span>${esc(j.nombre)}${j.arquero && fm === 'goles' ? ' <span class="etq az">Arquero</span>' : ''}${susp[j.id] && susp[j.id].pendientes > 0 ? ` <span class="etq">${susp[j.id].expulsado ? 'Fuera del torneo' : 'Suspendido'}</span>` : ''}</td>${cols.map((c, i) => `<td class="${i ? '' : 'pts'}">${s[c[1]] || 0}</td>`).join('')}${tarj ? `<td>${s.amarillas || 0}</td><td>${s.rojas || 0}</td>` : ''}</tr>`; }).join('') || '<tr><td colspan="6">Sin jugadores inscritos.</td></tr>'}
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

  // Al tocar un aviso se abre su torneo y, si ya cargó, el partido.
  let partidoAviso = null;
  window.Avisos.iniciar((c, partido) => {
    if (c === codigo && t) { if (t.partidos.some(p => p.id === partido)) { nav.pila = []; abrir({ tipo: 'partido', id: partido }); } consultar(false); return; }
    partidoAviso = { c, partido }; seguir(c);
  }, toast);

  const desdeEnlace = Nube.normalizarCodigo((location.hash || '').slice(1));
  // Un link compartido se guarda en «Torneos que sigues»; si es público basta con abrirlo (se sigue con el botón).
  const esPublico = (c) => (dir.lista || limpiarDir(leerLS('pitazo_monitor_dir', []))).some(x => x.codigo === c);
  if (desdeEnlace) seguir(desdeEnlace, esPublico(desdeEnlace));
  else render();
  window.addEventListener('hashchange', () => { const c = Nube.normalizarCodigo((location.hash || '').slice(1)); if (c && c !== codigo) seguir(c, esPublico(c)); });
})();
