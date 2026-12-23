/* Pitazo — exporta el torneo a Excel (.xlsx) sin librerías: un ZIP sin compresión con hojas simples.
   libro(hojas) recibe [{ nombre, filas: [[celda…]], anchos: [n…] }]; la primera fila es el encabezado.
   Una celda puede ser texto, número, vacía o { fecha: 'AAAA-MM-DD' }. */
(function (global) {
  'use strict';

  const nodo = typeof module !== 'undefined' && module.exports;
  const T = nodo ? require('./torneo.js') : global.Torneo;
  const D = nodo ? require('./deportes.js') : global.Deportes;

  // ---------- ZIP ----------
  const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(archivos) {
    const enc = new TextEncoder(), partes = [], central = [];
    let pos = 0;
    const cab = (campos) => {
      const b = new Uint8Array(campos.reduce((s, c) => s + c[1], 0)), v = new DataView(b.buffer);
      let o = 0;
      for (const [n, tam] of campos) { if (tam === 2) v.setUint16(o, n, true); else v.setUint32(o, n, true); o += tam; }
      return b;
    };
    for (const [ruta, texto] of archivos) {
      const nom = enc.encode(ruta), dat = enc.encode(texto), crc = crc32(dat);
      // Versión 2.0, nombres en UTF-8, sin compresión, fecha fija (1/1/2026).
      const comun = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x5C21, 2], [crc, 4], [dat.length, 4], [dat.length, 4], [nom.length, 2], [0, 2]];
      central.push(cab([[0x02014b50, 4], [20, 2]].concat(comun, [[0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]])), nom);
      partes.push(cab([[0x04034b50, 4]].concat(comun)), nom, dat);
      pos += 30 + nom.length + dat.length;
    }
    const tam = central.reduce((s, b) => s + b.length, 0);
    const todo = partes.concat(central, [cab([[0x06054b50, 4], [0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2], [tam, 4], [pos, 4], [0, 2]])]);
    const out = new Uint8Array(todo.reduce((s, b) => s + b.length, 0));
    let o = 0; for (const b of todo) { out.set(b, o); o += b.length; }
    return out;
  }

  // ---------- Hojas ----------
  // Quita los caracteres de control que XML no admite y escapa el resto.
  const x = (s) => Array.from(String(s)).filter(c => { const n = c.codePointAt(0); return n === 9 || n === 10 || (n >= 32 && !(n >= 0xD800 && n <= 0xDFFF) && n !== 0xFFFE && n !== 0xFFFF); }).join('')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function columna(i) { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
  function serial(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 86400000) + 25569 : null; }
  function celda(v, f, c) {
    const r = columna(c) + (f + 1), est = f === 0 ? ' s="1"' : '';
    if (v && typeof v === 'object') { const n = serial(v.fecha); return n === null ? '' : `<c r="${r}" s="2"><v>${n}</v></c>`; }
    if (typeof v === 'number' && isFinite(v)) return `<c r="${r}"${est}><v>${v}</v></c>`;
    if (v === null || v === undefined || v === '') return '';
    return `<c r="${r}"${est} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  }
  function nombresHojas(hojas) {
    const usados = new Set();
    return hojas.map(h => {
      const base = String(h.nombre).replace(/[[\]:*?/\\']/g, ' ').trim().slice(0, 28) || 'Hoja';
      let n = base; for (let i = 2; usados.has(n.toLowerCase()); i++) n = base + ' ' + i;
      usados.add(n.toLowerCase()); return n;
    });
  }
  function libro(hojas) {
    const nombres = nombresHojas(hojas), cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const ns = 'http://schemas.openxmlformats.org/', main = `xmlns="${ns}spreadsheetml/2006/main"`, rel = ns + 'officeDocument/2006/relationships';
    const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const hojaXML = (h) => {
      const cols = Math.max.apply(null, h.filas.map(f => f.length));
      return cab + `<worksheet ${main}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
        `<cols>${Array.from({ length: cols }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${(h.anchos || [])[i] || 10}" customWidth="1"/>`).join('')}</cols>` +
        `<sheetData>${h.filas.map((f, i) => `<row r="${i + 1}">${f.map((v, c) => celda(v, i, c)).join('')}</row>`).join('')}</sheetData>` +
        `<autoFilter ref="A1:${columna(cols - 1)}${h.filas.length}"/></worksheet>`;
    };
    return zip([
      ['[Content_Types].xml', cab + `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', cab + `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', cab + `<workbook ${main} xmlns:r="${rel}"><sheets>${nombres.map((n, i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', cab + `<Relationships xmlns="${ns}package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', cab + `<styleSheet ${main}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF16324F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`]
    ].concat(hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, hojaXML(h)])));
  }

  // ---------- Contenido del torneo ----------
  // Columnas de cada tabla por familia de deporte: [título, campo].
  const POS = {
    goles: [['PJ', 'pj'], ['PG', 'pg'], ['PE', 'pe'], ['PP', 'pp'], ['GF', 'gf'], ['GC', 'gc'], ['DG', 'dg'], ['Amarillas', 'am'], ['Rojas', 'ro'], ['Faltas', 'fa'], ['Puntos juego limpio', 'fp'], ['Pts', 'pts']],
    baloncesto: [['PJ', 'pj'], ['PG', 'pg'], ['PP', 'pp'], ['A favor', 'gf'], ['En contra', 'gc'], ['Diferencia', 'dg'], ['Pts', 'pts']],
    voleibol: [['PJ', 'pj'], ['PG', 'pg'], ['PP', 'pp'], ['Sets a favor', 'sg'], ['Sets en contra', 'sp'], ['Puntos a favor', 'gf'], ['Puntos en contra', 'gc'], ['Pts', 'pts']],
    tejo: [['PJ', 'pj'], ['PG', 'pg'], ['PP', 'pp'], ['A favor', 'gf'], ['En contra', 'gc'], ['Diferencia', 'dg'], ['Pts', 'pts']],
    ajedrez: [['PJ', 'pj'], ['Buchholz', 'bh1'], ['Pts', 'pts']]
  };
  const JUG = {
    goles: [['Goles', 'goles'], ['De penal', 'penales'], ['Asistencias', 'asistencias'], ['Autogoles', 'autogoles'], ['Amarillas', 'amarillas'], ['Azules', 'azules'], ['Rojas', 'rojas'], ['Faltas', 'faltas'], ['Figura', 'mvp'], ['PJ de arquero', 'pjArquero'], ['Goles recibidos', 'recibidos'], ['Vallas invictas', 'invictas']],
    baloncesto: [['Puntos', 'puntos'], ['Libres', 'v1'], ['Dobles', 'v2'], ['Triples', 'v3'], ['Faltas', 'faltas'], ['Figura', 'mvp']],
    voleibol: [['Amarillas', 'amarillas'], ['Rojas', 'rojas'], ['Figura', 'mvp']],
    tejo: [['Puntos', 'puntos'], ['Manos', 'mano'], ['Mechas', 'mecha'], ['Embocinadas', 'embocinada'], ['Moñonas', 'monona'], ['Figura', 'mvp']],
    ajedrez: []
  };
  const ORDEN = { goles: ['goles', 'asistencias'], baloncesto: ['puntos', 'mvp'], voleibol: ['mvp', 'mvp'], tejo: ['puntos', 'monona'], ajedrez: ['mvp', 'mvp'] };
  const EVENTO = { gol: 'Gol', autogol: 'Autogol', canasta: 'Canasta', amarilla: 'Tarjeta amarilla', azul: 'Tarjeta azul', roja: 'Tarjeta roja', tejo: 'Punto de tejo', cambio: 'Cambio' };
  const ESTADO = { pendiente: 'Pendiente', envivo: 'En juego', finalizado: 'Final' };

  // nombreFase(p) lo entrega Vistas; así este archivo no depende de la interfaz.
  function hojasTorneo(t, nombreFase) {
    const f = D.familia(t), E = D.etiquetas(t);
    const eq = {}, jug = {};
    for (const e of t.equipos) { eq[e.id] = e; for (const j of e.jugadores || []) jug[j.id] = { j, e }; }
    const nomEq = (id) => eq[id] ? eq[id].nombre : '';
    const nomJ = (id) => jug[id] ? jug[id].j.nombre : '';
    const val = (o, k) => typeof o[k] === 'number' ? o[k] : 0;
    const reloj = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    const hojas = [];

    const grupos = t.config.formato === 'grupos' ? T.nombresGrupos(t) : [null], conG = grupos[0] !== null;
    const fp = [(conG ? ['Grupo'] : []).concat(['Pos', E.Uno || 'Equipo'], POS[f].map(c => c[0]))];
    for (const g of grupos) for (const r of T.tabla(t, g)) fp.push((conG ? [g] : []).concat([r.pos, nomEq(r.eq) + (r.retirado ? ' (retirado)' : '')], POS[f].map(c => val(r, c[1]))));
    if (t.config.formato !== 'eliminacion') hojas.push({ nombre: 'Posiciones', filas: fp, anchos: (conG ? [8] : []).concat([6, 28], POS[f].map(c => Math.max(8, c[0].length + 3))) });

    const pf = [['Fase', 'Fecha', 'Hora', 'Lugar', 'Local', 'Marcador local', 'Marcador visitante', 'Visitante', 'Desempate', 'Estado', 'Novedades']];
    const jd = [['Fase', 'Partido', 'Periodo', 'Reloj', 'Jugada', 'Equipo', 'Jugador', 'Detalle']];
    const RANGO = ['liga', 'treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi', 'tercero', 'final'];
    const lista = t.partidos.slice().sort((a, b) => RANGO.indexOf(a.fase) - RANGO.indexOf(b.fase) || a.jornada - b.jornada || String(a.fecha || '').localeCompare(String(b.fecha || '')));
    for (const p of lista) {
      const m = T.marcador(p, t), hecho = p.estado !== 'pendiente', hora = /T(\d{2}:\d{2})/.exec(p.fecha || '');
      pf.push([nombreFase(p), p.fecha ? { fecha: p.fecha } : '', hora ? hora[1] : '', p.lugar || '', nomEq(p.local), hecho ? m[p.local] : '', hecho ? m[p.visita] : '', nomEq(p.visita),
        p.penales ? p.penales[p.local] + '-' + p.penales[p.visita] : '', p.anulado ? 'Anulado' : p.wo ? 'W.O.' : p.aplazado && !hecho ? 'Aplazado' : ESTADO[p.estado] || p.estado, ((t.novedades || {})[p.id] || {}).texto || '']);
      if (!hecho || p.wo) continue;
      for (const e of p.eventos) {
        if (!EVENTO[e.tipo]) continue;
        const det = e.tipo === 'cambio' ? 'Entra ' + nomJ(e.jugador) + ', sale ' + nomJ(e.sale)
          : e.tipo === 'gol' ? [e.modo === 'penal' ? 'De penal' : e.modo === 'doblepenal' ? 'De doble penal' : '', e.asistencia ? 'Asistencia de ' + nomJ(e.asistencia) : ''].filter(Boolean).join('. ')
          : e.valor ? e.valor + (e.valor === 1 ? ' punto' : ' puntos') : '';
        jd.push([nombreFase(p), nomEq(p.local) + ' vs ' + nomEq(p.visita), e.tiempo || '', e.rapido || typeof e.seg !== 'number' ? '' : reloj(e.seg), EVENTO[e.tipo], nomEq(e.equipo), nomJ(e.jugador), det]);
      }
    }
    hojas.push({ nombre: 'Partidos', filas: pf, anchos: [24, 12, 8, 20, 26, 16, 19, 26, 12, 12, 40] });

    if (t.config.participante !== 'jugador' && JUG[f].length) {
      const s = T.estadisticasJugadores(t), [k1, k2] = ORDEN[f];
      const filas = Object.values(jug).map(({ j, e }) => ({ j, e, s: s[j.id] || {} }))
        .sort((a, b) => val(b.s, k1) - val(a.s, k1) || val(b.s, k2) - val(a.s, k2) || a.e.nombre.localeCompare(b.e.nombre) || (a.j.numero || 0) - (b.j.numero || 0));
      hojas.push({ nombre: 'Jugadores', anchos: [28, 26, 9].concat(JUG[f].map(c => Math.max(9, c[0].length + 3))),
        filas: [['Jugador', 'Equipo', 'Número'].concat(JUG[f].map(c => c[0]))].concat(filas.map(r => [r.j.nombre, r.e.nombre, r.j.numero === undefined || r.j.numero === '' || isNaN(+r.j.numero) ? '' : +r.j.numero].concat(JUG[f].map(c => val(r.s, c[1]))))) });
    }
    if (jd.length > 1) hojas.push({ nombre: 'Jugadas', filas: jd, anchos: [24, 40, 10, 9, 18, 26, 28, 34] });
    return hojas;
  }

  const api = { libro, hojasTorneo, crc32, columna };
  if (nodo) module.exports = api; else global.Excel = api;
})(typeof window !== 'undefined' ? window : globalThis);
