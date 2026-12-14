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
          /foto/.test(msg) ? 'Una foto no es válida o es muy pesada.' :
          /limite de links/.test(msg) ? 'Hay demasiados links activos en este torneo.' :
          /limite/.test(msg) ? 'El servidor llegó a su límite.' :
          'El servidor respondió con error ' + r.status + (msg ? ': ' + msg.slice(0, 120) : ''));
        err.status = r.status;
        if (/clave incorrecta/.test(msg)) err.clave = true;
        throw err;
      }
      return await r.json();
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
    nuevoCodigo, nuevoSecreto, normalizarCodigo, normalizarClave,
    // base: versión del servidor que conoce este dispositivo; si otro publicó después, responde { conflicto, datos }.
    publicar: (codigo, secreto, datos, escudos, base) => rpc('pitazo_publicar', { p_codigo: codigo, p_secreto: secreto, p_datos: datos, p_escudos: escudos, p_base: base == null ? null : base }, 30000),
    adminCrear: (codigo, secreto) => rpc('pitazo_admin_crear', { p_codigo: codigo, p_secreto: secreto }),
    adminQuitar: (codigo, secreto) => rpc('pitazo_admin_quitar', { p_codigo: codigo, p_secreto: secreto }),
    adminEntrar: (codigo, clave) => rpc('pitazo_admin_entrar', { p_codigo: codigo, p_clave: clave }, 30000),
    ver: (codigo, version, conEscudos) => rpc('pitazo_ver', { p_codigo: codigo, p_version: version || 0, p_escudos: conEscudos !== false }, 20000),
    borrar: (codigo, secreto) => rpc('pitazo_borrar', { p_codigo: codigo, p_secreto: secreto }),
    // Links para árbitros y delegados
    linkCrear: (codigo, secreto, tipo, partidos, equipo, horas, nombre) => rpc('pitazo_link_crear', {
      p_codigo: codigo, p_secreto: secreto, p_tipo: tipo, p_partidos: partidos || [], p_equipo: equipo || null, p_horas: horas || 24, p_nombre: nombre || null }),
    linkRevocar: (codigo, secreto, token) => rpc('pitazo_link_revocar', { p_codigo: codigo, p_secreto: secreto, p_token: token }),
    linkVer: (token) => rpc('pitazo_link_ver', { p_token: token }, 25000),
    planillar: (token, partido, datos) => rpc('pitazo_planillar', { p_token: token, p_partido: partido, p_datos: datos }),
    inscribir: (token, jugadores, fotos, delegado) => rpc('pitazo_inscribir', { p_token: token, p_jugadores: jugadores, p_fotos: fotos || {}, p_delegado: delegado || null }, 45000),
    recoger: (codigo, secreto, desde) => rpc('pitazo_recoger', { p_codigo: codigo, p_secreto: secreto, p_desde: desde || null }, 30000),
    inscripcionBorrar: (codigo, secreto, equipo) => rpc('pitazo_inscripcion_borrar', { p_codigo: codigo, p_secreto: secreto, p_equipo: equipo }),
    fotosSubir: (codigo, secreto, fotos, borrar) => rpc('pitazo_fotos_subir', { p_codigo: codigo, p_secreto: secreto, p_fotos: fotos || {}, p_borrar: borrar || [] }, 45000),
    fotos: (codigo, ids) => rpc('pitazo_fotos', { p_codigo: codigo, p_ids: ids }, 20000)
  };
  global.Nube = api;
})(window);
