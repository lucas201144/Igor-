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
  var MODULES = ['overview', 'galeria', 'servicos', 'equipe', 'avaliacoes', 'parceiros', 'configuracoes', 'aparencia', 'estrutura', 'cabecalho', 'contatos', 'outros', 'tour360', 'inicio', 'conteudo'];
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
    configuracoes: { title: 'Configurações gerais', subtitle: 'SEO, animações, estrutura, backups e preferências globais.' },
    estrutura:     { title: 'Estrutura do site',   subtitle: 'Páginas e blocos na ordem em que aparecem no site.' },
    cabecalho:     { title: 'Cabeçalho e navegação', subtitle: 'Identidade, links, cores, tamanhos e posição no desktop e celular.' },
    outros:        { title: 'Outras configurações gerais', subtitle: 'Preferências globais, backup, versões e segurança.' },
    conteudo:      { title: 'GERENCIAR TUDO',     subtitle: 'Administração total de textos, imagens, navegação, rodapé, rascunhos e versões.' }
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
  var brandObjectUrls = { logo: '', banner: '' };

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

  function currentServices() {
    try {
      if (typeof collectServices === 'function') return collectServices();
    } catch (e) { /* fallback */ }
    var field = $('fSvc');
    return field ? parseServiceLines(field.value).map(function (service) {
      return { name: service.name, description: service.description, image: '', previousImage: '', active: true };
    }) : [];
  }

  function activeServices(list) {
    return (list || []).filter(function (service) { return service.active !== false; });
  }

  function refreshStats() {
    var services = currentServices();
    var serviceCount = activeServices(services).length;
    if (!services.length) serviceCount = 5; // cinco serviços padrão como proteção
    setStat('services', serviceCount);
    setStat('team', qsa('#teamAdmin .cms-row').length);
    setStat('partners', qsa('#partnersAdmin .cms-row').length);
    setStat('hotspots', qsa('#hotspotsAdmin .hotspot-row').length);
    setStat('gallery', countGallery());
    refreshSiteStatus();
    injectWhereButtons();
  }

  function formatDateTime(value) {
    if (!value) return '';
    var date = new Date(value);
    if (isNaN(date.getTime())) return '';
    try {
      return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    } catch (e) {
      return date.toLocaleString();
    }
  }

  function setStatus(name, value, hint, tone) {
    var item = document.querySelector('#siteStatus [data-status="' + name + '"]');
    if (!item) return;
    var strong = item.querySelector('[data-status-value]');
    var small = item.querySelector('[data-status-hint]');
    if (strong) strong.textContent = value;
    if (small) small.textContent = hint || '';
    item.classList.remove('is-ok', 'is-warn', 'is-off');
    if (tone) item.classList.add(tone);
  }

  function refreshSiteStatus() {
    var pano = text(getCfg('pano')).trim();
    var tourEnabled = getCfg('tour360Enabled') !== false;
    setStatus(
      'pano',
      pano ? (tourEnabled ? 'Publicado' : 'Desativado') : 'Sem foto',
      pano ? (tourEnabled ? 'Tour ativo no site' : 'Foto salva, tour desativado') : 'Envie uma foto equiretangular 2:1',
      pano && tourEnabled ? 'is-ok' : 'is-warn'
    );

    var galleryCount = countGallery();
    setStatus(
      'gallery',
      galleryCount + (galleryCount === 1 ? ' foto' : ' fotos'),
      galleryCount ? 'Publicadas no site' : 'Adicione fotos reais da oficina',
      galleryCount ? 'is-ok' : 'is-warn'
    );

    var teamList = Array.isArray(getCfg('team')) ? getCfg('team').filter(function (person) {
      return person && person.active !== false && (person.name || person.photo);
    }) : [];
    var teamCount = teamList.length;
    setStatus(
      'team',
      teamCount + (teamCount === 1 ? ' profissional' : ' profissionais'),
      teamCount ? 'Publicados no site' : 'Cadastre a equipe real',
      teamCount ? 'is-ok' : 'is-off'
    );

    var phone = text(getCfg('phone')).replace(/\D/g, '');
    var phoneOk = phone.length >= 10 && phone.length <= 13;
    setStatus(
      'whatsapp',
      phoneOk ? 'Configurado' : 'Revisar',
      phoneOk ? 'Link do WhatsApp ativo' : 'Informe DDD + número em Contatos',
      phoneOk ? 'is-ok' : 'is-warn'
    );

    var reviews = text(getCfg('reviewsUrl')).trim();
    var reviewsOk = /^https?:\/\//i.test(reviews);
    setStatus(
      'reviews',
      reviewsOk ? 'Link ativo' : 'Sem link',
      reviewsOk ? 'Botão do Google no site' : 'Cole o link real em Avaliações',
      reviewsOk ? 'is-ok' : 'is-off'
    );

    var banner = text(getCfg('banner')).trim();
    setStatus(
      'banner',
      banner ? 'Personalizado' : 'Imagem padrão',
      banner ? 'Imagem enviada pelo painel' : 'Envie um banner em Página inicial',
      banner ? 'is-ok' : 'is-off'
    );

    var info = $('sitePublishInfo');
    var formatted = formatDateTime(window.siteMeta && window.siteMeta.updatedAt);
    if (info) {
      info.textContent = formatted
        ? 'Última publicação confirmada no Supabase: ' + formatted + '.'
        : 'Última publicação: ainda não confirmada nesta sessão.';
    }
  }

  function refreshServicesPreview() {
    var host = $('servicesPreview');
    var empty = $('servicesAdminEmpty');
    var count = $('servicesAdminCount');
    if (!host) return;

    var services = currentServices();
    var active = activeServices(services);
    host.replaceChildren();

    active.forEach(function (service) {
      var item = document.createElement('li');
      var name = document.createElement('strong');
      name.textContent = service.name || 'Serviço sem título';
      item.appendChild(name);
      if (service.description) {
        var description = document.createElement('span');
        description.textContent = service.description;
        item.appendChild(description);
      }
      if (service.image) {
        var state = document.createElement('span');
        state.className = 'svc-preview-image-state';
        state.textContent = 'Imagem própria';
        item.appendChild(state);
      }
      host.appendChild(item);
    });

    if (count) count.textContent = String(active.length);
    if (empty) empty.hidden = services.length > 0;
  }

  function galleryButton(label, aria, handler) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-action';
    button.textContent = label;
    button.setAttribute('aria-label', aria);
    button.addEventListener('click', handler);
    return button;
  }

  function refreshGallery() {
    var host = $('galleryPreview');
    var empty = $('galleryAdminEmpty');
    if (!host) return;

    var gallery = getCfg('gallery');
    host.replaceChildren();
    host.setAttribute('data-gallery-ready', '1');

    var items = (Array.isArray(gallery) ? gallery : []).filter(function (item) {
      return text(typeof item === 'string' ? item : item && item.url).trim() !== '';
    });

    function updateEmpty() {
      var remaining = host.querySelectorAll('figure').length;
      if (empty) empty.hidden = remaining > 0;
    }

    items.forEach(function (item, index) {
      var url = text(typeof item === 'string' ? item : item && item.url).trim();
      if (!url) return;

      var figure = document.createElement('figure');
      figure.setAttribute('data-url', url);

      var image = document.createElement('img');
      image.src = url;
      image.alt = text(item && item.alt).trim() || 'Foto da galeria';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', function () {
        figure.classList.add('is-broken');
        image.alt = 'Imagem indisponível. Remova a foto ou envie outra.';
      });
      figure.appendChild(image);

      var meta = document.createElement('div');
      meta.className = 'gallery-meta';

      var alt = document.createElement('input');
      alt.type = 'text';
      alt.className = 'gallery-alt';
      alt.value = text(item && item.alt).trim();
      alt.placeholder = 'Descrição da foto (opcional)';
      alt.setAttribute('aria-label', 'Descrição da foto ' + (index + 1));
      meta.appendChild(alt);

      var actions = document.createElement('div');
      actions.className = 'gallery-actions';

      actions.appendChild(galleryButton('◀', 'Mover foto ' + (index + 1) + ' para a esquerda', function () {
        var previous = figure.previousElementSibling;
        if (previous) host.insertBefore(figure, previous);
      }));
      actions.appendChild(galleryButton('▶', 'Mover foto ' + (index + 1) + ' para a direita', function () {
        var next = figure.nextElementSibling;
        if (next) host.insertBefore(next, figure);
      }));
      var remove = galleryButton('Remover', 'Remover foto ' + (index + 1) + ' da galeria', function () {
        if (!window.confirm('Remover esta foto da galeria? A remoção será publicada ao salvar.')) return;
        figure.remove();
        updateEmpty();
      });
      remove.className += ' gallery-remove';
      actions.appendChild(remove);

      meta.appendChild(actions);
      figure.appendChild(meta);
      host.appendChild(figure);
    });

    updateEmpty();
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

  function imageSizeLabel(dimensions) { return dimensions.width + ' × ' + dimensions.height + ' px'; }

  function sizeInfoFor(input) {
    var scope = input.closest('label') || input.closest('.admin-field') || input.closest('.cms-row') || input.parentElement;
    var info = scope ? scope.querySelector('.image-size-info') : null;
    if (!info) {
      info = document.createElement('small');
      info.className = 'image-size-info';
      if (input.id) info.setAttribute('data-size-for', input.id);
      input.insertAdjacentElement('afterend', info);
    }
    return info;
  }

  function showImageDimensions(input) {
    var info = sizeInfoFor(input);
    var files = input.files ? Array.prototype.slice.call(input.files) : [];
    if (!files.length) { info.textContent = 'Nenhum arquivo selecionado.'; return; }
    info.textContent = 'Lendo dimensões exatas…';
    Promise.all(files.map(function (file) {
      return readImageFile(file).then(function (d) {
        return (file.name || 'imagem') + ': ' + imageSizeLabel(d) + ' · ' + formatBytes(file.size);
      }).catch(function () {
        return (file.name || 'imagem') + ': não foi possível ler dimensões';
      });
    })).then(function (lines) {
      info.textContent = lines.join('\n');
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

  function setBrandPreview(kind, url, file) {
    var card = $(kind + 'AdminPreview');
    var image = $(kind + 'AdminImg');
    var state = $(kind + 'AdminState');
    var info = $(kind + 'AdminInfo');
    if (!card || !image) return;

    if (brandObjectUrls[kind]) {
      URL.revokeObjectURL(brandObjectUrls[kind]);
      brandObjectUrls[kind] = '';
    }

    var src = '';
    if (file) {
      try {
        brandObjectUrls[kind] = URL.createObjectURL(file);
        src = brandObjectUrls[kind];
      } catch (e) { src = ''; }
    }
    if (!src) src = text(url).trim();

    if (!src) {
      card.hidden = true;
      card.classList.remove('is-broken');
      image.removeAttribute('src');
      if (state) state.textContent = kind === 'logo' ? 'Logo publicado' : 'Banner publicado';
      if (info) info.textContent = '';
      return;
    }

    card.hidden = false;
    card.classList.remove('is-broken');
    image.onload = function () { card.classList.remove('is-broken'); };
    image.onerror = function () {
      card.classList.add('is-broken');
      if (info) info.textContent = 'Imagem indisponível. Verifique a URL ou envie outro arquivo.';
    };
    image.src = src;
    if (state) state.textContent = file ? 'Prévia do arquivo selecionado' : (kind === 'logo' ? 'Logo publicado' : 'Banner publicado');
    if (info) info.textContent = file ? file.name : 'URL publicada no site';
  }

  function refreshBrandPreviews() {
    var logoInput = $('fLogo');
    var logoFile = logoInput && logoInput.files && logoInput.files[0];
    setBrandPreview('logo', getCfg('logo'), logoFile);

    var bannerInput = $('fBanner');
    var bannerFile = bannerInput && bannerInput.files && bannerInput.files[0];
    var noBanner = $('fNoBanner') && $('fNoBanner').checked;
    setBrandPreview('banner', noBanner ? '' : getCfg('banner'), noBanner ? null : bannerFile);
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

  var SITE_MAP = [
    { name: 'Cabeçalho', page: 'index.html', target: 'cabecalho', module: 'inicio', note: 'Nome, logo e acesso da marca.' },
    { name: 'Banner principal', page: 'index.html', target: 'conteudo', module: 'inicio', note: 'Imagem, título, texto e botão.' },
    { name: 'Sobre a empresa', page: 'index.html', target: 'intro', module: 'configuracoes', note: 'Rótulo, título e texto da apresentação.' },
    { name: 'Serviços', page: 'index.html', target: 'servicos', module: 'servicos', note: 'Cards individuais com imagem, ordem e estado.' },
    { name: 'Equipe', page: 'index.html', target: 'equipe', module: 'equipe', note: 'Profissionais reais e fotos.' },
    { name: 'Avaliações', page: 'index.html', target: 'avaliacoes', module: 'avaliacoes', note: 'Link real do Google.' },
    { name: 'Parceiros', page: 'index.html', target: 'parceiros', module: 'parceiros', note: 'Logos e marquee.' },
    { name: 'Galeria', page: 'galeria.html', target: '', module: 'galeria', note: 'Fotos publicadas.' },
    { name: 'Tour 360°', page: 'index.html', target: 'visita360', module: 'tour360', note: 'Panorama e hotspots.' },
    { name: 'Contato', page: 'index.html', target: 'contato', module: 'contatos', note: 'WhatsApp, rodapé e canais.' },
    { name: 'Localização', page: 'index.html', target: 'localizacao', module: 'contatos', note: 'Endereço e mapa.' },
    { name: 'Rodapé', page: 'index.html', target: 'contato', module: 'contatos', note: 'Texto, contato e redes.' },
    { name: 'GERENCIAR TUDO', page: 'index.html', target: '', module: 'conteudo', note: 'Textos, imagens, navegação, rodapé, rascunho, cancelar, versões.' }
  ];

  function publicPageForModule(module) {
    if (module === 'galeria') return 'galeria.html';
    if (module === 'avaliacoes') return 'index.html';
    if (module === 'servicos') return 'index.html';
    return 'index.html';
  }

  function publicTargetFor(fieldId, module) {
    fieldId = fieldId || '';
    if (fieldId === 'fName' || fieldId === 'fLogo' || fieldId === 'fBlue' || fieldId === 'fYellow') return 'cabecalho';
    if (fieldId === 'fFoot' || fieldId === 'fInsta') return 'contato';
    if (fieldId === 'fPhone') return 'contato';
    if (fieldId === 'fAdrB' || fieldId === 'fAdrT' || fieldId === 'fAdrMap' || fieldId === 'fAdr') return 'localizacao';
    if (fieldId === 'fReviews') return 'avaliacoes';
    if (fieldId === 'fSvc' || fieldId.indexOf('svc-') === 0) return 'servicos';
    if (fieldId === 'fSK' || fieldId === 'fST' || fieldId === 'fSX' || fieldId === 'secServices') return 'servicos';
    if (fieldId === 'fIK' || fieldId === 'fIT' || fieldId === 'fIX' || fieldId === 'secIntro') return 'intro';
    if (fieldId === 'fStK' || fieldId === 'fStT' || fieldId === 'fStX' || fieldId === 'secStory') return 'processo';
    if (fieldId === 'fSpK' || fieldId === 'fSpT' || fieldId === 'fSpX' || fieldId === 'secSpace') return 'tour';
    if (fieldId === 'fRvK' || fieldId === 'fRvT' || fieldId === 'fRvX' || fieldId === 'secReviews') return 'avaliacoes';
    if (fieldId === 'fLcK' || fieldId === 'fLcT' || fieldId === 'secLocation') return 'localizacao';
    if (fieldId === 'fCtaK' || fieldId === 'fCtaT' || fieldId === 'fCtaX' || fieldId === 'fCtaBtn' || fieldId === 'secCta') return 'cta';
    if (fieldId === 'fTeamK' || fieldId === 'fTeamT' || fieldId === 'fTeamX' || fieldId === 'secTeam') return 'equipe';
    if (fieldId === 'fPartnersK' || fieldId === 'fPartnersT' || fieldId === 'fPartnersX' || fieldId === 'secPartners') return 'parceiros';
    if (fieldId === 'fPano' || fieldId.indexOf('fT360') === 0 || fieldId === 't360Enabled' || fieldId === 't360ShowHotspots' || fieldId === 'secTour360') return 'visita360';
    if (fieldId === 'fSeoTitle' || fieldId === 'fSeoDesc') return '';
    if (module === 'galeria') return '';
    if (module === 'equipe') return 'equipe';
    if (module === 'parceiros') return 'parceiros';
    if (module === 'avaliacoes') return 'avaliacoes';
    if (module === 'contatos') return 'contato';
    if (module === 'inicio') return 'conteudo';
    if (module === 'servicos') return 'servicos';
    if (module === 'aparencia') return 'cabecalho';
    if (module === 'tour360') return 'visita360';
    if (module === 'configuracoes') return 'conteudo';
    return '';
  }

  function publicSectionFor(module, target) {
    if (target === 'cabecalho') return 'Cabeçalho';
    if (target === 'conteudo') return 'Banner principal';
    if (target === 'intro') return 'Sobre a empresa';
    if (target === 'servicos') return 'Serviços';
    if (target === 'processo') return 'Processo';
    if (target === 'tour') return 'Espaço';
    if (target === 'avaliacoes') return 'Avaliações';
    if (target === 'localizacao') return 'Localização';
    if (target === 'cta') return 'CTA final';
    if (target === 'equipe') return 'Equipe';
    if (target === 'parceiros') return 'Parceiros';
    if (target === 'visita360') return 'Tour 360°';
    if (target === 'contato') return 'Contato / Rodapé';
    if (module === 'galeria') return 'Galeria';
    return META[module] ? META[module].title : module;
  }

  function renderSiteMap() {
    var host = $('siteMapList'); if (!host) return;
    host.replaceChildren();
    SITE_MAP.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'site-map-item';
      var title = document.createElement('h6'); title.textContent = item.name;
      var meta = document.createElement('span'); meta.textContent = item.note;
      var actions = document.createElement('div'); actions.className = 'site-map-actions';
      var view = document.createElement('button'); view.type = 'button'; view.className = 'btn admin-btn-ghost'; view.textContent = 'VISUALIZAR NO SITE';
      view.addEventListener('click', function () { openPublicTarget(item.page, item.target); });
      var edit = document.createElement('button'); edit.type = 'button'; edit.className = 'btn admin-btn-primary'; edit.textContent = 'EDITAR ESTA SEÇÃO';
      edit.addEventListener('click', function () { setActive(item.module); });
      var where = document.createElement('small'); where.textContent = 'ADM → ' + (META[item.module] ? META[item.module].title : item.module);
      actions.append(view, edit);
      card.append(title, meta, where, actions);
      host.appendChild(card);
    });
  }

  function editableElementFor(trigger) {
    var id = trigger.getAttribute('data-where-for');
    if (id) {
      var byId = document.getElementById(id);
      if (byId) return byId;
      var row = trigger.closest ? trigger.closest('.svc-row, .cms-row, .hotspot-row') : null;
      if (row) {
        var byClass = row.querySelector('.' + id);
        if (byClass) return byClass;
      }
    }
    return trigger;
  }

  function labelText(el, trigger) {
    var id = el && el.id;
    var label = id ? document.querySelector('label[for="' + id + '"]') : null;
    if (!label && el && el.closest) label = el.closest('label');
    if (label) {
      var copy = label.cloneNode(true);
      var btn = copy.querySelector('.where-toggle'); if (btn) btn.remove();
      var value = copy.textContent.trim();
      if (value) return value;
    }
    if (el && el.classList) {
      if (el.classList.contains('svc-name')) return 'Título do serviço';
      if (el.classList.contains('svc-desc')) return 'Descrição do serviço';
      if (el.classList.contains('svc-active')) return 'Ativar serviço';
      if (el.classList.contains('svc-image')) return 'Imagem do serviço';
      if (el.classList.contains('svc-photo-file') || el.classList.contains('svc-detail-file')) return 'Enviar nova imagem';
      if (el.classList.contains('svc-previous-image')) return 'Imagem anterior';
    }
    if (el && el.parentElement) {
      var siblingLabel = el.parentElement.querySelector('label');
      if (siblingLabel && siblingLabel.textContent.trim()) return siblingLabel.textContent.trim();
    }
    if (el && el.getAttribute && el.getAttribute('aria-label')) return el.getAttribute('aria-label');
    if (el && el.getAttribute && el.getAttribute('placeholder')) return el.getAttribute('placeholder');
    if (id) return id;
    var row = trigger && trigger.closest ? trigger.closest('.svc-row,.cms-row,.hotspot-row') : null;
    if (row) {
      var name = row.querySelector('.svc-name,.tm-name,.pt-name,.hs-title');
      if (name && name.value.trim()) return name.value.trim();
    }
    return 'Configuração';
  }

  function fieldValuePreview(el) {
    if (!el) return '';
    if (el.type === 'password') return '••••••';
    if (el.type === 'file') {
      var files = el.files ? Array.prototype.slice.call(el.files) : [];
      return files.length ? files.map(function (f) { return f.name + ' (' + formatBytes(f.size) + ')'; }).join(', ') : 'Nenhum arquivo selecionado.';
    }
    if (el.type === 'checkbox') return el.checked ? 'Ativado' : 'Desativado';
    if (el.tagName === 'SELECT') { var opt = el.options[el.selectedIndex]; return opt ? opt.textContent : ''; }
    return text(el.value).trim() || 'Campo vazio.';
  }

  function whereInfoFor(trigger) {
    var el = editableElementFor(trigger);
    var section = el.closest ? el.closest('.admin-module') : null;
    var module = section ? section.getAttribute('data-module') : (trigger.closest('.admin-module') ? trigger.closest('.admin-module').getAttribute('data-module') : 'overview');
    var fieldId = (el && el.id) || (el && el.className ? String(el.className).split(' ')[0] : '') || trigger.getAttribute('data-where-for') || '';
    var label = labelText(el, trigger);
    var target = publicTargetFor(fieldId, module);
    var page = publicPageForModule(module);
    if (module === 'galeria') { page = 'galeria.html'; target = ''; }
    var title = META[module] ? META[module].title : module;
    return {
      module: module,
      label: label,
      title: title,
      page: page,
      target: target,
      section: publicSectionFor(module, target),
      path: 'ADM → ' + title + ' → ' + label,
      value: fieldValuePreview(el),
      editable: true
    };
  }

  function openPublicTarget(page, target) {
    var url = (page || 'index.html') + (target ? '?highlight=' + encodeURIComponent(target) : '');
    window.open(url, '_blank', 'noopener');
  }

  function showWhere(trigger) {
    var card = $('whereCard'); if (!card) return;
    var info = whereInfoFor(trigger);
    $('wherePath').textContent = info.path;
    $('whereLocation').textContent = 'Página: ' + info.page + ' · Seção: ' + info.section + (info.target ? ' · Identificador: ' + info.target : ' · Sem elemento público específico');
    $('wherePreview').textContent = info.value;
    $('whereNote').textContent = info.target ? 'Será destacado temporariamente ao visualizar no site.' : 'Não há elemento público específico; a página abre sem inventar referência.';
    var view = $('whereView');
    view.onclick = function () { openPublicTarget(info.page, info.target); };
    $('whereEdit').onclick = function () { setActive(info.module); if (card.close) card.close(); };
    $('wherePreviewBtn').onclick = function () { openPublicTarget(info.page, info.target); };
    $('whereBack').onclick = function () { if (card.close) card.close(); };
    if (card.showModal) card.showModal(); else card.hidden = false;
  }

  function injectWhereButtons() {
    var panel = $('panel'); if (!panel) return;
    panel.querySelectorAll('.where-toggle[data-where-for]').forEach(function (btn) { btn.remove(); });
    qsa('#panel input, #panel select, #panel textarea').forEach(function (el) {
      if (el.type === 'hidden' || el.type === 'button' || el.type === 'submit' || el.type === 'reset' || el.readOnly) return;
      if (el.id === 'fSvc' || el.id === 'svc-order' || el.closest('#whereCard')) return;
      if (el.closest('.svc-row') && !el.classList.contains('svc-active')) return; // um botão por serviço
      var container = el.closest('.admin-field') || el.closest('.admin-check');
      var row = el.closest('.svc-row, .cms-row, .hotspot-row');
      if (row) {
        if (row.querySelector('.where-toggle[data-where-row]')) return;
        var actions = row.querySelector('.cms-row-actions,.hotspot-row-actions');
        var btn = makeWhereButton(el.id || (el.className ? String(el.className).split(' ')[0] : 'row'));
        btn.setAttribute('data-where-row', '1');
        if (actions) actions.appendChild(btn); else row.appendChild(btn);
        return;
      }
      if (!container) return;
      if (container.querySelector('.where-toggle')) return;
      var targetEl = container.querySelector('label') || container;
      targetEl.insertAdjacentElement('afterend', makeWhereButton(el.id || ''));
    });
  }

  function makeWhereButton(forId) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'where-toggle';
    btn.textContent = 'ONDE APARECE NO SITE';
    btn.title = 'ONDE APARECE NO SITE';
    btn.setAttribute('data-where-for', forId);
    btn.setAttribute('data-where-injected', '1');
    btn.addEventListener('click', function (event) { event.preventDefault(); event.stopPropagation(); showWhere(btn); });
    return btn;
  }

  var logoUndoStack = [];

  function snapshotLogoPlacements() {
    try { return JSON.parse(JSON.stringify(typeof collectLogoPlacements === 'function' ? collectLogoPlacements() : [])); }
    catch (e) { return []; }
  }

  function pushLogoUndo() {
    var snapshot = snapshotLogoPlacements();
    logoUndoStack.push(snapshot);
    if (logoUndoStack.length > 50) logoUndoStack.shift();
    var undo = $('logosUndo'); if (undo) undo.disabled = logoUndoStack.length === 0;
  }

  function undoLogoPlacements() {
    if (!logoUndoStack.length) return;
    var snapshot = logoUndoStack.pop();
    if (typeof renderLogoPlacementsAdmin === 'function') renderLogoPlacementsAdmin(snapshot);
    refreshLogoPreviews();
    var undo = $('logosUndo'); if (undo) undo.disabled = logoUndoStack.length === 0;
    setMessage('Alteração da logo desfeita. Clique em Salvar alterações para publicar.', 'neutral');
  }

  function setRowValue(row, selector, value) {
    var field = row.querySelector(selector);
    if (field) { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); }
  }

  function refreshLogoPreviews() {
    qsa('#logoPlacementsAdmin .lp-row').forEach(function (row) {
      var image = text(row.querySelector('.lp-image').value).trim();
      var file = row.querySelector('.lp-image-file').files && row.querySelector('.lp-image-file').files[0];
      var preview = row.querySelector('.lp-preview');
      var previewImg = row.querySelector('.lp-preview-img');
      var empty = row.querySelector('.lp-preview-empty');
      var size = Number(row.querySelector('.lp-size').value) || 100;
      var maxW = Number(row.querySelector('.lp-width').value) || 240;
      var maxH = Number(row.querySelector('.lp-height').value) || 120;
      var margin = Number(row.querySelector('.lp-margin').value) || 0;
      var spacing = Number(row.querySelector('.lp-spacing').value) || 0;
      var offsetX = Number(row.querySelector('.lp-offset-x').value) || 0;
      var offsetY = Number(row.querySelector('.lp-offset-y').value) || 0;
      var alignX = row.querySelector('.lp-align-x').value;
      var alignY = row.querySelector('.lp-align-y').value;
      var position = row.querySelector('.lp-position').value;
      var scale = size / 100;
      preview.style.justifyContent = alignX === 'left' ? 'flex-start' : alignX === 'right' ? 'flex-end' : 'center';
      preview.style.alignItems = alignY === 'top' ? 'flex-start' : alignY === 'bottom' ? 'flex-end' : 'center';
      preview.style.padding = spacing + 'px';
      preview.style.margin = margin + 'px';
      preview.style.setProperty('--lp-preview-size', String(scale));
      previewImg.style.maxWidth = Math.max(16, maxW * scale) + 'px';
      previewImg.style.maxHeight = Math.max(16, maxH * scale) + 'px';
      previewImg.style.transform = 'translate(' + offsetX + 'px,' + offsetY + 'px)';
      previewImg.draggable = false;
      preview.hidden = false;
      var showImage = !!image;
      if (previewImg) previewImg.hidden = !showImage;
      if (empty) empty.hidden = showImage;
      var current = row.querySelector('.lp-preview-label');
      var localImg = row.querySelector('.lp-local-preview-img');
      var localUrl = localImg ? (localImg.getAttribute('src') || '') : '';
      var shownImage = image || localUrl;
      if (previewImg) {
        if (shownImage) previewImg.src = shownImage; else previewImg.removeAttribute('src');
        previewImg.hidden = !showImage && !localUrl;
      }
      if (empty) empty.hidden = !!shownImage;
      if (current) current.textContent = (position === 'custom' ? 'Seção personalizada' : position) + (file ? ' · arquivo local' : '');
      var customField = row.querySelector('.lp-custom-field');
      if (customField) customField.hidden = position !== 'custom';
    });
  }

  function wireLogoPreviewDrag() {
    var host = $('logoPlacementsAdmin'); if (!host) return;
    host.addEventListener('pointerdown', function (event) {
      var img = event.target.closest('.lp-preview-img'); if (!img) return;
      var row = img.closest('.lp-row'); if (!row) return;
      var offsetX = row.querySelector('.lp-offset-x');
      var offsetY = row.querySelector('.lp-offset-y');
      pushLogoUndo();
      var startX = event.clientX, startY = event.clientY;
      var origX = Number(offsetX.value) || 0, origY = Number(offsetY.value) || 0;
      img.setPointerCapture && img.setPointerCapture(event.pointerId);
      event.preventDefault();
      function move(ev) {
        offsetX.value = String(Math.round(origX + (ev.clientX - startX)));
        offsetY.value = String(Math.round(origY + (ev.clientY - startY)));
        refreshLogoPreviews();
      }
      function up() {
        host.removeEventListener('pointermove', move);
        host.removeEventListener('pointerup', up);
        host.removeEventListener('pointercancel', up);
      }
      host.addEventListener('pointermove', move);
      host.addEventListener('pointerup', up);
      host.addEventListener('pointercancel', up);
    });
  }

  function wireLogoPlacementsAdmin() {
    var host = $('logoPlacementsAdmin'); if (!host || host._logoAdminWired) return;
    host._logoAdminWired = true;
    host.addEventListener('input', function (event) { pushLogoUndo(); refreshLogoPreviews(); }, true);
    host.addEventListener('change', function (event) {
      pushLogoUndo();
      if (event.target.closest('.lp-image-file')) { /* preview local abaixo */ }
      if (event.target.closest('.lp-position')) refreshLogoPreviews();
      refreshLogoPreviews();
    }, true);
    host.addEventListener('change', function (event) {
      var input = event.target;
      if (!input || !input.matches || !input.matches('.lp-image-file')) return;
      var file = input.files && input.files[0]; var row = input.closest('.lp-row'); if (!row) return;
      var preview = row.querySelector('.lp-local-preview'); var img = row.querySelector('.lp-local-preview-img');
      if (!file) {
        if (row._lpLocalUrl) URL.revokeObjectURL(row._lpLocalUrl);
        row._lpLocalUrl = '';
        if (preview) preview.hidden = true;
        if (img) img.removeAttribute('src');
        refreshLogoPreviews();
        return;
      }
      try {
        if (row._lpLocalUrl) URL.revokeObjectURL(row._lpLocalUrl);
        var url = URL.createObjectURL(file);
        row._lpLocalUrl = url;
        img.src = url;
        if (preview) preview.hidden = false;
        refreshLogoPreviews();
      } catch (e) { if (preview) preview.hidden = true; }
    });
    host.addEventListener('click', function (event) {
      if (!event.target.closest('.lp-duplicate')) return;
      var row = event.target.closest('.lp-row'); if (!row) return;
      pushLogoUndo();
      var clone = row.cloneNode(true);
      clone.querySelectorAll('input[type="file"]').forEach(function (f) { f.value = ''; });
      clone.querySelectorAll('.lp-local-preview').forEach(function (p) { p.hidden = true; });
      var id = clone.querySelector('.lp-id'); if (id) id.value = 'lp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      host.insertBefore(clone, row.nextSibling);
      refreshLogoPreviews();
    });
    host.addEventListener('click', function (event) { if (event.target.closest('.lp-remove')) pushLogoUndo(); }, true);
    host.addEventListener('click', function (event) { if (event.target.closest('[data-move]')) pushLogoUndo(); }, true);
    wireLogoPreviewDrag();
    document.addEventListener('igor:logos-admin-rendered', refreshLogoPreviews);
    document.addEventListener('igor:saved', refreshLogoPreviews);
  }

  /* CMS total: inventário real, texto/imagem, rascunho, cancelar, versões. */
  var cmsUndoStack = [];
  var cmsDirty = false;

  function getCfgObj(key) { var v = getCfg(key); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }

  function cmsPage(el) { return (location.pathname.split('/').pop() || 'index.html').toLowerCase(); }

  function cmsTextKey(el) {
    if (el.dataset.cms) return el.dataset.cms;
    if (el.dataset.cmsText) return el.dataset.cmsText;
    if (el.id) return cmsPage(el) + '#' + el.id;
    var key = cmsPage(el) + ':text:' + qsa('*').indexOf(el);
    if (!el.dataset.cmsKey) el.dataset.cmsKey = key;
    return el.dataset.cmsKey;
  }

  function cmsImageKey(el) {
    if (el.dataset.cmsImage) return el.dataset.cmsImage;
    if (el.dataset.cmsKey) return el.dataset.cmsKey;
    if (el.id) return cmsPage(el) + '#' + el.id;
    var key = cmsPage(el) + ':image:' + qsa('img').indexOf(el);
    if (!el.dataset.cmsKey) el.dataset.cmsKey = key;
    return el.dataset.cmsKey;
  }

  function originalText(el) {
    if (!el.dataset.cmsOriginalText) el.dataset.cmsOriginalText = el.textContent;
    return el.dataset.cmsOriginalText;
  }

  function originalImage(el) {
    var orig = el.getAttribute('data-cms-original') || el.dataset.cmsOriginal || el.dataset.cmsOriginalSrc || el.getAttribute('src') || '';
    if (!el.dataset.cmsOriginal) el.dataset.cmsOriginal = orig;
    if (!el.dataset.cmsOriginalSrc) el.dataset.cmsOriginalSrc = orig;
    return orig;
  }

  function markCmsDirty(message) {
    cmsDirty = true;
    var node = $('cmsDirty'); if (node) node.textContent = message || 'Alterações não salvas. Salvar publica no Supabase; rascunho salva local; Cancelar restaura.';
    var undo = $('cmsUndo'); if (undo) undo.disabled = cmsUndoStack.length === 0;
  }

  function pushCmsUndo() {
    var snap = JSON.parse(JSON.stringify(getCfgObj('contentOverrides')));
    var img = JSON.parse(JSON.stringify(getCfgObj('imageOverrides')));
    cmsUndoStack.push({ contentOverrides: snap, imageOverrides: img });
    if (cmsUndoStack.length > 50) cmsUndoStack.shift();
    var undo = $('cmsUndo'); if (undo) undo.disabled = false;
  }

  function applyCmsLive() { try { if (typeof apply === 'function') apply(); } catch (e) { /* cfg no site */ } }

  function cmsText(el) { return el.textContent.trim(); }

  function renderCmsInventory() {
    renderCmsTexts(); renderCmsImages(); renderCmsVersions();
  }

  function renderCmsTexts() {
    var host = $('cmsTextList'); if (!host) return;
    host.replaceChildren();
    var content = getCfgObj('contentOverrides');
    var nodes = qsa('#panel ~ *', document.body).concat(qsa('main, header, footer, section', document.body)).filter(function (el) { return !el.closest('#panel,#login'); });
    // Usar document real, não só admin.
    nodes = qsa('[data-cms], [data-cms-text], h1, h2, h3, h4, p, li, .kicker, .btn', document.body).filter(function (el) { return !el.closest('#panel,#login'); });
    var seen = {};
    nodes.forEach(function (el) {
      var key = cmsTextKey(el); if (seen[key]) return; seen[key] = true;
      var original = originalText(el); var current = cmsText(el);
      var override = content[key] && typeof content[key] === 'object' ? (content[key].text || '') : (content[key] || '');
      var row = document.createElement('div'); row.className = 'cms-total-row'; row.setAttribute('data-cms-row', key);
      var label = document.createElement('label'); label.textContent = key;
      var input = document.createElement('input'); input.type = 'text'; input.value = override || current; input.setAttribute('data-cms-text-value', key); input.placeholder = original;
      var actions = document.createElement('div'); actions.className = 'cms-row-actions';
      var save = document.createElement('button'); save.type = 'button'; save.className = 'btn'; save.textContent = 'Editar no ADM'; save.setAttribute('data-cms-set-text', key);
      var restore = document.createElement('button'); restore.type = 'button'; restore.className = 'btn'; restore.textContent = 'Restaurar original'; restore.setAttribute('data-cms-restore-text', key);
      actions.append(save, restore); row.append(label, input, actions); host.appendChild(row);
    });
    if (!host.children.length) host.textContent = 'Nenhum texto editável encontrado.';
  }

  function renderCmsImages() {
    var host = $('cmsImageList'); if (!host) return;
    host.replaceChildren();
    var map = getCfgObj('imageOverrides');
    qsa('img', document.body).forEach(function (img) {
      if (img.closest('#panel,#login')) return;
      var key = cmsImageKey(img); var original = originalImage(img); var src = img.getAttribute('src') || '';
      var o = map[key] || {};
      var row = document.createElement('div'); row.className = 'cms-total-row'; row.setAttribute('data-cms-row', key);
      var preview = document.createElement('img'); preview.className = 'cms-thumb'; preview.src = o.src || src; preview.alt = o.alt || img.alt || '';
      var label = document.createElement('label'); label.textContent = key + ' · ' + (original || src);
      var srcInput = document.createElement('input'); srcInput.type = 'url'; srcInput.placeholder = 'https://... ou assets/...'; srcInput.value = o.src || src; srcInput.setAttribute('data-cms-image-src', key);
      var altInput = document.createElement('input'); altInput.type = 'text'; altInput.placeholder = 'alt'; altInput.value = o.alt != null ? o.alt : img.alt; altInput.setAttribute('data-cms-image-alt', key);
      var actions = document.createElement('div'); actions.className = 'cms-row-actions';
      var save = document.createElement('button'); save.type = 'button'; save.className = 'btn'; save.textContent = 'Editar no ADM'; save.setAttribute('data-cms-set-image', key);
      var restore = document.createElement('button'); restore.type = 'button'; restore.className = 'btn'; restore.textContent = 'Restaurar original'; restore.setAttribute('data-cms-restore-image', key);
      var remove = document.createElement('button'); remove.type = 'button'; remove.className = 'btn'; remove.textContent = 'Remover imagem'; remove.setAttribute('data-cms-remove-image', key);
      actions.append(save, restore, remove); row.append(preview, label, srcInput, altInput, actions); host.appendChild(row);
    });
    if (!host.children.length) host.textContent = 'Nenhuma imagem encontrada.';
  }

  function renderCmsVersions() {
    var host = $('cmsVersions'); if (!host) return; host.replaceChildren();
    var versions = getCfg('versions'); versions = Array.isArray(versions) ? versions : [];
    versions.forEach(function (v) {
      var row = document.createElement('div'); row.className = 'cms-total-row';
      var label = document.createElement('label'); label.textContent = (v.at || v.id) + ' · ' + (v.label || 'Antes da publicação');
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn'; btn.textContent = 'Restaurar versão'; btn.setAttribute('data-cms-restore-version', v.id || '');
      row.append(label, btn); host.appendChild(row);
    });
    if (!versions.length) host.textContent = 'Nenhuma versão anterior ainda.';
  }

  function setCmsText(key, value) {
    pushCmsUndo(); var map = JSON.parse(JSON.stringify(getCfgObj('contentOverrides'))); var el = qsa('[data-cms="' + key + '"], [data-cms-text="' + key + '"]').filter(function (x) { return !x.closest('#panel,#login'); })[0];
    if (!el && key.indexOf('#') !== -1) el = document.getElementById(key.split('#')[1]);
    var original = el ? originalText(el) : (map[key] && map[key].original) || '';
    map[key] = { ...(map[key] && typeof map[key] === 'object' ? map[key] : {}), text: value, original };
    try { cfg.contentOverrides = map; } catch (e) { /* cfg */ }
    applyCmsLive(); markCmsDirty(); renderCmsInventory();
  }

  function restoreCmsText(key) {
    pushCmsUndo(); var map = JSON.parse(JSON.stringify(getCfgObj('contentOverrides'))); delete map[key]; try { cfg.contentOverrides = map; } catch (e) { /* cfg */ } applyCmsLive(); markCmsDirty(); renderCmsInventory();
  }

  function setCmsImage(key, src, alt) {
    pushCmsUndo(); var map = JSON.parse(JSON.stringify(getCfgObj('imageOverrides'))); var img = qsa('img').filter(function (x) { return cmsImageKey(x) === key; })[0];
    var original = img ? originalImage(img) : ((map[key] && map[key].original) || '');
    if (src && !(/^https?:\/\//i.test(src) || src.indexOf('/') === 0 || src.indexOf('assets/') === 0)) { setMessage('Imagem: use https, / ou assets/; formatos reais; não cria referência inválida.', 'error'); return; }
    map[key] = { ...(map[key] && typeof map[key] === 'object' ? map[key] : {}), src: src || '', alt: alt != null ? alt : (img ? img.alt : ''), original, hidden: false };
    try { cfg.imageOverrides = map; } catch (e) { /* cfg */ } applyCmsLive(); markCmsDirty(); renderCmsInventory();
  }

  function restoreCmsImage(key) {
    pushCmsUndo(); var map = JSON.parse(JSON.stringify(getCfgObj('imageOverrides'))); delete map[key]; try { cfg.imageOverrides = map; } catch (e) { /* cfg */ } applyCmsLive(); markCmsDirty(); renderCmsInventory();
  }

  function removeCmsImage(key) {
    if (!window.confirm('Remover esta imagem? Pode restaurar original depois. Salvar publica.')) return;
    pushCmsUndo(); var map = JSON.parse(JSON.stringify(getCfgObj('imageOverrides'))); map[key] = { ...(map[key] || {}), src: '', hidden: true }; try { cfg.imageOverrides = map; } catch (e) { /* cfg */ } applyCmsLive(); markCmsDirty(); renderCmsInventory();
  }

  function undoCms() {
    var snap = cmsUndoStack.pop(); if (!snap) return;
    try { cfg.contentOverrides = snap.contentOverrides; cfg.imageOverrides = snap.imageOverrides; } catch (e) { /* cfg */ }
    applyCmsLive(); markCmsDirty('Desfazer aplicado localmente; salvar publica.'); renderCmsInventory();
    var undo = $('cmsUndo'); if (undo) undo.disabled = cmsUndoStack.length === 0;
  }

  function saveCmsDraft() {
    try { localStorage.setItem('igor-cms-draft', JSON.stringify(cfg)); } catch (e) { setMessage('Não foi possível salvar rascunho local.', 'error'); return; }
    markCmsDirty('Rascunho local salvo. Nada publicado no Supabase. Pré-visualizar abre ?cmsPreview=1.');
  }

  function cancelCms() {
    try { localStorage.removeItem('igor-cms-draft'); } catch (e) { /* ignore */ }
    if (typeof window.restoreCmsDraft === 'function') { window.restoreCmsDraft().then(renderCmsInventory); }
    cmsDirty = false; var node = $('cmsDirty'); if (node) node.textContent = 'Cancelado. Dados publicados restaurados.';
  }

  function previewCms() {
    try { localStorage.setItem('igor-cms-draft', JSON.stringify(cfg)); } catch (e) { /* ignore */ }
    window.open('index.html?cmsPreview=1', '_blank', 'noopener');
  }

  function wireCmsTotal() {
    document.addEventListener('click', function (event) {
      var setT = event.target.closest('[data-cms-set-text]'); var resT = event.target.closest('[data-cms-restore-text]');
      var setI = event.target.closest('[data-cms-set-image]'); var resI = event.target.closest('[data-cms-restore-image]'); var remI = event.target.closest('[data-cms-remove-image]');
      var resV = event.target.closest('[data-cms-restore-version]');
      if (setT) { var key = setT.getAttribute('data-cms-set-text'); var input = document.querySelector('[data-cms-text-value="' + key + '"]'); setCmsText(key, input ? input.value : ''); event.preventDefault(); }
      if (resT) { restoreCmsText(resT.getAttribute('data-cms-restore-text')); event.preventDefault(); }
      if (setI) { var ikey = setI.getAttribute('data-cms-set-image'); var src = document.querySelector('[data-cms-image-src="' + ikey + '"]'); var alt = document.querySelector('[data-cms-image-alt="' + ikey + '"]'); setCmsImage(ikey, src ? src.value : '', alt ? alt.value : ''); event.preventDefault(); }
      if (resI) { restoreCmsImage(resI.getAttribute('data-cms-restore-image')); event.preventDefault(); }
      if (remI) { removeCmsImage(remI.getAttribute('data-cms-remove-image')); event.preventDefault(); }
      if (resV) { if (typeof window.restoreCmsVersion === 'function') window.restoreCmsVersion(resV.getAttribute('data-cms-restore-version')); renderCmsInventory(); event.preventDefault(); }
    });
    var saveDraft = $('cmsSaveDraft'); if (saveDraft) saveDraft.addEventListener('click', saveCmsDraft);
    var publish = $('cmsPublish'); if (publish) publish.addEventListener('click', function () { var s = $('save'); if (s) s.click(); });
    var preview = $('cmsPreview'); if (preview) preview.addEventListener('click', previewCms);
    var cancel = $('cmsCancel'); if (cancel) cancel.addEventListener('click', cancelCms);
    var undo = $('cmsUndo'); if (undo) undo.addEventListener('click', undoCms);
    document.addEventListener('igor:saved', renderCmsInventory); document.addEventListener('igor:cms-restored', renderCmsInventory); document.addEventListener('igor:cms-cancelled', renderCmsInventory);
    document.addEventListener('igor:saved', function () { cmsDirty = false; var node = $('cmsDirty'); if (node) node.textContent = 'Salvo no Supabase.'; });
    window.addEventListener('beforeunload', function (e) { if (!cmsDirty) return; e.preventDefault(); e.returnValue = ''; });
  }

  function refreshAll() {
    refreshStats();
    refreshServicesPreview();
    refreshGallery();
    refreshPanoPreview();
    refreshBrandPreviews();
    refreshColors();
    refreshContactLinks();
    refreshEmptyStates();
    renderSiteMap();
    renderLogoPlacementsAdmin(getCfg('logoPlacements'));
    renderCmsInventory();
    injectWhereButtons();
  }

  function resetColors() {
    var blue = $('fBlue');
    var yellow = $('fYellow');
    if (blue) blue.value = '#0b2035';
    if (yellow) yellow.value = '#f2a51a';
    refreshColors();
    setMessage('Cores padrão da marca restauradas no formulário. Clique em Salvar alterações para publicar.', 'neutral');
  }

  function exportBackup() {
    var snapshot;
    try {
      snapshot = JSON.parse(JSON.stringify(typeof cfg !== 'undefined' && cfg ? cfg : {}));
    } catch (e) {
      setMessage('Não foi possível montar o backup da configuração.', 'error');
      return;
    }

    var payload = {
      app: 'Igor Auto Elétrica CMS',
      version: 1,
      exportedAt: new Date().toISOString(),
      updatedAt: (window.siteMeta && window.siteMeta.updatedAt) || '',
      config: snapshot
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    var now = new Date();
    var stamp = now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');
    link.href = url;
    link.download = 'igor-auto-config-' + stamp + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

    var info = $('exportInfo');
    if (info) {
      info.textContent = 'Backup gerado em ' + new Date().toLocaleString('pt-BR') +
        '. Inclui ' + (snapshot.gallery ? snapshot.gallery.length : 0) + ' foto(s) da galeria e ' +
        (snapshot.team ? snapshot.team.length : 0) + ' profissional(is).';
    }
    setMessage('Backup da configuração gerado. O download foi iniciado pelo navegador.', 'success');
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

    var serviceList = currentServices();
    for (var s = 0; s < serviceList.length; s += 1) {
      if (!serviceList[s].name) {
        return fail('O serviço ' + (s + 1) + ' está sem título.', null);
      }
    }

    var lpRows = qsa('#logoPlacementsAdmin .lp-row');
    for (var lp = 0; lp < lpRows.length; lp += 1) {
      var row = lpRows[lp];
      var lpImage = row.querySelector('.lp-image').value.trim();
      var lpFile = row.querySelector('.lp-image-file').files && row.querySelector('.lp-image-file').files[0];
      if (!lpImage && !lpFile) return fail('Logotipo ' + (lp + 1) + ': envie uma imagem PNG/WebP ou remova a posição.', null);
      if (row.querySelector('.lp-position').value === 'custom') {
        var customTarget = row.querySelector('.lp-custom-target').value.trim();
        var targetExists = false;
        try { targetExists = !!(typeof logoTarget === 'function' && logoTarget({ position: 'custom', customTarget: customTarget })); } catch (e) { targetExists = false; }
        if (!targetExists) return fail('Seção personalizada inexistente: informe um ID ou data-section real.', null);
      }
    }

    var fileInputs = ['fLogo', 'fHeaderLogo', 'fBanner', 'fPano', 'fGallery'];
    for (var f = 0; f < fileInputs.length; f += 1) {
      var input = $(fileInputs[f]);
      var files = input && input.files ? Array.prototype.slice.call(input.files) : [];
      for (var g = 0; g < files.length; g += 1) {
        var fileError = fileValidationError(fileInputs[f], files[g]);
        if (fileError) return fail(fileError, fileInputs[f]);
      }
    }

    var rowFileInputs = qsa('.tm-photo-file, .pt-logo-file, .svc-photo-file, .svc-detail-file, .lp-image-file');
    for (var r = 0; r < rowFileInputs.length; r += 1) {
      var rowFiles = rowFileInputs[r].files ? Array.prototype.slice.call(rowFileInputs[r].files) : [];
      for (var k = 0; k < rowFiles.length; k += 1) {
        var rowError = fileValidationError('row', rowFiles[k]);
        if (rowError) return fail(rowError, null);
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
      var remove = event.target && event.target.closest ? event.target.closest('.tm-remove, .pt-remove, .hs-remove, .svc-remove, .lp-remove') : null;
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
      sizeInfoFor(input).textContent = (file.name || 'imagem') + ': ' + imageSizeLabel(dimensions) + ' · ' + formatBytes(file.size);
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
    ['fLogo', 'fHeaderLogo', 'fBanner', 'fPano', 'fGallery'].forEach(function (id) {
      var input = $(id);
      if (!input) return;
      input.addEventListener('change', function () {
        var files = Array.prototype.slice.call(input.files || []);
        if (!files.length) {
          if (id === 'fPano') refreshPanoPreview();
          if (id === 'fLogo' || id === 'fBanner') refreshBrandPreviews();
          return;
        }

        for (var i = 0; i < files.length; i += 1) {
          var error = fileValidationError(id, files[i]);
          if (error) {
            input.value = '';
            setMessage(error, 'error');
            if (id === 'fPano') refreshPanoPreview();
            if (id === 'fLogo' || id === 'fBanner') refreshBrandPreviews();
            return;
          }
        }

        if (id === 'fLogo' || id === 'fBanner') refreshBrandPreviews();
        if (id === 'fPano') { handlePanoSelection(input); return; }
        if (id === 'fGallery') {
          setMessage(files.length + ' foto(s) selecionada(s). Elas serão somadas às existentes ao salvar.', 'neutral');
        } else {
          setMessage('Imagem selecionada. Ela será enviada ao salvar as alterações.', 'neutral');
        }
      });
    });

    ['teamAdmin', 'partnersAdmin', 'servicesAdmin', 'logoPlacementsAdmin'].forEach(function (hostId) {
      var host = $(hostId);
      if (!host) return;
      host.addEventListener('change', function (event) {
        var input = event.target;
        if (!input || !input.matches || !input.matches('.tm-photo-file, .pt-logo-file, .svc-photo-file, .svc-detail-file, .lp-image-file')) return;
        var file = input.files && input.files[0];
        if (!file) return;
        var error = fileValidationError('row', file);
        if (error) {
          input.value = '';
          setMessage(error, 'error');
          return;
        }
        setMessage('Imagem selecionada. Ela será enviada ao salvar as alterações.', 'neutral');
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

    document.addEventListener('change', function (event) {
      var input = event.target;
      if (!input || !input.matches || !input.matches('input[type="file"]')) return;
      if (!panel.contains(input)) return;
      showImageDimensions(input);
    }, true);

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

    var whereClose = $('whereClose');
    if (whereClose) whereClose.addEventListener('click', function () { var card = $('whereCard'); if (card && card.close) card.close(); });

    var closeButton = $('close');
    if (closeButton) {
      closeButton.addEventListener('click', function () {
        document.body.classList.remove('adm-open');
        closeDrawer();
      });
    }

    var services = $('fSvc');
    if (services) services.addEventListener('input', function () { refreshServicesPreview(); refreshStats(); });
    ['fPhone', 'fAdrMap', 'fReviews'].forEach(function (id) {
      var field = $(id);
      if (field) field.addEventListener('input', refreshContactLinks);
    });
    ['fBlue', 'fYellow'].forEach(function (id) {
      var field = $(id);
      if (field) field.addEventListener('input', refreshColors);
    });

    var resetButton = $('colorsReset');
    if (resetButton) resetButton.addEventListener('click', resetColors);
    var exportButton = $('exportConfig');
    if (exportButton) exportButton.addEventListener('click', exportBackup);
    var noBanner = $('fNoBanner');
    if (noBanner) noBanner.addEventListener('change', refreshBrandPreviews);

    wireLogoPlacementsAdmin();
    wireCmsTotal();
    var logoAdd = $('logoPlacementAdd');
    if (logoAdd) logoAdd.addEventListener('click', function () {
      var host = $('logoPlacementsAdmin'); if (!host || typeof renderLogoPlacementsAdmin !== 'function') return;
      pushLogoUndo();
      var current = typeof collectLogoPlacements === 'function' ? collectLogoPlacements() : [];
      current.push({
        id: 'lp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        image: '', alt: 'Logotipo', position: 'cabecalho', customTarget: '',
        size: 100, maxWidth: 240, maxHeight: 120, alignX: 'center', alignY: 'middle',
        offsetX: 0, offsetY: 0, margin: 8, spacing: 8, showDesktop: true, showMobile: true, active: true
      });
      renderLogoPlacementsAdmin(current);
      refreshLogoPreviews();
    });
    var logosUndo = $('logosUndo');
    if (logosUndo) logosUndo.addEventListener('click', undoLogoPlacements);

    document.addEventListener('igor:saved', function () {
      refreshAll();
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
