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
          /limite/.test(msg) ? 'El servidor llegó a su límite de torneos.' :
          'El servidor respondió con error ' + r.status + (msg ? ': ' + msg.slice(0, 120) : ''));
        err.status = r.status;
        throw err;
      }
      return await r.json();
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Sin respuesta del servidor (¿hay internet?).');
      if (e instanceof TypeError) throw new Error('Sin conexión a internet.');
      throw e;
    } finally { clearTimeout(t); }
  }

  const api = {
    nuevoCodigo, nuevoSecreto, normalizarCodigo,
    publicar: (codigo, secreto, datos, escudos) => rpc('pitazo_publicar', { p_codigo: codigo, p_secreto: secreto, p_datos: datos, p_escudos: escudos }, 30000),
    ver: (codigo, version, conEscudos) => rpc('pitazo_ver', { p_codigo: codigo, p_version: version || 0, p_escudos: conEscudos !== false }, 20000),
    borrar: (codigo, secreto) => rpc('pitazo_borrar', { p_codigo: codigo, p_secreto: secreto })
  };
  global.Nube = api;
})(window);
