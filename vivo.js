/* Reproductor de transmisiones de Pitazo: se abre dentro del monitor (también en la app Android)
   para que YouTube y Facebook reciban un origen web válido. Solo acepta direcciones validadas por Envivo. */
(function () {
  'use strict';
  const caja = document.getElementById('caja');
  function cargar() {
    const src = window.Envivo && window.Envivo.fuenteDesdeHash(location.hash);
    if (!src) { caja.innerHTML = '<p id="msg">Este link no se puede ver aquí. Ábrelo en su app.</p>'; return; }
    const f = document.createElement('iframe');
    f.src = src;
    f.title = 'Transmisión en vivo';
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    caja.replaceChildren(f);
  }
  window.addEventListener('hashchange', cargar);
  cargar();
})();
