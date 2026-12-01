/* ==========================================================================
   ADM Igor Auto Elétrica — entrada organizada (Etapa 2)
   NÃO duplica lógica: `assets/js/site.js` continua dono de #login/#panel,
   auth (`app_metadata.role==='admin'`), saveCloudConfig, uploadImage, apply,
   fields/sectionToggles, `#cfg`. Esta camada só organiza namespace.
   Sem service_role. Sem endpoint. Sem production. Sem dado inventado.
   ========================================================================== */
(function () {
  'use strict';
  var NS = (window.IgorAdmin = window.IgorAdmin || {});
  NS.modules = [
    'dashboard', 'content', 'services', 'team', 'reviews', 'partners',
    'gallery', 'tour360', 'appearance', 'contacts', 'settings'
  ];
  NS.core = NS.core || {};
  NS.components = NS.components || {};
  NS.services = NS.services || {};

  // Reusa (não reimplementa) o que site.js já expõe. Guarda-corpo se não existir.
  NS.core.isAuthorized = function () {
    // `adminAuthorized` é variável `let` de topo em site.js (script clássico); nunca "abre" por padrão.
    try { return typeof adminAuthorized === 'boolean' && adminAuthorized; } catch (e) { return false; }
  };
  NS.openPanel = function () { if (typeof window.openPanel === 'function') return window.openPanel(); };
  NS.applyPublic = function () { if (typeof window.apply === 'function') return window.apply(); };
  NS.save = function (cfg) { if (typeof window.saveCloudConfig === 'function') return window.saveCloudConfig(cfg); return Promise.reject(new Error('saveCloudConfig indisponível')); };
  NS.uploadImage = function (file, kind) { if (typeof window.uploadImage === 'function') return window.uploadImage(file, kind); return Promise.reject(new Error('uploadImage indisponível')); };
})();

  // Etapa 3 real: menu lateral scroll preservando ids/funções. Não cria módulo inexistente; não duplica.
  function wireSidebar() {
    var panel = document.getElementById('panel');
    if (!panel || panel.dataset.sidebarWired === '1') return;
    var nav = panel.querySelector('.admin-sidebar');
    if (!nav) return;
    panel.dataset.sidebarWired = '1';
    var inner = panel.querySelector('.admin-panel-inner') || panel;
    var heads = [].slice.call(inner.querySelectorAll('h4'));
    function targetFor(btn) {
      var q = (btn.getAttribute('data-target') || '').trim();
      return heads.filter(function (h) { return h.textContent.indexOf(q) !== -1; })[0] || null;
    }
    nav.addEventListener('click', function (e) {
      var btn = e.target.closest('.admin-nav'); if (!btn) return;
      var t = targetFor(btn); if (!t) return; // sem alvo real => não finge
      [].slice.call(nav.querySelectorAll('.admin-nav')).forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      t.scrollIntoView({ behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth', block: 'start' });
    });
  }
  // reusa openPanel sem remover; chama original e então wireSidebar
  if (typeof window.openPanel === 'function' && !window.openPanel.__adminWrapped) {
    var origOpen = window.openPanel;
    window.openPanel = function () { var r = origOpen.apply(this, arguments); try { wireSidebar(); } catch (e) {} return r; };
    window.openPanel.__adminWrapped = true;
  } else { try { wireSidebar(); } catch (e) {} }