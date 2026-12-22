/* Pitazo — página del link de equipo. Sirve para dos cosas:
   · Inscripción (link de 7 días): el delegado escribe la lista de jugadores y la envía.
   · Delegado (link permanente, principal o suplente): ve la nómina con goles, tarjetas y suspensiones,
     los partidos de su equipo y la respuesta del organizador, y pide cambios de nómina.
   En los dos casos nada cambia en el torneo hasta que el organizador lo aprueba. */
(function () {
  'use strict';
  const T = window.Torneo, ES = window.Escudos, D = window.Deportes, N = window.Nube, TJ = window.Tarjeta, V = window.Vistas;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const $view = $('#view'), $toast = $('#toast');
  const token = decodeURIComponent(location.hash.slice(1)).replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
  const BORRADOR = 'pitazo_ins_' + token;
  const IDENTIDAD = 'pitazo_dlg_' + token;
  const ICO_FOTO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>';
  const ICO_BORRAR = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

  // st: { t, e, modo, rol, jugadores, delegado, celular, max, arqueros, expira, ins, base, pest, stats, susp }
  let st = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  let tT = null;
  function toast(m, ms) { $toast.textContent = m; $toast.hidden = false; clearTimeout(tT); tT = setTimeout(() => { $toast.hidden = true; }, ms || 3500); }
  function titulo(s) { return String(s).toLowerCase().replace(/(^|\s)(\S)/g, (a, b, c) => b + c.toUpperCase()); }
  const leerLS = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const escribirLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin espacio: las fotos pesan */ } };
  const borrarLS = (k) => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } };
  const esDelegado = () => st.modo === 'delegado';
  const fechaCorta = (d) => { try { return new Date(d).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
  function cierreVencido() {
    const c = st.t.config.cierreInscripcion;
    return !!(c && /^\d{4}-\d{2}-\d{2}$/.test(c) && new Date(c + 'T23:59:59') < new Date());
  }

  function guardarBorrador() { escribirLS(BORRADOR, { base: st.base, jugadores: st.jugadores, delegado: st.delegado }); }

  function error(msg) {
    $('#subtitle').textContent = '';
    $view.innerHTML = `<div class="tarjeta"><h2>No se pudo abrir</h2><p>${esc(msg)}</p></div>`;
  }

  async function iniciar() {
    if (!token) { error('El link está incompleto.'); return; }
    let r;
    try { r = await N.linkVer(token); } catch (e) { error(e.message); return; }
    if (!r || !r.valido || (r.tipo !== 'inscripcion' && r.tipo !== 'delegado')) {
      error(r && r.motivo === 'vencido' ? 'Este link ya venció. Pide uno nuevo al organizador.' : r && r.motivo === 'revocado' ? 'El organizador desactivó este link.' : 'El link no es válido o el organizador lo cambió por uno nuevo. Pídele el link actual.');
      return;
    }
    const t = r.datos;
    const e = t && Array.isArray(t.equipos) ? t.equipos.find(x => x.id === r.equipo) : null;
    if (!e) { error('No se encontró el equipo en el torneo.'); return; }
    for (const x of t.equipos) {
      if (x.escudo && x.escudo.tipo === 'img' && x.escudo.ref) x.escudo = r.escudos && r.escudos[x.id] ? { tipo: 'img', src: r.escudos[x.id] } : null;
    }
    T.normalizar(t);
    const fotosSrv = r.fotos || {};
    const ins = r.inscripcion;
    const modo = r.tipo;
    // Mientras la solicitud está pendiente se sigue editando esa; ya revisada, se parte de la nómina actual.
    const usarIns = ins && Array.isArray(ins.jugadores) && (modo === 'inscripcion' || !ins.revision);
    let jugadores = usarIns
      ? ins.jugadores.map(j => ({ id: String(j.id), numero: j.numero == null ? null : j.numero, nombre: String(j.nombre || ''), arquero: !!j.arquero,
        foto: (ins.fotos || {})[j.id] || fotosSrv[j.id] || null, fotoNueva: !!(ins.fotos || {})[j.id] }))
      : (e.jugadores || []).map(j => ({ id: j.id, numero: j.numero == null ? null : j.numero, nombre: j.nombre, arquero: !!j.arquero, foto: fotosSrv[j.id] || null, fotoNueva: false }));
    const base = usarIns ? 'ins:' + ins.actualizado : 'v:' + r.version;
    let delegado = ins && ins.delegado ? ins.delegado : '';
    const b = leerLS(BORRADOR);
    if (b && b.base === base && Array.isArray(b.jugadores) && b.jugadores.length) { jugadores = b.jugadores; delegado = b.delegado || delegado; }
    const yo = leerLS(IDENTIDAD) || {};
    st = { t, e, modo, rol: r.nombre || 'Delegado', jugadores, delegado: yo.nombre || delegado, celular: yo.celular || '', acepto: !!yo.acepto,
      max: t.config.maxJugadores || 25, arqueros: D.familia(t) === 'goles', expira: r.expira, ins, base, pest: 'nomina',
      enviado: !!(ins && !ins.revision) };
    calcularEstadisticas();
    pintar();
  }

  // Goles, tarjetas y suspensiones de los jugadores del equipo (solo con partidos terminados).
  function calcularEstadisticas() {
    const { t, e } = st;
    const s = {};
    for (const p of t.partidos) {
      if (p.estado !== 'finalizado' && p.estado !== 'envivo') continue;
      for (const ev of p.eventos) {
        if (!ev.jugador || ev.equipo !== e.id) continue;
        const x = s[ev.jugador] = s[ev.jugador] || { goles: 0, amarillas: 0, azules: 0, rojas: 0, puntos: 0 };
        if (ev.tipo === 'gol') x.goles++;
        else if (ev.tipo === 'amarilla') x.amarillas++;
        else if (ev.tipo === 'azul') x.azules++;
        else if (ev.tipo === 'roja') x.rojas++;
        else if (ev.tipo === 'canasta') x.puntos += ev.valor || 0;
      }
    }
    st.stats = s;
    try { st.susp = T.suspensiones(t); } catch (err) { st.susp = {}; }
  }

  // ---------- Identificación del delegado ----------
  function vistaIdentidad() {
    $view.innerHTML = `
      <div class="tarjeta" style="display:flex;gap:14px;align-items:center">${ES.html(st.e, 64)}<div style="flex:1"><b>${esc(st.rol === 'Suplente' ? 'Delegado suplente' : 'Delegado')} de ${esc(st.e.nombre)}</b>
        <p class="nota" style="margin:2px 0 0">Antes de entrar, dinos quién eres. El organizador verá tu nombre y tu celular en cada solicitud.</p></div></div>
      <div class="tarjeta">
        <label class="campo">Nombre y apellido<input id="dNom" maxlength="60" autocomplete="name" value="${esc(st.delegado)}"></label>
        <label class="campo">Celular o WhatsApp<input id="dCel" inputmode="tel" maxlength="20" autocomplete="tel" value="${esc(st.celular)}" placeholder="300 123 4567"></label>
        <label style="display:flex;gap:10px;align-items:flex-start;margin:6px 0 10px"><input type="checkbox" id="dAcep" ${st.acepto ? 'checked' : ''} style="width:22px;height:22px;flex:none;margin-top:2px">
          <span class="nota" style="margin:0">Autorizo que el organizador del torneo use mi nombre y celular para comunicarse conmigo sobre el equipo (Ley 1581 de 2012).</span></label>
        <p class="nota" id="dEst" style="color:var(--rojo)"></p>
        <button class="btn naranja ancho" id="dOk">Entrar</button></div>`;
    $('#dOk').onclick = () => {
      const nom = $('#dNom').value.trim().replace(/\s+/g, ' '), cel = $('#dCel').value.trim();
      const falta = nom.length < 5 || nom.indexOf(' ') < 0 ? 'Escribe tu nombre y apellido.' : cel.replace(/\D/g, '').length < 7 ? 'Escribe un celular válido.' : !$('#dAcep').checked ? 'Marca la autorización para continuar.' : '';
      if (falta) { $('#dEst').textContent = falta; return; }
      st.delegado = titulo(nom); st.celular = cel; st.acepto = true;
      escribirLS(IDENTIDAD, { nombre: st.delegado, celular: cel, acepto: true });
      pintar();
    };
  }

  // ---------- Panel ----------
  function pintar() {
    const { t, e } = st;
    $('#title').textContent = e.nombre;
    $('#subtitle').textContent = t.nombre + ' · ' + D.deporte(t.deporte).nombre;
    document.title = 'Pitazo · ' + e.nombre;
    if (esDelegado() && !st.acepto) { vistaIdentidad(); return; }
    if (!esDelegado()) { vistaNomina(); return; }
    const pend = st.ins && !st.ins.revision;
    const pest = [['nomina', 'Nómina'], ['partidos', 'Partidos'], ['solicitud', 'Mi solicitud' + (pend ? ' •' : '')]];
    const cab = `<div class="tarjeta" style="display:flex;gap:14px;align-items:center">${ES.html(e, 56)}<div style="flex:1"><b>${esc(st.delegado)}</b>
      <p class="nota" style="margin:2px 0 0">${esc(st.rol === 'Suplente' ? 'Delegado suplente' : 'Delegado')} · <button class="btn-link" id="cambiarYo">no soy yo</button></p></div></div>
      <div class="subtabs envolver">${pest.map(x => `<button class="chip ${x[0] === st.pest ? 'on' : ''}" data-pest="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    if (st.pest === 'partidos') vistaPartidos(cab);
    else if (st.pest === 'solicitud') vistaSolicitud(cab);
    else vistaNomina(cab);
    $$('[data-pest]').forEach(b2 => { b2.onclick = () => { st.pest = b2.dataset.pest; pintar(); window.scrollTo(0, 0); }; });
    if ($('#cambiarYo')) $('#cambiarYo').onclick = () => { borrarLS(IDENTIDAD); st.acepto = false; st.delegado = ''; st.celular = ''; pintar(); };
  }

  function chips(j) {
    if (!esDelegado()) return '';
    const s = st.stats[j.id] || {}, su = st.susp[j.id];
    const x = [];
    if (s.goles) x.push(`⚽ ${s.goles}`);
    if (s.puntos) x.push(`${s.puntos} pts`);
    if (s.amarillas) x.push(`<span class="tj am"></span>${s.amarillas}`);
    if (s.azules) x.push(`<span class="tj az"></span>${s.azules}`);
    if (s.rojas) x.push(`<span class="tj ro"></span>${s.rojas}`);
    if (su && su.pendientes > 0) x.push(`<b class="susp-d">Suspendido ${su.pendientes} fecha${su.pendientes === 1 ? '' : 's'} (${esc(su.motivo)})</b>`);
    else if (su && su.amarillasAcum && st.t.config.amarillasSuspension) x.push(`${su.amarillasAcum}/${st.t.config.amarillasSuspension} amarillas para suspensión`);
    return x.length ? `<div class="chips-j">${x.join(' · ')}</div>` : '';
  }

  function fila(j, i) {
    return `<div class="ins-bloque"><div class="ins-jug" data-i="${i}">
      <button class="mini fotoj" aria-label="Foto de ${esc(j.nombre || 'jugador')}">${j.foto ? `<img src="${esc(j.foto)}" alt="">` : ICO_FOTO}</button>
      <input class="num" inputmode="numeric" maxlength="3" placeholder="#" value="${j.numero == null ? '' : esc(j.numero)}" aria-label="Número">
      <input class="nomj" maxlength="60" placeholder="Nombre y apellido" value="${esc(j.nombre)}" aria-label="Nombre">
      ${st.arqueros ? `<button class="mini arq ${j.arquero ? 'on' : ''}" title="Arquero" aria-label="Arquero">A</button>` : '<span></span>'}
      <button class="mini del" aria-label="Quitar">${ICO_BORRAR}</button></div>${chips(j)}</div>`;
  }

  function vistaNomina(cab) {
    const { e } = st;
    const n = st.jugadores.filter(j => j.nombre.trim()).length;
    const cerrado = cierreVencido();
    const vence = fechaCorta(st.expira);
    const intro = esDelegado()
      ? `Corrige nombres o números, cambia fotos, agrega${cerrado ? '' : ' o retira'} jugadores y toca <b>Enviar solicitud</b>. Nada cambia en el torneo hasta que el organizador lo apruebe.`
      : `Escribe los jugadores con su número${st.arqueros ? ', marca con <b>A</b> a los arqueros' : ''} y, si quieres, toca el círculo para ponerle foto (sale en su tarjeta de jugador). Al final toca <b>Enviar</b>. El link sirve hasta el ${esc(vence)}`;
    $view.innerHTML = (cab || `<div class="tarjeta" style="display:flex;gap:14px;align-items:center">${ES.html(e, 64)}<div style="flex:1"><b>Inscripción del equipo</b><p class="nota" style="margin:2px 0 0">${intro}</p></div></div>`) + `
      ${cab ? `<p class="nota">${intro}</p>` : ''}
      ${st.enviado ? `<div class="tarjeta borde-edit"><b>${esDelegado() ? 'Tienes una solicitud en revisión.' : 'Ya enviaste una inscripción.'}</b> Si la cambias y la envías de nuevo, el organizador verá la versión nueva.</div>` : ''}
      ${cerrado ? `<div class="tarjeta borde-edit">Las inscripciones cerraron el ${esc(new Date(st.t.config.cierreInscripcion + 'T12:00:00').toLocaleDateString('es-CO'))}: ya no se pueden agregar jugadores nuevos, solo corregir los inscritos.</div>` : ''}
      <div class="seccion">Jugadores <span class="cuenta ${n > st.max ? 'mal' : ''}">${n}/${st.max}</span></div>
      <div class="tarjeta"><div id="lista">${st.jugadores.map(fila).join('')}</div>
        ${cerrado ? '' : `<button class="btn suave ancho" id="mas" style="margin-top:10px" ${n >= st.max ? 'disabled' : ''}>+ Agregar jugador</button>`}</div>
      ${st.jugadores.some(j => j.foto && j.fotoNueva) ? `<div class="tarjeta"><label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="autoriza" ${st.autoriza ? 'checked' : ''} style="width:22px;height:22px;flex:none;margin-top:2px">
        <span>Autorizo usar las fotos en este torneo. Si algún jugador es menor de 18 años, soy su padre, madre o acudiente, o tengo la autorización de ellos.</span></label></div>` : ''}
      ${esDelegado() ? '' : `<div class="tarjeta"><label class="campo">Tu nombre (delegado)<input id="deleg" maxlength="60" value="${esc(st.delegado)}" placeholder="Para que el organizador sepa quién envió"></label></div>`}
      <button class="btn verde ancho" id="enviar" style="min-height:56px;font-size:18px">${esDelegado() ? 'Enviar solicitud' : 'Enviar inscripción'}</button>
      <p class="nota">Las fotos solo se usan en este torneo y se ven en el monitor, salvo que el organizador las desactive. El organizador revisa la lista antes de aplicarla.</p>`;
    enlazarNomina();
  }

  function enlazarNomina() {
    const cerrado = cierreVencido();
    const ids = new Set((st.e.jugadores || []).map(j => j.id));
    $$('.ins-jug').forEach(row => {
      const j = st.jugadores[+row.dataset.i];
      row.querySelector('.num').oninput = (ev) => { const v = ev.target.value.replace(/\D/g, ''); ev.target.value = v; j.numero = v === '' ? null : parseInt(v, 10); guardarBorrador(); };
      row.querySelector('.nomj').oninput = (ev) => { j.nombre = ev.target.value; guardarBorrador(); };
      row.querySelector('.nomj').onblur = (ev) => { if (j.nombre.trim()) { j.nombre = titulo(j.nombre.trim()); ev.target.value = j.nombre; guardarBorrador(); } };
      const a = row.querySelector('.arq');
      if (a) a.onclick = () => { j.arquero = !j.arquero; a.classList.toggle('on', j.arquero); guardarBorrador(); };
      row.querySelector('.del').onclick = () => {
        if (cerrado && !ids.has(j.id)) { st.jugadores.splice(+row.dataset.i, 1); guardarBorrador(); pintar(); return; }
        if (j.nombre.trim() && !confirm(esDelegado() && ids.has(j.id) ? '¿Pedir que retiren a ' + j.nombre + ' del equipo?' : '¿Quitar a ' + j.nombre + ' de la lista?')) return;
        st.jugadores.splice(+row.dataset.i, 1); guardarBorrador(); pintar();
      };
      row.querySelector('.fotoj').onclick = () => elegirFoto(j);
    });
    if ($('#mas')) $('#mas').onclick = () => {
      st.jugadores.push({ id: T.uid(), numero: null, nombre: '', arquero: false, foto: null, fotoNueva: false });
      pintar();
      const ins = $$('.nomj'); if (ins.length) ins[ins.length - 1].focus();
    };
    if ($('#deleg')) $('#deleg').oninput = (ev) => { st.delegado = ev.target.value; guardarBorrador(); };
    if ($('#autoriza')) $('#autoriza').onchange = (ev) => { st.autoriza = ev.target.checked; };
    $('#enviar').onclick = enviar;
  }

  function vistaPartidos(cab) {
    const { t, e } = st;
    const ctx = { t, esc, escudo: (id, tam) => ES.html(t.equipos.find(x => x.id === id), tam || 30), nombreEq: (id) => { const x = t.equipos.find(q => q.id === id); return x ? x.nombre : 'Por definir'; } };
    const ps = t.partidos.filter(p => p.local === e.id || p.visita === e.id);
    const prox = ps.filter(p => p.estado !== 'finalizado').sort((a, b) => String(a.fecha || '9').localeCompare(String(b.fecha || '9')) || (a.jornada || 0) - (b.jornada || 0));
    const jug = ps.filter(p => p.estado === 'finalizado').sort((a, b) => (b.fin || 0) - (a.fin || 0));
    const susp = (st.e.jugadores || []).filter(j => st.susp[j.id] && st.susp[j.id].pendientes > 0);
    $view.innerHTML = cab +
      (susp.length ? `<div class="tarjeta borde-edit"><b>No pueden jugar el próximo partido:</b> ${susp.map(j => esc(j.nombre) + ' (' + st.susp[j.id].pendientes + ' fecha' + (st.susp[j.id].pendientes === 1 ? '' : 's') + ')').join(', ')}</div>` : '') +
      `<div class="seccion">Próximos</div>${prox.length ? prox.map(p => V.tarjetaPartido(ctx, p, 'data-p')).join('') : '<p class="nota">No hay partidos programados.</p>'}` +
      `<div class="seccion">Jugados</div>${jug.length ? jug.map(p => V.tarjetaPartido(ctx, p, 'data-p')).join('') : '<p class="nota">Aún no hay resultados.</p>'}`;
  }

  function vistaSolicitud(cab) {
    const ins = st.ins;
    let h = '';
    if (!ins) h = '<div class="tarjeta"><b>No has enviado solicitudes.</b><p class="nota" style="margin:4px 0 0">Para pedir cambios, ve a Nómina, haz los ajustes y toca Enviar solicitud.</p></div>';
    else if (!ins.revision) h = `<div class="tarjeta borde-edit"><b>En revisión</b><p class="nota" style="margin:4px 0 0">Enviada el ${esc(fechaCorta(ins.actualizado))}${ins.delegado ? ' por ' + esc(ins.delegado) : ''}. El organizador todavía no la ha revisado.</p></div>`;
    else {
      const rv = ins.revision;
      const et = { aplicada: ['✅', 'Aprobada'], parcial: ['🟡', 'Aprobada en parte'], rechazada: ['❌', 'No aprobada'] }[rv.estado] || ['•', rv.estado];
      h = `<div class="tarjeta"><div style="font-size:30px">${et[0]}</div><h2 style="margin:4px 0">${et[1]}</h2>
        <p class="nota" style="margin:0 0 6px">Revisada el ${esc(fechaCorta(rv.fecha))}</p>${rv.detalle ? `<p>${esc(rv.detalle)}</p>` : ''}</div>`;
    }
    $view.innerHTML = cab + h + '<button class="btn suave ancho" id="recargar">Actualizar</button>';
    $('#recargar').onclick = () => { $view.innerHTML = '<div class="tarjeta">Cargando…</div>'; const p = st.pest; iniciar().then(() => { if (st) { st.pest = p; pintar(); } }); };
  }

  function elegirFoto(j) {
    const inp = $('#archivo');
    inp.value = '';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      if (f.size > 20 * 1024 * 1024) { toast('La foto es demasiado grande.'); return; }
      const fr = new FileReader();
      fr.onload = async () => {
        try { j.foto = await TJ.recortarFoto(fr.result); j.fotoNueva = true; guardarBorrador(); pintar(); } catch (e) { toast(e.message); }
      };
      fr.readAsDataURL(f);
    };
    inp.click();
  }

  async function enviar() {
    const lista = st.jugadores.filter(j => j.nombre.trim());
    if (!lista.length) { toast('Escribe al menos un jugador.'); return; }
    const nums = lista.filter(j => j.numero != null).map(j => j.numero);
    const rep = nums.filter((n, i) => nums.indexOf(n) !== i);
    if (rep.length && !confirm('El número ' + rep[0] + ' está repetido. ¿Enviar así?')) return;
    if (lista.length > st.max && !confirm(`Son ${lista.length} jugadores y el torneo admite ${st.max}. ¿Enviar así?`)) return;
    const fotosNuevas = lista.some(j => j.foto && j.fotoNueva);
    if (fotosNuevas && !st.autoriza) { toast('Para enviar fotos, marca la casilla de autorización o quita las fotos.', 6000); return; }
    const jugadores = lista.map(j => ({ id: j.id, numero: j.numero, nombre: titulo(j.nombre.trim()).slice(0, 60), arquero: !!j.arquero }));
    const fotos = {};
    for (const j of lista) if (j.foto && j.fotoNueva) fotos[j.id] = j.foto;
    // la autorización se guarda con la solicitud para que el organizador la vea
    if (fotosNuevas) jugadores.forEach(j => { if (fotos[j.id]) j.autorizaFoto = true; });
    const b = $('#enviar'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      await N.inscribir(token, jugadores, fotos, (st.delegado || '').trim(), esDelegado() ? st.celular : null);
      st.enviado = true;
      borrarLS(BORRADOR);
      st.ins = { jugadores, fotos, delegado: st.delegado, actualizado: new Date().toISOString(), revision: null };
      $view.innerHTML = `<div class="tarjeta" style="text-align:center"><div style="font-size:48px">✅</div><h2>${esDelegado() ? '¡Solicitud enviada!' : '¡Inscripción enviada!'}</h2>
        <p>${lista.length} jugadores de <b>${esc(st.e.nombre)}</b>. El organizador revisará los cambios y los aplicará al torneo.${esDelegado() ? ' La respuesta aparecerá en «Mi solicitud».' : ''}</p>
        <button class="btn suave ancho" id="otra">${esDelegado() ? 'Volver al panel' : 'Corregir y volver a enviar'}</button></div>`;
      $('#otra').onclick = () => { if (esDelegado()) st.pest = 'solicitud'; pintar(); };
    } catch (e) {
      toast(e.message === 'demasiados intentos' ? 'Demasiados envíos seguidos. Espera un rato e inténtalo de nuevo.' : e.message, 6000);
      b.disabled = false; b.textContent = esDelegado() ? 'Enviar solicitud' : 'Enviar inscripción';
    }
  }

  iniciar();
})();
