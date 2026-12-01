/* components/toast.js — usa notificações existentes (#msg); não duplica. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.components = Admin.components || {};
  Admin.components.toast = { show: function (text, kind) { Admin.core && Admin.core.notifications && Admin.core.notifications.setMessage(text, kind); } };
})();
