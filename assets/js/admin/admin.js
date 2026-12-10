/* Igor Auto Elétrica — CMS administrativo simples, persistido no Supabase. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://zitqgkmrndmivgkmzuvq.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_PIZUvRRpR8JzfVfFIngvHg_SPDfmZBh';
  const CONFIG_TABLE = 'site_config';
  const CONFIG_ID = 'main';
  const STORAGE_BUCKET = 'site-assets';
  const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
  const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
  const MIME_BY_EXTENSION = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };

  const SECTION_META = {
    overview: { title: 'Visão geral', subtitle: 'Atalhos e estado da conexão.', icon: 'layout-dashboard' },
    gallery: { title: 'Galeria', subtitle: 'Adicione, edite e remova imagens do site.', icon: 'images' },
    services: { title: 'Serviços', subtitle: 'Organize os serviços exibidos publicamente.', icon: 'wrench' },
    team: { title: 'Equipe', subtitle: 'Cadastre os profissionais da oficina.', icon: 'users' },
    reviews: { title: 'Avaliações', subtitle: 'Gerencie avaliações reais e publicação.', icon: 'star' },
    partners: { title: 'Parceiros', subtitle: 'Logotipos, links, ordem e status.', icon: 'handshake' },
    siteContent: { title: 'CONTEÚDO DO SITE', subtitle: 'Encontre e edite textos e imagens por página e seção.', icon: 'file-text' },
    settings: { title: 'Configurações', subtitle: 'Identidade, estrutura, navegação e contato.', icon: 'settings' }
  };

  const ENTITY = {
    gallery: { key: 'gallery', listTitle: 'Catálogo de imagens', addLabel: 'Adicionar imagem', empty: 'Nenhuma imagem publicada ainda.', kind: 'gallery', singular: 'imagem' },
    services: { key: 'services', listTitle: 'Serviços cadastrados', addLabel: 'Novo serviço', empty: 'Nenhum serviço cadastrado ainda.', kind: 'service', singular: 'serviço' },
    team: { key: 'team', listTitle: 'Integrantes da equipe', addLabel: 'Adicionar integrante', empty: 'Nenhum integrante cadastrado ainda.', kind: 'team', singular: 'integrante' },
    reviews: { key: 'reviews', listTitle: 'Avaliações cadastradas', addLabel: 'Adicionar avaliação', empty: 'Nenhuma avaliação cadastrada.', kind: 'review', singular: 'avaliação' },
    partners: { key: 'partners', listTitle: 'Parceiros', addLabel: 'Adicionar parceiro', empty: 'Nenhum parceiro cadastrado ainda.', kind: 'partner', singular: 'parceiro' }
  };

  const SITE_PAGES = [
    { page: 'index.html', label: 'Página inicial' },
    { page: 'servicos.html', label: 'Serviços' },
    { page: 'galeria.html', label: 'Galeria' },
    { page: 'equipe.html', label: 'Equipe' },
    { page: 'avaliacoes.html', label: 'Avaliações' },
    { page: 'localizacao.html', label: 'Localização' },
    { page: 'contato.html', label: 'Contato' },
    { page: 'tour360.html', label: 'Tour 360°' }
  ];

  const SECTION_DEFINITIONS = [
    { key: 'hero', label: 'Abertura / banner' },
    { key: 'intro', label: 'Sobre a oficina' },
    { key: 'services', label: 'Serviços' },
    { key: 'story', label: 'Processo' },
    { key: 'space', label: 'Nosso espaço' },
    { key: 'tour360', label: 'Visita 360°' },
    { key: 'reviews', label: 'Avaliações' },
    { key: 'location', label: 'Localização' },
    { key: 'team', label: 'Equipe' },
    { key: 'partners', label: 'Parceiros' },
    { key: 'cta', label: 'Chamada final' }
  ];

  let sb = null;
  let currentConfig = {};
  let adminAuthorized = false;
  let activeSection = 'overview';
  let connectionState = 'checking';
  let connectionMessage = 'Verificando conexão com o Supabase…';
  let toastTimer = null;
  let saving = false;
  let siteContentMode = 'texts';
  let siteContentPage = 'all';
  let siteContentSection = 'all';
  let siteContentSearch = '';
  let siteContentItems = [];
  let siteContentLoading = false;
  let siteContentError = '';

  const $ = id => document.getElementById(id);
  const clone = value => {
    if (value == null) return value;
    try { return JSON.parse(JSON.stringify(value)); } catch { return value; }
  };
  const asObject = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const asArray = value => Array.isArray(value) ? value : [];
  const text = value => value == null ? '' : String(value);
  const numberOr = (value, fallback = 0) => { const n = Number(value); return Number.isFinite(n) ? n : fallback; };
  const randomId = () => window.crypto?.randomUUID ? window.crypto.randomUUID() : 'item-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);

  function escapeHtml(value) {
    return text(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function notify(message, type = 'success') {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.toggle('is-error', type === 'error');
    toast.classList.toggle('is-success', type === 'success');
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, type === 'error' ? 6500 : 3800);
  }

  function errorMessage(error, fallback = 'Não foi possível concluir. Tente novamente.') {
    return error?.message || error?.error_description || error?.details || fallback;
  }

  // Opt-in diagnostics. No credentials, session data or private keys are logged.
  function cmsDebug(stage, key = '', url = '', details = {}) {
    if (!window.IGOR_CMS_DEBUG) return;
    console.info('[CMS image]', { stage, key, url, ...details });
  }

  function renderIcons() {
    try { window.lucide?.createIcons(); } catch { /* icons are progressive enhancement */ }
  }

  function field(name, label, value = '', type = 'text', options = {}) {
    const required = options.required ? ' required' : '';
    const placeholder = options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : '';
    const extra = options.extra || '';
    const id = 'f_' + name;
    return `<div class="field${options.wide ? ' field-wide' : ''}"><label for="${id}">${escapeHtml(label)}${options.required ? ' <span class="required" aria-hidden="true">*</span>' : ''}</label><input id="${id}" name="${name}" type="${type}" value="${escapeHtml(value)}"${required}${placeholder}${extra}><p class="field-error" data-error-for="${name}" hidden></p>${options.hint ? `<small class="field-hint">${escapeHtml(options.hint)}</small>` : ''}</div>`;
  }

  function textarea(name, label, value = '', options = {}) {
    const required = options.required ? ' required' : '';
    const id = 'f_' + name;
    return `<div class="field"><label for="${id}">${escapeHtml(label)}</label><textarea id="${id}" name="${name}" rows="${options.rows || 3}"${required}${options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : ''}>${escapeHtml(value)}</textarea><p class="field-error" data-error-for="${name}" hidden></p></div>`;
  }

  function checkbox(name, label, checked = false, options = {}) {
    const id = 'f_' + name;
    return `<label class="checkbox" for="${id}"><input id="${id}" name="${name}" type="checkbox"${checked ? ' checked' : ''}>${options.plain ? '' : '<span>'}${escapeHtml(label)}${options.plain ? '' : '</span>'}</label>`;
  }

  function renderUploadField({ fileName, hiddenName, label, value = '', previewValue = '', kind = 'files', hint = '', logo = false }) {
    const fileId = 'f_' + fileName;
    const hiddenId = 'f_' + hiddenName;
    const previewId = hiddenId + '_preview';
    const placeholderId = hiddenId + '_placeholder';
    cmsDebug('renderUploadField', hiddenName, previewValue || value, { originalValue: value });
    return `<div class="upload-field field"><label for="${fileId}">${escapeHtml(label)}</label>
      <input id="${hiddenId}" name="${hiddenName}" type="hidden" value="${escapeHtml(value)}">
      <div class="upload-preview${logo ? ' logo-upload' : ''}">
        <img id="${previewId}" alt="Prévia da imagem"${previewValue ? ` src="${escapeHtml(previewValue)}"` : ' hidden'}>
        <span id="${placeholderId}" class="upload-placeholder"${previewValue ? ' hidden' : ''}><i data-lucide="image" aria-hidden="true"></i><span>Nenhuma imagem selecionada</span></span>
      </div>
      <div class="upload-actions">
        <input id="${fileId}" name="${fileName}" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif">
        <button type="button" class="btn btn-ghost btn-sm" data-clear-image="${hiddenName}"${value ? '' : ' disabled'}>Remover imagem</button>
      </div>
      <small class="field-hint">${escapeHtml(hint || 'JPG, PNG, WebP, GIF ou AVIF · até 25 MB.')}</small>
      <p class="field-error" data-error-for="${fileName}" hidden></p>
    </div>`;
  }

  function revokePreview(preview) {
    if (!preview) return;
    const src = preview.getAttribute('src') || '';
    if (src.startsWith('blob:')) { try { URL.revokeObjectURL(src); } catch { /* noop */ } }
  }

  function setPreview(root, hiddenName, url, clearButton = null) {
    const hidden = root.querySelector(`[name="${hiddenName}"]`);
    const preview = $('f_' + hiddenName + '_preview') || root.querySelector('[id$="_preview"]');
    const placeholder = $('f_' + hiddenName + '_placeholder') || root.querySelector('[id$="_placeholder"]');
    // Select the preview belonging to this field, never another upload in the form.
    const fieldRoot = hidden?.closest('.upload-field');
    const fieldPreview = fieldRoot?.querySelector('img');
    const fieldPlaceholder = fieldRoot?.querySelector('.upload-placeholder');
    const targetPreview = fieldPreview || preview;
    const targetPlaceholder = fieldPlaceholder || placeholder;
    if (targetPreview) {
      revokePreview(targetPreview);
      if (url) { targetPreview.src = url; targetPreview.hidden = false; }
      else { targetPreview.removeAttribute('src'); targetPreview.hidden = true; }
    }
    if (targetPlaceholder) targetPlaceholder.hidden = !!url;
    cmsDebug('preview', root.closest?.('form')?.dataset.key || hiddenName, url);
    const button = clearButton || fieldRoot?.querySelector(`[data-clear-image="${hiddenName}"]`);
    if (button) button.disabled = !url;
  }

  function validateImageFile(file) {
    if (!file) return;
    if (!file.size) throw new Error('O arquivo selecionado está vazio.');
    if (file.size > MAX_IMAGE_BYTES) throw new Error('A imagem ultrapassa o limite de 25 MB. Escolha um arquivo menor.');
    const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!IMAGE_EXTENSIONS.includes(ext)) throw new Error('Formato não suportado. Envie JPG, PNG, WebP, GIF ou AVIF.');
    if (file.type && !file.type.startsWith('image/')) throw new Error('O arquivo selecionado não é uma imagem válida.');
  }

  function rootMessage(root, message = '', type = '') {
    const target = root?.querySelector('.form-message');
    if (!target) return;
    target.textContent = message;
    target.classList.toggle('is-error', type === 'error');
    target.classList.toggle('is-success', type === 'success');
  }

  function setupUpload(root, fileName, hiddenName, kind) {
    const fileInput = root.querySelector(`[name="${fileName}"]`);
    if (!fileInput) return;
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        validateImageFile(file);
        rootMessage(root, '');
        const objectUrl = URL.createObjectURL(file);
        const hidden = root.querySelector(`[name="${hiddenName}"]`);
        const currentValue = hidden?.value || '';
        // Keep the existing URL until a replacement has actually been uploaded; local preview is only visual.
        setPreview(root, hiddenName, objectUrl);
        if (hidden) hidden.dataset.previousUrl = currentValue;
        fileInput._previewObjectUrl = objectUrl;
      } catch (error) {
        fileInput.value = '';
        rootMessage(root, errorMessage(error), 'error');
      }
    });
    root.querySelector(`[data-clear-image="${hiddenName}"]`)?.addEventListener('click', () => {
      const hidden = root.querySelector(`[name="${hiddenName}"]`);
      if (hidden) hidden.value = '';
      fileInput.value = '';
      setPreview(root, hiddenName, '');
      rootMessage(root, '');
    });
    // Kind is retained for call sites and documents the Storage folder used on submit.
    fileInput.dataset.uploadKind = kind;
  }

  async function uploadImage(file, kind = 'files') {
    if (!sb) throw new Error('Supabase não carregou. Verifique a conexão.');
    if (!adminAuthorized) throw new Error('Sessão de administrador não autorizada.');
    validateImageFile(file);

    const { data: sessionData } = await sb.auth.getSession();
    if (!sessionData?.session) throw new Error('Sessão expirada. Entre novamente.');
    const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const folder = String(kind || 'files').replace(/[^a-z0-9-]/gi, '') || 'files';
    const path = `${folder}/${Date.now()}-${randomId()}.${ext}`;
    const { error } = await sb.storage.from(STORAGE_BUCKET).upload(path, file, {
      upsert: false,
      contentType: file.type || MIME_BY_EXTENSION[ext] || 'application/octet-stream',
      cacheControl: '3600'
    });
    if (error) throw new Error('Falha no upload: ' + errorMessage(error));
    const { data } = sb.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    const publicUrl = data?.publicUrl;
    if (!publicUrl) throw new Error('O upload terminou, mas não foi possível obter a URL pública.');
    return publicUrl;
  }

  async function readImageValue(form, fileName, hiddenName, kind) {
    const hidden = form.querySelector(`[name="${hiddenName}"]`);
    let value = text(hidden?.value).trim();
    const file = form.querySelector(`[name="${fileName}"]`)?.files?.[0];
    if (file) value = await uploadImage(file, kind);
    return value;
  }

  function readList(key) {
    return asArray(currentConfig[key]).filter(Boolean);
  }

  async function fetchFullConfig() {
    if (!sb) throw new Error('Supabase não carregou.');
    const { data, error } = await sb.from(CONFIG_TABLE).select('config,updated_at').eq('id', CONFIG_ID).maybeSingle();
    if (error) throw error;
    if (!data?.config) return {};
    if (typeof data.config === 'string') { try { return JSON.parse(data.config); } catch { return {}; } }
    return asObject(data.config);
  }

  async function persistConfig(mutator) {
    if (!sb || !adminAuthorized) throw new Error('Sessão de administrador não autorizada.');
    const { data: sessionData } = await sb.auth.getSession();
    if (!sessionData?.session || sessionData.session.user?.app_metadata?.role !== 'admin') throw new Error('Sessão expirada ou sem permissão de administrador. Entre novamente.');

    // Always re-read the complete JSON document before replacing it. Never overwrite
    // Supabase with a stale/partial in-memory snapshot if this read fails.
    const latest = await fetchFullConfig();
    const next = clone(latest && typeof latest === 'object' ? latest : {}) || {};
    await mutator(next);
    const payload = { id: CONFIG_ID, config: next, updated_at: new Date().toISOString() };
    const { error } = await sb.from(CONFIG_TABLE).upsert(payload, { onConflict: 'id' });
    if (error) throw new Error('Erro ao salvar configuração no Supabase: ' + errorMessage(error));
    let verified;
    try { verified = await fetchFullConfig(); }
    catch (readError) { throw new Error('A gravação foi enviada, mas não foi possível confirmar a gravação: ' + errorMessage(readError)); }
    const stable = value => Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === 'object'
        ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]))
        : value;
    if (JSON.stringify(stable(verified)) !== JSON.stringify(stable(next))) throw new Error('O Supabase não confirmou todos os dados salvos. A alteração não foi considerada concluída.');
    currentConfig = verified;
    return verified;
  }

  function itemObject(item) { return item && typeof item === 'object' && !Array.isArray(item) ? item : {}; }
  function itemName(item, fallback = '') {
    const source = typeof item === 'string' ? { name: item } : itemObject(item);
    return text(source.name || source.nome || source.title || source.alt || source.description || fallback).trim();
  }
  function itemImage(item, key) {
    const source = itemObject(item);
    if (key === 'gallery') return typeof item === 'string' ? item : text(source.url || source.src || source.image || '').trim();
    if (key === 'services') return text(source.image || source.coverImage || source.img || '').trim();
    if (key === 'team') return text(source.photo || source.foto || source.image || '').trim();
    if (key === 'reviews') return text(source.image || source.photo || '').trim();
    if (key === 'partners') return text(source.logo || source.image || '').trim();
    return '';
  }
  function itemDescription(item) {
    if (typeof item === 'string') return '';
    const source = itemObject(item);
    return text(source.description || source.descricao || source.bio || source.biografia || source.alt || source.text || source.texto || '').trim();
  }
  function itemOrder(item, fallback) { return numberOr(itemObject(item).order ?? itemObject(item).ordenacao, fallback); }
  function itemActive(item) { const source = itemObject(item); return source.active !== false && source.ativo !== false && source.published !== false; }
  function sortedItems(key) {
    return readList(key).map((item, originalIndex) => ({ item, originalIndex, order: itemOrder(item, originalIndex + 1) })).sort((a, b) => a.order - b.order || a.originalIndex - b.originalIndex);
  }
  function orderForNewItem(key) { return readList(key).reduce((max, item, index) => Math.max(max, itemOrder(item, index + 1)), 0) + 1; }
  function normalizeOrders(list) {
    list.sort((a, b) => numberOr(itemObject(a).order, 9999) - numberOr(itemObject(b).order, 9999));
    list.forEach((item, index) => { if (item && typeof item === 'object' && !Array.isArray(item)) item.order = index + 1; });
  }

  function statusBadge(item) {
    const active = itemActive(item);
    return `<span class="status${active ? '' : ' is-disabled'}">${active ? 'Publicado' : 'Desativado'}</span>`;
  }

  function imageOrPlaceholder(url, logo = false, icon = 'image') {
    return url
      ? `<img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async"${logo ? ' class="logo-image"' : ''}>`
      : `<i data-lucide="${icon}" aria-hidden="true"></i>`;
  }

  function renderCatalog(section) {
    const meta = ENTITY[section];
    const items = sortedItems(meta.key);
    const addButton = `<button class="btn btn-primary" type="button" data-action="add"><i data-lucide="plus" aria-hidden="true"></i>${escapeHtml(meta.addLabel)}</button>`;
    let list = `<div class="cards-grid" id="entityGrid">`;
    if (!items.length) list += `<div class="empty-state">${escapeHtml(meta.empty)}</div>`;
    items.forEach(({ item, originalIndex, order }) => {
      const source = itemObject(item);
      const name = itemName(item, section === 'gallery' ? 'Imagem sem nome' : 'Sem nome');
      const description = section === 'services'
        ? text(source.description).trim()
        : section === 'team'
          ? text(source.role || source.cargo || source.bio || source.biografia).trim()
          : section === 'reviews'
            ? text(source.text || source.texto).trim()
            : section === 'partners'
              ? text(source.url || source.link).trim()
              : itemDescription(item);
      const image = itemImage(item, meta.key);
      const card = `
        <article class="card">
          <div class="card-media">${imageOrPlaceholder(image, section === 'partners', section === 'gallery' ? 'image' : 'image')}</div>
          <div class="card-body">
            <h3>${escapeHtml(name)}</h3>
            <p>${escapeHtml(description || (section === 'gallery' ? 'Sem descrição.' : section === 'team' ? 'Sem cargo ou biografia.' : section === 'partners' ? 'Sem link.' : 'Sem descrição.'))}</p>
            <div class="card-meta"><span class="order-label">Ordem ${numberOr(order, originalIndex + 1)}</span>${statusBadge(item)}</div>
            <div class="card-actions">
              <button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-index="${originalIndex}"><i data-lucide="pencil" aria-hidden="true"></i>Editar</button>
              <button class="btn btn-danger-soft btn-sm" type="button" data-action="delete" data-index="${originalIndex}"><i data-lucide="trash-2" aria-hidden="true"></i>Excluir</button>
            </div>
          </div>
        </article>`;
      list += card;
    });
    list += `</div>`;
    return page(section, list, addButton);
  }

  function renderReviews() {
    const items = sortedItems('reviews');
    const add = `<button class="btn btn-primary" type="button" data-action="add"><i data-lucide="plus" aria-hidden="true"></i>Adicionar avaliação</button>`;
    let list = `<div class="review-list" id="entityGrid">`;
    if (!items.length) list += `<div class="empty-state">Nenhuma avaliação cadastrada.</div>`;
    items.forEach(({ item, originalIndex }) => {
      const source = itemObject(item);
      const name = text(source.name || source.nome || 'Avaliação').trim();
      const body = text(source.text || source.texto).trim();
      const rating = Math.max(0, Math.min(5, numberOr(source.rating ?? source.nota, 0)));
      const image = itemImage(item, 'reviews');
      list += `<article class="review-card${image ? '' : ' review-card--no-image'}">
        ${image ? `<div class="review-card-media"><img src="${escapeHtml(image)}" alt="" loading="lazy" decoding="async"></div>` : ''}
        <div class="review-card-copy"><h3>${escapeHtml(name)}</h3><p class="review-rating">Nota ${escapeHtml(rating)} de 5</p><p class="review-text">${escapeHtml(body || 'Sem texto.')}</p>${statusBadge(item)}</div>
        <div class="review-actions"><button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-index="${originalIndex}">Editar</button><button class="btn btn-danger-soft btn-sm" type="button" data-action="delete" data-index="${originalIndex}">Excluir</button></div>
      </article>`;
    });
    list += `</div>`;
    return page('reviews', list, add);
  }

  function page(section, body, actions = '') {
    const meta = SECTION_META[section];
    return `<section class="page-section" data-section-page="${section}"><div class="page-header"><div><p class="eyebrow">${escapeHtml(meta.title)}</p><h2>${escapeHtml(meta.title)}</h2><p>${escapeHtml(meta.subtitle)}</p></div><div class="page-actions">${actions}</div></div>${body}</section>`;
  }

  function renderOverview() {
    const company = text(currentConfig.name || 'Igor Auto Elétrica').trim();
    const logo = text(currentConfig.headerLogo || currentConfig.logo).trim();
    const shortcuts = ['gallery', 'services', 'team', 'reviews', 'partners', 'settings'];
    const connectionIcon = connectionState === 'connected' ? 'circle-check' : connectionState === 'error' ? 'circle-alert' : 'loader-circle';
    const connectionTitle = connectionState === 'connected' ? 'Conectado ao Supabase' : connectionState === 'error' ? 'Sem conexão com o Supabase' : 'Verificando conexão…';
    const shortcutButtons = shortcuts.map(section => `<button class="shortcut" type="button" data-goto="${section}"><i data-lucide="${SECTION_META[section].icon}" aria-hidden="true"></i><span><strong>${escapeHtml(SECTION_META[section].title)}</strong><span>${escapeHtml(section === 'settings' ? 'Identidade, seções e contato' : 'Abrir e administrar')}</span></span></button>`).join('');
    return `<section class="page-section">
      <div class="page-header"><div><p class="eyebrow">Painel administrativo</p><h2>Visão geral</h2><p>Edite o conteúdo do site sem precisar de conhecimentos técnicos.</p></div><div class="page-actions"><a class="btn btn-primary" href="index.html" target="_blank" rel="noopener"><i data-lucide="external-link" aria-hidden="true"></i>Ver site</a></div></div>
      <div class="overview-grid">
        <div class="overview-panel company-card"><span class="company-symbol">${logo ? `<img src="${escapeHtml(logo)}" alt="">` : '<i data-lucide="zap" aria-hidden="true"></i>'}</span><div class="company-copy"><p class="eyebrow">Empresa</p><h2>${escapeHtml(company)}</h2><p>Conteúdo público administrado pelo Supabase.</p></div></div>
        <div id="overviewConnection" class="overview-panel connection-panel ${connectionState === 'connected' ? 'is-connected' : connectionState === 'error' ? 'is-error' : ''}"><i data-lucide="${connectionIcon}" aria-hidden="true"></i><div><strong>${escapeHtml(connectionTitle)}</strong><p id="overviewConnectionMessage">${escapeHtml(connectionMessage)}</p></div></div>
      </div>
      <h3 class="section-title">Atalhos principais</h3><div class="shortcuts">${shortcutButtons}</div>
    </section>`;
  }

  function setConnection(state, message) {
    connectionState = state;
    connectionMessage = message;
    if (activeSection !== 'overview') return;
    const panel = $('overviewConnection');
    if (!panel) return;
    panel.classList.toggle('is-connected', state === 'connected');
    panel.classList.toggle('is-error', state === 'error');
    panel.querySelector('strong').textContent = state === 'connected' ? 'Conectado ao Supabase' : state === 'error' ? 'Sem conexão com o Supabase' : 'Verificando conexão…';
    const messageTarget = panel.querySelector('#overviewConnectionMessage') || panel.querySelector('p');
    if (messageTarget) messageTarget.textContent = message;
    const icon = panel.querySelector('svg,i');
    if (icon) { const replacement = document.createElement('i'); replacement.dataset.lucide = state === 'connected' ? 'circle-check' : state === 'error' ? 'circle-alert' : 'loader-circle'; replacement.setAttribute('aria-hidden', 'true'); icon.replaceWith(replacement); renderIcons(); }
  }

  async function checkConnection() {
    if (!sb) { setConnection('error', 'Biblioteca Supabase não carregou.'); return; }
    setConnection('checking', 'Verificando conexão…');
    try {
      const { error } = await sb.from(CONFIG_TABLE).select('id').eq('id', CONFIG_ID).limit(1);
      if (error) throw error;
      setConnection('connected', 'Conexão ativa. Sessão administrativa verificada.');
    } catch (error) { setConnection('error', errorMessage(error, 'Não foi possível verificar o Supabase.')); }
  }

  function normalizeColor(value, fallback) {
    const raw = text(value).trim();
    return /^#[0-9a-f]{6}$/i.test(raw) ? raw : fallback;
  }

  function renderNavigationRows(items) {
    const container = $('navigationRows');
    if (!container) return;
    container.innerHTML = items.map((item, index) => `<div class="nav-row" data-nav-index="${index}">
      <div class="field"><label>Texto do link</label><input name="navLabel" required value="${escapeHtml(item.label || item.name || item.text || '')}" placeholder="Ex.: Serviços"></div>
      <div class="field"><label>Endereço</label><input name="navHref" required value="${escapeHtml(item.href || item.url || '')}" placeholder="servicos.html"></div>
      <div class="field"><label>Ordem</label><input name="navOrder" type="number" min="1" step="1" value="${numberOr(item.order, index + 1)}"></div>
      <button type="button" class="btn btn-danger-soft btn-sm nav-row-remove">Excluir</button>
      <div class="nav-options"><label class="checkbox"><input name="navVisible" type="checkbox"${item.visible === false ? '' : ' checked'}><span>Visível</span></label><label class="checkbox"><input name="navTarget" type="checkbox"${item.target === '_blank' || item.target === true ? ' checked' : ''}><span>Abrir em nova aba</span></label></div>
      <input name="navId" type="hidden" value="${escapeHtml(item.id || randomId())}">
    </div>`).join('');
    container.querySelectorAll('.nav-row-remove').forEach(button => button.addEventListener('click', () => {
      button.closest('.nav-row')?.remove();
    }));
    renderIcons();
  }

  function renderUploadForSettings(name, label, value, kind, options = {}) {
    return renderUploadField({ fileName: name + 'File', hiddenName: name, label, value, previewValue: options.previewValue ?? value, kind, hint: options.hint, logo: options.logo });
  }

  function renderSettings() {
    const current = currentConfig || {};
    const sectionState = asObject(current.sections);
    // renderSection supplies the outer form.
    return `<div class="settings-body">
      <fieldset class="form-section"><legend>Identidade visual</legend>
        <div class="field"><label for="setName">Nome da empresa</label><input id="setName" name="name" value="${escapeHtml(current.name || 'Igor Auto Elétrica')}" required></div>
        ${renderUploadForSettings('logo', 'Logo', text(current.logo), 'logo', { logo: true, hint: 'Imagem com proporção original. JPG, PNG, WebP, GIF ou AVIF · até 25 MB.' })}
        ${renderUploadForSettings('headerLogo', 'Logo do cabeçalho (opcional)', text(current.headerLogo), 'logo-header', { previewValue: current.headerLogo || current.logo, logo: true, hint: 'Se vazio, o cabeçalho usa a logo principal.' })}
        ${renderUploadForSettings('favicon', 'Favicon', text(current.favicon), 'favicon', { logo: true, hint: 'Ícone pequeno exibido na aba do navegador.' })}
        <div class="field-row">
          <div class="field"><label for="setBlue">Cor principal</label><input id="setBlue" name="blue" type="color" value="${normalizeColor(current.blue || current.customTheme?.primary, '#0b2035')}"></div>
          <div class="field"><label for="setYellow">Cor de destaque</label><input id="setYellow" name="yellow" type="color" value="${normalizeColor(current.yellow || current.customTheme?.accent, '#f2a51a')}"></div>
        </div>
      </fieldset>

      <fieldset class="form-section"><legend>Estrutura do site</legend>
        <p class="field-hint">Escolha quais seções reais aparecem na página inicial. Conteúdo e páginas públicas permanecem preservados.</p>
        <div class="field-row">
          ${SECTION_DEFINITIONS.map(section => checkbox('section_' + section.key, section.label, sectionState[section.key] !== false)).join('')}
        </div>
      </fieldset>

      <fieldset class="form-section"><legend>Cabeçalho e navegação</legend>
        <div class="field-row">
          <div class="field"><label for="setHeaderButtonText">Texto do botão</label><input id="setHeaderButtonText" name="headerButtonText" value="${escapeHtml(current.headerButtonText || 'Fale conosco')}" placeholder="Fale conosco"></div>
          <div class="field"><label for="setHeaderButtonLink">Link do botão</label><input id="setHeaderButtonLink" name="headerButtonLink" value="${escapeHtml(current.headerButtonLink || 'contato.html')}" placeholder="contato.html"></div>
        </div>
        ${checkbox('headerButtonVisible', 'Mostrar botão no cabeçalho', current.headerButtonVisible !== false)}
        <div class="field"><label>Links da navegação</label><div id="navigationRows" class="nav-rows"></div></div>
        <button id="navigationAdd" class="btn btn-secondary btn-sm" type="button"><i data-lucide="plus" aria-hidden="true"></i>Adicionar link</button>
      </fieldset>

      <fieldset class="form-section"><legend>Informações de contato</legend>
        <div class="field-row">
          <div class="field"><label for="setPhone">WhatsApp (DDD + número)</label><input id="setPhone" name="phone" type="tel" inputmode="tel" value="${escapeHtml(current.phone || '')}" placeholder="5584981303652"></div>
          <div class="field"><label for="setEmail">E-mail</label><input id="setEmail" name="email" type="email" value="${escapeHtml(current.email || '')}" placeholder="contato@empresa.com.br"></div>
          <div class="field"><label for="setInsta">Instagram (@usuário)</label><input id="setInsta" name="insta" value="${escapeHtml(current.insta || '')}" placeholder="@igor_auto.eletrica"></div>
          <div class="field"><label for="setHours">Horários</label><input id="setHours" name="hours" value="${escapeHtml(current.hours || current.contactHours || '')}" placeholder="Segunda a sexta…"></div>
          <div class="field"><label for="setAddressBrief">Localização curta</label><input id="setAddressBrief" name="addressBrief" value="${escapeHtml(current.addressBrief || '')}"></div>
          <div class="field"><label for="setAddressMap">Busca do mapa</label><input id="setAddressMap" name="addressMap" value="${escapeHtml(current.addressMap || current.mapQuery || '')}"></div>
        </div>
        <div class="field"><label for="setAddress">Endereço</label><textarea id="setAddress" name="address" rows="2">${escapeHtml(current.address || '')}</textarea></div>
        <div class="field"><label for="setFooter">Texto do rodapé</label><textarea id="setFooter" name="footer" rows="2">${escapeHtml(current.footer || current.footerText || '')}</textarea></div>
      </fieldset>
      <p id="settingsMessage" class="form-message" role="alert" aria-live="polite"></p>
    </div>`;
  }

  /* ---------------- Conteúdo do Site: inventário real por página e seção ---------------- */
  function pageLabel(page) { return SITE_PAGES.find(item => item.page === page)?.label || page; }

  function contentType(el) {
    const tag = el.tagName.toLowerCase();
    if (/^h1$/.test(tag)) return 'Título principal';
    if (/^h[2-6]$/.test(tag)) return 'Título';
    if (tag === 'button' || tag === 'a' || el.getAttribute('role') === 'button') return 'Botão / link';
    if (el.classList.contains('kicker')) return 'Chamada / legenda';
    if (tag === 'li') return 'Item de lista';
    if (el.classList.contains('lede')) return 'Frase de destaque';
    return 'Texto / descrição';
  }

  function contentName(el, type = 'text') {
    const explicit = el.dataset.cms || el.dataset.cmsText || el.dataset.cmsImage || el.getAttribute('aria-label') || '';
    if (explicit) return explicit;
    if (el.id) return el.id;
    if (type === 'image') { const alt = (el.getAttribute('alt') || '').trim(); if (alt) return alt; const src = el.getAttribute('src') || ''; return src.split('/').pop() || 'Imagem'; }
    const value = (el.textContent || '').replace(/\s+/g, ' ').trim(); if (value) return value.slice(0, 72);
    return el.tagName.toLowerCase();
  }

  function sectionName(el) {
    const section = el.closest('section,header,footer,nav,main'); if (!section) return 'Conteúdo da página';
    if (section.getAttribute('aria-label')) return section.getAttribute('aria-label');
    if (section.id) return section.id;
    const heading = section.querySelector('h1,h2,h3,h4,h5,h6'); const headingText = (heading?.textContent || '').replace(/\s+/g, ' ').trim();
    if (headingText) return headingText.slice(0, 80);
    if (section.classList.contains('main-header') || section.tagName === 'HEADER') return 'Cabeçalho';
    if (section.tagName === 'FOOTER') return 'Rodapé';
    return section.tagName === 'NAV' ? 'Navegação' : 'Conteúdo da página';
  }

  function contentKey(el, page, type) {
    if (el.dataset.cms) return el.dataset.cms;
    if (type === 'image' && el.dataset.cmsImage) return el.dataset.cmsImage;
    if (type === 'text' && el.dataset.cmsText) return el.dataset.cmsText;
    if (el.dataset.cmsKey) return el.dataset.cmsKey;
    if (el.id) return `${page}#${el.id}`;
    const root = el.ownerDocument?.body || el.ownerDocument?.documentElement; if (!root) return `${page}:${type}:0`;
    const all = [...root.querySelectorAll(type === 'image' ? 'img' : '*')].filter(node => !excludedContent(node)); const index = all.indexOf(el); return `${page}:${type}:${Math.max(0, index)}`;
  }

  function contentPurpose(el, type = 'text') {
    if (type === 'image') {
      if (el.closest('.hero')) return 'Imagem principal / institucional';
      if (el.closest('header')) return 'Logo ou imagem do cabeçalho';
      if (el.closest('footer')) return 'Imagem do rodapé';
      return 'Imagem institucional';
    }
    return contentType(el);
  }

  function excludedContent(el) {
    return !!el.closest('#adminContent,#panel,#login,.admin-shell,.team-card,.team-photo,.team-modal,.review-card,.review-list,.partner-item,.partners-marquee,.gallery-grid,.gallery-item,.service-card,.service-showcase,.service-detail,.service-detail-media,.logo-placement-slot,.brand-mark,.skip-link,.pano-controls,.tour360-popup,.tour360-hotspots,.lightbox');
  }

  async function scanPublicPage(page) {
    const frame = document.createElement('iframe'); frame.hidden = true; frame.setAttribute('aria-hidden', 'true'); frame.style.cssText = 'position:absolute;left:-9999px;top:0;width:1200px;height:900px;border:0;visibility:hidden'; document.body.appendChild(frame);
    try {
      await new Promise(resolve => { frame.onload = resolve; frame.onerror = resolve; frame.src = page; });
      const doc = frame.contentDocument; if (!doc) return [];
      const found = []; const basePage = page.toLowerCase();
      const textSelector = '[data-cms],[data-cms-text],[id],h1,h2,h3,h4,h5,h6,p,li,.kicker,.lede,.link-arrow,.team-summary-link,.team-more,.service-link,.header-cta,.btn,a,button,small,.brand-name b,.brand-name small';
      doc.querySelectorAll(textSelector).forEach(el => {
        if (excludedContent(el)) return; if (['SCRIPT','STYLE','SVG','IMG','INPUT','TEXTAREA','SELECT'].includes(el.tagName)) return;
        const value = (el.textContent || '').replace(/\s+/g, ' ').trim(); if (!value) return;
        // Avoid a parent and its only child both representing the exact same sentence.
        const childDuplicate = [...el.querySelectorAll(textSelector)].some(child => !excludedContent(child) && (child.textContent || '').replace(/\s+/g, ' ').trim() === value);
        if (childDuplicate && !el.matches('h1,h2,h3,h4,h5,h6,p,li,button,a,.kicker')) return;
        found.push({ kind: 'texts', key: contentKey(el, basePage, 'text'), name: contentName(el, 'text'), page, pageLabel: pageLabel(page), section: sectionName(el), type: contentType(el), purpose: contentPurpose(el, 'text'), current: value, location: `${pageLabel(page)} › ${sectionName(el)}`, element: el.tagName.toLowerCase() });
      });
      doc.querySelectorAll('img').forEach(el => {
        if (excludedContent(el)) return;
        const src = el.getAttribute('src') || el.currentSrc || ''; if (!src || src.startsWith('data:')) return;
        const key = contentKey(el, basePage, 'image');
        cmsDebug('scan', key, src, { page, section: sectionName(el), original: el.dataset.cmsOriginal || src });
        found.push({ kind: 'images', key, name: contentName(el, 'image'), page, pageLabel: pageLabel(page), section: sectionName(el), type: 'Imagem', purpose: contentPurpose(el, 'image'), current: src, location: `${pageLabel(page)} › ${sectionName(el)}`, alt: el.getAttribute('alt') || '', original: el.dataset.cmsOriginal || src });
      });
      return found;
    } catch { return []; } finally { frame.remove(); }
  }

  async function scanSiteContent() {
    const pages = await Promise.all(SITE_PAGES.map(item => scanPublicPage(item.page))); return pages.flat();
  }

  function filteredSiteContent() {
    const kind = siteContentMode === 'images' ? 'images' : 'texts'; const query = siteContentSearch.trim().toLowerCase();
    return siteContentItems.filter(item => item.kind === kind)
      .filter(item => siteContentPage === 'all' || item.page === siteContentPage)
      .filter(item => siteContentSection === 'all' || item.section === siteContentSection)
      .filter(item => !query || [item.name, item.current, item.key, item.pageLabel, item.section, item.type, item.purpose].join(' ').toLowerCase().includes(query));
  }

  function renderSiteContentList() {
    const host = $('siteContentResults'); if (!host) return;
    const items = filteredSiteContent(); const groups = new Map();
    items.forEach(item => { const groupKey = `${item.pageLabel} › ${item.section}`; if (!groups.has(groupKey)) groups.set(groupKey, []); groups.get(groupKey).push(item); });
    const pageFilter = $('siteContentPageFilter'); const sectionFilter = $('siteContentSectionFilter');
    if (sectionFilter) {
      const source = siteContentItems.filter(item => siteContentPage === 'all' || item.page === siteContentPage); const sections = [...new Set(source.map(item => item.section).filter(Boolean))].sort(); const current = siteContentSection;
      sectionFilter.innerHTML = '<option value="all">Todas as seções</option>' + sections.map(section => `<option value="${escapeHtml(section)}">${escapeHtml(section)}</option>`).join(''); sectionFilter.value = sections.includes(current) ? current : 'all'; if (sectionFilter.value !== current) siteContentSection = sectionFilter.value;
    }
    if (pageFilter && !pageFilter.options.length) pageFilter.innerHTML = '<option value="all">Todas as páginas</option>';
    const count = $('siteContentCount'); if (count) count.textContent = items.length + (items.length === 1 ? ' item encontrado' : ' itens encontrados');
    if (siteContentLoading) { host.innerHTML = '<div class="empty-state">Carregando conteúdo real do site…</div>'; return; }
    if (siteContentError) { host.innerHTML = `<div class="form-message is-error" role="alert">${escapeHtml(siteContentError)}</div>`; return; }
    if (!items.length) { host.innerHTML = '<div class="empty-state">Nenhum conteúdo encontrado com os filtros atuais.</div>'; return; }
    let html = ''; groups.forEach((groupItems, groupTitle) => {
      html += `<section class="content-group"><h3>${escapeHtml(groupTitle)}</h3><div class="content-list">`;
      groupItems.forEach(item => {
        const location = `<p class="content-location"><span>${escapeHtml(item.page)}</span> · ${escapeHtml(item.section)}</p>`;
        if (item.kind === 'images') {
          cmsDebug('list', item.key, item.current, { page: item.page, section: item.section, original: item.original });
          const preview = item.current ? `<img src="${escapeHtml(item.current)}" alt="" loading="lazy">` : '<i data-lucide="image" aria-hidden="true"></i>';
          html += `<article class="content-item content-item--image" data-content-key="${escapeHtml(item.key)}"><div class="content-thumb">${preview}</div><div class="content-copy"><div class="content-item-heading"><strong>${escapeHtml(item.name)}</strong><span class="content-type">Imagem</span></div><p class="content-purpose">${escapeHtml(item.purpose)}</p>${location}<small class="content-key">${escapeHtml(item.key)}</small></div><button class="btn btn-secondary btn-sm" type="button" data-content-edit="image" data-key="${escapeHtml(item.key)}"><i data-lucide="image" aria-hidden="true"></i>Trocar imagem</button></article>`;
        } else {
          html += `<article class="content-item" data-content-key="${escapeHtml(item.key)}"><div class="content-copy"><div class="content-item-heading"><strong>${escapeHtml(item.name)}</strong><span class="content-type">${escapeHtml(item.type)}</span></div><p class="content-current">${escapeHtml(item.current)}</p><p class="content-purpose">${escapeHtml(item.purpose)}</p>${location}<small class="content-key">${escapeHtml(item.key)}</small></div><button class="btn btn-secondary btn-sm" type="button" data-content-edit="text" data-key="${escapeHtml(item.key)}"><i data-lucide="pencil" aria-hidden="true"></i>Editar</button></article>`;
        }
      });
      html += `</div></section>`;
    }); host.innerHTML = html; renderIcons();
  }

  async function renderSiteContent() {
    const content = $('adminContent'); if (!content) return;
    siteContentLoading = true; siteContentError = '';
    const pageOptions = '<option value="all">Todas as páginas</option>' + SITE_PAGES.map(item => `<option value="${item.page}">${escapeHtml(item.pageLabel)}</option>`).join('');
    content.innerHTML = `<section class="page-section content-manager"><div class="page-header"><div><p class="eyebrow">Conteúdo institucional</p><h2>CONTEÚDO DO SITE</h2><p>Encontre, identifique, edite e publique textos e imagens já existentes.</p></div></div>
      <div class="content-tabs" role="tablist" aria-label="Tipo de conteúdo"><button type="button" class="content-tab${siteContentMode === 'texts' ? ' is-active' : ''}" data-content-mode="texts" role="tab" aria-selected="${siteContentMode === 'texts'}"><i data-lucide="type" aria-hidden="true"></i>Textos</button><button type="button" class="content-tab${siteContentMode === 'images' ? ' is-active' : ''}" data-content-mode="images" role="tab" aria-selected="${siteContentMode === 'images'}"><i data-lucide="image" aria-hidden="true"></i>Imagens</button></div>
      <div class="content-filters"><div class="field"><label for="siteContentSearch">Pesquisar por nome ou texto</label><input id="siteContentSearch" type="search" value="${escapeHtml(siteContentSearch)}" placeholder="Título, frase, botão, imagem…"></div><div class="field"><label for="siteContentPageFilter">Filtrar por página</label><select id="siteContentPageFilter">${pageOptions}</select></div><div class="field"><label for="siteContentSectionFilter">Filtrar por seção</label><select id="siteContentSectionFilter"><option value="all">Todas as seções</option></select></div></div>
      <p id="siteContentCount" class="field-hint" aria-live="polite"></p><div id="siteContentResults" class="content-results"></div></section>`;
    const pageFilter = $('siteContentPageFilter'); if (pageFilter) pageFilter.value = siteContentPage; renderIcons(); renderSiteContentList();
    $('siteContentSearch')?.addEventListener('input', event => { siteContentSearch = event.target.value; renderSiteContentList(); });
    $('siteContentPageFilter')?.addEventListener('change', event => { siteContentPage = event.target.value; siteContentSection = 'all'; renderSiteContentList(); });
    $('siteContentSectionFilter')?.addEventListener('change', event => { siteContentSection = event.target.value; renderSiteContentList(); });
    content.querySelectorAll('[data-content-mode]').forEach(button => button.addEventListener('click', () => { siteContentMode = button.dataset.contentMode === 'images' ? 'images' : 'texts'; renderSiteContent(); }));
    // Mode changes rescan unless this render already has current inventory; rescan below when empty or explicitly requested.
    content.addEventListener('click', event => { const button = event.target.closest?.('[data-content-edit]'); if (!button) return; const item = siteContentItems.find(entry => entry.key === button.dataset.key && entry.kind === (button.dataset.contentEdit === 'image' ? 'images' : 'texts')); if (item) openSiteContentEditor(item); });
    try {
      if (window.IGOR_CMS_DEBUG) {
        const persisted = await fetchFullConfig(); const imageOverrides = asObject(persisted.imageOverrides);
        Object.entries(imageOverrides).forEach(([key, item]) => { const value = asObject(item); cmsDebug('supabase', key, value.src || value.url || value.image || '', { src: value.src, url: value.url, image: value.image, original: value.original, hidden: value.hidden }); });
      }
      siteContentItems = await scanSiteContent(); siteContentLoading = false; renderSiteContentList();
    }
    catch (error) { siteContentLoading = false; siteContentError = errorMessage(error, 'Não foi possível carregar o conteúdo.'); renderSiteContentList(); }
  }

  function renderSiteContentModeFast() { renderSiteContent(); }

  function openSiteContentEditor(item) {
    const modal = $('editorModal'); if (!modal) return;
    const isImage = item.kind === 'images'; const originalValue = item.current || '';
    if (isImage) cmsDebug('openEditor', item.key, originalValue, { original: item.original || originalValue, page: item.page, section: item.section });
    const readonly = `<div class="content-meta-grid"><div><small>Nome</small><strong>${escapeHtml(item.name)}</strong></div><div><small>Localização</small><strong>${escapeHtml(item.location)}</strong></div><div><small>Finalidade</small><strong>${escapeHtml(item.purpose)}</strong></div><div><small>Identificador</small><code>${escapeHtml(item.key)}</code></div></div>`;
    const body = isImage
      ? renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Trocar imagem', value: originalValue, previewValue: originalValue, kind: 'content' }) + `<div class="field"><label for="contentImageAlt">Texto alternativo</label><input id="contentImageAlt" name="alt" value="${escapeHtml(item.alt || item.name)}" placeholder="Descrição da imagem"></div><div class="field"><label>Imagem atual</label><div class="content-current-preview"><img src="${escapeHtml(originalValue)}" alt=""><span>Imagem atualmente publicada</span></div></div>`
      : `<div class="field"><label for="contentCurrent">Texto atual</label><div id="contentCurrent" class="content-current-box">${escapeHtml(originalValue)}</div></div><div class="field"><label for="contentValue">Novo texto</label>${item.type === 'Botão / link' ? '<input id="contentValue" name="value" value="' + escapeHtml(originalValue) + '">' : '<textarea id="contentValue" name="value" rows="5">' + escapeHtml(originalValue) + '</textarea>'}</div><div class="field"><label>Pré-visualização</label><div id="contentPreview" class="content-preview">${escapeHtml(originalValue)}</div></div>`;
    modal.innerHTML = `<form id="contentEditorForm" class="admin-form modal-form" novalidate data-kind="${isImage ? 'image' : 'text'}" data-key="${escapeHtml(item.key)}" data-original="${escapeHtml(originalValue)}"><div class="modal-header"><div><h2 id="editorTitle">${isImage ? 'Trocar imagem' : 'Editar texto'}</h2><p>${escapeHtml(item.pageLabel)} · ${escapeHtml(item.section)}</p></div><button type="button" class="icon-button modal-close" data-cancel aria-label="Fechar"><i data-lucide="x" aria-hidden="true"></i></button></div>${readonly}${body}<p class="form-message" role="alert" aria-live="polite"></p><div class="form-actions"><button type="button" class="btn btn-ghost" data-cancel>Cancelar</button><button type="submit" class="btn btn-primary"><span>Salvar</span></button></div></form>`;
    if (isImage) setupUpload(modal, 'imageFile', 'imageValue', 'content'); else { const input = modal.querySelector('[name="value"]'); const preview = $('contentPreview'); if (input && preview) input.addEventListener('input', () => { preview.textContent = input.value; }); }
    modal.querySelectorAll('[data-cancel]').forEach(button => button.addEventListener('click', closeEditor));
    modal.showModal(); renderIcons(); modal.querySelector('input,textarea,select')?.focus();
  }

  async function handleSiteContentSubmit(event) {
    event.preventDefault(); const form = event.target; if (saving) return;
    const key = form?.dataset.key; if (!key) return; const kind = form.dataset.kind; rootMessage(form, ''); setSaving(form, true); rootMessage(form, 'Salvando no Supabase…');
    try {
      if (kind === 'text') {
        const value = formValue(form, 'value'); const original = form.dataset.original || '';
        if (original && value.trim() === original.trim()) { closeEditor(); return; }
        await persistConfig(config => { const overrides = asObject(config.contentOverrides); config.contentOverrides = { ...overrides, [key]: value }; });
        const verifiedValue = asObject(currentConfig.contentOverrides)[key];
        if (verifiedValue !== value) throw new Error('Erro ao confirmar a gravação: o texto salvo no Supabase não corresponde ao enviado.');
      } else {
        const currentSrc = form.querySelector('[name="imageValue"]')?.value || form.dataset.original || '';
        const hasNewFile = !!form.querySelector('[name="imageFile"]')?.files?.[0];
        cmsDebug('submit', key, currentSrc, { hasNewFile, original: form.dataset.original || '' });
        let value;
        try { value = await readImageValue(form, 'imageFile', 'imageValue', 'content'); }
        catch (error) { throw new Error('Erro ao enviar imagem: ' + errorMessage(error)); }
        value = text(value).trim();
        cmsDebug('uploadComplete', key, value, { hasNewFile, currentSrc });
        if (!value) throw new Error('URL inválida: nenhuma URL definitiva de imagem foi retornada.');
        if (value.startsWith('blob:')) throw new Error('URL inválida: a imagem ainda aponta para uma prévia local temporária.');
        if (value !== currentSrc && value === form.dataset.original && !form.querySelector('[name="imageFile"]')?.files?.[0]) throw new Error('URL inválida: nenhuma imagem nova foi selecionada.');
        const alt = formValue(form, 'alt');
        await persistConfig(config => { const overrides = asObject(config.imageOverrides); const existing = asObject(overrides[key]); config.imageOverrides = { ...overrides, [key]: { ...existing, src: value, url: value, image: value, alt, original: existing.original || currentSrc, hidden: false } }; });
        const savedImage = asObject(asObject(currentConfig.imageOverrides)[key]);
        cmsDebug('verified', key, savedImage.src || savedImage.url || savedImage.image || '', { src: savedImage.src, url: savedImage.url, image: savedImage.image, original: savedImage.original, hidden: savedImage.hidden });
        if (savedImage.src !== value || savedImage.url !== value || savedImage.image !== value) throw new Error('Erro ao confirmar a gravação: a URL salva no Supabase não corresponde à imagem enviada.');
      }
      closeEditor(); notify('Conteúdo salvo no Supabase. O site público mostrará a alteração.'); await renderSiteContent();
    } catch (error) { rootMessage(form, errorMessage(error), 'error'); notify(errorMessage(error), 'error'); } finally { setSaving(form, false); }
  }

  function renderSection(section = activeSection) {
    activeSection = SECTION_META[section] ? section : 'overview';
    const content = $('adminContent');
    if (!content) return;
    const meta = SECTION_META[activeSection];
    $('adminTitle').textContent = meta.title;
    $('adminSubtitle').textContent = meta.subtitle;
    document.title = meta.title + ' · Painel | Igor Auto Elétrica';
    document.querySelectorAll('.nav-item[data-section]').forEach(button => {
      const selected = button.dataset.section === activeSection;
      button.classList.toggle('is-active', selected);
      if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    closeDrawer();

    if (activeSection === 'overview') {
      content.innerHTML = renderOverview(); renderIcons(); checkConnection(); return;
    }
    if (activeSection === 'siteContent') { renderSiteContent(); return; }
    if (activeSection === 'settings') {
      content.innerHTML = `<section class="page-section"><div class="page-header"><div><p class="eyebrow">Configurações</p><h2>Configurações</h2><p>Somente opções que alteram elementos reais do site.</p></div></div><form id="settingsForm" class="admin-form settings-form novalidate">${renderSettings()}<div class="form-actions"><button class="btn btn-ghost" type="button" data-cancel-settings>Cancelar</button><button class="btn btn-primary" type="submit"><span>Salvar</span></button></div></form></section>`;
      wireSettings(content);
      renderIcons();
      return;
    }
    if (activeSection === 'reviews') { content.innerHTML = renderReviews(); wireEntityActions(content); renderIcons(); return; }
    content.innerHTML = renderCatalog(activeSection); wireEntityActions(content); renderIcons();
  }

  function wireEntityActions(root) {
    root.querySelector('[data-action="add"]')?.addEventListener('click', () => openEditor(activeSection, null));
    root.querySelectorAll('[data-action="edit"]').forEach(button => button.addEventListener('click', () => openEditor(activeSection, Number(button.dataset.index))));
    root.querySelectorAll('[data-action="delete"]').forEach(button => button.addEventListener('click', () => openDeleteConfirm(activeSection, Number(button.dataset.index))));
  }

  function wireSettings(root) {
    const form = root.querySelector('#settingsForm');
    if (!form) return;
    const current = currentConfig || {};
    const navigation = (Array.isArray(current.navigation) ? current.navigation : Array.isArray(current.navLinks) ? current.navLinks : []).map((item, index) => ({ ...itemObject(item), order: numberOr(item.order, index + 1) })).sort((a, b) => a.order - b.order);
    renderNavigationRows(navigation);
    // `renderSettings()` returns inner content, not a nested form. Move its fields into the actual form if needed.
    // In current rendering fields are already inside form; setup uploads in scope.
    ['logo', 'headerLogo', 'favicon'].forEach(name => setupUpload(form, name + 'File', name, name === 'favicon' ? 'favicon' : name === 'headerLogo' ? 'logo-header' : 'logo'));
    form.querySelector('#navigationAdd')?.addEventListener('click', () => {
      // Add a row without discarding edits made to existing rows.
      const rows = [...form.querySelectorAll('.nav-row')];
      const container = form.querySelector('#navigationRows');
      const row = document.createElement('div');
      row.className = 'nav-row';
      row.innerHTML = `<div class="field"><label>Texto do link</label><input name="navLabel" required value="" placeholder="Ex.: Serviços"></div><div class="field"><label>Endereço</label><input name="navHref" required value="" placeholder="servicos.html"></div><div class="field"><label>Ordem</label><input name="navOrder" type="number" min="1" step="1" value="${rows.length + 1}"></div><button type="button" class="btn btn-danger-soft btn-sm nav-row-remove">Excluir</button><div class="nav-options"><label class="checkbox"><input name="navVisible" type="checkbox" checked><span>Visível</span></label><label class="checkbox"><input name="navTarget" type="checkbox"><span>Abrir em nova aba</span></label></div><input name="navId" type="hidden" value="${randomId()}">`;
      row.querySelector('.nav-row-remove')?.addEventListener('click', () => row.remove());
      container?.appendChild(row); renderIcons();
    });
    form.querySelector('[data-cancel-settings]')?.addEventListener('click', () => renderSection('settings'));
    form.addEventListener('submit', saveSettings);
  }

  function collectNavigation(form) {
    return [...form.querySelectorAll('.nav-row')].map((row, index) => {
      const label = text(row.querySelector('[name="navLabel"]')?.value).trim();
      const href = text(row.querySelector('[name="navHref"]')?.value).trim();
      const blank = !label && !href;
      if (blank) return null;
      if (!label || !href) throw new Error('Cada link precisa de texto e endereço. Complete ou exclua a linha.');
      return {
        id: text(row.querySelector('[name="navId"]')?.value) || randomId(),
        label, href, order: numberOr(row.querySelector('[name="navOrder"]')?.value, index + 1),
        visible: row.querySelector('[name="navVisible"]')?.checked !== false,
        target: row.querySelector('[name="navTarget"]')?.checked ? '_blank' : ''
      };
    }).filter(Boolean).sort((a, b) => a.order - b.order).map((item, index) => ({ ...item, order: index + 1 }));
  }

  function validateLink(value, label = 'Link') {
    if (!value) return;
    if (value.startsWith('#') || value.startsWith('/') || value.startsWith('mailto:') || value.startsWith('tel:')) return;
    if (/^https?:\/\//i.test(value)) return;
    if (/^[a-z0-9][a-z0-9._~/?#=&%+-]*(?:\.[a-z0-9]+)?(?:[?#].*)?$/i.test(value)) return;
    throw new Error(label + ' informado não parece ser um endereço válido.');
  }

  function formValue(form, name) { return text(form.querySelector(`[name="${name}"]`)?.value).trim(); }
  function formChecked(form, name) { return form.querySelector(`[name="${name}"]`)?.checked === true; }
  function setSaving(form, isSaving, label = 'Salvar') {
    saving = isSaving;
    const submit = form?.querySelector('[type="submit"]');
    if (submit) { submit.disabled = isSaving; const span = submit.querySelector('span'); if (span) span.textContent = isSaving ? 'Salvando…' : label; else submit.textContent = isSaving ? 'Salvando…' : label; }
    form?.querySelectorAll('[data-cancel-settings], [data-cancel], .modal-close').forEach(button => { button.disabled = isSaving; });
    form?.setAttribute('aria-busy', String(isSaving));
  }

  async function saveSettings(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (saving) return;
    rootMessage(form, '');
    if (!form.checkValidity()) { form.reportValidity(); rootMessage(form, 'Confira os campos obrigatórios.', 'error'); return; }
    setSaving(form, true); rootMessage(form, 'Salvando no Supabase…');
    try {
      const navigation = collectNavigation(form);
      navigation.forEach(item => validateLink(item.href, 'Link da navegação'));
      const headerButtonLink = formValue(form, 'headerButtonLink'); validateLink(headerButtonLink, 'Link do botão');
      const addressMap = formValue(form, 'addressMap');
      const phone = formValue(form, 'phone').replace(/\D/g, '');
      const blue = formValue(form, 'blue') || '#0b2035';
      const yellow = formValue(form, 'yellow') || '#f2a51a';
      const sectionState = {};
      SECTION_DEFINITIONS.forEach(section => { sectionState[section.key] = formChecked(form, 'section_' + section.key); });

      const logo = await readImageValue(form, 'logoFile', 'logo', 'logo');
      const headerLogo = await readImageValue(form, 'headerLogoFile', 'headerLogo', 'logo-header');
      const favicon = await readImageValue(form, 'faviconFile', 'favicon', 'favicon');
      const footer = formValue(form, 'footer');
      const address = formValue(form, 'address');
      const hours = formValue(form, 'hours');
      const name = formValue(form, 'name') || 'Igor Auto Elétrica';

      await persistConfig(config => {
        Object.assign(config, {
          name, logo, headerLogo, favicon, blue, yellow, phone, email: formValue(form, 'email'), insta: formValue(form, 'insta'),
          addressBrief: formValue(form, 'addressBrief'), address, addressMap, mapQuery: addressMap || address,
          hours, contactHours: hours, footer, footerText: footer, navigation,
          headerButtonText: formValue(form, 'headerButtonText'), headerButtonLink, headerButtonVisible: formChecked(form, 'headerButtonVisible'),
          sections: { ...asObject(config.sections), ...sectionState },
          customTheme: { ...asObject(config.customTheme), primary: blue, accent: yellow }
        });
      });
      rootMessage(form, 'Configurações salvas.', 'success'); notify('Configurações salvas no Supabase. O site público usará o conteúdo atualizado.');
      renderSection('settings');
    } catch (error) { rootMessage(form, errorMessage(error), 'error'); notify(errorMessage(error), 'error'); }
    finally { setSaving(form, false); }
  }

  function originalFor(entity, index) {
    if (index === null || !Number.isInteger(index)) return {};
    const key = ENTITY[entity]?.key; const item = key ? readList(key)[index] : null;
    return itemObject(clone(item));
  }

  function openEditor(entity, index = null) {
    if (!ENTITY[entity]) return;
    const original = originalFor(entity, index);
    const editing = index !== null;
    const source = original;
    const modal = $('editorModal');
    const order = numberOr(source.order ?? source.ordenacao, editing ? index + 1 : orderForNewItem(ENTITY[entity].key));
    let body = '';

    if (entity === 'gallery') {
      const name = text(source.name || source.title || source.alt || source.description).trim();
      const description = text(source.description || source.alt).trim();
      body += renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Enviar imagem', value: text(source.url || source.src || source.image), kind: ENTITY[entity].kind, logo: false });
      body += `<div class="field-row">${field('name', 'Nome', name)}${field('order', 'Ordem', order, 'number', { extra: 'min="1" step="1"' })}</div>`;
      body += textarea('description', 'Descrição', description, { rows: 3 });
      body += checkbox('active', 'Publicado', source.active !== false && source.published !== false);
    } else if (entity === 'services') {
      body += renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Imagem', value: text(source.image || source.coverImage), kind: ENTITY[entity].kind });
      body += field('name', 'Nome', text(source.name || source.title), 'text', { required: true });
      body += textarea('description', 'Descrição', text(source.description || source.text), { rows: 4 });
      body += `<div class="field-row">${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1"' })}${checkbox('active', 'Publicado', source.active !== false)}</div>`;
    } else if (entity === 'team') {
      body += renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Foto', value: text(source.photo || source.foto || source.image), kind: ENTITY[entity].kind });
      body += `<div class="field-row">${field('name', 'Nome', text(source.name || source.nome), 'text', { required: true })}${field('role', 'Cargo', text(source.role || source.cargo || source.especialidade))}</div>`;
      body += textarea('bio', 'Biografia', text(source.bio || source.biografia || source.short || source.apresentacao), { rows: 4 });
      body += `<div class="field-row">${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1"' })}${checkbox('active', 'Publicado', source.active !== false && source.ativo !== false)}</div>`;
    } else if (entity === 'reviews') {
      body += renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Imagem (opcional)', value: text(source.image || source.photo), kind: ENTITY[entity].kind });
      body += `<div class="field-row">${field('name', 'Nome', text(source.name || source.nome), 'text', { required: true })}${field('rating', 'Nota (0 a 5)', numberOr(source.rating ?? source.nota, 0), 'number', { extra: 'min="0" max="5" step="0.5"' })}</div>`;
      body += textarea('text', 'Texto da avaliação', text(source.text || source.texto), { rows: 4 });
      body += `<div class="field-row">${field('order', 'Ordem', order, 'number', { extra: 'min="1" step="1"' })}${checkbox('active', 'Publicado', source.active !== false && source.ativo !== false)}</div>`;
    } else if (entity === 'partners') {
      body += renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Logotipo', value: text(source.logo || source.image), kind: ENTITY[entity].kind, logo: true });
      body += `<div class="field-row">${field('name', 'Nome', text(source.name || source.nome), 'text', { required: true })}${field('url', 'Link', text(source.url || source.link))}</div>`;
      body += `<div class="field-row">${field('order', 'Ordem', order, 'number', { extra: 'min="1" step="1"' })}${checkbox('active', 'Publicado', source.active !== false && source.ativo !== false)}</div>`;
    }

    const labels = { gallery: 'imagem', services: 'serviço', team: 'integrante', reviews: 'avaliação', partners: 'parceiro' };
    const title = (editing ? 'Editar ' : 'Adicionar ') + labels[entity];
    modal.innerHTML = `<form id="editorForm" class="admin-form modal-form" novalidate data-entity="${entity}" data-index="${editing ? index : ''}">
      <div class="modal-header"><div><h2 id="editorTitle">${escapeHtml(title)}</h2><p>Campos marcados com * são obrigatórios.</p></div><button type="button" class="icon-button modal-close" data-cancel aria-label="Fechar"><i data-lucide="x" aria-hidden="true"></i></button></div>
      <div class="field-row">${body}</div><p class="form-message" role="alert" aria-live="polite"></p>
      <div class="form-actions"><button type="button" class="btn btn-ghost" data-cancel>Cancelar</button><button type="submit" class="btn btn-primary"><span>Salvar</span></button></div>
    </form>`;
    setupUpload(modal, 'imageFile', 'imageValue', ENTITY[entity].kind);
    modal.querySelectorAll('[data-cancel]').forEach(button => button.addEventListener('click', closeEditor));
    modal.showModal(); renderIcons(); modal.querySelector('input,textarea,select')?.focus();
  }

  async function handleEditorSubmit(event) {
    if (event.target?.id !== 'editorForm') return;
    event.preventDefault();
    const form = event.target;
    if (saving) return;
    const entity = form.dataset.entity;
    const key = ENTITY[entity]?.key; if (!key) return;
    const index = form.dataset.index === '' ? null : Number(form.dataset.index);
    const original = originalFor(entity, index);
    rootMessage(form, '');
    if (!form.checkValidity()) { form.reportValidity(); rootMessage(form, 'Confira os campos obrigatórios.', 'error'); return; }
    setSaving(form, true); rootMessage(form, 'Salvando…');
    try {
      const imageValue = await readImageValue(form, 'imageFile', 'imageValue', ENTITY[entity].kind);
      const order = Math.max(1, numberOr(formValue(form, 'order'), 1));
      const active = formChecked(form, 'active');
      let payload = {};
      if (entity === 'gallery') {
        const name = formValue(form, 'name'); const description = formValue(form, 'description');
        payload = { name, title: original.title || name, alt: description || name, description, url: imageValue, order, active, published: active };
      } else if (entity === 'services') {
        payload = { name: formValue(form, 'name'), description: formValue(form, 'description'), image: imageValue, coverImage: imageValue, order, active };
      } else if (entity === 'team') {
        payload = { name: formValue(form, 'name'), role: formValue(form, 'role'), bio: formValue(form, 'bio'), photo: imageValue, order, active };
      } else if (entity === 'reviews') {
        payload = { name: formValue(form, 'name'), text: formValue(form, 'text'), rating: Math.max(0, Math.min(5, numberOr(formValue(form, 'rating'), 0))), image: imageValue, order, active };
      } else if (entity === 'partners') {
        const url = formValue(form, 'url'); validateLink(url, 'Link'); if (url && !/^https?:\/\//i.test(url)) throw new Error('O link do parceiro precisa começar com http:// ou https://.');
        payload = { name: formValue(form, 'name'), url, logo: imageValue, order, active };
      }

      await persistConfig(config => {
        const list = Array.isArray(config[key]) ? config[key].slice() : [];
        const legacyReviewsUrl = key === 'reviews' && asObject(config.reviews).url ? text(asObject(config.reviews).url).trim() : '';
        if (index === null) list.push({ id: randomId(), ...payload });
        else {
          const current = itemObject(list[index]);
          list[index] = { ...current, ...payload };
        }
        // Only renumber legacy items that are objects; invalid entries are preserved rather than deleted.
        const objectItems = list.filter(item => item && typeof item === 'object' && !Array.isArray(item));
        if (objectItems.length === list.length) normalizeOrders(list); else list.sort((a, b) => numberOr(itemObject(a).order, 0) - numberOr(itemObject(b).order, 0));
        config[key] = list;
        if (key === 'reviews' && legacyReviewsUrl && !config.reviewsUrl) config.reviewsUrl = legacyReviewsUrl;
        if (entity === 'services') config.servicesComplete = list.filter(item => itemActive(item)).length > 0;
      });
      closeEditor(); notify('Salvo no Supabase. As páginas públicas usarão o conteúdo atualizado.'); renderSection(entity);
    } catch (error) { rootMessage(form, errorMessage(error), 'error'); notify(errorMessage(error), 'error'); }
    finally { setSaving(form, false); }
  }

  function closeEditor() {
    const modal = $('editorModal'); if (!modal) return;
    modal.querySelectorAll('img').forEach(revokePreview);
    if (modal.open) modal.close(); else modal.removeAttribute('open');
    saving = false;
  }

  function openDeleteConfirm(entity, index) {
    const modal = $('confirmModal'); if (!modal || !ENTITY[entity]) return;
    const key = ENTITY[entity].key; const original = readList(key)[index]; if (!original) return;
    const name = itemName(original, ENTITY[entity].singular);
    const singular = ENTITY[entity].singular;
    modal.innerHTML = `<div class="confirm-body"><h2 id="confirmTitle">Excluir ${escapeHtml(singular)}?</h2><p>“${escapeHtml(name)}” será removido do site. Esta ação não apaga arquivos já enviados ao Storage.</p><p id="confirmMessage" class="form-message" role="alert"></p><div class="confirm-actions"><button class="btn btn-ghost" type="button" data-confirm-cancel>Cancelar</button><button class="btn btn-danger" type="button" data-confirm><i data-lucide="trash-2" aria-hidden="true"></i><span>Excluir</span></button></div></div>`;
    const cancel = () => { if (modal.open) modal.close(); };
    modal.querySelector('[data-confirm-cancel]').addEventListener('click', cancel);
    const confirmButton = modal.querySelector('[data-confirm]');
    confirmButton.addEventListener('click', async () => {
      if (saving) return; saving = true; confirmButton.disabled = true; modal.querySelector('[data-confirm-cancel]').disabled = true; confirmButton.querySelector('span').textContent = 'Excluindo…'; modal.querySelector('#confirmMessage').textContent = '';
      try {
        await persistConfig(config => { const list = Array.isArray(config[key]) ? config[key].slice() : []; if (index >= 0 && index < list.length) list.splice(index, 1); config[key] = list; });
        modal.close(); notify('Item excluído do Supabase.'); renderSection(entity);
      } catch (error) { modal.querySelector('#confirmMessage').textContent = errorMessage(error); modal.querySelector('#confirmMessage').classList.add('is-error'); confirmButton.disabled = false; modal.querySelector('[data-confirm-cancel]').disabled = false; confirmButton.querySelector('span').textContent = 'Excluir'; }
      finally { saving = false; }
    });
    modal.showModal(); renderIcons();
  }

  function closeDrawer() {
    const app = $('app'); if (!app) return; app.classList.remove('drawer-open');
    $('menuToggle')?.setAttribute('aria-expanded', 'false'); $('backdrop')?.setAttribute('aria-hidden', 'true');
  }
  function openDrawer() { const app = $('app'); if (!app) return; app.classList.add('drawer-open'); $('menuToggle')?.setAttribute('aria-expanded', 'true'); }
  function toggleCollapsed() {
    const app = $('app'); if (!app || window.matchMedia('(max-width: 900px)').matches) return;
    const collapsed = !app.classList.contains('is-collapsed'); app.classList.toggle('is-collapsed', collapsed);
    const button = $('sidebarToggle'); if (button) { button.setAttribute('aria-expanded', String(!collapsed)); button.setAttribute('aria-label', collapsed ? 'Expandir menu' : 'Recolher menu'); }
    const icon = button?.querySelector('svg,i'); if (icon) { /* replace icon markup for Lucide */ }
    if (button && window.lucide) { button.querySelector('svg')?.remove(); const i = document.createElement('i'); i.dataset.lucide = collapsed ? 'panel-left-open' : 'panel-left-close'; i.setAttribute('aria-hidden', 'true'); button.insertBefore(i, button.querySelector('.nav-label')); renderIcons(); }
  }

  function showLogin(message = '') {
    adminAuthorized = false; currentConfig = {};
    $('app').hidden = true; $('login').hidden = false; $('login').style.display = '';
    if ($('loginMessage')) $('loginMessage').textContent = message;
    closeDrawer();
  }

  function showApp() { $('login').hidden = true; $('app').hidden = false; $('app').style.display = ''; }

  function syncSidebarLogo() {
    const img = $('adminLogo'); const icon = $('adminLogoIcon'); const url = text(currentConfig.headerLogo || currentConfig.logo).trim();
    if (img) { if (url) { img.src = url; img.hidden = false; if (icon) icon.hidden = true; } else { img.removeAttribute('src'); img.hidden = true; if (icon) icon.hidden = false; } }
    if ($('sidebarCompany')) $('sidebarCompany').textContent = text(currentConfig.name || 'Igor Auto Elétrica');
  }

  function isAdmin(user) { return user?.app_metadata?.role === 'admin'; }

  async function verifyAdminSession() {
    if (!sb) return false;
    const { data } = await sb.auth.getSession(); return !!data?.session && isAdmin(data.session.user);
  }

  async function loadConfig() { currentConfig = await fetchFullConfig(); syncSidebarLogo(); }

  async function restoreSession() {
    if (!sb) { showLogin('Supabase não carregou. Verifique a conexão e recarregue.'); return; }
    try {
      const { data } = await sb.auth.getSession();
      if (!data?.session || !isAdmin(data.session.user)) { showLogin(); return; }
      adminAuthorized = true; await loadConfig(); showApp(); renderSection('overview');
      if ($('sessionInfo')) $('sessionInfo').textContent = data.session.user.email || 'Sessão administrativa';
    } catch (error) { showLogin(errorMessage(error, 'Não foi possível restaurar a sessão.')); }
  }

  async function handleLogin(event) {
    event.preventDefault(); if (saving) return;
    const form = event.currentTarget; const message = $('loginMessage'); if (message) message.textContent = '';
    if (!sb) { if (message) message.textContent = 'Supabase não carregou. Verifique a conexão.'; return; }
    const email = formValue(form, 'email'); const password = text(form.querySelector('[name="password"]')?.value);
    if (!email || !password) { if (message) message.textContent = 'Digite e-mail e senha.'; return; }
    setSaving(form, true); if (message) message.textContent = 'Entrando…';
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error;
      if (!isAdmin(data?.user)) { await sb.auth.signOut(); throw new Error('Esta conta não tem permissão de administrador.'); }
      adminAuthorized = true; await loadConfig(); showApp(); renderSection('overview');
      if ($('sessionInfo')) $('sessionInfo').textContent = data.user.email || 'Sessão administrativa';
      if (message) message.textContent = ''; form.reset();
    } catch (error) { adminAuthorized = false; if (message) message.textContent = errorMessage(error, 'Não foi possível entrar.'); }
    finally { setSaving(form, false, 'Entrar'); }
  }

  async function logout() {
    if (sb) { try { await sb.auth.signOut(); } catch { /* still clear local UI */ } }
    showLogin(); $('loginMessage').textContent = ''; $('loginEmail')?.focus();
  }

  function init() {
    if (window.supabase?.createClient) sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    $('loginForm')?.addEventListener('submit', handleLogin);
    $('editorModal')?.addEventListener('submit', handleEditorSubmit);
    $('editorModal')?.addEventListener('submit', event => { if (event.target?.id === 'contentEditorForm') handleSiteContentSubmit(event); });
    $('editorModal')?.addEventListener('cancel', event => { if (saving) event.preventDefault(); else closeEditor(); });
    $('editorModal')?.addEventListener('close', () => { /* revocation happens in closeEditor */ });
    $('editorModal')?.addEventListener('click', event => { if (event.target === $('editorModal') && !saving) closeEditor(); });
    $('confirmModal')?.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
    $('confirmModal')?.addEventListener('click', event => { if (event.target === $('confirmModal') && !saving && $('confirmModal').open) $('confirmModal').close(); });
    document.querySelectorAll('.nav-item[data-section]').forEach(button => button.addEventListener('click', () => renderSection(button.dataset.section)));
    document.querySelectorAll('[data-goto]')?.forEach?.(button => button.addEventListener('click', () => renderSection(button.dataset.goto))); // dynamic shortcuts handled by delegation below
    document.addEventListener('click', event => { const shortcut = event.target.closest?.('[data-goto]'); if (shortcut) renderSection(shortcut.dataset.goto); });
    $('logout')?.addEventListener('click', logout);
    $('menuToggle')?.addEventListener('click', () => { const app = $('app'); app?.classList.contains('drawer-open') ? closeDrawer() : openDrawer(); });
    $('backdrop')?.addEventListener('click', closeDrawer);
    $('sidebarToggle')?.addEventListener('click', toggleCollapsed);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
    window.addEventListener('resize', () => { if (!window.matchMedia('(max-width: 900px)').matches) closeDrawer(); });
    restoreSession();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
