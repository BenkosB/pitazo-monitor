/* Pitazo — tema claro u oscuro. Se carga en la cabecera para que la pantalla no parpadee al abrir. */
(function (global) {
  'use strict';
  const CLAVE = 'pitazo_tema', raiz = document.documentElement;
  const mq = global.matchMedia ? global.matchMedia('(prefers-color-scheme: light)') : null;
  function leer() {
    let v = null;
    try { v = localStorage.getItem(CLAVE); } catch (e) { /* sin almacenamiento */ }
    return v === 'claro' || v === 'auto' ? v : 'oscuro';
  }
  function aplicar(v) {
    const claro = v === 'claro' || (v === 'auto' && !!mq && mq.matches);
    if (claro) raiz.setAttribute('data-tema', 'claro'); else raiz.removeAttribute('data-tema');
  }
  function fijar(v) {
    try { localStorage.setItem(CLAVE, v); } catch (e) { /* queda solo por esta vez */ }
    aplicar(v);
  }
  aplicar(leer());
  if (mq && mq.addEventListener) mq.addEventListener('change', () => aplicar(leer()));
  global.Tema = { leer, fijar, OPCIONES: [['oscuro', 'Oscuro'], ['claro', 'Claro'], ['auto', 'Como el celular']] };
})(window);
