/* Pitazo — piezas de interfaz compartidas por Pitazo y Pitazo Monitor:
   tarjetas de partido, tablas por deporte, rankings y línea de tiempo.
   Reciben un contexto: { t, esc, escudo(id, tam), nombreEq(id), nombreJug(id), fmt(seg) }. */
(function (global) {
  'use strict';

  const T = global.Torneo, D = global.Deportes;

  const FASE = { liga: 'Todos contra todos', dieciseisavos: 'Dieciseisavos', octavos: 'Octavos de final', cuartos: 'Cuartos de final',
    semi: 'Semifinal', tercero: 'Tercer puesto', final: 'Final' };
  const RANGO = { liga: 0, dieciseisavos: 1, octavos: 2, cuartos: 3, semi: 4, tercero: 5, final: 6 };

  const ICO = {
    balon: '<svg class="balon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/></svg>',
    reloj: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
    guante: '<svg viewBox="0 0 24 24"><path d="M7 21v-7l-2-3V7a1.5 1.5 0 0 1 3 0v3V4a1.5 1.5 0 0 1 3 0v6V3a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v9c0 3-2 5-4 6v1z"/></svg>'
  };

  function fam(t) { return D.familia(t); }

  function nombreFase(p) {
    if (p.fase === 'liga') return (p.grupo ? 'Grupo ' + p.grupo + ' · ' : '') + 'Jornada ' + p.jornada;
    return FASE[p.fase] + (['dieciseisavos', 'octavos', 'cuartos', 'semi'].indexOf(p.fase) >= 0 ? ' ' + p.jornada : '');
  }

  // Etiqueta del periodo: 1T/2T y PR (goles), 1C…4C y PR (baloncesto), Set n (voleibol).
  function per(t, tiempo) {
    const f = fam(t), n = t.config.periodos || 2;
    if (f === 'voleibol') return 'Set ' + tiempo;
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
    return T.setsDe(p, t.config).filter(s => s.l || s.v).map(s => s.l + '-' + s.v).join(' · ');
  }

  // Tarjeta de un partido. attr: nombre del atributo con el id (data-partido, data-ver, data-editar).
  function tarjetaPartido(ctx, p, attr, extraClase) {
    const t = ctx.t, esc = ctx.esc;
    const m = T.marcador(p, t);
    const g = T.ganador(p, t);
    const res = p.estado === 'pendiente' ? 'vs' : `${m[p.local]} - ${m[p.visita]}`;
    const est = p.estado === 'envivo' ? '● En juego' : p.estado === 'finalizado' ? 'Final' : nombreFase(p);
    let sub = '';
    if (p.penales) sub = `<div class="pen">Penales ${p.penales[p.local]}-${p.penales[p.visita]}</div>`;
    else if (fam(t) === 'voleibol' && p.estado !== 'pendiente') sub = `<div class="pen">${esc(detalleSets(t, p))}</div>`;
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
    if (f === 'voleibol') return { posiciones: 'Posiciones', disciplina: 'Disciplina', figuras: 'Figuras', equipos: 'Equipos' };
    return { posiciones: 'Posiciones', goleadores: 'Goleadores', asistencias: 'Asistencias', arqueros: 'Valla menos vencida', disciplina: 'Juego limpio', figuras: 'Figuras', equipos: 'Equipos' };
  }

  function forma(f) { return `<div class="forma">${f.forma.map(x => `<i class="${x === 'G' ? 'G' : x === 'E' ? 'E' : 'P'}"></i>`).join('')}</div>`; }
  function signo(n) { return (n > 0 ? '+' : '') + n; }

  function tablaHTML(ctx, filas, corte) {
    const t = ctx.t, esc = ctx.esc, f = fam(t);
    const eqc = (id) => `<td class="izq"><div class="eqc">${ctx.escudo(id, 22)}<span>${esc(ctx.nombreEq(id))}</span></div></td>`;
    const clase = (x) => `${corte ? (x.pos <= corte ? 'clasif' : 'fuera') : ''} ${corte && x.pos === corte && filas.length > corte ? 'corte' : ''}`;
    let cab, fila;
    if (f === 'voleibol') {
      cab = '<th>PJ</th><th>G</th><th>P</th><th>Sets</th><th>Puntos</th><th>Pts</th><th>Últimos</th>';
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pp}</td><td>${x.sg}-${x.sp}</td><td>${x.gf}-${x.gc}</td><td class="pts">${x.pts}</td><td>${forma(x)}</td>`;
    } else if (f === 'baloncesto') {
      cab = '<th>PJ</th><th>G</th><th>P</th><th>PF</th><th>PC</th><th>Dif</th><th>Pts</th><th>Últimos</th>';
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pp}</td><td>${x.gf}</td><td>${x.gc}</td><td>${signo(x.dg)}</td><td class="pts">${x.pts}</td><td>${forma(x)}</td>`;
    } else {
      cab = '<th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th>Pts</th><th>Últimos</th>';
      fila = (x) => `<td>${x.pj}</td><td>${x.pg}</td><td>${x.pe}</td><td>${x.pp}</td><td>${x.gf}</td><td>${x.gc}</td><td>${signo(x.dg)}</td><td class="pts">${x.pts}</td><td>${forma(x)}</td>`;
    }
    return `<div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Equipo</th>${cab}</tr></thead><tbody>` +
      filas.map(x => `<tr class="${clase(x)}"><td class="pos">${x.pos}</td>${eqc(x.eq)}${fila(x)}</tr>`).join('') + '</tbody></table></div>';
  }

  function notaPuntos(t) {
    const f = fam(t), p = t.config.puntos;
    if (f === 'voleibol') return `Orden: partidos ganados, puntos (ganar sin llegar al set decisivo ${p.g}; en el decisivo ${p.g5 != null ? p.g5 : 2} al ganador y ${p.p5 != null ? p.p5 : 1} al perdedor), relación de sets, relación de puntos y juego limpio.`;
    if (f === 'baloncesto') return `Puntos: ${p.g} por ganar y ${p.p} por perder. Desempate: resultado entre ellos, diferencia, puntos a favor y juego limpio (menos tarjetas y menos faltas).`;
    return `Puntos: ganar ${p.g}, empatar ${p.e}. Desempate: diferencia de gol, goles a favor, resultado entre ellos y juego limpio: menos tarjetas (amarilla 1, roja 3) y, si siguen iguales, menos faltas acumuladas.`;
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
      const susp = T.suspensiones(t);
      const conSusp = (t.config.amarillasSuspension || 0) > 0 || (t.config.fechasRoja || 0) > 0;
      const l = js.filter(s => s.amarillas || s.rojas || (f === 'goles' && s.faltas)).map(s => Object.assign({ fpj: s.rojas * 3 + s.amarillas }, s)).sort((a, b) => b.fpj - a.fpj || b.faltas - a.faltas);
      const cols = [['<span class="tarj a"></span>', s => s.amarillas], ['<span class="tarj r"></span>', s => s.rojas]];
      if (f === 'goles') cols.push(['Faltas', s => s.faltas]);
      if (conSusp) cols.push(['', s => susp[s.id] && susp[s.id].pendientes > 0 ? '<span class="etq">Suspendido</span>' : (susp[s.id] && susp[s.id].amarillasAcum && t.config.amarillasSuspension ? `${susp[s.id].amarillasAcum}/${t.config.amarillasSuspension}` : '')]);
      let h = ranking(ctx, l, 'fpj', cols);
      const tb = T.tabla(t).slice().sort((a, b) => a.fp - b.fp || a.fa - b.fa);
      h = `<div class="seccion">Juego limpio por equipo</div><div class="tabla-wrap"><table class="t"><thead><tr><th>#</th><th class="izq">Equipo</th><th><span class="tarj a"></span></th><th><span class="tarj r"></span></th><th>Faltas</th><th>Pts</th></tr></thead><tbody>${tb.map((x, i) => `<tr><td class="pos">${i + 1}</td><td class="izq"><div class="eqc">${ctx.escudo(x.eq, 20)}<span>${esc(ctx.nombreEq(x.eq))}</span></div></td><td>${x.am}</td><td>${x.ro}</td><td>${x.fa}</td><td class="pts">${x.fp}</td></tr>`).join('')}</tbody></table></div>
        <p class="nota">Pts de juego limpio: amarilla 1, roja 3 (menos es mejor). Con igualdad, gana el que tenga menos faltas acumuladas. Es el último criterio de desempate de la tabla.</p>
        <div class="seccion">Jugadores</div>` + h;
      if (conSusp) h += `<p class="nota">Suspensión: roja = ${t.config.fechasRoja} fecha; cada ${t.config.amarillasSuspension} amarillas = 1 fecha.</p>`;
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
  function iconoEv(e) {
    if (e.tipo === 'gol' || e.tipo === 'autogol') return ICO.balon;
    if (e.tipo === 'canasta') return `<b style="font-family:var(--disp);color:var(--naranja)">+${e.valor || 0}</b>`;
    if (e.tipo === 'amarilla') return '<span class="tarj a"></span>';
    if (e.tipo === 'roja') return '<span class="tarj r"></span>';
    if (e.tipo === 'tiempomuerto') return ICO.reloj;
    if (e.tipo === 'cambioarquero') return ICO.guante;
    return '<b style="font-family:var(--disp)">F</b>';
  }
  function textoEv(ctx, e) {
    const esc = ctx.esc, nj = (id) => esc(ctx.nombreJug(id));
    const MOD = { penal: 'de penal', doblepenal: 'de doble penal', tirolibre: 'de tiro libre' };
    switch (e.tipo) {
      case 'gol': return `<b>Gol</b> ${e.rapido ? '' : nj(e.jugador)} ${e.modo && MOD[e.modo] ? MOD[e.modo] : ''}${e.asistencia ? `<small>Asistencia: ${nj(e.asistencia)}</small>` : ''}`;
      case 'autogol': return `<b>Autogol</b> ${nj(e.jugador)}`;
      case 'canasta': return e.rapido ? `<b>${e.valor} puntos</b>` : `<b>${e.valor === 1 && ctx.t.deporte !== 'basket3x3' ? 'Tiro libre' : 'Canasta de ' + e.valor}</b> ${nj(e.jugador)}`;
      case 'falta': return `Falta ${e.jugador ? nj(e.jugador) : ''}`;
      case 'amarilla': return `Amarilla ${nj(e.jugador)}`;
      case 'roja': return `<b>Roja</b> ${nj(e.jugador)}${e.motivo === 'dobleamarilla' ? '<small>Doble amarilla</small>' : ''}`;
      case 'tiempomuerto': return 'Tiempo muerto';
      case 'cambioarquero': return `Arquero: ${nj(e.jugador)}`;
      default: return esc(e.tipo);
    }
  }
  function lineaTiempo(ctx, p, editable) {
    const t = ctx.t;
    const ev = p.eventos.filter(e => e.tipo !== 'punto').sort((a, b) => ((b.abs || 0) - (a.abs || 0)) || ((b.ts || 0) - (a.ts || 0)));
    if (!ev.length) return '<p class="nota" style="padding:10px 0">Aún no hay jugadas registradas.</p>';
    const vole = fam(t) === 'voleibol';
    return `<ul class="linea-t">${ev.map(e => `<li class="${e.equipo === p.visita ? 'der' : ''}" ${editable ? `data-ev="${ctx.esc(e.id)}"` : ''}>
      <span class="min">${e.rapido ? '' : per(t, e.tiempo || 1) + (vole ? '' : ' ' + ctx.fmt(e.seg || 0))}</span><span class="ico">${iconoEv(e)}</span>
      <span class="txt">${textoEv(ctx, e)}<small>${ctx.esc(ctx.nombreEq(e.equipo))}</small></span>${ctx.escudo(e.equipo, 18)}</li>`).join('')}</ul>`;
  }

  const api = { FASE, RANGO, nombreFase, per, ordenados, fechaTxt, detalleSets, tarjetaPartido, subtablas, tablasHTML,
    posicionesHTML, llaveHTML, ranking, iconoEv, textoEv, lineaTiempo, notaPuntos };
  global.Vistas = api;
})(window);
