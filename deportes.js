/* Pitazo — catálogo de deportes y sus reglas por defecto (todas ajustables por torneo).
   Familias: «goles» (fútbol, fútbol sala, microfútbol), «baloncesto» (5x5 y 3x3),
   «voleibol» (todo lo que se juega por sets: voleibol, tenis de mesa, bádminton y pádel),
   «tejo» (tejo y minitejo) y «ajedrez».
   Participantes: «equipo» (con plantilla), «pareja» (2 jugadores) o «jugador» (individual). */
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
    rondas: 5,                // suizo: número de rondas
    participante: 'equipo',   // equipo | pareja | jugador
    amarillasSuspension: 3,   // cada N amarillas acumuladas = 1 fecha
    borrarAmarillas: true,    // al empezar la fase final se borran las amarillas acumuladas (las fechas pendientes se cumplen)
    fechasRoja: 1,            // roja por doble amarilla
    fechasRojaDirecta: 2,     // roja directa; por agresión sale del torneo
    tarjetaAzul: false,       // azul: sale del partido y lo puede reemplazar otro (fútbol de salón)
    azulesSuspension: 2,      // cada N azules acumuladas = 1 fecha
    jugadoresCancha: 0,       // titulares por equipo (0 = no se piden)
    usarCambios: false,       // botón «Cambio» en el partido en vivo
    maxCambios: 0,            // 0 = sin límite
    reingreso: true,          // ¿puede volver a entrar quien salió?
    canchas: [],              // canchas del torneo, para programar y avisar choques
    minutosBloque: 0,         // minutos que ocupa un partido en la cancha (0 = se calcula)
    desempate: null           // null = orden de siempre; ver PLANTILLAS_DESEMPATE en torneo.js
  };

  const GOLES = {
    periodos: 2, relojDescendente: false, prorroga: true, periodosProrroga: 2,
    faltasSinCastigo: 0, tmPorPeriodo: 0, minutosInferioridad: 0,
    woMarcador: 3,            // W.O.: 3-0 (Código Disciplinario FIFA, art. 28); fútbol sala, 5-0
    puntos: { g: 3, e: 1, p: 0 }
  };

  const DEPORTES = {
    futbol11: {
      nombre: 'Fútbol 11', corto: 'Fútbol', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 45, minutosProrroga: 15, jugadoresCancha: 11, usarCambios: true, maxCambios: 5, reingreso: false, maxJugadores: 25 }),
      reglas: 'Reglas de Juego IFAB: 2 tiempos de 45 min con el reloj corriendo (más el tiempo añadido) y, en eliminación, prórroga de 2 × 15 min y penales.'
    },
    futbol8: {
      nombre: 'Fútbol 8', corto: 'Fútbol 8', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 30, minutosProrroga: 5, jugadoresCancha: 8, usarCambios: true, maxJugadores: 18 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 30 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futbol7: {
      nombre: 'Fútbol 7', corto: 'Fútbol 7', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 25, minutosProrroga: 5, jugadoresCancha: 7, usarCambios: true, maxJugadores: 16 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 25 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futbol6: {
      nombre: 'Fútbol 6', corto: 'Fútbol 6', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 20, minutosProrroga: 5, jugadoresCancha: 6, usarCambios: true, maxJugadores: 14 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 20 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futbol5: {
      nombre: 'Fútbol 5', corto: 'Fútbol 5', familia: 'goles',
      config: Object.assign({}, GOLES, { minutosTiempo: 20, minutosProrroga: 5, jugadoresCancha: 5, usarCambios: true, maxJugadores: 12 }),
      reglas: 'No hay un reglamento único en Colombia: se dejan 2 tiempos de 20 min como valor típico. Ajústalo al reglamento de tu torneo.', tipico: true
    },
    futsal: {
      nombre: 'Fútbol sala (FIFA)', corto: 'Fútbol sala', familia: 'goles',
      config: Object.assign({}, GOLES, {
        minutosTiempo: 20, minutosProrroga: 5, relojDescendente: true,
        faltasSinCastigo: 5, tmPorPeriodo: 1, minutosInferioridad: 2, jugadoresCancha: 5, maxJugadores: 14, woMarcador: 5
      }),
      reglas: 'Reglas de Futsal FIFA: 2 tiempos de 20 min de juego efectivo, 1 tiempo muerto por equipo en cada tiempo, desde la 6.ª falta acumulada tiro libre directo sin barrera y, con una roja, 2 min con uno menos salvo que reciba gol.'
    },
    microfutbol: {
      nombre: 'Microfútbol / fútbol de salón', corto: 'Microfútbol', familia: 'goles',
      config: Object.assign({}, GOLES, {
        minutosTiempo: 20, minutosProrroga: 5, relojDescendente: true,
        faltasSinCastigo: 5, tmPorPeriodo: 1, minutosInferioridad: 0, jugadoresCancha: 5, maxJugadores: 14, tarjetaAzul: true
      }),
      reglas: 'Reglas de fútbol de salón AMF (Fecolfutsalón, 2016): 40 min de juego efectivo en 2 tiempos y, desde la 6.ª falta acumulable del equipo, tiro castigo sin barrera. Tarjeta azul como en los Juegos Intercolegiados 2026 de Mindeporte: dos amarillas en un partido equivalen a una azul, y dos azules acumuladas son una fecha. Revisa el tiempo muerto y las demás reglas de tu liga.'
    },
    baloncesto: {
      nombre: 'Baloncesto 5x5', corto: 'Baloncesto', familia: 'baloncesto',
      config: {
        periodos: 4, minutosTiempo: 10, minutosProrroga: 5, relojDescendente: true,
        valores: [1, 2, 3], bonusFaltas: 5, posesionFaltas: 0, faltasPersonales: 5,
        tmMitad1: 2, tmMitad2: 3, tmProrroga: 1, limitePuntos: 0, prorrogaPuntos: 0,
        puntos: { g: 2, e: 0, p: 1 }, jugadoresCancha: 5, maxJugadores: 12, amarillasSuspension: 0, woMarcador: 20
      },
      reglas: 'Reglas FIBA: 4 cuartos de 10 min y prórrogas de 5 min hasta desempatar; desde la 5.ª falta de equipo en un cuarto, 2 tiros libres; un jugador sale con 5 faltas; tiempos muertos: 2 en la primera mitad, 3 en la segunda y 1 por prórroga. Clasificación: 2 puntos por partido ganado y 1 por perdido.'
    },
    basket3x3: {
      nombre: 'Baloncesto 3x3', corto: '3x3', familia: 'baloncesto',
      config: {
        periodos: 1, minutosTiempo: 10, minutosProrroga: 0, relojDescendente: true,
        valores: [1, 2], bonusFaltas: 7, posesionFaltas: 10, faltasPersonales: 0,
        tmMitad1: 1, tmMitad2: 0, tmProrroga: 0, limitePuntos: 21, prorrogaPuntos: 2,
        puntos: { g: 2, e: 0, p: 1 }, jugadoresCancha: 3, maxJugadores: 4, amarillasSuspension: 0
      },
      reglas: 'Reglas FIBA 3x3: 10 min o gana el primero que llegue a 21; canasta de 1 y de 2 puntos (fuera del arco); faltas de equipo 7.ª a 9.ª, 2 tiros libres, y desde la 10.ª, 2 tiros libres y posesión; si hay empate, gana el primero que anote 2 puntos en la prórroga.'
    },
    tenismesa: {
      nombre: 'Tenis de mesa', corto: 'Tenis de mesa', familia: 'voleibol', icono: 'raqueta',
      modalidades: ['jugador', 'pareja'],
      config: {
        setsParaGanar: 3, puntosSet: 11, puntosDecisivo: 11, tope: 0, tmPorSet: 0, participante: 'jugador',
        puntos: { g: 2, e: 0, p: 1, g5: 2, p5: 1 }, maxJugadores: 2, amarillasSuspension: 0
      },
      reglas: 'Reglas ITTF: cada juego (set) lo gana quien llegue primero a 11 puntos con 2 de diferencia; el partido, al mejor de 5 juegos (se puede cambiar a 3 o 7). Clasificación: 2 puntos por ganar y 1 por perder.'
    },
    badminton: {
      nombre: 'Bádminton', corto: 'Bádminton', familia: 'voleibol', icono: 'raqueta',
      modalidades: ['jugador', 'pareja'],
      config: {
        setsParaGanar: 2, puntosSet: 15, puntosDecisivo: 15, tope: 21, tmPorSet: 0, participante: 'jugador',
        puntos: { g: 2, e: 0, p: 1, g5: 2, p5: 1 }, maxJugadores: 2, amarillasSuspension: 0
      },
      reglas: 'Reglas BWF desde el 4 de enero de 2027: al mejor de 3 juegos a 15 puntos; desde 14-14 se gana por 2 de diferencia y en 20-20 el punto 21 decide. En Ajustes puedes volver al sistema de 21 puntos. Clasificación: 2 puntos por ganar y 1 por perder.'
    },
    padel: {
      nombre: 'Pádel', corto: 'Pádel', familia: 'voleibol', icono: 'raqueta', marcaSets: 'juegos',
      modalidades: ['pareja'],
      config: {
        setsParaGanar: 2, juegosSet: 6, puntoOro: false, puntoEstrella: true, superTiebreak: false, tmPorSet: 0, participante: 'pareja', marcaSets: 'juegos',
        puntos: { g: 2, e: 0, p: 1, g5: 2, p5: 1 }, maxJugadores: 2, amarillasSuspension: 0
      },
      reglas: 'Reglas FIP: juegos a 15-30-40 con «Star Point» en 40-40 (hasta dos ventajas y luego un punto decisivo; se puede cambiar a punto de oro o a ventaja); set a 6 juegos con 2 de diferencia y muerte súbita a 7 en 6-6; al mejor de 3 sets (opcional: tercer set como súper tie-break a 10). Clasificación: 2 puntos por ganar y 1 por perder.'
    },
    tejo: {
      nombre: 'Tejo', corto: 'Tejo', familia: 'tejo', icono: 'tejo',
      modalidades: ['equipo', 'pareja', 'jugador'],
      config: {
        puntosMeta: 27, minutosTiempo: 40, periodos: 1, relojDescendente: true, participante: 'equipo',
        puntos: { g: 2, e: 0, p: 1 }, maxJugadores: 6, amarillasSuspension: 0
      },
      reglas: 'Reglamentos de Fedetejo y Mindeporte: mano 1 punto, mecha 3, embocinada 6 y moñona 9; el partido es a 27 puntos o 40 minutos, lo que ocurra primero. Clasificación: 2 puntos por ganar y 1 por perder; desempate por más figuras (moñonas, embocinadas, mechas), más puntos a favor, menos en contra y diferencia. Si al cumplirse el tiempo van empatados, la app espera la siguiente anotación (ajústalo a tu reglamento).'
    },
    minitejo: {
      nombre: 'Minitejo', corto: 'Minitejo', familia: 'tejo', icono: 'tejo',
      modalidades: ['equipo', 'pareja', 'jugador'],
      config: {
        puntosMeta: 27, minutosTiempo: 40, periodos: 1, relojDescendente: true, participante: 'equipo',
        puntos: { g: 2, e: 0, p: 1 }, maxJugadores: 6, amarillasSuspension: 0
      },
      reglas: 'Mismo puntaje del tejo (mano 1, mecha 3, embocinada 6, moñona 9) en cancha corta. La app deja la partida a 27 puntos o 40 minutos y, en la tabla, 2 puntos por ganar y 1 por perder, como en los reglamentos de minitejo de los Juegos Comunales; ajústalo a tu torneo.', tipico: true
    },
    ajedrez: {
      nombre: 'Ajedrez', corto: 'Ajedrez', familia: 'ajedrez', icono: 'ajedrez',
      modalidades: ['jugador'],
      config: {
        formato: 'suizo', rondas: 5, clasifican: 0, participante: 'jugador',
        puntos: { g: 1, e: 0.5, p: 0 }, maxJugadores: 1, amarillasSuspension: 0, tercerPuesto: false
      },
      reglas: 'Normas FIDE: victoria 1 punto, tablas ½ y derrota 0; si alguien queda sin rival en la ronda recibe 1 punto (bye). Sistema suizo: en cada ronda se enfrentan jugadores con puntaje parecido, sin repetir rival y alternando colores. Desempate: Buchholz menos el peor rival, Buchholz total, Sonneborn-Berger y número de victorias.'
    },
    voleibol: {
      nombre: 'Voleibol', corto: 'Voleibol', familia: 'voleibol',
      config: {
        setsParaGanar: 2, puntosSet: 25, puntosDecisivo: 15, tmPorSet: 2,
        puntos: { g: 3, e: 0, p: 0, g5: 2, p5: 1 }, jugadoresCancha: 6, maxJugadores: 14
      },
      reglas: 'Reglas FIVB: sets a 25 puntos y el set decisivo a 15, siempre ganando por 2; 2 tiempos muertos por equipo en cada set. Clasificación: partidos ganados y luego puntos (ganar sin llegar al set decisivo da 3; ganarlo en el decisivo da 2 al ganador y 1 al perdedor), relación de sets y relación de puntos. Por defecto, al mejor de 3 sets (la FIVB juega al mejor de 5).'
    }
  };

  const ORDEN = ['futbol11', 'futbol8', 'futbol7', 'futbol6', 'futbol5', 'futsal', 'microfutbol', 'baloncesto', 'basket3x3', 'voleibol', 'tenismesa', 'badminton', 'padel', 'tejo', 'minitejo', 'ajedrez'];
  // Grupos para escoger el deporte al crear un torneo.
  const GRUPOS = [
    ['Fútbol', ['futbol11', 'futbol8', 'futbol7', 'futbol6', 'futbol5']],
    ['Bajo techo', ['futsal', 'microfutbol', 'baloncesto', 'basket3x3', 'voleibol']],
    ['Raqueta', ['tenismesa', 'badminton', 'padel']],
    ['Tradicionales y mesa', ['tejo', 'minitejo', 'ajedrez']]
  ];

  // Campos ajustables en Ajustes, por familia: [clave, etiqueta, mín, máx].
  const CAMPOS = {
    goles: [['minutosTiempo', 'Minutos por tiempo', 1, 60], ['minutosProrroga', 'Minutos de cada prórroga', 1, 30],
      ['faltasSinCastigo', 'Faltas acumuladas sin castigo (0 = no se cuentan)', 0, 15], ['tmPorPeriodo', 'Tiempos muertos por tiempo', 0, 3],
      ['minutosInferioridad', 'Minutos con uno menos tras roja (0 = no)', 0, 5], ['woMarcador', 'Goles a favor de quien gana por W.O.', 1, 10], ['maxJugadores', 'Jugadores por plantilla', 3, 40]],
    baloncesto: [['periodos', 'Cuartos o periodos', 1, 4], ['minutosTiempo', 'Minutos por cuarto', 1, 20], ['minutosProrroga', 'Minutos de prórroga (0 = sin reloj)', 0, 10],
      ['bonusFaltas', 'Tiros libres desde la falta de equipo n.º', 0, 15], ['faltasPersonales', 'Faltas personales para salir (0 = sin límite)', 0, 10],
      ['limitePuntos', 'Gana quien llegue a (0 = sin límite)', 0, 50], ['maxJugadores', 'Jugadores por plantilla', 3, 20]],
    voleibol: [['setsParaGanar', 'Sets para ganar (2 = al mejor de 3, 3 = al mejor de 5)', 1, 3], ['puntosSet', 'Puntos por set', 5, 30],
      ['puntosDecisivo', 'Puntos del set decisivo', 5, 30], ['tmPorSet', 'Tiempos muertos por set', 0, 3], ['maxJugadores', 'Jugadores por plantilla', 6, 20]],
    raqueta: [['setsParaGanar', 'Juegos para ganar (2 = al mejor de 3, 3 = al mejor de 5, 4 = al mejor de 7)', 1, 4], ['puntosSet', 'Puntos por juego', 5, 30],
      ['puntosDecisivo', 'Puntos del juego decisivo', 5, 30], ['tope', 'Tope de puntos (0 = sin tope)', 0, 40]],
    padel: [['setsParaGanar', 'Sets para ganar (2 = al mejor de 3)', 1, 3], ['juegosSet', 'Juegos por set', 3, 6]],
    tejo: [['puntosMeta', 'Puntos para ganar', 9, 54], ['minutosTiempo', 'Minutos de partida (0 = sin reloj)', 0, 90], ['maxJugadores', 'Jugadores por equipo', 1, 10]],
    ajedrez: [['rondas', 'Rondas del suizo', 3, 11]]
  };
  // Campos de Ajustes del deporte: el pádel y la raqueta tienen los suyos.
  function camposDe(id) {
    const d = deporte(id);
    if (d.marcaSets === 'juegos') return CAMPOS.padel;
    if (d.icono === 'raqueta') return CAMPOS.raqueta;
    return CAMPOS[d.familia] || [];
  }
  // Cómo se llama a los participantes.
  function etiquetas(t) {
    const m = (t && t.config && t.config.participante) || 'equipo';
    if (m === 'jugador') return { uno: 'jugador', varios: 'jugadores', Uno: 'Jugador', Varios: 'Jugadores', modo: m };
    if (m === 'pareja') return { uno: 'pareja', varios: 'parejas', Uno: 'Pareja', Varios: 'Parejas', modo: m };
    return { uno: 'equipo', varios: 'equipos', Uno: 'Equipo', Varios: 'Equipos', modo: m };
  }

  function deporte(id) { return DEPORTES[id] || DEPORTES.futsal; }
  function familia(t) { return deporte(t && t.deporte).familia; }

  // Configuración completa de un deporte: comunes + propios del deporte.
  function configDe(id) {
    const d = deporte(id);
    const c = JSON.parse(JSON.stringify(Object.assign({}, COMUNES, d.config)));
    if (d.familia !== 'goles') { c.amarillasSuspension = 0; }
    return c;
  }

  // Ícono SVG por familia (sin emojis).
  function icono(id, tam) {
    const f = deporte(id).familia;
    tam = tam || 22;
    const a = `width="${tam}" height="${tam}" viewBox="0 0 24 24" class="ico-dep"`;
    if (f === 'baloncesto') return `<svg ${a}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8"/></svg>`;
    const ic = deporte(id).icono;
    if (ic === 'raqueta') return `<svg ${a}><ellipse cx="9.5" cy="9.5" rx="6" ry="6"/><path d="M13.8 13.8L20 20M7 7l5 5M12 7l-5 5"/><circle cx="19" cy="5" r="1.6"/></svg>`;
    if (ic === 'tejo') return `<svg ${a}><ellipse cx="12" cy="16" rx="8" ry="3.5"/><ellipse cx="12" cy="16" rx="3" ry="1.2"/><path d="M9 6l3 4 3-4M12 10V3"/></svg>`;
    if (ic === 'ajedrez') return `<svg ${a}><path d="M8 21h8M9 18h6l1 3H8zM10 18l-1-6h6l-1 6M9 12a3 3 0 1 1 6 0M12 3v3M10.5 4.5h3"/></svg>`;
    if (f === 'voleibol') return `<svg ${a}><circle cx="12" cy="12" r="9"/><path d="M12 3c0 5 3 8 8 9M12 12c-4 2-6 5-6 8M12 12c4 2 9 1 9-3M12 3c-4 3-5 7-3 11"/></svg>`;
    return `<svg ${a}><circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor"/><path d="M12 8V3.5M15.5 10.5l4-1.5M14.2 14.5l2.3 3.8M9.8 14.5l-2.3 3.8M8.5 10.5l-4-1.5"/></svg>`;
  }

  const api = { DEPORTES, ORDEN, GRUPOS, CAMPOS, COMUNES, deporte, familia, configDe, icono, camposDe, etiquetas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Deportes = api;
})(typeof window !== 'undefined' ? window : this);
