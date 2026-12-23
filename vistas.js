/* Pitazo — piezas de interfaz compartidas por Pitazo y Pitazo Monitor:
   tarjetas de partido, tablas por deporte, rankings y línea de tiempo.
   Reciben un contexto: { t, esc, escudo(id, tam), nombreEq(id), nombreJug(id), fmt(seg) }. */
(function (global) {
  'use strict';

  const T = global.Torneo, D = global.Deportes;

  const FASE = { liga: 'Todos contra todos', treintaidosavos: 'Treintaidosavos', dieciseisavos: 'Dieciseisavos', octavos: 'Octavos de final', cuartos: 'Cuartos de final',
    semi: 'Semifinal', tercero: 'Tercer puesto', final: 'Final' };
  const RANGO = { liga: 0, treintaidosavos: 0.5, dieciseisavos: 1, octavos: 2, cuartos: 3, semi: 4, tercero: 5, final: 6 };

  const ICO = {
    balon: '<svg class="balon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
    guante: '<svg viewBox="0 0 24 24"><path d="M7 21v-7l-2-3V7a1.5 1.5 0 0 1 3 0v3V4a1.5 1.5 0 0 1 3 0v6V3a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v9c0 3-2 5-4 6v1z"/></svg>'
  };

  function fam(t) { return D.familia(t); }

  function nombreFase(p) {
    if (p.fase === 'liga') return (p.grupo ? 'Grupo ' + p.grupo + ' · ' : '') + (p.suizo ? 'Ronda ' : 'Jornada ') + p.jornada;
    return FASE[p.fase] + (['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi'].indexOf(p.fase) >= 0 ? ' ' + p.jornada : '');
  }

  // Etiqueta del periodo: 1T/2T y PR (goles), 1C…4C y PR (baloncesto), Set n (voleibol).
  function per(t, tiempo) {
    const f = fam(t), n = t.config.periodos || 2;
    if (f === 'voleibol') return (t.config.marcaSets === 'juegos' || t.deporte === 'voleibol' ? 'Set ' : 'Juego ') + tiempo;
    if (f === 'tejo') return tiempo > 1 ? 'Desempate' : 'Partida';
    if (f === 'ajedrez') return 'Partida';
    if (tiempo > n) return 'PR' + (n === 1 && f === 'baloncesto' ? '' : (tiempo - n));
    if (f === 'baloncesto') return n === 1 ? 'Tiempo' : tiempo + 'C';
    return tiempo + 'T';
  }

  function ordenados(t) {
    const idx = new Map(t.partidos.map((p, i) => [p, i]));
    return t.partidos.slice().sort((a, b) =>
      (RANGO[a.fase] - RANGO[b.fase]) || (a.jornada - b.jornada) || String(a.grupo || '').localeCompare(String(b.grupo || '')) ||
      ((a.fecha && b.fecha) ? (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0) : 0) || (idx.get(a) - idx.get(b)));
  }

  function fechaTxt(f) {
    if (!f || typeof f !== 'string' || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(f)) return '';
    const d = new Date(f.length === 10 ? f + 'T00:00' : f);
    if (isNaN(d)) return '';
    const dia = d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
    return f.length === 10 ? dia : dia + ' ' + d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }

  function detalleSets(t, p) {
    return T.setsDe(p, t.config).filter(s => s.l || s.v).map(s => s.l + '-' + s.v + (s.tb ? ' (' + Math.min(s.tb[0], s.tb[1]) + ')' : '') + (s.stb ? ' STB' : '')).join(' · ');
  }
  // Puntos con medios (ajedrez): 0.5 → ½, 1.5 → 1½.
  function num(x) {
    if (typeof x !== 'number' || Number.isInteger(x)) return String(x);
    const e = Math.floor(x);
    return (e ? e : '') + '½';
  }
  function resultadoAjedrez(p) {
    return p.ajedrez === '1-0' ? '1 - 0' : p.ajedrez === '0-1' ? '0 - 1' : p.ajedrez === 'tablas' ? '½ - ½' : 'vs';
  }

  function resultadoWO3x3(p) { return p.wo === 'ambos' ? '0 - 0' : p.wo === p.visita ? 'W - 0' : '0 - W'; }
  function textoWO(ctx, p) { return p.wo === 'ambos' ? 'No se presentó ninguno' : 'No se presentó ' + ctx.nombreEq(p.wo); }

  // Tarjeta de un partido. attr: nombre del atributo con el id (data-partido, data-ver, data-editar).
  function tarjetaPartido(ctx, p, attr, extraClase) {
    const t = ctx.t, esc = ctx.esc;
    const m = T.marcador(p, t);
    const g = T.ganador(p, t);
    const res = p.estado === 'pendiente' ? 'vs' : p.wo && t.deporte === 'basket3x3' ? resultadoWO3x3(p) : fam(t) === 'ajedrez' ? resultadoAjedrez(p) : `${m[p.local]} - ${m[p.visita]}`;
    const est = p.estado === 'envivo' ? '● En juego' : p.estado === 'finalizado' ? (p.wo ? 'W.O.' : 'Final') : p.aplazado ? 'Aplazado' : nombreFase(p);
    let sub = '';
    if (p.anulado) sub = '<div class="pen">Anulado</div>';
    else if (p.wo && fam(t) !== 'ajedrez') sub = p.wo === 'ambos' ? '<div class="pen">Faltaron ambos</div>' : '';
    else if (p.penales && p.desempate) sub = `<div class="pen">Pasa por desempate</div>`;
    else if (p.penales) sub = `<div class="pen">Penales ${p.penales[p.local]}-${p.penales[p.visita]}</div>`;
    else if (fam(t) === 'voleibol' && p.estado !== 'pendiente') sub = `<div class="pen">${esc(detalleSets(t, p))}</div>`;
    else if (fam(t) === 'ajedrez' && p.estado === 'finalizado' && p.wo) sub = '<div class="pen">No se presentó</div>';
    const cuando = [fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' · ');
    return `<button class="partido ${p.estado === 'envivo' ? 'vivo' : ''} ${extraClase || ''}" ${attr}="${esc(p.id)}">
      <div class="lado ${g === p.local ? 'gana' : ''}">${ctx.escudo(p.local, 30)}<b>${esc(ctx.nombreEq(p.local))}</b></div>
      <div class="centro"><div class="res">${res}</div><div class="estado">${esc(est)}</div>${sub}</div>
      <div class="lado der ${g === p.visita ? 'gana' : ''}">${ctx.escudo(p.visita, 30)}<b>${esc(ctx.nombreEq(p.visita))}</b></div>${cuando ? `<div class="cuando">${esc(cuando)}</div>` : ''}</button>`;
  }

  // ---------- Tablas ----------
  function subtablas(t) {
    const f = fam(t);
    if (f === 'baloncesto') return { posiciones: 'Posiciones', anotadores: 'Anotadores', lejanos: t.deporte === 'basket3x3' ? 'Dobles' : 'Triples', faltas: 'Faltas', figuras: 'Figuras', equipos: 'Equipos' };
    if (f === 'voleibol') return { posiciones: 'Posiciones', disciplina: 'Disciplina', figuras: 'Figuras', equipos: t.config.participante === 'equipo' ? 'Equipos' : 'Resumen' };
    if (f === 'tejo') return { posiciones: 'Posiciones', tejistas: t.config.participante === 'jugador' ? 'Puntos' : 'Tejistas', figuras: 'Figuras', equipos: 'Resumen' };
    if (f === 'ajedrez') return { posiciones: 'Clasificación', equipos: 'Resultados' };
    return { posiciones: 'Posiciones', goleadores: 'Goleadores', asistencias: 'Asistencias', arqueros: 'Valla menos vencida', disciplina: 'Juego limpio', figuras: 'Figuras', equipos: 'Equipos' };
  }

  function forma(f) { return `<div class="forma">${f.forma.map(x => `<i class="${x === 'G' ? 'G' : x === 'E' ? 'E' : 'P'}"></i>`).join('')}</div>`; }
  function signo(n) { return (n > 0 ? '+' : '') + n; }

  function tablaHTML(ctx, filas, corte) {
    const t = ctx.t, esc = ctx.esc, f = fam(t);
    const eqc = (id) => `<td class="izq"><div class="eqc">${ctx.escudo(id, 22)}<span>${(t.equipos.find(e => e.id === id) || {}).retirado ? '<small class="ret">Retirado</small> ' : ''}${esc(ctx.nombreEq(id))}</span></div></td>`;
    const quien = D.etiquetas(t).Uno;
    const clase = (x) => x.retirado ? 'retirado' : `${corte ? (x.pos <= corte ? 'clasif' : 'fuera') : ''} ${corte && x.pos === corte && filas.length > corte ? 'corte' : ''}`;
    let cab, fila;
    if (f === 'ajedrez') {
      cab = '<th>PJ</th><th>G</th><th>T</th><th>P</th><th>Pts</th><th>Bu-1</th><th>Bu</th><th>SB</th>';
      fila = (x) => `<td>${x.pj + x.bye}</td><td>${x.pg}</td><td>${x.pe}</td><td>${x.pp}</td><td class="pts">${num(x.pts)}</td><td>${num(x.bh1)}</td><td>${num(x.bh)}</td><td>${num(x.sb)}</td>`;
    } else if (f === 'tejo') {
      cab = '<th>PJ</th><th>G</th><th>P</th><th>Moñ.</th><th>Emb.</th><th>Mech.</th><th>PF</th><th>PC</th><th>Pts</th>';
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pp}</td><td>${x.fig.monona}</td><td>${x.fig.embocinada}</td><td>${x.fig.mecha}</td><td>${x.gf}</td><td>${x.gc}</td><td class="pts">${x.pts}</td>`;
    } else if (f === 'voleibol') {
      const jg = t.config.marcaSets === 'juegos';
      cab = `<th>PJ</th><th>G</th><th>P</th><th>Sets</th><th>${jg ? 'Juegos' : 'Puntos'}</th><th>Pts</th><th>Últimos</th>`;
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pp}</td><td>${x.sg}-${x.sp}</td><td>${x.gf}-${x.gc}</td><td class="pts">${x.pts}</td><td>${forma(x)}</td>`;
    } else if (f === 'baloncesto') {
      cab = '<th>PJ</th><th>G</th><th>P</th><th>PF</th><th>PC</th><th>Dif</th><th>Pts</th><th>Últimos</th>';
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pp}</td><td>${x.gf}</td><td>${x.gc}</td><td>${signo(x.dg)}</td><td class="pts">${x.pts}</td><td>${forma(x)}</td>`;
    } else {
      cab = '<th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th><th>Últimos</th>';
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pe}</td><td>${x.pp}</td><td>${x.gf}</td><td>${x.gc}</td><td>${signo(x.dg)}</td><td class="pts">${x.pts}</td><td>${forma(x)}</td>`;
    }
    return `<div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">${quien}</th>${cab}</tr></thead><tbody>` +
      filas.map(x => `<tr class="${clase(x)}"><td class="pos">${x.pos}</td>${eqc(x.eq)}${fila(x)}</tr>`).join('') + '</tbody></table></div>';
  }

  function nombreCriterio(t, k) {
    const s = T.CRITERIOS[k] || k;
    return fam(t) === 'baloncesto' ? s.replace('Diferencia de gol', 'Diferencia de puntos').replace('goles', 'puntos').replace('Promedio de gol', 'Promedio de puntos') : s;
  }
  function notaPuntos(t) {
    const f = fam(t), p = t.config.puntos;
    if (f === 'ajedrez') return 'Victoria 1, tablas ½, derrota 0; ronda libre 1. Desempate: Buchholz menos el peor rival (Bu-1), Buchholz (Bu: suma de los puntos de los rivales), Sonneborn-Berger (SB: puntos de los rivales ganados y la mitad de los empatados) y victorias.';
    if (f === 'tejo') return `Puntos: ${p.g} por ganar y ${p.p} por perder. Desempate: más moñonas, embocinadas y mechas, más puntos a favor (PF), menos en contra (PC), diferencia y, por último, sorteo.`;
    if (f === 'voleibol' && t.deporte !== 'voleibol') return `Puntos: ${p.g} por ganar y ${p.p} por perder. Desempate: partidos ganados, relación de sets, relación de ${t.config.marcaSets === 'juegos' ? 'juegos' : 'puntos'}, resultado entre ellos y, por último, sorteo.`;
    if (f === 'voleibol') return `Orden: partidos ganados, puntos (ganar sin llegar al set decisivo ${p.g}; en el decisivo ${p.g5 != null ? p.g5 : 2} al ganador y ${p.p5 != null ? p.p5 : 1} al perdedor), relación de sets, relación de puntos, juego limpio y, por último, sorteo.`;
    const regla = T.desempateDe(t);
    if (regla) {
      const tar = t.config.tarjetaAzul ? 'amarilla 1, azul 1,5, roja 3' : 'amarilla 1, roja 3';
      const txt = regla.orden.map(k => nombreCriterio(t, k).toLowerCase() + (k === 'directo' && regla.soloDos ? ' (solo si empatan dos)' : k === 'limpio' && f === 'goles' ? ': ' + tar : '')).join('; ');
      return (f === 'baloncesto' ? `Puntos: ${p.g} por ganar y ${p.p} por perder.` : `Puntos: ganar ${p.g}, empatar ${p.e}.`) + ` Desempate, en orden: ${txt}; y, por último, sorteo.`;
    }
    if (f === 'baloncesto') return `Puntos: ${p.g} por ganar y ${p.p} por perder. Desempate: resultado entre ellos, diferencia, puntos a favor, juego limpio (menos tarjetas y menos faltas) y, por último, sorteo.`;
    return `Puntos: ganar ${p.g}, empatar ${p.e}. Desempate: diferencia de gol, goles a favor, resultado entre ellos y juego limpio: menos tarjetas (${t.config.tarjetaAzul ? 'amarilla 1, azul 1,5, roja 3' : 'amarilla 1, roja 3'}) y, si siguen iguales, menos faltas acumuladas. Al final, sorteo.`;
  }

  function posicionesHTML(ctx) {
    const t = ctx.t, cfg = t.config;
    const hayLiga = t.partidos.some(p => p.fase === 'liga');
    if (cfg.formato === 'eliminacion') return llaveHTML(ctx) || '<div class="vacio-msg">Este torneo es de eliminación directa: mira la llave en Partidos.</div>';
    let h = '';
    if (cfg.formato === 'grupos') {
      const k = cfg.pasanPorGrupo || 2;
      for (const g of T.nombresGrupos(t)) {
        const filas = T.tabla(t, g);
        if (!filas.length) continue;
        h += `<div class="seccion">Grupo ${g}</div>` + tablaHTML(ctx, filas, k);
      }
      h += `<div class="leyenda"><span>Pasan ${k} por grupo a la fase final</span></div>`;
    } else {
      const n = Math.min(cfg.clasifican || 0, t.equipos.length);
      const tb = T.tabla(t);
      const term = T.ligaTerminada(t);
      h += tablaHTML(ctx, tb, n >= 2 ? n : 0);
      if (n >= 2) h += `<div class="leyenda"><span>Los ${n} primeros ${term ? 'pasaron' : 'pasan'} a la fase final${tb.length > n ? `; ${term ? 'quedaron' : 'quedan'} eliminados los demás` : ''}</span></div>`;
    }
    h += `<p class="nota">${ctx.esc(notaPuntos(t))}</p>`;
    if (t.llave) h += llaveHTML(ctx);
    return hayLiga || t.equipos.length ? h : '<div class="vacio-msg">Todavía no hay datos.</div>';
  }

  // Llave de eliminación en texto (rondas y cruces).
  function llaveHTML(ctx) {
    const t = ctx.t;
    if (!t.llave) return '';
    let h = '<div class="seccion">Llave</div>';
    for (const fase of t.llave.rondas.concat(t.config.tercerPuesto && t.llave.rondas.indexOf('semi') >= 0 ? ['tercero'] : [])) {
      const ps = t.partidos.filter(p => p.fase === fase).sort((a, b) => a.jornada - b.jornada);
      if (!ps.length) continue;
      h += `<p class="paso-t" style="margin:10px 4px 6px">${FASE[fase]}</p>` + ps.map(p => tarjetaPartido(ctx, p, ctx.attrPartido || 'data-ver')).join('');
    }
    return h;
  }

  function ranking(ctx, lista, campo, cols) {
    const esc = ctx.esc;
    if (!lista.length) return '<div class="vacio-msg">Todavía no hay datos.</div>';
    let pos = 0, prev = null;
    return `<div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Jugador</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>` +
      lista.map((s, i) => {
        if (s[campo] !== prev) { pos = i + 1; prev = s[campo]; }
        return `<tr><td class="pos">${pos}</td><td class="izq"><div class="eqc">${ctx.escudo(s.eq, 20)}<span>${esc(ctx.nombreJug(s.id))}</span></div></td>${cols.map(c => `<td class="${c[2] || ''}">${c[1](s)}</td>`).join('')}</tr>`;
      }).join('') + '</tbody></table></div>';
  }

  // Contenido de una sub-pestaña de Tablas.
  function tablasHTML(ctx, sub) {
    const t = ctx.t, esc = ctx.esc, f = fam(t);
    if (sub === 'posiciones') return posicionesHTML(ctx);
    const js = Object.values(T.estadisticasJugadores(t));
    if (sub === 'goleadores') {
      let h = ranking(ctx, js.filter(s => s.goles > 0).sort((a, b) => b.goles - a.goles || a.penales - b.penales), 'goles', [['Goles', s => s.goles, 'pts'], ['Pen.', s => s.penales + s.dobles]]);
      const sinAutor = t.partidos.reduce((n, p) => n + p.eventos.filter(e => e.tipo === 'gol' && !e.jugador).length, 0);
      if (sinAutor) h += `<p class="nota">${sinAutor} gol${sinAutor === 1 ? '' : 'es'} sin autor registrado.</p>`;
      return h;
    }
    if (sub === 'asistencias') return ranking(ctx, js.filter(s => s.asistencias > 0).sort((a, b) => b.asistencias - a.asistencias), 'asistencias', [['Asist.', s => s.asistencias, 'pts'], ['Goles', s => s.goles]]);
    if (sub === 'arqueros') {
      // Los goles en contra son del equipo: cualquier jugador puede atajar.
      const se = T.estadisticasEquipos(t);
      const l = t.equipos.map(e => se[e.id]).filter(s => s && s.pj > 0)
        .sort((a, b) => (a.gc / a.pj) - (b.gc / b.pj) || a.gc - b.gc || b.invicto - a.invicto || b.pj - a.pj);
      let h = '';
      if (!l.length) h = '<div class="vacio-msg">Todavía no hay partidos terminados.</div>';
      else {
        let pos = 0, prev = null;
        h = `<div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Equipo</th><th>PJ</th><th>GC</th><th>Prom.</th><th>Invicto</th></tr></thead><tbody>` +
          l.map((s, i) => { const k = (s.gc / s.pj).toFixed(3); if (k !== prev) { pos = i + 1; prev = k; } return `<tr><td class="pos">${pos}</td><td class="izq"><div class="eqc">${ctx.escudo(s.eq, 20)}<span>${esc(ctx.nombreEq(s.eq))}</span></div></td><td>${s.pj}</td><td class="pts">${s.gc}</td><td>${(s.gc / s.pj).toFixed(2)}</td><td>${s.invicto}</td></tr>`; }).join('') + '</tbody></table></div>';
        h += '<p class="nota">Valla menos vencida por equipo: cuenta todos los goles recibidos, sin importar quién estuvo en el arco. Orden: menos goles por partido, menos goles en total y más partidos invictos.</p>';
      }
      const arq = js.filter(s => s.pjArquero > 0).map(s => Object.assign({ prom: s.recibidos / s.pjArquero }, s)).sort((a, b) => a.prom - b.prom || b.pjArquero - a.pjArquero);
      if (arq.length) {
        h += '<div class="seccion">Arqueros registrados</div>' + ranking(ctx, arq, 'prom', [['PJ', s => s.pjArquero], ['GC', s => s.recibidos, 'pts'], ['Prom.', s => s.prom.toFixed(1)], ['Invicto', s => s.invictas]]);
        h += '<p class="nota">Solo para los partidos en que se eligió quién atajaba. Es informativo: la valla menos vencida es la del equipo.</p>';
      }
      return h;
    }
    if (sub === 'tejistas') {
      return ranking(ctx, js.filter(s => s.puntos > 0).sort((a, b) => b.puntos - a.puntos || b.monona - a.monona), 'puntos',
        [['Pts', s => s.puntos, 'pts'], ['Moñ.', s => s.monona], ['Emb.', s => s.embocinada], ['Mech.', s => s.mecha], ['Mano', s => s.mano]]);
    }
    if (sub === 'figuras' && f === 'tejo') {
      const l = js.filter(s => s.monona || s.embocinada || s.mecha).map(s => Object.assign({ fig: s.monona * 100 + s.embocinada * 10 + s.mecha }, s)).sort((a, b) => b.fig - a.fig);
      return ranking(ctx, l, 'fig', [['Moñonas', s => s.monona, 'pts'], ['Embocinadas', s => s.embocinada], ['Mechas', s => s.mecha]]) + '<p class="nota">Moñona 9 puntos, embocinada 6, mecha 3 y mano 1.</p>';
    }
    if (sub === 'equipos' && f === 'ajedrez') {
      const ps = t.partidos.filter(p => p.estado === 'finalizado').sort((a, b) => b.jornada - a.jornada);
      if (!ps.length) return '<div class="vacio-msg">Todavía no hay partidas terminadas.</div>';
      return `<div class="tabla-wrap"><table class="t"><thead><tr><th>Ronda</th><th class="izq">Blancas</th><th>Resultado</th><th class="izq">Negras</th></tr></thead><tbody>` +
        ps.map(p => `<tr><td class="pos">${p.jornada}</td><td class="izq">${esc(ctx.nombreEq(p.local))}</td><td class="pts">${resultadoAjedrez(p)}${p.wo ? '<small style="display:block;font-size:11px">no se presentó</small>' : ''}</td><td class="izq">${esc(ctx.nombreEq(p.visita))}</td></tr>`).join('') + '</tbody></table></div>';
    }
    if (sub === 'equipos' && f === 'tejo') {
      const tb = T.tabla(t);
      return `<div class="tabla-wrap"><table class="t"><thead><tr><th class="izq">${D.etiquetas(t).Uno}</th><th>PJ</th><th>Manos</th><th>Mechas</th><th>Emb.</th><th>Moñ.</th><th>PF</th></tr></thead><tbody>` +
        tb.map(x => { const fg = T.figurasTejo(x.eq, t.partidos.filter(p => p.estado === 'finalizado')); return `<tr><td class="izq"><div class="eqc">${ctx.escudo(x.eq, 20)}<span>${esc(ctx.nombreEq(x.eq))}</span></div></td><td>${x.pj}</td><td>${fg.mano}</td><td>${fg.mecha}</td><td>${fg.embocinada}</td><td>${fg.monona}</td><td class="pts">${x.gf}</td></tr>`; }).join('') + '</tbody></table></div>';
    }
    if (sub === 'anotadores') {
      return ranking(ctx, js.filter(s => s.puntos > 0).sort((a, b) => b.puntos - a.puntos), 'puntos',
        [['Pts', s => s.puntos, 'pts'], t.deporte === 'basket3x3' ? ['1', s => s.v1] : ['TL', s => s.v1], ['2', s => s.v2]].concat(t.deporte === 'basket3x3' ? [] : [['3', s => s.v3]]));
    }
    if (sub === 'lejanos') {
      const k = t.deporte === 'basket3x3' ? 'v2' : 'v3';
      return ranking(ctx, js.filter(s => s[k] > 0).sort((a, b) => b[k] - a[k]), k, [[t.deporte === 'basket3x3' ? 'Dobles' : 'Triples', s => s[k], 'pts'], ['Pts', s => s.puntos]]) +
        `<p class="nota">${t.deporte === 'basket3x3' ? 'Canastas de 2 puntos (desde fuera del arco).' : 'Canastas de 3 puntos.'}</p>`;
    }
    if (sub === 'faltas') {
      const lim = t.config.faltasPersonales || 0;
      return ranking(ctx, js.filter(s => s.faltas > 0).sort((a, b) => b.faltas - a.faltas), 'faltas', [['Faltas', s => s.faltas, 'pts']]) +
        (lim ? `<p class="nota">Un jugador sale del partido al llegar a ${lim} faltas personales.</p>` : '');
    }
    if (sub === 'disciplina') {
      const fechas = (n) => (n || 0) + (n === 1 ? ' fecha' : ' fechas');
      const susp = T.suspensiones(t);
      const conSusp = (t.config.amarillasSuspension || 0) > 0 || (t.config.fechasRoja || 0) > 0 || (t.config.fechasRojaDirecta || 0) > 0;
      const l = js.filter(s => s.amarillas || s.azules || s.rojas || (f === 'goles' && s.faltas)).map(s => Object.assign({ fpj: s.rojas * 3 + (s.azules || 0) * 1.5 + s.amarillas }, s)).sort((a, b) => b.fpj - a.fpj || b.faltas - a.faltas);
      const cols = [['<span class="tarj a"></span>', s => s.amarillas], ['<span class="tarj r"></span>', s => s.rojas]];
      if (t.config.tarjetaAzul) cols.splice(1, 0, ['<span class="tarj z"></span>', s => s.azules || 0]);
      if (f === 'goles') cols.push(['Faltas', s => s.faltas]);
      if (conSusp) cols.push(['', s => susp[s.id] && susp[s.id].pendientes > 0 ? `<span class="etq">${susp[s.id].expulsado ? 'Fuera del torneo' : 'Suspendido' + (susp[s.id].pendientes > 1 ? ' · ' + susp[s.id].pendientes + ' fechas' : '')}</span>` : (susp[s.id] && susp[s.id].amarillasAcum && t.config.amarillasSuspension ? `${susp[s.id].amarillasAcum}/${t.config.amarillasSuspension}` : '')]);
      let h = ranking(ctx, l, 'fpj', cols);
      const tb = T.tabla(t).slice().sort((a, b) => a.fp - b.fp || a.fa - b.fa);
      h = `<div class="seccion">Juego limpio por equipo</div><div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Equipo</th><th><span class="tarj a"></span></th>${t.config.tarjetaAzul ? '<th><span class="tarj z"></span></th>' : ''}<th><span class="tarj r"></span></th><th>Faltas</th><th>Pts</th></tr></thead><tbody>${tb.map((x, i) => `<tr><td class="pos">${i + 1}</td><td class="izq"><div class="eqc">${ctx.escudo(x.eq, 20)}<span>${esc(ctx.nombreEq(x.eq))}</span></div></td><td>${x.am}</td>${t.config.tarjetaAzul ? `<td>${x.az}</td>` : ''}<td>${x.ro}</td><td>${x.fa}</td><td class="pts">${String(x.fp).replace('.', ',')}</td></tr>`).join('')}</tbody></table></div>
        <p class="nota">Pts de juego limpio: amarilla 1, ${t.config.tarjetaAzul ? 'azul 1,5, ' : ''}roja 3 (menos es mejor).</p>
        <div class="seccion">Jugadores</div>` + h;
      if (conSusp) h += `<p class="nota">Suspensión: ${f === 'goles' ? `${t.config.tarjetaAzul ? '' : `doble amarilla = ${fechas(t.config.fechasRoja)}; `}roja directa = ${fechas(t.config.fechasRojaDirecta)}; expulsado por agresión = fuera del torneo` : `roja = ${fechas(t.config.fechasRoja)}`}; ${t.config.tarjetaAzul && t.config.azulesSuspension ? 'cada ' + t.config.azulesSuspension + ' azules = 1 fecha; ' : ''}${t.config.amarillasSuspension ? `cada ${t.config.amarillasSuspension} amarillas = 1 fecha` : 'las amarillas no suspenden'}.${t.config.borrarAmarillas !== false && t.config.amarillasSuspension && t.config.formato !== 'eliminacion' ? ' Al empezar la fase final se borran las amarillas acumuladas; las suspensiones pendientes se cumplen.' : ''}</p>`;
      return h;
    }
    if (sub === 'figuras') {
      return ranking(ctx, js.filter(s => s.mvp > 0).sort((a, b) => b.mvp - a.mvp), 'mvp', [['Figura', s => s.mvp, 'pts']].concat(f === 'goles' ? [['Goles', s => s.goles]] : f === 'baloncesto' ? [['Pts', s => s.puntos]] : []));
    }
    if (sub === 'equipos') {
      const se = T.estadisticasEquipos(t);
      const l = t.equipos.map(e => se[e.id]).filter(Boolean).sort((a, b) => b.gf - a.gf);
      const eqc = (id) => `<td class="izq"><div class="eqc">${ctx.escudo(id, 20)}<span>${esc(ctx.nombreEq(id))}</span></div></td>`;
      if (f === 'voleibol') {
        const tb = T.tabla(t);
        return `<div class="tabla-wrap"><table class="t"><thead><tr><th class="izq">Equipo</th><th>PJ</th><th>Sets G</th><th>Sets P</th><th>Puntos a favor</th><th>Puntos en contra</th></tr></thead><tbody>` +
          tb.map(x => `<tr>${eqc(x.eq)}<td>${x.pj}</td><td class="pts">${x.sg}</td><td>${x.sp}</td><td>${x.gf}</td><td>${x.gc}</td></tr>`).join('') + '</tbody></table></div><p class="nota">Solo partidos de la fase de todos contra todos o de grupos.</p>';
      }
      if (f === 'baloncesto') {
        return `<div class="tabla-wrap"><table class="t"><thead><tr><th class="izq">Equipo</th><th>PJ</th><th>PF</th><th>PC</th><th>PF/PJ</th><th>Faltas</th></tr></thead><tbody>` +
          l.map(s => `<tr>${eqc(s.eq)}<td>${s.pj}</td><td class="pts">${s.gf}</td><td>${s.gc}</td><td>${s.pj ? (s.gf / s.pj).toFixed(1) : '0'}</td><td>${s.faltas}</td></tr>`).join('') + '</tbody></table></div>';
      }
      return `<div class="tabla-wrap"><table class="t"><thead><tr><th class="izq">Equipo</th><th>PJ</th><th>GF</th><th>1T</th><th>2T</th><th>GC</th><th>Faltas</th><th>F/PJ</th><th>Invicto</th></tr></thead><tbody>` +
        l.map(s => `<tr>${eqc(s.eq)}<td>${s.pj}</td><td class="pts">${s.gf}</td><td>${s.gf1}</td><td>${s.gf2}</td><td>${s.gc}</td><td>${s.faltas}</td><td>${s.pj ? (s.faltas / s.pj).toFixed(1) : '0'}</td><td>${s.invicto}</td></tr>`).join('') +
        '</tbody></table></div><p class="nota">1T y 2T: goles a favor en la primera y la segunda mitad. F/PJ: faltas por partido.</p>';
    }
    return '';
  }

  // ---------- Línea de tiempo ----------
  const ICO_CAMBIO = '<svg viewBox="0 0 24 24"><path d="M7 20V5M3 9l4-4 4 4" stroke="var(--verde)"/><path d="M17 4v15M13 15l4 4 4-4" stroke="var(--rojo)"/></svg>';
  // Titulares y suplentes de los dos equipos, con el minuto de cada cambio. Vacío si no se eligieron.
  function alineacionesHTML(ctx, p) {
    const t = ctx.t, esc = ctx.esc;
    const hay = (eq) => p.titulares && Array.isArray(p.titulares[eq]) && p.titulares[eq].length;
    if (!hay(p.local) && !hay(p.visita)) return '';
    const col = (eq) => {
      const e = t.equipos.find(x => x.id === eq);
      if (!e || !hay(eq)) return `<div><h3>${esc(ctx.nombreEq(eq))}</h3><p class="nota">Sin alineación.</p></div>`;
      const tit = new Set(p.titulares[eq]), conv = p.convocados && Array.isArray(p.convocados[eq]) ? new Set(p.convocados[eq]) : null;
      const min = (x) => per(t, x.tiempo || 1) + ' ' + Math.floor((x.seg || 0) / 60) + '′';
      const marcas = (id) => p.eventos.filter(x => x.equipo === eq && x.tipo === 'cambio' && (x.jugador === id || x.sale === id)).map(x => (x.jugador === id ? '▲ ' : '▼ ') + min(x)).join(' ');
      const li = (j) => `<li><b>${j.numero == null ? '·' : esc(j.numero)}</b><span>${esc(j.nombre)}${j.arquero ? ' (A)' : ''}</span><small>${esc(marcas(j.id))}</small></li>`;
      const orden = (a, b) => (b.arquero - a.arquero) || ((a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
      const js = (e.jugadores || []).slice().sort(orden);
      const sup = js.filter(j => !tit.has(j.id) && (!conv || conv.has(j.id)));
      return `<div><h3>${esc(e.nombre)}</h3><div class="paso-t">Titulares</div><ul>${js.filter(j => tit.has(j.id)).map(li).join('')}</ul>${sup.length ? `<div class="paso-t">Suplentes</div><ul>${sup.map(li).join('')}</ul>` : ''}</div>`;
    };
    return `<div class="tarjeta"><h2>Alineaciones</h2><div class="alin">${col(p.local)}${col(p.visita)}</div></div>`;
  }
  function iconoEv(e) {
    if (e.tipo === 'gol' || e.tipo === 'autogol') return ICO.balon;
    if (e.tipo === 'canasta' || e.tipo === 'tejo') return `<b style="font-family:var(--disp);color:var(--naranja)">+${e.valor || 0}</b>`;
    if (e.tipo === 'amarilla') return '<span class="tarj a"></span>';
    if (e.tipo === 'azul') return '<span class="tarj z"></span>';
    if (e.tipo === 'roja') return '<span class="tarj r"></span>';
    if (e.tipo === 'tiempomuerto') return ICO.reloj;
    if (e.tipo === 'cambioarquero') return ICO.guante;
    if (e.tipo === 'cambio') return ICO_CAMBIO;
    return '<b style="font-family:var(--disp)">F</b>';
  }
  function textoEv(ctx, e) {
    const esc = ctx.esc, nj = (id) => esc(ctx.nombreJug(id));
    const MOD = { penal: 'de penal', doblepenal: 'de doble penal', tirolibre: 'de tiro libre' };
    switch (e.tipo) {
      case 'gol': return `<b>Gol</b> ${e.rapido ? '' : nj(e.jugador)} ${e.modo && MOD[e.modo] ? MOD[e.modo] : ''}${e.asistencia ? `<small>Asistencia: ${nj(e.asistencia)}</small>` : ''}`;
      case 'autogol': return `<b>Autogol</b> ${nj(e.jugador)}`;
      case 'canasta': return e.rapido ? `<b>${e.valor} puntos</b>` : `<b>${e.valor === 1 && ctx.t.deporte !== 'basket3x3' ? 'Tiro libre' : 'Canasta de ' + e.valor}</b> ${nj(e.jugador)}`;
      case 'tejo': return e.rapido ? `<b>${e.valor} puntos</b>` : `<b>${({ 1: 'Mano', 3: 'Mecha', 6: 'Embocinada', 9: 'Moñona' })[e.valor] || '+' + e.valor}</b> ${e.jugador ? nj(e.jugador) : ''}`;
      case 'falta': return `Falta ${e.jugador ? nj(e.jugador) : ''}`;
      case 'amarilla': return `Amarilla ${nj(e.jugador)}`;
      case 'azul': return `<b>Azul</b> ${nj(e.jugador)}${e.motivo === 'dobleamarilla' ? '<small>Doble amarilla</small>' : ''}`;
      case 'roja': return `<b>Roja</b> ${nj(e.jugador)}${{ dobleamarilla: ' <small>Doble amarilla</small>', directa: ' <small>Directa</small>', torneo: ' <small>Expulsado del torneo</small>' }[e.motivo] || ''}`;
      case 'tiempomuerto': return 'Tiempo muerto';
      case 'cambio': return `<b>Cambio</b> entra ${nj(e.jugador)}<small>Sale ${nj(e.sale)}</small>`;
      case 'cambioarquero': return `Arquero: ${nj(e.jugador)}`;
      default: return esc(e.tipo);
    }
  }
  function lineaTiempo(ctx, p, editable) {
    const t = ctx.t;
    const ev = p.eventos.filter(e => e.tipo !== 'punto').sort((a, b) => ((b.abs || 0) - (a.abs || 0)) || ((b.ts || 0) - (a.ts || 0)));
    if (!ev.length) return '<p class="nota" style="padding:10px 0">Aún no hay jugadas registradas.</p>';
    const vole = fam(t) === 'voleibol' || (fam(t) === 'tejo' && !(t.config.minutosTiempo > 0));
    return `<ul class="linea-t">${ev.map(e => `<li class="${e.equipo === p.visita ? 'der' : ''}" ${editable ? `data-ev="${ctx.esc(e.id)}"` : ''}>
      <span class="min">${e.rapido ? '' : per(t, e.tiempo || 1) + (vole ? '' : ' ' + ctx.fmt(e.seg || 0))}</span><span class="ico">${iconoEv(e)}</span>
      <span class="txt">${textoEv(ctx, e)}<small>${ctx.esc(ctx.nombreEq(e.equipo))}</small></span>${ctx.escudo(e.equipo, 18)}</li>`).join('')}</ul>`;
  }

  const api = { FASE, RANGO, nombreFase, per, ordenados, fechaTxt, detalleSets, num, resultadoAjedrez, tarjetaPartido, subtablas, tablasHTML,
    resultadoWO3x3, textoWO, posicionesHTML, llaveHTML, ranking, iconoEv, textoEv, lineaTiempo, notaPuntos, nombreCriterio, alineacionesHTML, ICO_CAMBIO };
  global.Vistas = api;
})(window);
