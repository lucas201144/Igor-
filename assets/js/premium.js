/* Igor Auto Elétrica — acabamento interativo.
   Brilho que segue o ponteiro, inclinação 3D discreta e parallax do hero.
   Só roda em dispositivos com mouse, sem movimento reduzido. */
(function () {
  'use strict';
  var match = function (query) { return window.matchMedia && window.matchMedia(query).matches; };
  if (!match('(hover:hover) and (pointer:fine)') || match('(prefers-reduced-motion: reduce)')) return;
  if (!window.requestAnimationFrame) return;

  var GLOW = '.service-card, .gallery-item, .team-card, .final-cta, .space-feature, .space-tile, .intro-visual';
  var current = null;
  var frame = 0;
  var lastEvent = null;

  function clear(el) {
    if (!el) return;
    ['--mx', '--my', '--rx', '--ry'].forEach(function (name) { el.style.removeProperty(name); });
  }

  function paint() {
    frame = 0;
    var el = current;
    var event = lastEvent;
    if (!el || !event || !el.isConnected) return;
    var rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = event.clientX - rect.left;
    var y = event.clientY - rect.top;
    el.style.setProperty('--mx', x.toFixed(1) + 'px');
    el.style.setProperty('--my', y.toFixed(1) + 'px');
    if (el.classList.contains('service-card')) {
      el.style.setProperty('--rx', (((y / rect.height) - 0.5) * -3).toFixed(2) + 'deg');
      el.style.setProperty('--ry', (((x / rect.width) - 0.5) * 3).toFixed(2) + 'deg');
    }
  }

  document.addEventListener('pointermove', function (event) {
    var target = event.target;
    var el = target && target.closest ? target.closest(GLOW) : null;
    if (!el) return;
    if (el !== current) { clear(current); current = el; }
    lastEvent = event;
    if (!frame) frame = window.requestAnimationFrame(paint);
  }, { passive: true });

  document.addEventListener('pointerout', function (event) {
    if (!current) return;
    if (event.relatedTarget && current.contains(event.relatedTarget)) return;
    clear(current);
    current = null;
  }, { passive: true });

  // Hero: deslocamento sutil da imagem e do texto, em direções opostas.
  var hero = document.querySelector('.hero');
  var media = hero && hero.querySelector('.hero-media');
  if (hero && media) {
    hero.addEventListener('pointermove', function (event) {
      var rect = hero.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - 0.5;
      var y = (event.clientY - rect.top) / rect.height - 0.5;
      media.style.setProperty('--hx', (x * -10).toFixed(1) + 'px');
      media.style.setProperty('--hy', (y * -6).toFixed(1) + 'px');
      hero.style.setProperty('--hx', (x * -10).toFixed(1) + 'px');
      hero.style.setProperty('--hy', (y * -6).toFixed(1) + 'px');
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      ['--hx', '--hy'].forEach(function (name) { media.style.removeProperty(name); hero.style.removeProperty(name); });
    }, { passive: true });
  }
})();
