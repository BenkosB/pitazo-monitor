/* Pitazo — catálogo de deportes y sus reglas por defecto (todas ajustables por torneo).
   Familias: «goles» (fútbol, fútbol sala, microfútbol), «baloncesto» (5x5 y 3x3) y «voleibol». */
(function (global) {
  'use strict';

  // Campos comunes de los torneos (formato y disciplina).
  const COMUNES = {
    formato: 'liga',          // liga | grupos | eliminacion
    vueltas: 1,               // liga: 1 = todos contra todos, 2 = ida y vuelta
    clasifican: 4,            // liga: cuántos pasan a la fase final (0 = sin fase final)
    grupos: 2,                // grupos: cuántos grupos
    pasanPorGrupo: 2,         // grupos: cuántos pasan de cada grupo
    tercerPuesto: true,
    amarillasSuspension: 3,   // cada N amarillas acumuladas = 1 fecha
    fechasRoja: 1
  };

  const GOLES = {
    periodos: 2, relojDescendente: false, prorroga: true, periodosProrroga: 2,
    faltasSinCastigo: 0, tmPorPeriodo: 0, minutosInferioridad: 0,
    puntos: { g: 3, e: 1, p: 0 }
  };

  const DEPORTES = {
    futbol11: {
      nombre: 'Fútbol 11', corto: 'Fútbol', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 45, minutosProrroga: 15, maxJugadores: 25 }),
      reglas: 'Reglas de Juego IFAB: 2 tiempos de 45 min con el reloj corriendo (más el tiempo añadido) y, en eliminación, prórroga de 2 × 15 min y penales.'
    },
    futbol8: {
      nombre: 'Fútbol 8', corto: 'Fútbol 8', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 30, minutosProrroga: 5, maxJugadores: 18 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 30 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futbol7: {
      nombre: 'Fútbol 7', corto: 'Fútbol 7', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 25, minutosProrroga: 5, maxJugadores: 16 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 25 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futbol6: {
      nombre: 'Fútbol 6', corto: 'Fútbol 6', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 20, minutosProrroga: 5, maxJugadores: 14 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 20 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futbol5: {
      nombre: 'Fútbol 5', corto: 'Fútbol 5', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 20, minutosProrroga: 5, maxJugadores: 12 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 20 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futsal: {
      nombre: 'Fútbol sala (FIFA)', corto: 'Fútbol sala', familia: 'goles',
      config: Object.assign({}, GOLES, {
        minutosTiempo: 20, minutosProrroga: 5, relojDescendente: true,
        faltasSinCastigo: 5, tmPorPeriodo: 1, minutosInferioridad: 2, maxJugadores: 14
      }),
      reglas: 'Reglas de Futsal FIFA: 2 tiempos de 20 min de juego efectivo, 1 tiempo muerto por equipo en cada tiempo, desde la 6.ª falta acumulada tiro libre directo sin barrera y, con una roja, 2 min con uno menos salvo que reciba gol.'
    },
    microfutbol: {
      nombre: 'Microfútbol / fútbol de salón', corto: 'Microfútbol', familia: 'goles',
      config: Object.assign({}, GOLES, {
        minutosTiempo: 20, minutosProrroga: 5, relojDescendente: true,
        faltasSinCastigo: 5, tmPorPeriodo: 1, minutosInferioridad: 0, maxJugadores: 14
      }),
      reglas: 'Reglas de fútbol de salón AMF (Fecolfutsalón, 2016): 40 min de juego efectivo en 2 tiempos y, desde la 6.ª falta acumulable del equipo, tiro castigo sin barrera. Revisa el tiempo muerto y las demás reglas de tu liga.'
    },
    baloncesto: {
      nombre: 'Baloncesto 5x5', corto: 'Baloncesto', familia: 'baloncesto',
      config: {
        periodos: 4, minutosTiempo: 10, minutosProrroga: 5, relojDescendente: true,
        valores: [1, 2, 3], bonusFaltas: 5, posesionFaltas: 0, faltasPersonales: 5,
        tmMitad1: 2, tmMitad2: 3, tmProrroga: 1, limitePuntos: 0, prorrogaPuntos: 0,
        puntos: { g: 2, e: 0, p: 1 }, maxJugadores: 12, amarillasSuspension: 0
      },
      reglas: 'Reglas FIBA: 4 cuartos de 10 min y prórrogas de 5 min hasta desempatar; desde la 5.ª falta de equipo en un cuarto, 2 tiros libres; un jugador sale con 5 faltas; tiempos muertos: 2 en la primera mitad, 3 en la segunda y 1 por prórroga. Clasificación: 2 puntos por partido ganado y 1 por perdido.'
    },
    basket3x3: {
      nombre: 'Baloncesto 3x3', corto: '3x3', familia: 'baloncesto',
      config: {
        periodos: 1, minutosTiempo: 10, minutosProrroga: 0, relojDescendente: true,
        valores: [1, 2], bonusFaltas: 7, posesionFaltas: 10, faltasPersonales: 0,
        tmMitad1: 1, tmMitad2: 0, tmProrroga: 0, limitePuntos: 21, prorrogaPuntos: 2,
        puntos: { g: 2, e: 0, p: 1 }, maxJugadores: 4, amarillasSuspension: 0
      },
      reglas: 'Reglas FIBA 3x3: 10 min o gana el primero que llegue a 21; canasta de 1 y de 2 puntos (fuera del arco); faltas de equipo 7.ª a 9.ª, 2 tiros libres, y desde la 10.ª, 2 tiros libres y posesión; si hay empate, gana el primero que anote 2 puntos en la prórroga.'
    },
    voleibol: {
      nombre: 'Voleibol', corto: 'Voleibol', familia: 'voleibol',
      config: {
        setsParaGanar: 2, puntosSet: 25, puntosDecisivo: 15, tmPorSet: 2,
        puntos: { g: 3, e: 0, p: 0, g5: 2, p5: 1 }, maxJugadores: 14
      },
      reglas: 'Reglas FIVB: sets a 25 puntos y el set decisivo a 15, siempre ganando por 2; 2 tiempos muertos por equipo en cada set. Clasificación: partidos ganados y luego puntos (ganar sin llegar al set decisivo da 3; ganarlo en el decisivo da 2 al ganador y 1 al perdedor), relación de sets y relación de puntos. Por defecto, al mejor de 3 sets (la FIVB juega al mejor de 5).'
    }
  };

  const ORDEN = ['futbol11', 'futbol8', 'futbol7', 'futbol6', 'futbol5', 'futsal', 'microfutbol', 'baloncesto', 'basket3x3', 'voleibol'];

  // Campos ajustables en Ajustes, por familia: [clave, etiqueta, mín, máx].
  const CAMPOS = {
    goles: [['minutosTiempo', 'Minutos por tiempo', 1, 60], ['minutosProrroga', 'Minutos de cada prórroga', 1, 30],
      ['faltasSinCastigo', 'Faltas acumuladas sin castigo (0 = no se cuentan)', 0, 15], ['tmPorPeriodo', 'Tiempos muertos por tiempo', 0, 3],
      ['minutosInferioridad', 'Minutos con uno menos tras roja (0 = no)', 0, 5], ['maxJugadores', 'Jugadores por plantilla', 3, 40]],
    baloncesto: [['periodos', 'Cuartos o periodos', 1, 4], ['minutosTiempo', 'Minutos por cuarto', 1, 20], ['minutosProrroga', 'Minutos de prórroga (0 = sin reloj)', 0, 10],
      ['bonusFaltas', 'Tiros libres desde la falta de equipo n.º', 0, 15], ['faltasPersonales', 'Faltas personales para salir (0 = sin límite)', 0, 10],
      ['limitePuntos', 'Gana quien llegue a (0 = sin límite)', 0, 50], ['maxJugadores', 'Jugadores por plantilla', 3, 20]],
    voleibol: [['setsParaGanar', 'Sets para ganar (2 = al mejor de 3, 3 = al mejor de 5)', 1, 3], ['puntosSet', 'Puntos por set', 5, 30],
      ['puntosDecisivo', 'Puntos del set decisivo', 5, 30], ['tmPorSet', 'Tiempos muertos por set', 0, 3], ['maxJugadores', 'Jugadores por plantilla', 6, 20]]
  };

  function deporte(id) { return DEPORTES[id] || DEPORTES.futsal; }
  function familia(t) { return deporte(t && t.deporte).familia; }

  // Configuración completa de un deporte: comunes + propios del deporte.
  function configDe(id) {
    const d = deporte(id);
    const c = JSON.parse(JSON.stringify(Object.assign({}, COMUNES, d.config)));
    if (d.familia === 'baloncesto' || d.familia === 'voleibol') { c.amarillasSuspension = 0; }
    return c;
  }

  // Ícono SVG por familia (sin emojis).
  function icono(id, tam) {
    const f = deporte(id).familia;
    tam = tam || 22;
    const a = `width="${tam}" height="${tam}" viewBox="0 0 24 24" class="ico-dep"`;
    if (f === 'baloncesto') return `<svg ${a}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8"/></svg>`;
    if (f === 'voleibol') return `<svg ${a}><circle cx="12" cy="12" r="9"/><path d="M12 3c0 5 3 8 8 9M12 12c-4 2-6 5-6 8M12 12c4 2 9 1 9-3M12 3c-4 3-5 7-3 11"/></svg>`;
    return `<svg ${a}><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/><path d="M12 8V3.5M15.5 10.5l4-1.5M14.2 14.5l2.3 3.8M9.8 14.5l-2.3 3.8M8.5 10.5l-4-1.5"/></svg>`;
  }

  const api = { DEPORTES, ORDEN, CAMPOS, COMUNES, deporte, familia, configDe, icono };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Deportes = api;
})(typeof window !== 'undefined' ? window : this);
