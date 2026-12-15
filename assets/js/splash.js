/* Igor Auto Elétrica — entrada do site.
   Mantém a marca visível por um instante enquanto o CMS carrega, sem atrasar
   o carregamento em si: a página já está pronta por baixo da camada. */
(function () {
  'use strict';
  var splash = document.getElementById('siteSplash');
  if (!splash) return;

  // A entrada acontece uma vez por aba: navegações internas ficam fluidas.
  var entered = false;
  try { entered = window.sessionStorage && sessionStorage.getItem('igor-entered') === '1'; } catch (e) { /* modo restrito */ }
  if (entered) { splash.remove(); return; }

  var MIN_VISIBLE = 1000;   // tempo mínimo para a entrada não "piscar"
  var MAX_WAIT = 4200;     // limite: nunca segura o visitante além disso
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var now = function () { return window.performance && performance.now ? performance.now() : Date.now(); };
  var startedAt = now();

  // Quais carregadores de CMS esta página usa? Só libera quando todos terminarem.
  var expected = [];
  document.querySelectorAll('script[src]').forEach(function (script) {
    var src = script.getAttribute('src') || '';
    if (/cms-public\.js(\?|$)/.test(src)) expected.push('cms-public');
    if (/(^|\/)site\.js(\?|$)/.test(src)) expected.push('site');
  });
  var ready = [];
  var cmsReady = expected.length === 0 || !!window.__igorCmsReady;
  var finished = false;

  function finish() {
    if (finished) return;
    finished = true;
    splash.classList.add('is-done');
    try { sessionStorage.setItem('igor-entered', '1'); } catch (e) { /* modo restrito */ }
    window.setTimeout(function () { splash.remove(); }, reduceMotion ? 0 : 750);
  }

  function maybeFinish() {
    if (finished || !cmsReady) return;
    var wait = Math.max(0, MIN_VISIBLE - (now() - startedAt));
    window.setTimeout(finish, wait + (reduceMotion ? 0 : 200));
  }

  document.addEventListener('igor:cms-ready', function (event) {
    var source = event.detail && event.detail.source ? event.detail.source : '';
    if (source && ready.indexOf(source) < 0) ready.push(source);
    if (expected.every(function (item) { return ready.indexOf(item) >= 0; })) {
      cmsReady = true;
      maybeFinish();
    }
  });

  // Rede indisponível ou script com erro: segue para o site de qualquer forma.
  window.setTimeout(finish, MAX_WAIT);
  maybeFinish();
})();
