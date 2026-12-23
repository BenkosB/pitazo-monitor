/* Pitazo — piezas gráficas: imagen de la jornada para WhatsApp (1080×1920) y planilla oficial del partido en PDF.
   Todo se dibuja en un lienzo del navegador; no usa servicios externos. */
(function (global) {
  'use strict';
  const T = global.Torneo, ES = global.Escudos, V = global.Vistas, N = global.Novedades;
  const DISP = '"Saira Extra Condensed", "Arial Narrow", sans-serif', TXT = '"Atkinson Hyperlegible", Arial, sans-serif';
  const COLORES = { verde: ['#1f5a2a', '#3f8f3a'], azul: ['#123b7a', '#2f6fd0'], rojo: ['#7a1420', '#d0343f'], naranja: ['#8a3a06', '#f07a1a'], morado: ['#3d1e6d', '#7b46c9'], negro: ['#111111', '#4a4a4a'] };

  async function fuentes() {
    try { await Promise.all([document.fonts.load('800 60px "Saira Extra Condensed"'), document.fonts.load('700 30px "Saira Extra Condensed"'), document.fonts.load('700 30px "Atkinson Hyperlegible"'), document.fonts.load('400 30px "Atkinson Hyperlegible"')]); } catch (e) { /* fuentes del sistema */ }
  }
  function cargar(src) {
    return new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }
  function srcEscudo(eq) {
    if (!eq || !eq.escudo) return null;
    if (eq.escudo.tipo === 'img' && /^data:image\//.test(eq.escudo.src || '')) return eq.escudo.src;
    if (eq.escudo.tipo === 'gen') return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ES.svg(eq.escudo, 100));
    return null;
  }
  function redondo(x, X, Y, W, H, r) {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
  }
  function ajustar(x, txt, max, tam, peso, fam, min) {
    do { x.font = `${peso} ${tam}px ${fam}`; tam -= 2; } while (x.measureText(txt).width > max && tam > (min || 14));
    return tam + 2;
  }
  // Parte un texto en hasta n líneas que quepan en max (reduce la letra si hace falta).
  function lineas(x, txt, max, tam, peso, fam, n, min) {
    const pal = String(txt).split(/\s+/).filter(Boolean);
    for (let s = tam; s >= (min || 18); s -= 2) {
      x.font = `${peso} ${s}px ${fam}`;
      const out = []; let cur = '';
      for (const w of pal) { const p = cur ? cur + ' ' + w : w; if (x.measureText(p).width <= max) cur = p; else { if (cur) out.push(cur); cur = w; } }
      if (cur) out.push(cur);
      if (out.length <= n && out.every(l => x.measureText(l).width <= max)) return { lineas: out, tam: s };
    }
    x.font = `${peso} ${min || 18}px ${fam}`;
    let l = String(txt); while (l.length > 3 && x.measureText(l + '…').width > max) l = l.slice(0, -1);
    return { lineas: [l + '…'], tam: min || 18 };
  }
  function cubrir(x, im, W, H) {
    const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
    x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }
  function contener(x, im, X, Y, W, H) {
    const k = Math.min(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
    x.drawImage(im, X + (W - w) / 2, Y + (H - h) / 2, w, h);
    return w;
  }

  // Fondo incluido: cielo, montañas y cancha con franjas de corte (dibujado, sin fotos de terceros).
  function fondoIncluido(x, W, H) {
    const cielo = x.createLinearGradient(0, 0, 0, H * 0.5);
    cielo.addColorStop(0, '#6fb6ee'); cielo.addColorStop(0.6, '#bfe2fb'); cielo.addColorStop(1, '#e9f6ff');
    x.fillStyle = cielo; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.85)';
    for (const [cx, cy, r] of [[180, 150, 70], [260, 140, 90], [340, 160, 60], [760, 240, 80], [850, 225, 100], [950, 250, 70]]) { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#7fae86';
    x.beginPath(); x.moveTo(0, H * 0.42); x.quadraticCurveTo(W * 0.25, H * 0.33, W * 0.5, H * 0.4); x.quadraticCurveTo(W * 0.75, H * 0.31, W, H * 0.38); x.lineTo(W, H * 0.5); x.lineTo(0, H * 0.5); x.fill();
    x.fillStyle = '#4f8f4c';
    x.beginPath(); x.moveTo(0, H * 0.47); x.quadraticCurveTo(W * 0.35, H * 0.4, W * 0.6, H * 0.46); x.quadraticCurveTo(W * 0.85, H * 0.42, W, H * 0.45); x.lineTo(W, H * 0.52); x.lineTo(0, H * 0.52); x.fill();
    const g = x.createLinearGradient(0, H * 0.48, 0, H);
    g.addColorStop(0, '#3c8f34'); g.addColorStop(1, '#2a7423');
    x.fillStyle = g; x.fillRect(0, H * 0.48, W, H * 0.52);
    for (let i = 0; i < 9; i++) {
      x.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)';
      const y0 = H * 0.48 + i * (H * 0.52 / 9);
      x.fillRect(0, y0, W, H * 0.52 / 9);
    }
  }

  function iconoCalendario(x, X, Y, s, color) {
    x.fillStyle = color; redondo(x, X, Y + s * 0.12, s, s * 0.88, s * 0.14); x.fill();
    x.fillStyle = '#fff'; x.fillRect(X + s * 0.12, Y + s * 0.38, s * 0.76, s * 0.5);
    x.fillStyle = color; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) x.fillRect(X + s * (0.2 + i * 0.22), Y + s * (0.46 + j * 0.2), s * 0.14, s * 0.12);
  }

  /* Imagen de la jornada.
     op: { t, partidos, titulo1, titulo2, subtitulo, etiqueta, frase, organiza, logos[], fondo, color, nombreEq(id), equipo(id), fechaTxt(f) } */
  async function imagenJornada(op) {
    await fuentes();
    const W = 1080, H = 1920;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const [osc, acento] = COLORES[op.color] || COLORES.verde;
    const fondo = op.fondo ? await cargar(op.fondo) : null;
    if (fondo) {
      cubrir(x, fondo, W, H);
      const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(255,255,255,.78)'); v.addColorStop(0.32, 'rgba(255,255,255,.35)'); v.addColorStop(0.7, 'rgba(0,0,0,.05)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
      x.fillStyle = v; x.fillRect(0, 0, W, H);
    } else fondoIncluido(x, W, H);

    // Títulos
    let y = 70;
    if (op.titulo1) {
      const tam = ajustar(x, op.titulo1.toUpperCase(), 640, 62, 700, TXT, 30);
      x.font = `700 ${tam}px ${TXT}`;
      const t1 = op.titulo1.toUpperCase().split('').join(String.fromCharCode(8202));
      const w1 = x.measureText(t1).width;
      x.fillStyle = osc; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(t1, W / 2, y + 40);
      x.fillRect(60, y + 40, Math.max(0, (W - w1) / 2 - 90), 5); x.fillRect(W / 2 + w1 / 2 + 30, y + 40, Math.max(0, (W - w1) / 2 - 90), 5);
      y += 90;
    }
    const big = lineas(x, (op.titulo2 || op.t.nombre).toUpperCase(), 960, 210, 800, DISP, 2, 90);
    x.fillStyle = osc; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = `800 ${big.tam}px ${DISP}`;
    for (const l of big.lineas) { y += big.tam * 0.86; x.fillText(l, W / 2, y); }
    // trazo bajo el título
    y += 26;
    x.strokeStyle = acento; x.lineWidth = 12; x.lineCap = 'round';
    x.beginPath(); x.moveTo(W * 0.3, y + 8); x.quadraticCurveTo(W * 0.55, y - 14, W * 0.8, y); x.stroke();
    y += 30;
    if (op.subtitulo) {
      const s = lineas(x, op.subtitulo, 900, 58, 700, TXT, 2, 34);
      x.font = `italic 700 ${s.tam}px ${TXT}`; x.fillStyle = '#16231a';
      for (const l of s.lineas) { y += s.tam * 1.12; x.fillText(l, W / 2, y); }
      y += 18;
    }
    // Etiqueta (JORNADA 3)
    const et = (op.etiqueta || '').toUpperCase();
    if (et) {
      x.font = `700 50px ${TXT}`;
      const we = Math.max(360, x.measureText(et).width + 120);
      y += 24;
      x.fillStyle = osc; redondo(x, (W - we) / 2, y, we, 84, 42); x.fill();
      x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(et, W / 2, y + 44);
      y += 84;
    }
    y += 28;

    // Pie (organiza y patrocinadores)
    const logos = [];
    for (const s of op.logos || []) { const im = await cargar(s); if (im) logos.push(im); }
    const conPie = !!(op.organiza || logos.length);
    const pieH = conPie ? 150 : 0;
    const yPie = H - 40 - pieH;
    const fraseH = op.frase ? 230 : 0;
    const ps = op.partidos;
    const disp = yPie - (conPie ? 30 : 0) - fraseH - y;
    const cuandoDe = (p) => [op.fechaTxt(p.fecha), p.lugar].filter(Boolean).join(' • ');
    const altos = ps.map(p => cuandoDe(p) ? 232 : 176);
    const gap = 26;
    const k = Math.min(1.12, (disp - gap * (ps.length - 1)) / Math.max(1, altos.reduce((a, b) => a + b, 0)));
    const total = altos.reduce((a, b) => a + b * k, 0) + gap * (ps.length - 1);
    let cy = y + Math.max(0, (disp - total) / 2.5);
    const esc = [];
    for (const p of ps) esc.push([await cargar(srcEscudo(op.equipo(p.local))), await cargar(srcEscudo(op.equipo(p.visita)))]);
    ps.forEach((p, i) => {
      const cardH = altos[i] * k, cx = 54, cw = W - 108;
      x.save();
      x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 24 * k; x.shadowOffsetY = 6 * k;
      x.fillStyle = 'rgba(255,255,255,.93)'; redondo(x, cx, cy, cw, cardH, 40 * k); x.fill();
      x.restore();
      const filaH = 176 * k;
      const es = Math.min(120 * k, filaH * 0.72);
      const yc = cy + filaH / 2;
      const lado = (eqId, im, izq) => {
        const ex = izq ? cx + 30 * k : cx + cw - 30 * k - es;
        if (im) contener(x, im, ex, yc - es / 2, es, es);
        else { x.strokeStyle = '#9aa5a0'; x.lineWidth = 3; redondo(x, ex, yc - es / 2, es, es, es * 0.25); x.stroke(); }
        const tx = izq ? ex + es + 18 * k : ex - 18 * k;
        const maxN = Math.abs((izq ? W / 2 - 108 * k : W / 2 + 108 * k) - tx) - 12 * k;
        const nm = lineas(x, op.nombreEq(eqId).toUpperCase(), maxN, 56 * k, 800, DISP, 2, 24 * k);
        x.font = `800 ${nm.tam}px ${DISP}`; x.fillStyle = '#16231a'; x.textBaseline = 'middle';
        x.textAlign = izq ? 'left' : 'right';
        nm.lineas.forEach((l, j) => x.fillText(l, tx, yc + (j - (nm.lineas.length - 1) / 2) * nm.tam * 0.95));
      };
      lado(p.local, esc[i][0], true);
      lado(p.visita, esc[i][1], false);
      x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(W / 2 - 100 * k, cy + 30 * k); x.lineTo(W / 2 - 100 * k, cy + filaH - 30 * k); x.moveTo(W / 2 + 100 * k, cy + 30 * k); x.lineTo(W / 2 + 100 * k, cy + filaH - 30 * k); x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = osc;
      const m = p.estado === 'finalizado' ? T.marcador(p, op.t) : null;
      const sub = op.subEtiqueta ? op.subEtiqueta(p) : '';
      x.font = `800 ${Math.round(96 * k)}px ${DISP}`; x.fillText(m ? m[p.local] + ' - ' + m[p.visita] : 'VS', W / 2, yc + (sub ? -12 * k : 4 * k), 190 * k);
      if (sub) { x.font = `700 ${Math.round(24 * k)}px ${TXT}`; x.fillStyle = '#2a332d'; x.fillText(sub.toUpperCase(), W / 2, yc + 46 * k, 190 * k); }
      const cuando = cuandoDe(p);
      if (cuando) {
        x.strokeStyle = 'rgba(0,0,0,.1)'; x.beginPath(); x.moveTo(cx + 40 * k, cy + filaH); x.lineTo(cx + cw - 40 * k, cy + filaH); x.stroke();
        x.font = `700 ${Math.round(30 * k)}px ${TXT}`; x.textAlign = 'left';
        const tw = Math.min(x.measureText(cuando).width, cw - 140 * k);
        const ix = W / 2 - (tw + 46 * k) / 2, iy = cy + filaH + (cardH - filaH) / 2 - 18 * k;
        iconoCalendario(x, ix, iy, 34 * k, acento);
        x.fillStyle = '#2a332d'; x.fillText(cuando, ix + 46 * k, iy + 19 * k, cw - 140 * k);
      }
      cy += cardH + gap;
    });

    // Frase final
    if (op.frase) {
      const s = lineas(x, op.frase, 820, 92, 800, DISP, 2, 50);
      x.save(); x.font = `italic 800 ${s.tam}px ${DISP}`; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
      x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 16; x.fillStyle = '#fff';
      let fy = yPie - (conPie ? 40 : 10) - (s.lineas.length - 1) * s.tam * 0.95;
      for (const l of s.lineas) { x.fillText(l, W - 60, fy); fy += s.tam * 0.95; }
      x.restore();
    }
    // Pie
    if (conPie) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 18;
      x.fillStyle = 'rgba(255,255,255,.95)'; redondo(x, 30, yPie, W - 60, pieH, 30); x.fill(); x.restore();
      let px = 64; const pcy = yPie + pieH / 2;
      if (!logos.length && op.organiza) {
        x.font = `italic 700 34px ${TXT}`; const w1 = x.measureText('Organiza: ').width;
        const ft0 = ajustar(x, op.organiza.toUpperCase(), W - 200 - w1, 44, 800, TXT, 22);
        px = Math.max(64, (W - w1 - Math.min(x.measureText(op.organiza.toUpperCase()).width, W - 200 - w1)) / 2);
        x.font = `800 ${ft0}px ${TXT}`;
      }
      x.textAlign = 'left'; x.textBaseline = 'middle';
      if (op.organiza) {
        x.font = `italic 700 34px ${TXT}`; x.fillStyle = '#16231a'; x.fillText('Organiza:', px, pcy); px += x.measureText('Organiza: ').width;
        const maxOrg = logos.length ? 330 : W - 64 - px - 40;
        const ft = ajustar(x, op.organiza.toUpperCase(), maxOrg, 40, 800, TXT, 22);
        x.font = `800 ${ft}px ${TXT}`; x.fillStyle = acento === COLORES.verde[1] ? '#c3262e' : acento;
        x.fillText(op.organiza.toUpperCase(), px, pcy, maxOrg); px += Math.min(x.measureText(op.organiza.toUpperCase()).width, maxOrg) + 36;
      }
      if (logos.length) {
        x.font = `italic 700 34px ${TXT}`; x.fillStyle = '#16231a'; x.fillText('Apoyan:', px, pcy); px += x.measureText('Apoyan: ').width + 6;
        const libre = W - 60 - px, lh = pieH - 34, gapL = 18;
        const lw = Math.min(190, (libre - gapL * (logos.length - 1)) / logos.length);
        for (const im of logos) { contener(x, im, px, yPie + 17, lw, lh); px += lw + gapL; }
      }
    }
    return c.toDataURL('image/png');
  }

  // ---------- Planilla oficial (oficio 8,5 × 13 in, como la que se usa en papel) ----------
  function mmss(seg) { seg = Math.max(0, Math.round(seg || 0)); return String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0'); }

  /* op: { t, p, nombreEq(id), equipo(id), fechaTxt, banner, ganador } */
  async function planilla(op) {
    await fuentes();
    const t = op.t, p = op.p;
    const PW = 612, PH = 936, S = 3;
    const c = document.createElement('canvas'); c.width = PW * S; c.height = PH * S;
    const x = c.getContext('2d'); x.scale(S, S);
    x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
    const L = 26, R = PW - 26, Wt = R - L;
    const linea = (x1, y1, x2, y2, w) => { x.lineWidth = w || 0.6; x.strokeStyle = '#000'; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
    const caja = (X, Y, W, H, fill, w) => { if (fill) { x.fillStyle = fill; x.fillRect(X, Y, W, H); } x.lineWidth = w || 0.6; x.strokeStyle = '#000'; x.strokeRect(X, Y, W, H); };
    const txt = (s, X, Y, o) => {
      o = o || {};
      x.font = `${o.peso || 700} ${o.tam || 7.4}px ${o.fam || TXT}`; x.fillStyle = o.color || '#000';
      x.textAlign = o.al || 'left'; x.textBaseline = 'middle';
      x.fillText(String(s == null ? '' : s), X, Y, o.max || 400);
    };
    const dato = (s, X, Y, max) => txt(s, X, Y, { peso: 400, tam: 7.6, color: '#0b2a8a', max });

    // Encabezado: banner o nombre del torneo
    const ban = op.banner ? await cargar(op.banner) : null;
    if (ban) { const w = contener(x, ban, L, 14, Wt, 54); if (!w) txt(t.nombre, PW / 2, 40, { al: 'center', tam: 26, fam: DISP, peso: 800 }); }
    else {
      x.fillStyle = '#e9e9e9'; x.fillRect(L, 16, Wt, 50);
      txt(t.nombre.toUpperCase(), PW / 2, 34, { al: 'center', tam: 24, fam: DISP, peso: 800, max: Wt - 20 });
      txt('PLANILLA DE JUEGO · ' + (global.Deportes ? global.Deportes.deporte(t.deporte).nombre.toUpperCase() : ''), PW / 2, 56, { al: 'center', tam: 8.5, peso: 700, max: Wt - 20 });
    }

    // Bloque de datos
    const m = T.marcador(p, t);
    const porTiempo = (eq, tiempo) => p.eventos.filter(e => e.tiempo === tiempo && ((e.tipo === 'gol' && e.equipo === eq) || (e.tipo === 'autogol' && e.equipo !== eq && (e.equipo === p.local || e.equipo === p.visita)))).length;
    const hayTiempo = (n) => p.eventos.some(e => e.tiempo === n) || (p.reloj && p.reloj.tiempo >= n);
    const of = p.oficiales || {};
    const cfg = t.config || {};
    let y = 76; const rh = 15.5;
    const xMid = L + 300, xRes = L + 340;
    caja(L, y, Wt, rh * 9, null, 1.2);
    for (let i = 1; i < 9; i++) linea(L, y + rh * i, xRes, y + rh * i);
    for (let i = 1; i < 7; i++) linea(xRes, y + rh * i, R, y + rh * i);
    linea(xRes, y, xRes, y + rh * 9, 1.2);
    // fila 1
    x.fillStyle = '#d9d9d9'; x.fillRect(L + 0.6, y + 0.6, Wt - 1.2, rh - 1.2);
    linea(xMid - 70, y, xMid - 70, y + rh);
    txt('A:', L + 4, y + rh / 2); dato(op.nombreEq(p.local), L + 18, y + rh / 2, 220);
    txt('B:', xMid - 66, y + rh / 2); dato(op.nombreEq(p.visita), xMid - 52, y + rh / 2, 110);
    txt('RESULTADO', (xRes + R) / 2, y + rh / 2, { al: 'center', tam: 9 });
    // filas 2-4
    const c1 = xMid - 70;
    linea(c1, y + rh, c1, y + rh * 4);
    txt('Torneo:', L + 4, y + rh * 1.5); dato(t.nombre, L + 36, y + rh * 1.5, c1 - L - 40);
    txt('Categoría:', c1 + 4, y + rh * 1.5); dato(cfg.categoria || '', c1 + 46, y + rh * 1.5, 120);
    linea(L + 156, y + rh * 2, L + 156, y + rh * 3);
    txt('Escenario:', L + 4, y + rh * 2.5); dato(p.lugar || '', L + 46, y + rh * 2.5, 106);
    const rama = cfg.rama || '';
    txt('Rama:', L + 160, y + rh * 2.5); txt('M', L + 196, y + rh * 2.5); txt('F', L + 222, y + rh * 2.5);
    if (rama === 'M' || rama === 'Mixto') { x.lineWidth = 1; x.strokeStyle = '#0b2a8a'; x.beginPath(); x.arc(L + 199, y + rh * 2.5, 6, 0, 7); x.stroke(); }
    if (rama === 'F' || rama === 'Mixto') { x.lineWidth = 1; x.strokeStyle = '#0b2a8a'; x.beginPath(); x.arc(L + 224, y + rh * 2.5, 6, 0, 7); x.stroke(); }
    const fecha = typeof p.fecha === 'string' && /^\d{4}-\d{2}-\d{2}/.test(p.fecha) ? new Date(p.fecha.length === 10 ? p.fecha + 'T00:00' : p.fecha) : null;
    const hora = fecha && !isNaN(fecha) && p.fecha.length > 10 ? fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
    const dia = fecha && !isNaN(fecha) ? fecha.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
    txt('Hora:', c1 + 4, y + rh * 2.5); dato(hora, c1 + 30, y + rh * 2.5, 120);
    linea(L + 72, y + rh * 3, L + 72, y + rh * 4);
    txt('Grupo:', L + 4, y + rh * 3.5); dato(p.grupo || '', L + 34, y + rh * 3.5, 36);
    txt('Fase:', L + 76, y + rh * 3.5); dato(V.nombreFase(p), L + 100, y + rh * 3.5, c1 - L - 104);
    linea(c1 + 58, y + rh * 3, c1 + 58, y + rh * 4);
    txt('J. N°', c1 + 4, y + rh * 3.5); dato(p.jornada || '', c1 + 30, y + rh * 3.5, 26);
    txt('Fecha:', c1 + 62, y + rh * 3.5); dato(dia, c1 + 92, y + rh * 3.5, 70);
    // oficiales
    const xNom = L + 106;
    linea(xNom, y + rh * 4, xNom, y + rh * 9);
    [['ÁRBITRO', of.arbitro], ['SEGUNDO ÁRBITRO', of.arbitro2], ['TERCER ÁRBITRO', of.arbitro3], ['CRONOMETRADOR', of.crono], ['COORDINADOR', of.coord]].forEach((r, i) => {
      txt(r[0], L + 4, y + rh * (4.5 + i)); dato(r[1] || '', xNom + 4, y + rh * (4.5 + i), xRes - xNom - 8);
    });
    // resultados
    const xX = R - 50;
    linea(xX, y + rh, xX, y + rh * 7);
    const filasRes = [['1er TIEMPO', 1], ['2do TIEMPO', 2], ['1ra PRÓRROGA', 3], ['2da PRÓRROGA', 4]];
    filasRes.forEach((r, i) => {
      txt(r[0], (xRes + xX) / 2, y + rh * (1.5 + i), { al: 'center' });
      const jugado = r[1] <= 2 ? p.estado !== 'pendiente' : hayTiempo(r[1]);
      txt(jugado ? `${porTiempo(p.local, r[1])}  x  ${porTiempo(p.visita, r[1])}` : 'x', (xX + R) / 2, y + rh * (1.5 + i), { al: 'center', color: jugado ? '#0b2a8a' : '#000', peso: jugado ? 700 : 400 });
    });
    txt('PENALES', (xRes + xX) / 2, y + rh * 5.5, { al: 'center' });
    txt(p.penales ? `${p.penales[p.local]}  x  ${p.penales[p.visita]}` : 'x', (xX + R) / 2, y + rh * 5.5, { al: 'center', color: p.penales ? '#0b2a8a' : '#000' });
    txt('RESULTADO FINAL', (xRes + xX) / 2, y + rh * 6.5, { al: 'center' });
    txt(p.estado === 'finalizado' ? `${m[p.local]}  x  ${m[p.visita]}` : 'x', (xX + R) / 2, y + rh * 6.5, { al: 'center', color: '#0b2a8a', tam: 8.4 });
    x.fillStyle = '#d9d9d9'; x.fillRect(xRes + 0.6, y + rh * 7 + 0.6, (R - xRes) * 0.6, rh * 2 - 1.2);
    linea(xRes + (R - xRes) * 0.6, y + rh * 7, xRes + (R - xRes) * 0.6, y + rh * 9);
    txt('EQUIPO GANADOR', xRes + (R - xRes) * 0.3, y + rh * 8, { al: 'center', tam: 9.5 });
    txt(op.ganador || '', xRes + (R - xRes) * 0.8, y + rh * 8, { al: 'center', color: '#0b2a8a', max: (R - xRes) * 0.4 - 6, tam: 8 });
    y += rh * 9 + 8;

    // Bloques de equipo
    const jugadoresDe = (eqId) => {
      const e = op.equipo(eqId) || { jugadores: [] };
      const conv = p.convocados && Array.isArray(p.convocados[eqId]) ? new Set(p.convocados[eqId]) : null;
      const conJugadas = new Set(p.eventos.filter(ev => ev.equipo === eqId && ev.jugador).map(ev => ev.jugador));
      return (e.jugadores || []).filter(j => !conv || conv.has(j.id) || conJugadas.has(j.id))
        .slice().sort((a, b) => (a.numero == null ? 999 : a.numero) - (b.numero == null ? 999 : b.numero));
    };
    const nFilas = Math.max(12, jugadoresDe(p.local).length, jugadoresDe(p.visita).length);
    const NOV = 96; // espacio para novedades y observaciones de los árbitros
    const altoFila = Math.max(8, Math.min(19, (PH - 24 - y - 12 - NOV - 8) / (2 * (nFilas + 6))));
    const bloque = (eqId, letra, y0) => {
      const e = op.equipo(eqId) || {};
      const cu = e.cuerpo || {};
      const js = jugadoresDe(eqId);
      const rh2 = altoFila;
      const xG = L + 300, colN = [L, L + 32, xG - 120, xG - 98, xG - 74, xG - 37, xG];
      // cabecera
      caja(L, y0, Wt, rh2 * 3, null, 1.2);
      x.fillStyle = '#d9d9d9'; x.fillRect(L + 0.6, y0 + 0.6, xRes - L - 1.2, rh2 - 1.2); x.fillRect(xRes + 0.6, y0 + 0.6, R - xRes - 1.2, rh2 - 1.2);
      linea(L, y0 + rh2, R, y0 + rh2); linea(L, y0 + rh2 * 2, R, y0 + rh2 * 2); linea(xRes, y0, xRes, y0 + rh2 * 3, 1.2);
      txt(`EQUIPO "${letra}":`, L + 4, y0 + rh2 / 2); dato(op.nombreEq(eqId), L + 66, y0 + rh2 / 2, 250);
      const xTp = xRes + (R - xRes) * 0.56, xTm = xRes + (R - xRes) * 0.7;
      txt('Faltas Acumulativas', (xRes + xTp) / 2, y0 + rh2 / 2, { al: 'center' }); txt('Tp', (xTp + xTm) / 2, y0 + rh2 / 2, { al: 'center' }); txt('Tp. Muerto', (xTm + R) / 2, y0 + rh2 / 2, { al: 'center' });
      linea(xTp, y0, xTp, y0 + rh2 * 3); linea(xTm, y0, xTm, y0 + rh2 * 3);
      // color y sacada inicial
      linea(L + 32, y0 + rh2, L + 32, y0 + rh2 * 3);
      txt('COLOR', L + 16, y0 + rh2 * 1.5, { al: 'center' }); dato(cu.color || '', L + 36, y0 + rh2 * 1.5, colN[2] - L - 40);
      linea(colN[2], y0 + rh2, colN[2], y0 + rh2 * 3);
      txt('S. INICIAL', colN[2] + 4, y0 + rh2 * 1.5); txt('1   O   2', colN[5] + 2, y0 + rh2 * 1.5, { peso: 400 });
      txt('FICHA', L + 16, y0 + rh2 * 2.5, { al: 'center' }); txt('NOMBRE DEL JUGADOR', (L + 32 + colN[2]) / 2, y0 + rh2 * 2.5, { al: 'center' });
      [['N°', 2, 3], ['GOL', 3, 4], ['T. A.', 4, 5], [t.config.tarjetaAzul ? 'AZUL/T.R.' : 'T. R.', 5, 6]].forEach(([s, a, b]) => { txt(s, (colN[a] + colN[b]) / 2, y0 + rh2 * 2.5, { al: 'center' }); });
      for (const k of [3, 4, 5]) linea(colN[k], y0 + rh2 * 2, colN[k], y0 + rh2 * 3);
      // faltas acumulativas por tiempo (prórrogas cuentan con el segundo tiempo)
      const faltas = [1, 2].map(tp => p.eventos.filter(ev => ev.tipo === 'falta' && ev.equipo === eqId && (tp === 1 ? ev.tiempo === 1 : ev.tiempo >= 2)).length);
      const wf = (xTp - xRes) / 6;
      [0, 1].forEach(fi => {
        const fy = y0 + rh2 * (1 + fi);
        for (let i = 1; i <= 5; i++) {
          const bx = xRes + wf * (i - 1) + wf * 0.5;
          linea(xRes + wf * i, fy, xRes + wf * i, fy + rh2, 0.4);
          txt(String(i), bx + wf / 2 - 3, fy + rh2 / 2, { tam: 5, peso: 400, color: '#999' });
          if (faltas[fi] >= i) txt('X', bx - 1, fy + rh2 / 2, { color: '#0b2a8a', tam: 8 });
        }
        if (faltas[fi] > 5) txt('+' + (faltas[fi] - 5), xRes + wf * 5.5, fy + rh2 / 2, { al: 'center', color: '#0b2a8a', tam: 6.5 });
        const tms = p.eventos.filter(ev => ev.tipo === 'tiempomuerto' && ev.equipo === eqId && (fi === 0 ? ev.tiempo === 1 : ev.tiempo >= 2));
        txt(tms.length ? mmss(tms[0].seg) : ':', (xTp + xTm) / 2, fy + rh2 / 2, { al: 'center', color: tms.length ? '#0b2a8a' : '#000', peso: tms.length ? 700 : 400 });
        txt((fi + 1) + 'º Tp', xTm + 18, fy + rh2 / 2, { al: 'center' });
        linea(xTm + 36, fy, xTm + 36, fy + rh2);
        txt(tms.length > 1 ? mmss(tms[1].seg) : ':', (xTm + 36 + R) / 2, fy + rh2 / 2, { al: 'center', color: tms.length > 1 ? '#0b2a8a' : '#000', peso: tms.length > 1 ? 700 : 400 });
      });
      // jugadores
      const yJ = y0 + rh2 * 3;
      caja(L, yJ, Wt, rh2 * nFilas, null, 1.2);
      for (let i = 1; i < nFilas; i++) linea(L, yJ + rh2 * i, xRes, yJ + rh2 * i, 0.4);
      for (const k of [1, 2, 3, 4, 5]) linea(colN[k], yJ, colN[k], yJ + rh2 * nFilas);
      linea(xRes, yJ, xRes, yJ + rh2 * nFilas, 1.2);
      js.slice(0, nFilas).forEach((j, i) => {
        const ry = yJ + rh2 * (i + 0.5);
        const evs = p.eventos.filter(ev => ev.jugador === j.id && ev.equipo === eqId);
        const goles = evs.filter(ev => ev.tipo === 'gol').length;
        const ama = evs.find(ev => ev.tipo === 'amarilla'), roj = evs.find(ev => ev.tipo === 'roja'), azu = roj ? null : evs.find(ev => ev.tipo === 'azul');
        dato(j.nombre + (j.arquero ? ' (A)' : ''), L + 36, ry, colN[2] - L - 40);
        dato(j.numero == null ? '' : j.numero, (colN[2] + colN[3]) / 2 - 4, ry);
        if (goles) txt(goles, (colN[3] + colN[4]) / 2, ry, { al: 'center', color: '#0b2a8a', tam: 8 });
        txt(ama ? mmss(ama.seg) : ':', (colN[4] + colN[5]) / 2, ry, { al: 'center', color: ama ? '#a07800' : '#999', peso: ama ? 700 : 400 });
        txt(roj ? mmss(roj.seg) : azu ? 'AZ ' + mmss(azu.seg) : ':', (colN[5] + colN[6]) / 2, ry, { al: 'center', color: roj ? '#c0101a' : azu ? '#1257c9' : '#999', peso: roj || azu ? 700 : 400 });
      });
      // marcador acumulado: número de quien hizo cada gol del equipo (AG = autogol del rival)
      const goles = p.eventos.filter(ev => (ev.tipo === 'gol' && ev.equipo === eqId) || (ev.tipo === 'autogol' && ev.equipo !== eqId && (ev.equipo === p.local || ev.equipo === p.visita)))
        .sort((a, b) => (a.tiempo - b.tiempo) || ((a.seg || 0) - (b.seg || 0)) || ((a.ts || 0) - (b.ts || 0)));
      const filasG = Math.floor(nFilas / 2), wg = (R - xRes) / 6;
      for (let r = 0; r < filasG; r++) {
        const gy = yJ + rh2 * 2 * r;
        linea(xRes, gy + rh2 * 2, R, gy + rh2 * 2, 0.4);
        for (let k2 = 0; k2 < 6; k2++) {
          const num = r * 6 + k2 + 1, gx = xRes + wg * k2;
          linea(gx + wg, gy, gx + wg, gy + rh2 * 2, 0.4);
          txt(num, gx + 2, gy + 5, { tam: 5.2, peso: 400, color: '#888' });
          const g = goles[num - 1];
          if (g) {
            const b = g.jugador ? T.buscarJugador(t, g.jugador) : null;
            txt(g.tipo === 'autogol' ? 'AG' : b && b.jugador.numero != null ? b.jugador.numero : '•', gx + wg / 2, gy + rh2 * 1.15, { al: 'center', color: '#0b2a8a', tam: 9 });
          }
        }
      }
      // cuerpo técnico y firma
      const yC = yJ + rh2 * nFilas;
      caja(L, yC, Wt, rh2 * 3, null, 1.2);
      linea(xRes, yC, xRes, yC + rh2 * 3, 1.2); linea(L + 106, yC, L + 106, yC + rh2 * 3);
      linea(L, yC + rh2, xRes, yC + rh2); linea(L, yC + rh2 * 2, xRes, yC + rh2 * 2);
      [['D. T.', cu.dt], ['A. TÉCNICO', cu.at], ['DELEGADO', cu.delegado]].forEach((r, i) => { txt(r[0], L + 53, yC + rh2 * (i + 0.5), { al: 'center' }); dato(r[1] || '', L + 110, yC + rh2 * (i + 0.5), xRes - L - 114); });
      txt('FIRMA DE CAPITÁN', xRes + 4, yC + 7);
      return yC + rh2 * 3;
    };
    y = bloque(p.local, 'A', y) + 6;
    linea(L, y - 3, R, y - 3, 1.6);
    y = bloque(p.visita, 'B', y + 3) + 8;
    // Novedades / observaciones: renglones para escribir a mano; si el planillero escribió algo, sale impreso.
    const yN = Math.min(y, PH - 22 - NOV);
    caja(L, yN, Wt, NOV, null, 1.2);
    x.fillStyle = '#d9d9d9'; x.fillRect(L + 0.6, yN + 0.6, Wt - 1.2, 13);
    linea(L, yN + 14, R, yN + 14);
    txt('NOVEDADES Y OBSERVACIONES DE LOS ÁRBITROS', L + 4, yN + 7.5, { tam: 7.6 });
    txt('(incidentes, informe arbitral, protestas, lesiones)', R - 4, yN + 7.5, { al: 'right', peso: 400, tam: 6.4, color: '#555' });
    const renH = (NOV - 14) / 6;
    for (let i = 1; i < 6; i++) linea(L + 4, yN + 14 + renH * i, R - 4, yN + 14 + renH * i, 0.35);
    const nov = String(op.novedades || '').trim();
    x.font = N.CUADRO.letra;
    const ren = N.renglones(nov, (w) => x.measureText(w).width, N.CUADRO.ancho);
    const largo = ren.length > N.CUADRO.filas;
    const yRen = (i) => yN + 14 + renH * (i + 1) - 4.5;
    ren.slice(0, largo ? N.CUADRO.filas - 1 : N.CUADRO.filas).forEach((l, i) => dato(l, L + 6, yRen(i), N.CUADRO.ancho));
    const extras = largo ? hojasExtra(op, nov, { dia, hora, marcador: p.estado === 'pendiente' ? '' : m[p.local] + ' - ' + m[p.visita] }) : [];
    if (largo) txt(`… EL INFORME COMPLETO ESTÁ EN ${extras.length > 1 ? 'LAS HOJAS ADICIONALES (páginas 2 a ' + (extras.length + 1) + ')' : 'LA HOJA ADICIONAL (página 2)'}`, L + 6, yRen(N.CUADRO.filas - 1), { tam: 7.4 });
    if (largo) { x.font = `700 6.5px ${TXT}`; x.fillStyle = '#000'; x.textAlign = 'left'; x.fillText('Página 1 de ' + (extras.length + 1), L, PH - 10); }
    x.font = `400 6px ${TXT}`; x.fillStyle = '#777'; x.textAlign = 'right';
    x.fillText('Generada con Pitazo · ' + new Date().toLocaleString('es-CO'), R, PH - 10);
    return { canvas: c, paginas: [c].concat(extras), ancho: PW, alto: PH };
  }

  // Hojas adicionales con el informe arbitral completo, cuando no cabe en el cuadro de la planilla.
  function hojasExtra(op, nov, d) {
    const t = op.t, p = op.p, of = p.oficiales || {};
    const PW = 612, PH = 936, S = 3, L = 26, R = PW - 26, Wt = R - L, AZUL = '#0b2a8a';
    const yT = 168, alto = 17, filas = 38, LETRA = `400 10px ${TXT}`;
    const med = document.createElement('canvas').getContext('2d'); med.font = LETRA;
    const ren = N.renglones(nov, (w) => med.measureText(w).width, Wt - 14);
    const total = Math.ceil(ren.length / filas), hojas = [];
    for (let h = 0; h < total; h++) {
      const c = document.createElement('canvas'); c.width = PW * S; c.height = PH * S;
      const x = c.getContext('2d'); x.scale(S, S); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
      const linea = (x1, y1, x2, y2, w) => { x.lineWidth = w || 0.6; x.strokeStyle = '#000'; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
      const txt = (s, X, Y, o) => {
        o = Object.assign({ peso: 700, tam: 8, fam: TXT, color: '#000', al: 'left', max: 400 }, o);
        x.font = `${o.peso} ${o.tam}px ${o.fam}`; x.fillStyle = o.color; x.textAlign = o.al; x.textBaseline = 'middle'; x.fillText(String(s || ''), X, Y, o.max);
      };
      const campo = (et, v, X, Y, hasta) => { txt(et, X + 4, Y); x.font = `700 8px ${TXT}`; const w = x.measureText(et).width + 9; txt(v, X + w, Y, { peso: 400, color: AZUL, max: hasta - X - w - 4 }); };
      x.fillStyle = '#e9e9e9'; x.fillRect(L, 16, Wt, 50);
      txt(t.nombre.toUpperCase(), PW / 2, 34, { al: 'center', tam: 24, fam: DISP, peso: 800, max: Wt - 20 });
      txt('INFORME ARBITRAL · HOJA ADICIONAL' + (total > 1 ? ` ${h + 1} DE ${total}` : ''), PW / 2, 56, { al: 'center', tam: 8.5 });
      const y = 76, rh = 17, xM = L + 330;
      x.lineWidth = 1.2; x.strokeStyle = '#000'; x.strokeRect(L, y, Wt, rh * 4);
      for (let i = 1; i < 4; i++) linea(L, y + rh * i, R, y + rh * i);
      linea(xM, y, xM, y + rh * 4);
      const Y = (i) => y + rh * (i + 0.5);
      campo('Partido:', op.nombreEq(p.local) + ' vs ' + op.nombreEq(p.visita), L, Y(0), xM); campo(p.estado === 'finalizado' ? 'Resultado final:' : 'Marcador:', d.marcador, xM, Y(0), R);
      campo('Fase:', V.nombreFase(p), L, Y(1), xM); campo('Fecha:', [d.dia, d.hora].filter(Boolean).join(' · '), xM, Y(1), R);
      campo('Escenario:', p.lugar, L, Y(2), xM); campo('Categoría:', (t.config || {}).categoria, xM, Y(2), R);
      campo('Árbitro:', of.arbitro, L, Y(3), xM); campo('Segundo árbitro:', of.arbitro2, xM, Y(3), R);
      x.fillStyle = '#d9d9d9'; x.fillRect(L, yT - 16, Wt, 16);
      x.lineWidth = 1.2; x.strokeStyle = '#000'; x.strokeRect(L, yT - 16, Wt, 16 + alto * filas);
      linea(L, yT, R, yT);
      txt('NOVEDADES Y OBSERVACIONES DE LOS ÁRBITROS' + (h ? ' (continuación)' : ''), L + 5, yT - 7.5);
      for (let i = 1; i < filas; i++) linea(L + 5, yT + alto * i, R - 5, yT + alto * i, 0.3);
      x.font = LETRA; x.fillStyle = AZUL; x.textAlign = 'left'; x.textBaseline = 'middle';
      ren.slice(h * filas, (h + 1) * filas).forEach((l, i) => x.fillText(l, L + 7, yT + alto * (i + 0.5) + 1));
      const yF = PH - 52;
      linea(L + 10, yF, L + 230, yF); linea(R - 230, yF, R - 10, yF);
      txt('FIRMA DEL ÁRBITRO', L + 10, yF + 9, { tam: 7.4 }); txt('FIRMA DEL COORDINADOR', R - 230, yF + 9, { tam: 7.4 });
      txt(of.arbitro, L + 10, yF + 19, { peso: 400, color: AZUL, max: 220 }); txt(of.coord, R - 230, yF + 19, { peso: 400, color: AZUL, max: 220 });
      txt(`Página ${h + 2} de ${total + 1}`, L, PH - 12, { tam: 6.5 });
      txt('Generada con Pitazo · ' + new Date().toLocaleString('es-CO'), R, PH - 12, { al: 'right', tam: 6, peso: 400, color: '#777' });
      hojas.push(c);
    }
    return hojas;
  }

  // PDF con una imagen JPEG por página (sin librerías).
  function pdfDeCanvas(lienzos, anchoPt, altoPt) {
    lienzos = [].concat(lienzos);
    const enc = new TextEncoder();
    const partes = [], offs = []; let largo = 0;
    const add = (u) => { partes.push(u); largo += u.length; };
    const addS = (s) => add(enc.encode(s));
    const obj = (n, cuerpo) => { offs[n] = largo; addS(n + ' 0 obj\n' + cuerpo + '\nendobj\n'); };
    addS('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${lienzos.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}] /Count ${lienzos.length} >>`);
    lienzos.forEach((lienzo, i) => {
      const n = 3 + i * 3, bin = atob(lienzo.toDataURL('image/jpeg', 0.9).split(',')[1]);
      const img = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) img[k] = bin.charCodeAt(k);
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${anchoPt} ${altoPt}] /Resources << /XObject << /Im0 ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
      offs[n + 1] = largo;
      addS(`${n + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${lienzo.width} /Height ${lienzo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
      add(img); addS('\nendstream\nendobj\n');
      const cont = `q ${anchoPt} 0 0 ${altoPt} 0 0 cm /Im0 Do Q`;
      obj(n + 2, `<< /Length ${cont.length} >>\nstream\n${cont}\nendstream`);
    });
    const xref = largo, tot = offs.length;
    let tabla = `xref\n0 ${tot}\n0000000000 65535 f \n`;
    for (let i = 1; i < tot; i++) tabla += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    addS(tabla + `trailer\n<< /Size ${tot} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(largo); let o = 0; for (const u of partes) { out.set(u, o); o += u.length; }
    return out;
  }

  global.Medios = { COLORES, imagenJornada, planilla, pdfDeCanvas };
})(typeof window !== 'undefined' ? window : this);
