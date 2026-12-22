/* Pitazo — escudos generados (SVG) a partir del nombre del equipo, editables. */
(function (global) {
  'use strict';

  const COLORES = [
    { n: 'Rojo', c: '#c8102e' }, { n: 'Azul', c: '#0b3d91' }, { n: 'Verde', c: '#1b7f3b' },
    { n: 'Amarillo', c: '#f2c200' }, { n: 'Negro', c: '#1b1b1b' }, { n: 'Blanco', c: '#f7f5f0' },
    { n: 'Naranja', c: '#e8590c' }, { n: 'Morado', c: '#5b2a86' }, { n: 'Celeste', c: '#4aa3df' },
    { n: 'Vinotinto', c: '#7a1f2b' }, { n: 'Gris', c: '#8a8f98' }, { n: 'Dorado', c: '#c9a227' }
  ];

  const FORMAS = {
    clasico: { n: 'Clásico', d: 'M50 4 L94 16 V58 C94 88 72 106 50 116 C28 106 6 88 6 58 V16 Z' },
    moderno: { n: 'Moderno', d: 'M10 8 H90 V52 C90 84 70 104 50 114 C30 104 10 84 10 52 Z' },
    redondo: { n: 'Redondo', d: 'M50 14 A46 46 0 1 1 49.99 14 Z' },
    hexagono: { n: 'Hexágono', d: 'M50 4 L94 30 V90 L50 116 L6 90 V30 Z' },
    estandarte: { n: 'Estandarte', d: 'M12 6 H88 V100 L50 116 L12 100 Z' }
  };

  const PATRONES = {
    liso: { n: 'Liso', g: () => '' },
    franjas: { n: 'Franjas', g: (c) => `<rect x="26" y="0" width="16" height="120" fill="${c}"/><rect x="58" y="0" width="16" height="120" fill="${c}"/>` },
    mitad: { n: 'Mitad', g: (c) => `<rect x="50" y="0" width="50" height="120" fill="${c}"/>` },
    banda: { n: 'Banda', g: (c) => `<path d="M-10 20 L20 -10 L110 80 L80 110 Z" fill="${c}"/>` },
    cheuron: { n: 'Cheurón', g: (c) => `<path d="M0 40 L50 80 L100 40 V64 L50 104 L0 64 Z" fill="${c}"/>` },
    aro: { n: 'Aro', g: (c) => `<rect x="0" y="44" width="100" height="26" fill="${c}"/>` },
    cruz: { n: 'Cruz', g: (c) => `<rect x="40" y="0" width="20" height="120" fill="${c}"/><rect x="0" y="40" width="100" height="20" fill="${c}"/>` }
  };

  const EMBLEMAS = {
    ninguno: { n: 'Ninguno', g: () => '' },
    balon: { n: 'Balón', g: (c, f) => `<g transform="translate(50 30)"><circle r="11" fill="${f}" stroke="${c}" stroke-width="2.4"/><path d="M0 -4.6 L4.4 -1.4 L2.7 3.7 H-2.7 L-4.4 -1.4 Z" fill="${c}"/><path d="M0 -4.6 V-10.6 M4.4 -1.4 L10 -3.4 M2.7 3.7 L6.4 8.6 M-2.7 3.7 L-6.4 8.6 M-4.4 -1.4 L-10 -3.4" stroke="${c}" stroke-width="1.6"/></g>` },
    estrella: { n: 'Estrella', g: (c) => `<path transform="translate(50 30) scale(.62)" d="M0 -17 L5 -5.5 L17 -5.2 L7.6 2.4 L10.6 14 L0 7.4 L-10.6 14 L-7.6 2.4 L-17 -5.2 L-5 -5.5 Z" fill="${c}"/>` },
    rayo: { n: 'Rayo', g: (c) => `<path transform="translate(50 30)" d="M3 -13 L-7 2 H-1 L-4 13 L7 -3 H1 Z" fill="${c}"/>` },
    corona: { n: 'Corona', g: (c) => `<path transform="translate(50 31)" d="M-12 6 L-13 -8 L-6 -1 L0 -11 L6 -1 L13 -8 L12 6 Z" fill="${c}"/>` }
  };

  const STOP = ['de', 'del', 'la', 'las', 'los', 'el', 'y', 'fc', 'f.c.', 'club', 'cd', 'c.d.', 'deportivo', 'atletico', 'atlético', 'sc', 'real'];

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function rng(seed) {
    let a = seed || 1;
    return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function luz(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function iniciales(nombre) {
    const pal = String(nombre || '').replace(/[^\p{L}\p{N}\s]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
    let utiles = pal.filter(p => STOP.indexOf(p.toLowerCase()) < 0);
    if (!utiles.length) utiles = pal;
    if (!utiles.length) return '?';
    if (utiles.length === 1) return utiles[0].slice(0, 3).toUpperCase();
    return utiles.slice(0, 3).map(p => p[0]).join('').toUpperCase();
  }

  // Propuesta automática: con semilla 0 siempre da el mismo escudo para un nombre.
  function proponer(nombre, semilla) {
    const r = rng(hash(String(nombre || '') + ':' + (semilla || 0)));
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const c1 = pick(COLORES).c;
    let c2 = pick(COLORES).c;
    while (c2 === c1) c2 = pick(COLORES).c;
    const c3 = luz(c1) > 0.6 ? '#1b1b1b' : '#f7f5f0';
    return {
      tipo: 'gen', forma: pick(Object.keys(FORMAS)), patron: pick(Object.keys(PATRONES).filter(p => p !== 'liso')),
      emblema: pick(['balon', 'estrella', 'ninguno', 'balon', 'rayo', 'corona']), c1: c1, c2: c2, c3: c3,
      texto: iniciales(nombre)
    };
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function color(c, def) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : def; }

  let contador = 0;
  function svg(e, tam) {
    const id = 'cl' + (++contador);
    const forma = (FORMAS[e.forma] || FORMAS.clasico).d;
    const c1 = color(e.c1, '#0b3d91'), c2 = color(e.c2, '#f7f5f0'), c3 = color(e.c3, '#f7f5f0');
    const patron = (PATRONES[e.patron] || PATRONES.liso).g(c2);
    const emblema = (EMBLEMAS[e.emblema] || EMBLEMAS.ninguno).g(c3, c1);
    const texto = esc(String(e.texto || '').slice(0, 3));
    const ty = e.emblema && e.emblema !== 'ninguno' ? 80 : 70;
    const fs = texto.length >= 3 ? 26 : 32;
    return `<svg class="escudo" viewBox="0 0 100 120" width="${tam}" height="${tam * 1.2}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      `<defs><clipPath id="${id}"><path d="${forma}"/></clipPath></defs>` +
      `<g clip-path="url(#${id})"><rect width="100" height="120" fill="${c1}"/>${patron}</g>` +
      emblema +
      (texto ? `<text x="50" y="${ty}" text-anchor="middle" dominant-baseline="middle" font-family="Saira Extra Condensed, Arial Narrow, sans-serif" font-weight="800" font-size="${fs}" fill="${c3}" stroke="${c1}" stroke-width="1.2" paint-order="stroke">${texto}</text>` : '') +
      `<path d="${forma}" fill="none" stroke="${c3}" stroke-width="4"/>` +
      `<path d="${forma}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/></svg>`;
  }

  function vacio(tam) {
    return `<svg class="escudo vacio" viewBox="0 0 100 120" width="${tam}" height="${tam * 1.2}" xmlns="http://www.w3.org/2000/svg" aria-label="Sin escudo"><path d="${FORMAS.clasico.d}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="3" stroke-dasharray="7 6"/></svg>`;
  }

  // HTML del escudo para un equipo (imagen propia, generado o en blanco).
  function html(equipo, tam) {
    tam = tam || 40;
    const e = equipo && equipo.escudo;
    if (e && e.tipo === 'img' && /^data:image\/(png|jpeg|webp);base64,/.test(e.src || '')) {
      return `<img class="escudo" src="${e.src}" width="${tam}" height="${tam}" alt="">`;
    }
    if (e && e.tipo === 'gen') return svg(e, tam);
    return vacio(tam);
  }

  const api = { COLORES, FORMAS, PATRONES, EMBLEMAS, proponer, svg, html, iniciales, vacio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Escudos = api;
})(typeof window !== 'undefined' ? window : this);
