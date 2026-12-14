/* Pitazo — transmisiones en vivo: reconoce links de YouTube, Facebook, TikTok e Instagram.
   YouTube y Facebook se pueden ver dentro del monitor; TikTok e Instagram no permiten insertar
   sus transmisiones, así que se abren en su app (botón y código QR). */
(function (global) {
  'use strict';

  const PLATAFORMAS = {
    youtube: { nombre: 'YouTube', color: '#ff0033' },
    facebook: { nombre: 'Facebook', color: '#1877f2' },
    tiktok: { nombre: 'TikTok', color: '#25f4ee' },
    instagram: { nombre: 'Instagram', color: '#e1306c' }
  };
  const ID_YT = /^[A-Za-z0-9_-]{11}$/;
  const CANAL_YT = /^UC[A-Za-z0-9_-]{22}$/;

  function hostDe(u) { return u.hostname.toLowerCase().replace(/^(www|m|mobile|web|mbasic|music|vm|vt)\./, ''); }

  // Devuelve { plataforma, url, embed } o null si el link no es de una plataforma conocida.
  function analizar(texto) {
    let s = String(texto == null ? '' : texto).trim();
    if (!s || s.length > 600 || /\s/.test(s)) return null;
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    let u;
    try { u = new URL(s); } catch (e) { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password || u.port) return null;
    u.protocol = 'https:';
    const h = hostDe(u);
    const partes = u.pathname.split('/').filter(Boolean);
    if (h === 'youtube.com' || h === 'youtube-nocookie.com' || h === 'youtu.be') {
      let id = null, canal = null;
      if (h === 'youtu.be') id = partes[0];
      else if (u.searchParams.get('v')) id = u.searchParams.get('v');
      else if (['live', 'embed', 'shorts', 'v'].indexOf(partes[0]) >= 0) id = partes[1];
      else if (partes[0] === 'channel' && CANAL_YT.test(partes[1] || '')) canal = partes[1];
      if (partes[0] === 'embed' && partes[1] === 'live_stream' && CANAL_YT.test(u.searchParams.get('channel') || '')) { id = null; canal = u.searchParams.get('channel'); }
      if (id && !ID_YT.test(id)) id = null;
      const url = id ? 'https://www.youtube.com/watch?v=' + id : canal ? 'https://www.youtube.com/channel/' + canal + '/live' : 'https://www.youtube.com' + u.pathname + u.search;
      return { plataforma: 'youtube', url, embed: id ? { yt: id } : canal ? { ytc: canal } : null };
    }
    if (h === 'facebook.com' || h === 'fb.com' || h === 'fb.watch') {
      const url = 'https://' + (h === 'fb.watch' ? 'fb.watch' : 'www.facebook.com') + u.pathname + u.search;
      const video = h !== 'fb.watch' && (/\/videos?\//.test(u.pathname) || /^\/(watch|video\.php|reel)/.test(u.pathname) || partes[1] === 'live' || partes[0] === 'share');
      return { plataforma: 'facebook', url, embed: video ? { fb: url } : null };
    }
    if (h === 'tiktok.com') return { plataforma: 'tiktok', url: 'https://www.tiktok.com' + u.pathname + u.search, embed: null };
    if (h === 'instagram.com' || h === 'instagr.am') return { plataforma: 'instagram', url: 'https://www.instagram.com' + u.pathname, embed: null };
    return null;
  }

  // Dirección del reproductor (vivo.html) para una transmisión que se puede ver dentro del monitor.
  function reproductor(a, base) {
    if (!a || !a.embed) return null;
    const q = new URLSearchParams();
    for (const k of ['yt', 'ytc', 'fb']) if (a.embed[k]) q.set(k, a.embed[k]);
    return (base || '') + 'vivo.html#' + q.toString();
  }

  // Dirección final del video (la usa vivo.html), validada de nuevo.
  function fuenteDesdeHash(hash) {
    const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
    const yt = q.get('yt'), ytc = q.get('ytc'), fb = q.get('fb');
    if (yt && ID_YT.test(yt)) return 'https://www.youtube.com/embed/' + yt + '?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1';
    if (ytc && CANAL_YT.test(ytc)) return 'https://www.youtube.com/embed/live_stream?channel=' + ytc + '&autoplay=1&mute=1&playsinline=1';
    if (fb) {
      const a = analizar(fb);
      if (a && a.plataforma === 'facebook' && a.embed) return 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(a.url) + '&show_text=false&autoplay=true&mute=true&allowfullscreen=true';
    }
    return null;
  }

  const api = { PLATAFORMAS, analizar, reproductor, fuenteDesdeHash, nombre: (p) => (PLATAFORMAS[p] || { nombre: 'Transmisión' }).nombre };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Envivo = api;
})(typeof window !== 'undefined' ? window : this);
