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
