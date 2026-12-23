/* Pitazo — conexión con el servidor (Supabase) para el monitor del torneo.
   La llave publicable es pública por diseño: la base de datos solo acepta las funciones
   pitazo_publicar (exige el secreto del torneo), pitazo_ver (exige el código) y pitazo_borrar. */
(function (global) {
  'use strict';

  const URL_API = 'https://mugsrpitjzjzdxlmfvcu.supabase.co/rest/v1/rpc/';
  const LLAVE = 'sb_publishable_Cg267Xl8h2IYzfBTlzqC3w_5bOWvQgx';
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para no confundir

  function azar(n, alfabeto) {
    const b = new Uint8Array(n);
    (global.crypto || global.msCrypto).getRandomValues(b);
    let s = '';
    for (let i = 0; i < n; i++) s += alfabeto[b[i] % alfabeto.length];
    return s;
  }

  function nuevoCodigo() { const s = azar(6, LETRAS); return s.slice(0, 3) + '-' + s.slice(3); }
  function nuevoSecreto() { return azar(40, LETRAS + 'abcdefghijkmnopqrstuvwxyz'); }

  function normalizarCodigo(txt) {
    const s = String(txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.length !== 6) return null;
    const c = s.slice(0, 3) + '-' + s.slice(3);
    return /^[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(c) ? c : null;
  }

  // Lo que llega de internet no es de fiar: los números, reglas e identificadores nunca llevan < > " ' `.
  // Los textos libres (nombres, lugares, noticias…) no se tocan aquí: las pantallas los escapan.
  const SIN_HTML = /^(id|local|visita|equipo|jugador|asistencia|sale|mvp|partido|grupo|jornada|valor|tiempo|seg|abs|min|numero|periodo|penales|marcador|reloj|orden|pos)$/;
  const malo = /[<>"'`]/g;
  function limpiar(o, estricto) {
    if (typeof o === 'string') return estricto ? o.replace(malo, '') : o;
    if (Array.isArray(o)) return o.map(x => limpiar(x, estricto));
    if (!o || typeof o !== 'object') return o;
    const n = {};
    for (const k of Object.keys(o)) {
      const c = k.replace(malo, '');
      if (c === '__proto__') continue;
      n[c] = limpiar(o[k], k === 'canchas' ? false : estricto || k === 'config' || SIN_HTML.test(k));
    }
    return n;
  }

  let orgId = null;
  async function rpc(fn, cuerpo, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || 15000);
    try {
      const r = await fetch(URL_API + fn, {
        method: 'POST', signal: ctl.signal,
        headers: { apikey: LLAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo || {})
      });
      if (!r.ok) {
        let msg = '';
        try { const j = await r.json(); msg = j.message || ''; } catch (e) { /* sin cuerpo */ }
        const err = new Error(/clave incorrecta/.test(msg) ? 'Este código pertenece a otro celular (clave incorrecta).' :
          /link revocado/.test(msg) ? 'El organizador desactivó este link.' :
          /link vencido/.test(msg) ? 'Este link ya venció. Pide uno nuevo al organizador.' :
          /link invalido|no autorizado/.test(msg) ? 'Este link no sirve para esto.' :
          /no publicado/.test(msg) ? 'Primero activa el monitor del torneo.' :
          /^novedades: /.test(msg) ? msg.slice(11, 12).toUpperCase() + msg.slice(12) + '.' :
          /foto/.test(msg) ? 'Una foto no es válida o es muy pesada.' :
          /limite de links/.test(msg) ? 'Hay demasiados links activos en este torneo.' :
          /demasiados intentos/.test(msg) ? 'Demasiados intentos seguidos desde esta conexión. Espera un rato y vuelve a intentar.' :
          /limite de espacio/.test(msg) ? 'El servidor de Pitazo está lleno por ahora. Avísale al creador de la app.' :
          /limite/.test(msg) ? 'El servidor llegó a su límite.' :
          'El servidor respondió con error ' + r.status + (msg ? ': ' + msg.slice(0, 120) : ''));
        err.status = r.status;
        if (/clave incorrecta/.test(msg)) err.clave = true;
        throw err;
      }
      return limpiar(await r.json(), false);
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Sin respuesta del servidor (¿hay internet?).');
      if (e instanceof TypeError) throw new Error('Sin conexión a internet.');
      throw e;
    } finally { clearTimeout(t); }
  }

  // Código de administrador: 12 caracteres (se muestra como XXXX-XXXX-XXXX).
  function normalizarClave(txt) {
    const s = String(txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[2-9A-HJKMNP-Z]{12}$/.test(s) ? s : null;
  }

  const api = {
    nuevoCodigo, nuevoSecreto, normalizarCodigo, normalizarClave, limpiar,
    // base: versión del servidor que conoce este dispositivo; si otro publicó después, responde { conflicto, datos }.
    publicar: (codigo, secreto, datos, escudos, base) => rpc('pitazo_publicar', { p_codigo: codigo, p_secreto: secreto, p_datos: datos, p_escudos: escudos, p_base: base == null ? null : base, p_org: orgId }, 30000),
    // Administradores: cada uno con su código personal.
    adminCrear: (codigo, secreto, etiqueta) => rpc('pitazo_admin_crear', { p_codigo: codigo, p_secreto: secreto, p_etiqueta: etiqueta || null }),
    adminQuitar: (codigo, secreto, id) => rpc('pitazo_admin_quitar', { p_codigo: codigo, p_secreto: secreto, p_id: id || null }),
    adminEntrar: (codigo, clave) => rpc('pitazo_admin_entrar', { p_codigo: codigo, p_clave: clave, p_org: orgId }, 30000),
    admins: (codigo, secreto) => rpc('pitazo_admins', { p_codigo: codigo, p_secreto: secreto }, 20000),
    // Perfil del organizador y conteo anónimo de uso.
    fijarOrg: (id) => { orgId = id || null; },
    orgGuardar: (id, token, datos) => rpc('pitazo_org_guardar', { p_id: id || null, p_token: token, p_datos: datos }, 30000),
    ping: (dispositivo, tipo, version, plataforma, codigo) => rpc('pitazo_ping', { p_dispositivo: dispositivo, p_tipo: tipo, p_version: version || null, p_plataforma: plataforma || null, p_org: orgId, p_codigo: codigo || null }, 15000),
    panelOcultar: (clave, codigo, oculto) => rpc('pitazo_panel_ocultar', { p_clave: clave, p_codigo: codigo, p_oculto: !!oculto }, 20000),
    // Torneos que sus organizadores hicieron públicos.
    torneosPublicos: () => rpc('pitazo_torneos_publicos', {}, 20000),
    panel: (clave) => rpc('pitazo_panel', { p_clave: clave }, 30000),
    // Noticias deportivas de medios (local, regional, nacional o mundial).
    noticias: (ambito, limite) => rpc('pitazo_noticias', { p_ambito: ambito || null, p_limite: limite || 30 }, 20000),
    ver: (codigo, version, conEscudos) => rpc('pitazo_ver', { p_codigo: codigo, p_version: version || 0, p_escudos: conEscudos !== false }, 20000),
    // Igual que ver, pero solo trae completos los equipos y partidos cuya huella cambió.
    verCambios: (codigo, version, conEscudos, huellas) => rpc('pitazo_ver_cambios', { p_codigo: codigo, p_version: version || 0, p_escudos: !!conEscudos, p_huellas: huellas || {} }, 20000),
    borrar: (codigo, secreto) => rpc('pitazo_borrar', { p_codigo: codigo, p_secreto: secreto }),
    // Links para árbitros y delegados
    linkCrear: (codigo, secreto, tipo, partidos, equipo, horas, nombre) => rpc('pitazo_link_crear', {
      p_codigo: codigo, p_secreto: secreto, p_tipo: tipo, p_partidos: partidos || [], p_equipo: equipo || null, p_horas: horas || 24, p_nombre: nombre || null }),
    linkRevocar: (codigo, secreto, token) => rpc('pitazo_link_revocar', { p_codigo: codigo, p_secreto: secreto, p_token: token }),
    linkVer: (token) => rpc('pitazo_link_ver', { p_token: token }, 25000),
    planillar: (token, partido, datos) => rpc('pitazo_planillar', { p_token: token, p_partido: partido, p_datos: datos }),
    inscribir: (token, jugadores, fotos, delegado, celular) => rpc('pitazo_inscribir', { p_token: token, p_jugadores: jugadores, p_fotos: fotos || {}, p_delegado: delegado || null, p_celular: celular || null }, 45000),
    inscripcionResolver: (codigo, secreto, equipo, estado, detalle) => rpc('pitazo_inscripcion_resolver', { p_codigo: codigo, p_secreto: secreto, p_equipo: equipo, p_estado: estado, p_detalle: detalle || null }),
    // Novedades del partido: el árbitro las envía; el coordinador las aprueba, las devuelve o escribe las suyas.
    informeEnviar: (token, partido, texto, difs, nombre) => rpc('pitazo_informe_enviar', { p_token: token, p_partido: partido, p_texto: texto, p_difs: difs || [], p_nombre: nombre || null }, 20000),
    informeResolver: (codigo, secreto, id, version, accion, texto, motivo) => rpc('pitazo_informe_resolver', { p_codigo: codigo, p_secreto: secreto, p_id: id, p_version: version, p_accion: accion, p_texto: texto || '', p_motivo: motivo || '' }, 20000),
    novedadGuardar: (codigo, secreto, partido, texto, base) => rpc('pitazo_novedad_guardar', { p_codigo: codigo, p_secreto: secreto, p_partido: partido, p_texto: texto, p_base: base || 0 }, 20000),
    recoger: (codigo, secreto, desde) => rpc('pitazo_recoger', { p_codigo: codigo, p_secreto: secreto, p_desde: desde || null }, 30000),
    inscripcionBorrar: (codigo, secreto, equipo) => rpc('pitazo_inscripcion_borrar', { p_codigo: codigo, p_secreto: secreto, p_equipo: equipo }),
    fotosSubir: (codigo, secreto, fotos, borrar) => rpc('pitazo_fotos_subir', { p_codigo: codigo, p_secreto: secreto, p_fotos: fotos || {}, p_borrar: borrar || [] }, 45000),
    fotos: (codigo, ids) => rpc('pitazo_fotos', { p_codigo: codigo, p_ids: ids }, 20000)
  };
  global.Nube = api;
})(window);
