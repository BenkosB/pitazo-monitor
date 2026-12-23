/* Pitazo — panel de control privado del creador de la app (solo lectura, salvo ocultar un torneo de la lista pública).
   La clave maestra se valida en el servidor; aquí solo se guarda si el usuario lo pide. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const DP = window.Deportes, Nube = window.Nube;
  const CLAVE_LS = 'pitazo_panel_clave';
  let clave = '', datos = null, filtro = '', tRefresco = null;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const leer = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const escribir = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* sin almacenamiento */ } };
  const nombreDep = (id) => { try { return DP.deporte(id).nombre; } catch (e) { return id; } };
  const fecha = (iso) => { if (!iso) return '—'; try { return new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return iso; } };
  function hace(iso) {
    if (!iso) return '—';
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 2) return 'ahora'; if (m < 60) return 'hace ' + m + ' min';
    const h = Math.round(m / 60); if (h < 48) return 'hace ' + h + ' h';
    return 'hace ' + Math.round(h / 24) + ' días';
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3500); }
  const normal = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, '');

  function vistaLogin(msg) {
    $('#acciones').innerHTML = '';
    $('#view').innerHTML = `<div class="tarjeta login"><h2>Entrar</h2>
      <p class="nota" style="margin:0 0 10px">Escribe la clave maestra del panel (24 caracteres).</p>
      <label class="campo">Clave maestra<input id="cl" type="password" autocomplete="current-password" maxlength="40" spellcheck="false"></label>
      <label class="check-fila"><input type="checkbox" id="rec"><span>Recordar en este dispositivo (solo si es tuyo)</span></label>
      <p class="nota" id="est" style="color:var(--rojo)">${esc(msg || '')}</p>
      <button class="btn naranja ancho" id="ent">Entrar</button></div>`;
    const ir = () => { const k = normal($('#cl').value); if (k.length !== 24) { $('#est').textContent = 'La clave tiene 24 caracteres.'; return; } clave = k; escribir(CLAVE_LS, $('#rec').checked ? k : ''); cargar(true); };
    $('#ent').onclick = ir;
    $('#cl').onkeydown = (e) => { if (e.key === 'Enter') ir(); };
    $('#cl').focus();
  }

  async function cargar(primera) {
    clearTimeout(tRefresco);
    if (primera) $('#view').innerHTML = '<div class="cargando">Cargando…</div>';
    try {
      datos = await Nube.panel(clave);
      pintar();
      tRefresco = setTimeout(() => cargar(false), 60000);
    } catch (e) {
      if (e.clave || /clave incorrecta/.test(e.message)) { escribir(CLAVE_LS, ''); clave = ''; vistaLogin('Clave incorrecta.'); return; }
      if (primera) vistaLogin('No se pudo conectar: ' + e.message); else { toast('Sin conexión; se reintenta en un minuto.'); tRefresco = setTimeout(() => cargar(false), 60000); }
    }
  }

  function kpi(n, et, extra) { return `<div class="kpi"><b>${esc(n)}</b><span>${esc(et)}</span>${extra ? `<small>${extra}</small>` : ''}</div>`; }

  function pintar() {
    const d = datos, r = d.resumen;
    $('#sub').textContent = 'Actualizado ' + fecha(d.ahora);
    $('#acciones').innerHTML = '<button class="btn suave" id="refr">Actualizar</button> <button class="btn claro" id="salir">Salir</button>';
    $('#refr').onclick = () => cargar(false);
    $('#salir').onclick = () => { escribir(CLAVE_LS, ''); clave = ''; datos = null; clearTimeout(tRefresco); vistaLogin(); };
    const disp = {}; for (const x of d.dispositivos || []) disp[x.tipo] = x;
    const z = { total: 0, d1: 0, d7: 0, d30: 0 };
    const suma = (...tipos) => tipos.reduce((a, k) => { const x = disp[k] || z; return { total: a.total + x.total, d7: a.d7 + x.d7, d30: a.d30 + x.d30, d1: a.d1 + x.d1 }; }, { total: 0, d1: 0, d7: 0, d30: 0 });
    const app = suma('app'), web = suma('web'), mon = suma('monitor', 'monitor-web'), arb = suma('arbitro');
    const maxDep = Math.max(1, ...(d.deportes || []).map(x => x.n));
    const q = filtro.toLowerCase();
    const orgs = (d.organizadores || []).filter(o => !q || [o.nombre, o.municipio, o.institucion, o.correo, o.celular].join(' ').toLowerCase().indexOf(q) >= 0);
    const tors = (d.torneos || []).filter(t => !q || [t.nombre, t.codigo, t.dueno, nombreDep(t.deporte), (t.admins || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0);
    const QUE = { 'codigo-inexistente': 'Probaron muchos códigos de torneo que no existen', 'codigo-admin': 'Probaron muchos códigos de administrador equivocados', 'crear-torneo': 'Crearon muchos torneos seguidos', 'crear-org': 'Crearon muchos perfiles seguidos', inscribir: 'Enviaron muchas inscripciones seguidas', 'nuevo-dispositivo': 'Aparecieron muchos dispositivos nuevos de golpe' };
    const alertas = (d.alertas || []).map(a => `${QUE[a.accion] || a.accion} (${a.conexiones} ${a.conexiones === 1 ? 'vez' : 'veces'}, ${hace(a.ultima)}). Se bloqueó.`);
    if (r.db_mb > 350) alertas.push('La base de datos va en ' + r.db_mb + ' MB de 500. A los 420 MB se dejan de aceptar fotos y torneos nuevos.');
    $('#view').innerHTML = `
      <div class="tarjeta"${alertas.length ? ' style="border-color:var(--rojo)"' : ''}><h2>Alertas de 48 horas</h2>${alertas.length ? `<ul style="margin:0;padding-left:18px">${alertas.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="nota" style="margin:0">Nada raro.</p>'}</div>
      <div class="kpis">
        ${kpi(r.organizadores, 'Organizadores registrados', r.organizadores_30d + ' activos en 30 días')}
        ${kpi(r.torneos, 'Torneos publicados', r.torneos_7d + ' con cambios en 7 días · límite ' + r.limite_torneos)}
        ${kpi(r.admins, 'Códigos de administrador activos')}
        ${kpi(app.total, 'Celulares con Pitazo', app.d7 + ' abiertos en 7 días')}
        ${kpi(web.total, 'Navegadores administrando', web.d7 + ' en 7 días')}
        ${kpi(mon.total, 'Dispositivos con el monitor', mon.d1 + ' hoy · ' + mon.d7 + ' en 7 días · ' + mon.d30 + ' en 30 días')}
        ${kpi(arb.total, 'Árbitros con Pitazo Árbitro', arb.d1 + ' hoy · ' + arb.d7 + ' en 7 días')}
        ${kpi(r.db_mb + ' MB', 'Base de datos usada', 'de 500 MB del plan gratuito')}
      </div>
      <div class="tarjeta"><h2>Deportes</h2><div class="barras">${(d.deportes || []).map(x => `<div class="fila"><span>${esc(nombreDep(x.deporte))}</span><span class="pista"><i style="width:${Math.round(100 * x.n / maxDep)}%"></i></span><b>${x.n}</b></div>`).join('') || '<p class="nota">Sin torneos.</p>'}</div></div>
      <input class="entrada buscar" id="buscar" placeholder="Buscar organizador, municipio, torneo o código…" value="${esc(filtro)}">
      <div class="tarjeta"><h2>Organizadores (${orgs.length})</h2>
        ${orgs.length ? `<div class="orgs">${orgs.map(o => `<div class="org">${o.foto ? `<img src="${esc(o.foto)}" alt="">` : `<span class="ini">${esc((o.nombre || '?')[0])}</span>`}
          <div class="dt"><b>${esc(o.nombre)}</b>${esc(o.institucion || '')}${o.municipio ? ' · ' + esc(o.municipio) : ''}<br>
          ${o.celular ? `<a href="https://wa.me/${esc(waNum(o.celular))}" rel="noopener noreferrer" target="_blank">${esc(o.celular)}</a>` : ''}${o.correo ? ` · <a href="mailto:${esc(o.correo)}">${esc(o.correo)}</a>` : ''}<br>
          <span class="etq">${o.propios} torneo${o.propios === 1 ? '' : 's'} propio${o.propios === 1 ? '' : 's'}</span><span class="etq">ayuda en ${o.ayuda}</span><span class="etq">${esc(o.plataforma || '')} ${esc(o.version || '')}</span>${o.acepto ? '' : '<span class="etq">sin autorización</span>'}<br>
          Registrado ${esc(fecha(o.creado))} · visto ${esc(hace(o.visto))}</div></div>`).join('')}</div>` : '<p class="nota">Todavía nadie se ha registrado. Los organizadores aparecen cuando actualizan a Pitazo 2.5.0.</p>'}</div>
      <div class="tarjeta"><h2>Torneos (${tors.length})</h2><div class="scroll-x"><table class="tabla-p"><thead><tr><th>Torneo</th><th>Deporte</th><th>Equipos</th><th>Partidos</th><th>Organizador</th><th>Administradores</th><th>Monitores 7 d</th><th>Último cambio</th></tr></thead><tbody>
        ${tors.map(t => `<tr><td><b>${esc(t.nombre)}</b><br><span class="nota">${esc(t.codigo)} · v${t.version}</span>${t.publico ? `<br><span class="etq">${t.oculto ? 'Oculto por ti' : 'En la lista pública'}</span><button class="btn claro" data-oc="${esc(t.codigo)}" data-v="${t.oculto ? '' : '1'}" style="min-height:44px;margin-top:4px">${t.oculto ? 'Mostrar' : 'Ocultar'}</button>` : ''}</td><td>${esc(nombreDep(t.deporte))}<br><span class="nota">${esc(t.formato || '')}</span></td><td>${t.equipos}</td>
          <td>${t.jugados}/${t.partidos}${t.envivo ? `<br><span class="vivo">● ${t.envivo} en vivo</span>` : ''}</td><td>${esc(t.dueno || 'Sin identificar')}</td>
          <td>${(t.admins || []).map(a => `<span class="etq">${esc(a)}</span>`).join('') || '—'}</td><td>${t.monitores_7d}</td><td>${esc(hace(t.actualizado))}${t.ultimo ? '<br><span class="nota">por ' + esc(t.ultimo) + '</span>' : ''}</td></tr>`).join('')}
      </tbody></table></div></div>
      <div class="tarjeta"><h2>Versiones en uso (30 días)</h2>${(d.versiones || []).map(v => `<span class="etq">${esc(v.tipo)} ${esc(v.version || '?')}: ${v.n}</span>`).join('') || '<p class="nota">Sin datos todavía.</p>'}</div>`;
    document.querySelectorAll('[data-oc]').forEach(x => {
      x.onclick = async () => {
        x.disabled = true;
        try { await Nube.panelOcultar(clave, x.dataset.oc, !!x.dataset.v); toast(x.dataset.v ? 'Ya no sale en la lista. Con el código se sigue viendo.' : 'Vuelve a salir en la lista.'); cargar(false); } catch (e) { toast('No se pudo cambiar: ' + e.message); x.disabled = false; }
      };
    });
    const b = $('#buscar');
    b.oninput = () => { filtro = b.value; const pos = b.selectionStart; pintar(); const nb = $('#buscar'); nb.focus(); nb.setSelectionRange(pos, pos); };
  }
  function waNum(cel) { const n = String(cel).replace(/\D/g, ''); return n.length === 10 ? '57' + n : n; }

  clave = leer(CLAVE_LS);
  if (clave) cargar(true); else vistaLogin();
})();
