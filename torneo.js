/* Pitazo — lógica del torneo de fútbol sala (sin interfaz).
   Fixture todos contra todos, tabla con desempates, goleadores, arqueros,
   disciplina y suspensiones, y fase final (semifinales, tercer puesto y final). */
(function (global) {
  'use strict';

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // Reglas de juego del futsal (FIFA): 2 tiempos de 20 min de juego efectivo,
  // 1 tiempo muerto por equipo y por tiempo, desde la 6.ª falta acumulada en un
  // tiempo hay tiro libre directo sin barrera, expulsión = 2 min con uno menos.
  function configDefecto() {
    return {
      minutosTiempo: 20,
      minutosProrroga: 5,
      prorroga: true,            // en eliminación directa, si hay empate
      faltasSinCastigo: 5,       // desde la 6.ª: tiro libre directo sin barrera
      minutosInferioridad: 2,
      amarillasSuspension: 3,    // cada N amarillas acumuladas = 1 fecha
      fechasRoja: 1,
      puntos: { g: 3, e: 1, p: 0 },
      clasifican: 4,             // los mejores pasan a semifinal; el resto queda eliminado
      tercerPuesto: true,
      maxJugadores: 14           // 5 en pista + 9 suplentes
    };
  }

  function nuevoTorneo(nombre) {
    return {
      id: uid(), nombre: nombre || 'Torneo de fútbol sala', creado: Date.now(),
      config: configDefecto(), equipos: [], partidos: []
    };
  }

  function nuevoPartido(fase, jornada, local, visita) {
    return {
      id: uid(), fase: fase, jornada: jornada, local: local, visita: visita,
      estado: 'pendiente',
      reloj: { tiempo: 1, transcurrido: 0, corriendo: false, desde: null },
      eventos: [], arqueros: {}, mvp: null, penales: null, inicio: null, fin: null
    };
  }

  // Método del círculo: cada equipo juega una vez contra todos.
  function generarFixture(ids) {
    const lista = ids.slice();
    if (lista.length < 2) return [];
    if (lista.length % 2) lista.push(null); // null = descansa
    const n = lista.length;
    const rondas = [];
    let arr = lista.slice();
    for (let r = 0; r < n - 1; r++) {
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        if (a === null || b === null) continue;
        // alternar localía para que no siempre sea local el mismo
        const voltear = i === 0 ? (r % 2 === 1) : (i % 2 === 1);
        const par = voltear ? [b, a] : [a, b];
        rondas.push({ jornada: r + 1, local: par[0], visita: par[1] });
      }
      arr = [arr[0]].concat([arr[n - 1]], arr.slice(1, n - 1));
    }
    return rondas;
  }

  function otro(p, eq) { return eq === p.local ? p.visita : p.local; }

  function marcador(p) {
    const m = {}; m[p.local] = 0; m[p.visita] = 0;
    for (const e of p.eventos) {
      if (e.tipo === 'gol') m[e.equipo]++;
      else if (e.tipo === 'autogol') m[otro(p, e.equipo)]++;
    }
    return m;
  }

  function duracionTiempo(cfg, t) {
    return (t <= 2 ? cfg.minutosTiempo : cfg.minutosProrroga) * 60;
  }

  // Segundos de juego transcurridos desde el inicio del partido.
  function absoluto(cfg, tiempo, seg) {
    let s = 0;
    for (let t = 1; t < tiempo; t++) s += duracionTiempo(cfg, t);
    return s + seg;
  }

  // Faltas acumuladas: se cuentan por tiempo; las del 2.º tiempo siguen en la prórroga.
  function faltasAcumuladas(p, eq, tiempo) {
    const cuenta = tiempo >= 2 ? (t) => t >= 2 : (t) => t === 1;
    return p.eventos.filter(e => e.tipo === 'falta' && e.equipo === eq && cuenta(e.tiempo)).length;
  }

  function tiemposMuertos(p, eq, tiempo) {
    return p.eventos.filter(e => e.tipo === 'tiempomuerto' && e.equipo === eq && e.tiempo === tiempo).length;
  }

  // Ganador en eliminación directa (marcador y, si hace falta, penales).
  function ganador(p) {
    if (p.estado !== 'finalizado') return null;
    const m = marcador(p);
    if (m[p.local] !== m[p.visita]) return m[p.local] > m[p.visita] ? p.local : p.visita;
    if (p.penales && p.penales[p.local] !== p.penales[p.visita]) {
      return p.penales[p.local] > p.penales[p.visita] ? p.local : p.visita;
    }
    return null;
  }
  function perdedor(p) { const g = ganador(p); return g ? otro(p, g) : null; }

  function finalizadosLiga(t) {
    return t.partidos.filter(p => p.fase === 'liga' && p.estado === 'finalizado');
  }

  function puntosJuegoLimpio(t, eq, partidos) {
    let fp = 0;
    for (const p of partidos) {
      for (const e of p.eventos) {
        if (e.equipo !== eq) continue;
        if (e.tipo === 'amarilla') fp += 1;
        else if (e.tipo === 'roja') fp += 3;
      }
    }
    return fp;
  }

  function filaVacia(eq) {
    return { eq: eq, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0, fp: 0, forma: [] };
  }

  function sumar(filas, p, pts) {
    const m = marcador(p);
    const a = filas[p.local], b = filas[p.visita];
    if (!a || !b) return;
    const ga = m[p.local], gb = m[p.visita];
    a.pj++; b.pj++;
    a.gf += ga; a.gc += gb; b.gf += gb; b.gc += ga;
    if (ga > gb) { a.pg++; b.pp++; a.pts += pts.g; b.pts += pts.p; a.forma.push('G'); b.forma.push('P'); }
    else if (ga < gb) { b.pg++; a.pp++; b.pts += pts.g; a.pts += pts.p; b.forma.push('G'); a.forma.push('P'); }
    else { a.pe++; b.pe++; a.pts += pts.e; b.pts += pts.e; a.forma.push('E'); b.forma.push('E'); }
  }

  // Tabla de posiciones. Desempate: puntos, diferencia de gol, goles a favor,
  // resultado entre los empatados, juego limpio (menos puntos) y orden alfabético.
  function tabla(t) {
    const pts = t.config.puntos;
    const filas = {};
    for (const e of t.equipos) filas[e.id] = filaVacia(e.id);
    const jugados = finalizadosLiga(t).slice().sort((x, y) => (x.fin || 0) - (y.fin || 0));
    for (const p of jugados) sumar(filas, p, pts);
    for (const id in filas) {
      filas[id].dg = filas[id].gf - filas[id].gc;
      filas[id].fp = puntosJuegoLimpio(t, id, jugados);
      filas[id].forma = filas[id].forma.slice(-5);
    }
    const nombre = {};
    for (const e of t.equipos) nombre[e.id] = e.nombre || '';
    const base = (x, y) => (y.pts - x.pts) || (y.dg - x.dg) || (y.gf - x.gf);
    const lista = Object.values(filas).sort(base);
    // desempatar grupos con mismos puntos, DG y GF
    const salida = [];
    let i = 0;
    while (i < lista.length) {
      let j = i + 1;
      while (j < lista.length && base(lista[i], lista[j]) === 0) j++;
      const grupo = lista.slice(i, j);
      if (grupo.length > 1) {
        const ids = grupo.map(f => f.eq);
        const mini = {};
        for (const id of ids) mini[id] = filaVacia(id);
        for (const p of jugados) {
          if (ids.indexOf(p.local) >= 0 && ids.indexOf(p.visita) >= 0) sumar(mini, p, pts);
        }
        for (const id of ids) mini[id].dg = mini[id].gf - mini[id].gc;
        grupo.sort((x, y) =>
          (mini[y.eq].pts - mini[x.eq].pts) || (mini[y.eq].dg - mini[x.eq].dg) ||
          (x.fp - y.fp) || nombre[x.eq].localeCompare(nombre[y.eq], 'es'));
      }
      salida.push.apply(salida, grupo);
      i = j;
    }
    salida.forEach((f, k) => { f.pos = k + 1; });
    return salida;
  }

  function buscarJugador(t, jid) {
    for (const e of t.equipos) {
      const j = (e.jugadores || []).find(x => x.id === jid);
      if (j) return { jugador: j, equipo: e };
    }
    return null;
  }

  function jugadas(t) { return t.partidos.filter(p => p.estado === 'finalizado' || p.estado === 'envivo'); }

  // Estadísticas por jugador (incluye el partido en vivo).
  function estadisticasJugadores(t) {
    const s = {};
    const fila = (jid, eq) => {
      if (!s[jid]) {
        s[jid] = { id: jid, eq: eq, goles: 0, penales: 0, dobles: 0, autogoles: 0, asistencias: 0,
          amarillas: 0, rojas: 0, faltas: 0, mvp: 0, pjArquero: 0, recibidos: 0, invictas: 0 };
      }
      return s[jid];
    };
    for (const p of jugadas(t)) {
      const m = marcador(p);
      for (const e of p.eventos) {
        if (e.jugador) {
          const f = fila(e.jugador, e.equipo);
          if (e.tipo === 'gol') {
            f.goles++;
            if (e.modo === 'penal') f.penales++;
            if (e.modo === 'doblepenal') f.dobles++;
          } else if (e.tipo === 'autogol') f.autogoles++;
          else if (e.tipo === 'amarilla') f.amarillas++;
          else if (e.tipo === 'roja') f.rojas++;
          else if (e.tipo === 'falta') f.faltas++;
        }
        if (e.tipo === 'gol' && e.asistencia) fila(e.asistencia, e.equipo).asistencias++;
        // gol recibido: se carga al arquero que estaba en la cancha en ese momento
        if (e.tipo === 'gol' || e.tipo === 'autogol') {
          const contra = e.tipo === 'gol' ? otro(p, e.equipo) : e.equipo;
          const arq = arqueroEnCancha(p, contra, e.abs || 0) || arqueroPorDefecto(t, contra);
          if (arq) fila(arq, contra).recibidos++;
        }
      }
      for (const eq of [p.local, p.visita]) {
        let arqs = arquerosDelPartido(p, eq);
        if (!arqs.length && arqueroPorDefecto(t, eq)) arqs = [arqueroPorDefecto(t, eq)];
        for (const a of arqs) fila(a, eq).pjArquero++;
        if (p.estado === 'finalizado' && arqs.length === 1 && m[otro(p, eq)] === 0) fila(arqs[0], eq).invictas++;
      }
      if (p.estado === 'finalizado' && p.mvp) {
        const b = buscarJugador(t, p.mvp);
        if (b) fila(p.mvp, b.equipo.id).mvp++;
      }
    }
    return s;
  }

  // Si en un partido no se eligió arquero, se usa el jugador marcado como arquero en la plantilla.
  function arqueroPorDefecto(t, eq) {
    const e = t.equipos.find(x => x.id === eq);
    const a = e && (e.jugadores || []).find(j => j.arquero);
    return a ? a.id : null;
  }

  function arquerosDelPartido(p, eq) {
    const lista = [];
    if (p.arqueros && p.arqueros[eq]) lista.push(p.arqueros[eq]);
    for (const e of p.eventos) {
      if (e.tipo === 'cambioarquero' && e.equipo === eq && e.jugador && lista.indexOf(e.jugador) < 0) lista.push(e.jugador);
    }
    return lista;
  }

  // Arquero en la cancha en un momento dado (segundos absolutos de juego).
  function arqueroEnCancha(p, eq, abs) {
    let a = p.arqueros ? p.arqueros[eq] || null : null;
    for (const e of p.eventos) {
      if (e.tipo === 'cambioarquero' && e.equipo === eq && (e.abs || 0) <= abs) a = e.jugador;
    }
    return a;
  }

  function partidosDelEquipo(t, eq) {
    return t.partidos.filter(p => p.local === eq || p.visita === eq);
  }

  // Suspensiones: roja = N fechas; cada X amarillas acumuladas = 1 fecha.
  // Las amarillas de un partido donde el jugador terminó expulsado no se acumulan.
  function suspensiones(t) {
    const cfg = t.config;
    const res = {}; // jid -> { pendientes, cumplidas: [pid], amarillasAcum, motivo }
    for (const eq of t.equipos) {
      const jugados = partidosDelEquipo(t, eq.id).filter(p => p.estado === 'finalizado')
        .sort((a, b) => (a.fin || 0) - (b.fin || 0));
      for (const j of (eq.jugadores || [])) {
        const r = { pendientes: 0, cumplidas: [], amarillasAcum: 0, motivo: '' };
        for (const p of jugados) {
          if (r.pendientes > 0) { r.pendientes--; r.cumplidas.push(p.id); }
          const ev = p.eventos.filter(e => e.jugador === j.id);
          const rojas = ev.filter(e => e.tipo === 'roja').length;
          const amar = ev.filter(e => e.tipo === 'amarilla').length;
          if (rojas) { r.pendientes += cfg.fechasRoja * rojas; r.motivo = 'tarjeta roja'; }
          else if (amar) {
            r.amarillasAcum += amar;
            while (cfg.amarillasSuspension > 0 && r.amarillasAcum >= cfg.amarillasSuspension) {
              r.amarillasAcum -= cfg.amarillasSuspension;
              r.pendientes++;
              r.motivo = cfg.amarillasSuspension + ' amarillas';
            }
          }
        }
        res[j.id] = r;
      }
    }
    return res;
  }

  function suspendidosPara(t, p) {
    // jugadores que deben cumplir fecha en este partido (si aún no se ha jugado)
    if (p.estado === 'finalizado') return [];
    const s = suspensiones(t);
    const out = [];
    for (const eqId of [p.local, p.visita]) {
      const eq = t.equipos.find(e => e.id === eqId);
      if (!eq) continue;
      for (const j of (eq.jugadores || [])) {
        if (s[j.id] && s[j.id].pendientes > 0) out.push({ jugador: j, equipo: eq, motivo: s[j.id].motivo });
      }
    }
    return out;
  }

  function estadisticasEquipos(t) {
    const r = {};
    for (const e of t.equipos) {
      r[e.id] = { eq: e.id, pj: 0, gf: 0, gc: 0, gf1: 0, gf2: 0, gfP: 0, faltas: 0, amarillas: 0, rojas: 0,
        tiemposMuertos: 0, invicto: 0 };
    }
    for (const p of t.partidos.filter(x => x.estado === 'finalizado')) {
      const m = marcador(p);
      for (const eq of [p.local, p.visita]) {
        if (!r[eq]) continue;
        r[eq].pj++; r[eq].gf += m[eq]; r[eq].gc += m[otro(p, eq)];
        if (m[otro(p, eq)] === 0) r[eq].invicto++;
      }
      for (const e of p.eventos) {
        let eq = e.equipo;
        if (e.tipo === 'gol' || e.tipo === 'autogol') {
          if (e.tipo === 'autogol') eq = otro(p, e.equipo);
          if (!r[eq]) continue;
          if (e.tiempo === 1) r[eq].gf1++; else if (e.tiempo === 2) r[eq].gf2++; else r[eq].gfP++;
          continue;
        }
        if (!r[eq]) continue;
        if (e.tipo === 'falta') r[eq].faltas++;
        else if (e.tipo === 'amarilla') r[eq].amarillas++;
        else if (e.tipo === 'roja') r[eq].rojas++;
        else if (e.tipo === 'tiempomuerto') r[eq].tiemposMuertos++;
      }
    }
    return r;
  }

  // ---------- Fases ----------
  function ligaTerminada(t) {
    const liga = t.partidos.filter(p => p.fase === 'liga');
    return liga.length > 0 && liga.every(p => p.estado === 'finalizado');
  }

  function hayFase(t, fase) { return t.partidos.some(p => p.fase === fase); }

  function clasificados(t) {
    const n = Math.min(t.config.clasifican, t.equipos.length);
    return tabla(t).slice(0, n).map(f => f.eq);
  }

  // ¿Ya se puede armar la fase final? (todos los partidos de liga jugados y aún no hay fase final)
  function puedeArmarFaseFinal(t) {
    return ligaTerminada(t) && !hayFase(t, 'semi') && !hayFase(t, 'final') && clasificados(t).length >= 2;
  }

  // Semifinales (1.º vs 4.º y 2.º vs 3.º) o final directa: se arman cuando el organizador lo pide,
  // porque el calendario puede seguir creciendo a mano.
  function armarFaseFinal(t) {
    const nuevos = [];
    if (!puedeArmarFaseFinal(t)) return nuevos;
    const cl = clasificados(t);
    if (cl.length >= 4) {
      nuevos.push(nuevoPartido('semi', 1, cl[0], cl[3]));
      nuevos.push(nuevoPartido('semi', 2, cl[1], cl[2]));
    } else {
      nuevos.push(nuevoPartido('final', 1, cl[0], cl[1]));
    }
    t.partidos.push.apply(t.partidos, nuevos);
    return nuevos;
  }

  // Después de las semifinales se arman solos la final y el tercer puesto.
  function avanzarFase(t) {
    const nuevos = [];
    if (hayFase(t, 'semi') && !hayFase(t, 'final')) {
      const semis = t.partidos.filter(p => p.fase === 'semi').sort((a, b) => a.jornada - b.jornada);
      if (semis.length === 2 && semis.every(p => ganador(p))) {
        if (t.config.tercerPuesto) nuevos.push(nuevoPartido('tercero', 1, perdedor(semis[0]), perdedor(semis[1])));
        nuevos.push(nuevoPartido('final', 1, ganador(semis[0]), ganador(semis[1])));
      }
    }
    t.partidos.push.apply(t.partidos, nuevos);
    return nuevos;
  }

  // Si quedan partidos de liga por jugar, la fase final que no ha empezado se quita
  // (pudo armarse antes de tiempo). Devuelve cuántos partidos quitó.
  function limpiarFaseFinal(t) {
    const liga = t.partidos.filter(p => p.fase === 'liga');
    if (!liga.length || ligaTerminada(t)) return 0;
    const fin = t.partidos.filter(p => p.fase !== 'liga');
    if (!fin.length || fin.some(p => p.estado !== 'pendiente')) return 0;
    t.partidos = t.partidos.filter(p => p.fase === 'liga');
    return fin.length;
  }

  function campeon(t) {
    const f = t.partidos.find(p => p.fase === 'final');
    return f ? ganador(f) : null;
  }

  // ¿El partido necesita prórroga o penales para definir?
  function esEliminatoria(p) { return p.fase !== 'liga'; }

  // Expulsiones activas: el equipo juega con uno menos durante N minutos de juego,
  // salvo que el rival le marque un gol antes.
  function inferioridades(cfg, p, absAhora) {
    const lim = (cfg.minutosInferioridad || 2) * 60;
    const activas = [];
    for (const e of p.eventos) {
      if (e.tipo !== 'roja') continue;
      const desde = e.abs || 0;
      const hasta = desde + lim;
      if (absAhora >= hasta) continue;
      const golRival = p.eventos.some(g => (g.abs || 0) >= desde && (g.abs || 0) <= absAhora &&
        ((g.tipo === 'gol' && g.equipo !== e.equipo) || (g.tipo === 'autogol' && g.equipo === e.equipo)) && g.id !== e.id);
      if (golRival) continue;
      activas.push({ equipo: e.equipo, restante: hasta - absAhora, evento: e });
    }
    return activas;
  }

  const api = {
    uid, configDefecto, nuevoTorneo, nuevoPartido, generarFixture, marcador, otro,
    duracionTiempo, absoluto, faltasAcumuladas, tiemposMuertos, ganador, perdedor, tabla,
    estadisticasJugadores, estadisticasEquipos, arqueroEnCancha, arquerosDelPartido,
    suspensiones, suspendidosPara, ligaTerminada, clasificados, avanzarFase, campeon,
    puedeArmarFaseFinal, armarFaseFinal, limpiarFaseFinal, arqueroPorDefecto,
    esEliminatoria, inferioridades, buscarJugador
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Torneo = api;
})(typeof window !== 'undefined' ? window : this);
