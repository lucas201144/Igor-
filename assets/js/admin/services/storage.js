/* services/storage.js — reusa uploadImage (bucket site-assets, admin); NÃO duplica. */
(function () {
  'use strict';
  var Admin = (window.IgorAdmin = window.IgorAdmin || {});
  Admin.services = Admin.services || {};
  Admin.services.storage = { uploadImage: function (file, kind) { return Admin.uploadImage(file, kind); } };
})();
