/* Pitazo — entrada de jugadores: texto, dictado y foto de planilla (Gemini). */
(function (global) {
  'use strict';

  const NUM = { cero: 0, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
    once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, 'dieciséis': 16, diecisiete: 17,
    dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, 'veintidós': 22, veintitres: 23, 'veintitrés': 23,
    treinta: 30, cuarenta: 40, cincuenta: 50, noventa: 90, noventa_y_nueve: 99 };
  const ROL_ARQ = /\b(arquer[oa]|porter[oa]|guardamet[ao]|golero)\b|\((?:a|p|arq)\)/i;
  const MINUS = ['de', 'del', 'la', 'las', 'los', 'y', 'da', 'van'];

  function titulo(s) {
    return s.toLowerCase().split(/\s+/).filter(Boolean)
      .map((w, i) => (i > 0 && MINUS.indexOf(w) >= 0) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  function aNumero(w) {
    if (/^\d{1,3}$/.test(w)) return parseInt(w, 10);
    const k = String(w || '').toLowerCase();
    return Object.prototype.hasOwnProperty.call(NUM, k) ? NUM[k] : null;
  }

  // Convierte una línea como "10 Juan Pérez", "Juan Pérez 10", "número 7 Ana Ruiz arquera".
  function parseLinea(linea) {
    let s = String(linea || '').replace(/[•·*_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    const arquero = ROL_ARQ.test(s);
    s = s.replace(ROL_ARQ, ' ').replace(/\b(n[uú]mero|dorsal|camiseta|n°|no\.|nro\.?|#)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
    let numero = null;
    const pal = s.split(' ');
    if (pal.length > 1 && aNumero(pal[0].replace(/[.):-]$/, '')) !== null) {
      numero = aNumero(pal.shift().replace(/[.):-]$/, ''));
    } else if (pal.length > 1 && aNumero(pal[pal.length - 1]) !== null) {
      numero = aNumero(pal.pop());
    }
    const nombre = pal.join(' ').replace(/^[-.:)\s]+|[-.:,\s]+$/g, '').trim();
    if (!nombre || /^\d+$/.test(nombre)) return null;
    return { numero: numero, nombre: titulo(nombre).slice(0, 60), arquero: arquero };
  }

  function parseLista(texto) {
    const partes = String(texto || '')
      .replace(/\b(siguiente|después|luego)\b/gi, '\n')
      .split(/[\n;,]+|\s+punto\s+|(?<=[a-záéíóúñ]{2})\.\s+(?=[A-ZÁÉÍÓÚÑ0-9])/);
    const out = [];
    for (const p of partes) { const j = parseLinea(p); if (j) out.push(j); }
    return out;
  }

  // ---------- Dictado ----------
  async function dictar() {
    const Cap = global.Capacitor;
    const SR = Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins ? Cap.Plugins.SpeechRecognition : null;
    if (SR) {
      const disp = await SR.available();
      if (!disp || !disp.available) throw new Error('Este celular no tiene reconocimiento de voz. Instala o activa «Google» / «Servicios de voz de Google».');
      let perm = await SR.checkPermissions();
      if (perm.speechRecognition !== 'granted') perm = await SR.requestPermissions();
      if (perm.speechRecognition !== 'granted') throw new Error('Sin permiso de micrófono no se puede dictar.');
      const r = await SR.start({ language: 'es-CO', maxResults: 1, prompt: 'Dicta número y nombre. Di «siguiente» entre jugadores', partialResults: false, popup: true });
      return (r && r.matches && r.matches[0]) || '';
    }
    const W = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!W) throw new Error('Aquí no se puede dictar. Usa «Pegar lista» y toca el micrófono del teclado para dictar.');
    return new Promise((res, rej) => {
      const rec = new W(); rec.lang = 'es-CO'; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = (ev) => res(ev.results[0][0].transcript);
      rec.onerror = (ev) => rej(new Error('Dictado: ' + ev.error));
      rec.start();
    });
  }

  // ---------- Foto de planilla con Gemini ----------
  const API = 'https://generativelanguage.googleapis.com/v1beta/';
  const RESPALDO = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];

  function versionDe(nombre) {
    const m = /gemini-(\d+(?:\.\d+)?)/.exec(nombre);
    return m ? parseFloat(m[1]) : 0;
  }

  // Busca los modelos «flash» disponibles para la clave (el nombre cambia con cada versión).
  async function modelosDisponibles(clave) {
    const r = await fetch(API + 'models?pageSize=1000', { headers: { 'x-goog-api-key': clave } });
    if (!r.ok) throw await errorDe(r);
    const j = await r.json();
    const lista = (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0)
      .map(m => String(m.name || '').replace(/^models\//, ''))
      .filter(n => /^gemini-[\d.]+-flash/.test(n) && !/(tts|live|image|audio|embedding|transcribe|exp|thinking|native)/.test(n));
    const estables = lista.filter(n => !/preview/.test(n));
    const ordenar = (a, b) => {
      const la = /lite/.test(a) ? 1 : 0, lb = /lite/.test(b) ? 1 : 0;
      return (la - lb) || (versionDe(b) - versionDe(a)) || (a.length - b.length);
    };
    const res = (estables.length ? estables : lista).sort(ordenar);
    return res.length ? res : RESPALDO;
  }

  async function errorDe(r) {
    let msg = '';
    try { const j = await r.json(); msg = (j.error && j.error.message) || ''; } catch (e) { /* sin cuerpo */ }
    const err = new Error(
      r.status === 400 && /api key/i.test(msg) ? 'La clave de Gemini no es válida. Revísala en Ajustes.' :
      r.status === 403 ? 'La clave de Gemini no tiene permiso para usar este servicio.' :
      r.status === 429 ? 'Se agotó la cuota gratuita de Gemini por ahora. Intenta en un rato.' :
      'Gemini respondió con error ' + r.status + (msg ? ': ' + msg.slice(0, 160) : ''));
    err.status = r.status;
    return err;
  }

  const PROMPT = 'Esta es la foto de una planilla de inscripción de un equipo deportivo (puede estar escrita a mano). ' +
    'Lee el nombre del equipo si aparece y la lista de jugadores con su número de camiseta. ' +
    'Marca arquero=true solo si la planilla indica que es arquero o portero. ' +
    'Transcribe los nombres tal como están escritos, corrigiendo solo tildes evidentes. ' +
    'No inventes jugadores; si una línea es ilegible, omítela. Devuelve solo JSON.';

  const ESQUEMA = {
    type: 'OBJECT',
    properties: {
      equipo: { type: 'STRING' },
      jugadores: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
        numero: { type: 'STRING' }, nombre: { type: 'STRING' }, arquero: { type: 'BOOLEAN' } }, required: ['nombre'] } }
    },
    required: ['jugadores']
  };

  async function pedir(modelo, clave, b64, mime, conEsquema) {
    const cfg = { temperature: 0, responseMimeType: 'application/json' };
    if (conEsquema) cfg.responseSchema = ESQUEMA;
    const r = await fetch(API + 'models/' + encodeURIComponent(modelo) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: PROMPT }] }],
        generationConfig: cfg
      })
    });
    if (!r.ok) throw await errorDe(r);
    const j = await r.json();
    const partes = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const txt = partes.map(p => p.text || '').join('').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    if (!txt) throw new Error('Gemini no devolvió texto (quizá la foto no se ve bien).');
    return JSON.parse(txt);
  }

  async function leerPlanilla(b64, mime, clave, modeloPreferido) {
    if (!clave) throw new Error('Falta la clave de Gemini. Agrégala en Ajustes.');
    let modelos;
    try { modelos = await modelosDisponibles(clave); } catch (e) {
      if (e.status === 400 || e.status === 403) throw e;
      modelos = RESPALDO;
    }
    if (modeloPreferido) modelos = [modeloPreferido].concat(modelos.filter(m => m !== modeloPreferido));
    let ultimo = null;
    for (const m of modelos.slice(0, 4)) {
      try {
        let datos;
        try { datos = await pedir(m, clave, b64, mime, true); } catch (e) {
          if (e.status === 400 && !/clave/.test(e.message)) datos = await pedir(m, clave, b64, mime, false);
          else throw e;
        }
        const jug = (datos.jugadores || []).map(x => {
          const n = parseInt(String(x.numero || '').replace(/\D/g, ''), 10);
          return { numero: isNaN(n) ? null : n, nombre: titulo(String(x.nombre || '').trim()).slice(0, 60), arquero: !!x.arquero };
        }).filter(x => x.nombre);
        return { equipo: String(datos.equipo || '').trim().slice(0, 60), jugadores: jug, modelo: m };
      } catch (e) {
        ultimo = e;
        if (e.status === 400 && /clave/.test(e.message)) throw e;
        if (e.status === 403) throw e;
        // 404 (modelo retirado), 429 (cuota) o 5xx: probar con el siguiente modelo
      }
    }
    throw ultimo || new Error('No se pudo leer la planilla.');
  }

  const api = { parseLinea, parseLista, dictar, leerPlanilla, modelosDisponibles, titulo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Planilla = api;
})(typeof window !== 'undefined' ? window : this);
