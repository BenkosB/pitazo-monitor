/* Pitazo — tarjeta del jugador: valoración, atributos, logros e historial.
   La comparten la app del organizador y el monitor. Todo se calcula con los datos del torneo. */
(function (global) {
  'use strict';
  const T = global.Torneo, D = global.Deportes;

  const NIVELES = [
    { min: 0, id: 'bronce', nombre: 'Bronce', c1: '#6e4423', c2: '#c98d55', tinta: '#2a1708', brillo: '#f2c79a' },
    { min: 60, id: 'plata', nombre: 'Plata', c1: '#5b6472', c2: '#dfe4ea', tinta: '#1b222c', brillo: '#ffffff' },
    { min: 70, id: 'oro', nombre: 'Oro', c1: '#8a6510', c2: '#f4cf55', tinta: '#2b1f02', brillo: '#fff1b8' },
    { min: 80, id: 'elite', nombre: 'Élite', c1: '#0b1d3a', c2: '#1d5596', tinta: '#ffffff', brillo: '#ffb000' }
  ];
  const nivelDe = (v) => NIVELES.filter(n => v >= n.min).pop();
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));

  // Partidos del equipo (en vivo y terminados), en orden.
  function partidosEquipo(t, eid) {
    return t.partidos.filter(p => (p.local === eid || p.visita === eid) && (p.estado === 'finalizado' || p.estado === 'envivo'))
      .sort((a, b) => (a.fin || a.inicio || 0) - (b.fin || b.inicio || 0));
  }

  function historial(t, jid, eid) {
    return partidosEquipo(t, eid).map(p => {
      const m = T.marcador(p, t), rival = p.local === eid ? p.visita : p.local;
      const ev = p.eventos.filter(e => e.jugador === jid);
      const g = T.ganador(p, t);
      return {
        id: p.id, rival: rival, gf: m[eid], gc: m[rival], vivo: p.estado === 'envivo',
        res: p.estado !== 'finalizado' ? '' : g === eid ? 'G' : g ? 'P' : 'E',
        goles: ev.filter(e => e.tipo === 'gol').length,
        puntos: ev.filter(e => e.tipo === 'canasta' || e.tipo === 'tejo').reduce((s, e) => s + (e.valor || 0), 0),
        triples: ev.filter(e => e.tipo === 'canasta' && e.valor === 3).length,
        asist: p.eventos.filter(e => e.tipo === 'gol' && e.asistencia === jid).length,
        amarillas: ev.filter(e => e.tipo === 'amarilla').length, rojas: ev.filter(e => e.tipo === 'roja').length, azules: ev.filter(e => e.tipo === 'azul').length,
        mvp: p.estado === 'finalizado' && p.mvp === jid
      };
    });
  }

  function datos(t, jid) {
    const b = T.buscarJugador(t, jid);
    if (!b) return null;
    const j = b.jugador, e = b.equipo, fam = D.familia(t);
    const todas = T.estadisticasJugadores(t);
    const s = todas[jid] || { goles: 0, asistencias: 0, amarillas: 0, rojas: 0, faltas: 0, mvp: 0, pjArquero: 0, recibidos: 0, invictas: 0, puntos: 0, v1: 0, v2: 0, v3: 0, penales: 0, mano: 0, mecha: 0, embocinada: 0, monona: 0 };
    const hist = historial(t, jid, e.id);
    const fin = hist.filter(h => h.res);
    const pj = hist.length;
    const ganados = fin.filter(h => h.res === 'G').length;
    const info0 = { tablas: fin.filter(h => h.res === 'E').length };
    const campeon = T.campeon(t) === e.id;
    // Es arquero si está marcado con «A» en la plantilla o si atajó más de la mitad de los partidos. Tapar una vez no cambia su tarjeta.
    const arquero = fam === 'goles' && !!(j.arquero || s.pjArquero * 2 > pj);
    const tarj = s.amarillas + s.rojas;

    let v;
    if (fam === 'ajedrez') v = 55 + (pj ? ((ganados + (info0.tablas || 0) * 0.5) / pj) * 30 : 0);
    else if (fam === 'tejo') v = 52 + Math.min(18, (s.puntos / Math.max(pj, 1)) * 0.9) + s.monona * 2 + s.embocinada * 0.8 + s.mvp * 3;
    else if (fam === 'baloncesto') v = 52 + Math.min(30, (s.puntos / Math.max(pj, 1)) * 1.6) + Math.min(6, s.v3 * 0.6) + s.mvp * 3 - Math.min(6, s.faltas * 0.3);
    else if (fam === 'voleibol') v = 56 + (pj ? (ganados / pj) * 18 : 0) + s.mvp * 5 - tarj * 2;
    else if (arquero && s.pjArquero > 0) v = 56 + Math.max(0, 22 - (s.recibidos / s.pjArquero) * 5) + s.invictas * 3 + s.mvp * 3 + s.goles * 2 - tarj * 1.5;
    else v = 52 + Math.min(24, ((s.goles * 4 + s.asistencias * 3) / Math.max(pj, 1)) * 5) + Math.min(10, s.goles + s.asistencias * 0.5) + s.mvp * 3 - s.amarillas - (s.azules || 0) * 2 - s.rojas * 4;
    // Con pocos partidos la valoración se acerca a 55: un buen día no basta para ser élite.
    v = 55 + (v - 55) * Math.min(1, (pj + 1) / 5);
    if (campeon) v += 3;
    v = Math.round(lim(v, 40, 99));

    const posicion = fam === 'goles' ? (arquero ? 'ARQ' : 'JUG') : fam === 'baloncesto' ? 'BAL' : fam === 'tejo' ? 'TEJ' : fam === 'ajedrez' ? 'AJD' : t.deporte === 'voleibol' ? 'VOL' : t.deporte === 'padel' ? 'PÁD' : t.deporte === 'badminton' ? 'BÁD' : 'TM';
    let atributos;
    if (fam === 'ajedrez') atributos = [['PJ', pj], ['GAN', ganados], ['TAB', info0.tablas], ['PER', fin.length - ganados - info0.tablas], ['%', pj ? Math.round((ganados + info0.tablas * 0.5) / pj * 100) : 0], ['RON', pj]];
    else if (fam === 'tejo') atributos = [['PTS', s.puntos], ['MOÑ', s.monona], ['EMB', s.embocinada], ['MEC', s.mecha], ['MAN', s.mano], ['PJ', pj]];
    else if (fam === 'baloncesto') atributos = [['PTS', s.puntos], ['PJ', pj], ['PPP', pj ? (s.puntos / pj).toFixed(1) : '0'], [t.deporte === 'basket3x3' ? 'DOB' : 'TRI', t.deporte === 'basket3x3' ? s.v2 : s.v3], ['MVP', s.mvp], ['FAL', s.faltas]];
    else if (fam === 'voleibol') atributos = [['PJ', pj], ['GAN', ganados], ['MVP', s.mvp], ['AMA', s.amarillas], ['ROJ', s.rojas], ['%G', pj ? Math.round(ganados / pj * 100) : 0]];
    else if (arquero) atributos = [['PJ', s.pjArquero || pj], ['REC', s.recibidos], ['INV', s.invictas], ['PRM', s.pjArquero ? (s.recibidos / s.pjArquero).toFixed(1) : '0'], ['MVP', s.mvp], ['GOL', s.goles]];
    else atributos = [['GOL', s.goles], ['ASI', s.asistencias], ['PJ', pj], ['MVP', s.mvp], ['AMA', s.amarillas], ['ROJ', s.rojas]];

    // Líderes del torneo
    const lista = Object.values(todas);
    const maxDe = (k) => lista.reduce((m, x) => Math.max(m, x[k] || 0), 0);
    const maxPartido = (k) => hist.reduce((m, h) => Math.max(m, h[k]), 0);
    const L = [];
    const add = (id, nombre, desc, icono, ok) => L.push({ id, nombre, desc, icono, ok: !!ok });
    if (fam === 'goles') {
      add('gol', 'Primer gol', 'Marcar un gol', '⚽', s.goles >= 1);
      add('doblete', 'Doblete', '2 goles en un partido', '✌️', maxPartido('goles') >= 2);
      add('hattrick', 'Hat-trick', '3 goles en un partido', '🎩', maxPartido('goles') >= 3);
      add('goleador', 'Goleador', '5 goles en el torneo', '🔥', s.goles >= 5);
      add('maquina', 'Máquina de goles', '10 goles en el torneo', '🚀', s.goles >= 10);
      add('pichichi', 'Bota de oro', 'Líder de goleadores', '👟', s.goles > 0 && s.goles === maxDe('goles'));
      add('asistidor', 'Asistidor', '3 asistencias', '🎯', s.asistencias >= 3);
      if (arquero || s.invictas > 0) {
        add('muro', 'Muro', 'Una valla invicta', '🧤', s.invictas >= 1);
        add('candado', 'Candado', '3 vallas invictas', '🔒', s.invictas >= 3);
      }
    } else if (fam === 'baloncesto') {
      add('canasta', 'Primera canasta', 'Anotar puntos', '🏀', s.puntos > 0);
      add('veinte', '20 en un partido', '20 puntos en un juego', '🔥', maxPartido('puntos') >= 20);
      add('anotador', 'Anotador', '50 puntos en el torneo', '💯', s.puntos >= 50);
      add('triplista', 'Francotirador', t.deporte === 'basket3x3' ? '5 dobles de larga distancia' : '5 triples', '🎯', (t.deporte === 'basket3x3' ? s.v2 : s.v3) >= 5);
      add('maximo', 'Máximo anotador', 'Líder de puntos', '👑', s.puntos > 0 && s.puntos === maxDe('puntos'));
    } else if (fam === 'tejo') {
      add('mecha', 'Primera mecha', 'Reventar una mecha', '💥', s.mecha >= 1);
      add('embocinada', 'Embocinada', 'Meter el tejo en el bocín', '🎯', s.embocinada >= 1);
      add('monona', 'Moñona', 'Mecha y embocinada a la vez', '🔥', s.monona >= 1);
      add('monona3', 'Rey de la moñona', '3 moñonas', '👑', s.monona >= 3);
      add('maximo', 'Máximo tejista', 'Líder de puntos', '🏅', s.puntos > 0 && s.puntos === maxDe('puntos'));
    } else if (fam === 'ajedrez') {
      add('debut', 'Primera victoria', 'Ganar una partida', '♟️', ganados >= 1);
      add('racha', 'Racha', 'Ganar 3 partidas', '📈', ganados >= 3);
      add('invicto', 'Invicto', '4 partidas sin perder', '🛡️', fin.length >= 4 && fin.every(h => h.res !== 'P'));
    } else {
      add('debut', 'Debut', 'Jugar un partido', '🏐', pj >= 1);
      add('racha', 'Racha', 'Ganar 3 partidos', '📈', ganados >= 3);
    }
    if (fam !== 'ajedrez') {
      add('mvp', 'Figura', 'Ser la figura de un partido', '⭐', s.mvp >= 1);
      add('mvp3', 'Estrella', 'Figura 3 veces', '🌟', s.mvp >= 3);
      if (fam !== 'tejo') add('limpio', 'Juego limpio', '4 partidos sin tarjetas', '🕊️', fin.length >= 4 && tarj === 0);
    }
    add('campeon', 'Campeón', 'Ganar el torneo', '🏆', campeon);

    return { jugador: j, equipo: e, fam, stats: s, pj, ganados, valoracion: v, nivel: nivelDe(v), posicion, atributos, logros: L, historial: hist, campeon, torneo: t.nombre };
  }

  // ---------- Imagen de la tarjeta (canvas) ----------
  function cargar(src) {
    return new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }

  function forma(x, W, H) {
    const r = W * 0.07, n = W * 0.12;
    x.beginPath();
    x.moveTo(n, 0); x.lineTo(W - n, 0); x.quadraticCurveTo(W - n * 0.6, n * 0.75, W, n * 0.9);
    x.lineTo(W, H - r * 2.6); x.quadraticCurveTo(W, H - r * 1.2, W - r * 1.6, H - r * 0.7);
    x.lineTo(W / 2 + r, H - 2); x.quadraticCurveTo(W / 2, H + 2, W / 2 - r, H - 2);
    x.lineTo(r * 1.6, H - r * 0.7); x.quadraticCurveTo(0, H - r * 1.2, 0, H - r * 2.6);
    x.lineTo(0, n * 0.9); x.quadraticCurveTo(n * 0.6, n * 0.75, n, 0);
    x.closePath();
  }

  function iniciales(nombre) {
    const p = String(nombre || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }

  function ajustar(x, txt, max, tamIni, peso, fam) {
    let tam = tamIni;
    do { x.font = `${peso} ${tam}px ${fam}`; tam -= 2; } while (x.measureText(txt).width > max && tam > 12);
  }

  async function imagen(info, op) {
    op = op || {};
    const W = 600, H = 900, k = (op.tam || 600) / W;
    try { await document.fonts.load('800 40px "Saira Extra Condensed"'); await document.fonts.load('700 30px "Atkinson Hyperlegible"'); } catch (e) { /* fuentes del sistema */ }
    const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const x = c.getContext('2d'); x.scale(k, k);
    const N = info.nivel, DISP = '"Saira Extra Condensed", "Arial Narrow", sans-serif', TXT = '"Atkinson Hyperlegible", sans-serif';
    // Fondo
    x.save(); forma(x, W, H); x.clip();
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, N.c2); g.addColorStop(0.55, N.c1); g.addColorStop(1, N.c2);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalAlpha = 0.12; x.fillStyle = N.brillo;
    for (let i = -H; i < W; i += 46) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 22, 0); x.lineTo(i + 22 + H * 0.6, H); x.lineTo(i + H * 0.6, H); x.fill(); }
    x.globalAlpha = 1;
    // Foto
    const foto = await cargar(op.foto);
    const fx = 190, fy = 70, fw = 380, fh = 470;
    if (foto) {
      const kk = Math.max(fw / foto.width, fh / foto.height);
      const dw = foto.width * kk, dh = foto.height * kk;
      x.save(); x.beginPath(); x.rect(fx, fy, fw, fh); x.clip();
      x.drawImage(foto, fx + (fw - dw) / 2, fy, dw, dh);
      const f = x.createLinearGradient(0, fy + fh * 0.6, 0, fy + fh); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, N.c1);
      x.fillStyle = f; x.fillRect(fx, fy, fw, fh);
      const f2 = x.createLinearGradient(fx, 0, fx + 90, 0); f2.addColorStop(0, N.c1); f2.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = 0.6; x.fillStyle = f2; x.fillRect(fx, fy, 90, fh); x.globalAlpha = 1;
      x.restore();
    } else {
      x.fillStyle = 'rgba(0,0,0,.18)';
      x.beginPath(); x.arc(380, 250, 120, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(380, 520, 190, 150, 0, Math.PI, 0); x.fill();
      x.fillStyle = N.tinta; x.globalAlpha = 0.75; x.textAlign = 'center'; x.font = `800 120px ${DISP}`;
      x.fillText(iniciales(info.jugador.nombre), 380, 292); x.globalAlpha = 1;
    }
    // Valoración y posición
    x.fillStyle = N.tinta; x.textAlign = 'center';
    x.font = `800 150px ${DISP}`; x.fillText(String(info.valoracion), 110, 205);
    x.font = `800 56px ${DISP}`; x.fillText(info.posicion, 110, 262);
    x.fillStyle = N.tinta; x.globalAlpha = 0.5; x.fillRect(60, 285, 100, 3); x.globalAlpha = 1;
    // Número
    if (info.jugador.numero != null) { x.font = `800 64px ${DISP}`; x.fillText('#' + info.jugador.numero, 110, 360); }
    // Escudo
    const esc = await cargar(op.escudoSrc);
    if (esc) { const t = 96, r = esc.width / esc.height; x.drawImage(esc, 110 - (r >= 1 ? t : t * r) / 2, 390, r >= 1 ? t : t * r, r >= 1 ? t / r : t); }
    // Nombre
    x.fillStyle = N.tinta; x.textAlign = 'center';
    const nom = info.jugador.nombre.toUpperCase();
    ajustar(x, nom, W - 90, 76, 800, DISP);
    x.fillText(nom, W / 2, 610);
    x.globalAlpha = 0.5; x.fillRect(80, 636, W - 160, 3); x.globalAlpha = 1;
    // Atributos
    info.atributos.forEach((a, i) => {
      const col = i % 2, fila = Math.floor(i / 2);
      const ax = col ? 330 : 90, ay = 700 + fila * 62;
      x.textAlign = 'left'; x.font = `800 52px ${DISP}`; x.fillText(String(a[1]), ax, ay);
      const w = x.measureText(String(a[1])).width;
      x.font = `700 40px ${DISP}`; x.globalAlpha = 0.85; x.fillText(a[0], ax + Math.max(w, 52) + 14, ay); x.globalAlpha = 1;
    });
    x.globalAlpha = 0.5; x.fillRect(W / 2 - 1, 665, 2, 175); x.globalAlpha = 1;
    // Pie
    x.textAlign = 'center'; x.font = `700 22px ${TXT}`; x.globalAlpha = 0.8;
    ajustar(x, info.torneo, W - 160, 22, 700, TXT);
    x.fillText(info.torneo, W / 2, 868); x.globalAlpha = 1;
    x.restore();
    // Borde
    forma(x, W, H); x.lineWidth = 8; x.strokeStyle = N.brillo; x.globalAlpha = 0.9; x.stroke(); x.globalAlpha = 1;
    return c.toDataURL('image/png');
  }

  // Recorta una foto a 3:4 (de frente, la cara arriba) y la deja liviana.
  function recortarFoto(dataUrl) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        const W = 270, H = 360;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d');
        const k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
        const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
        x.drawImage(im, (W - dw) / 2, Math.min(0, (H - dh) * 0.25), dw, dh);
        let q = 0.82, u = c.toDataURL('image/jpeg', q);
        while (u.length > 60000 && q > 0.4) { q -= 0.1; u = c.toDataURL('image/jpeg', q); }
        res(u);
      };
      im.onerror = () => rej(new Error('La imagen no se pudo abrir.'));
      im.src = dataUrl;
    });
  }

  // ---------- Perfil (HTML) ----------
  function perfilHTML(ctx, info, src) {
    const esc = ctx.esc, s = info.stats, fam = info.fam;
    const ok = info.logros.filter(l => l.ok).length;
    const filas = [];
    if (fam === 'baloncesto') filas.push(['Puntos', s.puntos], ['Tiros libres', s.v1], ['Dobles', s.v2], ['Triples', s.v3], ['Faltas', s.faltas]);
    else if (fam === 'tejo') filas.push(['Puntos', s.puntos], ['Moñonas', s.monona], ['Embocinadas', s.embocinada], ['Mechas', s.mecha], ['Manos', s.mano]);
    else if (fam === 'goles') {
      filas.push(['Goles', s.goles], ['De penal', s.penales || 0], ['Asistencias', s.asistencias]);
      if (s.pjArquero) filas.push(['Partidos en el arco', s.pjArquero], ['Goles recibidos', s.recibidos], ['Vallas invictas', s.invictas]);
      filas.push(['Faltas', s.faltas]);
    }
    if (fam === 'ajedrez') filas.push(['Partidas', info.pj], ['Ganadas', info.ganados], ['Tablas', info.historial.filter(h => h.res === 'E').length]);
    else filas.push(['Partidos del equipo', info.pj], ['Figura del partido', s.mvp], ['Amarillas', s.amarillas], ['Rojas', s.rojas]);
    const linea = (h) => {
      const bits = [];
      if (h.goles) bits.push(h.goles + (h.goles === 1 ? ' gol' : ' goles'));
      if (h.puntos) bits.push(h.puntos + ' pts');
      if (h.asist) bits.push(h.asist + ' asist.');
      if (h.amarillas) bits.push('🟨'.repeat(h.amarillas));
      if (h.azules) bits.push('🟦');
      if (h.rojas) bits.push('🟥');
      if (h.mvp) bits.push('⭐ Figura');
      return `<div class="hist"><span class="res ${h.res || 'V'}">${h.vivo ? '●' : h.res}</span>${ctx.escudo(h.rival, 22)}<span class="riv">${esc(ctx.nombreEq(h.rival))}</span><b>${h.gf}-${h.gc}</b><small>${esc(bits.join(' · '))}</small></div>`;
    };
    return `<div class="perfil-tarjeta"><img id="tarjetaImg" alt="Tarjeta de ${esc(info.jugador.nombre)}" ${src ? `src="${src}"` : ''}>
      <div class="nivel ${info.nivel.id}">${esc(info.nivel.nombre)} · ${info.valoracion}</div></div>
      <div class="seccion">Logros <span class="cuenta">${ok}/${info.logros.length}</span></div>
      <div class="logros">${info.logros.map(l => `<div class="logro ${l.ok ? 'ok' : ''}"><span>${l.icono}</span><b>${esc(l.nombre)}</b><small>${esc(l.desc)}</small></div>`).join('')}</div>
      <div class="seccion">Estadísticas</div>
      <div class="tabla-wrap"><table class="t"><tbody>${filas.map(f => `<tr><td class="izq">${esc(f[0])}</td><td class="pts">${f[1]}</td></tr>`).join('')}</tbody></table></div>
      ${info.historial.length ? `<div class="seccion">Partidos</div><div class="tarjeta" style="padding:4px 10px">${info.historial.slice().reverse().map(linea).join('')}</div>` : ''}
      <p class="nota">La valoración sale de lo registrado en este torneo: ${fam === 'goles' ? 'goles, asistencias, vallas invictas, figuras y tarjetas' : fam === 'baloncesto' ? 'puntos por partido, triples, figuras y faltas' : fam === 'tejo' ? 'puntos por partido, moñonas, embocinadas y figuras' : fam === 'ajedrez' ? 'porcentaje de puntos (victorias y tablas)' : 'partidos ganados, figuras y tarjetas'}. Niveles: bronce, plata (60), oro (70) y élite (80).</p>`;
  }

  global.Tarjeta = { datos, imagen, recortarFoto, perfilHTML, NIVELES };
})(window);
