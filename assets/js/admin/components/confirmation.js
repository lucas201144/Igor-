/* components/confirmation.js — confirmação antes de excluir; não duplica. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.components = Admin.components || {};
  Admin.components.confirmation = { confirm: function (msg) { return window.confirm(msg || 'Confirmar?'); } };
})();
