/* core/permissions.js — permissão só por app_metadata.role==='admin'; nunca inventa. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.core = Admin.core || {};
  Admin.core.permissions = {
    ROLE_ADMIN: 'admin',
    canEdit: function () { return Admin.core.auth && Admin.core.auth.isAuthorized(); },
    // RLS no Supabase é a defesa real; esta checagem de UI não substitui RLS.
  };
})();
