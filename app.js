/* Pitazo — torneos de fútbol sala: equipos, partidos en vivo, tablas y estadísticas.
   Todo se guarda en el celular. La lectura de planillas usa Gemini con la clave del usuario. */
(function () {
  'use strict';

  const T = window.Torneo, ES = window.Escudos, PL = window.Planilla, V = window.Vistas, DP = window.Deportes, Tarjeta = window.Tarjeta, Tema = window.Tema, Envivo = window.Envivo, Cronica = window.Cronica, Medios = window.Medios, Excel = window.Excel, Historial = window.Historial, Nov = window.Novedades;
  const Cap = window.Capacitor;
  const nativo = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plug = (n) => (nativo && Cap.Plugins ? Cap.Plugins[n] : null);
  const Pref = plug('Preferences'), Camara = plug('Camera'), Share = plug('Share'), FS = plug('Filesystem');
  const Haptics = plug('Haptics'), Despierto = plug('KeepAwake'), AppP = plug('App');

  const CLAVE = 'pitazo_v1';
  // En la página web del árbitro (planillar.html) la app abre solo los partidos del link.
  const LINK = (!nativo && document.body.dataset.modo === 'arbitro')
    ? { token: decodeURIComponent(location.hash.slice(1)).replace(/[^A-Za-z0-9]/g, '').slice(0, 64), partidos: [], enviado: {}, expira: null, nombre: '' } : null;
  if (LINK) document.body.classList.add('modo-link');
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const $view = $('#view'), $title = $('#title'), $sub = $('#subtitle'), $back = $('#btnBack'), $acc = $('#acciones');
  const $sheet = $('#sheet'), $panel = $('.sheet-panel'), $toast = $('#toast');

  const ICO = {
    mas: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    borrar: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    camara: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    texto: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    compartir: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" stroke="none"/></svg>',
    pausa: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z" stroke="none"/></svg>',
    balon: '<svg class="balon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/></svg>',
    guante: '<svg viewBox="0 0 24 24"><path d="M7 21v-7l-2-3V7a1.5 1.5 0 0 1 3 0v3V4a1.5 1.5 0 0 1 3 0v6V3a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v9c0 3-2 5-4 6v1z"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
    escudo: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
    lapiz: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    listo: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
    pito: '<svg viewBox="0 0 24 24"><circle cx="9" cy="14" r="5"/><path d="M12 10l9-4v4l-6 2"/><circle cx="9" cy="14" r="1.2"/></svg>',
    imagen: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 18l5-5 3 3 4-5 4 5"/></svg>',
    foto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>',
    llave: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>',
    vivo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>',
    noticia: '<svg viewBox="0 0 24 24"><path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/></svg>'
  };

  // ---------- Estado ----------
  let db = { torneos: [], actual: null, gemini: '', modelo: '' };
  const nav = { tab: 'inicio', pila: [], subTabla: 'posiciones', editarCal: false };
  let tick = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  // En el navegador (iPhone) se guarda en IndexedDB: localStorage tiene un límite de ~5 MB y las fotos lo llenan.
  const Almacen = (() => {
    let dbp = null;
    const abrirDB = () => dbp || (dbp = new Promise((res, rej) => {
      if (!window.indexedDB) { rej(new Error('sin IndexedDB')); return; }
      const r = indexedDB.open('pitazo', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('datos');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const op = (modo, fn) => abrirDB().then(d => new Promise((res, rej) => {
      const tx = d.transaction('datos', modo); const q = fn(tx.objectStore('datos'));
      tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    }));
    return {
      get: (k) => op('readonly', st => st.get(k)),
      set: (k, v) => op('readwrite', st => st.put(v, k))
    };
  })();

  async function cargar() {
    if (LINK) return cargarLink();
    let raw = null;
    try {
      if (Pref) raw = (await Pref.get({ key: CLAVE })).value;
      else {
        try { raw = await Almacen.get(CLAVE); } catch (e) { raw = null; }
        if (!raw) raw = localStorage.getItem(CLAVE);
        try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* opcional */ }
      }
    } catch (e) { raw = null; }
    if (raw) {
      try {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.torneos)) db = Object.assign(db, d);
      } catch (e) { toast('No se pudieron leer los datos guardados.'); }
    }
    for (const t of db.torneos) { T.normalizar(t); Nov.migrar(t); if (T.limpiarFaseFinal(t)) faseLimpiada = true; }
    if (!db.dispositivo) db.dispositivo = T.uid();
    if (db.perfil && db.perfil.id && Nube) Nube.fijarOrg(db.perfil.registrado ? db.perfil.id : null);
  }

  let faseLimpiada = false;
  let tGuardar = null;
  function guardar(inmediato, sinPublicar) {
    clearTimeout(tGuardar);
    if (LINK) {
      const hacerL = guardarLink;
      programarEnvio();
      if (inmediato) { hacerL(); return Promise.resolve(); }
      tGuardar = setTimeout(hacerL, 250);
      return;
    }
    const tc = torneo();
    if (tc && Cronica) { try { Cronica.sincronizar(tc); } catch (e) { /* la crónica nunca debe impedir guardar */ } }
    if (!sinPublicar) programarPublicacion();
    const hacer = async () => {
      const raw = JSON.stringify(db);
      try {
        if (Pref) await Pref.set({ key: CLAVE, value: raw });
        else {
          try { await Almacen.set(CLAVE, raw); try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } } catch (e) { localStorage.setItem(CLAVE, raw); }
        }
      } catch (e) { toast('No se pudo guardar: ' + e.message); }
    };
    if (inmediato) return hacer();
    tGuardar = setTimeout(hacer, 250);
  }

  const torneo = () => db.torneos.find(t => t.id === db.actual) || null;

  // ---------- Monitor en vivo (publicación en el servidor) ----------
  const MONITOR_URL = 'https://benkosb.github.io/pitazo-monitor/';
  const VERSION = '3.5.1';
  const Nube = window.Nube;
  let tPub = null, pubEnCurso = false, pubPendiente = false;
  const estadoPub = { ok: null, txt: '', hora: 0 };

  function hashTexto(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + ':' + s.length;
  }

  // Copia del torneo para publicar: sin el secreto y con las fotos de escudo aparte.
  function paqueteMonitor(t) {
    const datos = JSON.parse(JSON.stringify(t));
    delete datos.monitor; delete datos.links; delete datos.inscripciones; delete datos.medios;
    delete datos.novedades; delete datos.informes; // privadas: van por su propio camino
    const escudos = {};
    for (const e of datos.equipos) {
      if (e.escudo && e.escudo.tipo === 'img') { escudos[e.id] = e.escudo.src; e.escudo = { tipo: 'img', ref: true }; }
      delete e.nuevo;
      for (const j of e.jugadores) {
        if (t.config.fotosMonitor === false) { delete j.foto; delete j.fotoRef; delete j.conFoto; continue; }
        if (j.foto) { j.conFoto = hashTexto(j.foto); delete j.foto; } else if (j.fotoRef) j.conFoto = j.fotoRef;
        delete j.fotoRef;
      }
    }
    datos.partidos = t.partidos.map(paquetePartido);
    datos.publicado = Date.now();
    const firma = hashTexto(Object.keys(escudos).sort().map(k => k + '=' + escudos[k]).join('|'));
    datos.firmaEscudos = firma;
    return { datos, escudos, firma };
  }

  // Copia de un partido lista para el servidor: el reloj en marcha se manda como segundos transcurridos.
  function paquetePartido(orig) {
    const q = JSON.parse(JSON.stringify(orig));
    delete q.novedades;
    if (q.estado === 'envivo' && q.reloj) {
      q.reloj.alPublicar = transcurrido(orig);
      q.reloj.desde = null;
      if (q.tmActivo) q.tmActivo = { equipo: q.tmActivo.equipo, restante: Math.max(0, Math.round((q.tmActivo.hasta - Date.now()) / 1000)) };
    }
    return q;
  }

  // Partido que llega del servidor → partido usable en este celular (reloj local).
  function restaurarPartido(d, actualizadoLocal) {
    const n = JSON.parse(JSON.stringify(d));
    delete n.novedades;
    if (n.reloj && n.reloj.alPublicar != null) {
      n.reloj.transcurrido = n.reloj.alPublicar;
      n.reloj.desde = n.reloj.corriendo ? actualizadoLocal : null;
      delete n.reloj.alPublicar;
    }
    if (n.tmActivo && n.tmActivo.restante != null) n.tmActivo = { equipo: n.tmActivo.equipo, hasta: actualizadoLocal + n.tmActivo.restante * 1000 };
    return n;
  }

  function partidoValido(p) {
    return !!(p && typeof p.id === 'string' && Array.isArray(p.eventos) && p.reloj && typeof p.reloj === 'object' &&
      V.RANGO[p.fase] !== undefined && ['pendiente', 'envivo', 'finalizado'].indexOf(p.estado) >= 0);
  }

  function programarPublicacion(rapido) {
    const t = torneo();
    if (!t || !t.monitor || !t.monitor.activo || !Nube) return;
    clearTimeout(tPub);
    tPub = setTimeout(publicarAhora, rapido ? 200 : 1500);
  }

  async function publicarAhora() {
    const t = torneo();
    if (!t || !t.monitor || !t.monitor.activo) return;
    if (pubEnCurso) { pubPendiente = true; return; }
    pubEnCurso = true;
    const mon = t.monitor;
    try {
      const pq = paqueteMonitor(t);
      const conEsc = pq.firma !== mon.firmaEscudos;
      let enviar = pq.datos;
      let r = await Nube.publicar(mon.codigo, mon.secreto, enviar, conEsc ? pq.escudos : null, mon.version);
      // Otro dispositivo publicó antes: se fusiona (cada uno conserva lo que cambió) y se vuelve a enviar.
      for (let i = 0; r && r.conflicto && i < 3; i++) {
        const base = mon.base ? JSON.parse(mon.base) : r.datos;
        enviar = Sinc.fusionar(base, pq.datos, r.datos);
        r = await Nube.publicar(mon.codigo, mon.secreto, enviar, conEsc ? pq.escudos : null, r.version);
      }
      if (!r || r.conflicto) throw new Error('Hay muchos cambios a la vez; se reintentará.');
      if (conEsc) mon.firmaEscudos = pq.firma;
      mon.version = r.version;
      if (r.datos) {
        mon.base = JSON.stringify(r.datos);
        const cambios = adoptarRemoto(t, r.datos, r, pq.datos);
        if (cambios) { completarRemoto(t); refrescarVista(); }
      }
      guardar(false, true);
      estadoPub.ok = true; estadoPub.hora = Date.now(); estadoPub.txt = 'Publicado';
      if (mon.revocado) { delete mon.revocado; }
      subirFotos(t);
    } catch (e) {
      estadoPub.ok = false; estadoPub.txt = e.message;
      if (e.clave && mon.admin) { mon.revocado = true; guardar(false, true); estadoPub.txt = 'El código de administrador cambió o se quitó.'; }
      else { clearTimeout(tPub); tPub = setTimeout(publicarAhora, 15000); } // reintentar
    } finally {
      pubEnCurso = false;
      if (pubPendiente) { pubPendiente = false; programarPublicacion(true); }
      pintarEstadoPub();
    }
  }

  function textoEstadoPub() {
    if (estadoPub.ok === null) return 'Aún no se ha enviado nada.';
    if (estadoPub.ok) return '✓ Al día · ' + new Date(estadoPub.hora).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
    return '✗ Sin publicar: ' + estadoPub.txt + ' Se reintentará solo.';
  }
  function pintarEstadoPub() {
    const el = document.getElementById('pubEstado');
    if (el) { el.textContent = textoEstadoPub(); el.style.color = estadoPub.ok === false ? 'var(--rojo)' : ''; }
    const pv = document.getElementById('pubVivo');
    if (pv) { pv.textContent = estadoPub.ok === false ? (LINK ? 'Sin enviar' : 'Monitor sin conexión') : (LINK ? (estadoPub.ok ? 'Enviado' : 'Conectando…') : 'Monitor al día'); pv.className = 'pubvivo ' + (estadoPub.ok === false ? 'mal' : 'bien'); }
  }

  async function activarMonitor(t) {
    if (!Nube) return;
    t.monitor = t.monitor || {};
    if (!t.monitor.codigo) { t.monitor.codigo = Nube.nuevoCodigo(); t.monitor.secreto = Nube.nuevoSecreto(); }
    t.monitor.activo = true; t.monitor.firmaEscudos = null;
    guardar(true, true);
    try {
      const pq = paqueteMonitor(t);
      const r = await Nube.publicar(t.monitor.codigo, t.monitor.secreto, pq.datos, pq.escudos);
      t.monitor.firmaEscudos = pq.firma;
      if (r && r.version) { t.monitor.version = r.version; if (r.datos) t.monitor.base = JSON.stringify(r.datos); }
      estadoPub.ok = true; estadoPub.hora = Date.now();
      guardar(true, true);
      toast('¡Listo! El torneo ya se ve en el monitor con el código ' + t.monitor.codigo + '.', 5000);
    } catch (e) {
      if (/otro celular/.test(e.message)) { // el código ya existía: generar otro
        t.monitor.codigo = Nube.nuevoCodigo(); t.monitor.secreto = Nube.nuevoSecreto(); guardar(true, true);
        return activarMonitor(t);
      }
      estadoPub.ok = false; estadoPub.txt = e.message;
      toast('No se pudo publicar: ' + e.message, 6000);
      programarPublicacion();
    }
    render();
  }

  // El organizador decide si el torneo sale en la lista pública o solo se ve con el código.
  function hojaVisibilidad(primera) {
    const t = torneo(), c = t.config;
    let pub = !!c.publico;
    const mun = c.municipio || (db.perfil && db.perfil.municipio) || '';
    abrirHoja(`<h3>¿Quién puede ver el torneo?</h3>
      <label class="chk"><input type="radio" name="vis" value="0" ${pub ? '' : 'checked'}><span><b>Solo con código</b><small>Lo ve quien tenga el código o el link que tú compartes.</small></span></label>
      <label class="chk"><input type="radio" name="vis" value="1" ${pub ? 'checked' : ''}><span><b>Público</b><small>Sale en la lista de torneos de Pitazo Monitor y de la página web. Nadie necesita código.</small></span></label>
      <div id="visPub" ${pub ? '' : 'hidden'}>
        <p class="nota aviso-suave" style="margin:10px 0">Cualquier persona podrá ver el nombre del torneo, los equipos, <b>los nombres de los jugadores</b>, los resultados y las noticias.</p>
        <label class="campo">Municipio<input id="visMun" maxlength="60" value="${esc(mun)}" placeholder="Ej.: Quimbaya, Quindío"></label>
        <label class="chk"><input type="checkbox" id="visPer" ${c.publico ? 'checked' : ''}><span><b>Tengo permiso para hacerlo público</b><small>Si juegan menores de edad, de sus padres o acudientes.</small></span></label>
        <label class="chk"><input type="checkbox" id="visFot" ${c.publico && c.fotosMonitor !== false ? 'checked' : ''}><span><b>Mostrar también las fotos de los jugadores</b><small>Déjalo apagado si no tienes autorización para las fotos.</small></span></label>
      </div>
      <p class="nota" id="visMsg" role="status" style="color:var(--rojo)"></p>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>${primera ? 'Publicar' : 'Guardar'}</button></div>`, (pn) => {
      $$('[name=vis]', pn).forEach(r => { r.onchange = () => { pub = $('[name=vis]:checked', pn).value === '1'; $('#visPub', pn).hidden = !pub; $('#visMsg', pn).textContent = ''; }; });
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-si]').onclick = async () => {
        const m = $('#visMun', pn).value.trim().replace(/\s+/g, ' ').slice(0, 60), msg = $('#visMsg', pn);
        if (pub && m.length < 3) { msg.textContent = 'Escribe el municipio: sirve para buscar el torneo.'; $('#visMun', pn).focus(); return; }
        if (pub && !$('#visPer', pn).checked) { msg.textContent = 'Marca que tienes permiso, o déjalo solo con código.'; return; }
        if (pub) { c.municipio = m; c.fotosMonitor = $('#visFot', pn).checked; }
        c.publico = pub;
        guardar(true); cerrarHoja(); render();
        if (primera) await activarMonitor(t);
        else toast(pub ? 'Listo: en unos segundos sale en la lista de torneos.' : 'Listo: ahora solo se ve con el código.', 4000);
      };
    });
  }

  function enlaceMonitor(t) { return MONITOR_URL + '#' + t.monitor.codigo.replace('-', ''); }

  // ---------- Un solo torneo en varios dispositivos ----------
  // Cada dispositivo guarda la última versión del servidor que conoce (monitor.version) y una copia
  // de ese contenido (monitor.base). Si otro publicó en medio, se fusiona por equipo y por partido:
  // gana lo que cada uno cambió; si los dos cambiaron lo mismo, gana el que publica último.
  const Sinc = (() => {
    const VOLATIL = ['publicado', 'firmaEscudos'];
    function limpiaPartido(p) {
      const q = JSON.parse(JSON.stringify(p));
      if (q.reloj) { delete q.reloj.alPublicar; delete q.reloj.transcurrido; delete q.reloj.desde; }
      delete q.tmActivo;
      return q;
    }
    const firma = (x) => JSON.stringify(x === undefined ? null : x);
    const firmaPartido = (p) => firma(limpiaPartido(p));
    const firmaItem = (lista, x) => lista === 'partidos' ? firmaPartido(x) : firma(x);
    function fusionarLista(nombre, base, local, remoto) {
      const mapa = (l) => new Map((l || []).map(x => [x.id, x]));
      const B = mapa(base), L = mapa(local), R = mapa(remoto);
      const out = (remoto || []).map(x => {
        const b = B.get(x.id), l = L.get(x.id);
        if (b && !l) return null;                                       // lo borré aquí
        if (l && (!b || firmaItem(nombre, l) !== firmaItem(nombre, b))) return l; // lo cambié aquí
        return x;
      }).filter(Boolean);
      for (const l of local || []) if (!R.has(l.id) && !B.has(l.id)) out.push(l); // nuevo aquí
      return out;
    }
    function fusionar(base, local, remoto) {
      const r = JSON.parse(JSON.stringify(remoto));
      const claves = new Set(Object.keys(local).concat(Object.keys(base || {})));
      for (const k of claves) {
        if (VOLATIL.indexOf(k) >= 0) continue;
        if (k === 'equipos' || k === 'partidos' || k === 'noticias') { r[k] = fusionarLista(k, base && base[k], local[k], remoto[k]); continue; }
        if (firma(local[k]) !== firma(base ? base[k] : undefined)) { if (local[k] === undefined) delete r[k]; else r[k] = local[k]; }
      }
      r.publicado = local.publicado; r.firmaEscudos = local.firmaEscudos;
      return r;
    }
    function cambiado(base, local) {
      if (!base) return true;
      const sinVol = (d) => { const c = Object.assign({}, d); VOLATIL.forEach(k => delete c[k]); c.partidos = (d.partidos || []).map(limpiaPartido); return firma(c); };
      return sinVol(base) !== sinVol(local);
    }
    return { fusionar, cambiado, firma, firmaPartido };
  })();

  // Pasa al torneo local lo que trae el servidor. «enviado»: lo que este dispositivo mandó (si cambió algo
  // mientras tanto, se conserva lo local). Devuelve true si hubo cambios.
  function adoptarRemoto(t, datos, meta, enviado) {
    const actualLocal = meta && meta.actualizado ? new Date(meta.actualizado).getTime() + (Date.now() - new Date(meta.ahora || meta.actualizado).getTime()) : Date.now();
    const pqAhora = paqueteMonitor(t).datos;
    const sucio = (lista, id) => {
      if (!enviado) return false;
      const a = (pqAhora[lista] || []).find(x => x.id === id), b = (enviado[lista] || []).find(x => x.id === id);
      return lista === 'partidos' ? Sinc.firmaPartido(a || {}) !== Sinc.firmaPartido(b || {}) : Sinc.firma(a) !== Sinc.firma(b);
    };
    let hubo = false;
    // Equipos
    const eqs = [];
    for (const d of datos.equipos || []) {
      const loc = t.equipos.find(e => e.id === d.id);
      const pl = loc ? (pqAhora.equipos || []).find(x => x.id === d.id) : null;
      if (loc && (Sinc.firma(pl) === Sinc.firma(d) || sucio('equipos', d.id))) { eqs.push(loc); continue; }
      hubo = true;
      const n = JSON.parse(JSON.stringify(d));
      if (n.escudo && n.escudo.tipo === 'img' && n.escudo.ref) {
        const src = (meta && meta.escudos && meta.escudos[n.id]) || (loc && loc.escudo && loc.escudo.tipo === 'img' && loc.escudo.src);
        n.escudo = src ? { tipo: 'img', src } : { tipo: 'img', src: '', falta: true };
      }
      for (const j of n.jugadores || []) {
        const lj = loc && (loc.jugadores || []).find(x => x.id === j.id);
        if (j.conFoto) {
          if (lj && lj.foto && hashTexto(lj.foto) === j.conFoto) j.foto = lj.foto;
          else j.fotoRef = j.conFoto;
        } else if (lj && lj.foto && datos.config && datos.config.fotosMonitor === false) {
          j.foto = lj.foto; // con las fotos apagadas en el monitor no viajan: se conserva la local
        }
        delete j.conFoto;
      }
      eqs.push(n);
    }
    for (const loc of t.equipos) if (!eqs.includes(loc) && !(datos.equipos || []).some(d => d.id === loc.id) && sucio('equipos', loc.id)) eqs.push(loc);
    if (eqs.length !== t.equipos.length || eqs.some((e, i) => e !== t.equipos[i])) hubo = true;
    t.equipos = eqs;
    // Partidos
    const ps = [];
    for (const d of datos.partidos || []) {
      const loc = t.partidos.find(p => p.id === d.id);
      if (loc && (Sinc.firmaPartido(paquetePartido(loc)) === Sinc.firmaPartido(d) || sucio('partidos', d.id))) { ps.push(loc); continue; }
      hubo = true;
      ps.push(restaurarPartido(d, actualLocal));
    }
    for (const loc of t.partidos) if (!ps.includes(loc) && !(datos.partidos || []).some(d => d.id === loc.id) && sucio('partidos', loc.id)) ps.push(loc);
    if (ps.length !== t.partidos.length || ps.some((p, i) => p !== t.partidos[i])) hubo = true;
    t.partidos = ps;
    // Lo demás (nombre, deporte, reglas, llave, rondas libres…)
    for (const k of Object.keys(datos)) {
      if (['equipos', 'partidos', 'publicado', 'firmaEscudos', 'id', 'monitor', 'links', 'inscripciones', 'medios', 'novedades', 'informes'].indexOf(k) >= 0) continue;
      if (enviado && Sinc.firma(pqAhora[k]) !== Sinc.firma(enviado[k])) continue;
      if (Sinc.firma(t[k]) !== Sinc.firma(datos[k])) { t[k] = JSON.parse(JSON.stringify(datos[k])); hubo = true; }
    }
    for (const k of ['llave', 'byes']) if (!(k in datos) && t[k] !== undefined && !(enviado && k in enviado)) { delete t[k]; hubo = true; }
    T.normalizar(t);
    // Inscripciones ya aplicadas en otro dispositivo
    if (t.inscripciones) for (const id of Object.keys(t.inscripciones)) { const e = t.equipos.find(x => x.id === id); if (!e || (e.inscripcionVersion || 0) >= t.inscripciones[id].version) delete t.inscripciones[id]; }
    return hubo;
  }

  // Trae escudos y fotos que faltan tras adoptar contenido de otro dispositivo.
  async function completarRemoto(t) {
    const mon = t.monitor;
    if (!mon) return;
    try {
      if (t.equipos.some(e => e.escudo && e.escudo.falta)) {
        const r = await Nube.ver(mon.codigo, 0, true);
        if (r && r.escudos) for (const e of t.equipos) if (e.escudo && e.escudo.falta) e.escudo = r.escudos[e.id] ? { tipo: 'img', src: r.escudos[e.id] } : null;
        mon.firmaEscudos = r && r.datos ? r.datos.firmaEscudos : mon.firmaEscudos;
      }
      const faltan = [];
      for (const e of t.equipos) for (const j of e.jugadores || []) if (j.fotoRef && !j.foto) faltan.push(j);
      for (let i = 0; i < faltan.length; i += 100) {
        const lote = faltan.slice(i, i + 100);
        const r = await Nube.fotos(mon.codigo, lote.map(j => j.id));
        for (const j of lote) if (r && typeof r[j.id] === 'string' && /^data:image\//.test(r[j.id])) { j.foto = r[j.id]; mon.fotos = mon.fotos || {}; mon.fotos[j.id] = hashTexto(j.foto); delete j.fotoRef; }
      }
      guardar(false, true); refrescarVista();
    } catch (e) { /* se completa en la próxima sincronización */ }
  }

  // Vuelve a dibujar si el usuario no está escribiendo ni con una hoja abierta.
  function refrescarVista() {
    const foco = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!foco && $sheet.hidden) render();
  }

  // Revisa si otro dispositivo publicó cambios.
  let tSinc = null, sincEnCurso = false;
  function programarSinc(ms) {
    clearTimeout(tSinc);
    const t = torneo();
    if (LINK || !t || !t.monitor || !t.monitor.activo || !Nube) return;
    tSinc = setTimeout(sincronizar, ms != null ? ms : (t.monitor.admin || hayOtrosAdmins(t) ? 5000 : 20000));
  }
  async function sincronizar() {
    const t = torneo();
    if (!t || !t.monitor || !t.monitor.activo || sincEnCurso || pubEnCurso) { programarSinc(); return; }
    if (document.hidden) { programarSinc(); return; }
    sincEnCurso = true;
    try {
      const mon = t.monitor;
      const r = await Nube.ver(mon.codigo, mon.version || 0, false);
      if (r && r.existe && !r.sin_cambios && r.datos && r.version !== mon.version) {
        const base = mon.base ? JSON.parse(mon.base) : null;
        if (mon.version != null && Sinc.cambiado(base, paqueteMonitor(t).datos)) publicarAhora(); // hay cambios aquí: se fusionan al publicar
        else {
          const hubo = adoptarRemoto(t, r.datos, r, null);
          mon.version = r.version; mon.base = JSON.stringify(r.datos);
          guardar(false, true);
          if (hubo) { completarRemoto(t); refrescarVista(); }
        }
      }
    } catch (e) { /* sin conexión */ } finally { sincEnCurso = false; programarSinc(); }
  }

  // Abrir un torneo con el código de administrador (desde otro celular o desde internet).
  function hojaAbrirAdmin(codigoInicial) {
    abrirHoja(`<h3>Abrir como administrador</h3>
      <p class="nota" style="margin:0 0 10px">Pide al organizador el <b>código del torneo</b> y <b>tu código personal de administrador</b> (en su app: Ajustes › Administradores › Agregar administrador). Verás y podrás editar exactamente el mismo torneo; los cambios se sincronizan solos.</p>
      <label class="campo">Código del torneo<input id="adCod" class="codigo-in" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="QMB-482" value="${esc(codigoInicial || '')}"></label>
      <label class="campo">Código de administrador<input id="adClave" class="codigo-in" style="font-size:26px!important;letter-spacing:3px" maxlength="14" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX"></label>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>Abrir torneo</button></div>
      <p class="nota" id="adEst"></p>`, (pn) => {
      const cod = $('#adCod', pn), cla = $('#adClave', pn);
      cod.oninput = () => { let v = cod.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (v.length > 3) v = v.slice(0, 3) + '-' + v.slice(3); cod.value = v; };
      cla.oninput = () => { const v = cla.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); cla.value = v.replace(/(.{4})(?=.)/g, '$1-'); };
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-si]').onclick = async (ev) => {
        const c = Nube.normalizarCodigo(cod.value), k = Nube.normalizarClave(cla.value);
        const est = $('#adEst', pn);
        if (!c) { est.textContent = 'El código del torneo tiene 6 caracteres, como QMB-482.'; return; }
        if (!k) { est.textContent = 'El código de administrador tiene 12 caracteres (sin 0, 1, I, L ni O).'; return; }
        ev.currentTarget.disabled = true; est.textContent = 'Abriendo…';
        try {
          const r = await Nube.adminEntrar(c, k);
          if (!r || !r.ok) { est.textContent = r && r.motivo === 'no existe' ? 'No existe un torneo con ese código.' : 'El código de administrador no es correcto.'; ev.currentTarget.disabled = false; return; }
          const d = r.datos;
          if (!validarTorneo(d)) { est.textContent = 'Los datos del torneo no se pudieron leer.'; return; }
          const previo = db.torneos.find(x => x.id === d.id || (x.monitor && x.monitor.codigo === c));
          if (previo && previo.monitor && !previo.monitor.admin) { est.textContent = 'Este torneo ya está en este celular: es el original.'; ev.currentTarget.disabled = false; return; }
          const t = { id: d.id, nombre: d.nombre, deporte: d.deporte, config: d.config, equipos: [], partidos: [] };
          adoptarRemoto(t, d, r, null);
          t.monitor = { codigo: c, secreto: k, activo: true, admin: true, claveVista: cla.value, version: r.version, base: JSON.stringify(d), firmaEscudos: d.firmaEscudos || null, fotos: {} };
          for (const e of t.equipos) for (const j of e.jugadores || []) if (j.fotoRef) t.monitor.fotos[j.id] = j.fotoRef;
          if (previo) db.torneos = db.torneos.filter(x => x !== previo);
          db.torneos.push(t); db.actual = t.id;
          guardar(true, true); cerrarHoja();
          nav.pila = []; nav.tab = 'inicio'; render();
          toast('Torneo abierto. Los cambios se sincronizan con los otros dispositivos.', 5000);
          completarRemoto(t); programarSinc(3000); programarRecoger(2000);
        } catch (err) { est.textContent = err.message; ev.currentTarget.disabled = false; }
      };
    });
  }

  // ---------- Perfil del organizador ----------
  // Quien administra torneos se identifica una vez; el perfil se guarda en el servidor para el panel del creador de la app.
  const perfilListo = () => !!(db.perfil && db.perfil.nombre && db.perfil.foto && db.perfil.acepto);
  function nuevoUuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  const plataforma = () => { try { return Cap && Cap.getPlatform ? Cap.getPlatform() : 'web'; } catch (e) { return 'web'; } };

  let perfilEnCurso = false;
  async function registrarPerfil() {
    if (!Nube || !perfilListo() || perfilEnCurso || !db.perfil.pendiente) return;
    perfilEnCurso = true;
    const pf = db.perfil;
    try {
      await Nube.orgGuardar(pf.id, pf.token, { nombre: pf.nombre, celular: pf.celular, correo: pf.correo, municipio: pf.municipio, institucion: pf.institucion,
        foto: pf.fotoSubida === pf.foto ? null : pf.foto, acepto: true, plataforma: plataforma(), version: VERSION });
      pf.fotoSubida = pf.foto; pf.pendiente = false; pf.registrado = true;
      Nube.fijarOrg(pf.id); guardar(true, true); avisarUso(true);
    } catch (e) {
      if (/token incorrecto/.test(e.message)) { pf.id = nuevoUuid(); pf.token = Nube.nuevoSecreto(); pf.fotoSubida = null; pf.registrado = false; guardar(true, true); }
      setTimeout(() => { perfilEnCurso = false; registrarPerfil(); }, 60000); return;
    } finally { perfilEnCurso = false; }
  }

  let ultimoAviso = 0;
  function avisarUso(forzar) {
    if (!Nube || LINK || !db.dispositivo) return;
    if (!forzar && Date.now() - ultimoAviso < 30 * 60000) return;
    ultimoAviso = Date.now();
    const t = torneo();
    Nube.ping(db.dispositivo, nativo ? 'app' : 'web', VERSION, plataforma(), t && t.monitor && t.monitor.activo ? t.monitor.codigo : null).catch(() => { ultimoAviso = 0; });
  }

  function vistaPerfil(obligatorio) {
    const pf = Object.assign({ nombre: '', celular: '', correo: '', municipio: '', institucion: '', foto: '', acepto: false }, db.perfil || {});
    cabecera(obligatorio ? 'Bienvenido' : 'Mi perfil', 'Organizador de torneos');
    $view.innerHTML = `<div class="tarjeta">
      ${obligatorio ? '<h2>Identifícate como organizador</h2><p class="nota" style="margin:0 0 12px">Antes de crear o administrar torneos, cuéntanos quién eres. Se pide una sola vez y sirve para saber quién administra cada torneo.</p>' : '<h2>Tus datos</h2>'}
      <div class="perfil-foto"><button class="perfil-img" id="pfFoto" aria-label="Tomar o elegir foto">${pf.foto ? `<img src="${esc(pf.foto)}" alt="Tu foto">` : ICO.foto}</button>
        <div><b>Tu foto</b><p class="nota" style="margin:2px 0 0">Una foto de tu cara. La ven los demás administradores de tus torneos.</p></div></div>
      <label class="campo">Nombre completo<input id="pfNom" maxlength="80" autocomplete="name" value="${esc(pf.nombre)}" placeholder="Nombre y apellido"></label>
      <label class="campo">Celular o WhatsApp<input id="pfCel" inputmode="tel" maxlength="20" autocomplete="tel" value="${esc(pf.celular)}" placeholder="300 123 4567"></label>
      <label class="campo">Correo<input id="pfCor" type="email" inputmode="email" maxlength="120" autocomplete="email" value="${esc(pf.correo)}" placeholder="nombre@correo.com"></label>
      <label class="campo">Municipio<input id="pfMun" maxlength="80" value="${esc(pf.municipio)}" placeholder="Ej.: Quimbaya, Quindío"></label>
      <label class="campo">Institución, club o barrio<input id="pfIns" maxlength="120" value="${esc(pf.institucion)}" placeholder="Ej.: IE Simón Bolívar"></label>
      <label class="check-fila"><input type="checkbox" id="pfAcep" ${pf.acepto ? 'checked' : ''}><span>Autorizo el tratamiento de estos datos (Ley 1581 de 2012) solo para administrar Pitazo y que su creador me contacte por temas de la app. Puedo pedir que los corrijan o borren.</span></label>
      <p class="nota"><a href="https://benkosb.github.io/pitazo-monitor/privacidad.html" target="_blank" rel="noopener noreferrer">Política de privacidad</a></p>
      <p class="nota" id="pfEst" role="status"></p>
      <button class="btn naranja ancho" id="pfOk">${obligatorio ? 'Continuar' : 'Guardar'}</button>
      ${obligatorio ? '' : '<button class="btn claro ancho" id="pfNo" style="margin-top:8px">Cancelar</button>'}</div>`;
    let foto = pf.foto;
    $('#pfFoto').onclick = async () => {
      try {
        const src = await obtenerImagen('Tu foto');
        if (!src) return;
        foto = await redimensionar(src, 320, true);
        if (foto.length > 110000) foto = await redimensionar(src, 220, true);
        $('#pfFoto').innerHTML = `<img src="${esc(foto)}" alt="Tu foto">`;
      } catch (e) { toast(e.message); }
    };
    if ($('#pfNo')) $('#pfNo').onclick = () => atras();
    $('#pfOk').onclick = () => {
      const v = (id) => $(id).value.trim().replace(/\s+/g, ' ');
      const d = { nombre: v('#pfNom'), celular: v('#pfCel'), correo: v('#pfCor').toLowerCase(), municipio: v('#pfMun'), institucion: v('#pfIns') };
      const est = $('#pfEst');
      const falta = !foto ? 'Agrega tu foto.' : d.nombre.length < 5 || d.nombre.indexOf(' ') < 0 ? 'Escribe tu nombre y apellido.' :
        d.celular.replace(/\D/g, '').length < 7 ? 'Escribe un celular válido.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo) ? 'Escribe un correo válido.' :
        d.municipio.length < 3 ? 'Escribe tu municipio.' : d.institucion.length < 2 ? 'Escribe tu institución, club o barrio.' :
        !$('#pfAcep').checked ? 'Debes autorizar el tratamiento de los datos para continuar.' : '';
      if (falta) { est.textContent = falta; est.style.color = 'var(--rojo)'; return; }
      const previo = db.perfil || {};
      db.perfil = Object.assign({}, previo, d, { foto, acepto: true, pendiente: true, id: previo.id || nuevoUuid(), token: previo.token || Nube.nuevoSecreto() });
      guardar(true, true);
      registrarPerfil();
      if (obligatorio) { render(); toast('¡Listo, ' + d.nombre.split(' ')[0] + '! Ya puedes crear o administrar torneos.'); arranqueAdmin(); } else { atras(); toast('Perfil guardado.'); }
    };
  }

  // ---------- Administradores del torneo ----------
  const hayOtrosAdmins = (t) => !!(t.monitor && ((t.monitor.claves && Object.keys(t.monitor.claves).length) || (t.monitor.equipoAdmin && (t.monitor.equipoAdmin.admins || []).length)));
  const fechaCorta = (iso) => { try { return new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
  function avatar(nombre, foto) {
    return foto ? `<img class="avatar" src="${esc(foto)}" alt="">` : `<span class="avatar ini">${esc(((nombre || '?').trim()[0] || '?').toUpperCase())}</span>`;
  }
  async function cargarAdmins(t) {
    if (!Nube || !t.monitor || !t.monitor.activo) return;
    try {
      const r = await Nube.admins(t.monitor.codigo, t.monitor.secreto);
      t.monitor.equipoAdmin = r; t.monitor.equipoAdminHora = Date.now(); guardar(false, true);
      const caja = document.getElementById('listaAdmins');
      if (caja && torneo() === t) caja.innerHTML = htmlAdmins(t);
      enlazarAdmins(t);
    } catch (e) { if (e.clave && t.monitor.admin) { t.monitor.revocado = true; guardar(true, true); } }
  }
  function htmlAdmins(t) {
    const r = t.monitor.equipoAdmin;
    if (!r) return '<p class="nota">Cargando administradores…</p>';
    const duenoYo = !t.monitor.admin;
    const d = r.dueno;
    let h = `<div class="fila-admin">${avatar(d ? d.nombre : 'Organizador', d && d.foto)}<div class="fa-txt"><b>${esc(d ? d.nombre : duenoYo ? (db.perfil && db.perfil.nombre) || 'Tú' : 'Organizador')}</b><span>Creador del torneo${duenoYo ? ' · tú' : ''}${d && d.municipio ? ' · ' + esc(d.municipio) : ''}</span></div></div>`;
    for (const a of r.admins || []) {
      const nombre = a.nombre || a.etiqueta || 'Aún sin usar';
      const sub = (a.nombre && a.etiqueta ? 'Para: ' + esc(a.etiqueta) + ' · ' : '') + (a.ultimo_uso ? 'Activo ' + esc(fechaCorta(a.ultimo_uso)) : 'Todavía no ha entrado') + (a.yo ? ' · tú' : '');
      const guardada = duenoYo && t.monitor.claves && t.monitor.claves[a.id];
      h += `<div class="fila-admin">${avatar(nombre, a.foto)}<div class="fa-txt"><b>${esc(nombre)}</b><span>${sub}</span></div>
        ${guardada ? `<button class="mini" data-adsh="${esc(a.id)}" aria-label="Compartir código">${ICO.compartir}</button>` : ''}
        ${duenoYo ? `<button class="mini" data-adq="${esc(a.id)}" aria-label="Quitar administrador">${ICO.borrar}</button>` : ''}</div>`;
    }
    if (!(r.admins || []).length) h += '<p class="nota" style="margin:6px 0 0">Todavía no hay más administradores.</p>';
    return h;
  }
  function enlazarAdmins(t) {
    $$('[data-adsh]').forEach(b => { b.onclick = () => compartirTexto('Administrar ' + t.nombre, textoAdmin(t, t.monitor.claves[b.dataset.adsh])); });
    $$('[data-adq]').forEach(b => {
      b.onclick = async () => {
        if (!(await confirmar('Esa persona dejará de poder ver y editar el torneo. Los demás administradores siguen igual.', 'Quitar administrador', true))) return;
        try {
          await Nube.adminQuitar(t.monitor.codigo, t.monitor.secreto, b.dataset.adq);
          if (t.monitor.claves) delete t.monitor.claves[b.dataset.adq];
          guardar(true, true); toast('Administrador quitado.'); cargarAdmins(t);
        } catch (e) { toast(e.message); }
      };
    });
  }
  function hojaNuevoAdmin(t) {
    abrirHoja(`<h3>Nuevo administrador</h3>
      <p class="nota" style="margin:0 0 10px">Se crea un código personal para una sola persona. Al entrar, se identifica con su nombre y foto, y puedes quitarle el acceso cuando quieras sin afectar a los demás.</p>
      <label class="campo">¿Para quién es?<input id="naNom" maxlength="60" placeholder="Ej.: Sebas, profe de Educación Física"></label>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>Crear código</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-si]').onclick = async (ev) => {
        const etiqueta = $('#naNom', pn).value.trim();
        if (etiqueta.length < 2) { toast('Escribe para quién es el código.'); return; }
        ev.currentTarget.disabled = true;
        cerrarHoja();
        try {
          const r = await Nube.adminCrear(t.monitor.codigo, t.monitor.secreto, etiqueta);
          t.monitor.claves = t.monitor.claves || {}; t.monitor.claves[r.id] = r.clave;
          guardar(true, true); programarSinc(5000);
          abrirHoja(`<h3>Código para ${esc(etiqueta)}</h3><div class="codigo-monitor" style="font-size:32px;letter-spacing:3px">${esc(r.clave)}</div>
            <p class="nota" style="text-align:center;margin:4px 0 12px">Código del torneo: <b>${esc(t.monitor.codigo)}</b></p>
            <div class="fila-btns"><button class="btn claro" data-no>Cerrar</button><button class="btn naranja" data-si>${ICO.compartir} Compartir</button></div>`, (p2) => {
            p2.querySelector('[data-no]').onclick = cerrarHoja;
            p2.querySelector('[data-si]').onclick = () => compartirTexto('Administrar ' + t.nombre, textoAdmin(t, r.clave));
          }, () => { if (torneo() === t && nav.tab === 'ajustes') render(); cargarAdmins(t); });
        } catch (e) { toast('No se pudo crear: ' + e.message, 6000); }
      };
    });
  }

  // ---------- Transmisiones en vivo ----------
  // Un link general del torneo y, si se quiere, uno por partido. YouTube y Facebook se ven dentro del monitor;
  // TikTok e Instagram se abren en su app (botón y QR en el monitor).
  function textoPlataforma(a) {
    if (!a) return 'Pega un link de YouTube, Facebook, TikTok o Instagram.';
    const n = Envivo.nombre(a.plataforma);
    if (a.embed) return `${n}: se verá dentro del monitor.${a.plataforma === 'facebook' ? ' El video debe estar en Público; si no, el monitor mostrará el botón para abrirlo en Facebook.' : ''}`;
    if (a.plataforma === 'youtube') return 'YouTube: este link abre el canal. Para verlo dentro del monitor, usa el link del video en vivo (youtube.com/live/… o youtube.com/watch?v=…).';
    if (a.plataforma === 'facebook' && a.corto) return 'Facebook: este es un link corto para compartir y Facebook no deja verlo dentro del monitor (saldrá un botón y un QR). Para verlo dentro: en el video en vivo toca ⋯ → «Insertar» y pega aquí ese código, o pega el link completo (facebook.com/…/videos/…). El video debe estar en Público.';
    if (a.plataforma === 'facebook') return 'Facebook: este link se abrirá en la app de Facebook. Para verlo dentro del monitor, usa el link del video (facebook.com/…/videos/…) o el código «Insertar».';
    return `${n} no deja ver sus transmisiones dentro de otras páginas: el monitor mostrará un botón y un código QR para abrirla en ${n}.`;
  }
  function hojaTransmision(p) {
    const t = torneo();
    const actual = p ? p.transmision : t.transmision;
    abrirHoja(`<h3>${p ? 'Transmisión del partido' : 'Transmisión del torneo'}</h3>
      <p class="nota" style="margin:0 0 10px">${p ? esc(nombreEq(p.local)) + ' vs ' + esc(nombreEq(p.visita)) + '. Mientras este partido esté en juego, el monitor muestra esta transmisión.' : 'Se muestra en el monitor cuando no hay un partido con transmisión propia.'}</p>
      <label class="campo">Link de la transmisión<input id="trUrl" inputmode="url" autocomplete="off" spellcheck="false" placeholder="Link o código «Insertar»" value="${esc(actual ? actual.url : '')}"></label>
      <p class="nota" id="trInfo" role="status"></p>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button>${actual ? '<button class="btn claro" data-quitar>Quitar</button>' : ''}<button class="btn naranja" data-si>Guardar</button></div>`, (pn) => {
      const inp = $('#trUrl', pn), info = $('#trInfo', pn);
      const ver = () => { const a = inp.value.trim() ? Envivo.analizar(inp.value) : null; info.textContent = inp.value.trim() && !a ? 'Ese link no es de YouTube, Facebook, TikTok ni Instagram.' : textoPlataforma(a); info.style.color = inp.value.trim() && !a ? 'var(--rojo)' : ''; return a; };
      inp.oninput = ver; ver();
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      const fijar = (v) => { if (p) { if (v) p.transmision = v; else delete p.transmision; } else if (v) t.transmision = v; else delete t.transmision; guardar(true); cerrarHoja(); render(); };
      if (pn.querySelector('[data-quitar]')) pn.querySelector('[data-quitar]').onclick = () => { fijar(null); toast('Transmisión quitada.'); };
      pn.querySelector('[data-si]').onclick = () => {
        const a = ver();
        if (!a) { toast('Revisa el link.'); return; }
        fijar({ url: a.url, plataforma: a.plataforma });
        toast(t.monitor && t.monitor.activo ? 'Listo: el monitor ya puede mostrar la transmisión.' : 'Guardado. Publica el torneo en el monitor para que el público la vea.', 5000);
      };
    });
  }
  $acc.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-trans]');
    if (b) { const p = partido(b.dataset.trans); if (p) hojaTransmision(p); }
  });

  // ---------- Noticias del torneo ----------
  const fechaNoticia = (ms) => { try { return new Date(ms).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
  const noticiasDe = (t) => (t.noticias || []).slice().sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
  function tarjetaNoticia(n, completa) {
    const pp = n.partido && partido(n.partido);
    const parr = String(n.texto || '').split(/\n\n+/);
    return `<div class="tarjeta noticia-t" ${completa ? '' : `data-not="${esc(n.id)}"`}>
      <div class="nota" style="margin:0 0 4px">${esc(fechaNoticia(n.fecha))}${n.auto && !n.editada ? ' · automática' : n.editada ? ' · editada' : ''}</div>
      ${pp ? `<div class="not-eqs">${escudo(pp.local, 22)}${escudo(pp.visita, 22)}</div>` : ''}
      <h3 class="not-tit">${esc(n.titulo)}</h3>
      ${(completa ? parr : parr.slice(0, 1)).map(x => `<p class="not-txt">${esc(x)}</p>`).join('')}
      ${completa ? `<div class="fila-btns" style="margin-top:8px"><button class="btn suave" data-ned="${esc(n.id)}">${ICO.lapiz} Editar</button><button class="btn claro" data-nq="${esc(n.id)}">${ICO.borrar} Quitar</button></div>` : ''}</div>`;
  }
  function vistaNoticiasTorneo() {
    const t = torneo();
    cabecera('Noticias', t.nombre, `<button class="icono" id="nNueva" aria-label="Escribir noticia">${ICO.mas}</button>`);
    const ns = noticiasDe(t);
    $view.innerHTML = `<p class="nota" style="margin:0 0 10px">Cada partido terminado genera su crónica con el resultado, ${fam() === 'goles' ? 'los goles, ' : ''}las expulsiones y la figura. Puedes editarlas o quitarlas, y escribir otras. ${t.monitor && t.monitor.activo ? 'Se ven en el monitor.' : 'Se verán en el monitor cuando publiques el torneo.'}</p>` +
      (ns.length ? ns.map(n => tarjetaNoticia(n, true)).join('') : '<div class="vacio-msg"><strong>Aún no hay noticias</strong>Aparecen solas cuando termina cada partido.</div>');
    $('#nNueva').onclick = () => hojaNoticia(null);
    $$('[data-ned]').forEach(b => { b.onclick = () => hojaNoticia(t.noticias.find(n => n.id === b.dataset.ned)); });
    $$('[data-nq]').forEach(b => {
      b.onclick = async () => {
        const n = t.noticias.find(x => x.id === b.dataset.nq);
        if (!n || !(await confirmar('La noticia deja de verse en el monitor.', 'Quitar noticia', true))) return;
        if (n.partido) { t.noticiasQuitadas = t.noticiasQuitadas || {}; t.noticiasQuitadas[n.partido] = true; }
        t.noticias = t.noticias.filter(x => x !== n);
        guardar(true); render(); toast('Noticia quitada.');
      };
    });
  }
  function hojaNoticia(n) {
    const t = torneo();
    abrirHoja(`<h3>${n ? 'Editar noticia' : 'Nueva noticia'}</h3>
      <label class="campo">Título<input id="nTit" maxlength="140" value="${esc(n ? n.titulo : '')}"></label>
      <label class="campo">Texto<textarea id="nTxt" rows="9" maxlength="4000">${esc(n ? n.texto : '')}</textarea></label>
      ${n && n.auto && !n.editada ? '<p class="nota">Al editarla deja de actualizarse sola si cambia el resultado.</p>' : ''}
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>Guardar</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-si]').onclick = () => {
        const tit = $('#nTit', pn).value.trim(), txt = $('#nTxt', pn).value.trim().replace(/\r/g, '');
        if (tit.length < 4) { toast('Escribe un título.'); return; }
        if (n) { n.titulo = tit; n.texto = txt; n.editada = true; delete n.firma; } else {
          t.noticias = t.noticias || [];
          t.noticias.push({ id: 'm-' + T.uid(), auto: false, titulo: tit, texto: txt, fecha: Date.now(), autor: db.perfil && db.perfil.nombre });
        }
        guardar(true); cerrarHoja(); render(); toast('Noticia guardada.');
      };
    });
  }

  function textoAdmin(t, clave) {
    return `Administra el torneo «${t.nombre}» en Pitazo.\n\nDesde internet: ${MONITOR_URL}admin.html#${t.monitor.codigo.replace('-', '')}\nO en la app Pitazo: Ajustes › Abrir con código de administrador.\n\nCódigo del torneo: ${t.monitor.codigo}\nTu código personal de administrador: ${clave}\n\nEs solo para ti: con él se puede editar todo el torneo.`;
  }

  async function compartirMonitor(t) {
    const texto = `Sigue el torneo «${t.nombre}» en vivo: resultados, tablas y goleadores.\n${enlaceMonitor(t)}\nCódigo: ${t.monitor.codigo} (sirve también en la app Pitazo Monitor).`;
    try {
      if (Share) await Share.share({ title: t.nombre, text: texto, dialogTitle: 'Compartir el monitor' });
      else if (navigator.share) await navigator.share({ title: t.nombre, text: texto });
      else { await navigator.clipboard.writeText(texto); toast('Texto copiado.'); }
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) toast('No se pudo compartir.'); }
  }
  // ---------- Links para árbitros y delegados ----------
  const urlArbitro = (tk) => MONITOR_URL + 'planillar.html#' + tk;
  const urlConsulta = (tk) => MONITOR_URL + 'arbitro.html#' + tk;
  const urlInscribir = (tk) => MONITOR_URL + 'inscribir.html#' + tk;
  const vigente = (l) => l && new Date(l.expira).getTime() > Date.now();
  const linksActivos = (t) => ((t && t.links) || []).filter(vigente);
  const linkDePartido = (t, pid) => linksActivos(t).find(l => l.tipo === 'arbitro' && (l.partidos || []).indexOf(pid) >= 0) || null;
  const linkDeEquipo = (t, eid) => linksActivos(t).find(l => l.tipo === 'inscripcion' && l.equipo === eid) || null;
  function venceTxt(l) {
    const d = new Date(l.expira);
    return d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }

  async function compartirTexto(titulo, texto) {
    try {
      if (Share) await Share.share({ title: titulo, text: texto, dialogTitle: titulo });
      else if (navigator.share) await navigator.share({ title: titulo, text: texto });
      else { await navigator.clipboard.writeText(texto); toast('Texto copiado.'); }
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) toast('No se pudo compartir.'); }
  }

  // Los links necesitan que el torneo esté publicado (código y clave en el servidor).
  async function asegurarMonitor(t, para) {
    if (t.monitor && t.monitor.activo) return true;
    if (!(await confirmar('Para ' + (para || 'usar links') + ' hay que publicar el torneo en el monitor (con un código). Cualquiera con el código podrá ver resultados y tablas.', 'Publicar'))) return false;
    await activarMonitor(t);
    return !!(t.monitor && t.monitor.activo && estadoPub.ok);
  }

  function textoLinkArbitro(t, l) {
    const ps = (l.partidos || []).map(partido).filter(Boolean).map(p => '• ' + nombreEq(p.local) + ' vs ' + nombreEq(p.visita)).join('\n');
    if (l.tipo === 'consulta') {
      return `${l.nombre ? 'Hola ' + l.nombre + '. ' : ''}Tu libreta de árbitro para «${t.nombre}» (vence ${venceTxt(l)}):\n${ps}\n\n${urlConsulta(l.token)}\n\nSi tienes la app Pitazo Árbitro, pega este link en ella. Si no, ábrelo en el celular: no hay que instalar nada. Ahí llevas tu libreta, tu cronómetro y ves en vivo lo que anota el coordinador.`;
    }
    return `${l.nombre ? 'Hola ' + l.nombre + '. ' : ''}Link para planillar en «${t.nombre}» (vence ${venceTxt(l)}):\n${ps}\n\n${urlArbitro(l.token)}\n\nÁbrelo en el celular: no hay que instalar nada. Lo que registres es lo oficial y se ve en vivo en el monitor.`;
  }

  function hojaLinkArbitro(pre) {
    const t = torneo();
    const lista = V.ordenados(t).filter(p => p.estado !== 'finalizado');
    if (!lista.length) { toast('No hay partidos por jugar.'); return; }
    const sel = new Set(pre || []);
    let horas = 24, modo = 'consulta';
    const fila = (p) => `<label class="chk"><input type="checkbox" data-p="${esc(p.id)}" ${sel.has(p.id) ? 'checked' : ''}><span><b>${esc(nombreEq(p.local))} vs ${esc(nombreEq(p.visita))}</b><small>${esc(V.nombreFase(p))}${linkDePartido(t, p.id) ? ' · ya tiene link' : ''}</small></span></label>`;
    abrirHoja(`<h3>Link para el árbitro</h3>
      <div class="paso-t">¿Para qué es el link?</div>
      <div class="lista-chk modos-link">
        <label class="chk"><input type="radio" name="lkModo" value="consulta" checked><span><b>Libreta del árbitro</b><small>Para la app Pitazo Árbitro. Ve lo oficial y lleva sus anotaciones; el partido lo sigues anotando tú (o tu coordinador) en Pitazo.</small></span></label>
        <label class="chk"><input type="radio" name="lkModo" value="arbitro"><span><b>Planillar el partido</b><small>Quien tenga el link anota lo oficial desde su celular. Mientras esté activo, ese partido no se anota desde tu Pitazo.</small></span></label>
      </div>
      <label class="campo">Nombre del árbitro (opcional)<input id="lkNom" maxlength="40" placeholder="Ej.: Sebastián"></label>
      <div class="paso-t">Vence en</div><div class="chips">${[[6, '6 horas'], [24, '1 día'], [72, '3 días'], [168, '1 semana']].map(([h, x]) => `<button class="chip ${h === horas ? 'on' : ''}" data-h="${h}">${x}</button>`).join('')}</div>
      <div class="paso-t">Partidos</div><div class="lista-chk">${lista.map(fila).join('')}</div>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>Crear link</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      $$('[data-h]', pn).forEach(b => { b.onclick = () => { horas = +b.dataset.h; $$('[data-h]', pn).forEach(x => x.classList.toggle('on', x === b)); }; });
      $$('[name=lkModo]', pn).forEach(r => { r.onchange = () => { modo = r.value; }; });
      pn.querySelector('[data-si]').onclick = async (ev) => {
        const ids = $$('[data-p]', pn).filter(c => c.checked).map(c => c.dataset.p);
        if (!ids.length) { toast('Elige al menos un partido.'); return; }
        const nombre = $('#lkNom', pn).value.trim();
        ev.currentTarget.disabled = true;
        cerrarHoja();
        if (!(await asegurarMonitor(t))) return;
        try {
          const r = await Nube.linkCrear(t.monitor.codigo, t.monitor.secreto, modo, ids, null, horas, nombre);
          const l = { token: r.token, tipo: modo, partidos: ids, equipo: null, nombre: nombre, expira: r.expira };
          t.links = linksActivos(t).concat([l]);
          await publicarAntes(t);
          guardar(true, true); render(); programarRecoger(4000);
          compartirTexto(modo === 'consulta' ? 'Libreta del árbitro' : 'Link para planillar', textoLinkArbitro(t, l));
        } catch (e) { toast('No se pudo crear el link: ' + e.message, 6000); }
      };
    });
  }

  // Publica ya para que el árbitro/delegado vea los datos más recientes.
  async function publicarAntes(t) {
    if (!t.monitor || !t.monitor.activo) return;
    clearTimeout(tPub);
    // Usa la publicación normal, que revisa la versión y fusiona si otro administrador publicó antes.
    for (let i = 0; pubEnCurso && i < 40; i++) await new Promise(r => setTimeout(r, 250));
    await publicarAhora();
  }

  async function quitarLink(t, l) {
    try { await Nube.linkRevocar(t.monitor.codigo, t.monitor.secreto, l.token); } catch (e) { toast('No se pudo desactivar: ' + e.message); return false; }
    await recoger(true); // trae lo último que alcanzó a mandar
    t.links = linksActivos(t).filter(x => x.token !== l.token);
    guardar(true, true);
    return true;
  }

  async function hojaLinkInscripcion(e) {
    const t = torneo();
    let l = linkDeEquipo(t, e.id);
    if (!l) {
      if (!(await asegurarMonitor(t))) return;
      try {
        await publicarAntes(t);
        const r = await Nube.linkCrear(t.monitor.codigo, t.monitor.secreto, 'inscripcion', [], e.id, 168, null);
        l = { token: r.token, tipo: 'inscripcion', partidos: [], equipo: e.id, nombre: '', expira: r.expira };
        t.links = linksActivos(t).concat([l]); guardar(true, true); programarRecoger(10000);
      } catch (err) { toast('No se pudo crear el link: ' + err.message, 6000); return; }
    }
    compartirTexto('Inscripción de ' + e.nombre, `Inscripción de «${e.nombre}» en el torneo «${t.nombre}».\nEntra al link, escribe los jugadores (nombre, número y foto si quieres) y toca Enviar. Vence ${venceTxt(l)}.\n\n${urlInscribir(l.token)}`);
    render();
  }

  // ---------- Convocatoria, árbitros y planilla oficial ----------
  // Partido abierto en pantalla (para filtrar jugadores a los que llegaron).
  function tarjetaCuerpo(e) {
    const cu = e.cuerpo || {};
    return `<details class="tarjeta"><summary><b>Cuerpo técnico y uniforme</b> <span class="nota">(sale en la planilla)</span></summary>
      ${[['dt', 'Director técnico (D.T.)'], ['at', 'Asistente técnico'], ['delegado', 'Delegado'], ['color', 'Color del uniforme']].map(([k, et]) => `<label class="campo">${et}<input data-cu="${k}" maxlength="60" value="${esc(cu[k] || '')}"></label>`).join('')}</details>`;
  }
  function partidoEnPantalla() {
    const a = nav.pila[nav.pila.length - 1];
    return a && a.tipo === 'partido' ? partido(a.id) : null;
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ausentes]');
    if (!b) return;
    const g = b.previousElementSibling;
    if (g) g.classList.add('con-ausentes');
    b.remove();
  });
  const OFICIALES = [['arbitro', 'Árbitro'], ['arbitro2', 'Segundo árbitro'], ['arbitro3', 'Tercer árbitro'], ['crono', 'Cronometrador'], ['coord', 'Coordinador']];
  function tarjetaConvocatoria(p) {
    if (fam() === 'ajedrez' || DP.etiquetas(torneo()).modo !== 'equipo') return '';
    const lado = (eq) => {
      const e = equipo(eq);
      if (!e || !e.jugadores.length) return `<p class="nota">${esc(nombreEq(eq))} no tiene jugadores inscritos.</p>`;
      const conv = p.convocados && Array.isArray(p.convocados[eq]) ? new Set(p.convocados[eq]) : null;
      const n = conv ? e.jugadores.filter(j => conv.has(j.id)).length : e.jugadores.length;
      return `<div class="conv-eq"><div class="conv-cab">${escudo(eq, 22)}<b>${esc(nombreEq(eq))}</b><span class="nota" style="margin:0">${n} de ${e.jugadores.length}</span>
        <button class="btn-link" data-convtodos="${esc(eq)}">${n === e.jugadores.length ? 'Ninguno' : 'Todos'}</button></div>
        <div class="conv-lista">${e.jugadores.map(j => `<button class="conv-j ${!conv || conv.has(j.id) ? 'on' : ''}" data-conv="${esc(eq)}:${esc(j.id)}"><b>${j.numero == null ? '·' : esc(j.numero)}</b>${esc(j.nombre)}</button>`).join('')}</div></div>`;
    };
    return `<div class="tarjeta"><h2>¿Quiénes llegaron?</h2><p class="nota" style="margin:0 0 8px">Desmarca a los que no vinieron: no saldrán al anotar goles y tarjetas ni en la planilla.</p>${lado(p.local)}${lado(p.visita)}</div>`;
  }
  // Titulares (opcional): sirven para mostrar la alineación y para saber quién puede salir en un cambio.
  function tarjetaTitulares(p) {
    const n = torneo().config.jugadoresCancha;
    if (!(n > 0) || DP.etiquetas(torneo()).modo !== 'equipo') return '';
    const fila = (eq) => {
      const l = (p.titulares && p.titulares[eq]) || [];
      return `<div class="tit-fila">${escudo(eq, 22)}<b>${esc(nombreEq(eq))}</b><button class="btn suave" data-tit="${esc(eq)}">${l.length ? l.length + ' de ' + n : 'Elegir'}</button></div>`;
    };
    return `<div class="tarjeta"><h2>Titulares <small style="font-weight:400;font-size:14px">(opcional)</small></h2>${fila(p.local)}${fila(p.visita)}<p class="nota" style="margin:4px 0 0">La alineación se ve en el monitor.</p></div>`;
  }
  function hojaTitulares(p, eq) {
    const n = torneo().config.jugadoresCancha, sel = new Set((p.titulares && p.titulares[eq]) || []);
    const susp = T.suspensiones(torneo());
    const conv = p.convocados && Array.isArray(p.convocados[eq]) ? new Set(p.convocados[eq]) : null;
    const js = (equipo(eq) || { jugadores: [] }).jugadores.filter(j => !conv || conv.has(j.id));
    for (const id of [...sel]) if (!js.some(j => j.id === id)) sel.delete(id);
    const dibujar = (pn) => {
      pn.innerHTML = `<h3>Titulares de ${esc(nombreEq(eq))}</h3><p class="nota" style="margin:0 0 8px"><b>${sel.size} de ${n}</b>${sel.size > n ? ' · te pasaste' : ''}</p>
        <div class="jugadores-g">${js.map(j => `<button class="jbtn ${sel.has(j.id) ? 'on' : ''} ${susp[j.id] && susp[j.id].pendientes > 0 ? 'susp' : ''}" aria-pressed="${sel.has(j.id)}" data-tj="${esc(j.id)}"><b>${j.numero == null ? '·' : esc(j.numero)}</b><span>${esc(j.nombre)}${j.arquero ? ' (A)' : ''}${susp[j.id] && susp[j.id].pendientes > 0 ? ' · suspendido' : ''}</span></button>`).join('') || '<p class="nota">Este equipo no tiene jugadores inscritos.</p>'}</div>
        <div class="fila-btns"><button class="btn claro" data-no>${sel.size ? 'Quitar alineación' : 'Cancelar'}</button><button class="btn verde" data-ok ${sel.size && sel.size <= n ? '' : 'disabled'}>Guardar</button></div>`;
      $$('[data-tj]', pn).forEach(b => { b.onclick = () => { const id = b.dataset.tj; if (sel.has(id)) sel.delete(id); else sel.add(id); dibujar(pn); }; });
      const fin = () => { if (p.titulares && !Object.keys(p.titulares).length) delete p.titulares; guardar(true); cerrarHoja(); render(); };
      pn.querySelector('[data-no]').onclick = () => { if (!sel.size) { cerrarHoja(); return; } if (p.titulares) delete p.titulares[eq]; fin(); };
      pn.querySelector('[data-ok]').onclick = () => { p.titulares = p.titulares || {}; p.titulares[eq] = [...sel]; fin(); };
    };
    abrirHoja('', dibujar);
  }
  function hojaCambio(p, eq) {
    const t = torneo(), c = t.config, op = T.opcionesCambio(t, p, eq), st = { sale: null, entra: null };
    const usados = T.cambiosHechos(p, eq);
    if (!op.salen.length || !op.entran.length) { toast(op.entran.length ? 'No hay jugadores en la cancha para sacar.' : 'No quedan suplentes disponibles.'); return; }
    const dibujar = (pn) => {
      pn.innerHTML = `<h3>Cambio en ${esc(nombreEq(eq))}</h3>
        <p class="nota" style="margin:0 0 8px">${c.maxCambios > 0 ? `<b>${usados} de ${c.maxCambios}</b> cambios hechos.${usados >= c.maxCambios ? ' <b style="color:var(--rojo)">Ya completó el máximo del torneo.</b>' : ''}` : usados + (usados === 1 ? ' cambio hecho.' : ' cambios hechos.')}</p>
        <div class="paso-t">Sale</div><div id="cbS">${gridJugadores(eq, st.sale, { solo: op.salen })}</div>
        <div class="paso-t">Entra</div><div id="cbE">${gridJugadores(eq, st.entra, { solo: op.entran.filter(x => x !== st.sale) })}</div>
        <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok ${st.sale && st.entra ? '' : 'disabled'}>Hacer el cambio</button></div>`;
      $$('#cbS [data-j]', pn).forEach(b => { b.onclick = () => { st.sale = b.dataset.j; if (st.entra === st.sale) st.entra = null; dibujar(pn); }; });
      $$('#cbE [data-j]', pn).forEach(b => { b.onclick = () => { st.entra = b.dataset.j; if (st.entra === st.sale) st.sale = null; dibujar(pn); }; });
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        const arq = T.arqueroEnCancha(p, eq, Infinity);
        registrar(p, { tipo: 'cambio', equipo: eq, jugador: st.entra, sale: st.sale });
        vibrar(); cerrarHoja(); render();
        toast(arq === st.sale ? 'Salió el arquero: registra quién ataja ahora.' : 'Cambio registrado.', arq === st.sale ? 5000 : 2500);
      };
    };
    abrirHoja('', dibujar);
  }
  function enlazarConvocatoria(p) {
    $$('[data-tit]').forEach(b => { b.onclick = () => hojaTitulares(p, b.dataset.tit); });
    const todos = (eq) => (equipo(eq) || { jugadores: [] }).jugadores.map(j => j.id);
    const lista = (eq) => { p.convocados = p.convocados || {}; if (!Array.isArray(p.convocados[eq])) p.convocados[eq] = todos(eq); return p.convocados[eq]; };
    $$('[data-conv]').forEach(b => {
      b.onclick = () => {
        const [eq, jid] = b.dataset.conv.split(':');
        const l = lista(eq), i = l.indexOf(jid);
        if (i >= 0) l.splice(i, 1); else l.push(jid);
        if (l.length === todos(eq).length) delete p.convocados[eq];
        guardar(true); render();
      };
    });
    $$('[data-convtodos]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.convtodos; p.convocados = p.convocados || {};
        const l = p.convocados[eq];
        if (!Array.isArray(l)) p.convocados[eq] = []; else delete p.convocados[eq];
        guardar(true); render();
      };
    });
  }
  function camposOficiales(p, pre) {
    const of = p.oficiales || {};
    return OFICIALES.map(([k, et]) => `<label class="campo">${et}<input data-of="${k}" maxlength="60" value="${esc(of[k] || '')}" id="${pre}${k}"></label>`).join('');
  }
  function leerOficiales(p, raiz) {
    p.oficiales = p.oficiales || {};
    $$('[data-of]', raiz).forEach(i => { const v = i.value.trim().replace(/\s+/g, ' ').slice(0, 60); if (v) p.oficiales[i.dataset.of] = v; else delete p.oficiales[i.dataset.of]; });
    if (!Object.keys(p.oficiales).length) delete p.oficiales;
  }
  async function compartirArchivo(bytes, nombre, mime, texto) {
    let b64 = ''; for (let i = 0; i < bytes.length; i += 0x8000) b64 += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    b64 = btoa(b64);
    try {
      if (FS && Share) {
        const w = await FS.writeFile({ path: nombre, data: b64, directory: 'CACHE' });
        await Share.share({ title: texto, text: texto, files: [w.uri], dialogTitle: 'Compartir ' + nombre });
      } else if (!(await compartirArchivoWeb(new Blob([bytes], { type: mime }), nombre, mime, texto))) descargar('data:' + mime + ';base64,' + b64, nombre);
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) toast('No se pudo compartir el archivo.'); }
  }
  // Sube lo que escribió este coordinador. Si otro administrador lo cambió antes, se guarda su texto para elegir.
  let enviandoNov = false;
  async function enviarNovedades(t) {
    if (LINK || enviandoNov || !Nube || !t.monitor || !t.monitor.activo) return;
    const ids = Nov.porEnviar(t);
    if (!ids.length) return;
    enviandoNov = true;
    try {
      for (const id of ids) {
        const antes = t.novedades[id];
        const r = await Nube.novedadGuardar(t.monitor.codigo, t.monitor.secreto, id, antes.texto, antes.v);
        if (r && !r.conflicto && t.novedades[id] !== antes) { t.novedades[id].v = r.version; continue; } // se volvió a editar mientras se enviaba
        if (Nov.recibirTexto(t, r) && r.conflicto) toast('Otro administrador también escribió novedades de un partido. Abre su planilla para elegir el texto.', 7000);
      }
      guardar(false, true);
    } catch (e) { /* sin conexión: se reintenta al recoger */ } finally { enviandoNov = false; }
  }

  // Link «Planillar el partido»: en qué va lo que el árbitro mandó.
  function estadoLinkNov(p) {
    const i = Nov.deEste(torneo(), p.id).pop();
    if (!i) return 'El organizador las aprueba antes de que salgan en la planilla oficial.';
    if (i.estado === 'devuelto') return 'El organizador las devolvió: ' + esc(i.motivo || '') + ' Corrígelas y vuelve a enviarlas.';
    return i.estado === 'aprobado' ? 'Aprobadas por el organizador.' : 'Enviadas: falta que el organizador las apruebe.';
  }

  // Revisión de lo que mandó el árbitro: aprobar (y decidir el texto de la planilla) o devolver.
  function tarjetaInforme(i) {
    const p = partido(i.partido); if (!p) return '';
    const sub = [i.arbitro, i.difs && i.difs.length ? i.difs.length + (i.difs.length === 1 ? ' diferencia' : ' diferencias') : ''].filter(Boolean).join(' · ');
    return `<div class="tarjeta borde-edit" style="display:flex;gap:10px;align-items:center"><div style="flex:1;min-width:0"><b>Novedades del árbitro</b><div class="nota" style="margin:0">${esc(nombreEq(p.local))} vs ${esc(nombreEq(p.visita))}${sub ? ' · ' + esc(sub) : ''}</div></div><button class="btn naranja" data-inf="${esc(i.id)}">Revisar</button></div>`;
  }
  function enlazarInformes() {
    $$('[data-inf]').forEach(b => { b.onclick = () => { const i = (torneo().informes || {})[b.dataset.inf]; if (i) hojaInforme(i); }; });
  }
  function hojaInforme(i) {
    const t = torneo(), p = partido(i.partido);
    if (!p) return;
    const m = mk(p), mio = Nov.texto(t, p.id), suyo = String(i.texto || '');
    const difs = Array.isArray(i.difs) ? i.difs : [];
    const chocan = !!(mio && suyo && Nov.unir(mio, suyo) !== mio);
    let modo = chocan ? null : 'arbitro';
    abrirHoja(`<h3>Novedades del árbitro</h3>
      <p class="nota" style="margin:0 0 8px"><b>${esc(nombreEq(p.local))} ${m[p.local]} - ${m[p.visita]} ${esc(nombreEq(p.visita))}</b><br>${i.arbitro ? 'Enviadas por <b>' + esc(i.arbitro) + '</b> · ' : ''}${esc(new Date(i.actualizado).toLocaleString('es-CO'))}</p>
      ${difs.length ? `<div class="aviso-suave"><b>Reporta que no coincide:</b><div class="tabla-wrap" style="margin:8px 0"><table class="t"><thead><tr><th class="izq">Dato</th><th>Árbitro</th><th>Oficial</th></tr></thead><tbody>${difs.map(d => `<tr><td class="izq">${esc(d.que)}<small class="nota" style="display:block;margin:0">${esc(d.equipo)}</small></td><td><b>${esc(d.mia)}</b></td><td>${esc(d.of)}</td></tr>`).join('')}</tbody></table></div>El marcador no cambia solo. Si el árbitro tiene razón, corrige el partido.</div>` : ''}
      <div class="paso-t">Lo que escribió</div><div class="tarjeta" style="white-space:pre-wrap;margin-bottom:12px" id="infTxt">${suyo ? esc(suyo) : '<span class="nota">No escribió novedades, solo reportó las diferencias.</span>'}</div>
      ${chocan ? `<div class="aviso-suave"><b>Ya habías escrito otra cosa:</b><p style="margin:4px 0 8px;white-space:pre-wrap">${esc(mio)}</p>¿Qué sale en la planilla?</div>
      <div class="chips" id="infModo"><button class="chip" data-mo="arbitro">Lo del árbitro</button><button class="chip" data-mo="mio">Lo mío</button><button class="chip" data-mo="ambos">Los dos</button></div>` : ''}
      <label class="campo">Así saldrá en la planilla<textarea id="infFin" rows="5" ${chocan ? 'disabled placeholder="Elige primero una opción."' : ''}>${chocan ? '' : esc(suyo ? Nov.unir(mio, suyo) : mio)}</textarea></label>
      <p class="nota" id="infMsg" role="status" style="margin:-4px 0 10px">Si cambias el texto, el árbitro verá cómo quedó.</p>
      <label class="campo">Mensaje para el árbitro <span class="nota">(obligatorio si lo devuelves)</span><input id="infMot" maxlength="300" placeholder="Ej.: falta el minuto de la expulsión"></label>
      <div class="fila-btns"><button class="btn claro" data-dev>Devolver</button><button class="btn verde" data-apr ${chocan ? 'disabled' : ''}>Aprobar</button></div>`, (pn) => {
      const fin = $('#infFin', pn), msg = $('#infMsg', pn), apr = pn.querySelector('[data-apr]');
      const contar = () => { const n = fin.value.trim().length; const mal = n > Nov.MAX; msg.textContent = mal ? 'Te pasaste por ' + (n - Nov.MAX) + ' letras: el máximo es ' + Nov.MAX + '.' : (Nov.necesitaHoja(fin.value) ? 'Es largo: el informe completo saldrá en una hoja adicional. ' : '') + 'Si cambias el texto, el árbitro verá cómo quedó.'; msg.style.color = mal ? 'var(--rojo)' : ''; apr.disabled = mal || !modo; };
      fin.oninput = contar; if (!chocan) contar();
      $$('[data-mo]', pn).forEach(b => { b.onclick = () => {
        modo = b.dataset.mo; $$('[data-mo]', pn).forEach(x => x.classList.toggle('on', x === b));
        fin.disabled = false; fin.value = modo === 'mio' ? mio : modo === 'ambos' ? Nov.unir(mio, suyo) : suyo; contar();
      }; });
      const resolver = async (accion) => {
        const mot = $('#infMot', pn).value.trim();
        if (accion === 'devolver' && mot.length < 3) { $('#infMot', pn).focus(); toast('Escribe por qué lo devuelves.'); return; }
        const bs = $$('[data-dev],[data-apr]', pn); bs.forEach(b => { b.disabled = true; });
        try {
          const r = await Nube.informeResolver(t.monitor.codigo, t.monitor.secreto, i.id, i.version, accion, fin.value.trim(), mot);
          if (r.informe) Nov.recibirInforme(t, r.informe);
          if (r.novedad) t.novedades = Object.assign({}, t.novedades, { [r.novedad.partido]: { texto: r.novedad.texto, v: r.novedad.version } });
          guardar(true, true); cerrarHoja(); render();
          toast(r.conflicto ? 'Esto cambió mientras lo revisabas. Ábrelo de nuevo.' : accion === 'aprobar' ? 'Aprobadas: ya salen en la planilla.' : 'Devueltas al árbitro.', 4000);
        } catch (e) { toast('No se pudo guardar: ' + e.message, 6000); bs.forEach(b => { b.disabled = false; }); contar(); }
      };
      pn.querySelector('[data-dev]').onclick = () => resolver('devolver');
      apr.onclick = () => resolver('aprobar');
    });
  }

  function hojaPlanilla(p) {
    const t = torneo();
    const porRevisar = LINK ? [] : Nov.pendientes(t, p.id), otroTxt = LINK ? null : Nov.otro(t, p.id);
    abrirHoja(`<h3>Planilla oficial</h3>
      <p class="nota" style="margin:0 0 8px">Se arma con los jugadores que llegaron, los goles, las tarjetas con su minuto, las faltas acumulativas y los tiempos muertos. Completa los oficiales del partido si faltan.</p>
      ${camposOficiales(p, 'po')}
      ${porRevisar.length ? `<div class="aviso-suave"><b>El árbitro mandó novedades y no las has revisado.</b> No saldrán en la planilla hasta que las apruebes.<button class="btn naranja ancho" data-rev style="margin-top:8px">Revisar novedades</button></div>` : ''}
      ${otroTxt ? `<div class="aviso-suave"><b>Otro administrador escribió:</b><p style="margin:4px 0 8px;white-space:pre-wrap">${esc(otroTxt.texto || '(nada)')}</p><div class="fila-btns"><button class="btn claro" data-otro>Usar ese</button><button class="btn claro" data-ambos>Usar los dos</button></div><p class="nota" style="margin:8px 0 0">Si no eliges, queda el tuyo.</p></div>` : ''}
      <label class="campo">Novedades y observaciones de los árbitros <span class="nota">(opcional)</span><textarea id="poNov" rows="5" maxlength="${Nov.MAX}" placeholder="Incidentes, protestas, lesiones, informe arbitral… Si lo dejas vacío, la planilla trae los renglones para escribir a mano.">${esc(Nov.texto(t, p.id))}</textarea></label>
      <p class="nota" id="poHoja" role="status" style="margin:-4px 0 10px"></p>
      <p class="nota" style="margin:-4px 0 10px">${LINK ? estadoLinkNov(p) : 'Privado: solo lo ven los administradores del torneo y quien reciba la planilla.'}</p>
      ${LINK ? '<button class="btn suave ancho" data-envnov style="margin-bottom:10px">Enviar novedades al organizador</button>' : ''}
      <div class="fila-btns"><button class="btn claro" data-no>Cerrar</button><button class="btn naranja" data-si>${ICO.compartir} ${porRevisar.length ? 'Generar sin revisar' : 'Generar PDF'}</button></div>`, (pn) => {
      const leerNov = () => { if (Nov.fijar(t, p.id, $('#poNov', pn).value) && !LINK) enviarNovedades(t); };
      const avisarHoja = () => { $('#poHoja', pn).innerHTML = Nov.necesitaHoja($('#poNov', pn).value) ? '<b>Es largo: el PDF saldrá con una hoja adicional para el informe completo.</b>' : ''; };
      $('#poNov', pn).oninput = avisarHoja; avisarHoja();
      const poner = (x) => { if (x.length > Nov.MAX) toast('Los dos textos juntos pasan de ' + Nov.MAX + ' letras: recorta el que quieras.', 5000); $('#poNov', pn).value = x; avisarHoja(); };
      if (otroTxt) {
        const mio = Nov.texto(t, p.id);
        pn.querySelector('[data-otro]').onclick = () => poner(otroTxt.texto);
        pn.querySelector('[data-ambos]').onclick = () => poner(Nov.unir(mio, otroTxt.texto));
      }
      if (porRevisar.length) pn.querySelector('[data-rev]').onclick = () => { leerOficiales(p, pn); leerNov(); guardar(true); hojaInforme(porRevisar[0]); };
      if (LINK) pn.querySelector('[data-envnov]').onclick = async (ev) => {
        const b = ev.currentTarget; leerNov(); guardar(true);
        if (!Nov.texto(t, p.id)) { toast('Escribe las novedades antes de enviarlas.'); return; }
        b.disabled = true;
        try { Nov.recibirInforme(t, await Nube.informeEnviar(LINK.token, p.id, Nov.texto(t, p.id), [], LINK.nombre)); toast('Enviadas. El organizador debe aprobarlas.'); cerrarHoja(); } catch (e) { toast('No se pudieron enviar: ' + e.message, 5000); b.disabled = false; }
      };
      pn.querySelector('[data-no]').onclick = () => { leerOficiales(p, pn); leerNov(); guardar(true); cerrarHoja(); };
      pn.querySelector('[data-si]').onclick = async (ev) => {
        leerOficiales(p, pn); leerNov(); guardar(true);
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'Generando…';
        try {
          const g = T.ganador(p, t);
          const r = await Medios.planilla({ t, p, novedades: LINK ? (Nov.deEste(t, p.id).filter(i => i.estado === 'aprobado').pop() || {}).final : Nov.texto(t, p.id), nombreEq, equipo, banner: t.medios && t.medios.banner, ganador: g ? nombreEq(g) : (p.estado === 'finalizado' ? 'Empate' : '') });
          const pdf = Medios.pdfDeCanvas(r.paginas, r.ancho, r.alto);
          const nombre = ('planilla-' + nombreEq(p.local) + '-vs-' + nombreEq(p.visita)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 60) + '.pdf';
          await compartirArchivo(pdf, nombre, 'application/pdf', 'Planilla ' + nombreEq(p.local) + ' vs ' + nombreEq(p.visita));
        } catch (e) { toast('No se pudo generar la planilla: ' + e.message, 6000); }
        b.disabled = false; b.innerHTML = ICO.compartir + ' Generar PDF';
      };
    });
  }

  // ---------- Imagen de la jornada (WhatsApp) ----------
  function mediosDe(t) {
    t.medios = t.medios || {};
    const m = t.medios;
    if (m.titulo1 == null && m.titulo2 == null) {
      const pal = t.nombre.trim().split(/\s+/);
      if (pal.length >= 3) { const k = Math.floor(pal.length / 2); m.titulo1 = pal.slice(0, k).join(' '); m.titulo2 = pal.slice(k).join(' '); } else { m.titulo1 = ''; m.titulo2 = t.nombre; }
      m.subtitulo = 'Acompáñenos y apoyemos nuestro torneo.';
      m.frase = '¡Ven, apoya y hagamos fuerza juntos!';
      m.color = 'verde';
    }
    if (!Array.isArray(m.logos)) m.logos = [];
    return m;
  }
  function gruposJornada(t) {
    const g = [];
    const liga = t.partidos.filter(p => p.fase === 'liga');
    const suizo = t.config.formato === 'suizo';
    for (const j of [...new Set(liga.map(p => p.jornada))].sort((a, b) => a - b)) g.push({ clave: 'liga:' + j, nombre: (suizo ? 'Ronda ' : 'Jornada ') + j, ps: ordenados(t).filter(p => p.fase === 'liga' && p.jornada === j) });
    for (const f of ['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi', 'tercero', 'final']) {
      const ps = t.partidos.filter(p => p.fase === f);
      if (ps.length) g.push({ clave: 'fase:' + f, nombre: FASE[f], ps });
    }
    return g.filter(x => x.ps.length);
  }
  async function hojaImagenJornada(clave) {
    const t = torneo();
    const grupos = gruposJornada(t);
    if (!grupos.length) { toast('Primero genera el calendario.'); return; }
    let sel = grupos.find(x => x.clave === clave) || grupos.find(x => x.ps.some(p => p.estado !== 'finalizado')) || grupos[grupos.length - 1];
    let png = null;
    abrirHoja(`<h3>Imagen de la jornada</h3>
      <label class="campo">Partidos de<select id="ijSel">${grupos.map(x => `<option value="${esc(x.clave)}" ${x === sel ? 'selected' : ''}>${esc(x.nombre)} (${x.ps.length})</option>`).join('')}</select></label>
      <div class="ij-prev" id="ijPrev"><p class="nota">Preparando…</p></div>
      <div class="fila-btns"><button class="btn suave" data-plant>${ICO.lapiz} Plantilla</button><button class="btn naranja" data-si>${ICO.compartir} Compartir</button></div>`, (pn) => {
      const dibujar = async () => {
        $('#ijPrev', pn).innerHTML = '<p class="nota">Preparando…</p>';
        const m = mediosDe(t);
        const ps = sel.ps.slice(0, 8);
        try {
          png = await Medios.imagenJornada({ t, partidos: ps, titulo1: m.titulo1, titulo2: m.titulo2 || t.nombre, subtitulo: m.subtitulo, etiqueta: sel.nombre, frase: m.frase, organiza: m.organiza,
            logos: m.logos, fondo: m.fondo, color: m.color, nombreEq, equipo, fechaTxt: V.fechaTxt, subEtiqueta: (p) => p.grupo ? 'Grupo ' + p.grupo : '' });
          $('#ijPrev', pn).innerHTML = `<img src="${esc(png)}" alt="Vista previa de la imagen de la jornada">${sel.ps.length > 8 ? '<p class="nota">Salen los primeros 8 partidos.</p>' : ''}`;
        } catch (e) { $('#ijPrev', pn).innerHTML = '<p class="nota">No se pudo dibujar la imagen.</p>'; }
      };
      $('#ijSel', pn).onchange = (ev) => { sel = grupos.find(x => x.clave === ev.target.value) || sel; dibujar(); };
      pn.querySelector('[data-plant]').onclick = () => hojaPlantilla(() => hojaImagenJornada(sel.clave));
      pn.querySelector('[data-si]').onclick = () => { if (png) compartirImagen(png, t.nombre + ' ' + sel.nombre, t.nombre + ' · ' + sel.nombre); };
      dibujar();
    });
  }
  function hojaPlantilla(alVolver) {
    const t = torneo(), m = mediosDe(t);
    const logos = m.logos.slice();
    let fondo = m.fondo || null;
    const pintarLogos = () => `${logos.map((l, i) => `<span class="logo-p"><img src="${esc(l)}" alt=""><button class="mini" data-qlogo="${i}" aria-label="Quitar logo">${ICO.borrar}</button></span>`).join('')}${logos.length < 6 ? `<button class="logo-p mas" id="plLogo" aria-label="Agregar logo">${ICO.mas}</button>` : ''}`;
    abrirHoja(`<h3>Plantilla de la imagen</h3>
      <label class="campo">Título pequeño (arriba)<input id="plT1" maxlength="40" value="${esc(m.titulo1 || '')}"></label>
      <label class="campo">Título grande<input id="plT2" maxlength="40" value="${esc(m.titulo2 || '')}"></label>
      <label class="campo">Frase de invitación<input id="plSub" maxlength="90" value="${esc(m.subtitulo || '')}"></label>
      <label class="campo">Frase final<input id="plFra" maxlength="60" value="${esc(m.frase || '')}"></label>
      <label class="campo">Organiza<input id="plOrg" maxlength="40" value="${esc(m.organiza || '')}" placeholder="Nombre del organizador"></label>
      <div class="paso-t">Logos de patrocinadores (hasta 6)</div><div class="logos-p" id="plLogos">${pintarLogos()}</div>
      <div class="paso-t">Color</div><div class="colores-p">${Object.keys(Medios.COLORES).map(k => `<button class="color-p ${m.color === k ? 'on' : ''}" data-col="${k}" style="background:${Medios.COLORES[k][1]}" aria-label="${k}"></button>`).join('')}</div>
      <div class="paso-t">Fondo</div><p class="nota" id="plFondoTxt" style="margin:0 0 6px">${fondo ? 'Foto propia.' : 'Fondo de cancha incluido.'}</p>
      <div class="fila-btns"><button class="btn suave" id="plFondo">${ICO.foto} Foto de fondo</button>${fondo ? '<button class="btn claro" id="plFondoQ">Usar el incluido</button>' : ''}</div>
      <div class="fila-btns" style="margin-top:12px"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>Guardar</button></div>`, (pn) => {
      let color = m.color || 'verde';
      const enlazarLogos = () => {
        $$('[data-qlogo]', pn).forEach(b => { b.onclick = () => { logos.splice(+b.dataset.qlogo, 1); $('#plLogos', pn).innerHTML = pintarLogos(); enlazarLogos(); }; });
        if ($('#plLogo', pn)) $('#plLogo', pn).onclick = async () => {
          try { const src = await obtenerImagen('Logo del patrocinador'); if (!src) return; logos.push(await redimensionar(src, 360, false)); $('#plLogos', pn).innerHTML = pintarLogos(); enlazarLogos(); } catch (e) { toast(e.message); }
        };
      };
      enlazarLogos();
      $$('[data-col]', pn).forEach(b => { b.onclick = () => { color = b.dataset.col; $$('[data-col]', pn).forEach(x => x.classList.toggle('on', x === b)); }; });
      $('#plFondo', pn).onclick = async () => {
        try { const src = await obtenerImagen('Foto de fondo'); if (!src) return; fondo = await redimensionarJpeg(src, 1080, 1920); $('#plFondoTxt', pn).textContent = 'Foto propia (lista para guardar).'; } catch (e) { toast(e.message); }
      };
      if ($('#plFondoQ', pn)) $('#plFondoQ', pn).onclick = () => { fondo = null; $('#plFondoTxt', pn).textContent = 'Fondo de cancha incluido.'; };
      pn.querySelector('[data-no]').onclick = () => { cerrarHoja(); if (alVolver) alVolver(); };
      pn.querySelector('[data-si]').onclick = () => {
        const v = (id) => $(id, pn).value.trim();
        Object.assign(m, { titulo1: v('#plT1'), titulo2: v('#plT2'), subtitulo: v('#plSub'), frase: v('#plFra'), organiza: v('#plOrg'), logos, color });
        if (fondo) m.fondo = fondo; else delete m.fondo;
        guardar(false, true); cerrarHoja(); toast('Plantilla guardada en este celular.');
        if (alVolver) alVolver();
      };
    });
  }
  // Foto de fondo: JPEG que cubre 1080×1920 (pesa poco y se ve nítida).
  function redimensionarJpeg(src, W, H) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        const k = Math.max(W / im.width, H / im.height);
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d'); x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => rej(new Error('No se pudo leer la imagen.'));
      im.src = src;
    });
  }

  // ---------- Delegados de equipo ----------
  // Cada equipo puede tener un link de delegado y uno de suplente (opcional). Con él ven su equipo
  // (nómina, tarjetas, suspensiones y partidos) y proponen cambios que el organizador aprueba.
  const linkDelegado = (t, eid, rol) => linksActivos(t).find(l => l.tipo === 'delegado' && l.equipo === eid && l.nombre === rol) || null;
  function textoLinkDelegado(t, e, l) {
    return `${l.nombre === 'Suplente' ? 'Link del delegado suplente' : 'Link del delegado'} de «${e.nombre}» en el torneo «${t.nombre}».\n\nCon él ves la nómina, las tarjetas, las suspensiones y los partidos de tu equipo, y puedes pedir cambios de jugadores (el organizador los aprueba).\n\n${urlInscribir(l.token)}\n\nEs personal: no lo compartas fuera del cuerpo técnico.`;
  }
  function tarjetaDelegados(t, e) {
    const viejo = linkDeEquipo(t, e.id);
    const fila = (rol, sub) => {
      const l = linkDelegado(t, e.id, rol);
      return `<div class="fila-admin"><span class="avatar ini">${rol === 'Delegado' ? 'D' : 'S'}</span><div class="fa-txt"><b>${rol === 'Delegado' ? 'Delegado' : 'Suplente (opcional)'}</b><span>${l ? 'Link activo · vence ' + esc(venceTxt(l)) : esc(sub)}</span></div>
        ${l ? `<button class="mini" data-dlg="${rol}" aria-label="Compartir link">${ICO.compartir}</button><button class="mini" data-dlgq="${esc(l.token)}" aria-label="Anular link">${ICO.borrar}</button>` : `<button class="btn suave" data-dlg="${rol}">Crear link</button>`}</div>`;
    };
    return `<div class="tarjeta"><h2>Delegados</h2>
      <p class="nota" style="margin:0 0 6px">El delegado ve su equipo y pide cambios de nómina desde un link, sin instalar nada. Tú apruebas cada cambio.</p>
      ${fila('Delegado', 'Capitán, técnico o acudiente responsable')}${fila('Suplente', 'Un segundo responsable del equipo')}
      ${viejo ? `<p class="nota" style="margin:8px 0 0">También hay un link de inscripción anterior activo (vence ${esc(venceTxt(viejo))}). <button class="btn-link" data-dlgq="${esc(viejo.token)}">Anularlo</button></p>` : ''}</div>`;
  }
  async function hojaDelegado(e, rol) {
    const t = torneo();
    let l = linkDelegado(t, e.id, rol);
    if (!l) {
      if (!(await asegurarMonitor(t, 'crear el link del delegado'))) return;
      try {
        await publicarAntes(t);
        const r = await Nube.linkCrear(t.monitor.codigo, t.monitor.secreto, 'delegado', [], e.id, 4380, rol);
        l = { token: r.token, tipo: 'delegado', partidos: [], equipo: e.id, nombre: rol, expira: r.expira };
        t.links = linksActivos(t).filter(x => !(x.tipo === 'delegado' && x.equipo === e.id && x.nombre === rol)).concat([l]);
        guardar(true, true); programarRecoger(10000);
      } catch (err) { toast('No se pudo crear el link: ' + err.message, 6000); return; }
    }
    compartirTexto('Link del delegado de ' + e.nombre, textoLinkDelegado(t, e, l));
    render();
  }

  // ---------- Recoger lo que mandan árbitros y delegados ----------
  let tRecoger = null, recogiendo = false;
  function programarRecoger(ms) {
    clearTimeout(tRecoger);
    const t = torneo();
    if (LINK || !t || !t.monitor || !t.monitor.activo || !Nube) return;
    tRecoger = setTimeout(() => recoger(), ms != null ? ms : (linksActivos(t).some(l => l.tipo !== 'consulta') ? 6000 : linksActivos(t).length ? 20000 : 90000));
  }

  async function recoger(silencioso) {
    const t = torneo();
    if (!t || !t.monitor || !t.monitor.activo || recogiendo) return;
    if (document.hidden && !silencioso) { programarRecoger(); return; }
    recogiendo = true;
    try {
      const r = await Nube.recoger(t.monitor.codigo, t.monitor.secreto, t.monitor.recogido || null);
      const hubo = aplicarRecogida(t, r);
      enviarNovedades(t);
      t.monitor.recogido = r.ahora;
      if (hubo) {
        guardar(false, false);
        const foco = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (!foco && $sheet.hidden) render();
      } else guardar(false, true);
    } catch (e) { /* sin conexión: se reintenta */ } finally {
      recogiendo = false;
      programarRecoger();
    }
  }

  function aplicarRecogida(t, r) {
    let hubo = false;
    const avisos = [];
    const desfase = Date.now() - new Date(r.ahora).getTime();
    for (const pl of r.planillas || []) {
      const i = t.partidos.findIndex(p => p.id === pl.partido);
      if (i < 0 || (t.partidos[i].planillaVersion || 0) >= pl.version || !partidoValido(pl.datos)) continue;
      const antes = t.partidos[i].estado;
      const n = restaurarPartido(pl.datos, new Date(pl.actualizado).getTime() + desfase);
      n.id = pl.partido; n.planillaVersion = pl.version;
      t.partidos[i] = n; hubo = true;
      if (antes !== 'finalizado' && n.estado === 'finalizado') {
        const m = T.marcador(n, t);
        avisos.push('Final: ' + nombreEq(n.local) + ' ' + m[n.local] + '-' + m[n.visita] + ' ' + nombreEq(n.visita));
        T.avanzarFase(t);
      } else if (antes === 'pendiente' && n.estado === 'envivo') avisos.push('Empezó ' + nombreEq(n.local) + ' vs ' + nombreEq(n.visita));
    }
    for (const ins of r.inscripciones || []) {
      const e = t.equipos.find(x => x.id === ins.equipo);
      if (!e || (e.inscripcionVersion || 0) >= ins.version || !Array.isArray(ins.jugadores)) continue;
      t.inscripciones = t.inscripciones || {};
      t.inscripciones[e.id] = ins; hubo = true;
      avisos.push((ins.rol ? 'Solicitud del delegado de ' : 'Llegó la inscripción de ') + e.nombre);
    }
    for (const n of r.novedades || []) if (Nov.recibirTexto(t, n)) hubo = true;
    for (const i of r.informes || []) {
      if (!Nov.recibirInforme(t, i)) continue;
      hubo = true;
      const p = i.estado === 'enviado' && partido(i.partido);
      if (p) avisos.push('Novedades del árbitro: ' + nombreEq(p.local) + ' vs ' + nombreEq(p.visita));
    }
    const lk = (r.links || []).map(l => ({ token: l.token, tipo: l.tipo, partidos: l.partidos || [], equipo: l.equipo, nombre: l.nombre || '', expira: l.expira }));
    if (JSON.stringify(lk) !== JSON.stringify(linksActivos(t))) { t.links = lk; hubo = true; }
    if (avisos.length) { toast(avisos.join(' · '), 6000); vibrar(); }
    return hubo;
  }

  // ---------- Inscripción recibida ----------
  const idValido = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(s);
  const normNombre = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const cierreVencido = (t) => !!(t.config.cierreInscripcion && new Date(t.config.cierreInscripcion + 'T23:59:59') < new Date());
  function hojaInscripcion(e) {
    const t = torneo();
    const ins = t.inscripciones && t.inscripciones[e.id];
    if (!ins) return;
    const llegan = ins.jugadores.filter(j => j && typeof j.nombre === 'string' && j.nombre.trim()).slice(0, 60).map(j => ({
      id: idValido(j.id) ? j.id : T.uid(), nombre: PL.titulo(String(j.nombre).trim().slice(0, 60)),
      numero: /^\d{1,3}$/.test(String(j.numero == null ? '' : j.numero)) ? parseInt(j.numero, 10) : null,
      arquero: !!j.arquero, foto: typeof (ins.fotos || {})[j.id] === 'string' ? ins.fotos[j.id] : null, autoriza: j.autorizaFoto === true }));
    const fotoSinPermiso = llegan.some(j => j.foto && !j.autoriza);
    const actuales = new Map(e.jugadores.map(j => [j.id, j]));
    const nuevos = llegan.filter(j => !actuales.has(j.id));
    const cambian = llegan.filter(j => { const a = actuales.get(j.id); return a && (a.nombre !== j.nombre || a.numero !== j.numero || !!a.arquero !== j.arquero || j.foto); });
    const ids = new Set(llegan.map(j => j.id));
    const usados = new Set(); t.partidos.forEach(p => p.eventos.forEach(x => { if (x.jugador) usados.add(x.jugador); if (x.asistencia) usados.add(x.asistencia); }));
    const faltan = e.jugadores.filter(j => !ids.has(j.id));
    // Revisiones automáticas
    const cerrado = cierreVencido(t);
    const otros = new Map();
    for (const o of t.equipos) if (o.id !== e.id) for (const j of o.jugadores || []) otros.set(normNombre(j.nombre), o.nombre);
    const numeros = {}; llegan.forEach(j => { if (j.numero != null) numeros[j.numero] = (numeros[j.numero] || 0) + 1; });
    const max = t.config.maxJugadores || 99;
    const avisosDe = (j, esNuevo) => {
      const r = [];
      if (esNuevo && cerrado) r.push('después del cierre');
      if (j.numero != null && numeros[j.numero] > 1) r.push('número ' + j.numero + ' repetido');
      const o = otros.get(normNombre(j.nombre)); if (o) r.push('ya está en ' + o);
      if (j.foto && !j.autoriza) r.push('foto sin autorización');
      return r;
    };
    const quedan = e.jugadores.length + nuevos.length;
    const rol = ins.rol ? (ins.rol === 'Suplente' ? 'delegado suplente' : 'delegado') : 'delegado';
    const wa = ins.celular && ins.celular.replace(/\D/g, '').length >= 7 ? 'https://wa.me/' + (ins.celular.replace(/\D/g, '').length === 10 ? '57' : '') + ins.celular.replace(/\D/g, '') : null;
    const antes = (j) => { const a = actuales.get(j.id); const d = []; if (a.nombre !== j.nombre) d.push(esc(a.nombre) + ' → ' + esc(j.nombre)); if (a.numero !== j.numero) d.push('#' + (a.numero == null ? '–' : esc(a.numero)) + ' → #' + (j.numero == null ? '–' : esc(j.numero))); if (!!a.arquero !== j.arquero) d.push(j.arquero ? 'pasa a arquero' : 'deja de ser arquero'); if (j.foto) d.push('foto nueva'); return d.join(' · '); };
    const item = (j, clave, sub, marcado) => {
      const av = avisosDe(j, clave === 'n');
      return `<label class="chk"><input type="checkbox" data-sel="${esc(clave)}:${esc(j.id)}" ${marcado && !av.length ? 'checked' : ''}>${j.foto ? `<img class="mini-foto" src="${esc(j.foto)}" alt="">` : ''}<span><b>${j.numero != null ? esc(j.numero) + ' · ' : ''}${esc(j.nombre)}${j.arquero ? ' (A)' : ''}</b><small>${sub}${av.length ? ` <span class="aviso-ins">⚠ ${esc(av.join(' · '))}</span>` : ''}</small></span></label>`;
    };
    abrirHoja(`<h3>Solicitud del ${rol} de ${esc(e.nombre)}</h3>
      <p class="nota" style="margin:0 0 8px">${ins.delegado ? 'Enviada por <b>' + esc(ins.delegado) + '</b>' + (wa ? ` · <a href="${esc(wa)}" rel="noopener noreferrer" target="_blank">${esc(ins.celular)}</a>` : '') + ' · ' : ''}${new Date(ins.actualizado).toLocaleString('es-CO')}</p>
      ${fotoSinPermiso ? '<p class="nota" style="margin:0 0 8px"><b>Ojo:</b> trae fotos sin la casilla de autorización del acudiente. Pide la autorización antes de mostrarlas en el monitor.</p>' : ''}
      ${quedan > max ? `<p class="nota aviso-ins" style="margin:0 0 8px">⚠ Con todos los jugadores nuevos quedarían ${quedan} y el torneo admite ${max}.</p>` : ''}
      ${cerrado && nuevos.length ? `<p class="nota aviso-ins" style="margin:0 0 8px">⚠ Las inscripciones cerraron el ${esc(new Date(t.config.cierreInscripcion + 'T12:00:00').toLocaleDateString('es-CO'))}: los jugadores nuevos quedan sin marcar.</p>` : ''}
      ${nuevos.length ? `<div class="paso-t">Jugadores nuevos (${nuevos.length})</div>${nuevos.map(j => item(j, 'n', 'Agregar al equipo', true)).join('')}` : ''}
      ${cambian.length ? `<div class="paso-t">Correcciones (${cambian.length})</div>${cambian.map(j => item(j, 'c', antes(j), true)).join('')}` : ''}
      ${faltan.length ? `<div class="paso-t">Pide retirar (${faltan.length})</div>${faltan.map(j => `<label class="chk"><input type="checkbox" data-sel="q:${esc(j.id)}" ${usados.has(j.id) ? 'disabled' : 'checked'}><span><b>${esc(j.nombre)}</b><small>${usados.has(j.id) ? 'Tiene jugadas registradas: se queda en el historial' : 'Quitar del equipo'}</small></span></label>`).join('')}` : ''}
      ${!nuevos.length && !cambian.length && !faltan.length ? '<p>No hay cambios frente a la nómina actual.</p>' : ''}
      <label class="campo" style="margin-top:8px">Mensaje para el delegado (opcional)<input id="insMsg" maxlength="300" placeholder="Ej.: falta la foto de Juan"></label>
      <div class="fila-btns"><button class="btn claro" data-desc>Rechazar</button><button class="btn verde" data-si>Aplicar marcados</button></div>`, (pn) => {
      const cerrarIns = () => { e.inscripcionVersion = ins.version; delete t.inscripciones[e.id]; };
      const responder = (estado, detalle) => {
        if (!Nube || !t.monitor || !t.monitor.activo) return;
        Nube.inscripcionResolver(t.monitor.codigo, t.monitor.secreto, e.id, estado, detalle).catch(() => { /* el delegado no verá la respuesta, pero el cambio sí queda */ });
      };
      pn.querySelector('[data-desc]').onclick = () => {
        const msg = $('#insMsg', pn).value.trim();
        responder('rechazada', msg || 'El organizador no aplicó los cambios.');
        cerrarIns(); guardar(true, true); cerrarHoja(); render(); toast('Solicitud rechazada.');
      };
      pn.querySelector('[data-si]').onclick = () => {
        const sel = new Set($$('[data-sel]', pn).filter(c => c.checked).map(c => c.dataset.sel));
        const hechos = [], omitidos = [];
        for (const j of nuevos) {
          if (sel.has('n:' + j.id)) { const n = { id: j.id, numero: j.numero, nombre: j.nombre, arquero: j.arquero }; if (j.foto) n.foto = j.foto; e.jugadores.push(n); hechos.push('agregado ' + j.nombre); } else omitidos.push(j.nombre + ' (nuevo)');
        }
        for (const j of cambian) {
          const a = actuales.get(j.id);
          if (sel.has('c:' + j.id)) { a.nombre = j.nombre; a.numero = j.numero; a.arquero = j.arquero; if (j.foto) a.foto = j.foto; hechos.push('corregido ' + j.nombre); } else omitidos.push(a.nombre + ' (corrección)');
        }
        const quitar = new Set(faltan.filter(j => sel.has('q:' + j.id)).map(j => j.id));
        for (const j of faltan) { if (quitar.has(j.id)) hechos.push('retirado ' + j.nombre); else omitidos.push(j.nombre + ' (retiro)'); }
        e.jugadores = e.jugadores.filter(j => !quitar.has(j.id));
        e.jugadores.sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
        const msg = $('#insMsg', pn).value.trim();
        const detalle = [hechos.length ? 'Aplicado: ' + hechos.join(', ') + '.' : '', omitidos.length ? 'No aplicado: ' + omitidos.join(', ') + '.' : '', msg].filter(Boolean).join(' ');
        responder(omitidos.length ? (hechos.length ? 'parcial' : 'rechazada') : 'aplicada', detalle.slice(0, 600));
        cerrarIns(); guardar(true); cerrarHoja(); render();
        toast(omitidos.length ? 'Nómina de ' + e.nombre + ' actualizada en parte.' : 'Nómina de ' + e.nombre + ' actualizada.');
      };
    });
  }

  // ---------- Fotos de jugadores en el servidor ----------
  let subiendoFotos = false;
  async function subirFotos(t) {
    if (!t.monitor || !t.monitor.activo || subiendoFotos) return;
    const mon = t.monitor;
    mon.fotos = mon.fotos || {};
    const actuales = {};
    // Las fotos de jugadores se suben salvo que el organizador las apague;
    // si las apaga, se borran del servidor las que ya estaban.
    if (t.config.fotosMonitor !== false) for (const e of t.equipos) for (const j of e.jugadores) if (j.foto) actuales[j.id] = j.foto;
    const borrar = Object.keys(mon.fotos).filter(id => !actuales[id]);
    const cambios = Object.keys(actuales).filter(id => mon.fotos[id] !== hashTexto(actuales[id]));
    if (!borrar.length && !cambios.length) return;
    subiendoFotos = true;
    try {
      let lote = {}, tam = 0, primero = true;
      const enviar = async () => {
        await Nube.fotosSubir(mon.codigo, mon.secreto, lote, primero ? borrar : []);
        for (const id of Object.keys(lote)) mon.fotos[id] = hashTexto(lote[id]);
        if (primero) for (const id of borrar) delete mon.fotos[id];
        primero = false; lote = {}; tam = 0;
      };
      for (const id of cambios) {
        if (tam + actuales[id].length > 1500000) await enviar();
        lote[id] = actuales[id]; tam += actuales[id].length;
      }
      if (tam || primero) await enviar();
      guardar(false, true);
    } catch (e) { /* se reintenta en la próxima publicación */ } finally { subiendoFotos = false; }
  }

  // ---------- Modo árbitro (página web del link) ----------
  let tEnv = null, envEnCurso = false, envPend = false;
  function guardarLink() {
    try { localStorage.setItem('pitazo_arb_' + LINK.token, JSON.stringify({ partidos: LINK.partidos.map(partido).filter(Boolean), novedades: torneo().novedades })); } catch (e) { /* sin espacio */ }
  }
  function programarEnvio() { clearTimeout(tEnv); tEnv = setTimeout(enviarPlanillas, 500); }
  async function enviarPlanillas() {
    if (!LINK || LINK.cerrado) return;
    if (envEnCurso) { envPend = true; return; }
    envEnCurso = true;
    try {
      for (const id of LINK.partidos) {
        const p = partido(id);
        if (!p) continue;
        const h = hashTexto(JSON.stringify(p));
        if (LINK.enviado[id] === h) continue;
        const r = await Nube.planillar(LINK.token, id, paquetePartido(p));
        p.planillaVersion = r.version;
        LINK.enviado[id] = hashTexto(JSON.stringify(p));
      }
      estadoPub.ok = true; estadoPub.hora = Date.now(); estadoPub.txt = 'Enviado';
      guardarLink();
    } catch (e) {
      estadoPub.ok = false; estadoPub.txt = e.message;
      if (/desactivó|venció|no sirve/.test(e.message)) { LINK.cerrado = e.message; toast(e.message, 8000); render(); }
      else { clearTimeout(tEnv); tEnv = setTimeout(enviarPlanillas, 8000); }
    } finally {
      envEnCurso = false;
      if (envPend) { envPend = false; programarEnvio(); }
      pintarEstadoPub();
    }
  }

  async function cargarLink() {
    let r;
    try { r = await Nube.linkVer(LINK.token); } catch (e) { LINK.error = e.message; return; }
    if (!r || !r.valido || r.tipo !== 'arbitro' || !r.datos) {
      LINK.error = r && r.motivo === 'vencido' ? 'Este link ya venció. Pide uno nuevo al organizador.' : r && r.motivo === 'revocado' ? 'El organizador desactivó este link.' : 'El link no es válido. Revisa que lo hayas copiado completo.';
      return;
    }
    const t = r.datos;
    if (!validarTorneo(t)) { LINK.error = 'Los datos del torneo no se pudieron leer.'; return; }
    for (const e of t.equipos) if (e.escudo && e.escudo.tipo === 'img' && e.escudo.ref) e.escudo = r.escudos && r.escudos[e.id] ? { tipo: 'img', src: r.escudos[e.id] } : null;
    const actualizado = new Date(r.actualizado).getTime() + (Date.now() - new Date(r.ahora).getTime());
    t.partidos = t.partidos.map(p => restaurarPartido(p, actualizado));
    let borr = null;
    try { borr = JSON.parse(localStorage.getItem('pitazo_arb_' + LINK.token) || 'null'); } catch (e) { borr = null; }
    LINK.partidos = (r.partidos || []).filter(id => t.partidos.some(p => p.id === id));
    for (const id of LINK.partidos) {
      const i = t.partidos.findIndex(p => p.id === id);
      const loc = borr && Array.isArray(borr.partidos) ? borr.partidos.find(p => p && p.id === id) : null;
      if (loc && partidoValido(loc) && (loc.planillaVersion || 0) >= (t.partidos[i].planillaVersion || 0)) t.partidos[i] = loc;
    }
    LINK.expira = r.expira; LINK.nombre = r.nombre || '';
    delete t.novedades; delete t.informes;
    if (borr && borr.novedades && typeof borr.novedades === 'object') t.novedades = borr.novedades;
    Nov.migrar(t);
    for (const i of r.informes || []) { Nov.recibirInforme(t, i); if (!Nov.texto(t, i.partido) && i.texto) { t.novedades = t.novedades || {}; t.novedades[i.partido] = { texto: i.texto, v: 0 }; } }
    t.config = Object.assign(T.configDefecto(), t.config || {});
    T.normalizar(t);
    db = { torneos: [t], actual: t.id, gemini: '', modelo: '' };
  }

  function vistaLink() {
    const t = torneo();
    if (!t) {
      cabecera('Pitazo', 'Planilla del árbitro');
      $view.innerHTML = `<div class="tarjeta"><h2>No se pudo abrir</h2><p>${esc(LINK.error || 'Sin datos.')}</p><button class="btn ancho" id="reint">Reintentar</button></div>`;
      $('#reint').onclick = () => location.reload();
      return;
    }
    cabecera('Planilla del árbitro', t.nombre);
    const ps = LINK.partidos.map(partido).filter(Boolean);
    $view.innerHTML = `<div class="tarjeta"><p style="margin:0">${LINK.nombre ? 'Hola, <b>' + esc(LINK.nombre) + '</b>. ' : ''}Estos son los partidos que te asignaron. Todo lo que registres se envía al organizador y se ve en vivo en el monitor.</p>
      <p class="nota" style="margin:6px 0 0">Link activo hasta ${esc(venceTxt({ expira: LINK.expira }))}${LINK.cerrado ? ' <b style="color:var(--rojo)">' + esc(LINK.cerrado) + '</b>' : ''}</p></div>
      ${ps.map(tarjetaPartido).join('')}`;
    enlazarPartidos();
  }

  const equipo = (id) => { const t = torneo(); return t ? t.equipos.find(e => e.id === id) : null; };
  const nombreEq = (id) => { const e = equipo(id); return e ? e.nombre : 'Equipo eliminado'; };
  const partido = (id) => { const t = torneo(); return t ? t.partidos.find(p => p.id === id) : null; };
  function jugador(jid) {
    const t = torneo(); if (!t || !jid) return null;
    const b = T.buscarJugador(t, jid); return b ? b.jugador : null;
  }
  function nombreJug(jid) {
    const j = jugador(jid);
    if (!j) return 'Sin identificar';
    return (j.numero != null && j.numero !== '' ? j.numero + ' · ' : '') + j.nombre;
  }
  const escudo = (id, tam) => ES.html(equipo(id), tam);

  // ---------- Utilidades de interfaz ----------
  let tToast = null;
  function toast(msg, ms) {
    $toast.textContent = msg; $toast.hidden = false;
    clearTimeout(tToast); tToast = setTimeout(() => { $toast.hidden = true; }, ms || 3200);
  }

  function vibrar(fuerte) {
    try {
      if (Haptics) { fuerte ? Haptics.vibrate({ duration: 500 }) : Haptics.impact({ style: 'MEDIUM' }); }
      else if (navigator.vibrate) navigator.vibrate(fuerte ? 500 : 40);
    } catch (e) { /* sin vibración */ }
  }

  let alCerrar = null;
  function abrirHoja(html, enlazar, cerrar) {
    $panel.innerHTML = html;
    $sheet.hidden = false;
    alCerrar = cerrar || null;
    if (enlazar) enlazar($panel);
  }
  function cerrarHoja() {
    if ($sheet.hidden) return;
    $sheet.hidden = true; $panel.innerHTML = '';
    const f = alCerrar; alCerrar = null; if (f) f();
  }
  $sheet.addEventListener('click', (e) => { if (e.target.hasAttribute('data-cerrar')) cerrarHoja(); });

  function confirmar(msg, si, peligro) {
    return new Promise((res) => {
      let r = false;
      abrirHoja(`<h3>¿Seguro?</h3><p>${esc(msg)}</p><div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn ${peligro ? 'rojo' : ''}" data-si>${esc(si || 'Sí')}</button></div>`,
        (p) => {
          p.querySelector('[data-no]').onclick = () => cerrarHoja();
          p.querySelector('[data-si]').onclick = () => { r = true; cerrarHoja(); };
        }, () => res(r));
    });
  }

  function fmt(seg) {
    seg = Math.max(0, Math.round(seg));
    return String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
  }
  const FASE = V.FASE;
  const per = (n) => V.per(torneo(), n);
  const fam = () => DP.familia(torneo());
  const mk = (p) => T.marcador(p, torneo());
  // Contexto para las vistas compartidas.
  function ctx(extra) { return Object.assign({ t: torneo(), esc, escudo, nombreEq, nombreJug, fmt, attrPartido: 'data-partido' }, extra || {}); }

  // ---------- Navegación ----------
  function ir(tab) { if (tab !== 'partidos') nav.editarCal = false; nav.tab = tab; nav.pila = []; render(); $view.scrollTop = 0; }
  function abrir(pantalla) { nav.pila.push(pantalla); render(); $view.scrollTop = 0; }
  function atras() {
    if (!$sheet.hidden) { cerrarHoja(); return true; }
    if (nav.pila.length) { nav.pila.pop(); render(); return true; }
    if (!LINK && nav.tab !== 'inicio') { ir('inicio'); return true; }
    return false;
  }
  $back.onclick = atras;
  $$('#tabs button').forEach(b => { b.onclick = () => ir(b.dataset.tab); });

  function cabecera(titulo, sub, acciones) {
    $title.textContent = titulo; $sub.textContent = sub || '';
    $back.hidden = nav.pila.length === 0;
    $acc.innerHTML = acciones || '';
  }

  function render() {
    clearInterval(tick); tick = null;
    const tl = torneo();
    if (tl && T.limpiarFaseFinal(tl)) { faseLimpiada = true; guardar(); }
    if (faseLimpiada) { faseLimpiada = false; setTimeout(() => toast('Se quitaron semifinales que se habían armado antes de terminar todos contra todos.', 6000), 400); }
    document.body.classList.remove('en-partido');
    document.body.classList.toggle('sin-arquero', !!torneo() && fam() !== 'goles');
    $$('#tabs button').forEach(b => b.classList.toggle('activo', b.dataset.tab === nav.tab));
    const tabEq = $('#tabs [data-tab="equipos"]');
    if (tabEq && tabEq.lastChild) tabEq.lastChild.textContent = torneo() ? DP.etiquetas(torneo()).Varios : 'Equipos';
    const arriba = nav.pila[nav.pila.length - 1];
    const t = torneo();
    let enVivo = false;
    document.body.classList.toggle('modo-perfil', !LINK && (!perfilListo() || !!(arriba && arriba.tipo === 'perfil')));
    if (LINK && !(arriba && arriba.tipo === 'partido' && t)) vistaLink();
    else if (!LINK && !perfilListo()) vistaPerfil(true);
    else if (arriba && arriba.tipo === 'perfil') vistaPerfil(false);
    else if (!t && !(arriba && arriba.tipo === 'nuevo')) { cabecera('Pitazo', 'Torneos deportivos'); vistaBienvenida(); }
    else if (arriba && arriba.tipo === 'equipo') vistaEquipo(arriba.id);
    else if (arriba && arriba.tipo === 'tarjetas') vistaTarjetas(arriba.id);
    else if (arriba && arriba.tipo === 'jugador') vistaJugador(arriba.id);
    else if (arriba && arriba.tipo === 'partido') { vistaPartido(arriba.id); const p = partido(arriba.id); enVivo = !!(p && p.estado === 'envivo'); }
    else if (arriba && arriba.tipo === 'nuevo') vistaBienvenida(true);
    else if (arriba && arriba.tipo === 'noticias') vistaNoticiasTorneo();
    else if (arriba && arriba.tipo === 'historial') vistaHistorial();
    else if (nav.tab === 'partidos') vistaPartidos();
    else if (nav.tab === 'tabla') vistaTablas();
    else if (nav.tab === 'equipos') vistaEquipos();
    else if (nav.tab === 'ajustes') vistaAjustes();
    else vistaInicio();
    try { if (Despierto) (enVivo ? Despierto.keepAwake() : Despierto.allowSleep()).catch(() => {}); else pantallaEncendida(enVivo); } catch (e) { /* opcional */ }
  }

  let bloqueo = null, quiereDespierto = false;
  function pantallaEncendida(si) {
    quiereDespierto = si;
    if (!('wakeLock' in navigator)) return;
    if (si && !bloqueo) navigator.wakeLock.request('screen').then(b => { bloqueo = b; b.addEventListener('release', () => { bloqueo = null; }); }).catch(() => {});
    else if (!si && bloqueo) { bloqueo.release().catch(() => {}); bloqueo = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && quiereDespierto) pantallaEncendida(true); });

  // ---------- Bienvenida ----------
  function vistaBienvenida(otro) {
    if (otro) cabecera('Nuevo torneo', 'Escoge el deporte');
    let dep = 'futbol11', formato = 'liga', modo = 'equipo';
    const FMT = {
      liga: ['Todos contra todos', 'Liga y, si quieres, fase final con los mejores'],
      grupos: ['Grupos + eliminación', 'Grupos y luego cuartos, semis y final'],
      eliminacion: ['Eliminación directa', 'Llaves desde la primera ronda'],
      suizo: ['Sistema suizo', 'Rondas con rivales de puntaje parecido, sin repetir; gana quien más puntos sume']
    };
    const MODOS = { equipo: 'Equipos', pareja: 'Parejas', jugador: 'Individual' };
    const formatosDe = (d) => DP.deporte(d).familia === 'ajedrez' ? ['suizo', 'liga', 'eliminacion'] : ['liga', 'grupos', 'eliminacion'];
    $view.innerHTML = `
      <div class="portada"><h2>${otro ? 'Nuevo torneo' : 'Bienvenido a Pitazo'}</h2>
      <p>Torneos de fútbol, fútbol sala, microfútbol, baloncesto, voleibol, tenis de mesa, bádminton, pádel, tejo, minitejo y ajedrez: partidos en vivo, tablas, estadísticas y fase final.</p></div>
      <div class="tarjeta"><h2>1 · Deporte</h2>
        ${DP.GRUPOS.map(([g, ids]) => `<div class="paso-t" style="margin-top:10px">${g}</div><div class="rejilla-dep">${ids.map(id => `<button class="dep-card" data-dep="${id}">${DP.icono(id, 30)}<span>${esc(DP.deporte(id).corto)}</span></button>`).join('')}</div>`).join('')}
        <p class="nota" id="regDep"></p>
      </div>
      <div class="tarjeta"><h2>2 · Torneo</h2>
        <label class="campo">Nombre del torneo<input id="nomT" maxlength="60" placeholder="Ej.: Intercursos 2027"></label>
        <div id="filaModo"><div class="paso-t">Participan</div><div class="chips" id="modos"></div></div>
        <div class="paso-t">Formato</div>
        <div class="chips" id="fmts"></div>
        <p class="nota" id="notaFmt" style="margin-top:0"></p>
        <label class="interruptor" id="filaIda">Ida y vuelta<input type="checkbox" id="idaVuelta"></label>
        <button class="btn naranja ancho" id="crear" style="margin-top:10px">Crear torneo</button>
        ${otro ? '' : '<p class="nota">¿Tienes un respaldo? Puedes importarlo en Ajustes después de crear el torneo.</p>'}
      </div>
      <div class="tarjeta"><h2>¿Ya existe el torneo?</h2><p class="nota" style="margin:0 0 10px">Si el organizador te dio un código de administrador, abre su torneo aquí y trabajen sobre el mismo contenido.</p>
        <button class="btn suave ancho" id="abrirAdmB">Abrir con código de administrador</button></div>`;
    const pintar = () => {
      const d = DP.deporte(dep);
      const modos = d.modalidades || ['equipo'];
      if (modos.indexOf(modo) < 0) modo = (d.config.participante && modos.indexOf(d.config.participante) >= 0) ? d.config.participante : modos[0];
      const fmts = formatosDe(dep);
      if (fmts.indexOf(formato) < 0) formato = fmts[0];
      $$('[data-dep]').forEach(b => b.classList.toggle('on', b.dataset.dep === dep));
      $('#regDep').textContent = d.reglas;
      $('#filaModo').hidden = modos.length < 2;
      $('#modos').innerHTML = modos.map(m => `<button class="chip ${m === modo ? 'on' : ''}" data-modo="${m}">${MODOS[m]}</button>`).join('');
      $('#fmts').innerHTML = fmts.map(k => `<button class="chip ${k === formato ? 'on' : ''}" data-fmt="${k}">${FMT[k][0]}</button>`).join('');
      $('#notaFmt').textContent = FMT[formato][1] + '. Podrás ajustar los detalles en Ajustes.';
      $('#filaIda').hidden = formato === 'eliminacion' || formato === 'suizo';
      $$('#modos [data-modo]').forEach(b => { b.onclick = () => { modo = b.dataset.modo; pintar(); }; });
      $$('#fmts [data-fmt]').forEach(b => { b.onclick = () => { formato = b.dataset.fmt; pintar(); }; });
    };
    $$('[data-dep]').forEach(b => {
      b.onclick = () => {
        dep = b.dataset.dep;
        const d = DP.deporte(dep);
        formato = d.config.formato || 'liga';
        modo = d.config.participante || 'equipo';
        pintar(); $('#nomT').focus({ preventScroll: true });
      };
    });
    pintar();
    $('#abrirAdmB').onclick = () => hojaAbrirAdmin('');
    $('#crear').onclick = () => {
      const n = $('#nomT').value.trim();
      if (!n) { toast('Escribe el nombre del torneo.'); $('#nomT').focus(); return; }
      const t = T.nuevoTorneo(n, dep);
      t.config.formato = formato;
      t.config.participante = modo;
      if (modo === 'pareja') t.config.maxJugadores = 2;
      if (modo === 'jugador') t.config.maxJugadores = 1;
      t.config.vueltas = $('#idaVuelta').checked ? 2 : 1;
      if (formato === 'grupos') t.config.pasanPorGrupo = 2;
      if (formato === 'suizo') t.config.clasifican = 0;
      db.torneos.push(t); db.actual = t.id; guardar(true);
      nav.pila = []; nav.tab = 'equipos'; render();
      toast('Torneo de ' + DP.deporte(dep).corto.toLowerCase() + ' creado. Ahora agrega ' + (modo === 'jugador' ? 'los jugadores.' : modo === 'pareja' ? 'las parejas.' : 'los equipos.'));
    };
  }

  // Selector de torneos y acceso a uno nuevo (arriba en Inicio).
  function barraTorneos(t) {
    return `<div class="barra-torneos">${db.torneos.map(x => `<button class="tor-chip ${x.id === t.id ? 'on' : ''}" data-tor="${esc(x.id)}">${DP.icono(x.deporte, 18)}<span>${esc(x.nombre)}</span></button>`).join('')}
      <button class="tor-chip nuevo" id="torNuevo">${ICO.mas}<span>Nuevo torneo</span></button></div>`;
  }

  // ---------- Inicio ----------
  function vistaInicio() {
    const t = torneo();
    cabecera(t.nombre, DP.deporte(t.deporte).nombre, `<button class="icono" id="hNuevo" aria-label="Nuevo torneo">${ICO.mas}</button>`);
    const liga = t.partidos.filter(p => p.fase === 'liga');
    const E = DP.etiquetas(t);
    const fin = t.partidos.filter(p => p.estado === 'finalizado');
    let goles = 0;
    for (const p of t.partidos) { const m = mk(p); goles += m[p.local] + m[p.visita]; }
    const vivo = t.partidos.find(p => p.estado === 'envivo');
    const prox = ordenados(t).find(p => p.estado === 'pendiente');
    const camp = T.campeon(t);
    const conJug = t.equipos.filter(e => (e.jugadores || []).length > 0).length;
    let h = barraTorneos(t);
    for (const eid of Object.keys(t.inscripciones || {})) {
      const e = equipo(eid); if (!e) continue;
      h += `<div class="tarjeta borde-edit" style="display:flex;gap:10px;align-items:center">${escudo(eid, 36)}<div style="flex:1"><b>${t.inscripciones[eid].rol ? 'Solicitud del delegado' : 'Llegó la inscripción'} de ${esc(e.nombre)}</b><div class="nota" style="margin:0">${t.inscripciones[eid].delegado ? esc(t.inscripciones[eid].delegado) + ' · ' : ''}${t.inscripciones[eid].jugadores.length} jugadores en la lista</div></div><button class="btn naranja" data-ins="${esc(eid)}">Revisar</button></div>`;
    }
    for (const i of Nov.pendientes(t)) h += tarjetaInforme(i);
    if (camp) {
      h += `<div class="campeon">${escudo(camp, 90)}<div class="etq na" style="margin-top:10px">Campeón</div><h2>${esc(nombreEq(camp))}</h2></div>`;
    }
    h += `<div class="portada"><h2>${esc(t.nombre)}</h2><p>${esc(faseActual(t))}</p>
      <div class="cifras"><div><b>${t.equipos.length}</b><span>${E.varios}</span></div>
      <div><b>${fin.length}/${t.partidos.length}</b><span>partidos</span></div>
      <div><b>${String(goles).replace('.5', '½')}</b><span>${fam() === 'goles' ? 'goles' : fam() === 'voleibol' ? (t.deporte === 'voleibol' || t.config.marcaSets === 'juegos' ? 'sets' : 'juegos') : fam() === 'ajedrez' ? 'puntos jugados' : 'puntos'}</span></div></div></div>`;
    h += tarjetaFaseFinal(t);
    if (vivo) h += `<div class="seccion">En juego</div>` + tarjetaPartido(vivo);
    if (prox && !vivo) h += `<div class="seccion">Próximo partido</div>` + tarjetaPartido(prox);
    const nts = noticiasDe(t);
    if (nts.length) h += `<div class="seccion">Noticias del torneo</div>` + nts.slice(0, 2).map(n => tarjetaNoticia(n, false)).join('') + `<button class="btn suave ancho" id="verNot" style="margin-bottom:12px">${ICO.noticia} Ver ${nts.length > 2 ? 'las ' + nts.length + ' noticias' : 'y editar noticias'}</button>`;
    if (!liga.length && !t.llave) {
      h += `<div class="tarjeta"><h2>Para empezar</h2><ol class="pasos">
        <li class="${t.equipos.length >= 2 ? 'hecho' : ''}">Agrega ${E.modo === 'equipo' ? 'los equipos (y sus escudos)' : 'los ' + (E.modo === 'pareja' ? 'parejas' : 'jugadores')}</li>
        ${E.modo === 'jugador' ? '' : `<li class="${t.equipos.length && conJug === t.equipos.length ? 'hecho' : ''}">Inscribe a los jugadores de cada ${E.uno}</li>`}
        <li>${t.config.formato === 'eliminacion' ? 'Arma la llave de eliminación' : t.config.formato === 'grupos' ? 'Arma los grupos y genera el calendario' : t.config.formato === 'suizo' ? 'Empareja la ronda 1 del suizo' : 'Genera el calendario de todos contra todos'}</li>
        <li>Juega cada partido y registra lo que pase</li></ol>
        <div class="fila-btns" style="margin-top:12px"><button class="btn" data-ir="equipos">${E.Varios}</button><button class="btn naranja" data-ir="partidos">Calendario</button></div></div>`;
    } else if (liga.length) {
      const tb = T.tabla(t).slice(0, 4);
      h += `<div class="seccion">Arriba en la tabla</div><div class="tabla-wrap"><table class="t"><tbody>` +
        tb.map(f => `<tr><td class="pos">${f.pos}</td><td class="izq"><div class="eqc">${escudo(f.eq, 22)}<span>${esc(nombreEq(f.eq))}</span></div></td><td>${f.pj} PJ</td><td class="pts">${f.pts}</td></tr>`).join('') +
        `</tbody></table></div>`;
      const k = fam() === 'baloncesto' || fam() === 'tejo' ? 'puntos' : fam() === 'goles' ? 'goles' : 'mvp';
      const js = Object.values(T.estadisticasJugadores(t)).filter(s => s[k] > 0).sort((a, b) => b[k] - a[k]);
      if (js.length) {
        const g = js[0];
        h += `<div class="tarjeta" style="margin-top:12px;display:flex;gap:12px;align-items:center">${escudo(g.eq, 40)}<div style="flex:1"><div class="paso-t">${k === 'goles' ? 'Goleador' : k === 'puntos' ? 'Máximo anotador' : 'Más veces figura'}</div><b>${esc(nombreJug(g.id))}</b><div class="nota" style="margin:0">${esc(nombreEq(g.eq))}</div></div><div class="goles" style="font-size:48px;color:var(--naranja);text-shadow:none">${g[k]}</div></div>`;
      }
    }
    $view.innerHTML = h;
    enlazarPartidos();
    $$('[data-ir]').forEach(b => { b.onclick = () => ir(b.dataset.ir); });
    enlazarInformes();
    $$('[data-ins]').forEach(b => { b.onclick = () => { const e = equipo(b.dataset.ins); if (e) hojaInscripcion(e); }; });
    $$('[data-tor]').forEach(b => { b.onclick = () => { if (b.dataset.tor === db.actual) return; db.actual = b.dataset.tor; guardar(); programarRecoger(500); programarSinc(500); render(); }; });
    $('#torNuevo').onclick = () => abrir({ tipo: 'nuevo' });
    $('#hNuevo').onclick = () => abrir({ tipo: 'nuevo' });
    if ($('#verNot')) $('#verNot').onclick = () => abrir({ tipo: 'noticias' });
    $$('[data-not]').forEach(b => { b.onclick = () => abrir({ tipo: 'noticias' }); });
    enlazarFaseFinal();
  }

  // Tarjeta para armar las semifinales cuando termina la fase de todos contra todos.
  function tarjetaFaseFinal(t) {
    if (!T.puedeArmarFaseFinal(t)) return '';
    const tmp = JSON.parse(JSON.stringify(t));
    const ps = T.armarFaseFinal(tmp);
    const cruces = ps.map(p => `${esc(V.nombreFase(p))}: ${esc(nombreEq(p.local))} vs ${esc(nombreEq(p.visita))}`).join('<br>');
    return `<div class="tarjeta borde-edit"><h2>Terminó la fase ${t.config.formato === 'grupos' ? 'de grupos' : 'de todos contra todos'}</h2>
      <p style="margin:0 0 8px">${cruces}</p>
      <p class="nota" style="margin:0 0 10px">Si todavía faltan jornadas por agregar, agrégalas primero en el calendario. La fase final solo se arma cuando tú lo decidas.</p>
      <button class="btn naranja ancho" data-armar>Armar la fase final</button></div>`;
  }

  function enlazarFaseFinal() {
    $$('[data-armar]').forEach(b => {
      b.onclick = async () => {
        const t = torneo();
        if (!(await confirmar('Se crearán los partidos de la fase final con la tabla actual. Los demás equipos quedan eliminados.', 'Armar'))) return;
        const n = T.armarFaseFinal(t);
        guardar(true); render();
        if (n.length) toast('Listo: fase final armada.');
      };
    });
  }

  function faseActual(t) {
    const camp = T.campeon(t);
    if (camp) return 'Torneo terminado';
    const pend = ordenados(t).filter(p => p.estado !== 'finalizado');
    if (!t.partidos.length) return DP.deporte(t.deporte).nombre + ' · inscripción de equipos';
    if (!pend.length) return t.config.formato === 'suizo' ? 'Ronda ' + T.rondaSuiza(t) + ' de ' + (t.config.rondas || 5) + ' terminada' : 'Todos los partidos jugados';
    const f = pend[0].fase;
    if (f === 'liga' && t.config.formato === 'suizo') return 'Sistema suizo · Ronda ' + pend[0].jornada + ' de ' + (t.config.rondas || 5);
    if (f === 'liga') {
      const jornadas = Math.max.apply(null, t.partidos.filter(p => p.fase === 'liga').map(p => p.jornada));
      return (t.config.formato === 'grupos' ? 'Fase de grupos' : 'Todos contra todos') + ' · Jornada ' + pend[0].jornada + ' de ' + jornadas;
    }
    return 'Fase final · ' + FASE[f];
  }

  // ---------- Partidos ----------
  function tarjetaPartido(p) {
    const editar = nav.editarCal && nav.tab === 'partidos' && !nav.pila.length;
    return V.tarjetaPartido(ctx(), p, editar ? 'data-editar' : 'data-partido', editar ? 'editable' : '');
  }

  function enlazarPartidos() {
    $$('[data-partido]').forEach(b => { b.onclick = () => abrir({ tipo: 'partido', id: b.dataset.partido }); });
  }

  function ordenados(t) { return V.ordenados(t); }

  // Revisión del calendario: cruces que faltan, repetidos y equipos que juegan dos veces en una jornada.
  function revisarCalendario(t) {
    const liga = t.partidos.filter(p => p.fase === 'liga');
    const clave = (a, b) => [a, b].sort().join('|');
    const cuenta = {};
    for (const p of liga) { const k = clave(p.local, p.visita); cuenta[k] = (cuenta[k] || 0) + 1; }
    const faltan = [], repetidos = [];
    const v = t.config.vueltas === 2 ? 2 : 1;
    const grupos = t.config.formato === 'grupos';
    for (let i = 0; i < t.equipos.length; i++) for (let j = i + 1; j < t.equipos.length; j++) {
      if (grupos && t.equipos[i].grupo !== t.equipos[j].grupo) continue;
      const a = t.equipos[i].id, b = t.equipos[j].id, n = cuenta[clave(a, b)] || 0;
      if (n < v) faltan.push([a, b]); else if (n > v) repetidos.push([a, b, n]);
    }
    const dobles = [];
    const porJ = {};
    for (const p of liga) { (porJ[p.jornada] = porJ[p.jornada] || []).push(p.local, p.visita); }
    for (const j in porJ) {
      const vistos = {};
      for (const e of porJ[j]) vistos[e] = (vistos[e] || 0) + 1;
      for (const e in vistos) if (vistos[e] > 1) dobles.push([+j, e]);
    }
    return { faltan, repetidos, dobles };
  }

  function vistaPartidos() {
    const t = torneo();
    const ed = nav.editarCal;
    cabecera('Partidos', ed ? 'Editando el calendario' : t.nombre,
      `${ed || !t.partidos.length ? '' : `<button class="icono" id="imgJor" aria-label="Imagen de la jornada">${ICO.imagen}</button><button class="icono" id="arbLinks" aria-label="Links para árbitros">${ICO.pito}</button>`}<button class="icono ${ed ? 'on' : ''}" id="edCal" aria-label="${ed ? 'Terminar de editar' : 'Editar calendario'}">${ed ? ICO.listo : ICO.lapiz}</button>`);
    const liga = t.partidos.filter(p => p.fase === 'liga');
    let h = '';
    const cfg = t.config;
    if (!liga.length && !t.llave && !ed) {
      const n = t.equipos.length;
      const v = cfg.vueltas === 2 ? 2 : 1;
      if (cfg.formato === 'suizo') {
        h = `<div class="tarjeta"><h2>Sistema suizo</h2>
          <p>Con <b>${n}</b> jugadores se juegan <b>${cfg.rondas || 5}</b> rondas. En cada una se enfrentan jugadores con puntaje parecido, sin repetir rival y alternando blancas y negras${n % 2 ? '; como son impares, en cada ronda uno queda libre y suma 1 punto' : ''}.</p>
          <p class="nota">La ronda 1 empareja la primera mitad de la lista contra la segunda (el orden de la lista es la siembra). Las demás rondas se emparejan cuando termine la anterior.</p>
          <button class="btn naranja ancho" id="gen" ${n < 2 ? 'disabled' : ''} style="margin-top:12px">Emparejar ronda 1</button></div>`;
      } else if (cfg.formato === 'eliminacion') {
        let S = 2; while (S < n) S *= 2;
        h = `<div class="tarjeta"><h2>Llave de eliminación</h2>
          <p>Con <b>${n}</b> equipos la llave es de <b>${S}</b>${S > n ? `: ${S - n} equipo${S - n === 1 ? '' : 's'} pasa${S - n === 1 ? '' : 'n'} directo a la segunda ronda` : ''}. Quien pierde queda eliminado${cfg.tercerPuesto ? '; hay partido por el tercer puesto' : ''}.</p>
          <p class="nota">El orden de la lista de Equipos se usa como siembra: el primero y el segundo solo se cruzan en la final. Si prefieres al azar, usa «Sortear llave».</p>
          <button class="btn naranja ancho" id="genOrden" ${n < 2 ? 'disabled' : ''} style="margin-top:12px">Armar llave con el orden de la lista</button>
          <button class="btn suave ancho" id="gen" ${n < 2 ? 'disabled' : ''} style="margin-top:10px">Sortear llave</button></div>`;
      } else if (cfg.formato === 'grupos') {
        const G = T.nombresGrupos(t);
        h = `<div class="tarjeta"><h2>Grupos</h2>
          <p>${G.length} grupos; pasan ${cfg.pasanPorGrupo} por grupo a la fase final. Asigna los grupos a mano o sortéalos, y luego genera el calendario.</p>
          ${G.map(g => `<div class="paso-t" style="margin-top:10px">Grupo ${g}</div>` + t.equipos.filter(e => e.grupo === g).map(e => `<div style="display:flex;gap:8px;align-items:center;padding:3px 0">${escudo(e.id, 22)}<span style="flex:1">${esc(e.nombre)}</span></div>`).join('')).join('')}
          ${t.equipos.some(e => G.indexOf(e.grupo) < 0) ? `<p class="nota">Sin grupo: ${t.equipos.filter(e => G.indexOf(e.grupo) < 0).map(e => esc(e.nombre)).join(', ')}</p>` : ''}
          <p class="nota">Para mover un equipo de grupo, ábrelo en Equipos.</p>
          <button class="btn suave ancho" id="sortear" ${n < 2 ? 'disabled' : ''} style="margin-top:10px">Sortear grupos</button>
          <button class="btn naranja ancho" id="gen" ${n < 2 ? 'disabled' : ''} style="margin-top:10px">Generar calendario de grupos</button></div>`;
      } else {
        h = `<div class="tarjeta"><h2>Calendario</h2>
          <p>Con <b>${n}</b> equipo${n === 1 ? '' : 's'} se jugarán <b>${v * n * (n - 1) / 2}</b> partidos en <b>${v * (n % 2 ? n : Math.max(n - 1, 0))}</b> jornadas${v === 2 ? ' (ida y vuelta)' : ''}${n % 2 && n > 1 ? '; en cada jornada descansa un equipo' : ''}.</p>
          <p class="nota">${cfg.clasifican >= 2 ? `Después pasan a la fase final los ${Math.min(cfg.clasifican, n)} mejores; ${n > cfg.clasifican ? 'los demás quedan eliminados' : 'nadie queda eliminado'}.` : 'Sin fase final: gana quien termine primero en la tabla.'} Puedes cambiarlo en Ajustes.</p>
          <button class="btn naranja ancho" id="gen" ${n < 2 ? 'disabled' : ''} style="margin-top:12px">Generar calendario automático</button>
          <button class="btn suave ancho" id="aMano" ${n < 2 ? 'disabled' : ''} style="margin-top:10px">Armarlo a mano</button></div>`;
      }
    } else {
      if (ed) {
        const r = revisarCalendario(t);
        const nom = (id) => esc(nombreEq(id));
        let aviso = '';
        if (r.dobles.length) aviso += `<p class="nota" style="color:var(--rojo)"><b>Juega dos veces en la misma jornada:</b> ${r.dobles.map(d => nom(d[1]) + ' (J' + d[0] + ')').join(', ')}</p>`;
        if (r.repetidos.length) aviso += `<p class="nota" style="color:var(--rojo)"><b>Cruces repetidos:</b> ${r.repetidos.map(x => nom(x[0]) + ' vs ' + nom(x[1]) + ' (' + x[2] + ' veces)').join(', ')}</p>`;
        if (r.faltan.length) aviso += `<p class="nota"><b>Cruces sin programar (${r.faltan.length}):</b> ${r.faltan.slice(0, 12).map(x => nom(x[0]) + ' vs ' + nom(x[1])).join(', ')}${r.faltan.length > 12 ? '…' : ''}</p>`;
        if (!aviso) aviso = '<p class="nota" style="color:var(--verde)"><b>✓ Calendario completo:</b> todos se enfrentan una vez y nadie juega dos veces en una jornada.</p>';
        h += `<div class="tarjeta borde-edit"><h2>Modo edición</h2><p class="nota" style="margin:0 0 8px">Toca un partido para cambiar equipos, jornada, fecha, hora o cancha, moverlo o borrarlo. Los partidos ya jugados solo cambian de jornada, fecha y lugar.</p>${aviso}
          <div class="fila-btns" style="margin-top:10px"><button class="btn naranja" id="addP">${ICO.mas} Agregar partido</button><button class="btn" id="listoEd">${ICO.listo} Listo</button></div></div>`;
      }
      h += tarjetaChoques(t);
      if (!ed) h += tarjetaFaseFinal(t);
      for (const fase of ['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi', 'tercero', 'final']) {
        const ps = ordenados(t).filter(p => p.fase === fase);
        if (ps.length) h += `<div class="seccion">${FASE[fase]}</div>` + ps.map(tarjetaPartido).join('');
      }
      const jornadas = [...new Set(liga.map(p => p.jornada))].sort((a, b) => a - b);
      for (const j of jornadas) {
        const ps = ordenados(t).filter(p => p.fase === 'liga' && p.jornada === j);
        const juegan = new Set(); ps.forEach(p => { juegan.add(p.local); juegan.add(p.visita); });
        const suizo = cfg.formato === 'suizo';
        const descansa = cfg.formato === 'grupos' ? [] : suizo ? (t.byes || []).filter(b => b.ronda === j).map(b => equipo(b.equipo)).filter(Boolean) : t.equipos.filter(e => !juegan.has(e.id));
        h += `<div class="seccion">${suizo ? 'Ronda' : 'Jornada'} ${j}${ed ? ` <button class="chip" data-progj="${j}">Programar fecha</button>` : ` <button class="chip" data-imgj="liga:${j}">${ICO.imagen} Imagen</button>`}</div>` + ps.map(tarjetaPartido).join('') +
          (descansa.length ? `<p class="nota" style="margin:-2px 4px 8px">${suizo ? 'Libre (suma 1 punto)' : 'Descansa'}: ${descansa.map(e => esc(e.nombre)).join(', ')}</p>` : '');
      }
      if (cfg.formato === 'suizo' && !ed) {
        const motivo = T.motivoSinRonda(t);
        const r = T.rondaSuiza(t);
        if (!motivo) h += `<button class="btn naranja ancho" id="sigRonda" style="margin-top:8px">Emparejar ronda ${r + 1} de ${cfg.rondas || 5}</button>`;
        else if (r < (cfg.rondas || 5)) h += `<p class="nota">${esc(motivo)} Después podrás emparejar la ronda ${r + 1}.</p>`;
      }
      const empezado = t.partidos.some(p => p.estado !== 'pendiente');
      const faltan = t.equipos.some(e => !liga.some(p => p.local === e.id || p.visita === e.id));
      if (!ed && !empezado && (liga.length || t.llave) && !(cfg.formato === 'suizo' && T.rondaSuiza(t) > 1)) h += `<button class="btn suave ancho" id="regen" style="margin-top:12px">${cfg.formato === 'eliminacion' ? 'Rehacer la llave' : 'Rehacer calendario'}${faltan && cfg.formato !== 'eliminacion' ? ' (hay equipos nuevos)' : ''}</button>`;
      else if (!ed && faltan) h += `<p class="nota">Hay equipos que no están en el calendario. Puedes agregar sus partidos con el lápiz (editar calendario).</p>`;
    }
    $view.innerHTML = h;
    enlazarPartidos();
    $$('[data-editar]').forEach(b => { b.onclick = () => hojaEditarPartido(partido(b.dataset.editar)); });
    enlazarFaseFinal();
    $$('[data-progj]').forEach(b => { b.onclick = () => hojaProgramarJornada(+b.dataset.progj); });
    $('#edCal').onclick = () => { nav.editarCal = !nav.editarCal; render(); };
    if ($('#arbLinks')) $('#arbLinks').onclick = () => hojaLinkArbitro([]);
    if ($('#imgJor')) $('#imgJor').onclick = () => hojaImagenJornada(null);
    $$('[data-imgj]').forEach(b => { b.onclick = () => hojaImagenJornada(b.dataset.imgj); });
    if ($('#listoEd')) $('#listoEd').onclick = () => { nav.editarCal = false; render(); };
    if ($('#addP')) $('#addP').onclick = () => hojaEditarPartido(null);
    const gen = $('#gen');
    if (gen) gen.onclick = () => generarCalendario();
    if ($('#genOrden')) $('#genOrden').onclick = () => {
      const err = T.generarCalendario(t, t.equipos.map(e => e.id));
      if (err) { toast(err); return; }
      guardar(true); render(); toast('Llave armada.');
    };
    if ($('#sigRonda')) $('#sigRonda').onclick = () => {
      const err = T.generarRondaSuiza(t);
      if (err) { toast(err); return; }
      guardar(true); render(); toast('Ronda ' + T.rondaSuiza(t) + ' emparejada.');
    };
    if ($('#sortear')) $('#sortear').onclick = () => { T.sortearGrupos(t, false); guardar(); render(); toast('Grupos sorteados.'); };
    if ($('#aMano')) $('#aMano').onclick = () => { nav.editarCal = true; render(); hojaEditarPartido(null); };
    const re = $('#regen');
    if (re) re.onclick = async () => {
      if (await confirmar('Se borrará el calendario actual (con fechas y cambios hechos a mano) y se hará uno nuevo con los equipos inscritos.', 'Rehacer')) {
        t.partidos = []; delete t.llave; t.byes = []; guardar(true); render();
      }
    };
  }

  function opcionesEquipo(sel) {
    return torneo().equipos.map(e => `<option value="${esc(e.id)}" ${e.id === sel ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('');
  }

  // Crear o editar un partido a mano.
  function hojaEditarPartido(p) {
    const t = torneo();
    if (t.equipos.length < 2) { toast('Necesitas al menos 2 equipos.'); return; }
    const nuevo = !p;
    const jugado = p && p.estado !== 'pendiente';
    const ligaJ = t.partidos.filter(x => x.fase === 'liga').map(x => x.jornada);
    const ultJ = ligaJ.length ? Math.max.apply(null, ligaJ) : 1;
    const st = {
      fase: p ? p.fase : 'liga',
      jornada: p ? p.jornada : ultJ,
      local: p ? p.local : t.equipos[0].id,
      visita: p ? p.visita : t.equipos[1].id,
      fecha: p && p.fecha ? p.fecha : '',
      lugar: p && p.lugar ? p.lugar : ''
    };
    const hermanos = () => p ? ordenados(t).filter(x => x.fase === p.fase && x.jornada === p.jornada) : [];
    const dibujar = (pn) => {
      const enLiga = st.fase === 'liga';
      const her = hermanos(); const pos = her.indexOf(p);
      pn.innerHTML = `<h3>${nuevo ? 'Agregar partido' : 'Editar partido'}</h3>
        ${jugado ? `<p class="nota" style="margin:0 0 10px">Este partido ${p.estado === 'envivo' ? 'está en juego' : 'ya se jugó'}: los equipos no se pueden cambiar.</p>` : ''}
        <label class="campo">Local<select id="pL" ${jugado ? 'disabled' : ''}>${opcionesEquipo(st.local)}</select></label>
        <button class="btn suave ancho" id="pSwap" ${jugado ? 'disabled' : ''} style="margin:-4px 0 12px">⇅ Intercambiar local y visitante</button>
        <label class="campo">Visitante<select id="pV" ${jugado ? 'disabled' : ''}>${opcionesEquipo(st.visita)}</select></label>
        ${enLiga ? `<label class="campo">Jornada<input id="pJ" type="number" inputmode="numeric" min="1" max="99" value="${esc(st.jornada)}"></label>` : `<p class="nota">${esc(FASE[st.fase])}</p>`}
        <div class="dos"><label class="campo">Día<input id="pF" type="date" value="${esc(st.fecha.slice(0, 10))}"></label>
        <label class="campo">Hora<input id="pH" type="time" value="${esc(st.fecha.slice(11, 16))}"></label></div>
        <label class="campo">Cancha o lugar (opcional)<input id="pLu" maxlength="40" list="dlCanchas" value="${esc(st.lugar)}" placeholder="Ej.: Coliseo del colegio"></label>${listaCanchas(t)}
        ${!nuevo && her.length > 1 ? `<div class="fila-btns" style="margin-bottom:10px"><button class="btn suave" id="pArr" ${pos <= 0 ? 'disabled' : ''}>↑ Jugar antes</button><button class="btn suave" id="pAba" ${pos >= her.length - 1 ? 'disabled' : ''}>↓ Jugar después</button></div>` : ''}
        <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok>${nuevo ? 'Agregar' : 'Guardar'}</button></div>
        ${!nuevo && !jugado ? `<button class="btn rojo ancho" id="pDel" style="margin-top:10px">${ICO.borrar} Borrar partido</button>` : ''}`;
      const leer = () => {
        if (!jugado) { st.local = $('#pL', pn).value; st.visita = $('#pV', pn).value; }
        if ($('#pJ', pn)) { const v = parseInt($('#pJ', pn).value, 10); st.jornada = isNaN(v) ? st.jornada : Math.max(1, Math.min(99, v)); }
        const f = $('#pF', pn).value, hh = $('#pH', pn).value;
        st.fecha = /^\d{4}-\d{2}-\d{2}$/.test(f) ? (/^\d{2}:\d{2}$/.test(hh) ? f + 'T' + hh : f) : '';
        st.lugar = $('#pLu', pn).value.trim().slice(0, 40);
      };
      $('#pSwap', pn).onclick = () => { leer(); const x = st.local; st.local = st.visita; st.visita = x; dibujar(pn); };
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      const mover = (d) => {
        const her2 = hermanos(); const i = her2.indexOf(p), o = her2[i + d];
        if (!o) return;
        // intercambiar su posición en la lista y, si ambos tienen hora, también la hora
        const a = t.partidos.indexOf(p), b = t.partidos.indexOf(o);
        t.partidos[a] = o; t.partidos[b] = p;
        if (p.fecha && o.fecha) { const f = p.fecha; p.fecha = o.fecha; o.fecha = f; st.fecha = p.fecha; }
        guardar(); render(); dibujar(pn);
      };
      if ($('#pArr', pn)) $('#pArr', pn).onclick = () => mover(-1);
      if ($('#pAba', pn)) $('#pAba', pn).onclick = () => mover(1);
      if ($('#pDel', pn)) $('#pDel', pn).onclick = async () => {
        if (await confirmar(`Se borrará ${nombreEq(p.local)} vs ${nombreEq(p.visita)}.`, 'Borrar', true)) {
          t.partidos = t.partidos.filter(x => x !== p); guardar(true); render();
        }
      };
      pn.querySelector('[data-ok]').onclick = async () => {
        leer();
        if (st.local === st.visita) { toast('Un equipo no puede jugar contra sí mismo.'); return; }
        // avisos (no bloquean)
        const avisos = [];
        if (st.fase === 'liga') {
          const otros = t.partidos.filter(x => x !== p && x.fase === 'liga');
          if (otros.some(x => [x.local, x.visita].sort().join() === [st.local, st.visita].sort().join())) avisos.push('Estos equipos ya se enfrentan en otra jornada.');
          const misma = otros.filter(x => x.jornada === st.jornada);
          for (const e of [st.local, st.visita]) if (misma.some(x => x.local === e || x.visita === e)) avisos.push(nombreEq(e) + ' ya juega en la jornada ' + st.jornada + '.');
        }
        if (!jugado && /T/.test(st.fecha)) {
          // se prueba con los datos nuevos, sin guardarlos todavía
          const prueba = Object.assign({}, p || { id: '_n', estado: 'pendiente', eventos: [] }, { local: st.local, visita: st.visita, fecha: st.fecha, lugar: st.lugar });
          const cs = T.choques(Object.assign({}, t, { partidos: t.partidos.filter(x => x !== p).concat([prueba]) })).filter(c => c.a === prueba || c.b === prueba);
          cs.slice(0, 2).forEach(c => avisos.push('Choque: ' + textoChoque(c) + '.'));
        }
        if (avisos.length) {
          cerrarHoja();
          if (!(await confirmar(avisos.join(' ') + ' ¿Guardar de todas formas?', 'Guardar'))) return;
        }
        let q = p;
        if (nuevo) { q = T.nuevoPartido('liga', st.jornada, st.local, st.visita); t.partidos.push(q); }
        if (!jugado) { q.local = st.local; q.visita = st.visita; }
        if (st.fase === 'liga') q.jornada = st.jornada;
        if (t.config.formato === 'grupos' && q.fase === 'liga') {
          const a = equipo(q.local), b = equipo(q.visita);
          if (a && b && a.grupo && a.grupo === b.grupo) q.grupo = a.grupo; else delete q.grupo;
        }
        if (st.fecha && st.fecha !== q.fecha) delete q.aplazado; // nueva fecha: deja de estar aplazado
        if (st.fecha) q.fecha = st.fecha; else delete q.fecha;
        if (st.lugar) q.lugar = st.lugar; else delete q.lugar;
        guardar(true); cerrarHoja(); render();
        toast(nuevo ? 'Partido agregado.' : 'Partido actualizado.');
      };
    };
    abrirHoja('', dibujar);
  }

  // Poner día, hora de inicio y cancha a toda una jornada (horas seguidas).
  const listaCanchas = (t) => `<datalist id="dlCanchas">${(t.config.canchas || []).map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist>`;
  const horaDe = (p) => (p.fecha || '').slice(11, 16);
  function textoChoque(c) {
    const n = (p) => nombreEq(p.local) + ' vs ' + nombreEq(p.visita) + ' (' + horaDe(p) + ')';
    return (c.tipo === 'equipo' ? nombreEq(c.equipo) + ' juega dos partidos a la vez: ' : c.a.lugar + ' está ocupada: ') + n(c.a) + ' y ' + n(c.b);
  }
  function tarjetaChoques(t) {
    const cs = T.choques(t);
    if (!cs.length) return '';
    return `<div class="aviso-suave" id="choques"><b>${cs.length === 1 ? 'Hay un choque de horario' : 'Hay ' + cs.length + ' choques de horario'}</b> (cada partido ocupa ${T.duracionPartido(t)} min)<ul style="margin:6px 0 0;padding-left:18px">${cs.slice(0, 6).map(c => `<li>${esc(diaDe(c.a.fecha))} · ${esc(textoChoque(c))}</li>`).join('')}</ul>${cs.length > 6 ? '<p class="nota" style="margin:4px 0 0">Y ' + (cs.length - 6) + ' más.</p>' : ''}</div>`;
  }
  const diaDe = (f) => V.fechaTxt(String(f || '').slice(0, 10));

  function hojaProgramarJornada(j) {
    const t = torneo();
    const ps = ordenados(t).filter(p => p.fase === 'liga' && p.jornada === j);
    const pend = ps.filter(p => p.estado === 'pendiente');
    const prim = ps.find(p => p.fecha) || {};
    const cans = t.config.canchas || [];
    const durDef = T.duracionPartido(t);
    abrirHoja(`<h3>Programar jornada ${j}</h3>
      <p class="nota" style="margin:0 0 10px">Se ponen el día y la hora a los ${pend.length} partidos pendientes, uno tras otro en el orden en que aparecen.</p>
      <div class="dos"><label class="campo">Día<input id="jF" type="date" value="${esc((prim.fecha || '').slice(0, 10))}"></label>
      <label class="campo">Hora del primero<input id="jH" type="time" value="${esc((prim.fecha || '').slice(11, 16) || '14:00')}"></label></div>
      <label class="campo">Minutos entre un partido y el siguiente<input id="jM" type="number" inputmode="numeric" min="0" max="300" value="${durDef}"></label>
      ${cans.length > 1 ? `<div class="paso-t">Canchas (se juega en todas a la vez)</div><div class="lista-chk">${cans.map((c, i) => `<label class="chk"><input type="checkbox" data-jc="${i}" checked><span><b>${esc(c)}</b></span></label>`).join('')}</div>` : `<label class="campo">Cancha o lugar (opcional)<input id="jL" maxlength="40" list="dlCanchas" value="${esc(prim.lugar || cans[0] || '')}"></label>${listaCanchas(t)}`}
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok ${pend.length ? '' : 'disabled'}>Programar</button></div>
      <button class="btn suave ancho" id="jQuitar" style="margin-top:10px">Quitar fechas de esta jornada</button>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      $('#jQuitar', pn).onclick = () => { pend.forEach(p => { delete p.fecha; }); guardar(true); cerrarHoja(); render(); };
      pn.querySelector('[data-ok]').onclick = () => {
        const f = $('#jF', pn).value, hh = $('#jH', pn).value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) { toast('Elige el día.'); return; }
        const paso = Math.max(0, Math.min(300, parseInt($('#jM', pn).value, 10) || 0));
        const lugares = $('#jL', pn) ? [$('#jL', pn).value.trim().slice(0, 40)].filter(Boolean) : $$('[data-jc]', pn).filter(x => x.checked).map(x => cans[+x.dataset.jc]);
        if (!$('#jL', pn) && !lugares.length) { toast('Elige al menos una cancha.'); return; }
        T.programar(pend, f, hh, paso, lugares);
        guardar(true); cerrarHoja(); render(); { const n = T.choques(t).length; toast('Jornada ' + j + ' programada.' + (n ? ' Ojo: hay choques de horario.' : ''), n ? 5000 : undefined); }
      };
    });
  }

  function generarCalendario() {
    const t = torneo();
    if (t.equipos.length < 2) { toast('Necesitas al menos 2 equipos.'); return; }
    // orden aleatorio para que el sorteo sea justo
    const ids = t.equipos.map(e => e.id).sort(() => Math.random() - 0.5);
    const err = T.generarCalendario(t, ids);
    if (err) { toast(err); render(); return; }
    guardar(true); render();
    toast(t.config.formato === 'eliminacion' ? 'Llave sorteada.' : 'Calendario listo: ' + t.partidos.length + ' partidos.');
  }

  // ---------- Equipos ----------
  // Individual: el participante tiene un solo jugador con su mismo nombre (para estadísticas y tarjeta).
  function sincronizarIndividual(t, e) {
    if (DP.etiquetas(t).modo !== 'jugador') return;
    const j = e.jugadores && e.jugadores[0];
    e.jugadores = [Object.assign(j || { id: T.uid(), numero: null }, { nombre: e.nombre })];
  }

  function vistaEquipos() {
    const t = torneo();
    const E = DP.etiquetas(t);
    cabecera(E.Varios, t.nombre);
    const sub = (e) => E.modo === 'jugador' ? (t.config.formato === 'suizo' ? 'Siembra n.º ' + (t.equipos.indexOf(e) + 1) : '') :
      E.modo === 'pareja' ? (e.jugadores || []).map(j => j.nombre).join(' / ') || 'Sin integrantes' :
        `${(e.jugadores || []).length} jugador${(e.jugadores || []).length === 1 ? '' : 'es'}`;
    const lista = t.equipos.map(e => `<button class="eq-fila" data-eq="${esc(e.id)}">${ES.html(e, 40)}<div class="nom"><b>${esc(e.nombre)}</b><span>${e.retirado ? '<b class="ret">Retirado</b> · ' : ''}${esc(sub(e))}</span></div>${ICO.chev}</button>`).join('');
    $view.innerHTML = (t.equipos.length ? `<div class="lista-eq">${lista}</div>` :
      `<div class="vacio-msg"><strong>Aún no hay ${E.varios}</strong>${E.modo === 'equipo' ? 'Agrega cada equipo con su nombre, escudo y jugadores.' : E.modo === 'pareja' ? 'Agrega cada pareja con sus dos integrantes.' : 'Agrega a cada jugador con su nombre.'}</div>`) +
      `<button class="btn naranja ancho" id="nuevoEq" style="margin-top:14px">${ICO.mas} Agregar ${E.uno}</button>
      ${E.modo === 'jugador' && t.equipos.length === 0 ? '' : ''}
      ${E.modo !== 'equipo' ? `<button class="btn suave ancho" id="variosEq" style="margin-top:8px">${ICO.texto} Agregar varios a la vez</button>` : ''}
      ${t.config.formato === 'suizo' && t.equipos.length ? '<p class="nota">El orden de la lista es la siembra del suizo (el primero es el más fuerte). Para cambiarla, borra y vuelve a agregar, o agrégalos de una vez en orden.</p>' : ''}`;
    $$('[data-eq]').forEach(b => { b.onclick = () => abrir({ tipo: 'equipo', id: b.dataset.eq }); });
    $('#nuevoEq').onclick = () => {
      const empezado = t.partidos.some(p => p.estado !== 'pendiente');
      const e = { id: T.uid(), nombre: E.Uno + ' ' + (t.equipos.length + 1), escudo: null, jugadores: [] };
      e.escudo = ES.proponer(e.nombre, 0);
      e.nuevo = true;
      sincronizarIndividual(t, e);
      t.equipos.push(e); guardar();
      abrir({ tipo: 'equipo', id: e.id });
      if (t.partidos.length && t.config.formato !== 'suizo') toast(empezado ? 'El torneo ya empezó: este ' + E.uno + ' no entrará al calendario.' : 'Recuerda rehacer el calendario en Partidos.', 4500);
    };
    if ($('#variosEq')) $('#variosEq').onclick = () => hojaVarios(t);
  }

  // Agregar varios jugadores o parejas pegando o escribiendo una lista (uno por línea; parejas con «/»).
  function hojaVarios(t) {
    const E = DP.etiquetas(t);
    abrirHoja(`<h3>Agregar ${E.varios}</h3>
      <p class="nota" style="margin:0 0 8px">Uno por línea. ${E.modo === 'pareja' ? 'Escribe los dos integrantes separados por «/», por ejemplo: <b>Ana Ruiz / Luis Gómez</b>.' : t.config.formato === 'suizo' ? 'En orden de fuerza: el primero es el cabeza de serie.' : ''} Puedes dictar con el micrófono del teclado.</p>
      <label class="campo"><textarea id="txtV" placeholder="${E.modo === 'pareja' ? 'Ana Ruiz / Luis Gómez' : 'Ana Ruiz'}"></textarea></label>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok>Agregar</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        const lineas = $('#txtV', pn).value.split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 200);
        if (!lineas.length) { toast('Escribe al menos uno.'); return; }
        for (const l of lineas) {
          const partes = l.split('/').map(x => PL.titulo(x.trim())).filter(Boolean).slice(0, 2);
          const nombre = E.modo === 'pareja' ? partes.map(x => x.split(' ')[0] + (x.split(' ')[1] ? ' ' + x.split(' ')[1] : '')).join(' / ') : PL.titulo(l).slice(0, 40);
          const e = { id: T.uid(), nombre: nombre.slice(0, 40), escudo: null, jugadores: [] };
          e.escudo = ES.proponer(e.nombre, t.equipos.length);
          if (E.modo === 'pareja') e.jugadores = partes.map(x => ({ id: T.uid(), numero: null, nombre: x.slice(0, 60) }));
          sincronizarIndividual(t, e);
          t.equipos.push(e);
        }
        guardar(true); cerrarHoja(); render(); toast(lineas.length + ' agregados.');
      };
    });
  }

  function vistaEquipo(id) {
    const t = torneo(), e = equipo(id);
    if (!e) { nav.pila.pop(); render(); return; }
    const E = DP.etiquetas(t);
    cabecera(e.nombre, E.Uno);
    sincronizarIndividual(t, e);
    const max = t.config.maxJugadores;
    const n = e.jugadores.length;
    const ind = E.modo === 'jugador';
    $view.innerHTML = `
      <div class="tarjeta">
        <label class="campo">${ind ? 'Nombre del jugador' : 'Nombre ' + (E.modo === 'pareja' ? 'de la pareja' : 'del equipo')}<input id="nomEq" maxlength="40" value="${esc(e.nuevo ? '' : e.nombre)}" placeholder="${esc(e.nombre)}"></label>
        ${t.config.formato === 'grupos' ? `<div class="paso-t">Grupo</div><div class="chips">${T.nombresGrupos(t).map(g => `<button class="chip ${e.grupo === g ? 'on' : ''}" data-grupo="${esc(g)}" ${t.partidos.some(p => p.fase === 'liga') ? 'disabled' : ''}>Grupo ${g}</button>`).join('')}</div>` : ''}
        <div class="escudo-editor"><div class="prev" id="prevEsc">${ES.html(e, 80)}</div>
          <div class="fila-btns" style="flex:1">
            <button class="btn suave" id="escProp">Proponer</button>
            <button class="btn suave" id="escEdit">Editar</button>
            <button class="btn suave" id="escFoto">Foto</button>
            <button class="btn suave" id="escNada">En blanco</button>
          </div></div>
      </div>
      ${ind ? `<div class="tarjeta" style="display:flex;gap:12px;align-items:center"><div class="foto-grande" style="width:64px;height:84px">${e.jugadores[0].foto ? `<img src="${esc(e.jugadores[0].foto)}" alt="">` : ICO.foto}</div><div style="flex:1"><b>Foto y tarjeta</b><p class="nota" style="margin:2px 0 8px">La foto sale en su tarjeta de jugador.</p><button class="btn suave" id="indFoto">${ICO.camara} Foto y tarjeta</button></div></div>
        <button class="btn rojo ancho" id="delEq" style="margin-top:6px">${ICO.borrar} Eliminar jugador</button>` : `
      ${t.inscripciones && t.inscripciones[e.id] ? `<div class="tarjeta borde-edit" style="display:flex;gap:10px;align-items:center"><b style="flex:1">Llegó una solicitud del delegado</b><button class="btn naranja" id="verIns">Revisar</button></div>` : ''}
      <div class="seccion">${E.modo === 'pareja' ? 'Integrantes' : 'Jugadores'} <span class="cuenta ${n > max ? 'mal' : ''}">${n}/${max}</span></div>
      ${E.modo === 'equipo' ? tarjetaDelegados(t, e) : `<div class="fila-btns" style="margin-bottom:10px"><button class="btn suave" id="linkIns">${ICO.compartir} ${linkDeEquipo(t, e.id) ? 'Reenviar link de inscripción' : 'Link de inscripción'}</button></div>`}
      ${n ? `<div class="fila-btns" style="margin-bottom:10px"><button class="btn suave" id="verTarj">${ICO.foto} Tarjetas</button></div>` : ''}
      <div class="tarjeta">
        <div class="fila-btns" style="margin-bottom:10px">
          <button class="btn" id="jDictar">${ICO.mic} Dictar</button>
          <button class="btn" id="jFoto">${ICO.camara} Planilla</button>
          <button class="btn suave" id="jPegar">${ICO.texto} Pegar lista</button>
        </div>
        <div id="listaJug">${e.jugadores.map(filaJugador).join('')}</div>
        <div class="jug" style="border:0"><input class="num" id="nNum" inputmode="numeric" maxlength="3" placeholder="#" aria-label="Número"><input id="nNom" maxlength="60" placeholder="Nombre del jugador" enterkeyhint="done"><button class="mini arq" id="nArq" title="Arquero">A</button><button class="mini" id="nAdd" aria-label="Agregar">${ICO.mas}</button></div>
        <p class="nota">${fam() === 'goles' ? 'Toca <b>A</b> si quieres marcar arqueros (es opcional: cualquiera puede atajar). ' : ''}Este torneo admite hasta ${max} jugadores por ${E.uno} (puedes cambiarlo en Ajustes).</p>
      </div>
      ${E.modo === 'equipo' ? tarjetaCuerpo(e) : ''}
      ${t.partidos.length ? (e.retirado ? '<button class="btn naranja ancho" id="reinEq" style="margin-top:6px">Reintegrar al torneo</button>' : `<button class="btn claro ancho" id="retEq" style="margin-top:6px">Retirar del torneo</button>`) : ''}
      <button class="btn rojo ancho" id="delEq" style="margin-top:6px">${ICO.borrar} Eliminar ${E.uno}</button>`}`;

    const nom = $('#nomEq');
    nom.oninput = () => {
      const v = nom.value.trim();
      const viejo = e.nombre;
      e.nombre = v || viejo;
      if (v) delete e.nuevo;
      sincronizarIndividual(t, e);
      // si el escudo es la propuesta automática con iniciales, actualiza las iniciales
      if (v && e.escudo && e.escudo.tipo === 'gen' && e.escudo.texto === ES.iniciales(viejo)) {
        e.escudo.texto = ES.iniciales(v); $('#prevEsc').innerHTML = ES.html(e, 80);
      }
      $title.textContent = e.nombre; guardar();
    };
    let semilla = 0;
    $('#escProp').onclick = () => { semilla++; e.escudo = ES.proponer(e.nombre, semilla); guardar(); $('#prevEsc').innerHTML = ES.html(e, 80); };
    $('#escNada').onclick = () => { e.escudo = null; guardar(); $('#prevEsc').innerHTML = ES.html(e, 80); };
    $('#escEdit').onclick = () => editorEscudo(e);
    $('#escFoto').onclick = async () => {
      try {
        const img = await obtenerImagen('Escudo del equipo');
        if (!img) return;
        const src = await redimensionar(img, 320, true);
        e.escudo = { tipo: 'img', src: src }; guardar(); $('#prevEsc').innerHTML = ES.html(e, 80);
      } catch (err) { toast(err.message); }
    };

    const borrarEq = async () => {
      const usa = t.partidos.filter(p => p.local === e.id || p.visita === e.id);
      if (usa.some(p => p.estado !== 'pendiente')) { toast('Ya jugó partidos: no se puede eliminar.'); return; }
      if (await confirmar(`Se eliminará ${e.nombre}${usa.length ? ' y sus partidos pendientes (rehaz el calendario después)' : ''}.`, 'Eliminar', true)) {
        t.partidos = t.partidos.filter(p => usa.indexOf(p) < 0);
        t.equipos = t.equipos.filter(x => x.id !== e.id);
        guardar(true); nav.pila.pop(); render();
      }
    };
    $$('[data-grupo]').forEach(b => { b.onclick = () => { e.grupo = b.dataset.grupo; guardar(); $$('[data-grupo]').forEach(x => x.classList.toggle('on', x === b)); }; });
    $('#delEq').onclick = borrarEq;
    if ($('#retEq')) $('#retEq').onclick = () => hojaRetirar(e);
    if ($('#reinEq')) $('#reinEq').onclick = () => reintegrar(e);
    if (ind) { $('#indFoto').onclick = () => hojaFotoJugador(e, e.jugadores[0]); return; }
    const listaJ = $('#listaJug');
    const enlazarJug = () => {
      $$('.jug[data-j]', listaJ).forEach(row => {
        const j = e.jugadores.find(x => x.id === row.dataset.j);
        if (!j) return;
        row.querySelector('.num').oninput = (ev) => { const v = ev.target.value.replace(/\D/g, ''); j.numero = v === '' ? null : parseInt(v, 10); guardar(); };
        row.querySelector('.nomj').oninput = (ev) => { j.nombre = ev.target.value.trim() || j.nombre; guardar(); };
        row.querySelector('.arq').onclick = (ev) => { j.arquero = !j.arquero; ev.currentTarget.classList.toggle('on', j.arquero); guardar(); };
        row.querySelector('.fotoj').onclick = () => hojaFotoJugador(e, j);
        row.querySelector('.del').onclick = async () => {
          const usado = torneo().partidos.some(p => p.eventos.some(x => x.jugador === j.id || x.asistencia === j.id));
          if (await confirmar(usado ? `${j.nombre} tiene goles o tarjetas registrados. Si lo borras, esos registros quedarán sin nombre.` : `¿Quitar a ${j.nombre}?`, 'Quitar', true)) {
            e.jugadores = e.jugadores.filter(x => x.id !== j.id); guardar(); render();
          }
        };
      });
    };
    enlazarJug();
    let nArq = false;
    $('#nArq').onclick = (ev) => { nArq = !nArq; ev.currentTarget.classList.toggle('on', nArq); };
    const agregar = () => {
      const nombre = $('#nNom').value.trim();
      if (!nombre) { $('#nNom').focus(); return; }
      const num = $('#nNum').value.replace(/\D/g, '');
      agregarJugadores(e, [{ numero: num === '' ? null : parseInt(num, 10), nombre: PL.titulo(nombre), arquero: nArq }]);
      render();
      setTimeout(() => { const i = $('#nNum'); if (i) i.focus(); }, 30);
    };
    $('#nAdd').onclick = agregar;
    $('#nNom').onkeydown = (ev) => { if (ev.key === 'Enter') agregar(); };
    $('#jPegar').onclick = () => hojaTexto(e);
    $$('[data-cu]').forEach(i => {
      i.onchange = () => {
        e.cuerpo = e.cuerpo || {};
        const v = i.value.trim().replace(/\s+/g, ' ').slice(0, 60);
        if (v) e.cuerpo[i.dataset.cu] = v; else delete e.cuerpo[i.dataset.cu];
        if (!Object.keys(e.cuerpo).length) delete e.cuerpo;
        guardar(); toast('Guardado.');
      };
    });
    if ($('#linkIns')) $('#linkIns').onclick = () => hojaLinkInscripcion(e);
    $$('[data-dlg]').forEach(b => { b.onclick = () => hojaDelegado(e, b.dataset.dlg); });
    $$('[data-dlgq]').forEach(b => {
      b.onclick = async () => {
        const l = linksActivos(t).find(x => x.token === b.dataset.dlgq);
        if (l && await confirmar('Ese link dejará de funcionar. Puedes crear otro cuando quieras.', 'Anular link', true) && await quitarLink(t, l)) { render(); toast('Link anulado.'); }
      };
    });
    if ($('#verIns')) $('#verIns').onclick = () => hojaInscripcion(e);
    if ($('#verTarj')) $('#verTarj').onclick = () => abrir({ tipo: 'tarjetas', id: e.id });
    $('#jDictar').onclick = () => hojaDictado(e);
    $('#jFoto').onclick = () => leerFotoPlanilla(e);
  }

  function filaJugador(j) {
    return `<div class="jug" data-j="${esc(j.id)}"><button class="mini fotoj" aria-label="Foto y tarjeta">${j.foto ? `<img src="${esc(j.foto)}" alt="">` : ICO.foto}</button><input class="num" inputmode="numeric" maxlength="3" value="${j.numero == null ? '' : esc(j.numero)}" placeholder="#" aria-label="Número"><input class="nomj" aria-label="Nombre del jugador" maxlength="60" value="${esc(j.nombre)}"><button class="mini arq ${j.arquero ? 'on' : ''}" title="Arquero">A</button><button class="mini del" aria-label="Quitar">${ICO.borrar}</button></div>`;
  }

  function hojaFotoJugador(e, j) {
    abrirHoja(`<h3>${esc(j.nombre)}</h3>
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><div class="foto-grande">${j.foto ? `<img src="${esc(j.foto)}" alt="">` : ICO.foto}</div>
      <p class="nota" style="margin:0;flex:1">La foto sale en su tarjeta de jugador y en el monitor. Usa una foto de frente, de la cintura para arriba.</p></div>
      <div class="fila-btns"><button class="btn" data-f>${ICO.camara} ${j.foto ? 'Cambiar foto' : 'Poner foto'}</button>${j.foto ? '<button class="btn claro" data-q>Quitar</button>' : ''}</div>
      <button class="btn naranja ancho" data-t style="margin-top:10px">Ver su tarjeta</button>`, (pn) => {
      pn.querySelector('[data-f]').onclick = async () => {
        try {
          const img = await obtenerImagen('Foto de ' + j.nombre);
          if (!img) return;
          j.foto = await Tarjeta.recortarFoto(img); guardar(); cerrarHoja(); render(); toast('Foto guardada.');
        } catch (err) { toast(err.message); }
      };
      if (pn.querySelector('[data-q]')) pn.querySelector('[data-q]').onclick = () => { delete j.foto; guardar(); cerrarHoja(); render(); };
      pn.querySelector('[data-t]').onclick = () => { cerrarHoja(); abrir({ tipo: 'jugador', id: j.id }); };
    });
  }


  async function vistaTarjetas(eid) {
    const t = torneo(), e = equipo(eid);
    if (!e) { nav.pila.pop(); render(); return; }
    cabecera('Tarjetas', e.nombre);
    $view.innerHTML = '<div class="rejilla-tarjetas" id="rej"></div><p class="nota">Toca una tarjeta para ver los logros y el historial del jugador.</p>';
    const rej = $('#rej');
    const marca = nav.pila.length;
    for (const j of e.jugadores) {
      const info = Tarjeta.datos(t, j.id);
      const src = await Tarjeta.imagen(info, { foto: j.foto, escudoSrc: srcEscudo(eid), tam: 300 });
      if (nav.pila.length !== marca || !document.body.contains(rej)) return;
      const b = document.createElement('button'); b.className = 'mini-tarjeta'; b.innerHTML = `<img src="${esc(src)}" alt="Tarjeta de ${esc(j.nombre)}">`;
      b.onclick = () => abrir({ tipo: 'jugador', id: j.id });
      rej.appendChild(b);
    }
  }

  function srcEscudo(eid) {
    const eq = equipo(eid);
    if (eq && eq.escudo && eq.escudo.tipo === 'img') return eq.escudo.src;
    if (eq && eq.escudo && eq.escudo.tipo === 'gen') return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ES.svg(eq.escudo, 100));
    return null;
  }

  async function vistaJugador(jid) {
    const t = torneo();
    const info = Tarjeta.datos(t, jid);
    if (!info) { nav.pila.pop(); render(); return; }
    cabecera(info.jugador.nombre, info.equipo.nombre);
    $view.innerHTML = Tarjeta.perfilHTML(ctx(), info, '') + `<div class="fila-btns" style="margin-top:12px"><button class="btn naranja" id="tjShare">${ICO.compartir} Compartir tarjeta</button><button class="btn suave" id="tjFoto">${ICO.camara} Foto</button></div>`;
    const marca = nav.pila.length;
    const src = await Tarjeta.imagen(info, { foto: info.jugador.foto, escudoSrc: srcEscudo(info.equipo.id), tam: 600 });
    if (nav.pila.length !== marca) return;
    const im = $('#tarjetaImg'); if (im) im.src = src;
    $('#tjFoto').onclick = () => hojaFotoJugador(info.equipo, info.jugador);
    $('#tjShare').onclick = () => compartirImagen(src, 'tarjeta-' + info.jugador.nombre, 'Tarjeta de ' + info.jugador.nombre + ' · ' + t.nombre);
  }

  async function compartirImagen(dataUrl, nombre, texto) {
    const archivo = nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.png';
    try {
      if (FS && Share) {
        const w = await FS.writeFile({ path: archivo, data: dataUrl.split(',')[1], directory: 'CACHE' });
        await Share.share({ title: texto, text: texto, url: w.uri, dialogTitle: 'Compartir' });
      } else if (!(await compartirArchivoWeb(dataUrl, archivo, 'image/png', texto))) descargar(dataUrl, archivo);
    } catch (e) { if (!/cancel|abort/i.test(String(e && (e.message || e.name)))) toast('No se pudo compartir la imagen.'); }
  }

  // Hoja de compartir del sistema con un archivo (Safari en iPhone y Chrome en Android). Devuelve false si no se puede.
  async function compartirArchivoWeb(src, archivo, tipo, texto) {
    if (!navigator.share || !navigator.canShare || typeof File === 'undefined') return false;
    const blob = typeof src === 'string' ? dataUrlABlob(src) : src;
    const f = new File([blob], archivo, { type: tipo });
    const datos = { files: [f], title: texto || archivo, text: texto || '' };
    if (!navigator.canShare({ files: [f] })) return false;
    try { await navigator.share(datos); } catch (e) {
      if (!e || e.name !== 'NotAllowedError') throw e;
      // Safari pide que compartir salga directo de un toque: se ofrece un botón.
      const url = URL.createObjectURL(blob);
      abrirHoja(`<h3>Listo para compartir</h3>${/^image\//.test(tipo) ? `<img src="${esc(url)}" alt="" style="width:100%;border-radius:12px;margin-bottom:12px">` : `<p>${esc(archivo)}</p>`}
        <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-si>${ICO.compartir} Compartir</button></div>`, (pn) => {
        pn.querySelector('[data-no]').onclick = cerrarHoja;
        pn.querySelector('[data-si]').onclick = () => { navigator.share(datos).catch(() => {}); cerrarHoja(); };
      }, () => URL.revokeObjectURL(url));
    }
    return true;
  }
  function dataUrlABlob(u) {
    const [cab, b64] = u.split(',');
    const bin = atob(b64), n = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) n[i] = bin.charCodeAt(i);
    return new Blob([n], { type: (/data:([^;]+)/.exec(cab) || [])[1] || 'application/octet-stream' });
  }
  function descargar(href, archivo) {
    const a = document.createElement('a'); a.href = href; a.download = archivo; document.body.appendChild(a); a.click(); a.remove();
  }

  function agregarJugadores(e, lista) {
    let n = 0, rep = 0;
    for (const j of lista) {
      if (!j || !j.nombre) continue;
      const igual = e.jugadores.find(x => x.nombre.toLowerCase() === j.nombre.toLowerCase());
      if (igual) { if (j.numero != null && igual.numero == null) igual.numero = j.numero; rep++; continue; }
      e.jugadores.push({ id: T.uid(), numero: j.numero, nombre: j.nombre, arquero: !!j.arquero });
      n++;
    }
    e.jugadores.sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
    guardar();
    const max = torneo().config.maxJugadores;
    if (n || rep) toast(`${n} jugador${n === 1 ? '' : 'es'} agregado${n === 1 ? '' : 's'}${rep ? ` · ${rep} ya estaba${rep === 1 ? '' : 'n'}` : ''}${e.jugadores.length > max ? ` · ojo: pasan de ${max}` : ''}`);
    return n;
  }

  // Revisión antes de guardar una lista (dictado, texto o planilla).
  function hojaRevision(e, lista, titulo, extra) {
    if (!lista.length) { toast('No encontré jugadores. Intenta de nuevo.'); return; }
    const filas = () => lista.map((j, i) => `<div class="jug" data-i="${i}"><input class="num" inputmode="numeric" maxlength="3" value="${j.numero == null ? '' : esc(j.numero)}" placeholder="#" aria-label="Número"><input class="nomj" aria-label="Nombre del jugador" maxlength="60" value="${esc(j.nombre)}"><button class="mini arq ${j.arquero ? 'on' : ''}">A</button><button class="mini del">${ICO.borrar}</button></div>`).join('');
    abrirHoja(`<h3>${esc(titulo)}</h3>${extra || ''}<p class="nota" style="margin:0 0 8px">Corrige lo que haga falta antes de guardar.</p><div id="rev">${filas()}</div>
      <div class="fila-btns" style="margin-top:12px"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok>Guardar ${lista.length}</button></div>`, (p) => {
      const enlazar = () => {
        $$('.jug', p).forEach(r => {
          const j = lista[+r.dataset.i];
          r.querySelector('.num').oninput = (ev) => { const v = ev.target.value.replace(/\D/g, ''); j.numero = v === '' ? null : parseInt(v, 10); };
          r.querySelector('.nomj').oninput = (ev) => { j.nombre = ev.target.value.trim(); };
          r.querySelector('.arq').onclick = (ev) => { j.arquero = !j.arquero; ev.currentTarget.classList.toggle('on', j.arquero); };
          r.querySelector('.del').onclick = () => { lista.splice(+r.dataset.i, 1); $('#rev', p).innerHTML = filas(); p.querySelector('[data-ok]').textContent = 'Guardar ' + lista.length; enlazar(); };
        });
      };
      enlazar();
      p.querySelector('[data-no]').onclick = cerrarHoja;
      p.querySelector('[data-ok]').onclick = () => {
        const usarNombre = p.querySelector('#usarNombre');
        if (usarNombre && usarNombre.checked && usarNombre.value) { e.nombre = usarNombre.value; delete e.nuevo; }
        agregarJugadores(e, lista.map(j => ({ numero: j.numero, nombre: PL.titulo(j.nombre || ''), arquero: j.arquero })).filter(j => j.nombre));
        cerrarHoja(); render();
      };
    });
  }

  function hojaTexto(e) {
    abrirHoja(`<h3>Pegar lista</h3><label class="campo">Un jugador por línea: número y nombre<textarea id="txtL" placeholder="1 Kevin Ríos arquero&#10;7 Juan Pérez&#10;10 Andrés Gil"></textarea></label>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn" data-ok>Revisar</button></div>`, (p) => {
      p.querySelector('[data-no]').onclick = cerrarHoja;
      p.querySelector('[data-ok]').onclick = () => { const l = PL.parseLista($('#txtL', p).value); hojaRevision(e, l, 'Revisar lista'); };
    });
  }

  function hojaDictado(e) {
    let texto = '';
    const pintar = (p) => {
      const l = PL.parseLista(texto);
      $('#dicTxt', p).textContent = texto || 'Toca «Dictar» y di, por ejemplo: «número 7 Juan Pérez, siguiente, número 1 Kevin Ríos arquero».';
      p.querySelector('[data-ok]').disabled = !l.length;
      p.querySelector('[data-ok]').textContent = l.length ? `Revisar ${l.length}` : 'Revisar';
    };
    abrirHoja(`<h3>Dictar jugadores</h3><div class="tarjeta" id="dicTxt" style="min-height:90px;font-size:15px"></div>
      <div class="fila-btns"><button class="btn naranja" data-dic>${ICO.mic} Dictar</button><button class="btn suave" data-limp>Borrar</button></div>
      <div class="fila-btns" style="margin-top:10px"><button class="btn claro" data-no>Cancelar</button><button class="btn" data-ok disabled>Revisar</button></div>`, (p) => {
      pintar(p);
      p.querySelector('[data-dic]').onclick = async () => {
        try {
          const r = await PL.dictar();
          if (r) { texto = (texto ? texto + ', ' : '') + r; pintar(p); }
        } catch (err) { toast(err.message || String(err)); }
      };
      p.querySelector('[data-limp]').onclick = () => { texto = ''; pintar(p); };
      p.querySelector('[data-no]').onclick = cerrarHoja;
      p.querySelector('[data-ok]').onclick = () => hojaRevision(e, PL.parseLista(texto), 'Revisar dictado');
    });
  }

  async function leerFotoPlanilla(e) {
    if (!db.gemini) {
      const ir2 = await confirmar('Para leer la letra de la planilla se usa Gemini (Google) con tu propia clave gratuita. Agrégala en Ajustes.', 'Ir a Ajustes');
      if (ir2) { ajSec = 'planillas'; ir('ajustes'); }
      return;
    }
    let img;
    try { img = await obtenerImagen('Planilla del equipo'); } catch (err) { toast(err.message); return; }
    if (!img) return;
    abrirHoja('<h3>Leyendo la planilla</h3><div class="cargando">Gemini está leyendo la letra…</div><p class="nota">Necesita internet. Tarda unos segundos.</p>');
    try {
      const url = await redimensionar(img, 1600, false);
      const b64 = url.split(',')[1];
      const r = await PL.leerPlanilla(b64, 'image/jpeg', db.gemini, db.modelo);
      cerrarHoja();
      const extra = r.equipo && (e.nuevo || r.equipo.toLowerCase() !== e.nombre.toLowerCase())
        ? `<label class="interruptor" style="border:0;margin-bottom:6px">Usar «${esc(r.equipo)}» como nombre del equipo<input type="checkbox" id="usarNombre" value="${esc(r.equipo)}" ${e.nuevo ? 'checked' : ''}></label>` : '';
      hojaRevision(e, r.jugadores, 'Jugadores leídos', extra);
    } catch (err) {
      cerrarHoja();
      toast(err.message || 'No se pudo leer la planilla.', 6000);
    }
  }

  function editorEscudo(e) {
    const base = e.escudo && e.escudo.tipo === 'gen' ? Object.assign({}, e.escudo) : ES.proponer(e.nombre, 0);
    const chips = (obj, campo) => Object.keys(obj).map(k => `<button class="chip ${base[campo] === k ? 'on' : ''}" data-c="${campo}" data-v="${k}">${esc(obj[k].n)}</button>`).join('');
    const colores = (campo) => ES.COLORES.map(c => `<button class="color ${base[campo] === c.c ? 'on' : ''}" style="background:${c.c}" data-c="${campo}" data-v="${c.c}" aria-label="${esc(c.n)}"></button>`).join('');
    const pintar = (p) => {
      $('#escPrev', p).innerHTML = ES.svg(base, 110);
      $$('[data-c]', p).forEach(b => b.classList.toggle('on', base[b.dataset.c] === b.dataset.v));
    };
    abrirHoja(`<h3>Escudo</h3><div id="escPrev" style="display:grid;place-items:center;margin-bottom:10px"></div>
      <label class="campo">Letras (máx. 3)<input id="escTxt" maxlength="3" value="${esc(base.texto)}"></label>
      <div class="paso-t">Forma</div><div class="chips">${chips(ES.FORMAS, 'forma')}</div>
      <div class="paso-t">Diseño</div><div class="chips">${chips(ES.PATRONES, 'patron')}</div>
      <div class="paso-t">Figura</div><div class="chips">${chips(ES.EMBLEMAS, 'emblema')}</div>
      <div class="paso-t">Color principal</div><div class="colores">${colores('c1')}</div>
      <div class="paso-t">Color del diseño</div><div class="colores">${colores('c2')}</div>
      <div class="paso-t">Color de letras y borde</div><div class="colores">${colores('c3')}</div>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok>Usar este escudo</button></div>`, (p) => {
      pintar(p);
      $$('[data-c]', p).forEach(b => { b.onclick = () => { base[b.dataset.c] = b.dataset.v; pintar(p); }; });
      $('#escTxt', p).oninput = (ev) => { base.texto = ev.target.value.toUpperCase(); pintar(p); };
      p.querySelector('[data-no]').onclick = cerrarHoja;
      p.querySelector('[data-ok]').onclick = () => { e.escudo = base; guardar(); cerrarHoja(); render(); };
    });
  }

  // ---------- Imágenes ----------
  function obtenerImagen(titulo) {
    if (Camara) {
      return Camara.getPhoto({
        quality: 85, resultType: 'base64', source: 'PROMPT', width: 1800, correctOrientation: true,
        promptLabelHeader: titulo, promptLabelPhoto: 'Elegir de la galería', promptLabelPicture: 'Tomar foto', promptLabelCancel: 'Cancelar'
      }).then(f => 'data:image/' + (f.format === 'png' ? 'png' : 'jpeg') + ';base64,' + f.base64String)
        .catch(err => { if (/cancel/i.test(String(err && err.message))) return null; throw new Error('No se pudo abrir la cámara: ' + (err && err.message)); });
    }
    return new Promise((res) => {
      const inp = $('#archivo');
      inp.value = '';
      inp.onchange = () => {
        const f = inp.files && inp.files[0];
        if (!f) { res(null); return; }
        const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(f);
      };
      inp.click();
    });
  }

  function redimensionar(dataUrl, max, cuadrado) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        let w = im.naturalWidth, h = im.naturalHeight;
        const c = document.createElement('canvas');
        if (cuadrado) {
          const k = Math.min(1, max / Math.max(w, h));
          const lw = Math.round(w * k), lh = Math.round(h * k), lado = Math.max(lw, lh);
          c.width = lado; c.height = lado;
          c.getContext('2d').drawImage(im, (lado - lw) / 2, (lado - lh) / 2, lw, lh);
          let u = c.toDataURL('image/webp', 0.85);
          if (!/^data:image\/webp/.test(u)) u = c.toDataURL('image/png');
          res(u);
        } else {
          const k = Math.min(1, max / Math.max(w, h));
          c.width = Math.round(w * k); c.height = Math.round(h * k);
          const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.85));
        }
      };
      im.onerror = () => rej(new Error('La imagen no se pudo abrir.'));
      im.src = dataUrl;
    });
  }

  // ---------- Partido ----------
  function transcurrido(p) {
    const r = p.reloj;
    const cfg = torneo().config;
    const s = r.transcurrido + (r.corriendo && r.desde ? (Date.now() - r.desde) / 1000 : 0);
    const dur = T.duracionTiempo(cfg, r.tiempo);
    return cfg.relojDescendente !== false && dur > 0 ? Math.min(s, dur) : s;
  }
  // ¿Terminó el periodo actual? (reloj regresivo en cero, o terminado a mano en el fútbol)
  function periodoAcabado(p) {
    const cfg = torneo().config;
    const dur = T.duracionTiempo(cfg, p.reloj.tiempo);
    if (p.reloj.terminado) return true;
    return cfg.relojDescendente !== false && dur > 0 && transcurrido(p) >= dur;
  }

  function pausar(p) {
    if (!p.reloj.corriendo) return;
    p.reloj.transcurrido = transcurrido(p); p.reloj.corriendo = false; p.reloj.desde = null;
  }
  function reanudar(p) {
    if (p.reloj.corriendo || periodoAcabado(p)) return;
    p.reloj.corriendo = true; p.reloj.desde = Date.now();
  }

  function registrar(p, ev) {
    const cfg = torneo().config;
    const seg = Math.floor(transcurrido(p));
    const e = Object.assign({ id: T.uid(), tiempo: p.reloj.tiempo, seg: seg, abs: T.absoluto(cfg, p.reloj.tiempo, seg), ts: Date.now() }, ev);
    for (const jid of [e.jugador, e.asistencia]) {
      if (jid && p.convocados && Array.isArray(p.convocados[e.equipo]) && p.convocados[e.equipo].indexOf(jid) < 0) p.convocados[e.equipo].push(jid);
    }
    if (DP.familia(torneo()) === 'voleibol' || (DP.familia(torneo()) === 'tejo' && !(cfg.minutosTiempo > 0))) { e.seg = 0; e.abs = p.eventos.length; }
    if (e.tipo === 'gol' || e.tipo === 'autogol') {
      const recibe = e.tipo === 'gol' ? T.otro(p, e.equipo) : e.equipo;
      e.arqueroRival = T.arqueroEnCancha(p, recibe, e.abs);
    }
    p.eventos.push(e);
    guardar();
    return e;
  }

  function vistaPartido(id) {
    const t = torneo(), p = partido(id);
    if (!p) { nav.pila.pop(); render(); return; }
    const titulo = V.nombreFase(p);
    vistaPartidoDe(t, p, titulo);
    if (!LINK && !$acc.querySelector('[data-trans]')) $acc.insertAdjacentHTML('afterbegin', `<button class="icono${p.transmision ? ' activo-vivo' : ''}" data-trans="${esc(p.id)}" aria-label="Transmisión en vivo del partido">${ICO.vivo}</button>`);
  }
  function vistaPartidoDe(t, p, titulo) {
    const lk = !LINK && p.estado !== 'finalizado' && linkDePartido(t, p.id);
    if (lk) { cabecera(titulo, 'Lo registra el árbitro'); return vistaPartidoLink(t, p, lk); }
    if (p.estado === 'pendiente') { cabecera(titulo, nombreEq(p.local) + ' vs ' + nombreEq(p.visita)); return prePartido(t, p); }
    if (p.estado === 'finalizado') { cabecera(titulo, 'Partido terminado'); return resumenPartido(t, p); }
    if (!LINK && p.dispositivo && p.dispositivo !== db.dispositivo && t.monitor && t.monitor.activo) {
      cabecera(titulo, 'Lo registra otro dispositivo');
      return vistaPartidoOtro(t, p);
    }
    cabecera(titulo, 'En juego');
    if (LINK || (t.monitor && t.monitor.activo)) { $sub.innerHTML = 'En juego · <span id="pubVivo"></span>'; pintarEstadoPub(); }
    document.body.classList.add('en-partido');
    const f = fam();
    if (f === 'baloncesto') enVivoBasket(t, p);
    else if (f === 'voleibol') enVivoVoley(t, p);
    else if (f === 'tejo') enVivoTejo(t, p);
    else enVivo(t, p);
    marcadorFijo(p);
  }

  // Marcador en una línea que aparece bajo la cabecera cuando el grande sale de la pantalla.
  let obsMarc = null;
  function marcadorFijo(p) {
    if (obsMarc) { obsMarc.forEach(o => o.disconnect()); obsMarc = null; }
    const g = $('.marcador', $view), gol = g && $('.goles', g);
    if (!gol || !window.IntersectionObserver) return;
    const b = document.createElement('div');
    b.className = 'marc-fijo'; b.hidden = true; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = `${escudo(p.local, 22)}<span class="n">${esc(nombreEq(p.local))}</span><b class="m"></b><span class="n der">${esc(nombreEq(p.visita))}</span>${escudo(p.visita, 22)}<span class="r"></span>`;
    $view.prepend(b);
    const copiar = () => { $('.m', b).textContent = gol.textContent.trim().replace(':', ' - '); const r = $('#rel', g); $('.r', b).textContent = r ? r.textContent : ''; };
    copiar();
    const m = new MutationObserver(copiar); m.observe(g, { childList: true, subtree: true, characterData: true });
    const io = new IntersectionObserver((es) => { b.hidden = es[es.length - 1].isIntersecting; }, { root: null, rootMargin: '-70px 0px 0px 0px' });
    io.observe(gol);
    obsMarc = [m, io];
  }

  function opcionesArquero(eqId, sel) {
    const e = equipo(eqId);
    const js = (e ? e.jugadores : []).slice().sort((a, b) => (b.arquero - a.arquero));
    if (!sel) { const a = js.find(j => j.arquero); sel = a ? a.id : ''; }
    return `<option value="">Sin definir</option>` + js.map(j => `<option value="${esc(j.id)}" ${j.id === sel ? 'selected' : ''}>${esc((j.numero != null ? j.numero + ' · ' : '') + j.nombre)}${j.arquero ? ' (A)' : ''}</option>`).join('');
  }

  function prePartido(t, p) {
    if (fam() === 'ajedrez') return preAjedrez(t, p);
    const susp = T.suspendidosPara(t, p);
    $view.innerHTML = `
      <div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 64)}<b>${esc(nombreEq(p.local))}</b></div>
        <div class="goles"><i>vs</i></div>
        <div class="eqm">${escudo(p.visita, 64)}<b>${esc(nombreEq(p.visita))}</b></div></div></div>
      ${p.aplazado ? `<div class="aviso-suave"><b>Partido aplazado.</b> ${esc(p.aplazado.motivo || '')} ${p.fecha ? '' : 'Ponle la nueva fecha en «Editar partido».'}</div>` : ''}
      ${susp.length ? `<div class="tarjeta"><h2>Suspendidos</h2>${susp.map(s => `<div style="display:flex;gap:8px;align-items:center;padding:4px 0">${escudo(s.equipo.id, 20)}<b style="flex:1">${esc(s.jugador.nombre)}</b><span class="etq">${esc(s.motivo)}</span></div>`).join('')}<p class="nota">No deberían jugar este partido.</p></div>` : ''}
      ${tarjetaConvocatoria(p)}
      ${tarjetaTitulares(p)}
      <details class="tarjeta"><summary><b>Árbitros y mesa</b> <span class="nota">(para la planilla, opcional)</span></summary>${camposOficiales(p, 'pp')}</details>
      ${fam() !== 'goles' ? '' : `<div class="tarjeta"><h2>¿Quién ataja? <small style="font-weight:400;font-size:14px">(opcional)</small></h2>
        <label class="campo">${esc(nombreEq(p.local))}<select id="aL">${opcionesArquero(p.local)}</select></label>
        <label class="campo">${esc(nombreEq(p.visita))}<select id="aV">${opcionesArquero(p.visita)}</select></label>
        <p class="nota">Cualquier jugador puede atajar. Los goles en contra siempre cuentan para el equipo (valla menos vencida por equipo); elegir quién ataja solo sirve para la estadística personal.</p>
      </div>`}
      <button class="btn verde ancho" id="iniciar" style="min-height:56px;font-size:18px">${ICO.play.replace('<svg', '<svg style="fill:currentColor"')} Iniciar partido</button>
      <div class="fila-btns" style="margin-top:10px"><button class="btn suave" id="rapido">Cargar solo el resultado</button>${LINK ? '' : `<button class="btn suave" id="editP">${ICO.lapiz} Editar partido</button>`}</div>
      ${LINK ? '' : `<button class="btn suave ancho" id="linkArb" style="margin-top:10px">${ICO.pito} Link para el árbitro</button>`}
      <div class="fila-btns" style="margin-top:10px"><button class="btn claro" id="darWO">No se presentó (W.O.)</button>${LINK ? '' : `<button class="btn claro" id="aplazar">${p.aplazado ? 'Quitar aplazado' : 'Aplazar'}</button>`}</div>
      <p class="nota">«Cargar solo el resultado» sirve si el partido no se registró en vivo: ${fam() === 'voleibol' ? 'escribes el marcador de cada ' + (t.config.marcaSets === 'juegos' ? 'set (en juegos)' : t.deporte === 'voleibol' ? 'set' : 'juego') : 'los ' + (fam() === 'goles' ? 'goles' : 'puntos') + ' quedan sin autor'}.</p>`;
    $('#iniciar').onclick = async () => {
      if (fam() !== 'goles') {
        delete p.aplazado; p.estado = 'envivo'; p.inicio = Date.now(); p.dispositivo = db.dispositivo;
        p.reloj = { tiempo: 1, transcurrido: 0, corriendo: false, desde: null };
        guardar(true); render();
        if (fam() === 'baloncesto' || (fam() === 'tejo' && t.config.minutosTiempo > 0)) toast('Toca ▶ para arrancar el reloj.');
        return;
      }
      p.arqueros = {}; p.arqueros[p.local] = $('#aL').value || null; p.arqueros[p.visita] = $('#aV').value || null;
      delete p.aplazado; p.estado = 'envivo'; p.inicio = Date.now(); p.dispositivo = db.dispositivo;
      p.reloj = { tiempo: 1, transcurrido: 0, corriendo: false, desde: null };
      guardar(true); render();
      toast('Toca ▶ para arrancar el reloj.');
    };
    $('#rapido').onclick = () => resultadoRapido(p);
    $('#darWO').onclick = () => hojaWO(t, p);
    if ($('#aplazar')) $('#aplazar').onclick = () => { if (p.aplazado) { delete p.aplazado; guardar(true); render(); toast('El partido vuelve a estar por jugar.'); } else hojaAplazar(p); };
    enlazarConvocatoria(p);
    $$('[data-of]').forEach(i => { i.onchange = () => { leerOficiales(p, $view); guardar(true); }; });
    if ($('#editP')) $('#editP').onclick = () => hojaEditarPartido(p);
    if ($('#linkArb')) $('#linkArb').onclick = () => hojaLinkArbitro([p.id]);
  }

  // ---------- W.O., aplazamientos y retiros ----------
  function marcaWO(t) {
    const w = T.marcadorWO(t);
    return t.deporte === 'basket3x3' ? 'W-0' : w.sets ? w.favor + '-0 (' + w.sets.map(x => x + '-0').join(', ') + ')' : w.favor + '-0';
  }
  function hojaWO(t, p) {
    const elim = T.esEliminatoria(p);
    abrirHoja(`<h3>¿Quién no se presentó?</h3>
      <p class="nota" style="margin:0 0 10px">El rival gana ${esc(marcaWO(t))} y suma la victoria. El ausente suma 0 puntos. No cuenta para goleadores ni otras estadísticas personales.</p>
      <button class="btn suave ancho" data-aus="${esc(p.local)}" style="margin-bottom:8px">${escudo(p.local, 22)} ${esc(nombreEq(p.local))}</button>
      <button class="btn suave ancho" data-aus="${esc(p.visita)}" style="margin-bottom:8px">${escudo(p.visita, 22)} ${esc(nombreEq(p.visita))}</button>
      ${elim ? '' : '<button class="btn suave ancho" data-aus="ambos" style="margin-bottom:8px">Ninguno de los dos</button>'}
      <button class="btn claro ancho" data-no>Cancelar</button>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      $$('[data-aus]', pn).forEach(b => {
        b.onclick = async () => {
          const aus = b.dataset.aus;
          cerrarHoja();
          if (!(await confirmar(aus === 'ambos' ? 'Los dos equipos pierden por W.O. y suman 0 puntos.' : nombreEq(aus) + ' pierde por W.O. y ' + nombreEq(T.otro(p, aus)) + ' gana ' + marcaWO(t) + '.', 'Dar W.O.'))) return;
          if (!T.darWO(t, p, aus)) { toast('No se pudo dar el W.O.'); return; }
          terminarPartido(p, true);
          const rep = (aus === 'ambos' ? [p.local, p.visita] : [aus]).filter(e => T.contarWO(t, e) >= 2 && !(equipo(e) || {}).retirado);
          if (rep.length && !LINK) setTimeout(() => avisoSegundoWO(rep[0]), 400);
        };
      });
    });
  }
  // Muchos reglamentos (por ejemplo, los de Mindeporte) sacan al equipo que pierde dos partidos por W.O.
  async function avisoSegundoWO(eq) {
    const n = T.contarWO(torneo(), eq);
    if (await confirmar(`${nombreEq(eq)} ya perdió ${n} partidos por W.O. En muchos reglamentos eso lo saca del torneo. ¿Quieres retirarlo? Tú decides según el tuyo.`, 'Retirar equipo')) hojaRetirar(equipo(eq));
  }
  function hojaAplazar(p) {
    abrirHoja(`<h3>Aplazar partido</h3>
      <label class="campo">Motivo (opcional)<input id="apMot" maxlength="80" placeholder="Ej.: lluvia, cancha ocupada"></label>
      <p class="nota">Queda sin fecha y sale como «Aplazado». Cuando sepas la nueva fecha, ponla en «Editar partido».</p>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn naranja" data-ok>Aplazar</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        p.aplazado = { motivo: $('#apMot', pn).value.trim().slice(0, 80), desde: p.fecha || null };
        delete p.fecha; guardar(true); cerrarHoja(); render(); toast('Partido aplazado.');
      };
    });
  }
  function hojaRetirar(e) {
    const t = torneo();
    if (!e) return;
    const suyos = t.partidos.filter(p => p.local === e.id || p.visita === e.id);
    if (suyos.some(p => p.estado === 'envivo')) { toast('Termina primero el partido que está en juego.'); return; }
    const pend = suyos.filter(p => p.estado === 'pendiente').length, jug = suyos.filter(p => p.fase === 'liga' && p.estado === 'finalizado').length;
    const ajed = fam() === 'ajedrez';
    abrirHoja(`<h3>Retirar a ${esc(e.nombre)}</h3>
      <p class="nota" style="margin:0 0 10px">${pend === 1 ? 'Su partido por jugar se da por ganado al rival (W.O.). ' : pend ? 'Sus ' + pend + ' partidos por jugar se dan por ganados al rival (W.O.). ' : ''}Queda de último en la tabla y no puede clasificar. No se borra: lo puedes reintegrar.</p>
      ${jug && !ajed ? `<div class="paso-t">¿Qué pasa con ${jug === 1 ? 'el partido' : 'los ' + jug + ' partidos'} que ya jugó?</div><div class="lista-chk">
        <label class="chk"><input type="radio" name="retM" value="0" checked><span><b>Siguen contando</b><small>Los rivales conservan los puntos y goles que hicieron.</small></span></label>
        <label class="chk"><input type="radio" name="retM" value="1"><span><b>Se ${jug === 1 ? 'anula' : 'anulan todos'}</b><small>Ningún partido suyo cuenta en la tabla. Es más parejo si no alcanzó a jugar contra todos.</small></span></label></div>` : ''}
      <p class="nota">Revisa cuál opción manda el reglamento de tu torneo.</p>
      <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn rojo" data-ok>Retirar</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        const r = $('[name=retM]:checked', pn);
        T.retirarEquipo(t, e.id, !!r && r.value === '1');
        cerrarHoja(); T.avanzarFase(t); guardar(true); render(); toast(e.nombre + ' quedó retirado.');
      };
    });
  }
  // Reintegrar solo si ningún partido posterior depende de los W.O. que se dieron por el retiro.
  async function reintegrar(e) {
    const t = torneo();
    const porRet = t.partidos.filter(p => p.porRetiro === e.id);
    if (porRet.some(p => fasesPosteriores(t, p).lista.length)) { toast('No se puede: ya se armó una fase con esos resultados.', 5000); return; }
    if (!(await confirmar(e.nombre + ' vuelve al torneo' + (porRet.length ? (porRet.length === 1 ? ' y su partido dado por W.O. queda' : ' y sus ' + porRet.length + ' partidos dados por W.O. quedan') + ' otra vez por jugar.' : '.'), 'Reintegrar'))) return;
    T.reintegrarEquipo(t, e.id); guardar(true); render(); toast(e.nombre + ' está de vuelta.');
  }

  // El partido en vivo lo está registrando otro dispositivo administrador.
  function vistaPartidoOtro(t, p) {
    const m = mk(p);
    const reloj = () => `${esc(per(p.reloj.tiempo))}${fam() === 'voleibol' || fam() === 'ajedrez' ? '' : ' · ' + fmt(transcurrido(p))}`;
    $view.innerHTML = `
      <div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${esc(nombreEq(p.local))}</b></div>
        <div class="goles">${m[p.local]}<i>:</i>${m[p.visita]}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b></div></div>
        <div class="reloj"><span class="per" id="otReloj">${reloj()}</span></div></div>
      <div class="tarjeta"><h2>Lo registra otro dispositivo</h2>
        <p class="nota" style="margin:0 0 10px">Este partido se está llevando en vivo desde otro celular o computador del torneo. Aquí lo ves casi en vivo. Si ese dispositivo se quedó sin batería o sin internet, toma el control para seguir desde aquí.</p>
        <button class="btn claro ancho" id="otTomar">Tomar el control</button></div>
      ${p.eventos.length ? `<div class="seccion">Jugadas</div><div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, false)}</div>` : ''}`;
    tick = setInterval(() => { const el = $('#otReloj'); if (el) el.textContent = reloj(); }, 1000);
    programarSinc(3000);
    $('#otTomar').onclick = async () => {
      if (!(await confirmar('El partido pasará a registrarse desde este dispositivo. Asegúrate de que en el otro ya no lo estén llevando.', 'Tomar el control'))) return;
      p.dispositivo = db.dispositivo; guardar(true); render();
    };
  }

  // El organizador mira un partido que está planillando el árbitro por link.
  function vistaPartidoLink(t, p, lk) {
    const m = mk(p);
    const reloj = () => p.estado === 'envivo' ? `${esc(per(p.reloj.tiempo))} · ${fmt(transcurrido(p))}` : 'Aún no empieza';
    $view.innerHTML = `
      <div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${esc(nombreEq(p.local))}</b></div>
        <div class="goles">${p.estado === 'pendiente' ? '<i>vs</i>' : m[p.local] + '<i>:</i>' + m[p.visita]}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b></div></div>
        <div class="reloj"><span class="per" id="lkReloj">${reloj()}</span></div></div>
      <div class="tarjeta"><h2>${ICO.pito} Lo registra ${esc(lk.nombre || 'el árbitro')}</h2>
        <p class="nota" style="margin:0 0 10px">Este partido se planilla desde el link del árbitro (vence ${esc(venceTxt(lk))}). Aquí lo ves casi en vivo. Si necesitas registrarlo tú, quita el link.</p>
        <div class="fila-btns"><button class="btn naranja" id="lkShare">${ICO.compartir} Reenviar link</button><button class="btn claro" id="lkQuitar">Tomar el control</button></div></div>
      ${p.eventos.length ? `<div class="seccion">Jugadas</div><div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, false)}</div>` : ''}`;
    if (p.estado === 'envivo') tick = setInterval(() => { const el = $('#lkReloj'); if (el) el.textContent = reloj(); }, 1000);
    $('#lkShare').onclick = () => compartirTexto('Link del árbitro', textoLinkArbitro(t, lk));
    $('#lkQuitar').onclick = async () => {
      const otros = (lk.partidos || []).length - 1;
      if (!(await confirmar('El link del árbitro dejará de funcionar' + (otros > 0 ? ` (también para los otros ${otros} partido${otros === 1 ? '' : 's'} del link)` : '') + ' y el partido se registrará desde este celular.', 'Tomar el control', true))) return;
      if (await quitarLink(t, lk)) { render(); toast('Ahora registras tú este partido.'); }
    };
  }

  function resultadoRapido(p) {
    const f = fam();
    if (f === 'voleibol') return resultadoRapidoVoley(p);
    const g = {}; g[p.local] = 0; g[p.visita] = 0;
    const paso = 1;
    const pinta = (pn) => { $('#gL', pn).value = g[p.local]; $('#gV', pn).value = g[p.visita]; };
    const lado = (eq, idg) => `<div style="text-align:center">${escudo(eq, 44)}<div style="font-weight:700;margin:6px 0">${esc(nombreEq(eq))}</div>
      <div style="display:flex;align-items:center;justify-content:center;gap:8px"><button class="btn suave" data-m="${esc(eq)}">−</button><input id="${idg}" class="entrada" inputmode="numeric" value="0" style="width:74px;text-align:center;font-family:var(--disp);font-size:30px;font-weight:800;padding:6px"><button class="btn suave" data-p="${esc(eq)}">+</button></div></div>`;
    abrirHoja(`<h3>Resultado</h3><div class="dos">${lado(p.local, 'gL')}${lado(p.visita, 'gV')}</div>
      <div class="fila-btns" style="margin-top:14px"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok>Guardar resultado</button></div>`, (pn) => {
      const leer = () => { [['gL', p.local], ['gV', p.visita]].forEach(([id, eq]) => { const v = parseInt($('#' + id, pn).value, 10); g[eq] = isNaN(v) ? 0 : Math.max(0, Math.min(f === 'baloncesto' || f === 'tejo' ? 300 : 99, v)); }); };
      $$('input', pn).forEach(i => { i.oninput = leer; });
      $$('[data-m]', pn).forEach(b => { b.onclick = () => { leer(); g[b.dataset.m] = Math.max(0, g[b.dataset.m] - paso); pinta(pn); }; });
      $$('[data-p]', pn).forEach(b => { b.onclick = () => { leer(); g[b.dataset.p] = g[b.dataset.p] + paso; pinta(pn); }; });
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        leer();
        if (g[p.local] === g[p.visita] && (f === 'baloncesto' || f === 'tejo' || T.esEliminatoria(p))) { toast(f === 'baloncesto' ? 'En baloncesto no hay empates.' : f === 'tejo' ? 'En tejo debe haber un ganador.' : 'En la fase final debe haber un ganador. Regístralo en vivo para cargar los penales.'); return; }
        p.eventos = [];
        const ahora = Date.now();
        if (f === 'baloncesto' || f === 'tejo') {
          for (const eq of [p.local, p.visita]) if (g[eq]) p.eventos.push({ id: T.uid(), tipo: f === 'tejo' ? 'tejo' : 'canasta', valor: g[eq], equipo: eq, jugador: null, tiempo: 1, seg: 0, abs: 0, ts: ahora, rapido: true });
        } else {
          for (const eq of [p.local, p.visita]) for (let i = 0; i < g[eq]; i++) p.eventos.push({ id: T.uid(), tipo: 'gol', equipo: eq, jugador: null, tiempo: 1, seg: 0, abs: 0, ts: ahora, rapido: true });
        }
        p.estado = 'finalizado'; p.inicio = p.inicio || ahora; p.fin = ahora;
        cerrarHoja(); terminarPartido(p, true);
      };
    });
  }

  function resultadoRapidoVoley(p) {
    const t = torneo(), cfg = t.config, sp = cfg.setsParaGanar || 2, max = sp * 2 - 1;
    const nomSet = (i) => (cfg.marcaSets === 'juegos' ? (cfg.superTiebreak && i === max - 1 ? 'Súper tie-break' : 'Set ' + (i + 1) + ' (juegos)') : t.deporte === 'voleibol' ? 'Set ' + (i + 1) : 'Juego ' + (i + 1));
    const filas = Array.from({ length: max }, (_, i) => `<div class="dos" style="align-items:center;margin-bottom:6px"><label class="campo" style="margin:0">${nomSet(i)} · ${esc(nombreEq(p.local))}<input class="entrada" inputmode="numeric" data-s="${i}" data-l></label><label class="campo" style="margin:0">${esc(nombreEq(p.visita))}<input class="entrada" inputmode="numeric" data-s="${i}" data-v></label></div>`).join('');
    abrirHoja(`<h3>Marcador por ${t.deporte === 'voleibol' || cfg.marcaSets === 'juegos' ? 'sets' : 'juegos'}</h3><p class="nota" style="margin:0 0 10px">Deja vacíos los que no se jugaron.</p>${filas}
      <div class="fila-btns" style="margin-top:10px"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok>Guardar resultado</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        const sets = [];
        for (let i = 0; i < max; i++) {
          const l = parseInt($(`[data-s="${i}"][data-l]`, pn).value, 10), v = parseInt($(`[data-s="${i}"][data-v]`, pn).value, 10);
          if (isNaN(l) && isNaN(v)) continue;
          if (isNaN(l) || isNaN(v) || l === v || l < 0 || v < 0) { toast('Revisa el set ' + (i + 1) + ': cada set necesita un ganador.'); return; }
          sets.push([l, v]);
        }
        const gl = sets.filter(s => s[0] > s[1]).length, gv = sets.filter(s => s[1] > s[0]).length;
        if (Math.max(gl, gv) !== sp || Math.min(gl, gv) >= sp) { toast('El ganador debe tener ' + sp + ' sets.'); return; }
        p.eventos = p.eventos.filter(e => e.tipo !== 'punto');
        p.setsManual = sets;
        p.estado = 'finalizado'; p.inicio = p.inicio || Date.now(); p.fin = Date.now();
        cerrarHoja(); terminarPartido(p, true);
      };
    });
  }

  function enVivo(t, p) {
    const cfg = t.config;
    const m = mk(p);
    const dur = T.duracionTiempo(cfg, p.reloj.tiempo);
    const acabado = periodoAcabado(p);
    const tiempoN = p.reloj.tiempo;
    const enPenales = !!p.penales;
    const nP = cfg.periodos || 2, nPr = cfg.periodosProrroga || 2;
    const desc = cfg.relojDescendente !== false;
    const textoReloj = () => desc ? fmt(dur - transcurrido(p)) : fmt(T.absoluto(cfg, p.reloj.tiempo, transcurrido(p)));
    const conPanel = cfg.faltasSinCastigo > 0 || cfg.tmPorPeriodo > 0;

    const panelFaltas = (eq) => {
      if (!(cfg.faltasSinCastigo > 0)) {
        const usados = T.tiemposMuertos(p, eq, tiempoN);
        return `<div class="f"><small>Tiempos muertos</small><b style="font-family:var(--disp);font-size:20px;color:var(--tit)">${tiempoN <= nP ? usados + ' de ' + cfg.tmPorPeriodo : '—'}</b></div>`;
      }
      const n = T.faltasAcumuladas(p, eq, tiempoN, cfg);
      const lim = cfg.faltasSinCastigo;
      const pts = Array.from({ length: lim }, (_, i) => `<i class="${i < n ? (n >= lim ? 'limite' : 'on') : ''}"></i>`).join('');
      const usado = T.tiemposMuertos(p, eq, tiempoN) >= (cfg.tmPorPeriodo || 1);
      const aviso = n > lim ? `<span class="dp">${n}.ª falta: tiro libre sin barrera</span>` : n === lim ? `<span class="dp aviso">La próxima: tiro libre sin barrera</span>` : '';
      return `<div class="f"><small>Faltas acumuladas</small><div class="puntos">${pts}</div><b style="font-family:var(--disp);font-size:20px;color:var(--tit)">${n}</b> ${aviso}
        ${cfg.tmPorPeriodo > 0 ? `<div class="tm">${tiempoN <= nP ? (usado ? 'Tiempo muerto usado' : 'Tiempo muerto disponible') : 'Sin tiempos muertos en prórroga'}</div>` : ''}</div>`;
    };

    let controles = '';
    const empate = m[p.local] === m[p.visita];
    if (enPenales) {
      const lado = (eq) => `<div style="text-align:center"><div style="font-weight:700;margin-bottom:6px">${esc(nombreEq(eq))}</div><div style="display:flex;align-items:center;justify-content:center;gap:8px"><button class="btn suave" data-pm="${esc(eq)}">−</button><b style="font-family:var(--disp);font-size:40px">${p.penales[eq]}</b><button class="btn suave" data-pp="${esc(eq)}">+</button></div></div>`;
      controles = `<div class="tarjeta"><h2>Tiros desde el punto penal</h2><div class="dos">${lado(p.local)}${lado(p.visita)}</div>
        <button class="btn verde ancho" id="finPen" style="margin-top:12px">Terminar partido</button></div>`;
    } else if (acabado) {
      let btns = '';
      if (tiempoN < nP) btns = `<button class="btn naranja ancho" id="sigT">Iniciar ${tiempoN + 1}.º tiempo</button>`;
      else if (tiempoN > nP && tiempoN < nP + nPr) btns = `<button class="btn naranja ancho" id="sigT">Iniciar ${tiempoN - nP + 1}.º tiempo de prórroga</button>`;
      else if (!T.esEliminatoria(p) || !empate) btns = `<button class="btn verde ancho" id="finP">Terminar partido</button>`;
      else if (tiempoN === nP && cfg.prorroga) btns = `<div class="fila-btns"><button class="btn naranja" id="sigT">Prórroga (${nPr} × ${cfg.minutosProrroga} min)</button><button class="btn" id="aPen">Ir a penales</button></div>`;
      else btns = `<button class="btn naranja ancho" id="aPen">Ir a penales</button>`;
      controles = `<div class="tarjeta"><h2>Fin del ${tiempoN <= nP ? tiempoN + '.º tiempo' : (tiempoN - nP) + '.º tiempo de prórroga'}</h2>${btns}</div>`;
    }

    const lado = (eq) => {
      const usado = T.tiemposMuertos(p, eq, tiempoN) >= cfg.tmPorPeriodo || tiempoN > nP;
      return `<div class="col"><div class="cab">${esc(nombreEq(eq))}</div>
        <button class="acc gol" data-a="gol" data-eq="${esc(eq)}">${ICO.balon} GOL</button>
        <button class="acc" data-a="falta" data-eq="${esc(eq)}">Falta</button>
        <div class="mini-acc ${cfg.tarjetaAzul ? 'tres' : ''}"><button class="acc" data-a="amarilla" data-eq="${esc(eq)}"><span class="tarj a"></span>Amar.</button>${cfg.tarjetaAzul ? `<button class="acc" data-a="azul" data-eq="${esc(eq)}"><span class="tarj z"></span>Azul</button>` : ''}<button class="acc" data-a="roja" data-eq="${esc(eq)}"><span class="tarj r"></span>Roja</button></div>
        <div class="mini-acc">${cfg.tmPorPeriodo > 0 ? `<button class="acc" data-a="tm" data-eq="${esc(eq)}" ${usado ? 'disabled' : ''}>T. muerto</button>` : ''}<button class="acc" data-a="arq" data-eq="${esc(eq)}" ${cfg.tmPorPeriodo > 0 ? '' : 'style="grid-column:1/-1"'}>Arquero</button></div>
        ${cfg.usarCambios ? `<button class="acc cambio" data-a="cambio" data-eq="${esc(eq)}">${V.ICO_CAMBIO} Cambio</button>` : ''}</div>`;
    };

    $view.innerHTML = `
      <div class="marcador">
        <div class="equipos">
          <div class="eqm">${escudo(p.local, 54)}<b>${esc(nombreEq(p.local))}</b></div>
          <div class="goles">${m[p.local]}<i>:</i>${m[p.visita]}</div>
          <div class="eqm">${escudo(p.visita, 54)}<b>${esc(nombreEq(p.visita))}</b></div>
        </div>
        ${enPenales ? `<div class="reloj"><span class="per">PENALES ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : `
        <div class="reloj">
          <button class="ajuste" id="ajMenos">−10 s</button>
          <div><div class="t ${p.reloj.corriendo ? '' : 'parado'}" id="rel">${textoReloj()}</div><div style="text-align:center;margin-top:4px"><span class="per">${per(tiempoN)}</span></div></div>
          <button class="play ${p.reloj.corriendo ? 'pausa' : ''}" id="play" ${acabado ? 'disabled' : ''} aria-label="Reloj">${p.reloj.corriendo ? ICO.pausa : ICO.play}</button>
          <button class="ajuste" id="ajMas">+10 s</button>
        </div>`}
        <div id="infer"></div>
        ${conPanel ? `<div class="faltas">${panelFaltas(p.local)}${panelFaltas(p.visita)}</div>` : ''}
      </div>
      ${controles}
      ${enPenales ? '' : `<div class="botonera">${lado(p.local)}${lado(p.visita)}</div>`}
      ${[p.local, p.visita].filter(eq => !T.arqueroEnCancha(p, eq, Infinity) && !T.arqueroPorDefecto(t, eq)).map(eq => `<button class="aviso-arq" data-falta-arq="${esc(eq)}">${ICO.mas}<span>Elegir arquero de <b>${esc(nombreEq(eq))}</b> (opcional)</span></button>`).join('')}
      <div class="seccion">Lo que ha pasado</div>
      <div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, true)}</div>
      ${!acabado && !enPenales ? `<button class="btn suave ancho" id="terminarT">Terminar el ${per(tiempoN)} ahora</button>` : ''}`;

    // Reloj
    const actualizar = () => {
      const pp = partido(p.id); if (!pp || pp.estado !== 'envivo') return;
      const d = T.duracionTiempo(cfg, pp.reloj.tiempo);
      const s = transcurrido(pp);
      const rel = $('#rel'); if (rel) rel.textContent = desc ? fmt(d - s) : fmt(T.absoluto(cfg, pp.reloj.tiempo, s));
      const inf = T.inferioridades(cfg, pp, T.absoluto(cfg, pp.reloj.tiempo, s));
      let ih = inf.map(x => `<div class="inferioridad"><span>${esc(nombreEq(x.equipo))} juega con uno menos</span><span>${fmt(x.restante)}</span></div>`).join('');
      if (pp.tmActivo && pp.tmActivo.hasta > Date.now()) ih += `<div class="cuentatm">Tiempo muerto de ${esc(nombreEq(pp.tmActivo.equipo))}: ${Math.ceil((pp.tmActivo.hasta - Date.now()) / 1000)} s</div>`;
      const box = $('#infer'); if (box && box.innerHTML !== ih) box.innerHTML = ih;
      if (desc && pp.reloj.corriendo && s >= d) {
        pausar(pp); guardar(true); vibrar(true);
        toast('¡Fin del ' + (pp.reloj.tiempo <= nP ? pp.reloj.tiempo + '.º tiempo' : 'tiempo de prórroga') + '!');
        render();
      } else if (!desc && pp.reloj.corriendo && s >= d && !pp.avisoAnadido) {
        pp.avisoAnadido = true; vibrar(true); toast('Se cumplió el tiempo reglamentario: termina el ' + per(pp.reloj.tiempo) + ' cuando el árbitro pite.');
      }
    };
    actualizar();
    tick = setInterval(actualizar, 250);

    const play = $('#play');
    if (play) play.onclick = () => {
      if (p.reloj.corriendo) pausar(p); else { reanudar(p); if (p.tmActivo) p.tmActivo = null; }
      guardar(); vibrar(); render();
    };
    const ajustar = (d) => {
      const corr = p.reloj.corriendo;
      pausar(p);
      p.reloj.transcurrido = Math.max(0, desc ? Math.min(T.duracionTiempo(cfg, p.reloj.tiempo), p.reloj.transcurrido - d) : p.reloj.transcurrido - d);
      if (corr) reanudar(p);
      guardar(); render();
    };
    if ($('#ajMenos')) $('#ajMenos').onclick = () => ajustar(-10); // −10 s de reloj = 10 s más jugados
    if ($('#ajMas')) $('#ajMas').onclick = () => ajustar(10);

    if ($('#terminarT')) $('#terminarT').onclick = async () => {
      if (await confirmar(desc ? 'El reloj llegará a 00:00 y se cerrará el ' + per(tiempoN) + '.' : 'Se cerrará el ' + per(tiempoN) + ' con el tiempo que lleva.', 'Terminar')) {
        pausar(p); if (desc) p.reloj.transcurrido = T.duracionTiempo(cfg, p.reloj.tiempo); else p.reloj.terminado = true;
        guardar(true); render();
      }
    };
    if ($('#sigT')) $('#sigT').onclick = () => {
      p.reloj = { tiempo: p.reloj.tiempo + 1, transcurrido: 0, corriendo: false, desde: null };
      p.tmActivo = null; p.avisoAnadido = false; guardar(true); render(); toast('Toca ▶ para arrancar el reloj.');
    };
    if ($('#aPen')) $('#aPen').onclick = () => { p.penales = {}; p.penales[p.local] = 0; p.penales[p.visita] = 0; guardar(true); render(); };
    $$('[data-pm]').forEach(b => { b.onclick = () => { p.penales[b.dataset.pm] = Math.max(0, p.penales[b.dataset.pm] - 1); guardar(); render(); }; });
    $$('[data-pp]').forEach(b => { b.onclick = () => { p.penales[b.dataset.pp]++; guardar(); vibrar(); render(); }; });
    if ($('#finPen')) $('#finPen').onclick = () => {
      if (p.penales[p.local] === p.penales[p.visita]) { toast('Los penales siguen empatados.'); return; }
      elegirMvp(p);
    };
    if ($('#finP')) $('#finP').onclick = () => elegirMvp(p);

    $$('[data-a]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.eq, a = b.dataset.a;
        if (a === 'gol') hojaGol(p, eq);
        else if (a === 'falta') hojaJugador(p, eq, 'Falta de ' + nombreEq(eq), true, (jid) => {
          registrar(p, { tipo: 'falta', equipo: eq, jugador: jid });
          const n = T.faltasAcumuladas(p, eq, p.reloj.tiempo, cfg);
          if (cfg.faltasSinCastigo > 0) {
          if (n > cfg.faltasSinCastigo) { vibrar(true); toast(`${n}.ª falta acumulada: tiro libre directo sin barrera para ${nombreEq(T.otro(p, eq))}.`, 5000); }
          else if (n === cfg.faltasSinCastigo) toast(`${nombreEq(eq)} llegó a ${n} faltas: la próxima es tiro libre sin barrera.`, 4500);
          }
          render();
        });
        else if (a === 'amarilla') hojaJugador(p, eq, 'Amarilla · ' + nombreEq(eq), false, (jid) => {
          const ya = p.eventos.some(x => x.tipo === 'amarilla' && x.jugador === jid);
          registrar(p, { tipo: 'amarilla', equipo: eq, jugador: jid });
          if (ya && jid && cfg.tarjetaAzul) darAzul(p, eq, jid, 'dobleamarilla');
          else if (ya && jid) { expulsar(p, eq, jid, 'dobleamarilla'); toast('Segunda amarilla: expulsado.'); }
          render();
        });
        else if (a === 'azul') hojaJugador(p, eq, 'Azul · ' + nombreEq(eq), false, (jid) => { darAzul(p, eq, jid, 'directa'); render(); });
        else if (a === 'roja') hojaJugador(p, eq, 'Roja · ' + nombreEq(eq), false, (jid) => { expulsar(p, eq, jid, 'directa'); render(); const e = p.eventos.filter(x => x.tipo === 'roja' && x.jugador === jid).pop(); if (jid && e) hojaTipoRoja(e, () => avisarExpulsion(p, eq, jid)); else avisarExpulsion(p, eq, jid); });
        else if (a === 'tm') {
          pausar(p);
          registrar(p, { tipo: 'tiempomuerto', equipo: eq });
          p.tmActivo = { equipo: eq, hasta: Date.now() + 60000 };
          guardar(); vibrar(); render();
        } else if (a === 'cambio') hojaCambio(p, eq);
        else if (a === 'arq') hojaJugador(p, eq, 'Nuevo arquero · ' + nombreEq(eq), false, (jid) => {
          registrar(p, { tipo: 'cambioarquero', equipo: eq, jugador: jid }); render();
        }, true);
      };
    });
    $$('[data-falta-arq]').forEach(b => {
      b.onclick = () => hojaJugador(p, b.dataset.faltaArq, 'Arquero de ' + nombreEq(b.dataset.faltaArq), false, (jid) => {
        p.arqueros = p.arqueros || {}; p.arqueros[b.dataset.faltaArq] = jid; guardar(); render();
      }, true);
    });
    enlazarLinea(p);
  }

  // ---------- Baloncesto en vivo ----------
  function enVivoBasket(t, p) {
    const cfg = t.config;
    const m = mk(p);
    const nP = cfg.periodos || 4;
    const tiempoN = p.reloj.tiempo;
    const enPR = tiempoN > nP;
    const dur = T.duracionTiempo(cfg, tiempoN);
    const sinReloj = dur <= 0;
    const acabado = !sinReloj && periodoAcabado(p);
    const empate = m[p.local] === m[p.visita];
    const ptsPR = (eq) => p.eventos.filter(e => e.tipo === 'canasta' && e.equipo === eq && e.tiempo > nP).reduce((a, e) => a + (e.valor || 0), 0);
    // 3x3: gana quien llegue al límite (tiempo regular) o quien anote primero 2 en la prórroga
    let ganaYa = null;
    if (cfg.limitePuntos > 0 && !enPR) ganaYa = [p.local, p.visita].find(eq => m[eq] >= cfg.limitePuntos) || null;
    if (enPR && cfg.prorrogaPuntos > 0) ganaYa = [p.local, p.visita].find(eq => ptsPR(eq) >= cfg.prorrogaPuntos) || null;

    const panel = (eq) => {
      const n = T.faltasAcumuladas(p, eq, tiempoN, cfg);
      const tm = T.tmBaloncesto(p, eq, tiempoN, cfg);
      let aviso = '';
      if (cfg.posesionFaltas > 0 && n >= cfg.posesionFaltas) aviso = '<span class="dp">2 tiros libres y posesión</span>';
      else if (cfg.bonusFaltas > 0 && n >= cfg.bonusFaltas) aviso = '<span class="dp">En bonus: 2 tiros libres</span>';
      else if (cfg.bonusFaltas > 0 && n === cfg.bonusFaltas - 1) aviso = '<span class="dp aviso">La próxima: tiros libres</span>';
      return `<div class="f"><small>Faltas de equipo${nP > 1 ? ' en el cuarto' : ''}</small><b style="font-family:var(--disp);font-size:24px;color:var(--tit)">${n}</b> ${aviso}
        <div class="tm">Tiempos muertos: ${tm.usados} de ${tm.max}</div></div>`;
    };
    const lado = (eq) => {
      const tm = T.tmBaloncesto(p, eq, tiempoN, cfg);
      return `<div class="col"><div class="cab">${esc(nombreEq(eq))}</div>
        <div class="mini-acc" style="grid-template-columns:repeat(${cfg.valores.length},1fr)">${cfg.valores.map(v => `<button class="acc gol" data-c="${v}" data-eq="${esc(eq)}" ${ganaYa ? 'disabled' : ''}>+${v}</button>`).join('')}</div>
        <button class="acc" data-a="falta" data-eq="${esc(eq)}">Falta</button>
        <button class="acc" data-a="tm" data-eq="${esc(eq)}" ${tm.usados >= tm.max ? 'disabled' : ''}>T. muerto</button></div>`;
    };
    let controles = '';
    if (ganaYa) {
      controles = `<div class="tarjeta borde-edit"><h2>¡Gana ${esc(nombreEq(ganaYa))}!</h2><p class="nota" style="margin:0 0 10px">${enPR ? 'Anotó primero ' + cfg.prorrogaPuntos + ' puntos en la prórroga.' : 'Llegó a ' + cfg.limitePuntos + ' puntos.'}</p><button class="btn verde ancho" id="finP">Terminar partido</button></div>`;
    } else if (acabado) {
      let btns;
      if (tiempoN < nP) btns = `<button class="btn naranja ancho" id="sigT">Iniciar ${nP === 4 ? 'cuarto ' + (tiempoN + 1) : 'periodo ' + (tiempoN + 1)}</button>`;
      else if (empate) btns = `<button class="btn naranja ancho" id="sigT">${cfg.minutosProrroga > 0 ? 'Jugar prórroga de ' + cfg.minutosProrroga + ' min' : 'Prórroga: gana quien anote ' + (cfg.prorrogaPuntos || 2) + ' puntos'}</button>`;
      else btns = `<button class="btn verde ancho" id="finP">Terminar partido</button>`;
      controles = `<div class="tarjeta"><h2>Fin ${tiempoN <= nP ? (nP === 1 ? 'del tiempo regular' : 'del ' + per(tiempoN)) : 'de la prórroga'}</h2>${empate && tiempoN >= nP ? '<p class="nota" style="margin:0 0 8px">En baloncesto no hay empates: se juega prórroga.</p>' : ''}${btns}</div>`;
    }
    $view.innerHTML = `
      <div class="marcador">
        <div class="equipos">
          <div class="eqm">${escudo(p.local, 54)}<b>${esc(nombreEq(p.local))}</b></div>
          <div class="goles">${m[p.local]}<i>:</i>${m[p.visita]}</div>
          <div class="eqm">${escudo(p.visita, 54)}<b>${esc(nombreEq(p.visita))}</b></div>
        </div>
        ${sinReloj ? `<div class="reloj"><span class="per">PRÓRROGA · gana quien anote ${cfg.prorrogaPuntos || 2}</span></div>` : `
        <div class="reloj">
          <button class="ajuste" id="ajMenos">−10 s</button>
          <div><div class="t ${p.reloj.corriendo ? '' : 'parado'}" id="rel">${fmt(dur - transcurrido(p))}</div><div style="text-align:center;margin-top:4px"><span class="per">${per(tiempoN)}</span></div></div>
          <button class="play ${p.reloj.corriendo ? 'pausa' : ''}" id="play" ${acabado || ganaYa ? 'disabled' : ''} aria-label="Reloj">${p.reloj.corriendo ? ICO.pausa : ICO.play}</button>
          <button class="ajuste" id="ajMas">+10 s</button>
        </div>`}
        <div id="infer"></div>
        <div class="faltas">${panel(p.local)}${panel(p.visita)}</div>
      </div>
      ${controles}
      <div class="botonera">${lado(p.local)}${lado(p.visita)}</div>
      <div class="seccion">Lo que ha pasado</div>
      <div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, true)}</div>
      ${!acabado && !sinReloj && !ganaYa ? `<button class="btn suave ancho" id="terminarT">Terminar el ${per(tiempoN)} ahora</button>` : ''}`;
    relojComun(t, p, sinReloj);
    $$('[data-c]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.eq, v = parseInt(b.dataset.c, 10);
        hojaJugador(p, eq, '+' + v + ' · ' + nombreEq(eq), true, (jid) => {
          registrar(p, { tipo: 'canasta', valor: v, equipo: eq, jugador: jid });
          vibrar(); render();
        });
      };
    });
    $$('[data-a="falta"]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.eq;
        hojaJugador(p, eq, 'Falta · ' + nombreEq(eq), true, (jid) => {
          registrar(p, { tipo: 'falta', equipo: eq, jugador: jid });
          const lim = cfg.faltasPersonales || 0;
          const nj = jid ? p.eventos.filter(e => e.tipo === 'falta' && e.jugador === jid).length : 0;
          const ne = T.faltasAcumuladas(p, eq, p.reloj.tiempo, cfg);
          if (lim && nj >= lim) { vibrar(true); toast(`${nombreJug(jid)} llegó a ${nj} faltas: sale del partido.`, 5000); }
          else if (cfg.posesionFaltas > 0 && ne >= cfg.posesionFaltas) toast(`${ne}.ª falta de equipo: 2 tiros libres y posesión para ${nombreEq(T.otro(p, eq))}.`, 4500);
          else if (cfg.bonusFaltas > 0 && ne >= cfg.bonusFaltas) toast(`${ne}.ª falta de equipo: 2 tiros libres para ${nombreEq(T.otro(p, eq))}.`, 4500);
          render();
        });
      };
    });
    $$('[data-a="tm"]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.eq;
        pausar(p); registrar(p, { tipo: 'tiempomuerto', equipo: eq });
        p.tmActivo = { equipo: eq, hasta: Date.now() + 60000 };
        guardar(); vibrar(); render();
      };
    });
    if ($('#sigT')) $('#sigT').onclick = () => {
      p.reloj = { tiempo: p.reloj.tiempo + 1, transcurrido: 0, corriendo: false, desde: null };
      p.tmActivo = null; guardar(true); render();
      if (T.duracionTiempo(cfg, p.reloj.tiempo) > 0) toast('Toca ▶ para arrancar el reloj.');
    };
    if ($('#finP')) $('#finP').onclick = () => elegirMvp(p);
    enlazarLinea(p);
  }

  // Reloj, ajustes de ±10 s, tiempo muerto y cierre de periodo (baloncesto).
  function relojComun(t, p, sinReloj) {
    const cfg = t.config;
    const actualizar = () => {
      const pp = partido(p.id); if (!pp || pp.estado !== 'envivo') return;
      const d = T.duracionTiempo(cfg, pp.reloj.tiempo);
      const s = transcurrido(pp);
      const rel = $('#rel'); if (rel) rel.textContent = fmt(d - s);
      let ih = '';
      if (pp.tmActivo && pp.tmActivo.hasta > Date.now()) ih = `<div class="cuentatm">Tiempo muerto de ${esc(nombreEq(pp.tmActivo.equipo))}: ${Math.ceil((pp.tmActivo.hasta - Date.now()) / 1000)} s</div>`;
      const box = $('#infer'); if (box && box.innerHTML !== ih) box.innerHTML = ih;
      if (!sinReloj && pp.reloj.corriendo && s >= d) { pausar(pp); guardar(true); vibrar(true); toast('¡Fin del ' + per(pp.reloj.tiempo) + '!'); render(); }
    };
    actualizar();
    tick = setInterval(actualizar, 250);
    const play = $('#play');
    if (play) play.onclick = () => {
      if (p.reloj.corriendo) pausar(p); else { reanudar(p); p.tmActivo = null; }
      guardar(); vibrar(); render();
    };
    const ajustar = (d) => {
      const corr = p.reloj.corriendo;
      pausar(p);
      p.reloj.transcurrido = Math.max(0, Math.min(T.duracionTiempo(cfg, p.reloj.tiempo), p.reloj.transcurrido - d));
      if (corr) reanudar(p);
      guardar(); render();
    };
    if ($('#ajMenos')) $('#ajMenos').onclick = () => ajustar(-10);
    if ($('#ajMas')) $('#ajMas').onclick = () => ajustar(10);
    if ($('#terminarT')) $('#terminarT').onclick = async () => {
      if (await confirmar('El reloj llegará a 00:00 y se cerrará el ' + per(p.reloj.tiempo) + '.', 'Terminar')) {
        pausar(p); p.reloj.transcurrido = T.duracionTiempo(cfg, p.reloj.tiempo); guardar(true); render();
      }
    };
  }

  // ---------- Voleibol en vivo ----------
  function enVivoVoley(t, p) {
    const cfg = t.config;
    const sets = T.setsDe(p, cfg);
    const pad = cfg.marcaSets === 'juegos' ? T.padel(p, cfg) : null;
    const nomSet = t.deporte === 'voleibol' || pad ? 'Set' : 'Juego';
    const m = mk(p);
    const sp = cfg.setsParaGanar || 2;
    const terminado = m[p.local] >= sp || m[p.visita] >= sp;
    const actual = terminado ? null : sets[sets.length - 1];
    const nSet = terminado ? sets.length : sets.length;
    p.reloj.tiempo = nSet;
    const decisivo = (m[p.local] === sp - 1 && m[p.visita] === sp - 1);
    const meta = pad ? (pad.superTB ? 'súper tie-break a 10' : pad.tiebreak ? 'muerte súbita a 7' : (cfg.juegosSet || 6) + ' juegos') : (decisivo ? cfg.puntosDecisivo : cfg.puntosSet) + (cfg.tope ? ' (tope ' + cfg.tope + ')' : '');
    const tmUsados = (eq) => p.eventos.filter(e => e.tipo === 'tiempomuerto' && e.equipo === eq && e.tiempo === nSet).length;
    const lado = (eq) => `<div class="col"><div class="cab">${esc(nombreEq(eq))}</div>
      <button class="acc gol" data-pt="${esc(eq)}" ${terminado ? 'disabled' : ''} style="min-height:84px;font-size:30px">+1</button>
      <div class="mini-acc"><button class="acc" data-a="amarilla" data-eq="${esc(eq)}"><span class="tarj a"></span>Amar.</button><button class="acc" data-a="roja" data-eq="${esc(eq)}"><span class="tarj r"></span>Roja</button></div>
      ${cfg.tmPorSet > 0 ? `<button class="acc" data-a="tm" data-eq="${esc(eq)}" ${terminado || tmUsados(eq) >= cfg.tmPorSet ? 'disabled' : ''}>T. muerto (${tmUsados(eq)}/${cfg.tmPorSet})</button>` : ''}</div>`;
    const anteriores = sets.filter(s => s.ganador).map((s, i) => `<span class="per" style="margin:0 3px">${nomSet[0]}${i + 1} ${s.l}-${s.v}</span>`).join('');
    const juegoTxt = pad && !terminado ? (pad.tiebreak || pad.superTB ? `${pad.juego.l} - ${pad.juego.v}` : `${T.puntoPadel(pad.juego.l, pad.juego.v, cfg.puntoOro !== false && !cfg.puntoEstrella)} - ${T.puntoPadel(pad.juego.v, pad.juego.l, cfg.puntoOro !== false && !cfg.puntoEstrella)}`) : '';
    $view.innerHTML = `
      <div class="marcador">
        <div class="equipos">
          <div class="eqm">${escudo(p.local, 54)}<b>${esc(nombreEq(p.local))}</b></div>
          <div class="goles">${actual ? actual.l : m[p.local]}<i>:</i>${actual ? actual.v : m[p.visita]}</div>
          <div class="eqm">${escudo(p.visita, 54)}<b>${esc(nombreEq(p.visita))}</b></div>
        </div>
        ${pad && !terminado ? `<div class="reloj"><div class="t" style="font-size:40px;min-width:0">${juegoTxt}</div></div><div class="reloj" style="margin-top:2px"><span class="nota" style="margin:0">${pad.tiebreak || pad.superTB ? 'Puntos de la muerte súbita' : 'Puntos del juego'}${!pad.tiebreak && !pad.superTB && T.puntoDecisivo(pad.juego.l, pad.juego.v, cfg) ? ' · <b style="color:var(--oro)">' + (cfg.puntoEstrella ? '★ STAR POINT' : 'PUNTO DE ORO') + '</b>' : ''}</span></div>` : ''}
        <div class="reloj"><span class="per">${terminado ? 'Partido terminado' : nomSet.toUpperCase() + ' ' + nSet + ' · ' + (pad ? '' : 'a ') + meta + (decisivo && !pad ? ' (decisivo)' : '')}</span></div>
        <div class="reloj" style="margin-top:6px"><span class="per">${pad || t.deporte === 'voleibol' ? 'Sets' : 'Juegos'} ${m[p.local]} - ${m[p.visita]}</span></div>
        ${anteriores ? `<div style="text-align:center;margin-top:8px">${anteriores}</div>` : ''}
        <div id="infer"></div>
      </div>
      ${terminado ? `<div class="tarjeta borde-edit"><h2>¡Gana ${esc(nombreEq(m[p.local] > m[p.visita] ? p.local : p.visita))}!</h2><button class="btn verde ancho" id="finP">Terminar partido</button></div>` : ''}
      <div class="botonera">${lado(p.local)}${lado(p.visita)}</div>
      <button class="btn suave ancho" id="deshacer" ${p.eventos.some(e => e.tipo === 'punto') ? '' : 'disabled'}>Deshacer el último punto</button>
      <div class="seccion">Lo que ha pasado</div>
      <div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, true)}</div>`;
    const actualizar = () => {
      const pp = partido(p.id); if (!pp || pp.estado !== 'envivo') return;
      let ih = '';
      if (pp.tmActivo && pp.tmActivo.hasta > Date.now()) ih = `<div class="cuentatm">Tiempo muerto de ${esc(nombreEq(pp.tmActivo.equipo))}: ${Math.ceil((pp.tmActivo.hasta - Date.now()) / 1000)} s</div>`;
      const box = $('#infer'); if (box && box.innerHTML !== ih) box.innerHTML = ih;
    };
    actualizar();
    tick = setInterval(actualizar, 500);
    $$('[data-pt]').forEach(b => {
      b.onclick = () => {
        const antes = T.setsDe(p, cfg).filter(s => s.ganador).length;
        p.eventos.push({ id: T.uid(), tipo: 'punto', equipo: b.dataset.pt, tiempo: nSet, ts: Date.now() });
        p.tmActivo = null;
        guardar(); vibrar();
        const ss = T.setsDe(p, cfg).filter(s => s.ganador);
        if (ss.length > antes) { const s = ss[ss.length - 1]; vibrar(true); toast(`${nomSet} ${ss.length} para ${nombreEq(s.ganador)}: ${s.l}-${s.v}`, 4000); }
        render();
      };
    });
    $('#deshacer').onclick = () => {
      for (let i = p.eventos.length - 1; i >= 0; i--) if (p.eventos[i].tipo === 'punto') { p.eventos.splice(i, 1); break; }
      guardar(); render();
    };
    $$('[data-a]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.eq, a = b.dataset.a;
        if (a === 'tm') { registrar(p, { tipo: 'tiempomuerto', equipo: eq, tiempo: nSet }); p.tmActivo = { equipo: eq, hasta: Date.now() + 30000 }; guardar(); render(); }
        else hojaJugador(p, eq, (a === 'roja' ? 'Roja' : 'Amarilla') + ' · ' + nombreEq(eq), true, (jid) => { registrar(p, { tipo: a, equipo: eq, jugador: jid, tiempo: nSet }); render(); });
      };
    });
    if ($('#finP')) $('#finP').onclick = () => elegirMvp(p);
    enlazarLinea(p);
  }

  // ---------- Tejo en vivo ----------
  const FIG_TEJO = [[1, 'Mano'], [3, 'Mecha'], [6, 'Embocinada'], [9, 'Moñona']];
  function enVivoTejo(t, p) {
    const cfg = t.config;
    const m = mk(p);
    const meta = cfg.puntosMeta || 27;
    const conReloj = cfg.minutosTiempo > 0;
    const dur = conReloj ? cfg.minutosTiempo * 60 : 0;
    const acabado = conReloj && p.reloj.tiempo === 1 && periodoAcabado(p);
    const empate = m[p.local] === m[p.visita];
    let gana = [p.local, p.visita].find(eq => m[eq] >= meta) || null;
    if (!gana && acabado && !empate) gana = m[p.local] > m[p.visita] ? p.local : p.visita;
    if (!gana && p.reloj.tiempo > 1) {
      // Desempate tras el tiempo: gana quien anote primero.
      const ult = p.eventos.filter(e => e.tipo === 'tejo' && e.tiempo > 1);
      if (ult.length && !empate) gana = m[p.local] > m[p.visita] ? p.local : p.visita;
    }
    const lado = (eq) => `<div class="col"><div class="cab">${esc(nombreEq(eq))}</div>
      <div class="mini-acc">${FIG_TEJO.map(([v, n]) => `<button class="acc acc-tejo ${v >= 6 ? 'gol' : ''}" data-tj="${v}" data-eq="${esc(eq)}" ${gana ? 'disabled' : ''}><span>${n}</span><small>+${v}</small></button>`).join('')}</div></div>`;
    let controles = '';
    if (gana) controles = `<div class="tarjeta borde-edit"><h2>¡Gana ${esc(nombreEq(gana))}!</h2><p class="nota" style="margin:0 0 10px">${m[gana] >= meta ? 'Llegó a ' + meta + ' puntos.' : 'Tenía más puntos al terminar el tiempo.'}</p><button class="btn verde ancho" id="finP">Terminar partido</button></div>`;
    else if (acabado && empate && p.reloj.tiempo === 1) controles = `<div class="tarjeta"><h2>Se acabó el tiempo empatados</h2><p class="nota" style="margin:0 0 10px">Sigue la partida: gana quien anote primero.</p><button class="btn naranja ancho" id="desempate">Seguir hasta la próxima anotación</button></div>`;
    $view.innerHTML = `
      <div class="marcador">
        <div class="equipos">
          <div class="eqm">${escudo(p.local, 54)}<b>${esc(nombreEq(p.local))}</b></div>
          <div class="goles">${m[p.local]}<i>:</i>${m[p.visita]}</div>
          <div class="eqm">${escudo(p.visita, 54)}<b>${esc(nombreEq(p.visita))}</b></div>
        </div>
        ${conReloj && p.reloj.tiempo === 1 ? `<div class="reloj">
          <button class="ajuste" id="ajMenos">−10 s</button>
          <div><div class="t ${p.reloj.corriendo ? '' : 'parado'}" id="rel">${fmt(dur - transcurrido(p))}</div></div>
          <button class="play ${p.reloj.corriendo ? 'pausa' : ''}" id="play" ${acabado || gana ? 'disabled' : ''} aria-label="Reloj">${p.reloj.corriendo ? ICO.pausa : ICO.play}</button>
          <button class="ajuste" id="ajMas">+10 s</button></div>` : ''}
        <div class="reloj" style="margin-top:6px"><span class="per">${p.reloj.tiempo > 1 ? 'DESEMPATE · gana quien anote' : 'A ' + meta + ' PUNTOS'}</span></div>
        <div id="infer"></div>
      </div>
      ${controles}
      <div class="botonera">${lado(p.local)}${lado(p.visita)}</div>
      <button class="btn suave ancho" id="deshacer" ${p.eventos.some(e => e.tipo === 'tejo') ? '' : 'disabled'}>Deshacer la última anotación</button>
      <div class="seccion">Lo que ha pasado</div>
      <div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, true)}</div>`;
    if (conReloj && p.reloj.tiempo === 1) relojComun(t, p, false);
    $$('[data-tj]').forEach(b => {
      b.onclick = () => {
        const eq = b.dataset.eq, v = parseInt(b.dataset.tj, 10);
        const nom = FIG_TEJO.find(x => x[0] === v)[1];
        hojaJugador(p, eq, nom + ' · ' + nombreEq(eq), true, (jid) => {
          registrar(p, { tipo: 'tejo', valor: v, equipo: eq, jugador: jid });
          vibrar(v >= 6);
          if (v === 9) toast('¡Moñona! +9', 2500);
          render();
        });
      };
    });
    $('#deshacer').onclick = () => {
      for (let i = p.eventos.length - 1; i >= 0; i--) if (p.eventos[i].tipo === 'tejo') { p.eventos.splice(i, 1); break; }
      guardar(); render();
    };
    if ($('#desempate')) $('#desempate').onclick = () => { pausar(p); p.reloj.tiempo = 2; guardar(true); render(); };
    if ($('#finP')) $('#finP').onclick = () => elegirMvp(p);
    enlazarLinea(p);
  }

  // ---------- Ajedrez: se anota el resultado de la partida ----------
  function preAjedrez(t, p) {
    const B = esc(nombreEq(p.local)), N = esc(nombreEq(p.visita));
    const elim = T.esEliminatoria(p);
    $view.innerHTML = `
      <div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${B}</b><span class="etq" style="background:#eef2f8;color:#0b0e14">Blancas</span></div>
        <div class="goles"><i>vs</i></div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${N}</b><span class="etq" style="background:#0b0e14;color:#eef2f8;border:1px solid var(--linea-2)">Negras</span></div></div></div>
      <div class="tarjeta"><h2>Resultado de la partida</h2>
        <div class="resultado-aj">
          <button class="btn" data-r="1-0"><b>1 - 0</b><span>Ganan blancas</span></button>
          <button class="btn suave" data-r="tablas"><b>½ - ½</b><span>Tablas</span></button>
          <button class="btn" data-r="0-1"><b>0 - 1</b><span>Ganan negras</span></button>
        </div>
        <details style="margin-top:12px"><summary class="nota">Alguien no se presentó</summary>
          <div class="fila-btns" style="margin-top:8px"><button class="btn claro" data-wo="0-1">No vino ${B}</button><button class="btn claro" data-wo="1-0">No vino ${N}</button></div></details>
        ${elim ? '<p class="nota">En eliminación, si hay tablas se pide quién pasa (por la partida de desempate que hagan).</p>' : ''}
      </div>
      ${LINK ? '' : `<div class="fila-btns"><button class="btn suave" id="editP">${ICO.lapiz} Editar partida</button><button class="btn suave" id="linkArb">${ICO.pito} Link para el árbitro</button></div>`}`;
    const guardarRes = (r, wo) => {
      const cerrar = (pasa) => {
        p.ajedrez = r; p.wo = !!wo; p.estado = 'finalizado'; p.inicio = p.inicio || Date.now(); p.fin = Date.now();
        p.penales = null;
        if (pasa) { p.penales = {}; p.penales[pasa] = 1; p.penales[T.otro(p, pasa)] = 0; p.desempate = true; }
        terminarPartido(p, false);
      };
      if (r === 'tablas' && elim) {
        abrirHoja(`<h3>¿Quién pasa?</h3><p class="nota" style="margin:0 0 10px">Hubo tablas: elige a quien ganó el desempate.</p>
          <div class="fila-btns"><button class="btn" data-pasa="${esc(p.local)}">${B}</button><button class="btn" data-pasa="${esc(p.visita)}">${N}</button></div>`, (pn) => {
          $$('[data-pasa]', pn).forEach(b => { b.onclick = () => { cerrarHoja(); cerrar(b.dataset.pasa); }; });
        });
        return;
      }
      cerrar(null);
    };
    $$('[data-r]').forEach(b => { b.onclick = () => guardarRes(b.dataset.r, false); });
    $$('[data-wo]').forEach(b => { b.onclick = async () => { if (await confirmar('Se dará la partida por ganada a quien sí se presentó.', 'Confirmar')) guardarRes(b.dataset.wo, true); }; });
    if ($('#editP')) $('#editP').onclick = () => hojaEditarPartido(p);
    if ($('#linkArb')) $('#linkArb').onclick = () => hojaLinkArbitro([p.id]);
  }

  // Azul: no vuelve a ese partido, pero otro jugador puede entrar por él (el equipo no queda con uno menos).
  function darAzul(p, eq, jid, motivo) {
    registrar(p, { tipo: 'azul', equipo: eq, jugador: jid, motivo: motivo });
    vibrar(true);
    toast((motivo === 'dobleamarilla' ? 'Segunda amarilla: azul. ' : 'Tarjeta azul. ') + 'No vuelve a este partido; puede entrar otro jugador por él.', 4500);
  }

  // La roja ya quedó anotada como directa; aquí se dice si fue por agresión (no vuelve a jugar en el torneo).
  function hojaTipoRoja(e, alCerrar) {
    abrirHoja(`<h3>¿Por qué fue la roja?</h3><p class="nota">${esc(nombreJug(e.jugador))} · ${esc(nombreEq(e.equipo))}</p>${chipsRoja(e.motivo)}
      <button class="btn verde ancho" data-ok>Listo</button>`, (pn) => {
      $$('[data-mr]', pn).forEach(b => { b.onclick = () => { e.motivo = b.dataset.mr; $$('[data-mr]', pn).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); guardar(); render(); }; });
      pn.querySelector('[data-ok]').onclick = () => { cerrarHoja(); alCerrar(); };
    });
  }
  function chipsRoja(motivo, conDoble) {
    const c = torneo().config, f = (n) => (n || 0) + (n === 1 ? ' fecha' : ' fechas');
    const ops = [['directa', 'Roja directa · ' + f(c.fechasRojaDirecta)], ['torneo', 'Por agresión · fuera del torneo']];
    if (conDoble) ops.unshift(['dobleamarilla', 'Doble amarilla · ' + f(c.fechasRoja)]);
    return `<div class="chips" style="margin:8px 0 12px">${ops.map(([k, n]) => `<button class="chip ${motivo === k ? 'on' : ''}" aria-pressed="${motivo === k}" data-mr="${k}">${n}</button>`).join('')}</div>`;
  }

  function expulsar(p, eq, jid, motivo) {
    registrar(p, { tipo: 'roja', equipo: eq, jugador: jid, motivo: motivo });
    vibrar(true);
    if (motivo !== 'directa') avisarExpulsion(p, eq, jid);
  }
  function avisarExpulsion(p, eq, jid) {
    const arq = T.arqueroEnCancha(p, eq, Infinity);
    if (jid && arq === jid) setTimeout(() => toast('Expulsaron al arquero: registra el nuevo arquero.', 5000), 400);
    else if (torneo().config.minutosInferioridad > 0) toast(`${nombreEq(eq)} jugará ${torneo().config.minutosInferioridad} min con uno menos (o hasta que reciba gol).`, 4500);
  }

  function gridJugadores(eq, selId, opts) {
    const t = torneo();
    const e = equipo(eq);
    const s = T.suspensiones(t);
    opts = opts || {};
    let js = (e ? e.jugadores : []).slice();
    if (opts.arqueros) js.sort((a, b) => b.arquero - a.arquero);
    if (opts.excluir) js = js.filter(j => j.id !== opts.excluir);
    if (opts.solo) js = js.filter(j => opts.solo.indexOf(j.id) >= 0);
    const pa = partidoEnPantalla();
    // Con alineación, los que están en la cancha salen de primeros.
    const cancha = pa && !opts.arqueros ? T.enCancha(pa, eq) : null;
    if (cancha) js.sort((a, b) => cancha.has(b.id) - cancha.has(a.id));
    const conv = pa && pa.convocados && Array.isArray(pa.convocados[eq]) ? new Set(pa.convocados[eq]) : null;
    const ausentes = conv ? js.filter(j => !conv.has(j.id) && j.id !== selId).length : 0;
    const sinNom = opts.sinNombre ? `<button class="jbtn ninguno ${selId === '' ? 'on' : ''}" data-j=""><b>—</b><span>${esc(opts.sinNombre)}</span></button>` : '';
    if (!js.length && !sinNom) return '<p class="nota">Este equipo no tiene jugadores inscritos.</p>';
    return `<div class="jugadores-g">${sinNom}${js.map(j => {
      const susp = s[j.id] && s[j.id].pendientes > 0;
      const aus = conv && !conv.has(j.id) && j.id !== selId;
      return `<button class="jbtn ${selId === j.id ? 'on' : ''} ${susp ? 'susp' : ''} ${aus ? 'ausente' : ''}" data-j="${esc(j.id)}"><b>${j.numero == null ? '·' : esc(j.numero)}</b><span>${esc(j.nombre)}${j.arquero ? ' (A)' : ''}${susp ? ' · suspendido' : ''}</span></button>`;
    }).join('')}</div>${ausentes ? `<button class="btn-link ver-ausentes" data-ausentes>Ver ${ausentes === 1 ? 'el que no llegó' : 'los ' + ausentes + ' que no llegaron'}</button>` : ''}`;
  }

  // Hoja para escoger un jugador (o «sin jugador»); al tocar, guarda.
  function hojaJugador(p, eq, titulo, permiteNinguno, alElegir, arqueros) {
    const e = equipo(eq);
    if (e && DP.etiquetas(torneo()).modo === 'jugador' && e.jugadores.length === 1) { alElegir(e.jugadores[0].id); return; }
    const sinJ = !e || !e.jugadores.length;
    if (sinJ && !arqueros) { alElegir(null); return; }
    abrirHoja(`<h3>${esc(titulo)}</h3>${gridJugadores(eq, null, { sinNombre: permiteNinguno || sinJ ? 'Sin identificar' : (arqueros ? null : 'Sin identificar'), arqueros: arqueros })}
      <button class="btn claro ancho" data-no>Cancelar</button>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      $$('[data-j]', pn).forEach(b => { b.onclick = () => { cerrarHoja(); alElegir(b.dataset.j || null); }; });
    });
  }

  function hojaGol(p, eq) {
    const st = { autogol: false, autor: undefined, modo: 'jugada', asis: '' };
    const sala = ['futsal', 'microfutbol'].indexOf(torneo().deporte) >= 0; // el doble penal solo existe en sala y salón
    const MODOS = sala ? { jugada: 'Jugada', penal: 'Penal (6 m)', doblepenal: 'Doble penal (10 m)', tirolibre: 'Tiro libre' } : { jugada: 'Jugada', penal: 'Penal', tirolibre: 'Tiro libre' };
    const dibujar = (pn) => {
      const eqAutor = st.autogol ? T.otro(p, eq) : eq;
      pn.innerHTML = `<h3>Gol de ${esc(nombreEq(eq))}</h3>
        <div class="chips"><button class="chip ${!st.autogol ? 'on' : ''}" data-tg="0">Gol</button><button class="chip ${st.autogol ? 'on' : ''}" data-tg="1">Autogol de ${esc(nombreEq(T.otro(p, eq)))}</button></div>
        <div class="paso-t">${st.autogol ? '¿Quién hizo el autogol?' : '¿Quién marcó?'}</div>
        ${gridJugadores(eqAutor, st.autor, { sinNombre: 'Sin identificar' })}
        ${st.autogol ? '' : `<div class="paso-t">¿Cómo fue?</div><div class="chips">${Object.keys(MODOS).map(k => `<button class="chip ${st.modo === k ? 'on' : ''}" data-modo="${k}">${MODOS[k]}</button>`).join('')}</div>
        ${st.modo === 'jugada' || st.modo === 'tirolibre' ? `<div class="paso-t">Asistencia</div><div id="gAsis">${gridJugadores(eq, st.asis, { sinNombre: 'Sin asistencia', excluir: st.autor })}</div>` : ''}`}
        <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn verde" data-ok ${st.autor === undefined ? 'disabled' : ''}>Guardar gol</button></div>`;
      $$('[data-tg]', pn).forEach(b => { b.onclick = () => { st.autogol = b.dataset.tg === '1'; st.autor = undefined; st.asis = ''; dibujar(pn); }; });
      $$('[data-modo]', pn).forEach(b => { b.onclick = () => { st.modo = b.dataset.modo; dibujar(pn); }; });
      // el primer grid es el autor; el de #gAsis la asistencia
      const grids = $$('.jugadores-g', pn);
      if (grids[0]) $$('[data-j]', grids[0]).forEach(b => { b.onclick = () => { st.autor = b.dataset.j; if (st.asis === st.autor) st.asis = ''; dibujar(pn); }; });
      const ga = $('#gAsis', pn);
      if (ga) $$('[data-j]', ga).forEach(b => { b.onclick = () => { st.asis = b.dataset.j; dibujar(pn); }; });
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-ok]').onclick = () => {
        if (st.autogol) registrar(p, { tipo: 'autogol', equipo: T.otro(p, eq), jugador: st.autor || null });
        else registrar(p, { tipo: 'gol', equipo: eq, jugador: st.autor || null, modo: st.modo, asistencia: (st.modo === 'jugada' || st.modo === 'tirolibre') ? (st.asis || null) : null });
        cerrarHoja(); vibrar(true);
        const m = mk(p);
        toast(`¡Gol! ${nombreEq(p.local)} ${m[p.local]} - ${m[p.visita]} ${nombreEq(p.visita)}`);
        render();
      };
    };
    abrirHoja('', dibujar);
  }

  function textoEv(e) { return V.textoEv(ctx(), e); }

  function lineaTiempo(p, editable) { return V.lineaTiempo(ctx(), p, editable); }

  function enlazarLinea(p) {
    $$('[data-ev]').forEach(li => { li.onclick = () => { const e = p.eventos.find(x => x.id === li.dataset.ev); if (e) hojaJugada(p, e); }; });
  }
  // Corregir una jugada: de quién fue (y la asistencia). Borrarla cambia el marcador, así que
  // con el partido terminado hay que reabrirlo.
  function hojaJugada(p, e) {
    const enJuego = p.estado === 'envivo';
    const conAutor = ['gol', 'autogol', 'amarilla', 'azul', 'roja', 'falta', 'canasta', 'tejo'].indexOf(e.tipo) >= 0 && !e.wo;
    if (!conAutor && !enJuego) return;
    const st = { autor: e.jugador || '', asis: e.asistencia || '', motivo: e.motivo };
    const esRoja = e.tipo === 'roja' && fam() === 'goles', eraDoble = e.motivo === 'dobleamarilla';
    const conAsis = e.tipo === 'gol' && e.modo !== 'penal' && e.modo !== 'doblepenal';
    const dibujar = (pn) => {
      const tmp = document.createElement('div'); tmp.innerHTML = textoEv(e);
      pn.innerHTML = `<h3>Corregir jugada</h3>
        <p class="nota" style="margin:0 0 8px"><b>${esc(tmp.textContent.trim())}</b> · ${esc(nombreEq(e.equipo))}${e.rapido ? '' : ' · ' + esc(per(e.tiempo)) + ' ' + fmt(e.seg)}</p>
        ${conAutor ? `<div class="paso-t">¿De quién fue?</div><div id="cjA">${gridJugadores(e.equipo, st.autor, { sinNombre: 'Sin identificar' })}</div>
        ${conAsis ? `<div class="paso-t">Asistencia</div><div id="cjB">${gridJugadores(e.equipo, st.asis, { sinNombre: 'Sin asistencia', excluir: st.autor })}</div>` : ''}` : ''}
        ${esRoja ? '<div class="paso-t">¿Por qué fue la roja?</div>' + chipsRoja(st.motivo, eraDoble) : ''}
        <div class="fila-btns"><button class="btn claro" data-no>Cancelar</button>${conAutor ? '<button class="btn verde" data-ok>Guardar</button>' : ''}</div>
        ${enJuego ? `<button class="btn rojo ancho" data-si style="margin-top:10px">${ICO.borrar} Borrar jugada</button>` : '<p class="nota">El marcador no cambia. Si la jugada no existió o fue del otro equipo, usa «Reabrir partido».</p>'}`;
      if (conAutor) {
        $$('#cjA [data-j]', pn).forEach(b => { b.onclick = () => { st.autor = b.dataset.j; if (st.asis === st.autor) st.asis = ''; dibujar(pn); }; });
        $$('#cjB [data-j]', pn).forEach(b => { b.onclick = () => { st.asis = b.dataset.j; dibujar(pn); }; });
        $$('[data-mr]', pn).forEach(b => { b.onclick = () => { st.motivo = b.dataset.mr; dibujar(pn); }; });
        pn.querySelector('[data-ok]').onclick = () => {
          if (esRoja && st.motivo) e.motivo = st.motivo;
          T.cambiarAutor(p, e.id, st.autor || null, conAsis ? (st.asis || null) : undefined, torneo().config.tarjetaAzul);
          for (const jid of [e.jugador, e.asistencia]) if (jid && p.convocados && Array.isArray(p.convocados[e.equipo]) && p.convocados[e.equipo].indexOf(jid) < 0) p.convocados[e.equipo].push(jid);
          guardar(true); cerrarHoja(); render(); toast('Jugada corregida: las estadísticas ya se actualizaron.');
        };
      }
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      if (pn.querySelector('[data-si]')) pn.querySelector('[data-si]').onclick = () => {
        p.eventos = p.eventos.filter(x => x.id !== e.id);
        // si era la segunda amarilla, quitar también la roja automática
        if (e.tipo === 'amarilla') {
          const roja = p.eventos.find(x => (x.tipo === 'roja' || x.tipo === 'azul') && x.motivo === 'dobleamarilla' && x.jugador === e.jugador);
          if (roja) p.eventos = p.eventos.filter(x => x.id !== roja.id);
        }
        guardar(); cerrarHoja(); render();
      };
    };
    abrirHoja('', dibujar);
  }

  function elegirMvp(p) {
    const opciones = (eq) => `<div class="paso-t">${esc(nombreEq(eq))}</div>${gridJugadores(eq, null, {})}`;
    abrirHoja(`<h3>Jugador del partido</h3><p class="nota" style="margin:0 0 8px">Elige al mejor jugador (opcional).</p>${opciones(p.local)}${opciones(p.visita)}
      <div class="fila-btns"><button class="btn claro" data-no>Volver</button><button class="btn" data-omit>Terminar sin elegir</button></div>`, (pn) => {
      pn.querySelector('[data-no]').onclick = cerrarHoja;
      pn.querySelector('[data-omit]').onclick = () => { cerrarHoja(); cerrarPartido(p, null); };
      $$('[data-j]', pn).forEach(b => { b.onclick = () => { cerrarHoja(); cerrarPartido(p, b.dataset.j || null); }; });
    });
  }

  function cerrarPartido(p, mvp) {
    pausar(p);
    p.mvp = mvp; p.estado = 'finalizado'; p.fin = Date.now(); p.tmActivo = null;
    terminarPartido(p);
  }

  function resumenAjedrez(t, p) {
    const posteriores = fasesPosteriores(t, p);
    $view.innerHTML = `
      <div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${esc(nombreEq(p.local))}</b><span class="nota" style="margin:0">Blancas</span></div>
        <div class="goles" style="font-size:52px">${V.resultadoAjedrez(p)}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b><span class="nota" style="margin:0">Negras</span></div></div>
        ${p.wo ? '<div class="reloj"><span class="per">No se presentó</span></div>' : ''}
        ${p.desempate && p.penales ? `<div class="reloj"><span class="per">Pasa ${esc(nombreEq(T.ganador(p, t)))} por desempate</span></div>` : ''}</div>
      <button class="btn claro ancho" id="reabrir">Corregir resultado</button>
      ${posteriores.empezados ? '<p class="nota">No se puede corregir: la ronda siguiente ya empezó.</p>' : ''}`;
    const re = $('#reabrir');
    const siguiente = t.config.formato === 'suizo' && t.partidos.some(x => x.fase === 'liga' && x.jornada > p.jornada);
    if (posteriores.empezados || siguiente) re.disabled = true;
    if (siguiente) re.insertAdjacentHTML('afterend', '<p class="nota">Ya se emparejó la ronda siguiente: el resultado no se puede cambiar.</p>');
    re.onclick = async () => {
      const aviso = posteriores.lista.length ? ' Se borrarán las partidas de la ronda siguiente que aún no se juegan; se crearán de nuevo al terminar.' : '';
      if (!(await confirmar('La partida vuelve a quedar sin resultado.' + aviso, 'Corregir'))) return;
      p.estado = 'pendiente'; p.ajedrez = null; p.wo = false; p.penales = null; p.desempate = false; p.fin = null;
      for (const x of posteriores.lista) t.partidos.splice(t.partidos.indexOf(x), 1);
      // la llave solo se rehace si se corrige la fase de liga; en eliminación se conserva
      if (p.fase === 'liga' && posteriores.lista.length) delete t.llave;
      guardar(true); render();
    };
  }

  function terminarPartido(p, rapido) {
    const t = torneo();
    const nuevos = T.avanzarFase(t);
    guardar(true);
    render();
    if (nuevos.length) {
      const f = nuevos.map(x => FASE[x.fase]).filter((v, i, a) => a.indexOf(v) === i).join(' y ');
      setTimeout(() => toast('¡Listo! Ya están los partidos de ' + f.toLowerCase() + '.', 5000), 300);
    } else if (T.campeon(t)) {
      setTimeout(() => toast('🏆 ¡' + nombreEq(T.campeon(t)) + ' es el campeón!', 6000), 300);
    } else if (T.puedeArmarFaseFinal(t)) {
      setTimeout(() => toast('Se jugaron todos los partidos del calendario. Cuando quieras, arma las semifinales en Inicio o Partidos.', 6000), 300);
    } else if (!rapido) toast('Partido guardado.');
  }

  function resumenPartido(t, p) {
    if (fam() === 'ajedrez') return resumenAjedrez(t, p);
    const m = mk(p);
    const st = (eq) => {
      const ev = p.eventos.filter(e => e.equipo === eq);
      return { f: ev.filter(e => e.tipo === 'falta').length, a: ev.filter(e => e.tipo === 'amarilla').length, z: ev.filter(e => e.tipo === 'azul').length, r: ev.filter(e => e.tipo === 'roja').length, tm: ev.filter(e => e.tipo === 'tiempomuerto').length };
    };
    const a = st(p.local), b = st(p.visita);
    const fila = (n, x, y) => `<tr><td>${x}</td><td class="izq" style="text-align:center;color:var(--tinta-2)">${n}</td><td>${y}</td></tr>`;
    const posteriores = fasesPosteriores(t, p);
    const f = fam();
    let extra = '';
    if (f === 'voleibol') extra = `<div class="reloj"><span class="per">${esc(V.detalleSets(t, p))}</span></div>`;
    let porPeriodo = '';
    if (f === 'baloncesto' && !p.eventos.every(e => e.rapido)) {
      const ns = [...new Set(p.eventos.filter(e => e.tipo === 'canasta').map(e => e.tiempo))].sort((x, y) => x - y);
      const sum = (eq, n) => p.eventos.filter(e => e.tipo === 'canasta' && e.equipo === eq && e.tiempo === n).reduce((x, e) => x + (e.valor || 0), 0);
      porPeriodo = ns.map(n => fila(per(n), sum(p.local, n), sum(p.visita, n))).join('');
    }
    if (f === 'tejo') {
      const fa = T.figurasTejo(p.local, [p]), fb = T.figurasTejo(p.visita, [p]);
      porPeriodo = fila('Moñonas', fa.monona, fb.monona) + fila('Embocinadas', fa.embocinada, fb.embocinada) + fila('Mechas', fa.mecha, fb.mecha) + fila('Manos', fa.mano, fb.mano);
    }
    $view.innerHTML = `
      <div class="marcador"><div class="equipos">
        <div class="eqm">${escudo(p.local, 60)}<b>${esc(nombreEq(p.local))}</b></div>
        <div class="goles">${p.wo && t.deporte === 'basket3x3' ? V.resultadoWO3x3(p) : m[p.local] + '<i>:</i>' + m[p.visita]}</div>
        <div class="eqm">${escudo(p.visita, 60)}<b>${esc(nombreEq(p.visita))}</b></div></div>
        ${p.penales ? `<div class="reloj"><span class="per">Penales ${p.penales[p.local]} - ${p.penales[p.visita]}</span></div>` : ''}
        ${p.wo ? `<div class="reloj"><span class="per">W.O. · ${esc(V.textoWO({ nombreEq }, p))}</span></div>` : ''}
        ${extra}
      </div>
      ${p.anulado ? `<div class="aviso-suave"><b>Partido anulado.</b> No cuenta en la tabla porque ${esc(nombreEq(p.anulado))} se retiró.</div>` : ''}
      ${p.wo ? (p.porRetiro ? `<p class="nota">Se dio por W.O. porque ${esc(nombreEq(p.porRetiro))} se retiró. Para jugarlo, reintegra el equipo.</p>` : `<button class="btn claro ancho" id="quitarWO">Quitar el W.O.</button>${posteriores.empezados ? '<p class="nota">No se puede quitar: la fase siguiente ya empezó.</p>' : ''}`) : `
      ${p.mvp ? `<div class="tarjeta" style="display:flex;gap:10px;align-items:center"><span class="etq na">Figura</span><b>${esc(nombreJug(p.mvp))}</b></div>` : ''}
      <div class="tabla-wrap" style="margin-bottom:12px"><table class="t"><tbody>
        ${porPeriodo}${f !== 'voleibol' && f !== 'tejo' ? fila('Faltas', a.f, b.f) : ''}${f !== 'baloncesto' && f !== 'tejo' ? fila('Amarillas', a.a, b.a) + (t.config.tarjetaAzul || a.z || b.z ? fila('Azules', a.z, b.z) : '') + fila('Rojas', a.r, b.r) : ''}${f !== 'tejo' && (f !== 'voleibol' || t.config.tmPorSet > 0) ? fila('Tiempos muertos', a.tm, b.tm) : ''}
      </tbody></table></div>
      ${V.alineacionesHTML(ctx(), p)}
      <div class="seccion">Jugadas</div><div class="tarjeta" style="padding:4px 10px">${lineaTiempo(p, true)}</div>
      ${p.eventos.length && f !== 'voleibol' ? '<p class="nota" style="margin-top:-4px">¿Quedó a nombre de otro jugador? Toca la jugada para corregirla.</p>' : ''}
      ${f !== 'goles' ? '' : `<div class="tarjeta"><h2>Arqueros del partido</h2>
        <label class="campo">${esc(nombreEq(p.local))}<select id="raL">${opcionesArquero(p.local, (p.arqueros || {})[p.local] || '')}</select></label>
        <label class="campo">${esc(nombreEq(p.visita))}<select id="raV">${opcionesArquero(p.visita, (p.arqueros || {})[p.visita] || '')}</select></label>
        <p class="nota" style="margin:0">Opcional: es solo para la estadística personal; la valla menos vencida cuenta los goles del equipo.</p></div>`}
      ${LINK ? '' : Nov.pendientes(t, p.id).map(tarjetaInforme).join('')}
      ${DP.etiquetas(t).modo === 'equipo' && fam() !== 'ajedrez' ? `<button class="btn naranja ancho" id="planillaPdf" style="margin-bottom:10px">${ICO.compartir} Planilla oficial (PDF)</button>` : ''}
      <div class="fila-btns"><button class="btn suave" id="mvpB">Cambiar figura</button><button class="btn claro" id="reabrir">Reabrir partido</button></div>
      ${posteriores.empezados ? '<p class="nota">No se puede reabrir: la fase siguiente ya empezó.</p>' : ''}`}`;
    if (p.wo) {
      const q = $('#quitarWO');
      if (q) {
        q.disabled = posteriores.empezados || (LINK && posteriores.lista.length > 0);
        q.onclick = async () => {
          if (!(await confirmar('El partido vuelve a quedar por jugar.' + (posteriores.lista.length ? ' Se borrarán los partidos de la fase siguiente que aún no se juegan.' : ''), 'Quitar W.O.'))) return;
          t.partidos = t.partidos.filter(x => posteriores.lista.indexOf(x) < 0);
          if (p.fase === 'liga' && posteriores.lista.length) delete t.llave;
          T.quitarWO(p); guardar(true); render();
        };
      }
      return;
    }
    enlazarLinea(p);
    enlazarInformes();
    if ($('#planillaPdf')) $('#planillaPdf').onclick = () => hojaPlanilla(p);
    const cambiarArq = (eq, val) => { p.arqueros = p.arqueros || {}; p.arqueros[eq] = val || null; guardar(); toast('Arquero actualizado.'); };
    if ($('#raL')) $('#raL').onchange = (e) => cambiarArq(p.local, e.target.value);
    if ($('#raV')) $('#raV').onchange = (e) => cambiarArq(p.visita, e.target.value);
    $('#mvpB').onclick = () => {
      const op = (eq) => `<div class="paso-t">${esc(nombreEq(eq))}</div>${gridJugadores(eq, p.mvp, {})}`;
      abrirHoja(`<h3>Figura del partido</h3>${op(p.local)}${op(p.visita)}<div class="fila-btns"><button class="btn claro" data-no>Cancelar</button><button class="btn suave" data-q>Quitar figura</button></div>`, (pn) => {
        pn.querySelector('[data-no]').onclick = cerrarHoja;
        pn.querySelector('[data-q]').onclick = () => { p.mvp = null; guardar(); cerrarHoja(); render(); };
        $$('[data-j]', pn).forEach(x => { x.onclick = () => { p.mvp = x.dataset.j || null; guardar(); cerrarHoja(); render(); }; });
      });
    };
    const re = $('#reabrir');
    if (posteriores.empezados || (LINK && posteriores.lista.length)) re.disabled = true;
    re.onclick = async () => {
      const aviso = posteriores.lista.length ? ' Se borrarán los partidos de la fase siguiente que aún no se juegan; se crearán de nuevo al terminar.' : '';
      if (await confirmar('El partido volverá a estar en juego para corregirlo.' + aviso, 'Reabrir')) {
        t.partidos = t.partidos.filter(x => posteriores.lista.indexOf(x) < 0);
        if (p.fase === 'liga' && posteriores.lista.length) delete t.llave;
        if (p.setsManual) delete p.setsManual;
        p.estado = 'envivo'; p.fin = null;
        if (p.eventos.every(e => e.rapido)) p.eventos = p.eventos.map(e => Object.assign(e, { rapido: false }));
        guardar(true); render();
      }
    };
  }

  // Partidos de fases posteriores que dependen de este resultado.
  function fasesPosteriores(t, p) {
    const R = V.RANGO;
    const lista = (p.fase === 'tercero' || p.fase === 'final') ? [] : t.partidos.filter(x => R[x.fase] > R[p.fase]);
    return { lista: lista, empezados: lista.some(x => x.estado !== 'pendiente') };
  }

  // ---------- Tablas ----------
  function vistaTablas() {
    const t = torneo();
    cabecera('Tablas', t.nombre, `<button class="icono" id="shr" aria-label="Compartir">${ICO.compartir}</button>`);
    const subs = V.subtablas(t);
    if (!subs[nav.subTabla]) nav.subTabla = 'posiciones';
    const sub = nav.subTabla;
    $view.innerHTML = `<div class="subtabs">${Object.keys(subs).map(k => `<button class="chip ${k === sub ? 'on' : ''}" data-sub="${k}">${subs[k]}</button>`).join('')}</div>` + V.tablasHTML(ctx(), sub);
    $$('[data-sub]').forEach(b => { b.onclick = () => { nav.subTabla = b.dataset.sub; render(); }; });
    enlazarPartidos();
    $('#shr').onclick = () => compartirTabla(sub);
  }

  // ---------- Compartir ----------
  async function compartirTabla(sub) {
    const t = torneo();
    let titulo, filas, cols, deJugadores = false;
    const js = Object.values(T.estadisticasJugadores(t));
    const f = fam();
    const rank = { goleadores: ['goles', 'Goleadores', 'Goles'], asistencias: ['asistencias', 'Asistencias', 'Asist.'], anotadores: ['puntos', 'Anotadores', 'Pts'],
      lejanos: [t.deporte === 'basket3x3' ? 'v2' : 'v3', t.deporte === 'basket3x3' ? 'Dobles' : 'Triples', 'Cant.'], figuras: f === 'tejo' ? ['monona', 'Moñonas', 'Moñ.'] : ['mvp', 'Figuras', 'Veces'], faltas: ['faltas', 'Faltas', 'Faltas'],
      tejistas: ['puntos', 'Tejistas', 'Pts'] };
    if (rank[sub]) {
      const [k, tit, col] = rank[sub];
      titulo = tit; cols = [col]; deJugadores = true;
      filas = js.filter(s => s[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, 12).map((s, i) => ({ pos: i + 1, eq: s.eq, nombre: nombreJug(s.id), vals: [s[k]] }));
    } else if (sub === 'arqueros') {
      titulo = 'Valla menos vencida'; cols = ['PJ', 'GC', 'Prom.'];
      const se = T.estadisticasEquipos(t);
      filas = t.equipos.map(e => se[e.id]).filter(x => x && x.pj > 0).sort((a, b) => (a.gc / a.pj) - (b.gc / b.pj) || a.gc - b.gc || b.invicto - a.invicto)
        .map((x, i) => ({ pos: i + 1, eq: x.eq, nombre: nombreEq(x.eq), vals: [x.pj, x.gc, (x.gc / x.pj).toFixed(2)] }));
    } else if (sub === 'disciplina') {
      titulo = 'Juego limpio'; cols = ['Tarj.', 'Faltas', 'Pts'];
      filas = T.tabla(t).slice().sort((a, b) => a.fp - b.fp || a.fa - b.fa)
        .map((x, i) => ({ pos: i + 1, eq: x.eq, nombre: nombreEq(x.eq), vals: [x.am + x.ro, x.fa, x.fp] }));
    } else {
      titulo = 'Tabla de posiciones';
      const gr = t.config.formato === 'grupos' ? T.nombresGrupos(t) : [null];
      filas = [];
      for (const g of gr) {
        for (const x of T.tabla(t, g)) {
          const nom = (g ? g + ' · ' : '') + nombreEq(x.eq);
          if (f === 'voleibol') filas.push({ pos: x.pos, eq: x.eq, nombre: nom, vals: [x.pj, x.pg, x.sg + '-' + x.sp, x.pts] });
          else if (f === 'ajedrez') filas.push({ pos: x.pos, eq: x.eq, nombre: nom, vals: [x.pj + x.bye, V.num(x.bh1), V.num(x.pts)] });
          else if (f === 'tejo') filas.push({ pos: x.pos, eq: x.eq, nombre: nom, vals: [x.pj, x.fig.monona + '/' + x.fig.embocinada + '/' + x.fig.mecha, x.pts] });
          else filas.push({ pos: x.pos, eq: x.eq, nombre: nom, vals: [x.pj, (x.dg > 0 ? '+' : '') + x.dg, x.pts] });
        }
      }
      cols = f === 'voleibol' ? ['PJ', 'G', 'Sets', 'Pts'] : f === 'ajedrez' ? ['PJ', 'Bu-1', 'Pts'] : f === 'tejo' ? ['PJ', 'Moñ/Emb/Mec', 'Pts'] : ['PJ', f === 'baloncesto' ? 'Dif' : 'DG', 'Pts'];
      if (f === 'ajedrez') titulo = 'Clasificación';
    }
    if (sub === 'equipos' && (f === 'ajedrez' || f === 'tejo')) { titulo = f === 'ajedrez' ? 'Clasificación' : 'Tabla de posiciones'; }
    if (!filas.length) { toast('Todavía no hay datos para compartir.'); return; }
    const texto = `🏆 ${t.nombre} — ${titulo}\n` + filas.map(f => `${f.pos}. ${f.nombre}${deJugadores ? ' (' + nombreEq(f.eq) + ')' : ''} — ${f.vals.join(' · ')}`).join('\n') + '\n(' + cols.join(' · ') + ')';
    try {
      const png = await imagenTabla(t.nombre, titulo, cols, filas);
      if (Share && FS) {
        const nombre = 'pitazo-' + Date.now() + '.png';
        const w = await FS.writeFile({ path: nombre, data: png.split(',')[1], directory: 'CACHE' });
        await Share.share({ title: titulo, text: texto, files: [w.uri], dialogTitle: 'Compartir ' + titulo.toLowerCase() });
      } else if (Share) {
        await Share.share({ title: titulo, text: texto });
      } else if (await compartirArchivoWeb(png, 'tabla.png', 'image/png', texto)) {
        /* compartido */
      } else {
        const a = document.createElement('a'); a.href = png; a.download = 'tabla.png'; a.click();
        try { await navigator.clipboard.writeText(texto); toast('Imagen descargada y texto copiado.'); } catch (e) { toast('Imagen descargada.'); }
      }
    } catch (err) {
      if (!/cancel|abort/i.test(String(err && (err.message || err.name)))) toast('No se pudo compartir: ' + (err && err.message));
    }
  }

  function cargarImg(src) {
    return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }

  async function imagenTabla(torneoNom, titulo, cols, filas) {
    try { await document.fonts.load('800 40px "Saira Extra Condensed"'); await document.fonts.load('400 30px "Atkinson Hyperlegible"'); } catch (e) { /* fuentes del sistema */ }
    const W = 1080, fh = 84, top = 250;
    const H = top + filas.length * fh + 90;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#07090e'; x.fillRect(0, 0, W, H);
    const brillo = x.createRadialGradient(W, 0, 0, W, 0, W * 0.9); brillo.addColorStop(0, 'rgba(255,90,31,.28)'); brillo.addColorStop(1, 'rgba(255,90,31,0)');
    x.fillStyle = brillo; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(16,21,31,.9)'; x.fillRect(0, 0, W, 200);
    const linea = x.createLinearGradient(0, 0, W, 0); linea.addColorStop(0, '#ff5a1f'); linea.addColorStop(0.5, '#ffc53d'); linea.addColorStop(1, 'rgba(255,197,61,0)');
    x.fillStyle = linea; x.fillRect(0, 200, W, 6);
    x.fillStyle = '#fff'; x.font = '800 78px "Saira Extra Condensed", sans-serif';
    x.fillText(titulo.toUpperCase(), 50, 110);
    x.font = '400 34px "Atkinson Hyperlegible", sans-serif'; x.fillStyle = '#94a2b8';
    x.fillText(torneoNom.slice(0, 48), 52, 162);
    const colX = cols.map((_, i) => W - 70 - (cols.length - 1 - i) * 130);
    x.font = '700 30px "Saira Extra Condensed", sans-serif'; x.fillStyle = '#94a2b8'; x.textAlign = 'center';
    cols.forEach((cname, i) => x.fillText(cname.toUpperCase(), colX[i], top - 8));
    for (let i = 0; i < filas.length; i++) {
      const f = filas[i], y = top + i * fh;
      x.fillStyle = i % 2 ? '#10151f' : '#161d2a'; x.fillRect(30, y + 6, W - 60, fh - 8);
      x.textAlign = 'center'; x.fillStyle = i < 3 ? '#ffc53d' : '#94a2b8'; x.font = '800 44px "Saira Extra Condensed", sans-serif';
      x.fillText(String(f.pos), 75, y + 60);
      const eq = equipo(f.eq);
      let src = null;
      if (eq && eq.escudo && eq.escudo.tipo === 'img') src = eq.escudo.src;
      else if (eq && eq.escudo && eq.escudo.tipo === 'gen') src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ES.svg(eq.escudo, 100));
      if (src) { const im = await cargarImg(src); if (im) { const hh = 60, ww = eq.escudo.tipo === 'gen' ? 50 : 60; x.drawImage(im, 140 - ww / 2, y + 14, ww, hh); } }
      x.textAlign = 'left'; x.fillStyle = '#eef2f8'; x.font = '700 36px "Atkinson Hyperlegible", sans-serif';
      let nom = f.nombre; const maxW = colX[0] - 120 - 190;
      while (x.measureText(nom).width > maxW && nom.length > 3) nom = nom.slice(0, -2);
      if (nom !== f.nombre) nom = nom.trim() + '…';
      x.fillText(nom, 190, y + 56);
      x.textAlign = 'center';
      f.vals.forEach((v, k) => {
        const ult = k === f.vals.length - 1;
        x.font = ult ? '800 50px "Saira Extra Condensed", sans-serif' : '400 34px "Atkinson Hyperlegible", sans-serif';
        x.fillStyle = ult ? '#ffffff' : '#c3cddc';
        x.fillText(String(v), colX[k], y + 58);
      });
    }
    x.textAlign = 'right'; x.fillStyle = '#94a2b8'; x.font = '400 26px "Atkinson Hyperlegible", sans-serif';
    x.fillText('Pitazo · ' + new Date().toLocaleDateString('es-CO'), W - 40, H - 34);
    return c.toDataURL('image/png');
  }

  // ---------- Ajustes ----------
  // ---------- Orden de desempate ----------
  function htmlDesempate(t) {
    const d = t.config.desempate, bal = fam() === 'baloncesto';
    const sel = !d ? '' : d.plantilla || 'propio';
    const regla = T.desempateDe(t);
    const ops = [['', bal ? 'FIBA: resultado entre ellos primero' : 'Diferencia de gol primero (el de siempre)']]
      .concat(bal ? [] : Object.keys(T.PLANTILLAS_DESEMPATE).map(k => [k, T.PLANTILLAS_DESEMPATE[k].nombre])).concat([['propio', 'Mi propio orden']]);
    let h = `<div class="paso-t" style="margin-top:10px">Si empatan en puntos</div>
      <label class="campo">Orden de desempate<select id="cDes">${ops.map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
    if (sel === 'propio' && regla) {
      const fuera = Object.keys(T.CRITERIOS).filter(k => regla.orden.indexOf(k) < 0);
      h += `<ul class="ord-des">${regla.orden.map((k, i) => `<li class="on"><span>${esc(V.nombreCriterio(t, k))}</span><button data-od="sube|${k}" ${i ? '' : 'disabled'} aria-label="Subir">↑</button><button data-od="baja|${k}" ${i < regla.orden.length - 1 ? '' : 'disabled'} aria-label="Bajar">↓</button><button data-od="quita|${k}" ${regla.orden.length > 1 ? '' : 'disabled'} aria-label="Quitar">×</button></li>`).join('')}
        ${fuera.map(k => `<li><span>${esc(V.nombreCriterio(t, k))}</span><button data-od="pone|${k}" aria-label="Agregar">+</button></li>`).join('')}</ul>
        ${regla.orden.indexOf('directo') >= 0 ? `<label class="interruptor">«Resultado entre ellos» solo si empatan dos<input type="checkbox" id="cDesDos" ${regla.soloDos ? 'checked' : ''}></label>` : ''}`;
    }
    return h + `<p class="nota" style="margin-top:-4px">${esc(V.notaPuntos(t))}</p>`;
  }
  function enlazarDesempate(t) {
    const c = t.config, s = $('#cDes');
    if (!s) return;
    s.onchange = async () => {
      const v = s.value;
      if (t.partidos.some(p => p.fase === 'liga' && p.estado === 'finalizado') &&
        !(await confirmar('El torneo ya tiene partidos jugados. Cambiar el desempate puede mover equipos en la tabla. Hazlo solo si así lo dice el reglamento.', 'Cambiar'))) { render(); return; }
      const antes = T.desempateDe(t);
      if (!v) c.desempate = null;
      else if (v === 'propio') c.desempate = antes ? { orden: antes.orden.slice(), soloDos: antes.soloDos } : { orden: fam() === 'baloncesto' ? ['directo', 'dg', 'gf', 'limpio', 'faltas'] : ['dg', 'gf', 'directo', 'limpio', 'faltas'], soloDos: false };
      else c.desempate = { plantilla: v };
      guardar(true); render();
    };
    $$('[data-od]').forEach(b => {
      b.onclick = () => {
        const [q, k] = b.dataset.od.split('|'), o = c.desempate.orden, i = o.indexOf(k);
        if (q === 'pone') o.push(k);
        else if (q === 'quita') o.splice(i, 1);
        else { const j = i + (q === 'sube' ? -1 : 1); o[i] = o[j]; o[j] = k; }
        guardar(true); render();
      };
    });
  }

  const AJ_SEC = [['torneo', 'Torneo'], ['reglas', 'Reglas'], ['publicar', 'Publicar'], ['accesos', 'Administradores'], ['planillas', 'Planillas'], ['app', 'Apariencia y respaldo']];
  let ajSec = 'torneo';
  function vistaAjustes() {
    const t = torneo();
    const c = t.config;
    cabecera('Ajustes', t.nombre);
    const num = (id, et, v, min, max) => `<label class="campo">${et}<input id="${id}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${v}"></label>`;
    const otros = db.torneos.filter(x => x.id !== t.id);
    const f = fam();
    const campos = DP.camposDe(t.deporte);
    const calHecho = t.partidos.length > 0 || !!t.llave;
    const pf = db.perfil || {};
    $view.innerHTML = `
      <div class="aj-tabs" role="tablist" aria-label="Secciones de Ajustes">${AJ_SEC.map(([k, n]) => `<button class="chip" role="tab" data-aj="${k}">${n}</button>`).join('')}</div>
      <button class="tarjeta perfil-mini" id="miPerfil" data-sec="torneo">${avatar(pf.nombre, pf.foto)}<div class="fa-txt"><b>${esc(pf.nombre || 'Mi perfil')}</b><span>${esc([pf.institucion, pf.municipio].filter(Boolean).join(' · ') || 'Organizador')}${pf.pendiente ? ' · sin enviar' : ''}</span></div><span class="nota" style="margin:0">Editar</span></button>
      <div class="tarjeta" data-sec="torneo"><h2>Torneo</h2>
        <label class="campo">Nombre<input id="cNom" maxlength="60" value="${esc(t.nombre)}"></label>
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">${DP.icono(t.deporte, 22)}<b>${esc(DP.deporte(t.deporte).nombre)}</b></div>
        <div class="paso-t">Formato ${calHecho ? '(ya hay calendario: rehazlo en Partidos para cambiarlo)' : ''}</div>
        <div class="chips">${(f === 'ajedrez' ? [['suizo', 'Sistema suizo'], ['liga', 'Todos contra todos'], ['eliminacion', 'Eliminación directa']] : [['liga', 'Todos contra todos'], ['grupos', 'Grupos + eliminación'], ['eliminacion', 'Eliminación directa']]).map(([k, n]) => `<button class="chip ${c.formato === k ? 'on' : ''}" data-fmt="${k}" ${calHecho ? 'disabled' : ''}>${n}</button>`).join('')}</div>
        ${c.formato !== 'eliminacion' && c.formato !== 'suizo' ? `<label class="interruptor">Ida y vuelta<input type="checkbox" id="cIda" ${c.vueltas === 2 ? 'checked' : ''} ${calHecho ? 'disabled' : ''}></label>` : ''}
        ${c.formato === 'liga' ? num('cCla', 'Pasan a la fase final (0 = sin fase final; 2, 4, 8 o 16)', c.clasifican, 0, 16) : ''}
        ${c.formato === 'grupos' ? `<div class="dos">${num('cGru', 'Número de grupos', c.grupos, 2, 8)}${num('cPas', 'Pasan por grupo (1, 2 o 4)', c.pasanPorGrupo, 1, 4)}</div>` : ''}
        ${c.formato === 'suizo' ? '' : `<label class="interruptor">Partido por el tercer puesto<input type="checkbox" id="cTer" ${c.tercerPuesto ? 'checked' : ''}></label>`}
      </div>
      <div class="tarjeta" data-sec="torneo"><h2>Canchas</h2>
        <label class="campo">Una por línea<textarea id="cCanchas" rows="3" maxlength="600" placeholder="Coliseo principal&#10;Cancha 2">${esc((c.canchas || []).join('\n'))}</textarea></label>
        ${num('cBloque', 'Minutos que ocupa un partido (0 = calcular: ' + T.duracionPartido(Object.assign({}, t, { config: Object.assign({}, c, { minutosBloque: 0 }) })) + ')', c.minutosBloque || 0, 0, 300)}
        <p class="nota" style="margin-top:-4px">Con dos o más, al programar una jornada los partidos se reparten entre todas. Pitazo te avisa si una cancha o un equipo quedan con dos partidos a la vez.</p>
      </div>
      <div class="tarjeta" data-sec="reglas"><h2>Reglas</h2>
        <p class="nota" style="margin:0 0 10px">${esc(DP.deporte(t.deporte).reglas)}</p>
        ${DP.deporte(t.deporte).tipico ? '<p class="nota" style="color:var(--naranja)">Las duraciones de este deporte son valores típicos: ajústalas al reglamento de tu torneo.</p>' : ''}
        ${campos.map(([k, et, mi, ma]) => num('cf_' + k, et, c[k], mi, ma)).join('')}
        ${f === 'goles' ? `<label class="interruptor">Prórroga en la fase final (si hay empate)<input type="checkbox" id="cPro" ${c.prorroga ? 'checked' : ''}></label>
          <label class="interruptor">Reloj en cuenta regresiva (tiempo efectivo)<input type="checkbox" id="cDesc" ${c.relojDescendente ? 'checked' : ''}></label>
          <div class="dos">${num('cPg', 'Puntos por ganar', c.puntos.g, 1, 5)}${num('cPe', 'Puntos por empatar', c.puntos.e, 0, 3)}</div>` : ''}
        ${f === 'baloncesto' || f === 'tejo' || (f === 'voleibol' && t.deporte !== 'voleibol') ? `<div class="dos">${num('cPg', 'Puntos por ganar', c.puntos.g, 1, 5)}${num('cPp', 'Puntos por perder', c.puntos.p, 0, 3)}</div>` : ''}
        ${c.marcaSets === 'juegos' ? `<label class="campo">Cuando el juego va 40-40<select id="cDeuce">${[['estrella', 'Star Point: dos ventajas y punto decisivo'], ['oro', 'Punto de oro: decide el siguiente punto'], ['ventaja', 'Ventaja: hasta ganar por dos']].map(([k, n]) => `<option value="${k}" ${k === (c.puntoEstrella ? 'estrella' : c.puntoOro !== false ? 'oro' : 'ventaja') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="interruptor">Tercer set como súper tie-break a 10<input type="checkbox" id="cStb" ${c.superTiebreak ? 'checked' : ''}></label>` : ''}
        ${f === 'goles' ? `<div class="dos">${num('cAma', 'Amarillas = 1 fecha (0 = no)', c.amarillasSuspension, 0, 10)}${num('cRoj', 'Fechas por doble amarilla', c.fechasRoja, 0, 5)}</div>
          ${num('cRojD', 'Fechas por roja directa', c.fechasRojaDirecta, 0, 10)}
          <p class="nota">Si la roja es por agresión, márcalo al sacarla: el jugador queda fuera del torneo.</p>
          ${c.formato !== 'eliminacion' ? `<label class="interruptor">Borrar las amarillas acumuladas al empezar la fase final<input type="checkbox" id="cBorA" ${c.borrarAmarillas !== false ? 'checked' : ''}></label>` : ''}
          <label class="interruptor">Usar tarjeta azul (sale y lo reemplaza otro)<input type="checkbox" id="cAzul" ${c.tarjetaAzul ? 'checked' : ''}></label>
          ${c.tarjetaAzul ? num('cAzS', 'Azules = 1 fecha (0 = no)', c.azulesSuspension, 0, 10) : ''}` : ''}
        ${t.deporte === 'badminton' ? `<div class="chips" style="margin-bottom:10px">${[[15, 21, '3 × 15 (BWF 2027)'], [21, 30, '3 × 21 (anterior)']].map(([n, tope, x]) => `<button class="chip ${c.puntosSet === n && c.tope === tope ? 'on' : ''}" data-bad="${n}|${tope}">${x}</button>`).join('')}</div>` : ''}
        ${(f === 'goles' || f === 'baloncesto') && c.formato !== 'eliminacion' ? htmlDesempate(t) : ''}
        ${c.jugadoresCancha !== undefined && DP.etiquetas(t).modo === 'equipo' && f !== 'tejo' && f !== 'ajedrez' ? `<div class="paso-t" style="margin-top:10px">Alineaciones y cambios</div>
          ${num('cTit', 'Titulares por equipo (0 = no se piden)', c.jugadoresCancha, 0, 11)}
          ${f === 'goles' ? `<label class="interruptor">Registrar los cambios en el partido<input type="checkbox" id="cUsaC" ${c.usarCambios ? 'checked' : ''}></label>
          ${c.usarCambios ? num('cMaxC', 'Cambios por equipo (0 = sin límite)', c.maxCambios, 0, 20) + `<label class="interruptor">Quien sale puede volver a entrar<input type="checkbox" id="cRein" ${c.reingreso !== false ? 'checked' : ''}></label>` : ''}` : ''}` : ''}
        ${DP.etiquetas(t).modo === 'equipo' ? `</div><div class="tarjeta" data-sec="planillas"><h2>Planilla oficial</h2>
          <label class="campo">Categoría<input id="cCat" maxlength="40" value="${esc(c.categoria || '')}" placeholder="Ej.: Libre, Sub-17, Veteranos"></label>
          <label class="campo">Rama<select id="cRama"><option value="">Sin indicar</option>${['M', 'F', 'Mixto'].map(r => `<option value="${r}" ${c.rama === r ? 'selected' : ''}>${r === 'M' ? 'Masculina' : r === 'F' ? 'Femenina' : 'Mixta'}</option>`).join('')}</select></label>
          <div class="fila-btns" style="margin-bottom:8px"><button class="btn suave" id="cBanner">${ICO.foto} ${t.medios && t.medios.banner ? 'Cambiar banner' : 'Banner del encabezado'}</button>${t.medios && t.medios.banner ? '<button class="btn claro" id="cBannerQ">Quitar banner</button>' : ''}</div>
          <p class="nota" style="margin-top:-4px">El banner es la franja de arriba de la planilla (con logos y nombre del torneo). Sin banner, sale el nombre del torneo.</p>
          <label class="campo">Cierre de inscripciones (opcional)<input type="date" id="cCierre" value="${esc(c.cierreInscripcion || '')}"></label><p class="nota" style="margin-top:-4px">Después de esa fecha los delegados ya no pueden pedir jugadores nuevos; sí correcciones.</p>` : ''}
      </div>
      <div class="tarjeta" data-sec="planillas"><h2>Leer planillas con Gemini</h2>
        <p class="nota" style="margin:0 0 10px">Para leer la letra de una foto se usa Gemini de Google con tu propia clave (es gratuita, con un límite de uso diario). La foto se envía a Google solo cuando tú lo pides.</p>
        <label class="campo">Clave de API de Gemini<input id="gKey" type="password" autocomplete="off" value="${esc(db.gemini)}" placeholder="Pega aquí tu clave"></label>
        <div class="fila-btns"><button class="btn" id="gProbar">Probar clave</button><a class="btn suave" href="https://aistudio.google.com/apikey" rel="noopener">Obtener clave</a></div>
        <p class="nota" id="gEstado">${db.modelo ? 'Modelo: ' + esc(db.modelo) : ''}</p>
      </div>
      <div class="tarjeta" data-sec="publicar"><h2>Monitor en vivo</h2>
        ${t.monitor && t.monitor.activo ? `
        <p class="nota" style="margin:0 0 8px">${c.publico ? 'Cualquier persona' : 'Cualquiera con el código'} ve los partidos en vivo, el calendario, las tablas y los equipos, en la página web o en la app Pitazo Monitor. Solo el organizador y sus administradores pueden cambiar los datos.</p>
        <div class="fila-admin" id="visib"><div class="fa-txt"><b>${c.publico ? 'Público' : 'Solo con código'}</b><span>${c.publico ? 'Sale en la lista · ' + esc(c.municipio || '') : 'No aparece en la lista de torneos'}</span></div>${t.monitor.admin ? '' : '<button class="btn suave" id="cVisib">Cambiar</button>'}</div>
        <div class="codigo-monitor">${esc(t.monitor.codigo)}</div>
        <p class="nota" style="text-align:center;margin:4px 0 10px;word-break:break-all">${esc(enlaceMonitor(t))}</p>
        <div class="fila-btns"><button class="btn naranja" id="monShare">${ICO.compartir} Compartir</button><button class="btn suave" id="monYa">Publicar ahora</button></div>
        <p class="nota" id="pubEstado"></p>
        <label class="chk"><input type="checkbox" id="cFotos" ${c.fotosMonitor !== false ? 'checked' : ''}><span><b>Mostrar fotos de jugadores</b><small>${c.publico ? 'Cualquier persona' : 'Cualquiera con el código'} las ve. Para jugadores menores de edad, ten la autorización de sus acudientes; si no la tienes, desactívalo.</small></span></label>
        ${t.monitor.admin ? '' : '<button class="btn claro ancho" id="monOff" style="margin-top:8px">Dejar de publicar</button>'}` : `
        <p class="nota" style="margin:0 0 10px">Publica el torneo para que jugadores, profesores y familias lo sigan desde su celular: partidos jugada a jugada, calendario, tablas y equipos. Necesita internet en este celular mientras registras los partidos.</p>
        <button class="btn naranja ancho" id="monOn">Publicar este torneo</button>`}
      </div>
      <div class="tarjeta" data-sec="publicar"><h2>Transmisión en vivo</h2>
        ${t.transmision ? `<div class="fila-admin"><span class="avatar ini" style="background:${Envivo.PLATAFORMAS[t.transmision.plataforma] ? Envivo.PLATAFORMAS[t.transmision.plataforma].color : 'var(--campo)'}">${ICO.vivo}</span><div class="fa-txt"><b>${esc(Envivo.nombre(t.transmision.plataforma))}</b><span>${esc(t.transmision.url)}</span></div></div>` : ''}
        <p class="nota" style="margin:6px 0 10px">Pega el link de la transmisión del torneo (YouTube, Facebook, TikTok o Instagram) y se verá en el monitor. Cada partido también puede tener la suya: ábrelo y toca ${ICO.vivo.replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')}.</p>
        <button class="btn ${t.transmision ? 'suave' : 'naranja'} ancho" id="trTorneo">${ICO.vivo} ${t.transmision ? 'Cambiar o quitar el link' : 'Agregar transmisión'}</button></div>
      ${t.monitor && t.monitor.admin ? `<div class="tarjeta ${t.monitor.revocado ? 'borde-edit' : ''}" data-sec="accesos"><h2>Administrado desde aquí</h2>
        <p class="nota" style="margin:0 0 10px">Abriste este torneo con tu código personal ${esc(t.monitor.claveVista || '')}. Ves y editas el mismo contenido que el organizador; los cambios se sincronizan solos cada pocos segundos.</p>
        ${t.monitor.revocado ? '<p class="nota" style="color:var(--rojo)"><b>El organizador te quitó el acceso o cambió tu código.</b> Pídele uno nuevo para seguir editando.</p><button class="btn naranja ancho" id="admReabrir" style="margin-bottom:8px">Escribir el código nuevo</button>' : `<div class="sub-t">Administradores</div><div id="listaAdmins">${htmlAdmins(t)}</div>`}
        <button class="btn claro ancho" id="admSalir" style="margin-top:10px">Quitar de este dispositivo</button></div>` : `<div class="tarjeta" data-sec="accesos"><h2>Administradores</h2>
        <p class="nota" style="margin:0 0 10px">Cada administrador recibe su propio código para abrir este mismo torneo desde internet o desde Pitazo en otro celular. Todos ven y editan el mismo contenido, y puedes quitarle el acceso a uno sin afectar a los demás.</p>
        ${t.monitor && t.monitor.activo ? `<div id="listaAdmins">${htmlAdmins(t)}</div>` : ''}
        <button class="btn naranja ancho" id="admNuevo" style="margin-top:10px">${ICO.mas} Agregar administrador</button></div>`}
      ${linksActivos(t).length ? `<div class="tarjeta" data-sec="accesos"><h2>Links activos</h2>${linksActivos(t).map(l => `<div class="fila-link"><div style="flex:1"><b>${l.tipo === 'arbitro' || l.tipo === 'consulta' ? (l.tipo === 'consulta' ? 'Libreta del árbitro' : 'Planillar') + (l.nombre ? ': ' + esc(l.nombre) : '') : l.tipo === 'delegado' ? esc(l.nombre) + ': ' + esc(nombreEq(l.equipo)) : 'Inscripción: ' + esc(nombreEq(l.equipo))}</b><div class="nota" style="margin:0">${l.tipo === 'arbitro' || l.tipo === 'consulta' ? (l.partidos || []).length + ' partido' + ((l.partidos || []).length === 1 ? '' : 's') + ' · ' : ''}vence ${esc(venceTxt(l))}</div></div><button class="mini" data-lks="${esc(l.token)}" aria-label="Compartir">${ICO.compartir}</button><button class="mini" data-lkq="${esc(l.token)}" aria-label="Desactivar">${ICO.borrar}</button></div>`).join('')}</div>` : ''}
      <div class="tarjeta" data-sec="app"><h2>Apariencia</h2>
        <div class="chips">${Tema.OPCIONES.map(([k, n]) => `<button class="chip ${Tema.leer() === k ? 'on' : ''}" data-tema-op="${k}">${n}</button>`).join('')}</div>
        <p class="nota">El tema claro se lee mejor al sol. Solo cambia en este dispositivo.</p></div>
      <div class="tarjeta" data-sec="app"><h2>Respaldo</h2>
        <p class="nota" style="margin:0 0 10px">Guarda una copia del torneo (por WhatsApp, Drive o correo) para no perderlo si cambias de celular.</p>
        <div class="fila-btns"><button class="btn" id="exp">Exportar</button><button class="btn suave" id="imp">Importar</button></div>
      </div>
      <div class="tarjeta" data-sec="app"><h2>Excel</h2>
        <p class="nota" style="margin:0 0 10px">Posiciones, partidos, jugadores y jugadas en un archivo .xlsx. No lleva celulares, correos ni fotos.</p>
        <button class="btn ancho" id="expXls">${ICO.compartir} Exportar a Excel</button>
      </div>
      <div class="tarjeta" data-sec="torneo"><h2>Torneos</h2>
        ${otros.map(o => `<button class="eq-fila" data-t="${esc(o.id)}" style="margin-bottom:8px">${DP.icono(o.deporte, 26)}<div class="nom"><b>${esc(o.nombre)}</b><span>${esc(DP.deporte(o.deporte).nombre)} · ${o.equipos.length} ${DP.etiquetas(o).varios}</span></div>${ICO.chev}</button>`).join('')}
        <div class="fila-btns"><button class="btn suave" id="nuevoT">${ICO.mas} Nuevo torneo</button>${t.monitor && t.monitor.admin ? '' : `<button class="btn rojo" id="delT">${ICO.borrar} Borrar este</button>`}</div>
        <button class="btn suave ancho" id="verHist" style="margin-top:8px">Historial de torneos</button>
        <button class="btn suave ancho" id="abrirAdm" style="margin-top:8px">${ICO.llave} Abrir con código de administrador</button>
      </div>
      <p class="nota" style="text-align:center">Pitazo · ${t.monitor && t.monitor.activo ? 'este torneo se sincroniza con el servidor de Pitazo.' : 'tus datos se guardan solo en este celular.'}<br><a href="https://benkosb.github.io/pitazo-monitor/privacidad.html" target="_blank" rel="noopener noreferrer">Política de privacidad</a></p>`;

    const verSec = (k) => {
      ajSec = AJ_SEC.some(x => x[0] === k) ? k : 'torneo';
      $$('[data-sec]').forEach(x => x.classList.toggle('aj-oculto', x.dataset.sec !== ajSec));
      $$('[data-aj]').forEach(x => { const si = x.dataset.aj === ajSec; x.classList.toggle('on', si); x.setAttribute('aria-selected', si); });
    };
    verSec(ajSec);
    $$('[data-aj]').forEach(b => { b.onclick = () => { verSec(b.dataset.aj); $view.scrollTop = 0; b.scrollIntoView({ block: 'nearest', inline: 'center' }); }; });
    $$('[data-tema-op]').forEach(b => { b.onclick = () => { Tema.fijar(b.dataset.temaOp); $$('[data-tema-op]').forEach(x => x.classList.toggle('on', x === b)); }; });

    const entero = (id, min, max, def) => { const v = parseInt($('#' + id).value, 10); return isNaN(v) ? def : Math.max(min, Math.min(max, v)); };
    const aplicar = () => {
      t.nombre = $('#cNom').value.trim() || t.nombre;
      for (const [k, , mi, ma] of campos) if ($('#cf_' + k)) c[k] = entero('cf_' + k, mi, ma, c[k]);
      if ($('#cIda')) c.vueltas = $('#cIda').checked ? 2 : 1;
      if ($('#cCla')) { const v = entero('cCla', 0, 16, 4); c.clasifican = v < 2 ? 0 : [2, 4, 8, 16].reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, 2); }
      if ($('#cGru')) c.grupos = entero('cGru', 2, 8, 2);
      if ($('#cPas')) { const v = entero('cPas', 1, 4, 2); c.pasanPorGrupo = v === 3 ? 2 : v; }
      if ($('#cCanchas')) c.canchas = [...new Set($('#cCanchas').value.split('\n').map(x => x.trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean))].slice(0, 12);
      if ($('#cBloque')) c.minutosBloque = entero('cBloque', 0, 300, 0);
      if ($('#cTit')) c.jugadoresCancha = entero('cTit', 0, 11, c.jugadoresCancha);
      if ($('#cUsaC')) c.usarCambios = $('#cUsaC').checked;
      if ($('#cMaxC')) c.maxCambios = entero('cMaxC', 0, 20, 0);
      if ($('#cRein')) c.reingreso = $('#cRein').checked;
      if ($('#cAma')) c.amarillasSuspension = entero('cAma', 0, 10, 3);
      if ($('#cCat')) { const v = $('#cCat').value.trim().slice(0, 40); if (v) c.categoria = v; else delete c.categoria; }
      if ($('#cRama')) { const v = $('#cRama').value; if (v) c.rama = v; else delete c.rama; }
      if ($('#cCierre')) { const v = $('#cCierre').value; if (/^\d{4}-\d{2}-\d{2}$/.test(v)) c.cierreInscripcion = v; else delete c.cierreInscripcion; }
      if ($('#cRojD')) c.fechasRojaDirecta = entero('cRojD', 0, 10, 2);
      if ($('#cBorA')) c.borrarAmarillas = $('#cBorA').checked;
      if ($('#cRoj')) c.fechasRoja = entero('cRoj', 0, 5, 1);
      if ($('#cPg')) c.puntos.g = entero('cPg', 1, 5, c.puntos.g);
      if ($('#cPe')) c.puntos.e = entero('cPe', 0, 3, c.puntos.e);
      if ($('#cPp')) c.puntos.p = entero('cPp', 0, 3, c.puntos.p);
      if (f === 'voleibol' && t.deporte !== 'voleibol') { c.puntos.g5 = c.puntos.g; c.puntos.p5 = c.puntos.p; }
      if ($('#cDeuce')) { const v = $('#cDeuce').value; c.puntoEstrella = v === 'estrella'; c.puntoOro = v === 'oro'; }
      if ($('#cAzul')) c.tarjetaAzul = $('#cAzul').checked;
      if ($('#cAzS')) c.azulesSuspension = entero('cAzS', 0, 10, 2);
      if ($('#cDesDos') && c.desempate && !c.desempate.plantilla) c.desempate.soloDos = $('#cDesDos').checked;
      if ($('#cStb')) c.superTiebreak = $('#cStb').checked;
      if ($('#cPro')) c.prorroga = $('#cPro').checked;
      if ($('#cDesc')) c.relojDescendente = $('#cDesc').checked;
      if ($('#cTer')) c.tercerPuesto = $('#cTer').checked;
      if ($('#cFotos')) c.fotosMonitor = $('#cFotos').checked;
      $sub.textContent = t.nombre; guardar();
    };
    $$('#view input:not(#gKey)').forEach(i => { i.onchange = () => { aplicar(); if (i.id === 'cCla' || i.id === 'cPas' || i.id === 'cGru' || i.id === 'cAzul' || i.id === 'cUsaC') render(); }; });
    $$('[data-fmt]').forEach(b => { b.onclick = () => { aplicar(); c.formato = b.dataset.fmt; guardar(); render(); }; });
    $('#gKey').onchange = () => { db.gemini = $('#gKey').value.trim(); db.modelo = ''; guardar(); };
    if ($('#cRama')) $('#cRama').onchange = aplicar;
    $('#cCanchas').onchange = aplicar;
    if ($('#cDeuce')) $('#cDeuce').onchange = aplicar;
    $$('[data-bad]').forEach(b => { b.onclick = () => { aplicar(); const [n, tope] = b.dataset.bad.split('|').map(Number); c.puntosSet = n; c.puntosDecisivo = n; c.tope = tope; guardar(); render(); }; });
    enlazarDesempate(t);
    if ($('#cBanner')) $('#cBanner').onclick = async () => {
      try {
        const src = await obtenerImagen('Banner de la planilla'); if (!src) return;
        t.medios = t.medios || {}; t.medios.banner = await redimensionar(src, 1600, false);
        guardar(false, true); toast('Banner guardado en este celular.'); render();
      } catch (e) { toast(e.message); }
    };
    if ($('#cBannerQ')) $('#cBannerQ').onclick = () => { delete t.medios.banner; guardar(false, true); render(); };
    $('#gProbar').onclick = async () => {
      db.gemini = $('#gKey').value.trim(); guardar();
      const est = $('#gEstado');
      if (!db.gemini) { est.textContent = 'Primero pega la clave.'; return; }
      est.textContent = 'Probando…';
      try {
        const ms = await PL.modelosDisponibles(db.gemini);
        db.modelo = ms[0]; guardar();
        est.textContent = '✓ Clave válida. Se usará ' + ms[0] + '.';
      } catch (err) { est.textContent = '✗ ' + err.message; }
    };
    $('#exp').onclick = exportar;
    $('#expXls').onclick = exportarExcel;
    $('#verHist').onclick = () => abrir({ tipo: 'historial' });
    pintarEstadoPub();
    if ($('#monOn')) $('#monOn').onclick = () => hojaVisibilidad(true);
    if ($('#cVisib')) $('#cVisib').onclick = () => hojaVisibilidad(false);
    if ($('#monShare')) $('#monShare').onclick = () => compartirMonitor(t);
    if ($('#monYa')) $('#monYa').onclick = () => { $('#pubEstado').textContent = 'Enviando…'; publicarAhora(); };
    if ($('#monOff')) $('#monOff').onclick = async () => {
      if (!(await confirmar('El monitor dejará de mostrar este torneo y el código ' + t.monitor.codigo + ' ya no funcionará. Tus datos en este celular no se borran.', 'Dejar de publicar', true))) return;
      try { await Nube.borrar(t.monitor.codigo, t.monitor.secreto); } catch (e) { toast('No se pudo borrar del servidor: ' + e.message); return; }
      t.monitor = null; estadoPub.ok = null; guardar(true, true); render();
      toast('El torneo ya no se publica.');
    };
    $('#imp').onclick = () => $('#respaldo').click();
    $$('[data-lks]').forEach(b => { b.onclick = () => { const l = linksActivos(t).find(x => x.token === b.dataset.lks); if (!l) return; if (l.tipo === 'arbitro' || l.tipo === 'consulta') compartirTexto(l.tipo === 'consulta' ? 'Libreta del árbitro' : 'Link para planillar', textoLinkArbitro(t, l)); else { const e = equipo(l.equipo); if (e) { if (l.tipo === 'delegado') compartirTexto('Link del delegado de ' + e.nombre, textoLinkDelegado(t, e, l)); else hojaLinkInscripcion(e); } } }; });
    $$('[data-lkq]').forEach(b => { b.onclick = async () => { const l = linksActivos(t).find(x => x.token === b.dataset.lkq); if (!l) return; if (await confirmar('El link dejará de funcionar.', 'Desactivar', true) && await quitarLink(t, l)) { render(); toast('Link desactivado.'); } }; });
    $('#nuevoT').onclick = () => abrir({ tipo: 'nuevo' });
    $$('[data-t]').forEach(b => { b.onclick = () => { db.actual = b.dataset.t; guardar(); programarSinc(500); ir('inicio'); }; });
    $('#abrirAdm').onclick = () => hojaAbrirAdmin('');
    $('#trTorneo').onclick = () => hojaTransmision(null);
    if ($('#admNuevo')) $('#admNuevo').onclick = async () => { if (await asegurarMonitor(t, 'agregar administradores')) hojaNuevoAdmin(t); };
    enlazarAdmins(t);
    if (t.monitor && t.monitor.activo && !t.monitor.revocado && (!t.monitor.equipoAdminHora || Date.now() - t.monitor.equipoAdminHora > 15000)) cargarAdmins(t);
    $('#miPerfil').onclick = () => abrir({ tipo: 'perfil' });
    if ($('#admSalir')) $('#admSalir').onclick = async () => {
      if (!(await confirmar('El torneo se quita solo de este dispositivo. En el servidor y en los demás dispositivos sigue igual.', 'Quitar de aquí', true))) return;
      db.torneos = db.torneos.filter(x => x.id !== t.id);
      db.actual = db.torneos.length ? db.torneos[0].id : null;
      guardar(true, true); ir('inicio');
    };
    if ($('#admReabrir')) $('#admReabrir').onclick = () => hojaAbrirAdmin(t.monitor.codigo);
    if ($('#delT')) $('#delT').onclick = async () => {
      if (await confirmar(`Se borrará «${t.nombre}» con todos sus equipos y partidos. Haz un respaldo antes si lo quieres conservar.`, 'Borrar torneo', true)) {
        db.torneos = db.torneos.filter(x => x.id !== t.id);
        db.actual = db.torneos.length ? db.torneos[0].id : null;
        guardar(true); ir('inicio');
      }
    };
  }

  // Pregunta si el respaldo lleva las claves del monitor. Sin ellas, quien tenga el archivo no
  // puede editar el torneo publicado; al importarlo se publica con un código nuevo.
  function preguntarClaves(t) {
    return new Promise((res) => {
      let r = null;
      abrirHoja(`<h3>Claves del monitor</h3><p>Este torneo está publicado en el monitor. Con la clave, cualquiera que tenga el respaldo puede editar el torneo publicado.</p>
        <p class="nota">Sin la clave, el respaldo guarda todo lo demás. Si lo importas en otro teléfono, el torneo sale en el monitor con un código nuevo.</p>
        <div class="fila-btns"><button class="btn claro" data-con>Con la clave</button><button class="btn" data-sin>Sin la clave</button></div>`,
        (p) => {
          p.querySelector('[data-sin]').onclick = () => { r = false; cerrarHoja(); };
          p.querySelector('[data-con]').onclick = () => { r = true; cerrarHoja(); };
        }, () => res(r));
    });
  }

  async function exportar() {
    let t = torneo();
    if (t.monitor && t.monitor.secreto) {
      const con = await preguntarClaves(t);
      if (con === null) return;
      if (!con) { t = JSON.parse(JSON.stringify(t)); delete t.monitor; delete t.links; }
    }
    const datos = JSON.stringify({ app: 'pitazo', version: 1, exportado: new Date().toISOString(), torneo: t });
    const nombre = 'pitazo-' + t.nombre.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) + '-' + new Date().toISOString().slice(0, 10) + '.json';
    try {
      if (Share && FS) {
        const w = await FS.writeFile({ path: nombre, data: datos, directory: 'CACHE', encoding: 'utf8' });
        await Share.share({ title: 'Respaldo de ' + t.nombre, files: [w.uri], dialogTitle: 'Guardar respaldo' });
      } else {
        const blob = new Blob([datos], { type: 'application/json' });
        if (!(await compartirArchivoWeb(blob, nombre, 'application/json', 'Respaldo de ' + t.nombre))) descargar(URL.createObjectURL(blob), nombre);
      }
    } catch (err) { if (!/cancel|abort/i.test(String(err && (err.message || err.name)))) toast('No se pudo exportar: ' + (err && err.message)); }
  }

  // Excel con posiciones, partidos, jugadores y jugadas. No lleva celulares, correos ni fotos.
  async function exportarExcel() {
    const t = torneo();
    if (!t.partidos.length) { toast('Primero genera el calendario: aún no hay nada que exportar.'); return; }
    let bytes;
    try { bytes = Excel.libro(Excel.hojasTorneo(t, V.nombreFase)); } catch (e) { toast('No se pudo armar el Excel.'); return; }
    const nombre = 'pitazo-' + (t.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'torneo') + '-' + new Date().toISOString().slice(0, 10) + '.xlsx';
    await compartirArchivo(bytes, nombre, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Datos de ' + t.nombre);
  }

  // ---------- Historial entre torneos ----------
  let histDep = null;
  function vistaHistorial() {
    const deps = DP.ORDEN.filter(d => db.torneos.some(t => t.deporte === d));
    const act = torneo();
    if (deps.indexOf(histDep) < 0) histDep = act ? act.deporte : deps[0];
    cabecera('Historial', 'Torneos guardados aquí');
    const r = Historial.resumen(db.torneos, histDep), m = r.metrica;
    const tor = (id) => db.torneos.find(t => t.id === id);
    const nom = (t, id) => { const e = t.equipos.find(x => x.id === id); return e ? e.nombre : ''; };
    const esc1 = (ref, tam) => { const t = tor(ref.t), e = t && t.equipos.find(x => x.id === ref.eq); return e ? ES.html(e, tam) : ''; };
    const E = DP.etiquetas(tor(r.torneos[0].id));
    const fila = (pos, ref, nombre, sub, vals) => `<tr><td class="pos">${pos}</td><td class="izq"><div class="eqc">${esc1(ref, 22)}<span>${esc(nombre)}${sub ? `<small class="nota" style="display:block;margin:0">${esc(sub)}</small>` : ''}</span></div></td>${vals.map((v, i) => `<td${i === vals.length - 1 ? ' class="pts"' : ''}>${v}</td>`).join('')}</tr>`;
    let h = deps.length > 1 ? `<div class="subtabs">${deps.map(d => `<button class="chip ${d === histDep ? 'on' : ''}" data-hd="${d}">${esc(DP.deporte(d).nombre)}</button>`).join('')}</div>` : '';
    h += r.torneos.map(x => {
      const t = tor(x.id), anio = x.fecha ? new Date(x.fecha).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }) : '';
      const lin = [];
      if (x.campeon) lin.push(['Campeón', nom(t, x.campeon)]);
      if (x.subcampeon) lin.push(['Subcampeón', nom(t, x.subcampeon)]);
      if (x.mejores) lin.push([x.mejores.titulo, x.mejores.jugadores.slice(0, 3).map(j => j.nombre).join(', ') + (x.mejores.jugadores.length > 3 ? ' y ' + (x.mejores.jugadores.length - 3) + ' más' : '') + ' (' + x.mejores.valor + ')']);
      return `<div class="tarjeta" data-hist="${esc(x.id)}"><div style="display:flex;gap:12px;align-items:center">${x.campeon ? esc1({ t: x.id, eq: x.campeon }, 44) : DP.icono(t.deporte, 36)}
        <div style="flex:1;min-width:0"><b>${esc(x.nombre)}</b><div class="nota" style="margin:0">${esc([anio, x.campeon ? 'Terminado' : x.jugados + ' de ' + x.partidos + ' partidos'].filter(Boolean).join(' · '))}</div></div></div>
        ${lin.length ? `<dl class="hist-dl">${lin.map(l => `<div><dt>${esc(l[0])}</dt><dd>${esc(l[1])}</dd></div>`).join('')}</dl>` : ''}
        <button class="btn suave ancho" data-ht="${esc(x.id)}">Abrir torneo</button></div>`;
    }).join('');
    h += `<div class="seccion">${E.Varios} en todos los torneos</div><div class="tabla-wrap"><table class="t"><thead><tr><th></th><th class="izq">${E.Uno}</th><th>Torneos</th><th>PJ</th><th>PG</th><th>Títulos</th></tr></thead><tbody>${r.equipos.slice(0, 30).map((x, i) => fila(i + 1, x.ref, x.nombre, '', [x.torneos, x.pj, x.pg, x.titulos])).join('')}</tbody></table></div>`;
    if (r.jugadores.length) h += `<div class="seccion">Jugadores en todos los torneos</div><div class="tabla-wrap"><table class="t"><thead><tr><th></th><th class="izq">Jugador</th><th>Torneos</th><th>Figura</th><th>${esc(m[1])}</th></tr></thead><tbody>${r.jugadores.slice(0, 30).map((x, i) => fila(i + 1, x.ref, x.nombre, x.equipos.join(', '), [x.torneos, x.mvp, x.valor])).join('')}</tbody></table></div>`;
    h += '<p class="nota">Se juntan por el nombre: si alguien aparece escrito distinto en dos torneos sale dos veces, y dos personas con el mismo nombre en torneos distintos salen como una. Solo cuenta los torneos guardados en este dispositivo.</p>';
    $view.innerHTML = h;
    $$('[data-hd]').forEach(b => { b.onclick = () => { histDep = b.dataset.hd; render(); }; });
    $$('[data-ht]').forEach(b => { b.onclick = () => { db.actual = b.dataset.ht; histDep = null; guardar(); programarRecoger(500); programarSinc(500); ir('inicio'); }; });
  }

  function validarTorneo(t) {
    if (!t || typeof t !== 'object' || !Array.isArray(t.equipos) || !Array.isArray(t.partidos)) return false;
    if (typeof t.nombre !== 'string') return false;
    for (const e of t.equipos) {
      if (!e || typeof e.id !== 'string' || typeof e.nombre !== 'string' || !Array.isArray(e.jugadores)) return false;
      for (const j of e.jugadores) if (!j || typeof j.id !== 'string' || typeof j.nombre !== 'string') return false;
    }
    for (const p of t.partidos) {
      if (!p || typeof p.id !== 'string' || !Array.isArray(p.eventos) || !p.reloj || typeof p.reloj !== 'object') return false;
      if (V.RANGO[p.fase] === undefined) return false;
      if (['pendiente', 'envivo', 'finalizado'].indexOf(p.estado) < 0) return false;
    }
    return true;
  }

  $('#respaldo').onchange = () => {
    const f = $('#respaldo').files && $('#respaldo').files[0];
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { toast('El archivo es demasiado grande.'); return; }
    const fr = new FileReader();
    fr.onload = async () => {
      let d;
      try { d = Nube.limpiar(JSON.parse(fr.result), false); } catch (e) { toast('El archivo no es un respaldo de Pitazo.'); return; }
      const t = d && d.app === 'pitazo' ? d.torneo : null;
      if (!validarTorneo(t)) { toast('El archivo no es un respaldo válido de Pitazo.'); return; }
      const existe = db.torneos.find(x => x.id === t.id);
      if (existe && !(await confirmar(`Ya tienes «${existe.nombre}». Se reemplazará por la copia del respaldo.`, 'Reemplazar', true))) return;
      t.config = Object.assign(T.configDefecto(), t.config || {});
      Nov.migrar(t);
      // un respaldo sin claves no debe borrar el monitor que este teléfono ya administra
      if (existe && !t.monitor && existe.monitor) { t.monitor = existe.monitor; t.links = existe.links; }
      if (t.monitor) t.monitor.recogido = null; // vuelve a traer solicitudes y novedades
      db.torneos = db.torneos.filter(x => x.id !== t.id).concat([t]);
      db.actual = t.id; guardar(true); ir('inicio');
      toast('Respaldo importado: ' + t.nombre);
    };
    fr.readAsText(f);
    $('#respaldo').value = '';
  };

  // ---------- Arranque ----------
  if (AppP) {
    AppP.addListener('backButton', () => { if (!atras()) AppP.exitApp(); });
    AppP.addListener('pause', () => { guardar(true, true); });
    AppP.addListener('resume', () => { programarPublicacion(true); programarRecoger(500); programarSinc(300); registrarPerfil(); avisarUso(); });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardar(true, true); else if (!LINK) { programarRecoger(500); programarSinc(300); } });
  window.addEventListener('online', () => { programarPublicacion(true); registrarPerfil(); });

  cargar().then(() => {
    if (!db.actual && db.torneos.length) db.actual = db.torneos[0].id;
    // si quedó un partido en vivo, ofrecer volver a él
    const t = torneo();
    const vivo = t && t.partidos.find(p => p.estado === 'envivo');
    if (LINK) { nav.pila = LINK.partidos.length === 1 ? [{ tipo: 'partido', id: LINK.partidos[0] }] : []; render(); return; }
    if (vivo) nav.pila = [{ tipo: 'partido', id: vivo.id }];
    render();
    programarRecoger(1500);
    programarSinc(2000);
    registrarPerfil(); avisarUso(true);
    if (perfilListo()) arranqueAdmin();
  });

  // En la página web de administración: abrir el torneo del enlace (después de identificarse).
  function arranqueAdmin() {
    if (nativo || document.body.dataset.modo !== 'admin') return;
    const c = Nube.normalizarCodigo(location.hash.slice(1));
    const ya = c && db.torneos.find(x => x.monitor && x.monitor.codigo === c);
    if (ya) { db.actual = ya.id; render(); programarSinc(500); } else if (c || !db.torneos.length) hojaAbrirAdmin(c || '');
  }
})();
