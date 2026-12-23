/* Pitazo — lógica de torneos multideporte (sin interfaz).
   Calendario (todos contra todos a 1 o 2 vueltas, grupos, eliminación directa), marcadores por
   deporte, tablas con desempates, estadísticas, disciplina y llaves de eliminación. */
(function (global) {
  'use strict';

  const D = (typeof module !== 'undefined' && module.exports) ? require('./deportes.js') : global.Deportes;

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // Último desempate: sorteo. Si el organizador hizo un sorteo (t.sorteo, lista de ids) se usa
  // ese orden; si no, un número fijo que sale del torneo y del equipo, igual en la app y en el
  // monitor, en vez del orden alfabético que favorecía siempre a los mismos nombres.
  function claveSorteo(t, id) {
    if (Array.isArray(t.sorteo)) { const k = t.sorteo.indexOf(id); if (k >= 0) return k; }
    let h = 2166136261;
    const s = String(t.id || '') + ':' + id;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return 1000 + h / 4294967296;
  }

  const ELIM = ['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi', 'tercero', 'final'];
  const RONDAS_POR_TAMANO = { 2: ['final'], 4: ['semi', 'final'], 8: ['cuartos', 'semi', 'final'],
    16: ['octavos', 'cuartos', 'semi', 'final'], 32: ['dieciseisavos', 'octavos', 'cuartos', 'semi', 'final'],
    64: ['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semi', 'final'] };
  const MAX_LLAVE = 64; // más equipos no caben en una eliminación directa

  function configDefecto(deporte) { return D.configDe(deporte || 'futsal'); }

  // Completa la configuración (torneos de versiones anteriores eran todos de fútbol sala).
  function normalizar(t) {
    if (!t.deporte) t.deporte = 'futsal';
    const previa = t.config || {};
    t.config = Object.assign(configDefecto(t.deporte), previa);
    // Torneos creados antes de estas reglas: conservan las que tenían.
    if (previa.tarjetaAzul === undefined && t.partidos && t.partidos.length) t.config.tarjetaAzul = false;
    if (previa.puntoOro !== undefined && previa.puntoEstrella === undefined) t.config.puntoEstrella = false;
    if (!t.config.puntos) t.config.puntos = configDefecto(t.deporte).puntos;
    if (!t.llave) legadoLlave(t);
    return t;
  }

  function nuevoTorneo(nombre, deporte) {
    const dep = D.DEPORTES[deporte] ? deporte : 'futsal';
    return {
      id: uid(), nombre: nombre || 'Torneo de ' + D.deporte(dep).corto.toLowerCase(), creado: Date.now(),
      deporte: dep, config: configDefecto(dep), equipos: [], partidos: []
    };
  }

  function nuevoPartido(fase, jornada, local, visita, grupo) {
    const p = {
      id: uid(), fase: fase, jornada: jornada, local: local, visita: visita,
      estado: 'pendiente',
      reloj: { tiempo: 1, transcurrido: 0, corriendo: false, desde: null },
      eventos: [], arqueros: {}, mvp: null, penales: null, inicio: null, fin: null
    };
    if (grupo) p.grupo = grupo;
    return p;
  }

  // ---------- Calendario ----------
  // Método del círculo: cada equipo juega una vez contra todos.
  function generarFixture(ids) {
    const lista = ids.slice();
    if (lista.length < 2) return [];
    // null = descansa. Va fijo en la primera posición: así cada equipo queda con la misma
    // cantidad de partidos de local y de visitante cuando el número de equipos es impar.
    if (lista.length % 2) lista.unshift(null);
    const n = lista.length;
    const rondas = [];
    let arr = lista.slice();
    for (let r = 0; r < n - 1; r++) {
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        if (a === null || b === null) continue;
        const voltear = i === 0 ? (r % 2 === 1) : (i % 2 === 1);
        const par = voltear ? [b, a] : [a, b];
        rondas.push({ jornada: r + 1, local: par[0], visita: par[1] });
      }
      arr = [arr[0]].concat([arr[n - 1]], arr.slice(1, n - 1));
    }
    return rondas;
  }

  // Ida y vuelta: la segunda vuelta repite los cruces con la localía cambiada.
  function fixtureVueltas(ids, vueltas) {
    const ida = generarFixture(ids);
    if (vueltas !== 2 || !ida.length) return ida;
    const n = Math.max.apply(null, ida.map(x => x.jornada));
    return ida.concat(ida.map(x => ({ jornada: x.jornada + n, local: x.visita, visita: x.local })));
  }

  const LETRAS = 'ABCDEFGH';
  function nombresGrupos(t) { return LETRAS.slice(0, Math.max(1, Math.min(8, t.config.grupos || 2))).split(''); }

  // Reparte los equipos en grupos al azar (o respeta los que ya tienen grupo válido si se pide).
  function sortearGrupos(t, respetar) {
    const g = nombresGrupos(t);
    const libres = t.equipos.filter(e => !(respetar && g.indexOf(e.grupo) >= 0));
    for (let i = libres.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = libres[i]; libres[i] = libres[j]; libres[j] = x; }
    const cuenta = {}; g.forEach(x => { cuenta[x] = t.equipos.filter(e => respetar && e.grupo === x).length; });
    for (const e of libres) {
      const menor = g.slice().sort((a, b) => cuenta[a] - cuenta[b])[0];
      e.grupo = menor; cuenta[menor]++;
    }
  }

  // Crea los partidos según el formato. Devuelve un texto de error o null.
  function generarCalendario(t, orden) {
    const cfg = t.config;
    const fuera = new Set(t.equipos.filter(e => e.retirado).map(e => e.id));
    const ids = (orden || t.equipos.map(e => e.id)).filter(id => !fuera.has(id));
    // Se valida antes de borrar nada, para no perder un calendario que ya existe.
    if (ids.length >= 2 && cfg.formato === 'eliminacion' && ids.length > MAX_LLAVE) return 'La eliminación directa admite hasta ' + MAX_LLAVE + ' equipos y hay ' + ids.length + '. Usa grupos o divide el torneo.';
    t.partidos = []; delete t.llave;
    if (ids.length < 2) return 'Necesitas al menos 2 equipos.';
    if (cfg.formato === 'suizo') { t.byes = []; return generarRondaSuiza(t); }
    if (cfg.formato === 'eliminacion') {
      crearLlave(t, ids);
      return null;
    }
    if (cfg.formato === 'grupos') {
      const g = nombresGrupos(t);
      if (t.equipos.some(e => g.indexOf(e.grupo) < 0)) sortearGrupos(t, true);
      for (const letra of g) {
        const ids2 = ids.filter(id => { const e = t.equipos.find(x => x.id === id); return e && e.grupo === letra; });
        if (ids2.length < 2) return 'El grupo ' + letra + ' necesita al menos 2 equipos.';
        for (const f of fixtureVueltas(ids2, cfg.vueltas)) t.partidos.push(nuevoPartido('liga', f.jornada, f.local, f.visita, letra));
      }
      return null;
    }
    for (const f of fixtureVueltas(ids, cfg.vueltas)) t.partidos.push(nuevoPartido('liga', f.jornada, f.local, f.visita));
    return null;
  }

  // ---------- Marcador por deporte ----------
  function otro(p, eq) { return eq === p.local ? p.visita : p.local; }

  // Sets de un partido de voleibol: [{ l, v, ganador }] (el último puede estar en juego).
  function setsDe(p, cfg) {
    cfg = cfg || {};
    if (Array.isArray(p.setsManual) && p.setsManual.length) {
      return p.setsManual.map(s => ({ l: s[0], v: s[1], ganador: s[0] > s[1] ? p.local : s[1] > s[0] ? p.visita : null }));
    }
    if (cfg.marcaSets === 'juegos') return padel(p, cfg).sets;
    const sp = cfg.setsParaGanar || 2;
    const out = [];
    let cur = { l: 0, v: 0, ganador: null };
    let gl = 0, gv = 0;
    for (const e of p.eventos) {
      if (e.tipo !== 'punto') continue;
      if (gl >= sp || gv >= sp) break;
      if (e.equipo === p.local) cur.l++; else cur.v++;
      const decisivo = gl === sp - 1 && gv === sp - 1;
      const meta = decisivo ? (cfg.puntosDecisivo || 15) : (cfg.puntosSet || 25);
      const tope = cfg.tope > 0 ? cfg.tope : 0;
      if ((Math.max(cur.l, cur.v) >= meta && Math.abs(cur.l - cur.v) >= 2) || (tope && Math.max(cur.l, cur.v) >= tope)) {
        cur.ganador = cur.l > cur.v ? p.local : p.visita;
        if (cur.ganador === p.local) gl++; else gv++;
        out.push(cur);
        cur = { l: 0, v: 0, ganador: null };
      }
    }
    if ((cur.l || cur.v || !out.length) && gl < sp && gv < sp) out.push(cur);
    return out;
  }

  // Pádel: juegos 15-30-40 (punto de oro o ventaja), sets a N juegos con muerte súbita a 7 en N-N
  // y, si se pide, tercer set como súper tie-break a 10.
  // Devuelve { sets: [{ l, v, ganador, tb, stb }], juego: { l, v }, tiebreak, superTB, terminado }.
  function padel(p, cfg) {
    const sp = cfg.setsParaGanar || 2, js = cfg.juegosSet || 6;
    const sets = [];
    let gl = 0, gv = 0, jl = 0, jv = 0, pl = 0, pv = 0, tb = false, stb = false;
    const cierraSet = (ganaL, extra) => {
      sets.push(Object.assign({ l: jl, v: jv, ganador: ganaL ? p.local : p.visita }, extra || {}));
      if (ganaL) gl++; else gv++;
      jl = 0; jv = 0; pl = 0; pv = 0; tb = false;
      stb = !!cfg.superTiebreak && gl === sp - 1 && gv === sp - 1;
    };
    for (const e of p.eventos) {
      if (e.tipo !== 'punto') continue;
      if (gl >= sp || gv >= sp) break;
      const L = e.equipo === p.local;
      if (L) pl++; else pv++;
      if (stb || tb) {
        const meta = stb ? 10 : 7;
        if (Math.max(pl, pv) >= meta && Math.abs(pl - pv) >= 2) {
          const ganaL = pl > pv;
          if (stb) { jl = pl; jv = pv; cierraSet(ganaL, { stb: true }); }
          else { const marca = [pl, pv]; if (ganaL) jl++; else jv++; cierraSet(ganaL, { tb: marca }); }
        }
        continue;
      }
      const w = L ? pl : pv, o = L ? pv : pl;
      const gana = w >= 4 && (w - o >= 2 || (!cfg.puntoEstrella && cfg.puntoOro !== false && o >= 3) || (cfg.puntoEstrella && o >= 5 && w > o));
      if (!gana) continue;
      if (L) jl++; else jv++;
      pl = 0; pv = 0;
      const a = L ? jl : jv, b = L ? jv : jl;
      if ((a >= js && a - b >= 2) || a > js) cierraSet(L);
      else if (jl === js && jv === js) tb = true;
    }
    const terminado = gl >= sp || gv >= sp;
    if (!terminado && (jl || jv || pl || pv || !sets.length)) sets.push({ l: stb ? pl : jl, v: stb ? pv : jv, ganador: null, stb: stb || undefined });
    return { sets, juego: { l: pl, v: pv }, tiebreak: tb, superTB: stb, terminado };
  }
  // ¿El próximo punto decide el juego? 'oro' (40-40), 'estrella' (tras dos ventajas) o null.
  function puntoDecisivo(l, v, cfg) {
    if (l !== v) return null;
    if (cfg.puntoEstrella) return l >= 5 ? 'estrella' : null;
    return cfg.puntoOro !== false && l === 3 ? 'oro' : null;
  }
  // Texto del juego de pádel en curso: 0, 15, 30, 40, AD.
  function puntoPadel(n, o, oro) {
    if (n >= 3 && o >= 3) return oro ? '40' : n > o ? 'AD' : '40';
    return ['0', '15', '30', '40'][Math.min(n, 3)];
  }

  // Ajedrez: resultado guardado en p.ajedrez ('1-0', 'tablas', '0-1').
  function puntosAjedrez(p) {
    const r = p.ajedrez;
    if (r === '1-0') return [1, 0];
    if (r === '0-1') return [0, 1];
    if (r === 'tablas') return [0.5, 0.5];
    return [0, 0];
  }

  // Marcador principal: goles, puntos o sets ganados.
  function marcador(p, t) {
    const m = {}; m[p.local] = 0; m[p.visita] = 0;
    const fam = t ? D.familia(t) : null;
    if (fam === 'voleibol' || (!fam && (p.setsManual || p.eventos.some(e => e.tipo === 'punto')))) {
      for (const s of setsDe(p, t ? t.config : null)) if (s.ganador) m[s.ganador]++;
      return m;
    }
    if (fam === 'ajedrez' || p.ajedrez) { const r = puntosAjedrez(p); m[p.local] = r[0]; m[p.visita] = r[1]; return m; }
    for (const e of p.eventos) {
      if (e.tipo === 'gol') m[e.equipo]++;
      else if (e.tipo === 'autogol') m[otro(p, e.equipo)]++;
      else if (e.tipo === 'canasta' || e.tipo === 'tejo') m[e.equipo] += (e.valor || 0);
    }
    return m;
  }

  // Figuras de tejo de un equipo en una lista de partidos.
  const FIGURAS = { 1: 'mano', 3: 'mecha', 6: 'embocinada', 9: 'monona' };
  function figurasTejo(eq, partidos) {
    const f = { mano: 0, mecha: 0, embocinada: 0, monona: 0 };
    for (const p of partidos) for (const e of p.eventos) if (e.tipo === 'tejo' && e.equipo === eq && FIGURAS[e.valor]) f[FIGURAS[e.valor]]++;
    return f;
  }

  // Puntos totales de voleibol (para la relación de puntos).
  function puntosVoley(p, t) {
    const r = {}; r[p.local] = 0; r[p.visita] = 0;
    for (const s of setsDe(p, t.config)) {
      if (s.stb) { if (s.ganador) r[s.ganador]++; continue; } // el súper tie-break cuenta como 1 juego
      r[p.local] += s.l; r[p.visita] += s.v;
    }
    return r;
  }

  function duracionTiempo(cfg, t) {
    return (t <= (cfg.periodos || 2) ? cfg.minutosTiempo : cfg.minutosProrroga) * 60;
  }

  // Segundos de juego transcurridos desde el inicio del partido.
  function absoluto(cfg, tiempo, seg) {
    let s = 0;
    for (let t = 1; t < tiempo; t++) s += duracionTiempo(cfg, t);
    return s + seg;
  }

  // Faltas de equipo: por periodo; las del último periodo siguen contando en la prórroga
  // (fútbol sala, microfútbol y baloncesto).
  function faltasAcumuladas(p, eq, tiempo, cfg) {
    const per = (cfg && cfg.periodos) || 2;
    const base = Math.min(tiempo, per);
    return p.eventos.filter(e => e.tipo === 'falta' && e.equipo === eq && Math.min(e.tiempo, per) === base).length;
  }

  function tiemposMuertos(p, eq, tiempo) {
    return p.eventos.filter(e => e.tipo === 'tiempomuerto' && e.equipo === eq && e.tiempo === tiempo).length;
  }

  // Tiempos muertos de baloncesto: usados y permitidos en el tramo actual (mitad o prórroga).
  function tmBaloncesto(p, eq, tiempo, cfg) {
    const per = cfg.periodos || 4;
    const tms = p.eventos.filter(e => e.tipo === 'tiempomuerto' && e.equipo === eq);
    if (per === 1) return { usados: tms.length, max: cfg.tmMitad1 || 0 };
    if (tiempo > per) return { usados: tms.filter(e => e.tiempo === tiempo).length, max: cfg.tmProrroga || 0 };
    const mitad = tiempo <= per / 2 ? 1 : 2;
    return { usados: tms.filter(e => e.tiempo <= per && (e.tiempo <= per / 2 ? 1 : 2) === mitad).length,
      max: mitad === 1 ? (cfg.tmMitad1 || 0) : (cfg.tmMitad2 || 0) };
  }

  // ---------- W.O., aplazados y retiros ----------
  // p.wo guarda el id del equipo que no se presentó, o 'ambos'. (En ajedrez es true: ver p.ajedrez.)
  function ausenteWO(p, eq) { return p.wo === 'ambos' || p.wo === eq; }

  // Marcador reglamentario de un W.O. a favor de «gana»: [favor, contra] y sets si aplica.
  // Goles: FIFA, Código Disciplinario art. 28 (3-0; fútbol sala 5-0). Baloncesto: FIBA art. 20 (20-0).
  // Voleibol: FIVB 6.4 (todos los sets a 0). Tejo: reglamento de Mindeporte (27-0).
  function marcadorWO(t) {
    const cfg = t.config, fam = D.familia(t);
    if (fam === 'voleibol') {
      const n = cfg.setsParaGanar || 2, pts = cfg.marcaSets === 'juegos' ? (cfg.juegosSet || 6) : (cfg.puntosSet || 25);
      return { favor: n, sets: Array.from({ length: n }, () => pts) };
    }
    if (fam === 'tejo') return { favor: cfg.puntosMeta || 27 };
    if (t.deporte === 'basket3x3') return { favor: cfg.limitePuntos || 21 };
    return { favor: cfg.woMarcador || (fam === 'baloncesto' ? 20 : 3) };
  }

  // Da un partido pendiente por W.O. ausente: id del equipo que faltó o 'ambos'.
  function darWO(t, p, ausente) {
    const fam = D.familia(t);
    if (p.estado !== 'pendiente') return false;
    if (fam === 'ajedrez') {
      if (ausente !== p.local && ausente !== p.visita) return false;
      p.ajedrez = ausente === p.visita ? '1-0' : '0-1'; p.wo = true; delete p.aplazado;
      p.estado = 'finalizado'; p.inicio = p.inicio || Date.now(); p.fin = Date.now();
      return true;
    }
    if (ausente !== 'ambos' && ausente !== p.local && ausente !== p.visita) return false;
    if (ausente === 'ambos' && esEliminatoria(p)) return false; // alguien tiene que avanzar
    const w = marcadorWO(t), ahora = Date.now();
    p.eventos = []; delete p.setsManual; delete p.aplazado;
    if (ausente !== 'ambos') {
      const g = otro(p, ausente);
      const base = { equipo: g, jugador: null, tiempo: 1, seg: 0, abs: 0, ts: ahora, rapido: true, wo: true };
      if (w.sets) p.setsManual = w.sets.map(x => g === p.local ? [x, 0] : [0, x]);
      else if (fam === 'goles') for (let i = 0; i < w.favor; i++) p.eventos.push(Object.assign({ id: uid(), tipo: 'gol' }, base));
      else p.eventos.push(Object.assign({ id: uid(), tipo: fam === 'tejo' ? 'tejo' : 'canasta', valor: w.favor }, base));
    }
    p.wo = ausente; p.penales = null; p.mvp = null; p.estado = 'finalizado'; p.inicio = p.inicio || ahora; p.fin = ahora;
    return true;
  }

  // Partido de llave recién creado con un equipo que ya se había retirado: pasa el rival.
  function woPorRetiro(t, p) {
    const fuera = [p.local, p.visita].find(id => (t.equipos.find(e => e.id === id) || {}).retirado);
    if (fuera && darWO(t, p, fuera)) p.porRetiro = fuera;
  }

  function quitarWO(p) {
    delete p.wo; delete p.setsManual; p.ajedrez = null; p.eventos = []; p.estado = 'pendiente'; p.fin = null; p.inicio = null; p.penales = null;
  }

  function contarWO(t, eq) { return t.partidos.filter(p => p.estado === 'finalizado' && (p.wo === eq || (p.wo === 'ambos' && (p.local === eq || p.visita === eq)))).length; }

  // Retira un equipo: sus partidos pendientes se dan por W.O. Con anular = true, los que ya jugó en la
  // liga dejan de contar para la tabla (para todos los rivales por igual).
  function retirarEquipo(t, eq, anular) {
    const e = t.equipos.find(x => x.id === eq);
    if (!e || e.retirado) return null;
    e.retirado = Date.now();
    let wo = 0, anulados = 0;
    for (const p of t.partidos) {
      if (p.local !== eq && p.visita !== eq) continue;
      if (p.estado === 'pendiente') {
        const rival = t.equipos.find(x => x.id === otro(p, eq));
        const ambos = rival && rival.retirado && !esEliminatoria(p);
        if (darWO(t, p, ambos ? 'ambos' : eq)) { p.porRetiro = eq; wo++; }
      }
      if (anular && p.fase === 'liga' && p.estado === 'finalizado') { p.anulado = eq; anulados++; }
    }
    return { wo, anulados };
  }

  // Vuelve a inscribir un equipo retirado: sus partidos dados por W.O. quedan otra vez por jugar.
  function reintegrarEquipo(t, eq) {
    const e = t.equipos.find(x => x.id === eq);
    if (!e || !e.retirado) return false;
    delete e.retirado;
    for (const p of t.partidos) {
      if (p.anulado === eq) delete p.anulado;
      if (p.porRetiro === eq) { delete p.porRetiro; quitarWO(p); }
    }
    return true;
  }

  // Ganador (marcador y, si hace falta, penales).
  function ganador(p, t) {
    if (p.estado !== 'finalizado') return null;
    const m = marcador(p, t);
    if (m[p.local] !== m[p.visita]) return m[p.local] > m[p.visita] ? p.local : p.visita;
    if (p.penales && p.penales[p.local] !== p.penales[p.visita]) {
      return p.penales[p.local] > p.penales[p.visita] ? p.local : p.visita;
    }
    return null;
  }
  function perdedor(p, t) { const g = ganador(p, t); return g ? otro(p, g) : null; }

  // ---------- Tablas ----------
  function partidosLiga(t, grupo) {
    return t.partidos.filter(p => p.fase === 'liga' && (!grupo || p.grupo === grupo));
  }

  // Juego limpio de un equipo: puntos por tarjetas (amarilla 1, roja 3) y faltas acumuladas.
  function juegoLimpio(eq, partidos) {
    let fp = 0, fa = 0, am = 0, az = 0, ro = 0;
    for (const p of partidos) {
      for (const e of p.eventos) {
        if (e.equipo !== eq) continue;
        if (e.tipo === 'amarilla') { fp += 1; am++; }
        else if (e.tipo === 'azul') { fp += 1.5; az++; } // misma proporción de Mindeporte: 10, 15 y 30
        else if (e.tipo === 'roja') { fp += 3; ro++; }
        else if (e.tipo === 'falta') fa++;
      }
    }
    return { fp, fa, am, az, ro };
  }

  function filaVacia(eq) {
    return { eq: eq, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0, fp: 0, fa: 0, am: 0, ro: 0, sg: 0, sp: 0, forma: [], bye: 0 };
  }

  // W.O.: el que se presentó suma la victoria completa; el ausente pierde con 0 puntos.
  function sumarWO(t, a, b, p, m) {
    const pts = t.config.puntos, fam = D.familia(t);
    for (const [f, r] of [[a, p.visita], [b, p.local]]) {
      const yo = r === p.visita ? p.local : p.visita;
      f.wo = f.wo || 0;
      if (ausenteWO(p, yo)) { f.pp++; f.wo++; f.forma.push('P'); }
      else { f.pg++; f.pts += pts.g; f.forma.push('G'); }
    }
    if (fam === 'voleibol') {
      const pv = puntosVoley(p, t);
      a.gf += pv[p.local]; a.gc += pv[p.visita]; b.gf += pv[p.visita]; b.gc += pv[p.local];
      a.sg += m[p.local]; a.sp += m[p.visita]; b.sg += m[p.visita]; b.sp += m[p.local];
    } else if (t.deporte !== 'basket3x3') { // FIBA 3x3: se anota W-0 y no suma puntos al ganador
      a.gf += m[p.local]; a.gc += m[p.visita]; b.gf += m[p.visita]; b.gc += m[p.local];
    }
  }

  function sumar(t, filas, p) {
    const pts = t.config.puntos;
    const fam = D.familia(t);
    const m = marcador(p, t);
    const a = filas[p.local], b = filas[p.visita];
    if (!a || !b) return;
    a.pj++; b.pj++;
    if (p.wo && fam !== 'ajedrez') return sumarWO(t, a, b, p, m);
    if (fam === 'voleibol') {
      const pv = puntosVoley(p, t);
      a.gf += pv[p.local]; a.gc += pv[p.visita]; b.gf += pv[p.visita]; b.gc += pv[p.local];
      a.sg += m[p.local]; a.sp += m[p.visita]; b.sg += m[p.visita]; b.sp += m[p.local];
      const g = m[p.local] > m[p.visita] ? a : b, q = g === a ? b : a;
      const decisivo = Math.min(m[p.local], m[p.visita]) === (t.config.setsParaGanar || 2) - 1;
      g.pg++; q.pp++;
      g.pts += decisivo ? (pts.g5 != null ? pts.g5 : 2) : pts.g;
      q.pts += decisivo ? (pts.p5 != null ? pts.p5 : 1) : pts.p;
      g.forma.push('G'); q.forma.push('P');
      return;
    }
    const ga = m[p.local], gb = m[p.visita];
    a.gf += ga; a.gc += gb; b.gf += gb; b.gc += ga;
    if (fam === 'ajedrez') {
      a.pts += ga; b.pts += gb;
      if (ga > gb) { a.pg++; b.pp++; a.forma.push('G'); b.forma.push('P'); }
      else if (gb > ga) { b.pg++; a.pp++; b.forma.push('G'); a.forma.push('P'); }
      else { a.pe++; b.pe++; a.forma.push('E'); b.forma.push('E'); }
      return;
    }
    if (ga > gb) { a.pg++; b.pp++; a.pts += pts.g; b.pts += pts.p; a.forma.push('G'); b.forma.push('P'); }
    else if (ga < gb) { b.pg++; a.pp++; b.pts += pts.g; a.pts += pts.p; b.forma.push('G'); a.forma.push('P'); }
    else { a.pe++; b.pe++; a.pts += pts.e; b.pts += pts.e; a.forma.push('E'); b.forma.push('E'); }
  }

  // Tabla de posiciones (de todo el torneo o de un grupo).
  // Goles: puntos, diferencia, goles a favor, resultado entre ellos, juego limpio.
  // Baloncesto: puntos, resultado entre ellos, diferencia, puntos a favor, juego limpio.
  // Voleibol: partidos ganados, puntos, relación de sets, relación de puntos, resultado entre ellos, juego limpio.
  // Juego limpio: menos puntos por tarjetas (amarilla 1, roja 3) y, si siguen iguales, menos faltas acumuladas.
  // Ajedrez: puntos (byes incluidos), Buchholz menos el peor rival, Buchholz, Sonneborn-Berger y victorias.
  function tablaAjedrez(t) {
    const filas = {};
    for (const e of t.equipos) filas[e.id] = filaVacia(e.id);
    const jugados = t.partidos.filter(p => p.estado === 'finalizado' && p.ajedrez);
    for (const p of jugados) sumar(t, filas, p);
    for (const b of t.byes || []) if (filas[b.equipo]) { filas[b.equipo].pts += 1; filas[b.equipo].bye++; filas[b.equipo].forma.push('G'); }
    const pts = (id) => filas[id] ? filas[id].pts : 0;
    for (const id in filas) {
      const rivales = [], sb = [];
      for (const p of jugados) {
        if (p.local !== id && p.visita !== id) continue;
        const r = otro(p, id), mio = marcador(p, t)[id];
        rivales.push(pts(r)); sb.push(mio * pts(r));
      }
      // Ronda libre: rival virtual con los puntos propios (simplificación de la norma FIDE).
      for (let k = 0; k < filas[id].bye; k++) rivales.push(pts(id));
      const bh = rivales.reduce((a, x) => a + x, 0);
      filas[id].bh = bh;
      filas[id].bh1 = rivales.length > 1 ? bh - Math.min.apply(null, rivales) : bh;
      filas[id].sb = sb.reduce((a, x) => a + x, 0);
      filas[id].dg = filas[id].gf - filas[id].gc;
      filas[id].forma = filas[id].forma.slice(-5);
    }
    const orden = t.equipos.map(e => e.id);
    const lista = Object.values(filas).sort((x, y) => (y.pts - x.pts) || (y.bh1 - x.bh1) || (y.bh - x.bh) || (y.sb - x.sb) || (y.pg - x.pg) ||
      ((t.config.formato === 'suizo') ? orden.indexOf(x.eq) - orden.indexOf(y.eq) : claveSorteo(t, x.eq) - claveSorteo(t, y.eq)));
    lista.forEach((f, k) => { f.pos = k + 1; });
    return lista;
  }

  // Tejo: puntos, más figuras (moñonas, embocinadas, mechas), más puntos a favor, menos en contra y diferencia.
  function ordenTejo(x, y) {
    return (y.pts - x.pts) || (y.fig.monona - x.fig.monona) || (y.fig.embocinada - x.fig.embocinada) || (y.fig.mecha - x.fig.mecha) ||
      (y.gf - x.gf) || (x.gc - y.gc) || (y.dg - x.dg);
  }

  // ---------- Desempates configurables (familia goles y baloncesto) ----------
  // Se comparan en orden los equipos con los mismos puntos. «directo» mira solo los partidos entre los
  // empatados (puntos, diferencia y anotados); con soloDos no se usa si empatan tres o más.
  const CRITERIOS = {
    directo: 'Resultado entre ellos', dg: 'Diferencia de gol', gf: 'Más goles a favor', gc: 'Menos goles en contra',
    pg: 'Más partidos ganados', prom: 'Promedio de gol (a favor ÷ en contra)', limpio: 'Juego limpio (menos tarjetas)', faltas: 'Menos faltas acumuladas'
  };
  const PLANTILLAS_DESEMPATE = {
    mundial: { nombre: 'Resultado entre ellos primero (Mundial 2026)', orden: ['directo', 'dg', 'gf', 'limpio'], soloDos: false },
    mindeporte: { nombre: 'Juegos Intercolegiados 2026 (Mindeporte)', orden: ['directo', 'limpio', 'pg', 'dg', 'gf', 'gc', 'prom'], soloDos: true }
  };
  function desempateDe(t) {
    const d = t.config.desempate, fam = D.familia(t);
    if (!d || (fam !== 'goles' && fam !== 'baloncesto')) return null;
    const base = PLANTILLAS_DESEMPATE[d.plantilla] || d;
    const orden = (Array.isArray(base.orden) ? base.orden : []).filter((k, i, a) => CRITERIOS[k] && a.indexOf(k) === i);
    return orden.length ? { orden, soloDos: !!base.soloDos } : null;
  }
  function desempatar(t, lista, jugados, regla) {
    const razon = (f) => f.gc === 0 ? (f.gf > 0 ? Infinity : 0) : f.gf / f.gc;
    const cmp = {
      dg: (x, y) => y.dg - x.dg, gf: (x, y) => y.gf - x.gf, gc: (x, y) => x.gc - y.gc, pg: (x, y) => y.pg - x.pg,
      prom: (x, y) => { const a = razon(x), b = razon(y); return a === b ? 0 : b > a ? 1 : -1; },
      limpio: (x, y) => x.fp - y.fp, faltas: (x, y) => x.fa - y.fa
    };
    // total: cuántos empataron en puntos al comienzo (decide si «directo» aplica con soloDos).
    const resolver = (fs, k, total) => {
      if (fs.length < 2) return fs;
      if (k >= regla.orden.length) return fs.slice().sort((x, y) => claveSorteo(t, x.eq) - claveSorteo(t, y.eq));
      const c = regla.orden[k];
      if (c === 'directo' && regla.soloDos && total > 2) return resolver(fs, k + 1, total);
      let comparar = cmp[c];
      if (c === 'directo') {
        const ids = fs.map(f => f.eq), mini = {};
        for (const id of ids) mini[id] = filaVacia(id);
        for (const p of jugados) if (ids.indexOf(p.local) >= 0 && ids.indexOf(p.visita) >= 0) sumar(t, mini, p);
        for (const id of ids) mini[id].dg = mini[id].gf - mini[id].gc;
        comparar = (x, y) => (mini[y.eq].pts - mini[x.eq].pts) || (mini[y.eq].dg - mini[x.eq].dg) || (mini[y.eq].gf - mini[x.eq].gf);
      }
      const orden = fs.slice().sort(comparar);
      let out = [];
      for (let i = 0; i < orden.length;) {
        let j = i + 1;
        while (j < orden.length && comparar(orden[i], orden[j]) === 0) j++;
        out = out.concat(resolver(orden.slice(i, j), k + 1, total));
        i = j;
      }
      return out;
    };
    const porPts = lista.slice().sort((x, y) => y.pts - x.pts);
    let salida = [];
    for (let i = 0; i < porPts.length;) {
      let j = i + 1;
      while (j < porPts.length && porPts[j].pts === porPts[i].pts) j++;
      salida = salida.concat(resolver(porPts.slice(i, j), 0, j - i));
      i = j;
    }
    return salida;
  }

  function tabla(t, grupo) {
    const fam = D.familia(t);
    if (fam === 'ajedrez') return tablaAjedrez(t);
    const filas = {};
    for (const e of t.equipos) if (!grupo || e.grupo === grupo) filas[e.id] = filaVacia(e.id);
    const jugados = partidosLiga(t, grupo).filter(p => p.estado === 'finalizado' && !p.anulado).sort((x, y) => (x.fin || 0) - (y.fin || 0));
    for (const p of jugados) sumar(t, filas, p);
    for (const id in filas) {
      filas[id].dg = filas[id].gf - filas[id].gc;
      Object.assign(filas[id], juegoLimpio(id, jugados));
      if (fam === 'tejo') filas[id].fig = figurasTejo(id, jugados);
      filas[id].forma = filas[id].forma.slice(-5);
    }
    const razon = (a, b) => b === 0 ? (a > 0 ? Infinity : 0) : a / b;
    const base = fam === 'tejo' ? ordenTejo : fam === 'voleibol'
      ? (x, y) => (y.pg - x.pg) || (y.pts - x.pts) || (razon(y.sg, y.sp) - razon(x.sg, x.sp)) || (razon(y.gf, y.gc) - razon(x.gf, x.gc))
      : fam === 'baloncesto'
        ? (x, y) => (y.pts - x.pts)
        : (x, y) => (y.pts - x.pts) || (y.dg - x.dg) || (y.gf - x.gf);
    const lista = Object.values(filas).sort(base);
    const regla = desempateDe(t);
    const salida = regla ? desempatar(t, lista, jugados, regla) : [];
    let i = 0;
    while (!regla && i < lista.length) {
      let j = i + 1;
      while (j < lista.length && base(lista[i], lista[j]) === 0) j++;
      const grupoE = lista.slice(i, j);
      if (grupoE.length > 1) {
        const ids = grupoE.map(f => f.eq);
        const mini = {};
        for (const id of ids) mini[id] = filaVacia(id);
        for (const p of jugados) if (ids.indexOf(p.local) >= 0 && ids.indexOf(p.visita) >= 0) sumar(t, mini, p);
        for (const id of ids) mini[id].dg = mini[id].gf - mini[id].gc;
        grupoE.sort((x, y) =>
          (mini[y.eq].pts - mini[x.eq].pts) || (mini[y.eq].dg - mini[x.eq].dg) || (mini[y.eq].gf - mini[x.eq].gf) ||
          (fam === 'baloncesto' ? ((y.dg - x.dg) || (y.gf - x.gf)) : 0) ||
          (x.fp - y.fp) || (x.fa - y.fa) || claveSorteo(t, x.eq) - claveSorteo(t, y.eq));
      }
      salida.push.apply(salida, grupoE);
      i = j;
    }
    // Los retirados quedan al final y no ocupan cupo de clasificación.
    const ret = new Set(t.equipos.filter(e => e.retirado).map(e => e.id));
    const orden = salida.filter(f => !ret.has(f.eq)).concat(salida.filter(f => ret.has(f.eq)));
    orden.forEach((f, k) => { f.pos = k + 1; f.retirado = ret.has(f.eq); });
    return orden;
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
          amarillas: 0, azules: 0, rojas: 0, faltas: 0, mvp: 0, pjArquero: 0, recibidos: 0, invictas: 0,
          puntos: 0, v1: 0, v2: 0, v3: 0, mano: 0, mecha: 0, embocinada: 0, monona: 0 };
      }
      return s[jid];
    };
    const fam = D.familia(t);
    for (const p of jugadas(t)) {
      if (p.wo && fam !== 'ajedrez') continue; // un W.O. no suma estadísticas personales
      const m = marcador(p, t);
      for (const e of p.eventos) {
        if (e.jugador) {
          const f = fila(e.jugador, e.equipo);
          if (e.tipo === 'gol') {
            f.goles++;
            if (e.modo === 'penal') f.penales++;
            if (e.modo === 'doblepenal') f.dobles++;
          } else if (e.tipo === 'canasta') {
            f.puntos += e.valor || 0;
            if (e.valor === 1) f.v1++; else if (e.valor === 2) f.v2++; else if (e.valor === 3) f.v3++;
          } else if (e.tipo === 'autogol') f.autogoles++;
          else if (e.tipo === 'amarilla') f.amarillas++;
          else if (e.tipo === 'azul') f.azules++;
          else if (e.tipo === 'roja') f.rojas++;
          else if (e.tipo === 'falta') f.faltas++;
          else if (e.tipo === 'tejo') {
            f.puntos += e.valor || 0;
            const fg = FIGURAS[e.valor]; if (fg) f[fg] = (f[fg] || 0) + 1;
          }
        }
        if (e.tipo === 'gol' && e.asistencia) fila(e.asistencia, e.equipo).asistencias++;
        if (fam === 'goles' && (e.tipo === 'gol' || e.tipo === 'autogol')) {
          const contra = e.tipo === 'gol' ? otro(p, e.equipo) : e.equipo;
          const arq = arqueroEnCancha(p, contra, e.abs || 0) || arqueroPorDefecto(t, contra);
          if (arq) fila(arq, contra).recibidos++;
        }
      }
      if (fam === 'goles') {
        for (const eq of [p.local, p.visita]) {
          let arqs = arquerosDelPartido(p, eq);
          if (!arqs.length && arqueroPorDefecto(t, eq)) arqs = [arqueroPorDefecto(t, eq)];
          for (const a of arqs) fila(a, eq).pjArquero++;
          if (p.estado === 'finalizado' && arqs.length === 1 && m[otro(p, eq)] === 0) fila(arqs[0], eq).invictas++;
        }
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

  // Suspensiones: roja por doble amarilla o directa = N fechas cada una; por agresión (motivo «torneo») no vuelve a jugar;
  // cada X amarillas acumuladas = 1 fecha.
  // Las amarillas de un partido donde el jugador terminó expulsado no se acumulan.
  // Al empezar la fase final se borran las amarillas acumuladas; una fecha de suspensión ya ganada sí se cumple.
  function suspensiones(t) {
    const cfg = t.config;
    const res = {};
    const borrar = cfg.borrarAmarillas !== false && ligaTerminada(t) && t.partidos.some(p => p.fase !== 'liga');
    for (const eq of t.equipos) {
      const jugados = partidosDelEquipo(t, eq.id).filter(p => p.estado === 'finalizado')
        .sort((a, b) => (a.fin || 0) - (b.fin || 0));
      for (const j of (eq.jugadores || [])) {
        const r = { pendientes: 0, cumplidas: [], amarillasAcum: 0, motivo: '' };
        let azulesAcum = 0, enLiga = borrar;
        for (const p of jugados) {
          if (enLiga && p.fase !== 'liga') { r.amarillasAcum = 0; enLiga = false; }
          // FIFA, art. 66: en un W.O. la fecha se cumple solo si el equipo del suspendido no fue el responsable.
          if (r.pendientes > 0 && !(p.wo && ausenteWO(p, eq.id))) { r.pendientes--; r.cumplidas.push(p.id); }
          const ev = p.eventos.filter(e => e.jugador === j.id);
          const rojas = ev.filter(e => e.tipo === 'roja');
          const azules = ev.filter(e => e.tipo === 'azul').length;
          const amar = ev.filter(e => e.tipo === 'amarilla').length;
          if (rojas.length) {
            for (const e of rojas) {
              const dir = e.motivo === 'directa';
              r.pendientes += (dir ? cfg.fechasRojaDirecta : cfg.fechasRoja) || 0;
              r.motivo = dir ? 'roja directa' : e.motivo === 'dobleamarilla' ? 'doble amarilla' : 'tarjeta roja';
              if (e.motivo === 'torneo') r.expulsado = true;
            }
          }
          else if (azules) { // vale la tarjeta más grave del partido: las amarillas de ese día no se acumulan
            azulesAcum += azules;
            while (cfg.azulesSuspension > 0 && azulesAcum >= cfg.azulesSuspension) {
              azulesAcum -= cfg.azulesSuspension; r.pendientes++; r.motivo = cfg.azulesSuspension + (cfg.azulesSuspension === 1 ? ' azul' : ' azules');
            }
          }
          else if (amar) {
            r.amarillasAcum += amar;
            while (cfg.amarillasSuspension > 0 && r.amarillasAcum >= cfg.amarillasSuspension) {
              r.amarillasAcum -= cfg.amarillasSuspension;
              r.pendientes++;
              r.motivo = cfg.amarillasSuspension + ' amarillas';
            }
          }
        }
        if (enLiga) r.amarillasAcum = 0; // la fase final ya está armada, pero este equipo no la ha empezado
        if (r.expulsado) { r.pendientes = 99; r.motivo = 'expulsado del torneo'; }
        if (azulesAcum) r.azulesAcum = azulesAcum;
        res[j.id] = r;
      }
    }
    return res;
  }

  function suspendidosPara(t, p) {
    if (p.estado === 'finalizado') return [];
    const s = suspensiones(t);
    const out = [];
    for (const eqId of [p.local, p.visita]) {
      const eq = t.equipos.find(e => e.id === eqId);
      if (!eq) continue;
      for (const j of (eq.jugadores || [])) {
        if (s[j.id] && s[j.id].pendientes > 0) {
          const r = s[j.id];
          out.push({ jugador: j, equipo: eq, motivo: r.motivo + (!r.expulsado && r.pendientes > 1 ? ' · le faltan ' + r.pendientes + ' fechas' : '') });
        }
      }
    }
    return out;
  }

  function estadisticasEquipos(t) {
    const r = {};
    const per = t.config.periodos || 2;
    for (const e of t.equipos) {
      r[e.id] = { eq: e.id, pj: 0, gf: 0, gc: 0, gf1: 0, gf2: 0, gfP: 0, faltas: 0, amarillas: 0, rojas: 0,
        tiemposMuertos: 0, invicto: 0 };
    }
    for (const p of t.partidos.filter(x => x.estado === 'finalizado')) {
      if (p.wo && D.familia(t) !== 'ajedrez') continue;
      const m = marcador(p, t);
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
          if (e.tiempo > per) r[eq].gfP++; else if (e.tiempo <= per / 2) r[eq].gf1++; else r[eq].gf2++;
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

  // ---------- Fase final y llaves ----------
  function ligaTerminada(t) {
    const liga = t.partidos.filter(p => p.fase === 'liga');
    return liga.length > 0 && liga.every(p => p.estado === 'finalizado');
  }

  function hayFase(t, fase) { return t.partidos.some(p => p.fase === fase); }
  function esEliminatoria(p) { return p.fase !== 'liga'; }

  // Posiciones de los cabezas de serie en una llave de tamaño S (1 y 2 solo se cruzan en la final).
  function ordenSiembra(S) {
    let o = [1];
    while (o.length < S) {
      const n = o.length * 2;
      o = o.reduce((acc, x) => acc.concat([x, n + 1 - x]), []);
    }
    return o;
  }

  function potenciaDe2(n) { let s = 2; while (s < n) s *= 2; return Math.min(s, MAX_LLAVE); }

  // Crea la llave con los equipos en orden de siembra (los mejores primero). Con equipos que
  // no completan la llave, los mejores pasan directo a la siguiente ronda.
  function crearLlave(t, siembra, primera) {
    if (!primera) {
      const S = potenciaDe2(siembra.length);
      const pos = ordenSiembra(S);
      primera = [];
      for (let i = 0; i < S; i += 2) primera.push([siembra[pos[i] - 1] || null, siembra[pos[i + 1] - 1] || null]);
    }
    t.llave = { rondas: RONDAS_POR_TAMANO[primera.length * 2], primera: primera };
    return avanzarFase(t);
  }

  // Primera ronda a partir de la siembra, cambiando de lugar equipos del mismo nivel (todos los
  // segundos entre sí, etc.) para que dos equipos del mismo grupo no se crucen de entrada.
  function primeraSinRepetirGrupo(siembra, grupoDe, nivel) {
    const S = potenciaDe2(siembra.length);
    const pos = ordenSiembra(S);
    const pares = [];
    for (let i = 0; i < S; i += 2) pares.push([siembra[pos[i] - 1] || null, siembra[pos[i + 1] - 1] || null]);
    const choca = (par) => par[0] && par[1] && grupoDe[par[0]] === grupoDe[par[1]];
    for (let vuelta = 0; vuelta < 50 && pares.some(choca); vuelta++) {
      const i = pares.findIndex(choca);
      // se mueve el de peor nivel del par en conflicto
      const lado = nivel[pares[i][0]] >= nivel[pares[i][1]] ? 0 : 1;
      const e = pares[i][lado];
      let hecho = false;
      for (let j = 0; j < pares.length && !hecho; j++) {
        if (j === i) continue;
        for (let l = 0; l < 2 && !hecho; l++) {
          const f = pares[j][l];
          if (!f || nivel[f] !== nivel[e]) continue;
          const ni = pares[i].slice(), nj = pares[j].slice();
          ni[lado] = f; nj[l] = e;
          if (!choca(ni) && !choca(nj)) { pares[i] = ni; pares[j] = nj; hecho = true; }
        }
      }
      if (!hecho) break; // no hay cambio posible (por ejemplo, un solo grupo)
    }
    return pares;
  }

  // Clasificados de liga o de grupos y cómo se cruzan en la primera ronda.
  function cruces(t) {
    const cfg = t.config;
    if (cfg.formato === 'grupos') {
      const g = nombresGrupos(t);
      const k = Math.max(1, cfg.pasanPorGrupo || 2);
      const tb = {}; g.forEach(x => { tb[x] = tabla(t, x).filter(f => !f.retirado).map(f => f.eq); });
      const q = (letra, pos) => tb[letra][pos - 1] || null;
      // Con 2, 4 u 8 grupos y 2 clasificados, cruce clásico (1.º de un grupo contra 2.º del vecino).
      // Con otra cantidad de grupos se usa la siembra general, que también evita repetir grupo.
      if (k === 2 && [2, 4, 8].includes(g.length)) {
        const a = [], b = [];
        for (let i = 0; i < g.length; i += 2) {
          const x = g[i], y = g[i + 1] || g[i];
          a.push([q(x, 1), q(y, 2)]); b.push([q(y, 1), q(x, 2)]);
        }
        return { primera: a.concat(b) };
      }
      if (k === 4 && g.length === 2) {
        return { primera: [[q('A', 1), q('B', 4)], [q('B', 2), q('A', 3)], [q('B', 1), q('A', 4)], [q('A', 2), q('B', 3)]] };
      }
      // otros casos: primeros de grupo como mejores cabezas de serie, luego segundos, etc.
      const siembra = [], grupoDe = {}, nivel = {};
      for (let pos = 1; pos <= k; pos++) for (const x of g) {
        const e = q(x, pos);
        if (e) { siembra.push(e); grupoDe[e] = x; nivel[e] = pos; }
      }
      return { primera: primeraSinRepetirGrupo(siembra, grupoDe, nivel) };
    }
    const activos = tabla(t).filter(f => !f.retirado);
    return { siembra: activos.slice(0, Math.min(cfg.clasifican || 0, activos.length)).map(f => f.eq) };
  }

  function clasificados(t) {
    const c = cruces(t);
    if (c.siembra) return c.siembra;
    return c.primera.reduce((a, par) => a.concat(par), []).filter(Boolean);
  }

  function puedeArmarFaseFinal(t) {
    const cfg = t.config;
    if (cfg.formato === 'eliminacion' || cfg.formato === 'suizo') return false;
    if (cfg.formato !== 'grupos' && (cfg.clasifican || 0) < 2) return false;
    return ligaTerminada(t) && !t.llave && !t.partidos.some(p => esEliminatoria(p)) && clasificados(t).length >= 2;
  }

  // Arma la fase final cuando el organizador lo pide.
  function armarFaseFinal(t) {
    if (!puedeArmarFaseFinal(t)) return [];
    const c = cruces(t);
    return c.primera ? crearLlave(t, null, c.primera) : crearLlave(t, c.siembra);
  }

  // Avanza la llave: crea los partidos cuyos dos equipos ya se conocen (y el tercer puesto).
  function avanzarFase(t) {
    const nuevos = [];
    if (!t.llave) return nuevos;
    const R = t.llave.rondas || [];
    let pares = t.llave.primera;
    let perdSemi = [];
    for (let r = 0; r < R.length; r++) {
      const fase = R[r];
      const gan = [];
      pares.forEach((par, k) => {
        const slot = k + 1;
        const a = par[0], b = par[1];
        if (a === undefined || b === undefined) { gan.push(undefined); return; }
        if (a === null && b === null) { gan.push(null); return; }
        if (b === null) { gan.push(a); return; }
        if (a === null) { gan.push(b); return; }
        let p = t.partidos.find(x => x.fase === fase && x.jornada === slot);
        if (!p) { p = nuevoPartido(fase, slot, a, b); t.partidos.push(p); nuevos.push(p); woPorRetiro(t, p); }
        const g = ganador(p, t);
        gan.push(g || undefined);
        if (fase === 'semi') perdSemi.push(g ? perdedor(p, t) : undefined);
      });
      if (fase === 'semi' && t.config.tercerPuesto && perdSemi.length === 2 && perdSemi.every(x => x) && !hayFase(t, 'tercero')) {
        const p = nuevoPartido('tercero', 1, perdSemi[0], perdSemi[1]); t.partidos.push(p); nuevos.push(p); woPorRetiro(t, p);
      }
      const sig = [];
      for (let i = 0; i < gan.length; i += 2) sig.push([gan[i], gan[i + 1]]);
      pares = sig;
    }
    return nuevos;
  }

  // Torneos de versiones anteriores: semifinales y final sin llave guardada.
  function legadoLlave(t) {
    const semis = t.partidos.filter(p => p.fase === 'semi').sort((a, b) => a.jornada - b.jornada);
    const fin = t.partidos.find(p => p.fase === 'final');
    if (semis.length === 2) t.llave = { rondas: ['semi', 'final'], primera: semis.map(p => [p.local, p.visita]) };
    else if (fin && !semis.length) t.llave = { rondas: ['final'], primera: [[fin.local, fin.visita]] };
  }

  // Si quedan partidos de liga por jugar, la fase final que no ha empezado se quita.
  function limpiarFaseFinal(t) {
    if (t.config && t.config.formato === 'eliminacion') return 0;
    const liga = t.partidos.filter(p => p.fase === 'liga');
    if (!liga.length || ligaTerminada(t)) return 0;
    const fin = t.partidos.filter(p => p.fase !== 'liga');
    if (fin.some(p => p.estado !== 'pendiente')) return 0;
    if (!fin.length && !t.llave) return 0;
    t.partidos = t.partidos.filter(p => p.fase === 'liga');
    delete t.llave;
    return fin.length || 1;
  }

  function campeon(t) {
    const f = t.partidos.find(p => p.fase === 'final');
    if (f) return ganador(f, t);
    // Sin fase final: el líder cuando se jugó todo (suizo completo o liga sin clasificados).
    const cfg = t.config;
    if (cfg.formato === 'suizo') {
      if (rondaSuiza(t) < (cfg.rondas || 5) || !ligaTerminada(t)) return null;
    } else if (cfg.formato !== 'liga' || (cfg.clasifican || 0) >= 2 || !ligaTerminada(t)) return null;
    const tb = tabla(t);
    return tb.length ? tb[0].eq : null;
  }

  // ---------- Sistema suizo ----------
  // Número de rondas ya creadas.
  function rondaSuiza(t) {
    return t.partidos.filter(p => p.fase === 'liga').reduce((m, p) => Math.max(m, p.jornada || 0), 0) || (t.byes || []).reduce((m, b) => Math.max(m, b.ronda), 0);
  }

  // ¿Se puede crear la siguiente ronda? Devuelve null o el motivo.
  function motivoSinRonda(t) {
    const r = rondaSuiza(t);
    if (t.equipos.length < 2) return 'Necesitas al menos 2 jugadores.';
    if (r >= (t.config.rondas || 5)) return 'Ya se jugaron todas las rondas.';
    if (t.partidos.some(p => p.fase === 'liga' && p.estado !== 'finalizado')) return 'Termina primero los partidos de la ronda ' + r + '.';
    return null;
  }

  // Empareja la siguiente ronda: puntaje parecido, sin repetir rival, colores alternados y
  // una ronda libre (1 punto) para el último que no la haya tenido.
  function generarRondaSuiza(t) {
    const motivo = motivoSinRonda(t);
    if (motivo) return motivo;
    const r = rondaSuiza(t) + 1;
    const orden = t.equipos.map(e => e.id);
    const fuera = new Set(t.equipos.filter(e => e.retirado).map(e => e.id));
    const tb = tablaAjedrez(t).filter(f => !fuera.has(f.eq)); // los retirados no se emparejan
    const pts = {}; tb.forEach(f => { pts[f.eq] = f.pts; });
    const jugados = t.partidos.filter(p => p.fase === 'liga');
    const vs = {}, blancas = {}, ultimo = {};
    for (const id of orden) { vs[id] = new Set(); blancas[id] = 0; ultimo[id] = null; }
    for (const p of jugados.slice().sort((a, b) => a.jornada - b.jornada)) {
      if (!vs[p.local] || !vs[p.visita]) continue;
      vs[p.local].add(p.visita); vs[p.visita].add(p.local);
      blancas[p.local]++; ultimo[p.local] = 'B'; ultimo[p.visita] = 'N';
    }
    // Orden de emparejamiento: puntos y luego el orden inicial (ranking o inscripción).
    let lista = orden.filter(id => !fuera.has(id)).sort((a, b) => (pts[b] - pts[a]) || (orden.indexOf(a) - orden.indexOf(b)));
    let libre = null;
    if (lista.length % 2 === 1) {
      const conBye = new Set((t.byes || []).map(b => b.equipo));
      for (let k = lista.length - 1; k >= 0; k--) if (!conBye.has(lista[k])) { libre = lista[k]; break; }
      if (!libre) libre = lista[lista.length - 1];
      lista = lista.filter(id => id !== libre);
    }
    // Búsqueda con retroceso: el primero libre juega con el rival más cercano en la mitad opuesta de su grupo de puntaje.
    const pares = [];
    const usado = new Set();
    let pasos = 0;
    const permitirRevancha = { v: false };
    function preferencia(a, libres) {
      const grupo = libres.filter(b => pts[b] === pts[a]);
      const mitad = Math.floor((grupo.length + 1) / 2);
      const objetivo = grupo.slice(mitad - 1).concat(grupo.slice(0, mitad - 1));
      const resto = libres.filter(b => pts[b] !== pts[a]).sort((x, y) => Math.abs(pts[x] - pts[a]) - Math.abs(pts[y] - pts[a]));
      return objetivo.concat(resto);
    }
    function buscar() {
      if (++pasos > 20000) return false;
      const a = lista.find(id => !usado.has(id));
      if (!a) return true;
      usado.add(a);
      const libres = lista.filter(id => !usado.has(id));
      for (const b of preferencia(a, libres)) {
        if (!permitirRevancha.v && vs[a].has(b)) continue;
        usado.add(b); pares.push([a, b]);
        if (buscar()) return true;
        pares.pop(); usado.delete(b);
      }
      usado.delete(a);
      return false;
    }
    if (!buscar()) { pares.length = 0; usado.clear(); pasos = 0; permitirRevancha.v = true; buscar(); }
    // Colores: blancas para quien las ha tenido menos; si empatan, alterna respecto a su último color.
    let mesa = 0;
    for (const [a, b] of pares) {
      let local = a, visita = b;
      if (blancas[a] > blancas[b]) { local = b; visita = a; }
      else if (blancas[a] === blancas[b]) {
        if (ultimo[a] === 'B' && ultimo[b] !== 'B') { local = b; visita = a; }
        else if (ultimo[a] === null && ultimo[b] === null && (mesa % 2 === 1)) { local = b; visita = a; }
      }
      mesa++;
      const np = nuevoPartido('liga', r, local, visita); np.suizo = true; t.partidos.push(np);
    }
    if (libre) { t.byes = (t.byes || []).concat([{ ronda: r, equipo: libre }]); }
    return null;
  }

  // Expulsiones activas en fútbol sala: el equipo juega con uno menos durante N minutos,
  // salvo que el rival le marque un gol antes.
  function inferioridades(cfg, p, absAhora) {
    if (!cfg.minutosInferioridad) return [];
    const lim = cfg.minutosInferioridad * 60;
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

  // Cambia el autor de una jugada (y la asistencia) sin tocar el marcador.
  // Si la amarilla era la segunda del jugador, su roja automática se quita o se pasa a quien corresponde.
  function cambiarAutor(p, id, jugador, asistencia, conAzul) {
    const e = p.eventos.find(x => x.id === id);
    if (!e) return false;
    const antes = e.jugador;
    e.jugador = jugador || null;
    if (e.tipo === 'gol' && asistencia !== undefined) e.asistencia = asistencia && asistencia !== e.jugador ? asistencia : null;
    if (e.rapido && e.jugador) e.identificado = true;
    if (e.tipo === 'amarilla' && antes !== e.jugador) {
      const am = (j) => p.eventos.filter(x => x.tipo === 'amarilla' && x.jugador === j);
      const auto = (j) => p.eventos.find(x => (x.tipo === 'roja' || x.tipo === 'azul') && x.motivo === 'dobleamarilla' && x.jugador === j);
      if (antes && am(antes).length < 2 && auto(antes)) { const r = auto(antes); p.eventos = p.eventos.filter(x => x !== r); }
      if (e.jugador && am(e.jugador).length >= 2 && !p.eventos.some(x => (x.tipo === 'roja' || x.tipo === 'azul') && x.jugador === e.jugador)) {
        const u = am(e.jugador).sort((x, y) => (x.abs || 0) - (y.abs || 0)).pop();
        p.eventos.push({ id: uid(), tipo: conAzul ? 'azul' : 'roja', motivo: 'dobleamarilla', equipo: e.equipo, jugador: e.jugador, tiempo: u.tiempo, seg: u.seg, abs: u.abs, ts: Date.now() });
      }
    }
    return true;
  }

  // ---------- Alineaciones y cambios ----------
  // Jugadores en la cancha de un equipo, o null si no se eligieron titulares.
  function enCancha(p, eq) {
    const tit = p.titulares && p.titulares[eq];
    if (!Array.isArray(tit) || !tit.length) return null;
    const s = new Set(tit);
    for (const e of p.eventos.slice().sort((a, b) => ((a.abs || 0) - (b.abs || 0)) || ((a.ts || 0) - (b.ts || 0)))) {
      if (e.equipo !== eq) continue;
      if (e.tipo === 'cambio') { s.delete(e.sale); if (e.jugador) s.add(e.jugador); } else if (e.tipo === 'roja' || e.tipo === 'azul') s.delete(e.jugador);
    }
    return s;
  }
  function cambiosHechos(p, eq) { return p.eventos.filter(e => e.tipo === 'cambio' && e.equipo === eq).length; }
  // Quiénes pueden salir y quiénes pueden entrar ahora.
  function opcionesCambio(t, p, eq) {
    const e = t.equipos.find(x => x.id === eq), js = (e && e.jugadores) || [];
    const conv = p.convocados && Array.isArray(p.convocados[eq]) ? new Set(p.convocados[eq]) : null;
    const cancha = enCancha(p, eq), ev = p.eventos.filter(x => x.equipo === eq);
    const fuera = new Set(ev.filter(x => x.tipo === 'roja' || x.tipo === 'azul').map(x => x.jugador));
    const yaSalio = new Set(ev.filter(x => x.tipo === 'cambio').map(x => x.sale));
    // Con azul, el puesto del que salió lo puede ocupar otro.
    const azulSinCubrir = ev.filter(x => x.tipo === 'azul' && x.jugador && !ev.some(c => c.tipo === 'cambio' && c.sale === x.jugador && (c.ts || 0) >= (x.ts || 0))).map(x => x.jugador);
    const roja = new Set(ev.filter(x => x.tipo === 'roja').map(x => x.jugador));
    const ids = js.map(j => j.id).filter(id => !conv || conv.has(id));
    return {
      salen: ids.filter(id => (cancha ? cancha.has(id) : !fuera.has(id)) || (azulSinCubrir.indexOf(id) >= 0 && !roja.has(id))),
      entran: ids.filter(id => !fuera.has(id) && (!cancha || !cancha.has(id)) && (t.config.reingreso !== false || !yaSalio.has(id)))
    };
  }

  // ---------- Canchas y choques de horario ----------
  function duracionPartido(t) {
    const c = t.config, f = D.familia(t);
    if (c.minutosBloque > 0) return c.minutosBloque;
    if (f === 'voleibol' || f === 'ajedrez') return 60;
    const per = c.periodos || 1, efectivo = f === 'baloncesto' || t.deporte === 'futsal' || t.deporte === 'microfutbol';
    return Math.max(20, Math.round((per * (c.minutosTiempo || 20) * (efectivo ? 1.4 : 1) + (per > 1 ? 15 : 0)) / 5) * 5);
  }
  const limpiarLugar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  // Partidos con hora que se cruzan: misma cancha o mismo equipo. Devuelve [{ a, b, tipo, equipo }].
  function choques(t) {
    const dur = duracionPartido(t) * 60000;
    const ps = t.partidos.filter(p => p.estado === 'pendiente' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(p.fecha || ''))
      .map(p => ({ p, h: new Date(p.fecha).getTime(), l: limpiarLugar(p.lugar) })).filter(x => !isNaN(x.h)).sort((a, b) => a.h - b.h);
    const out = [];
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length && ps[j].h - ps[i].h < dur; j++) {
      const a = ps[i], b = ps[j];
      const eq = [a.p.local, a.p.visita].find(e => e === b.p.local || e === b.p.visita);
      if (eq) out.push({ a: a.p, b: b.p, tipo: 'equipo', equipo: eq });
      else if (a.l && a.l === b.l) out.push({ a: a.p, b: b.p, tipo: 'cancha' });
    }
    return out;
  }
  // Pone fecha, hora y cancha a una lista de partidos, repartidos en una o varias canchas a la vez.
  function programar(ps, dia, hora, minutos, canchas) {
    const dd = (n) => String(n).padStart(2, '0'), k = Math.max(1, (canchas || []).length);
    const ini = /^\d{2}:\d{2}$/.test(hora || '') ? new Date(dia + 'T' + hora) : null;
    ps.forEach((p, i) => {
      if (ini) {
        const d = new Date(ini.getTime() + Math.floor(i / k) * minutos * 60000);
        p.fecha = d.getFullYear() + '-' + dd(d.getMonth() + 1) + '-' + dd(d.getDate()) + 'T' + dd(d.getHours()) + ':' + dd(d.getMinutes());
      } else p.fecha = dia;
      if (canchas && canchas.length) p.lugar = canchas[i % k];
      delete p.aplazado;
    });
  }

  const api = { enCancha, cambiosHechos, opcionesCambio, duracionPartido, choques, programar, MAX_LLAVE, CRITERIOS, PLANTILLAS_DESEMPATE, desempateDe, puntoDecisivo, darWO, quitarWO, contarWO, ausenteWO, marcadorWO, retirarEquipo, reintegrarEquipo, cambiarAutor,
    uid, ELIM, configDefecto, normalizar, nuevoTorneo, nuevoPartido, generarFixture, fixtureVueltas, generarCalendario,
    nombresGrupos, sortearGrupos, marcador, setsDe, puntosVoley, otro, duracionTiempo, absoluto, faltasAcumuladas,
    tiemposMuertos, tmBaloncesto, ganador, perdedor, tabla, estadisticasJugadores, estadisticasEquipos, arqueroEnCancha,
    arquerosDelPartido, suspensiones, suspendidosPara, ligaTerminada, clasificados, avanzarFase, campeon,
    puedeArmarFaseFinal, armarFaseFinal, limpiarFaseFinal, arqueroPorDefecto, crearLlave, ordenSiembra,
    esEliminatoria, inferioridades, buscarJugador, padel, puntoPadel, puntosAjedrez, figurasTejo, FIGURAS,
    rondaSuiza, motivoSinRonda, generarRondaSuiza
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Torneo = api;
})(typeof window !== 'undefined' ? window : this);
