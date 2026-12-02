/* ==========================================================================
   ADM Igor Auto Elétrica — navegação e organização do painel
   --------------------------------------------------------------------------
   O que este arquivo faz:
   - alterna os 11 módulos do #panel (sem recarregar a página);
   - sidebar recolhível no desktop e drawer no celular;
   - cabeçalho com o módulo atual e o e-mail real da sessão Supabase;
   - dashboard com contagens reais do CMS (nada inventado);
   - prévias de serviços/galeria/cores, validação e confirmação de exclusão.
   O que este arquivo NÃO faz:
   - não autentica, não concede role, não altera credenciais;
   - não reimplementa saveCloudConfig, uploadImage, apply ou RLS;
   - não usa service_role e não publica em produção.
   ========================================================================== */
(function () {
  'use strict';

  var NS = (window.IgorAdmin = window.IgorAdmin || {});
  var MODULES = ['overview', 'inicio', 'servicos', 'equipe', 'avaliacoes', 'parceiros', 'galeria', 'tour360', 'aparencia', 'contatos', 'configuracoes'];
  var META = {
    overview:      { title: 'Visão geral',        subtitle: 'Indicadores e atalhos para gerenciar o conteúdo do site.' },
    inicio:        { title: 'Página inicial',     subtitle: 'Nome da oficina, logotipo e banner principal.' },
    servicos:      { title: 'Serviços',           subtitle: 'Catálogo de serviços exibido nas páginas do site.' },
    equipe:        { title: 'Equipe',             subtitle: 'Profissionais reais e textos da seção Nossa equipe.' },
    avaliacoes:    { title: 'Avaliações',         subtitle: 'Link oficial do Google e orientações sobre as estrelas da equipe.' },
    parceiros:     { title: 'Parceiros',          subtitle: 'Empresas e marcas autorizadas a aparecer no site.' },
    galeria:       { title: 'Galeria',            subtitle: 'Fotos reais do espaço e dos serviços prestados.' },
    tour360:       { title: 'Tour 360°',          subtitle: 'Imagem equiretangular e pontos interativos da oficina.' },
    aparencia:     { title: 'Identidade visual',  subtitle: 'Cores da marca aplicadas ao site público.' },
    contatos:      { title: 'Contatos',           subtitle: 'WhatsApp, Instagram, endereço e rodapé do site.' },
    configuracoes: { title: 'Configurações',      subtitle: 'Textos, visibilidade, animações e SEO da página inicial.' }
  };

  NS.modules = MODULES.slice();
  NS.core = NS.core || {};
  NS.components = NS.components || {};
  NS.services = NS.services || {};

  NS.core.isAuthorized = function () {
    try { return typeof adminAuthorized === 'boolean' && adminAuthorized; } catch (e) { return false; }
  };
  NS.openPanel = function () { if (typeof window.openPanel === 'function') return window.openPanel(); };
  NS.save = function (cfg) { return window.saveCloudConfig ? window.saveCloudConfig(cfg) : Promise.reject(new Error('saveCloudConfig indisponível')); };
  NS.uploadImage = function (file, kind) { return window.uploadImage ? window.uploadImage(file, kind) : Promise.reject(new Error('uploadImage indisponível')); };

  var panel = null;
  var shell = null;
  var content = null;
  var nav = null;
  var sidebarEl = null;
  var sidebarToggle = null;
  var activeModule = 'overview';
  var lastVisible = false;
  var baseTitle = document.title;

  function $(id) { return document.getElementById(id); }
  function qsa(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
  function text(value) { return value == null ? '' : String(value); }

  function storageGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (e) { /* modo privado */ }
  }

  function getCfg(key) {
    try {
      if (typeof cfg !== 'undefined' && cfg && Object.prototype.hasOwnProperty.call(cfg, key)) return cfg[key];
    } catch (e) { /* cfg ainda não carregado */ }
    return undefined;
  }

  /* ------------------------------------------------------------------------
     Navegação
     ------------------------------------------------------------------------ */
  function moduleOfElement(id) {
    var el = $(id);
    var section = el && el.closest ? el.closest('.admin-module') : null;
    return section ? section.getAttribute('data-module') : null;
  }

  function setActive(id, options) {
    options = options || {};
    if (MODULES.indexOf(id) === -1) id = 'overview';
    activeModule = id;

    qsa('.admin-module', content).forEach(function (section) {
      section.classList.toggle('is-active', section.getAttribute('data-module') === id);
    });

    qsa('.admin-nav', nav).forEach(function (button) {
      var isActive = button.getAttribute('data-module') === id;
      button.classList.toggle('is-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });

    var title = $('adminTitle');
    var subtitle = $('adminSubtitle');
    if (title) title.textContent = META[id].title;
    if (subtitle) subtitle.textContent = META[id].subtitle;
    document.title = META[id].title + ' · Painel | Igor Auto Elétrica';

    closeDrawer();
    if (options.scroll !== false && content) content.scrollTop = 0;
    storageSet('adm.module', id);

    if (id === 'overview') refreshStats();
    if (id === 'servicos') refreshServicesPreview();
    if (id === 'galeria') refreshGallery();
    if (id === 'tour360') refreshPanoPreview();
    if (id === 'aparencia') refreshColors();
    if (id === 'contatos' || id === 'avaliacoes') refreshContactLinks();
  }

  /* ------------------------------------------------------------------------
     Sidebar recolhível e drawer mobile
     ------------------------------------------------------------------------ */
  function isMobileLayout() {
    return !!(window.matchMedia && window.matchMedia('(max-width: 900px)').matches);
  }

  function syncSidebarMode() {
    if (!shell) return;
    var mobile = isMobileLayout();
    if (!mobile && shell.classList.contains('drawer-open')) {
      shell.classList.remove('drawer-open');
      var menu = $('adminMenuBtn');
      if (menu) menu.setAttribute('aria-expanded', 'false');
    }
    var drawerOpen = shell.classList.contains('drawer-open');
    if (sidebarEl) {
      if (mobile && !drawerOpen) sidebarEl.setAttribute('inert', '');
      else sidebarEl.removeAttribute('inert');
    }
    if (sidebarToggle) {
      var expanded = mobile ? drawerOpen : !shell.classList.contains('is-collapsed');
      sidebarToggle.setAttribute('aria-expanded', String(expanded));
      sidebarToggle.setAttribute('aria-label', mobile ? 'Fechar menu' : (expanded ? 'Recolher menu' : 'Expandir menu'));
    }
  }

  function setCollapsed(collapsed) {
    if (!shell) return;
    shell.classList.toggle('is-collapsed', collapsed);
    syncSidebarMode();
    try { window.localStorage.setItem('adm.sidebarCollapsed', collapsed ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  function openDrawer() {
    if (!shell) return;
    shell.classList.add('drawer-open');
    var button = $('adminMenuBtn');
    if (button) button.setAttribute('aria-expanded', 'true');
    syncSidebarMode();
  }

  function closeDrawer() {
    if (!shell) return;
    shell.classList.remove('drawer-open');
    var button = $('adminMenuBtn');
    if (button) button.setAttribute('aria-expanded', 'false');
    syncSidebarMode();
  }

  /* ------------------------------------------------------------------------
     Dados derivados do CMS (nada inventado)
     ------------------------------------------------------------------------ */
  function parseServiceLines(value) {
    return text(value).split('\n').map(function (line) { return line.trim(); }).filter(Boolean).map(function (line, index) {
      var parts = line.split('|');
      var name = text(parts.shift()).trim();
      var description = text(parts.join('|')).trim();
      return { name: name, description: description, line: index + 1 };
    });
  }

  function countGallery() {
    var gallery = getCfg('gallery');
    if (!Array.isArray(gallery)) return 0;
    return gallery.filter(function (item) {
      if (!item) return false;
      return text(typeof item === 'string' ? item : item.url).trim() !== '';
    }).length;
  }

  function setStat(name, value) {
    var node = document.querySelector('[data-stat="' + name + '"]');
    if (node) node.textContent = String(value);
  }

  function refreshStats() {
    var format = $('fSvc');
    setStat('services', format ? parseServiceLines(format.value).length : 0);
    setStat('team', qsa('#teamAdmin .cms-row').length);
    setStat('partners', qsa('#partnersAdmin .cms-row').length);
    setStat('hotspots', qsa('#hotspotsAdmin .hotspot-row').length);
    setStat('gallery', countGallery());
  }

  function refreshServicesPreview() {
    var field = $('fSvc');
    var host = $('servicesPreview');
    var empty = $('servicesAdminEmpty');
    var count = $('servicesAdminCount');
    if (!host) return;

    var services = field ? parseServiceLines(field.value) : [];
    host.replaceChildren();

    services.forEach(function (service) {
      var item = document.createElement('li');
      var name = document.createElement('strong');
      name.textContent = service.name || 'Serviço sem título';
      item.appendChild(name);
      if (service.description) {
        var description = document.createElement('span');
        description.textContent = service.description;
        item.appendChild(description);
      }
      host.appendChild(item);
    });

    if (count) count.textContent = String(services.length);
    if (empty) empty.hidden = services.length > 0;
  }

  function refreshGallery() {
    var host = $('galleryPreview');
    var empty = $('galleryAdminEmpty');
    if (!host) return;

    var gallery = getCfg('gallery');
    host.replaceChildren();
    var rendered = 0;

    (Array.isArray(gallery) ? gallery : []).forEach(function (item) {
      var url = text(typeof item === 'string' ? item : item && item.url).trim();
      if (!url) return;

      var figure = document.createElement('figure');
      var image = document.createElement('img');
      image.src = url;
      image.alt = text(item && item.alt).trim() || 'Foto da galeria';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', function () { figure.remove(); updateEmpty(); });
      figure.appendChild(image);
      host.appendChild(figure);
      rendered += 1;
    });

    function updateEmpty() {
      var remaining = host.querySelectorAll('figure').length;
      if (empty) empty.hidden = remaining > 0;
    }
    if (empty) empty.hidden = rendered > 0;
  }

  /* ------------------------------------------------------------------------
     Prévia e validação da foto 360°
     ------------------------------------------------------------------------ */
  var panoLocalUrl = '';
  var panoPreviewToken = 0;

  function formatBytes(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1).replace('.0', '') + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' kB';
  }

  function readImageFile(file) {
    return new Promise(function (resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        var dimensions = { width: image.naturalWidth, height: image.naturalHeight };
        URL.revokeObjectURL(objectUrl);
        if (!dimensions.width || !dimensions.height) reject(new Error('A imagem selecionada está vazia ou corrompida.'));
        else resolve(dimensions);
      };
      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Não foi possível abrir a imagem. Use um arquivo JPG, PNG ou WebP válido.'));
      };
      image.src = objectUrl;
    });
  }

  function setPanoPreview(url, local, file) {
    var preview = $('panoAdminPreview');
    var image = $('panoAdminImg');
    var empty = $('panoAdminEmpty');
    var state = $('panoAdminState');
    var info = $('panoAdminInfo');
    var link = $('panoAdminLink');
    if (!preview || !image) return;

    var token = ++panoPreviewToken;
    preview.hidden = false;
    preview.classList.toggle('is-local', !!local);
    if (empty) { empty.hidden = true; empty.textContent = 'Nenhuma foto 360° publicada ainda. Envie uma imagem equiretangular 2:1.'; }
    if (state) state.textContent = local ? 'Nova foto selecionada (ainda não publicada)' : 'Foto publicada';
    if (info) info.textContent = local ? 'Validando imagem…' : 'Carregando prévia…';

    if (link) {
      if (!local && /^https?:\/\//i.test(url)) {
        link.href = url;
        link.hidden = false;
      } else {
        link.removeAttribute('href');
        link.hidden = true;
      }
    }

    image.onload = function () {
      if (token !== panoPreviewToken) return;
      var ratio = image.naturalWidth / image.naturalHeight;
      var details = image.naturalWidth + '×' + image.naturalHeight + ' px · ' + ratio.toFixed(2) + ':1';
      if (local && file) details += ' · ' + formatBytes(file.size) + ' · será enviada ao salvar';
      if (info) info.textContent = details;
    };
    image.onerror = function () {
      if (token !== panoPreviewToken) return;
      preview.hidden = true;
      if (empty) {
        empty.hidden = false;
        empty.textContent = local
          ? 'Não foi possível ler a imagem selecionada. Escolha outro arquivo JPG, PNG ou WebP.'
          : 'A foto 360° publicada não pôde ser carregada. Envie novamente pelo painel.';
      }
    };
    image.src = url;
  }

  function refreshPanoPreview() {
    var input = $('fPano');
    var file = input && input.files && input.files[0];
    if (file) {
      if (panoLocalUrl) URL.revokeObjectURL(panoLocalUrl);
      panoLocalUrl = URL.createObjectURL(file);
      setPanoPreview(panoLocalUrl, true, file);
      return;
    }

    if (panoLocalUrl) { URL.revokeObjectURL(panoLocalUrl); panoLocalUrl = ''; }
    var url = text(getCfg('pano')).trim();
    var preview = $('panoAdminPreview');
    var empty = $('panoAdminEmpty');
    if (!url) {
      panoPreviewToken += 1;
      if (preview) preview.hidden = true;
      if (empty) {
        empty.hidden = false;
        empty.textContent = 'Nenhuma foto 360° publicada ainda. Envie uma imagem equiretangular 2:1.';
      }
      return;
    }
    setPanoPreview(url, false, null);
  }

  function refreshColors() {
    var blue = $('fBlue');
    var yellow = $('fYellow');
    if (blue) {
      var blueSwatch = $('blueSwatch');
      var blueHex = $('blueHex');
      if (blueSwatch) blueSwatch.style.background = blue.value;
      if (blueHex) blueHex.textContent = text(blue.value).toUpperCase();
    }
    if (yellow) {
      var yellowSwatch = $('yellowSwatch');
      var yellowHex = $('yellowHex');
      if (yellowSwatch) yellowSwatch.style.background = yellow.value;
      if (yellowHex) yellowHex.textContent = text(yellow.value).toUpperCase();
    }
  }

  function refreshContactLinks() {
    var phone = text($('fPhone') && $('fPhone').value).replace(/\D/g, '');
    var wa = $('waTestLink');
    if (wa) {
      if (phone.length >= 10) {
        wa.href = 'https://wa.me/' + phone;
        wa.hidden = false;
      } else {
        wa.removeAttribute('href');
        wa.hidden = true;
      }
    }

    var query = text($('fAdrMap') && $('fAdrMap').value).trim();
    var map = $('mapTestLink');
    if (map) {
      if (query) {
        map.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
        map.hidden = false;
      } else {
        map.removeAttribute('href');
        map.hidden = true;
      }
    }

    var review = text($('fReviews') && $('fReviews').value).trim();
    var reviewLink = $('reviewsTestLink');
    if (reviewLink) {
      if (/^https?:\/\//i.test(review)) {
        reviewLink.href = review;
        reviewLink.hidden = false;
      } else {
        reviewLink.removeAttribute('href');
        reviewLink.hidden = true;
      }
    }
  }

  function refreshEmptyStates() {
    var teamAdminEmpty = $('teamAdminEmpty');
    var partnersAdminEmpty = $('partnersAdminEmpty');
    var hotspotsAdminEmpty = $('hotspotsAdminEmpty');
    if (teamAdminEmpty) teamAdminEmpty.hidden = qsa('#teamAdmin .cms-row').length > 0;
    if (partnersAdminEmpty) partnersAdminEmpty.hidden = qsa('#partnersAdmin .cms-row').length > 0;
    if (hotspotsAdminEmpty) hotspotsAdminEmpty.hidden = qsa('#hotspotsAdmin .hotspot-row').length > 0;
  }

  function refreshAll() {
    refreshStats();
    refreshServicesPreview();
    refreshGallery();
    refreshPanoPreview();
    refreshColors();
    refreshContactLinks();
    refreshEmptyStates();
  }

  /* ------------------------------------------------------------------------
     Mensagens e validação (sem alterar o salvamento existente)
     ------------------------------------------------------------------------ */
  function setMessage(message, tone) {
    var msg = $('msg');
    if (!msg) return;
    msg.textContent = message;
    msg.style.color = tone === 'error' ? '#b42318' : (tone === 'success' ? '#0f7a3d' : '');
    msg.setAttribute('data-tone', tone || 'neutral');
  }

  function fail(message, fieldId) {
    setMessage(message, 'error');
    var target = fieldId ? moduleOfElement(fieldId) : null;
    if (target) setActive(target, { scroll: false });
    var field = fieldId ? $(fieldId) : null;
    if (field) {
      field.focus();
      if (field.scrollIntoView) field.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return false;
  }

  function validateForm() {
    var name = $('fName');
    if (!name || !name.value.trim()) return fail('Informe o nome da oficina antes de salvar.', 'fName');

    var phone = text($('fPhone') && $('fPhone').value).replace(/\D/g, '');
    if (phone && (phone.length < 10 || phone.length > 13)) {
      return fail('O WhatsApp deve ter DDD + número (10 a 13 dígitos). Exemplo: 5584981303652.', 'fPhone');
    }

    var blue = $('fBlue');
    var yellow = $('fYellow');
    if (blue && !/^#[0-9a-f]{6}$/i.test(blue.value)) return fail('Escolha uma cor azul válida.', 'fBlue');
    if (yellow && !/^#[0-9a-f]{6}$/i.test(yellow.value)) return fail('Escolha uma cor de destaque válida.', 'fYellow');

    var zoomMin = $('fT360ZoomMin');
    var zoomMax = $('fT360ZoomMax');
    var min = zoomMin && zoomMin.value !== '' ? Number(zoomMin.value) : 35;
    var max = zoomMax && zoomMax.value !== '' ? Number(zoomMax.value) : 100;
    if (!isFinite(min) || !isFinite(max) || !(min < max)) {
      return fail('No Tour 360°, o zoom mínimo precisa ser menor que o zoom máximo.', 'fT360ZoomMin');
    }

    var services = $('fSvc');
    if (services) {
      var lines = parseServiceLines(services.value);
      for (var i = 0; i < lines.length; i += 1) {
        if (!lines[i].name) {
          return fail('A linha ' + lines[i].line + ' dos serviços está sem título. Use "Título | Descrição".', 'fSvc');
        }
      }
    }

    var fileInputs = ['fLogo', 'fBanner', 'fPano', 'fGallery'];
    for (var f = 0; f < fileInputs.length; f += 1) {
      var input = $(fileInputs[f]);
      var files = input && input.files ? Array.prototype.slice.call(input.files) : [];
      for (var g = 0; g < files.length; g += 1) {
        var fileError = fileValidationError(fileInputs[f], files[g]);
        if (fileError) return fail(fileError, fileInputs[f]);
      }
    }

    return true;
  }

  function wireValidation() {
    document.addEventListener('click', function (event) {
      var save = event.target && event.target.closest ? event.target.closest('#save') : null;
      if (!save) return;
      if (!validateForm()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);

    document.addEventListener('click', function (event) {
      var remove = event.target && event.target.closest ? event.target.closest('.tm-remove, .pt-remove, .hs-remove') : null;
      if (!remove) return;
      var confirmed = window.confirm('Remover este item? A alteração só será publicada depois de clicar em Salvar alterações.');
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
  }

  function fileValidationError(id, file) {
    var ext = (text(file.name).split('.').pop() || '').toLowerCase();
    var allowed = id === 'fPano'
      ? ['jpg', 'jpeg', 'png', 'webp']
      : ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
    if (allowed.indexOf(ext) === -1) {
      return id === 'fPano'
        ? 'A foto 360° deve ser JPG, PNG ou WebP. Formatos como HEIC e SVG não são exibidos no tour.'
        : 'Formato não suportado. Selecione apenas arquivos de imagem JPG, PNG, WebP, GIF ou AVIF.';
    }
    if (file.size > 25 * 1024 * 1024) {
      return 'A imagem ' + file.name + ' tem ' + formatBytes(file.size) + ' e ultrapassa o limite de 25 MB.';
    }
    return '';
  }

  function handlePanoSelection(input) {
    var file = input.files && input.files[0];
    if (!file) { refreshPanoPreview(); return; }

    var error = fileValidationError('fPano', file);
    if (error) {
      input.value = '';
      setMessage(error, 'error');
      refreshPanoPreview();
      return;
    }

    setMessage('Validando a foto 360°…', 'neutral');
    readImageFile(file).then(function (dimensions) {
      if (!input.files || input.files[0] !== file) return;
      var ratio = dimensions.width / dimensions.height;
      if (dimensions.width < 1024 || dimensions.height < 512 || Math.abs(ratio - 2) > 0.16) {
        input.value = '';
        setMessage('A foto 360° precisa ser equiretangular na proporção 2:1 e ter pelo menos 1024×512 px. A imagem tem ' +
          dimensions.width + '×' + dimensions.height + ' px (' + ratio.toFixed(2) + ':1).', 'error');
        refreshPanoPreview();
        return;
      }
      setMessage('Foto 360° validada: ' + dimensions.width + '×' + dimensions.height + ' px (' +
        ratio.toFixed(2) + ':1). Clique em Salvar alterações para publicar.', 'success');
      refreshPanoPreview();
    }).catch(function (readError) {
      input.value = '';
      setMessage(readError.message || 'Não foi possível ler a foto 360°.', 'error');
      refreshPanoPreview();
    });
  }

  function wireFileValidation() {
    ['fLogo', 'fBanner', 'fPano', 'fGallery'].forEach(function (id) {
      var input = $(id);
      if (!input) return;
      input.addEventListener('change', function () {
        var files = Array.prototype.slice.call(input.files || []);
        if (!files.length) {
          if (id === 'fPano') refreshPanoPreview();
          return;
        }

        for (var i = 0; i < files.length; i += 1) {
          var error = fileValidationError(id, files[i]);
          if (error) {
            input.value = '';
            setMessage(error, 'error');
            if (id === 'fPano') refreshPanoPreview();
            return;
          }
        }

        if (id === 'fPano') { handlePanoSelection(input); return; }
        if (id === 'fGallery') {
          setMessage(files.length + ' foto(s) selecionada(s). Elas serão somadas às existentes ao salvar.', 'neutral');
        } else {
          setMessage('Imagem selecionada. Ela será enviada ao salvar as alterações.', 'neutral');
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Sessão exibida no cabeçalho (somente leitura)
     ------------------------------------------------------------------------ */
  function loadUser() {
    try {
      if (typeof supabaseClient === 'undefined' || !supabaseClient || !supabaseClient.auth) return;
      supabaseClient.auth.getSession().then(function (result) {
        var user = result && result.data && result.data.session && result.data.session.user;
        if (!user) return;
        var label = $('adminUserLabel');
        var roleLabel = $('adminUserRole');
        var email = text(user.email).trim();
        var role = user.app_metadata && user.app_metadata.role;
        if (label && email) label.textContent = email;
        if (roleLabel) roleLabel.textContent = role === 'admin' ? 'Administrador · role admin' : 'Sessão Supabase';
      }).catch(function () { /* mantém o rótulo neutro */ });
    } catch (e) { /* mantém o rótulo neutro */ }
  }

  /* ------------------------------------------------------------------------
     Abertura/fechamento do painel (reage ao site.js, sem alterar a auth)
     ------------------------------------------------------------------------ */
  function onPanelVisible() {
    if (!panel) return;
    var visible = panel.style.display && panel.style.display !== 'none';
    if (visible === lastVisible) return;
    lastVisible = visible;

    if (visible) {
      document.body.classList.add('adm-open');
      if (shell) shell.classList.add('is-ready');
      var saved = storageGet('adm.module');
      setActive(MODULES.indexOf(saved) !== -1 ? saved : activeModule, { scroll: false });
      refreshAll();
      loadUser();
    } else {
      document.body.classList.remove('adm-open');
      closeDrawer();
      document.title = baseTitle;
    }
  }

  /* ------------------------------------------------------------------------
     Inicialização
     ------------------------------------------------------------------------ */
  function init() {
    panel = $('panel');
    shell = panel && panel.querySelector('.admin-shell');
    content = $('adminContent');
    nav = $('adminNav');
    if (!panel || !shell || !content || !nav) return;
    if (shell.getAttribute('data-adm-ready') === '1') return;
    shell.setAttribute('data-adm-ready', '1');

    nav.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('.admin-nav[data-module]') : null;
      if (!button) return;
      setActive(button.getAttribute('data-module'));
    });

    content.addEventListener('click', function (event) {
      var shortcut = event.target.closest ? event.target.closest('[data-goto]') : null;
      if (!shortcut) return;
      setActive(shortcut.getAttribute('data-goto'));
    });

    sidebarEl = $('adminSidebar');
    sidebarToggle = $('adminSidebarToggle');
    if (sidebarToggle) {
      sidebarToggle.addEventListener('click', function () {
        if (isMobileLayout()) {
          closeDrawer();
          return;
        }
        setCollapsed(!shell.classList.contains('is-collapsed'));
      });
    }
    var collapsed = false;
    try { collapsed = window.localStorage.getItem('adm.sidebarCollapsed') === '1'; } catch (e) { /* ignore */ }
    setCollapsed(collapsed);
    window.addEventListener('resize', syncSidebarMode);

    var menuButton = $('adminMenuBtn');
    if (menuButton) {
      menuButton.addEventListener('click', function () {
        if (shell.classList.contains('drawer-open')) closeDrawer();
        else openDrawer();
      });
    }
    var backdrop = $('adminBackdrop');
    if (backdrop) backdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeDrawer();
    });

    var closeButton = $('close');
    if (closeButton) {
      closeButton.addEventListener('click', function () {
        document.body.classList.remove('adm-open');
        closeDrawer();
      });
    }

    var services = $('fSvc');
    if (services) services.addEventListener('input', refreshServicesPreview);
    ['fPhone', 'fAdrMap', 'fReviews'].forEach(function (id) {
      var field = $(id);
      if (field) field.addEventListener('input', refreshContactLinks);
    });
    ['fBlue', 'fYellow'].forEach(function (id) {
      var field = $(id);
      if (field) field.addEventListener('input', refreshColors);
    });

    ['teamAdd', 'partnerAdd', 'hotspotAdd'].forEach(function (id) {
      var button = $(id);
      if (button) button.addEventListener('click', function () { window.setTimeout(refreshEmptyStates, 0); });
    });
    ['teamAdmin', 'partnersAdmin', 'hotspotsAdmin'].forEach(function (id) {
      var host = $(id);
      if (host) host.addEventListener('click', function () { window.setTimeout(refreshEmptyStates, 0); });
    });

    var msg = $('msg');
    if (msg && 'MutationObserver' in window) {
      var observer = new MutationObserver(function () {
        var current = text(msg.textContent).trim();
        var inlineColor = text(msg.style.color).toLowerCase();
        if (!current) {
          msg.removeAttribute('data-tone');
          return;
        }
        if (/salvo no supabase/i.test(current) || inlineColor === '#0f7a3d' || inlineColor === 'rgb(15, 122, 61)') {
          msg.setAttribute('data-tone', 'success');
        } else if (/não foi possível|erro|falha|informe|precisa|válid/i.test(current) || inlineColor === '#b42318') {
          msg.setAttribute('data-tone', 'error');
        } else {
          msg.setAttribute('data-tone', 'neutral');
        }
        if (/salvo no supabase/i.test(current)) refreshAll();
      });
      observer.observe(msg, { childList: true, characterData: true, subtree: true });
    }

    wireValidation();
    wireFileValidation();

    if ('MutationObserver' in window) {
      new MutationObserver(onPanelVisible).observe(panel, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    onPanelVisible();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
