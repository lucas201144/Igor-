/* services/supabase.js — reusa cliente já criado em site.js; NÃO service_role; NÃO duplica. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.services = Admin.services || {};
  Admin.services.supabase = {
    getClient: function () { return (typeof supabaseClient !== 'undefined') ? supabaseClient : null; }, // supabase-js oficial já criado
    saveConfig: function (cfg) { return Admin.save(cfg); }, // -> saveCloudConfig (RLS admin no servidor)
  };
})();
