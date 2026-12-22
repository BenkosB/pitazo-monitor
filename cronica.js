/* Pitazo — crónicas automáticas de los partidos terminados.
   El texto sale solo del resultado y los eventos registrados (no inventa datos) y es siempre el mismo
   para el mismo partido, así dos administradores generan la misma noticia. */
(function (global) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const T = enNode ? require('./torneo.js') : global.Torneo, D = enNode ? require('./deportes.js') : global.Deportes;
  const FASES = { treintaidosavos: 'los treintaidosavos de final', dieciseisavos: 'los dieciseisavos de final', octavos: 'los octavos de final', cuartos: 'los cuartos de final', semi: 'la semifinal', tercero: 'el partido por el tercer puesto', final: 'la gran final' };

  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  const elegir = (lista, semilla) => lista[hash(semilla) % lista.length];
  const nEq = (t, id) => { const e = t.equipos.find(x => x.id === id); return e ? e.nombre : 'Por definir'; };
  const nJug = (t, id) => { const b = T.buscarJugador(t, id); return b ? b.jugador.nombre : null; };
  const num = (x) => String(x).replace('.5', '½');

  function lista(nombres) {
    if (nombres.length <= 1) return nombres.join('');
    return nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1];
  }
  // "Carlos (2) y Pedro"
  function conteo(t, ids) {
    const c = new Map();
    for (const id of ids) c.set(id, (c.get(id) || 0) + 1);
    return lista([...c.entries()].map(([id, n]) => (nJug(t, id) || 'un jugador') + (n > 1 ? ' (' + n + ')' : '')));
  }

  // Lo que cambia la noticia: si esto no cambia, la noticia no se vuelve a escribir.
  function firma(t, p) {
    const m = T.marcador(p, t);
    return JSON.stringify([p.estado, m[p.local], m[p.visita], p.penales || null, p.mvp || null, p.ajedrez || null, !!p.wo, p.setsManual || null,
      p.eventos.filter(e => ['gol', 'autogol', 'roja', 'azul', 'canasta', 'tejo'].indexOf(e.tipo) >= 0).map(e => [e.tipo, e.equipo, e.jugador || '', e.valor || 0]),
      nEq(t, p.local), nEq(t, p.visita)].concat(p.wo && p.wo !== true ? [p.wo, !!p.porRetiro] : []));
  }

  function contexto(t, p) {
    let c = p.fase === 'liga'
      ? (t.config.formato === 'suizo' ? 'En la ronda ' + p.jornada : t.config.formato === 'grupos' && p.grupo ? 'Por la fecha ' + p.jornada + ' del grupo ' + p.grupo : 'Por la fecha ' + p.jornada)
      : 'En ' + (FASES[p.fase] || 'la fase final');
    c += ' de ' + t.nombre;
    if (p.lugar) c += ', en ' + p.lugar;
    return c;
  }

  function generar(t, p) {
    const fam = D.familia(t), m = T.marcador(p, t), L = p.local, V = p.visita;
    const g = T.ganador(p, t), pe = g ? (g === L ? V : L) : null;
    const NL = nEq(t, L), NV = nEq(t, V), NG = g ? nEq(t, g) : '', NP = pe ? nEq(t, pe) : '';
    const s = p.id;
    const mg = g ? m[g] : m[L], mp = pe ? m[pe] : m[V];
    const porPenales = g && m[L] === m[V] && p.penales;
    const sets = fam === 'voleibol';
    const unidad = sets ? (t.deporte === 'voleibol' || t.config.marcaSets === 'juegos' ? 'sets' : 'juegos') : null;
    let titulo, entrada;

    if (fam === 'ajedrez') {
      if (p.ajedrez === 'tablas' && !g) titulo = 'Tablas entre ' + NL + ' y ' + NV;
      else if (p.wo) titulo = NG + ' gana por no presentación de ' + NP;
      else titulo = NG + ' vence a ' + NP + (g === L ? ' con blancas' : ' con negras');
      entrada = contexto(t, p) + ', ' + (p.ajedrez === 'tablas' ? 'la partida entre ' + NL + ' (blancas) y ' + NV + ' (negras) terminó en tablas' + (g ? ' y ' + NG + ' pasa por desempate' : '') : NG + ' se llevó el punto ante ' + NP) + '.';
    } else if (p.wo === 'ambos') {
      titulo = 'No se jugó ' + NL + ' - ' + NV + ': no se presentó ningún equipo';
      entrada = contexto(t, p) + ', ni ' + NL + ' ni ' + NV + ' se presentaron y los dos pierden por W.O.';
    } else if (p.wo && p.porRetiro) {
      titulo = NG + ' suma los puntos por el retiro de ' + NP;
      entrada = contexto(t, p) + ', el partido se le dio por ganado a ' + NG + ' porque ' + NP + ' se retiró del torneo.';
    } else if (p.wo) {
      titulo = NG + ' gana por W.O. ante ' + NP;
      entrada = contexto(t, p) + ', ' + NP + ' no se presentó y el partido se le dio por ganado a ' + NG + ' ' + num(mg) + '-' + num(mp) + '.';
    } else if (!g) {
      titulo = elegir([NL + ' y ' + NV + ' igualan ' + num(m[L]) + '-' + num(m[V]), 'Empate ' + num(m[L]) + '-' + num(m[V]) + ' entre ' + NL + ' y ' + NV], s);
      entrada = contexto(t, p) + ', ' + NL + ' y ' + NV + ' empataron ' + num(m[L]) + '-' + num(m[V]) + '.';
    } else if (porPenales) {
      titulo = p.fase === 'final' ? NG + ' es campeón en los penales ante ' + NP : NG + ' avanza en los penales ante ' + NP;
      entrada = contexto(t, p) + ', ' + NL + ' y ' + NV + ' empataron ' + m[L] + '-' + m[V] + ' y ' + NG + ' ganó la tanda de penales ' + p.penales[g] + '-' + p.penales[pe] + '.';
    } else {
      const dif = mg - mp;
      const verbo = fam === 'goles' && dif >= 4 ? 'golea' : elegir(['vence', 'derrota', 'supera'], s);
      titulo = sets ? NG + ' ' + verbo + ' ' + mg + '-' + mp + ' en ' + unidad + ' a ' + NP : NG + ' ' + verbo + ' ' + num(mg) + '-' + num(mp) + ' a ' + NP;
      if (p.fase === 'final') titulo = NG + ' es campeón: ' + (sets ? 'gana ' + mg + '-' + mp + ' en ' + unidad : 'gana ' + num(mg) + '-' + num(mp)) + ' la final ante ' + NP;
      const como = sets ? mg + '-' + mp + ' en ' + unidad : num(mg) + '-' + num(mp);
      entrada = contexto(t, p) + ', ' + NG + ' ' + elegir(['se impuso', 'ganó', 'se quedó con la victoria'], s + 'e') + ' ' + como + ' ante ' + NP + '.';
    }

    const parr = [entrada];
    if (fam === 'goles' && !p.wo) {
      const det = [];
      for (const eq of [L, V]) {
        const goles = p.eventos.filter(e => e.tipo === 'gol' && e.equipo === eq && e.jugador).map(e => e.jugador);
        const sin = p.eventos.filter(e => e.tipo === 'gol' && e.equipo === eq && !e.jugador).length;
        if (goles.length) det.push('Por ' + nEq(t, eq) + (goles.length + sin > 1 ? ' anotaron ' : ' anotó ') + conteo(t, goles) + (sin ? ' (y ' + sin + ' sin autor registrado)' : '') + '.');
        const auto = p.eventos.filter(e => e.tipo === 'autogol' && e.equipo === eq);
        if (auto.length) det.push(auto.length === 1 ? nEq(t, eq) + ' marcó un autogol' + (auto[0].jugador && nJug(t, auto[0].jugador) ? ' (' + nJug(t, auto[0].jugador) + ')' : '') + '.' : nEq(t, eq) + ' marcó ' + auto.length + ' autogoles.');
      }
      if (det.length) parr.push(det.join(' '));
    }
    if (fam === 'baloncesto') {
      const pts = new Map();
      for (const e of p.eventos) if (e.tipo === 'canasta' && e.jugador) pts.set(e.jugador, (pts.get(e.jugador) || 0) + (e.valor || 0));
      const top = [...pts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
      if (top && nJug(t, top[0])) { const b = T.buscarJugador(t, top[0]); parr.push('El máximo anotador fue ' + b.jugador.nombre + ' (' + b.equipo.nombre + ') con ' + top[1] + ' puntos.'); }
    }
    if (sets && !p.wo) {
      const ss = T.setsDe(p, t.config).filter(x => x.ganador);
      if (ss.length) parr.push('Parciales: ' + ss.map(x => x.l + '-' + x.v).join(', ') + '.');
    }
    if (fam === 'tejo') {
      const fig = [];
      for (const eq of [L, V]) {
        const f = T.figurasTejo(eq, [p]);
        const txt = [['monona', 'moñona', 'moñonas'], ['embocinada', 'embocinada', 'embocinadas'], ['mecha', 'mecha', 'mechas']].filter(k => f[k[0]]).map(k => f[k[0]] + ' ' + (f[k[0]] > 1 ? k[2] : k[1]));
        if (txt.length) fig.push(nEq(t, eq) + ' hizo ' + lista(txt));
      }
      if (fig.length) parr.push(fig.join('; ') + '.');
    }
    const rojas = p.eventos.filter(e => e.tipo === 'roja' && e.jugador && nJug(t, e.jugador));
    const azules = p.eventos.filter(e => e.tipo === 'azul' && e.jugador && nJug(t, e.jugador));
    if (azules.length) parr.push('Tarjeta azul para ' + lista(azules.map(e => nJug(t, e.jugador) + ' (' + nEq(t, e.equipo) + ')')) + '.');
    if (rojas.length) parr.push('Tarjeta roja para ' + lista(rojas.map(e => nJug(t, e.jugador) + ' (' + nEq(t, e.equipo) + ')')) + '.');
    if (p.mvp && nJug(t, p.mvp)) { const b = T.buscarJugador(t, p.mvp); parr.push('La figura del partido fue ' + b.jugador.nombre + ', de ' + b.equipo.nombre + '.'); }
    if (p.fase === 'final' && g) parr.push('¡' + NG + ' se corona campeón de ' + t.nombre + '!');

    return { titulo, texto: parr.join('\n\n') };
  }

  // Mantiene al día las noticias automáticas de un torneo. Devuelve true si cambió algo.
  function sincronizar(t) {
    if (!t || !Array.isArray(t.partidos)) return false;
    if (!Array.isArray(t.noticias)) t.noticias = [];
    const quitadas = t.noticiasQuitadas || {};
    let cambio = false;
    for (const p of t.partidos) {
      const id = 'n-' + p.id;
      const i = t.noticias.findIndex(n => n.id === id);
      const n = i >= 0 ? t.noticias[i] : null;
      const vale = p.estado === 'finalizado' && p.local && p.visita && !quitadas[p.id];
      if (!vale) {
        if (n && !n.editada) { t.noticias.splice(i, 1); cambio = true; }
        continue;
      }
      if (n && n.editada) continue;
      const f = firma(t, p);
      if (n && n.firma === f) continue;
      const c = generar(t, p);
      const nueva = { id, partido: p.id, auto: true, titulo: c.titulo, texto: c.texto, fecha: p.fin || (n && n.fecha) || Date.now(), firma: f };
      if (n) t.noticias[i] = nueva; else t.noticias.push(nueva);
      cambio = true;
    }
    // noticias de partidos que ya no existen
    const ids = new Set(t.partidos.map(p => p.id));
    const antes = t.noticias.length;
    t.noticias = t.noticias.filter(n => !n.partido || ids.has(n.partido) || n.editada);
    if (t.noticias.length !== antes) cambio = true;
    return cambio;
  }

  const api = { generar, sincronizar, firma };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Cronica = api;
})(typeof window !== 'undefined' ? window : this);
