/* core/auth.js — reusa login existente em site.js; NÃO reimplementa nem concede role. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.core = Admin.core || {};
  // role verificado no site.js: user.app_metadata.role === 'admin'; aqui só reflete estado.
  Admin.core.auth = {
    isAuthorized: function () { return typeof adminAuthorized === 'boolean' && adminAuthorized; }, // nunca "abre" por padrão
    // sem conceder permissão; sem service_role; sem alterar usuário.
  };
})();
