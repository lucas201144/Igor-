/* core/notifications.js — mensagens claras; não duplica; não inventa. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.core = Admin.core || {};
  Admin.core.notifications = {
    setMessage: function (text, kind) {
      var el = document.getElementById('msg');
      if (!el) return;
      el.textContent = text || '';
      el.style.color = kind === 'error' ? '#b42318' : (kind === 'success' ? '#0f7a3d' : '');
    }
  };
})();
