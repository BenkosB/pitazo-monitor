/* Pitazo — inscripción de jugadores por link (la abre el delegado del equipo en su celular). */
(function () {
  'use strict';
  const T = window.Torneo, ES = window.Escudos, D = window.Deportes, N = window.Nube, TJ = window.Tarjeta;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const $view = $('#view'), $toast = $('#toast');
  const token = decodeURIComponent(location.hash.slice(1)).replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
  const BORRADOR = 'pitazo_ins_' + token;
  const ICO_FOTO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>';
  const ICO_BORRAR = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

  let st = null; // { t, e, jugadores: [{id, numero, nombre, arquero, foto, fotoNueva}], delegado, max, arqueros }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  let tT = null;
  function toast(m, ms) { $toast.textContent = m; $toast.hidden = false; clearTimeout(tT); tT = setTimeout(() => { $toast.hidden = true; }, ms || 3500); }
  function titulo(s) { return String(s).toLowerCase().replace(/(^|\s)(\S)/g, (a, b, c) => b + c.toUpperCase()); }

  function guardarBorrador() {
    try { localStorage.setItem(BORRADOR, JSON.stringify({ jugadores: st.jugadores, delegado: st.delegado })); } catch (e) { /* sin espacio: las fotos pesan */ }
  }

  function error(msg) {
    $('#subtitle').textContent = '';
    $view.innerHTML = `<div class="tarjeta"><h2>No se pudo abrir</h2><p>${esc(msg)}</p></div>`;
  }

  async function iniciar() {
    if (!token) { error('El link está incompleto.'); return; }
    let r;
    try { r = await N.linkVer(token); } catch (e) { error(e.message); return; }
    if (!r || !r.valido || r.tipo !== 'inscripcion') {
      error(r && r.motivo === 'vencido' ? 'Este link ya venció. Pide uno nuevo al organizador.' : r && r.motivo === 'revocado' ? 'El organizador desactivó este link.' : 'El link no es válido. Revisa que lo hayas copiado completo.');
      return;
    }
    const t = r.datos;
    const e = t && Array.isArray(t.equipos) ? t.equipos.find(x => x.id === r.equipo) : null;
    if (!e) { error('No se encontró el equipo en el torneo.'); return; }
    if (e.escudo && e.escudo.tipo === 'img' && e.escudo.ref) e.escudo = r.escudos && r.escudos[e.id] ? { tipo: 'img', src: r.escudos[e.id] } : null;
    T.normalizar(t);
    const fotosSrv = r.fotos || {};
    let jugadores;
    const ins = r.inscripcion;
    if (ins && Array.isArray(ins.jugadores)) {
      jugadores = ins.jugadores.map(j => ({ id: String(j.id), numero: j.numero == null ? null : j.numero, nombre: String(j.nombre || ''), arquero: !!j.arquero,
        foto: (ins.fotos || {})[j.id] || fotosSrv[j.id] || null, fotoNueva: !!(ins.fotos || {})[j.id] }));
    } else {
      jugadores = (e.jugadores || []).map(j => ({ id: j.id, numero: j.numero == null ? null : j.numero, nombre: j.nombre, arquero: !!j.arquero, foto: fotosSrv[j.id] || null, fotoNueva: false }));
    }
    let delegado = ins && ins.delegado ? ins.delegado : '';
    try {
      const b = JSON.parse(localStorage.getItem(BORRADOR) || 'null');
      if (b && Array.isArray(b.jugadores) && b.jugadores.length) { jugadores = b.jugadores; delegado = b.delegado || delegado; }
    } catch (err) { /* borrador dañado */ }
    st = { t, e, jugadores, delegado, max: t.config.maxJugadores || 25, arqueros: D.familia(t) === 'goles', expira: r.expira, enviado: !!ins };
    pintar();
  }

  function fila(j, i) {
    return `<div class="ins-jug" data-i="${i}">
      <button class="mini fotoj" aria-label="Foto de ${esc(j.nombre || 'jugador')}">${j.foto ? `<img src="${esc(j.foto)}" alt="">` : ICO_FOTO}</button>
      <input class="num" inputmode="numeric" maxlength="3" placeholder="#" value="${j.numero == null ? '' : esc(j.numero)}" aria-label="Número">
      <input class="nomj" maxlength="60" placeholder="Nombre y apellido" value="${esc(j.nombre)}" aria-label="Nombre">
      ${st.arqueros ? `<button class="mini arq ${j.arquero ? 'on' : ''}" title="Arquero" aria-label="Arquero">A</button>` : '<span></span>'}
      <button class="mini del" aria-label="Quitar">${ICO_BORRAR}</button></div>`;
  }

  function pintar() {
    const { t, e } = st;
    $('#title').textContent = e.nombre;
    $('#subtitle').textContent = t.nombre + ' · ' + D.deporte(t.deporte).nombre;
    const n = st.jugadores.filter(j => j.nombre.trim()).length;
    const vence = new Date(st.expira).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    $view.innerHTML = `
      <div class="tarjeta" style="display:flex;gap:14px;align-items:center">${ES.html(e, 64)}<div style="flex:1"><b>Inscripción del equipo</b>
        <p class="nota" style="margin:2px 0 0">Escribe los jugadores con su número${st.arqueros ? ', marca con <b>A</b> a los arqueros' : ''} y, si quieres, toca el círculo para ponerle foto (sale en su tarjeta de jugador). Al final toca <b>Enviar</b>. El link sirve hasta el ${esc(vence)}</p></div></div>
      ${st.enviado ? '<div class="tarjeta borde-edit"><b>Ya enviaste una inscripción.</b> Si la cambias y la envías de nuevo, el organizador verá la versión nueva.</div>' : ''}
      <div class="seccion">Jugadores <span class="cuenta ${n > st.max ? 'mal' : ''}">${n}/${st.max}</span></div>
      <div class="tarjeta"><div id="lista">${st.jugadores.map(fila).join('')}</div>
        <button class="btn suave ancho" id="mas" style="margin-top:10px">+ Agregar jugador</button></div>
      ${st.jugadores.some(j => j.foto) ? `<div class="tarjeta"><label style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="autoriza" ${st.autoriza ? 'checked' : ''} style="width:22px;height:22px;flex:none;margin-top:2px">
        <span>Autorizo usar las fotos en este torneo. Si algún jugador es menor de 18 años, soy su padre, madre o acudiente, o tengo la autorización de ellos.</span></label></div>` : ''}
      <div class="tarjeta"><label class="campo">Tu nombre (delegado)<input id="deleg" maxlength="60" value="${esc(st.delegado)}" placeholder="Para que el organizador sepa quién envió"></label></div>
      <button class="btn verde ancho" id="enviar" style="min-height:56px;font-size:18px">Enviar inscripción</button>
      <p class="nota">Las fotos solo se usan en este torneo y se ven en el monitor, salvo que el organizador las desactive. El organizador revisa la lista antes de aplicarla.</p>`;
    enlazar();
  }

  function enlazar() {
    $$('.ins-jug').forEach(row => {
      const j = st.jugadores[+row.dataset.i];
      row.querySelector('.num').oninput = (ev) => { const v = ev.target.value.replace(/\D/g, ''); ev.target.value = v; j.numero = v === '' ? null : parseInt(v, 10); guardarBorrador(); };
      row.querySelector('.nomj').oninput = (ev) => { j.nombre = ev.target.value; guardarBorrador(); };
      row.querySelector('.nomj').onblur = (ev) => { if (j.nombre.trim()) { j.nombre = titulo(j.nombre.trim()); ev.target.value = j.nombre; guardarBorrador(); } };
      const a = row.querySelector('.arq');
      if (a) a.onclick = () => { j.arquero = !j.arquero; a.classList.toggle('on', j.arquero); guardarBorrador(); };
      row.querySelector('.del').onclick = () => {
        if (j.nombre.trim() && !confirm('¿Quitar a ' + j.nombre + ' de la lista?')) return;
        st.jugadores.splice(+row.dataset.i, 1); guardarBorrador(); pintar();
      };
      row.querySelector('.fotoj').onclick = () => elegirFoto(j);
    });
    $('#mas').onclick = () => {
      st.jugadores.push({ id: T.uid(), numero: null, nombre: '', arquero: false, foto: null, fotoNueva: false });
      pintar();
      const ins = $$('.nomj'); if (ins.length) ins[ins.length - 1].focus();
    };
    $('#deleg').oninput = (ev) => { st.delegado = ev.target.value; guardarBorrador(); };
    if ($('#autoriza')) $('#autoriza').onchange = (ev) => { st.autoriza = ev.target.checked; };
    $('#enviar').onclick = enviar;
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
    const conFoto = lista.some(j => j.foto);
    if (conFoto && !st.autoriza) { toast('Para enviar fotos, marca la casilla de autorización o quita las fotos.', 6000); return; }
    const jugadores = lista.map(j => ({ id: j.id, numero: j.numero, nombre: titulo(j.nombre.trim()).slice(0, 60), arquero: !!j.arquero }));
    const fotos = {};
    for (const j of lista) if (j.foto && j.fotoNueva) fotos[j.id] = j.foto;
    // la autorización se guarda con la inscripción para que el organizador la vea
    if (conFoto) jugadores.forEach(j => { if (lista.find(x => x.id === j.id).foto) j.autorizaFoto = true; });
    const b = $('#enviar'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      await N.inscribir(token, jugadores, fotos, (st.delegado || '').trim());
      st.enviado = true;
      try { localStorage.removeItem(BORRADOR); } catch (e) { /* nada */ }
      $view.innerHTML = `<div class="tarjeta" style="text-align:center"><div style="font-size:48px">✅</div><h2>¡Inscripción enviada!</h2>
        <p>${lista.length} jugadores de <b>${esc(st.e.nombre)}</b>. El organizador la revisará y la aplicará al torneo.</p>
        <button class="btn suave ancho" id="otra">Corregir y volver a enviar</button></div>`;
      $('#otra').onclick = () => pintar();
    } catch (e) {
      toast(e.message, 6000);
      b.disabled = false; b.textContent = 'Enviar inscripción';
    }
  }

  iniciar();
})();
