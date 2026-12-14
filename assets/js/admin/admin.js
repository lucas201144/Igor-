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
  const ICON_EXTENSIONS = ['ico', 'svg'];
  const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v'];
  const MEDIA_EXTENSIONS = IMAGE_EXTENSIONS.concat(VIDEO_EXTENSIONS);
  const MIME_BY_EXTENSION = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    gif: 'image/gif', avif: 'image/avif', ico: 'image/x-icon', svg: 'image/svg+xml'
  };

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
    { page: 'index.html', label: 'Página inicial', icon: 'home' },
    { page: 'servicos.html', label: 'Serviços', icon: 'wrench' },
    { page: 'galeria.html', label: 'Galeria', icon: 'images' },
    { page: 'equipe.html', label: 'Equipe', icon: 'users' },
    { page: 'avaliacoes.html', label: 'Avaliações', icon: 'star' },
    { page: 'localizacao.html', label: 'Localização', icon: 'map-pin' },
    { page: 'contato.html', label: 'Contato', icon: 'mail' },
    { page: 'tour360.html', label: 'Tour 360°', icon: 'rotate-3d' }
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

  const CONTENT_SECTION_LABELS = {
    hero: 'Abertura',
    intro: 'Sobre a oficina',
    services: 'Serviços',
    servicos: 'Serviços',
    story: 'Processo',
    space: 'Nosso espaço',
    tour360: 'Visita 360°',
    reviews: 'Avaliações',
    avaliacoes: 'Avaliações',
    location: 'Localização',
    localizacao: 'Localização',
    cta: 'Chamada final',
    team: 'Equipe',
    equipe: 'Equipe',
    partners: 'Parceiros',
    parceiros: 'Parceiros',
    contact: 'Rodapé e contato',
    contato: 'Rodapé e contato'
  };

  // Campos da página inicial que já possuem uma chave oficial de configuração.
  // Salvar por essa chave evita perder formatação (negrito, itálico, quebras)
  // aplicada pelos renderizadores do site.
  const INDEX_TEXT_CONFIG = {
    heroKicker: 'heroKicker', hTitle: 'heroTitle', hText: 'heroText', wa: 'btn',
    iK: 'introKicker', iT: 'introTitle', iX: 'introText',
    sK: 'servicesKicker', sT: 'servicesTitle', sX: 'servicesText',
    stK: 'storyKicker', stT: 'storyTitle', stX: 'storyText',
    spK: 'spaceKicker', spT: 'spaceTitle', spX: 'spaceText',
    t360K: 'tour360Kicker', t360T: 'tour360Title', t360X: 'tour360Subtitle',
    rvK: 'reviewsKicker', rvT: 'reviewsTitle', rvX: 'reviewsText',
    lcK: 'locationKicker', lcT: 'locationTitle',
    adrB: 'addressBrief', adrT: 'address',
    ctaK: 'ctaKicker', ctaT: 'ctaTitle', ctaX: 'ctaText', ctaBtn: 'ctaBtn',
    teamK: 'teamKicker', teamT: 'teamTitle', teamX: 'teamText',
    partnersK: 'partnersKicker', partnersT: 'partnersTitle', partnersX: 'partnersText',
    fText: 'footer'
  };

  const INDEX_TEXT_LABELS = {
    heroKicker: 'Chamada da abertura',
    hTitle: 'Título principal da abertura',
    hText: 'Texto de apoio da abertura',
    wa: 'Botão principal',
    iK: 'Chamada da seção Sobre',
    iT: 'Título da seção Sobre',
    iX: 'Texto da seção Sobre',
    sK: 'Chamada da seção Serviços',
    sT: 'Título da seção Serviços',
    sX: 'Texto da seção Serviços',
    stK: 'Chamada da seção Processo',
    stT: 'Título da seção Processo',
    stX: 'Texto da seção Processo',
    spK: 'Chamada da seção Espaço',
    spT: 'Título da seção Espaço',
    spX: 'Texto da seção Espaço',
    t360K: 'Chamada da Visita 360°',
    t360T: 'Título da Visita 360°',
    t360X: 'Texto da Visita 360°',
    rvK: 'Chamada da seção Avaliações',
    rvT: 'Título da seção Avaliações',
    rvX: 'Texto da seção Avaliações',
    lcK: 'Chamada da seção Localização',
    lcT: 'Título da seção Localização',
    adrB: 'Localização curta',
    adrT: 'Endereço',
    ctaK: 'Chamada da chamada final',
    ctaT: 'Título da chamada final',
    ctaX: 'Texto da chamada final',
    ctaBtn: 'Botão da chamada final',
    teamK: 'Chamada da seção Equipe',
    teamT: 'Título da seção Equipe',
    teamX: 'Texto da seção Equipe',
    partnersK: 'Chamada da seção Parceiros',
    partnersT: 'Título da seção Parceiros',
    partnersX: 'Texto da seção Parceiros',
    fText: 'Texto do rodapé'
  };

  let sb = null;
  let currentConfig = {};
  let adminAuthorized = false;
  let activeSection = 'overview';
  let connectionState = 'checking';
  let connectionMessage = 'Verificando conexão com o Supabase…';
  let toastTimer = null;
  let saving = false;
  let siteContentPage = 'index.html';
  let siteContentSection = '';
  let siteContentSearch = '';
  let siteContentType = 'all';
  let siteContentItems = [];
  let siteContentConfig = {};
  let siteContentLoading = false;
  let siteContentError = '';
  let siteContentRequest = 0;
  const siteContentScanCache = new Map();
  const imageMetadataCache = new Map();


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

  function renderUploadField({ fileName, hiddenName, label, value = '', previewValue = '', kind = 'files', hint = '', logo = false, resetOnly = false, clearLabel = '' }) {
    const fileId = 'f_' + fileName;
    const hiddenId = 'f_' + hiddenName;
    const previewId = hiddenId + '_preview';
    const placeholderId = hiddenId + '_placeholder';
    const allowVideo = allowsVideoForKind(kind);
    const isFavicon = String(kind || '').toLowerCase() === 'favicon';
    const accept = (allowVideo ? 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp,image/gif,image/avif') + (isFavicon ? ',image/x-icon,image/svg+xml,.ico,.svg' : '');
    const previewIsVideo = allowVideo && mediaKindFor(previewValue || value) === 'video';
    cmsDebug('renderUploadField', hiddenName, previewValue || value, { originalValue: value, allowVideo });
    return `<div class="upload-field field" data-upload-field="${escapeHtml(hiddenName)}">
      <label for="${fileId}">${escapeHtml(label)}</label>
      <input id="${hiddenId}" name="${hiddenName}" type="hidden" value="${escapeHtml(value)}">
      <div class="upload-preview${logo ? ' logo-upload' : ''}">
        <img id="${previewId}" alt="Prévia da mídia"${(previewValue && !previewIsVideo) ? ` src="${escapeHtml(previewValue)}"` : ' hidden'}>
        <video id="${previewId}_video" class="upload-preview-video" controls muted playsinline preload="metadata"${previewIsVideo ? ` src="${escapeHtml(previewValue)}"` : ' hidden'}></video>
        <span id="${placeholderId}" class="upload-placeholder"${previewValue ? ' hidden' : ''}><i data-lucide="image" aria-hidden="true"></i><span>${allowVideo ? 'Nenhuma mídia selecionada' : 'Nenhuma imagem selecionada'}</span></span>
      </div>
      <div class="upload-actions">
        <input id="${fileId}" name="${fileName}" type="file" accept="${accept}">
        <button type="button" class="btn btn-ghost btn-sm" data-clear-image="${hiddenName}"${value || previewValue ? '' : ' disabled'}>${escapeHtml(clearLabel || (resetOnly ? 'Cancelar seleção' : 'Limpar seleção'))}</button>
      </div>
      <p class="upload-file-info" data-upload-info hidden></p>
      <small class="field-hint">${escapeHtml(hint || (allowVideo ? 'Imagens: JPG, PNG, WebP, GIF, AVIF até 25 MB. Vídeos: MP4, WEBM, MOV até 80 MB (sem áudio automático).' : 'JPG, PNG, WebP, GIF ou AVIF · até 25 MB.'))}</small>
      <p class="field-error" data-error-for="${fileName}" hidden></p>
    </div>`;
  }

  function revokePreview(preview) {
    if (!preview) return;
    const src = preview.getAttribute('src') || '';
    if (src.startsWith('blob:')) { try { URL.revokeObjectURL(src); } catch { /* noop */ } }
  }

  async function applyGifPreviewLoop(img, url, loop) {
    const fieldRoot = img.closest('.upload-field');
    if (!fieldRoot) return;
    let canvas = fieldRoot.querySelector('[data-gif-preview-canvas]');
    const stop = () => { if (canvas) { canvas.dataset.gifKey=''; canvas.hidden = true; canvas.style.display='none'; } };
    if (!url || mediaKindFor(url) !== 'gif') { stop(); img.hidden = !url; return; }
    // Loop ligado: GIF nativo (máxima compatibilidade/animação natural).
    if (loop) { stop(); img.hidden = false; if (!img.getAttribute('src')) img.src = url; return; }
    const can = !!(window.IgorCmsImages && 'ImageDecoder' in window);
    if (!can) { stop(); img.hidden = false; return; }
    if (!canvas) { canvas = document.createElement('canvas'); canvas.dataset.gifPreviewCanvas='1'; canvas.style.width='100%'; canvas.style.height='100%'; canvas.style.maxWidth='100%'; canvas.style.maxHeight='100%'; canvas.style.objectFit='contain'; canvas.style.display='block'; img.insertAdjacentElement('afterend', canvas); }
    const key = url + '|' + (loop ? '1' : '0');
    if (canvas.dataset.gifKey === key) { img.hidden = true; canvas.hidden=false; canvas.style.display=''; return; }
    canvas.dataset.gifKey = key;
    img.hidden = true; canvas.hidden = false; canvas.style.display = '';
    try {
      const support = await ImageDecoder.isTypeSupported('image/gif').catch(()=>false);
      if (!support) throw new Error('no');
      const res = await fetch(url, { cache: 'force-cache' });
      const buf = await res.arrayBuffer();
      const decoder = new ImageDecoder({ data: buf, type: 'image/gif' });
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      const frameCount = track.frameCount || 0;
      if (!frameCount) throw new Error('no frames');
      const ctx = canvas.getContext('2d');
      do {
        for (let i=0;i<frameCount;i++) {
          if (canvas.dataset.gifKey !== key || !canvas.isConnected) { try{decoder.close();}catch{} return; }
          const result = await decoder.decode({frameIndex:i});
          const frame = result.image;
          canvas.width = frame.displayWidth || frame.codedWidth;
          canvas.height = frame.displayHeight || frame.codedHeight;
          ctx.clearRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(frame,0,0);
          const duration = (frame.duration || 100000)/1000;
          frame.close();
          if (i < frameCount-1) await new Promise(r=>setTimeout(r, Math.max(20,duration)));
        }
        if (!loop) break;
        await new Promise(r=>setTimeout(r,20));
      } while (canvas.dataset.gifKey === key && canvas.isConnected);
      try{decoder.close();}catch{}
    } catch {
      if (canvas.dataset.gifKey === key) { canvas.hidden=true; canvas.style.display='none'; img.hidden=false; img.src = url; }
    }
  }

  function setPreview(root, hiddenName, url, clearButton = null) {
    const hidden = root.querySelector(`[name="${hiddenName}"]`);
    const fieldRoot = hidden?.closest('.upload-field');
    const img = fieldRoot?.querySelector('img') || $('f_' + hiddenName + '_preview') || root.querySelector('[id$="_preview"]');
    const video = fieldRoot?.querySelector('video') || $( 'f_' + hiddenName + '_preview_video');
    const targetPlaceholder = fieldRoot?.querySelector('.upload-placeholder') || $('f_' + hiddenName + '_placeholder') || root.querySelector('[id$="_placeholder"]');
    const isVideo = !!url && mediaKindFor(url) === 'video';
    const isGif = !!url && mediaKindFor(url) === 'gif';
    const form = hidden?.closest('form');
    const loopInput = form?.querySelector('input[name^="loop_"]');
    const loop = loopInput ? loopInput.checked : true;
    if (img) {
      revokePreview(img);
      if (url && !isVideo) { img.src = url; img.hidden = false; }
      else { img.removeAttribute('src'); img.hidden = true; }
    }
    if (video) {
      if (url && isVideo) { video.src = url; video.hidden = false; video.muted = true; video.loop = !!loop; video.autoplay = true; video.controls = true; try { video.play?.().catch(()=>{}); } catch {} }
      else { try { video.pause(); } catch {} video.removeAttribute('src'); video.load?.(); video.hidden = true; }
    }
    if (img && url && isGif) {
      applyGifPreviewLoop(img, url, !!loop);
    } else if (img) {
      const c = img.closest('.upload-field')?.querySelector('[data-gif-preview-canvas]');
      if (c) { c.dataset.gifKey=''; c.hidden=true; c.style.display='none'; }
      if (url && !isVideo) img.hidden = false;
    }
    const warn = form?.querySelector('[data-loop-warning]');
    if (warn) {
      if (isGif && !loop) {
        const can = !!(window.IgorCmsImages?.canControlGifLoop) || ('ImageDecoder' in window);
        warn.hidden = false;
        warn.textContent = can
          ? 'GIF com loop desativado: a prévia/site tentam reproduzir uma vez (quando suportado). Para controle total, prefira MP4/WebM.'
          : 'Este navegador não controla repetição de GIF. O GIF pode continuar em loop; para controle total use vídeo MP4/WebM.';
        warn.className = 'field-hint cms-loop-warning is-warning';
      } else if (isGif && loop) {
        warn.hidden = false; warn.textContent = 'GIF configurado para repetir continuamente.'; warn.className = 'field-hint cms-loop-warning';
      } else if (isVideo && !loop) {
        warn.hidden = false; warn.textContent = 'Vídeo configurado para tocar uma vez (sem loop).'; warn.className = 'field-hint cms-loop-warning';
      } else if (isVideo && loop) {
        warn.hidden = false; warn.textContent = 'Vídeo configurado para repetir continuamente (loop).'; warn.className = 'field-hint cms-loop-warning';
      } else { warn.hidden = true; warn.textContent = ''; warn.className = 'field-hint cms-loop-warning'; }
    }
    if (targetPlaceholder) targetPlaceholder.hidden = !!url;
    cmsDebug('preview', root.closest?.('form')?.dataset.key || hiddenName, url, { isVideo, isGif, loop });
    const button = clearButton || fieldRoot?.querySelector(`[data-clear-image=\"${hiddenName}\"]`);
    if (button) button.disabled = !url;
  }

  function mediaKindFor(fileOrUrl, mime = '') {
    const ext = ((String(fileOrUrl?.name || fileOrUrl || '').split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
    const type = String(mime || fileOrUrl?.type || '').toLowerCase();
    if (VIDEO_EXTENSIONS.includes(ext) || type.startsWith('video/')) return 'video';
    if (ext === 'gif' || type === 'image/gif') return 'gif';
    return 'image';
  }
  function allowsVideoForKind(kind) {
    return !['logo', 'logo-header', 'favicon', 'brand', 'partners'].includes(String(kind || '').toLowerCase());
  }
  function validateImageFile(file, kind = 'files') {
    if (!file) return;
    if (!file.size) throw new Error('O arquivo selecionado está vazio.');
    const isFavicon = String(kind || '').toLowerCase() === 'favicon';
    const allowedImages = isFavicon ? IMAGE_EXTENSIONS.concat(ICON_EXTENSIONS) : IMAGE_EXTENSIONS;
    const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const isVideo = VIDEO_EXTENSIONS.includes(ext) || String(file.type || '').toLowerCase().startsWith('video/');
    const isImage = allowedImages.includes(ext) || String(file.type || '').toLowerCase().startsWith('image/');
    if (isVideo && !allowsVideoForKind(kind)) throw new Error('Este campo aceita apenas imagens/GIFs. Vídeo não é compatível aqui.');
    if (isVideo) {
      if (file.size > 80 * 1024 * 1024) throw new Error('O vídeo ultrapassa o limite de 80 MB. Escolha um arquivo menor.');
      if (!VIDEO_EXTENSIONS.includes(ext)) throw new Error('Formato de vídeo não suportado. Envie MP4, WEBM ou MOV.');
    } else {
      if (file.size > MAX_IMAGE_BYTES) throw new Error('A imagem ultrapassa o limite de 25 MB. Escolha um arquivo menor.');
      if (!allowedImages.includes(ext)) throw new Error(isFavicon ? 'Formato não suportado. Envie JPG, PNG, WEBP, GIF, AVIF, ICO ou SVG.' : 'Formato não suportado. Envie JPG, PNG, WEBP, GIF ou AVIF.');
      if (file.type && !file.type.startsWith('image/')) throw new Error('O arquivo selecionado não é uma imagem válida.');
      if (isFavicon && ext === 'svg' && file.type && file.type !== 'image/svg+xml') throw new Error('O SVG selecionado não é uma imagem SVG válida.');
    }
    if (!isVideo && !isImage) throw new Error('Arquivo inválido.');
  }

  function rootMessage(root, message = '', type = '') {
    const target = root?.querySelector('.form-message, [data-field-status]');
    if (!target) return;
    target.textContent = message;
    target.classList.toggle('is-error', type === 'error');
    target.classList.toggle('is-success', type === 'success');
  }

  function setupUpload(root, fileName, hiddenName, kind, options = {}) {
    const fileInput = root.querySelector(`[name="${fileName}"]`);
    if (!fileInput) return;
    const fieldRoot = fileInput.closest('.upload-field') || root.querySelector(`[data-upload-field="${hiddenName}"]`);
    const info = fieldRoot?.querySelector('[data-upload-info]');
    const resetPreview = () => {
      const hidden = root.querySelector(`[name="${hiddenName}"]`);
      fileInput.value = '';
      fileInput._previewObjectUrl = '';
      setPreview(root, hiddenName, hidden?.value || '');
      if (info) { info.hidden = true; info.textContent = ''; }
      rootMessage(root, '');
    };
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        validateImageFile(file, kind);
        rootMessage(root, '');
        const objectUrl = URL.createObjectURL(file);
        const hidden = root.querySelector(`[name="${hiddenName}"]`);
        const currentValue = hidden?.value || '';
        // Keep the existing URL until a replacement has actually been uploaded; local preview is only visual.
        setPreview(root, hiddenName, objectUrl);
        if (hidden) hidden.dataset.previousUrl = currentValue;
        fileInput._previewObjectUrl = objectUrl;
        const imageTools = window.IgorCmsImages;
        const format = imageTools?.formatOf ? imageTools.formatOf(file.name, file.type) : (file.name.split('.').pop() || '').toUpperCase();
        const size = imageTools?.formatBytes ? imageTools.formatBytes(file.size) : Math.round(file.size / 1024) + ' KB';
        if (info) {
          info.hidden = false;
          info.textContent = [file.name, size, format].filter(Boolean).join(' · ');
        }
        rootMessage(root, 'Prévia local pronta. Clique em Salvar para publicar.', 'success');
        if (imageTools?.getImageDimensions) {
          imageTools.getImageDimensions(objectUrl, file.type || '').then(dimensions => {
            if (!info?.isConnected || fileInput._previewObjectUrl !== objectUrl) return;
            info.textContent = [file.name, dimensions?.label, format, size].filter(Boolean).join(' · ');
          });
        }
      } catch (error) {
        fileInput.value = '';
        fileInput._previewObjectUrl = '';
        const hidden = root.querySelector(`[name="${hiddenName}"]`);
        setPreview(root, hiddenName, hidden?.value || '');
        if (info) { info.hidden = true; info.textContent = ''; }
        rootMessage(root, errorMessage(error), 'error');
      }
    });
    root.querySelector(`[data-clear-image="${hiddenName}"]`)?.addEventListener('click', () => {
      if (options.resetOnly) { resetPreview(); return; }
      const hidden = root.querySelector(`[name="${hiddenName}"]`);
      if (hidden) hidden.value = '';
      fileInput.value = '';
      fileInput._previewObjectUrl = '';
      setPreview(root, hiddenName, '');
      if (info) { info.hidden = true; info.textContent = ''; }
      rootMessage(root, '');
    });
    // Kind is retained for call sites and documents the Storage folder used on submit.
    fileInput.dataset.uploadKind = kind;
  }

  async function uploadImage(file, kind = 'files') {
    if (!sb) throw new Error('Supabase não carregou. Verifique a conexão.');
    if (!adminAuthorized) throw new Error('Sessão de administrador não autorizada.');
    validateImageFile(file, kind);

    const { data: sessionData } = await sb.auth.getSession();
    if (!sessionData?.session) throw new Error('Sessão expirada. Entre novamente.');
    const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const folder = String(kind || 'files').replace(/[^a-z0-9-]/gi, '') || 'files';
    const pathName = `${folder}/${Date.now()}-${randomId()}.${ext}`;
    const { error } = await sb.storage.from(STORAGE_BUCKET).upload(pathName, file, {
      upsert: false,
      contentType: file.type || MIME_BY_EXTENSION[ext] || 'application/octet-stream',
      cacheControl: '3600'
    });
    if (error) throw new Error('Falha no upload: ' + errorMessage(error));
    const { data } = sb.storage.from(STORAGE_BUCKET).getPublicUrl(pathName);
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

  function mediaMarkup(url, options = {}) {
    const value = text(url).trim();
    if (!value) return options.placeholder || `<i data-lucide="${options.icon || 'image'}" aria-hidden="true"></i>`;
    const kind = mediaKindFor(value);
    if (kind === 'video' && options.allowVideo !== false) {
      return `<video src="${escapeHtml(value)}" class="${escapeHtml(options.className || '')}" muted playsinline loop controls preload="metadata"></video>`;
    }
    return `<img src="${escapeHtml(value)}" alt="${escapeHtml(options.alt || '')}" loading="lazy" decoding="async"${options.className ? ` class="${escapeHtml(options.className)}"` : ''}>`;
  }

  function imageOrPlaceholder(url, logo = false, icon = 'image') {
    return url
      ? mediaMarkup(url, { className: logo ? 'logo-image' : '', icon, allowVideo: !logo })
      : `<i data-lucide="${icon}" aria-hidden="true"></i>`;
  }

  function renderTeamCatalog() {
    const items = sortedItems('team');
    const addButton = `<button class="btn btn-primary" type="button" data-action="add"><i data-lucide="user-plus" aria-hidden="true"></i>Adicionar integrante</button>`;
    const activeCount = items.filter(({ item }) => itemActive(item)).length;
    const hiddenCount = items.length - activeCount;
    const stats = `<div class="team-admin-stats" aria-label="Resumo da equipe">
      <div class="team-admin-stat"><strong>${items.length}</strong><span>${items.length === 1 ? 'integrante' : 'integrantes'}</span></div>
      <div class="team-admin-stat"><strong>${activeCount}</strong><span>visíveis no site</span></div>
      <div class="team-admin-stat"><strong>${hiddenCount}</strong><span>ocultos</span></div>
    </div>`;

    let list = `<div class="team-admin-grid" id="entityGrid">`;
    if (!items.length) {
      list += `<div class="empty-state team-admin-empty"><i data-lucide="users" aria-hidden="true"></i><p><strong>Nenhum integrante cadastrado ainda.</strong><br>Adicione o primeiro integrante para montar a equipe no site.</p></div>`;
    }
    items.forEach(({ item, originalIndex, order }) => {
      const source = itemObject(item);
      const name = itemName(item, 'Sem nome');
      const role = text(source.role || source.cargo || source.especialidade).trim();
      const bio = text(source.bio || source.biografia || source.short || source.apresentacao).trim();
      const image = itemImage(item, 'team');
      const active = itemActive(item);
      const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('') || 'IG';
      const badge = `<span class="status${active ? '' : ' is-disabled'}">${active ? 'Visível no site' : 'Oculto'}</span>`;
      list += `
        <article class="team-admin-card${active ? '' : ' is-hidden-member'}">
          <div class="team-admin-media">
            ${image ? `<img src="${escapeHtml(image)}" alt="Foto de ${escapeHtml(name)}" loading="lazy" decoding="async">` : `<div class="team-admin-avatar" aria-hidden="true"><span>${escapeHtml(initials)}</span></div>`}
            <span class="team-admin-order">#${numberOr(order, originalIndex + 1)}</span>
          </div>
          <div class="team-admin-body">
            <div class="team-admin-head">
              <div class="team-admin-title">
                <p class="team-admin-label">Integrante</p>
                <h3>${escapeHtml(name)}</h3>
                <p class="team-admin-role">${escapeHtml(role || 'Cargo não informado')}</p>
              </div>
              ${badge}
            </div>
            <p class="team-admin-bio">${escapeHtml(bio || 'Nenhuma biografia cadastrada.')}</p>
            <div class="team-admin-meta">
              <span><i data-lucide="arrow-up-down" aria-hidden="true"></i>Ordem ${numberOr(order, originalIndex + 1)}</span>
              <span><i data-lucide="${image ? 'image' : 'image-off'}" aria-hidden="true"></i>${image ? 'Com foto' : 'Sem foto'}</span>
            </div>
            <div class="card-actions team-admin-actions">
              <button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-index="${originalIndex}"><i data-lucide="pencil" aria-hidden="true"></i>Editar</button>
              <button class="btn btn-danger-soft btn-sm" type="button" data-action="delete" data-index="${originalIndex}"><i data-lucide="trash-2" aria-hidden="true"></i>Excluir</button>
            </div>
          </div>
        </article>`;
    });
    list += `</div>`;
    return page('team', stats + list, addButton);
  }

  function renderCatalog(section) {
    if (section === 'team') return renderTeamCatalog();
    const meta = ENTITY[section];
    const items = sortedItems(meta.key);
    const activeCount = items.filter(({ item }) => itemActive(item)).length;
    const hiddenCount = items.length - activeCount;
    const addButton = `<button class="btn btn-primary" type="button" data-action="add"><i data-lucide="plus" aria-hidden="true"></i>${escapeHtml(meta.addLabel)}</button>`;
    const stats = `<div class="entity-summary" aria-label="Resumo">
      <div class="entity-stat"><strong>${items.length}</strong><span>${items.length === 1 ? 'item cadastrado' : 'itens cadastrados'}</span></div>
      <div class="entity-stat"><strong>${activeCount}</strong><span>visíveis no site</span></div>
      <div class="entity-stat"><strong>${hiddenCount}</strong><span>ocultos</span></div>
    </div>`;

    let list = `<div class="catalog-grid" id="entityGrid">`;
    if (!items.length) {
      list += `<div class="empty-state"><i data-lucide="${section === 'gallery' ? 'images' : section === 'services' ? 'wrench' : 'handshake'}" aria-hidden="true"></i><p><strong>${escapeHtml(meta.empty)}</strong><br>Use o botão acima para cadastrar o primeiro item.</p></div>`;
    }
    items.forEach(({ item, originalIndex, order }) => {
      const source = itemObject(item);
      const name = itemName(item, section === 'gallery' ? 'Imagem sem nome' : 'Sem nome');
      const description = section === 'services'
        ? text(source.description).trim()
        : section === 'partners'
          ? text(source.url || source.link).trim()
          : itemDescription(item);
      const image = itemImage(item, meta.key);
      const active = itemActive(item);
      const kicker = section === 'gallery' ? 'Imagem da galeria' : section === 'services' ? 'Serviço' : 'Parceiro';
      const metaLine = section === 'gallery'
        ? `<span><i data-lucide="arrow-up-down" aria-hidden="true"></i>Ordem ${numberOr(order, originalIndex + 1)}</span><span><i data-lucide="${image ? 'image' : 'image-off'}" aria-hidden="true"></i>${image ? 'Imagem cadastrada' : 'Sem imagem'}</span>`
        : section === 'services'
          ? `<span><i data-lucide="arrow-up-down" aria-hidden="true"></i>Ordem ${numberOr(order, originalIndex + 1)}</span><span><i data-lucide="${image ? 'image' : 'image-off'}" aria-hidden="true"></i>${image ? 'Com imagem' : 'Sem imagem'}</span>`
          : `<span><i data-lucide="arrow-up-down" aria-hidden="true"></i>Ordem ${numberOr(order, originalIndex + 1)}</span><span><i data-lucide="${description ? 'link' : 'unlink'}" aria-hidden="true"></i>${description ? 'Com link' : 'Sem link'}</span>`;
      list += `
        <article class="catalog-card${active ? '' : ' is-hidden-item'}">
          <div class="catalog-media">
            ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(name)}" loading="lazy" decoding="async"${section === 'partners' ? ' class="logo-image"' : ''}>` : `<div class="catalog-placeholder"><i data-lucide="${section === 'partners' ? 'handshake' : section === 'services' ? 'wrench' : 'image'}" aria-hidden="true"></i><span>Sem imagem</span></div>`}
            <span class="catalog-order">#${numberOr(order, originalIndex + 1)}</span>
          </div>
          <div class="catalog-body">
            <div class="catalog-head">
              <div style="min-width:0">
                <p class="catalog-kicker">${kicker}</p>
                <h3>${escapeHtml(name)}</h3>
              </div>
              <span class="status${active ? '' : ' is-disabled'}">${active ? 'Visível' : 'Oculto'}</span>
            </div>
            <p class="catalog-text">${escapeHtml(description || (section === 'gallery' ? 'Sem descrição.' : section === 'services' ? 'Sem descrição cadastrada.' : 'Sem link cadastrado.'))}</p>
            <div class="catalog-meta">${metaLine}</div>
            <div class="catalog-actions card-actions">
              <button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-index="${originalIndex}"><i data-lucide="pencil" aria-hidden="true"></i>Editar</button>
              <button class="btn btn-danger-soft btn-sm" type="button" data-action="delete" data-index="${originalIndex}"><i data-lucide="trash-2" aria-hidden="true"></i>Excluir</button>
            </div>
          </div>
        </article>`;
    });
    list += `</div>`;
    return page(section, stats + list, addButton);
  }

  function renderReviews() {
    const items = sortedItems('reviews');
    const activeCount = items.filter(({ item }) => itemActive(item)).length;
    const hiddenCount = items.length - activeCount;
    const add = `<button class="btn btn-primary" type="button" data-action="add"><i data-lucide="plus" aria-hidden="true"></i>Adicionar avaliação</button>`;
    const stats = `<div class="entity-summary" aria-label="Resumo">
      <div class="entity-stat"><strong>${items.length}</strong><span>${items.length === 1 ? 'avaliação cadastrada' : 'avaliações cadastradas'}</span></div>
      <div class="entity-stat"><strong>${activeCount}</strong><span>visíveis no site</span></div>
      <div class="entity-stat"><strong>${hiddenCount}</strong><span>ocultas</span></div>
    </div>`;
    let list = `<div class="reviews-admin-list" id="entityGrid">`;
    if (!items.length) list += `<div class="empty-state"><i data-lucide="star" aria-hidden="true"></i><p><strong>Nenhuma avaliação cadastrada.</strong><br>Adicione avaliações para exibir no site.</p></div>`;
    items.forEach(({ item, originalIndex, order }) => {
      const source = itemObject(item);
      const name = text(source.name || source.nome || 'Avaliação').trim();
      const body = text(source.text || source.texto).trim();
      const rating = Math.max(0, Math.min(5, numberOr(source.rating ?? source.nota, 0)));
      const stars = '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));
      const image = itemImage(item, 'reviews');
      const active = itemActive(item);
      list += `<article class="review-admin-card${image ? '' : ' review-admin-card--no-image'}${active ? '' : ' is-hidden-item'}">
        <div class="review-admin-media">${image ? `<img src="${escapeHtml(image)}" alt="Foto de ${escapeHtml(name)}" loading="lazy" decoding="async">` : '<i data-lucide="user-round" aria-hidden="true"></i>'}</div>
        <div class="review-admin-copy">
          <div class="review-admin-top">
            <div style="min-width:0"><p class="catalog-kicker">Avaliação #${numberOr(order, originalIndex + 1)}</p><h3>${escapeHtml(name)}</h3></div>
            <span class="status${active ? '' : ' is-disabled'}">${active ? 'Visível' : 'Oculta'}</span>
          </div>
          <div class="review-admin-stars" aria-label="Nota ${rating} de 5">${stars} <span style="color:var(--muted);font-size:.74rem;letter-spacing:normal">${escapeHtml(rating)}/5</span></div>
          <p>${escapeHtml(body || 'Sem texto cadastrado.')}</p>
        </div>
        <div class="review-admin-actions">
          <button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-index="${originalIndex}"><i data-lucide="pencil" aria-hidden="true"></i>Editar</button>
          <button class="btn btn-danger-soft btn-sm" type="button" data-action="delete" data-index="${originalIndex}"><i data-lucide="trash-2" aria-hidden="true"></i>Excluir</button>
        </div>
      </article>`;
    });
    list += `</div>`;
    return page('reviews', stats + list, add);
  }

  function page(section, body, actions = '') {
    const meta = SECTION_META[section];
    return `<section class="page-section" data-section-page="${section}"><div class="page-header"><div><p class="eyebrow">${escapeHtml(meta.title)}</p><h2>${escapeHtml(meta.title)}</h2><p>${escapeHtml(meta.subtitle)}</p></div><div class="page-actions">${actions}</div></div>${body}</section>`;
  }

  function renderOverview() {
    const company = text(currentConfig.name || 'Igor Auto Elétrica').trim();
    const logo = text(currentConfig.headerLogo || currentConfig.logo).trim();
    const shortcuts = ['siteContent','gallery', 'services', 'team', 'reviews', 'partners', 'settings'];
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

  let settingsCategory = '';

  function renderSettings() {
    const current = currentConfig || {};
    const sectionState = asObject(current.sections);
    const categories = [
      { id: 'identidade', icon: 'palette', title: 'Identidade visual', desc: 'Logos, favicon, cores e tipografia.' },
      { id: 'estrutura', icon: 'layout-template', title: 'Estrutura do site', desc: 'Configurações globais de estrutura/exibição.' }
    ];
    const active = categories.find(c => c.id === settingsCategory);

    const cards = `<div class="cms-stage-heading"><div><p class="cms-step">Categorias</p><h3>Escolha uma categoria</h3><p>Configurações globais de identidade e estrutura (sem conteúdo de páginas).</p></div></div>
      <div class="cms-section-grid settings-cat-grid">
        ${categories.map(c => `
          <button type="button" class="cms-section-card settings-cat-card2" data-settings-cat="${c.id}">
            <span class="cms-section-icon"><i data-lucide="${c.icon}" aria-hidden="true"></i></span>
            <span class="cms-section-copy"><strong>${escapeHtml(c.title)}</strong><small>${escapeHtml(c.desc)}</small></span>
            <span class="cms-section-open">Abrir <i data-lucide="chevron-right" aria-hidden="true"></i></span>
          </button>`).join('')}
      </div>
      <p class="cms-global-note"><i data-lucide="info" aria-hidden="true"></i><span>Textos, menu, botão do topo, contato e mídias das páginas ficam em <button type="button" class="btn btn-ghost btn-sm" data-goto="siteContent" style="margin-left:6px;vertical-align:middle">Conteúdo do Site</button>.</span></p>`;

    const workspaceHead = (title, desc) => `
      <div class="cms-breadcrumb"><button type="button" class="cms-back" data-settings-back><i data-lucide="arrow-left" aria-hidden="true"></i>Configurações Gerais</button><span aria-hidden="true">/</span><strong>${escapeHtml(title)}</strong></div>
      <div class="cms-workspace-head"><div><p class="cms-step">Categoria</p><h3>${escapeHtml(title)}</h3><p>${escapeHtml(desc)}</p></div></div>`;

    const identidade = `
      ${workspaceHead('Identidade visual', 'Logos, favicon, cores e tipografia global.')}
      <div class="cms-field-groups">
        <section class="cms-field-group"><div class="cms-group-head"><h4>Logos</h4><span>global</span></div>
          <div class="cms-field"><div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Logo oficial</span><h4>Logo principal</h4><p>Logo oficial usada pelo site. A logo exibida no cabeçalho pode ser personalizada separadamente em Conteúdo do Site &gt; Cabeçalho do site.</p></div></div>
            ${renderUploadForSettings('logo', 'Selecionar logo principal', text(current.logo), 'logo', { logo: true, hint: 'PNG/JPG/WEBP/GIF/AVIF até 25 MB. Prefira PNG com fundo transparente quando for o caso.' })}
          </div>
          <div class="cms-field"><div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Versão do cabeçalho</span><h4>Logo do cabeçalho</h4><p>Para não duplicar, a logo do cabeçalho é editada no local onde ela aparece: Conteúdo do Site &gt; Cabeçalho do site.</p></div></div>
            <button type="button" class="btn btn-secondary btn-sm" data-goto="siteContent">Abrir Conteúdo do Site</button>
          </div>
        </section>
        <section class="cms-field-group"><div class="cms-group-head"><h4>Favicon</h4><span>global</span></div>
          <div class="cms-field"><div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Ícone</span><h4>Favicon</h4><p>Ícone da aba do navegador. Recomendado quadrado (32x32 ou 512x512), em PNG, ICO ou SVG.</p></div></div>
            ${renderUploadForSettings('favicon', 'Selecionar favicon', text(current.favicon), 'favicon', { logo: true, hint: 'PNG, JPG, WEBP, GIF, AVIF, ICO ou SVG até 25 MB.' })}
          </div>
        </section>
        <section class="cms-field-group"><div class="cms-group-head"><h4>Cores</h4><span>global</span></div>
          <div class="cms-field"><div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Paleta</span><h4>Cores do site</h4><p>Ajuste as cores principais da identidade.</p></div></div>
            <div class="field-row">
              <div class="field"><label for="setBlue">Cor principal</label><input id="setBlue" name="blue" type="color" value="${normalizeColor(current.blue || current.customTheme?.primary, '#0b2035')}"><small class="field-hint">Áreas estruturais/escuras.</small></div>
              <div class="field"><label for="setYellow">Cor de destaque</label><input id="setYellow" name="yellow" type="color" value="${normalizeColor(current.yellow || current.customTheme?.accent, '#f2a51a')}"><small class="field-hint">Destaques e botões.</small></div>
            </div>
          </div>
        </section>
        <section class="cms-field-group"><div class="cms-group-head"><h4>Tipografia</h4><span>informação</span></div>
          <div class="cms-field"><div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Tipografia</span><h4>Fontes</h4><p>O site usa a tipografia padrão do tema (Manrope / Instrument Serif). Não há campo de fonte salvo no config atual, para evitar configuração quebrada.</p></div></div></div>
        </section>
      </div>`;

    const estrutura = `
      ${workspaceHead('Estrutura do site', 'Configurações globais de exibição/estrutura.')}
      <div class="cms-field-groups">
        <section class="cms-field-group"><div class="cms-group-head"><h4>Seções da página inicial</h4><span>${SECTION_DEFINITIONS.length} opções</span></div>
          <div class="cms-field"><div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Visibilidade</span><h4>Exibição das seções</h4><p>Marque as seções que devem aparecer. O conteúdo salvo não é apagado.</p></div></div>
            <div class="settings-check-grid">
              ${SECTION_DEFINITIONS.map(section => checkbox('section_' + section.key, section.label, sectionState[section.key] !== false)).join('')}
            </div>
          </div>
        </section>
      </div>`;

    const panelBlock = (id, html) => `
      <div class="cms-section-workspace settings-workspace" data-settings-panel-wrap="${id}" ${settingsCategory === id ? '' : 'hidden'}>
        ${html}
      </div>`;

    const home = `<div class="settings-home" ${settingsCategory ? 'hidden' : ''}>${cards}</div>`;
    const allPanels = panelBlock('identidade', identidade) + panelBlock('estrutura', estrutura);

    return `<div class="settings-layout">${home}${allPanels}<p id="settingsMessage" class="form-message" role="alert" aria-live="polite"></p></div>`;
  }

  /* ---------------- Conteúdo do Site: página → seção → campo ---------------- */
  const CONTENT_TEXT_SELECTOR = '[data-cms],[data-cms-text],[id],h1,h2,h3,h4,h5,h6,p,li,.kicker,.lede,.link-arrow,.header-cta,.btn,a,button,small,figcaption,b,strong,.hero-meta span,.visual-label span,.space-feature span,.space-feature b,.space-tile span,.space-tile b';
  const CONTENT_IGNORE_IDS = new Set([
    'progress', 'backTop', 'year', 'cfg', 'galleryStatus', 'galleryEmpty', 'reviewsListEmpty',
    'reviewsList', 'teamEmpty', 'teamGrid', 'partnersEmpty', 'partnersTrack', 'noPano',
    'tour360Loading', 'tour360LoadingText', 'tour360Retry', 'tour360Hint', 'tour360Instructions',
    'zoomLabel', 'zoomOut', 'zoomIn', 'zoomReset', 'zoomFull', 'tour360Popup', 'tour360PopupClose',
    'tour360PopupMedia', 'tour360PopupKicker', 'tour360PopupTitle', 'tour360PopupText', 'hotspotList',
    'mapFrame', 'mapShell', 'contactPhone', 'contactEmail', 'contactHours', 'contactAddress',
    'contactAddressBrief', 'contactInsta'
  ]);
  const CONTACT_TEXT_IDS = new Set(['contactPhone', 'contactEmail', 'contactHours', 'contactAddress', 'contactAddressBrief', 'contactInsta']);
  const CONTACT_FIELDS = [
    { configKey: 'phone', label: 'WhatsApp', fallbackId: 'contactPhone' },
    { configKey: 'email', label: 'E-mail', fallbackId: 'contactEmail' },
    { configKey: 'insta', label: 'Instagram', fallbackId: 'contactInsta' },
    { configKey: 'hours', label: 'Horário de atendimento', fallbackId: 'contactHours' },
    { configKey: 'addressBrief', label: 'Localização curta', fallbackId: 'contactAddressBrief' },
    { configKey: 'address', label: 'Endereço completo', fallbackId: 'contactAddress' }
  ];

  function pageLabel(page) { return SITE_PAGES.find(item => item.page === page)?.label || page; }
  function cmsKeyTools() { return window.IgorCmsKeys; }
  function cmsExcluded(el) { const tools = cmsKeyTools(); return tools?.excludedCmsElement ? tools.excludedCmsElement(el) : !!el.closest('.team-card,.team-photo,.team-modal,.review-card,.review-list,.partner-item,.partners-marquee,.gallery-grid,.gallery-item,.service-card,.service-showcase,.service-detail,.service-detail-media,.logo-placement-slot,.brand-mark,.skip-link,.pano-controls,.tour360-popup,.tour360-hotspots,.lightbox,#progress,#backTop,.floating-wa,#year,#cfg'); }
  function cmsHidden(el) { return !!el.closest('[hidden],[aria-hidden="true"]'); }
  function normalizeText(value) { return text(value).replace(/\s+/g, ' ').trim(); }
  function shortText(value, limit = 120) { const clean = normalizeText(value); return clean.length > limit ? clean.slice(0, limit - 1).trimEnd() + '…' : clean; }
  function safeImageUrl(value) { const url = text(value).trim(); return /^https?:\/\//i.test(url) || url.startsWith('/') || url.startsWith('assets/') ? url : ''; }
  function coercedOverrideText(raw) {
    if (raw == null) return '';
    if (typeof raw === 'string') return raw;
    if (typeof raw === 'object' && typeof raw.text === 'string') return raw.text;
    return '';
  }
  function findOverride(keys, map) {
    const source = asObject(map);
    for (const key of asArray(keys)) {
      if (Object.prototype.hasOwnProperty.call(source, key)) return { key, raw: source[key] };
    }
    return null;
  }
  function configTextValue(config, key, fallback) {
    const raw = config?.[key];
    if (raw == null || typeof raw === 'object') return text(fallback);
    const value = String(raw);
    return value === '' ? text(fallback) : value;
  }
  function hasConfigText(config, key) {
    const raw = config?.[key];
    return raw != null && typeof raw !== 'object' && String(raw).trim() !== '';
  }
  function isDecorativeNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (!/^(SPAN|I|SVG|IMG)$/.test(node.tagName)) return false;
    const value = normalizeText(node.textContent);
    return !value || /^[↗→›←−+×⤢↺]$/.test(value);
  }
  function directTextOf(el) {
    const direct = [...el.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join(' ');
    const value = normalizeText(direct);
    if (value) return value;
    const clone = el.cloneNode(true);
    [...clone.children].forEach(child => { if (isDecorativeNode(child)) child.remove(); });
    return normalizeText(clone.textContent);
  }

  function contextualLabel(base, el, limit = 46) {
    const value = shortText(el.textContent, limit).replace(/\s*[↗→›←]+\s*$/g, '').trim();
    return value ? base + ' · ' + value : base;
  }

  function textFieldMeta(el) {
    const tag = el.tagName.toLowerCase();
    if (el.classList.contains('kicker')) return { type: 'Chamada / legenda', label: contextualLabel('Chamada', el) };
    if (tag === 'h1') return { type: 'Título principal', label: contextualLabel('Título principal', el) };
    if (/^h[2-6]$/.test(tag)) return { type: 'Título', label: contextualLabel('Título', el) };
    if (tag === 'button' || tag === 'a' || el.getAttribute('role') === 'button') return { type: 'Botão / link', label: contextualLabel('Botão / link', el) };
    if (tag === 'li') return { type: 'Item de lista', label: contextualLabel('Item de lista', el) };
    if (tag === 'figcaption') return { type: 'Legenda da imagem', label: contextualLabel('Legenda da imagem', el) };
    if (tag === 'small') return { type: 'Legenda', label: contextualLabel('Legenda', el) };
    if (el.classList.contains('lede')) return { type: 'Frase de destaque', label: contextualLabel('Frase de destaque', el) };
    if (tag === 'b' || tag === 'strong') return { type: 'Destaque', label: contextualLabel('Destaque', el) };
    return { type: 'Texto / descrição', label: contextualLabel('Texto', el) };
  }

  function sectionInfoFor(el, doc) {
    const section = el.closest('section,header,footer');
    if (!section) return { id: 'page-content', label: 'Conteúdo da página', order: 0 };
    const all = [...doc.querySelectorAll('section,header,footer')];
    const position = Math.max(0, all.indexOf(section));
    const raw = String(section.dataset.section || section.id || '').toLowerCase();
    let label = CONTENT_SECTION_LABELS[raw] || '';
    if (!label) {
      if (section.classList.contains('page-hero')) label = 'Topo da página';
      else if (section.classList.contains('final-cta')) label = 'Chamada final';
      else {
        const labelled = section.getAttribute('aria-labelledby');
        const heading = (labelled && doc.getElementById(labelled)) || section.querySelector('h1,h2,h3');
        label = shortText(heading?.textContent, 80) || ('Bloco de conteúdo ' + (position + 1));
      }
    }
    const base = String(section.id || section.dataset.section || (section.className || '').split(/\s+/).filter(Boolean)[0] || ('section-' + position))
      .toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'secao';
    return { id: base + '-' + position, label, order: position };
  }

  function readPageDefaults(doc) {
    const header = doc.querySelector('header');
    const footer = doc.querySelector('footer');
    const headerText = selector => shortText(header?.querySelector(selector)?.textContent, 200);
    const footerText = footer?.querySelector('#fText') || footer?.querySelector('.footer-bottom > span') || footer?.querySelector('.footer-bottom span');
    const instaText = shortText(footer?.querySelector('.footer-instagram')?.textContent, 160).replace(/^Instagram\s*/i, '').trim();
    const contact = {};
    CONTACT_FIELDS.forEach(field => { contact[field.configKey] = shortText(doc.getElementById(field.fallbackId)?.textContent, 240).replace(/\s*[↗→]+\s*$/g, ''); });
    return {
      name: headerText('#nm') || headerText('.brand-name b') || 'Igor Auto Elétrica',
      nameSubtitle: headerText('#nmSubtitle') || headerText('.brand-name small') || 'Elétrica Automotiva',
      footer: shortText(footerText?.textContent, 500),
      insta: instaText,
      contact
    };
  }

  function readPageNavigation(doc) {
    const anchors = [...doc.querySelectorAll('#menuPrincipal a')];
    return anchors.map((anchor, index) => ({
      id: text(anchor.id).trim() || ('nav-' + (index + 1)),
      label: shortText(directTextOf(anchor) || anchor.textContent, 100),
      href: text(anchor.getAttribute('href')).trim(),
      target: text(anchor.getAttribute('target')).trim(),
      className: text(anchor.className).trim(),
      visible: true,
      order: index + 1
    })).filter(item => item.label || item.href);
  }

  async function scanPublicPage(page) {
    const response = await fetch(page, { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível abrir ' + page + ' (HTTP ' + response.status + ').');
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tools = cmsKeyTools();
    const items = [];
    let sequence = 0;

    doc.querySelectorAll(CONTENT_TEXT_SELECTOR).forEach(el => {
      if (cmsExcluded(el) || cmsHidden(el) || el.closest('header,footer')) return;
      if (CONTENT_IGNORE_IDS.has(el.id) || el.classList.contains('sr-only')) return;
      const tag = el.tagName;
      const explicit = el.dataset?.cms || el.dataset?.cmsText;
      if (!explicit && !['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'LI', 'A', 'BUTTON', 'SMALL', 'B', 'STRONG', 'FIGCAPTION', 'SPAN'].includes(tag)) return;
      if (tag === 'SPAN' && !explicit && !el.matches('.kicker,.lede,.link-arrow,.hero-meta span,.visual-label span,.space-feature span,.space-tile span')) return;
      if ((tag === 'B' || tag === 'STRONG') && el.closest('p,li,h1,h2,h3,h4,h5,h6,button')) return;
      if ((tag === 'A' || tag === 'BUTTON') && el.querySelector('a,button,h1,h2,h3,h4,h5,h6,p,.link-arrow,b,strong')) return;
      if (tag === 'LI' && el.querySelector('h1,h2,h3,h4,h5,h6,p')) return;
      if (tag === 'SMALL' && el.closest('p,li,h1,h2,h3,h4,h5,h6')) return;
      const value = tag === 'A' || tag === 'BUTTON' ? directTextOf(el) : normalizeText(el.textContent);
      if (!value) return;
      const duplicateChild = [...el.querySelectorAll(CONTENT_TEXT_SELECTOR)].find(child => !cmsExcluded(child) && !cmsHidden(child) && normalizeText(child.textContent) === normalizeText(el.textContent));
      if (duplicateChild && !el.matches('h1,h2,h3,h4,h5,h6,p,li,button,a,.kicker')) return;
      const section = sectionInfoFor(el, doc);
      const meta = textFieldMeta(el);
      const key = tools?.keyFor ? tools.keyFor(el, 'text', page) : (el.id ? page + '#' + el.id : page + ':text:' + sequence);
      const keyList = tools?.keysFor ? tools.keysFor(el, 'text', page) : [key];
      items.push({
        kind: 'texts', key, keys: keyList, id: el.id || '', name: meta.label, label: meta.label, type: meta.type,
        current: value, defaultValue: value, alt: '', page, pageLabel: pageLabel(page),
        sectionId: section.id, section: section.label, order: section.order * 10000 + sequence,
        element: tag.toLowerCase(), hint: ''
      });
      sequence += 1;
    });

    doc.querySelectorAll('img').forEach(el => {
      if (cmsExcluded(el) || el.closest('header,footer')) return;
      const src = el.getAttribute('src') || el.currentSrc || '';
      if (!src || src.startsWith('data:')) return;
      const section = sectionInfoFor(el, doc);
      const alt = el.getAttribute('alt') || '';
      const fileName = (() => { try { return decodeURIComponent(src.split('/').pop().split('?')[0]) || 'imagem'; } catch { return 'imagem'; } })();
      const imageLabel = 'Imagem · ' + (alt ? shortText(alt, 46) : fileName);
      const key = tools?.keyFor ? tools.keyFor(el, 'image', page) : (el.id ? page + '#' + el.id : page + ':image:' + sequence);
      const keyList = tools?.keysFor ? tools.keysFor(el, 'image', page) : [key];
      items.push({
        kind: 'images', key, keys: keyList, id: el.id || '', name: alt || 'Imagem da seção ' + section.label,
        label: imageLabel, type: 'Imagem', current: src, defaultValue: src, original: src, alt,
        page, pageLabel: pageLabel(page), sectionId: section.id, section: section.label,
        order: section.order * 10000 + sequence, element: 'img',
        width: numberOr(el.getAttribute('width'), 0), height: numberOr(el.getAttribute('height'), 0), hint: ''
      });
      cmsDebug('scan', key, src, { page, section: section.label });
      sequence += 1;
    });

    return { page, items, nav: readPageNavigation(doc), defaults: readPageDefaults(doc) };
  }

  async function loadSiteContentScan(page, force = false) {
    if (!force && siteContentScanCache.has(page)) return siteContentScanCache.get(page);
    const scan = await scanPublicPage(page);
    siteContentScanCache.set(page, scan);
    return scan;
  }

  function navigationSource(config, scan) {
    const configured = asArray(config?.navigation).length ? asArray(config.navigation) : asArray(config?.navLinks);
    const source = configured.length ? configured : asArray(scan?.nav);
    return source.map((raw, index) => {
      const item = itemObject(raw);
      return {
        ...item,
        id: text(item.id).trim() || 'nav-' + (index + 1),
        label: text(item.label || item.name || item.text).trim(),
        href: text(item.href || item.url).trim(),
        target: text(item.target).trim(),
        className: text(item.className || item.class).trim(),
        visible: item.visible !== false && item.active !== false,
        order: numberOr(item.order, index + 1)
      };
    }).filter(item => item.label || item.href)
      .sort((a, b) => a.order - b.order)
      .map((item, index) => ({ ...item, order: index + 1 }));
  }

  function makeConfigTextItem(config, options) {
    const hasValue = hasConfigText(config, options.configKey);
    return {
      kind: 'texts', key: 'config:' + options.configKey, keys: [], id: 'config-' + options.configKey,
      configKey: options.configKey, configAliases: options.aliases || [], configKind: '',
      name: options.label, label: options.label, type: options.type || 'Configuração',
      current: hasValue ? String(config[options.configKey]) : text(options.fallback), defaultValue: text(options.fallback),
      hasOverride: hasValue, page: options.page, pageLabel: pageLabel(options.page),
      sectionId: options.sectionId, section: options.section, order: options.order,
      element: 'config', global: !!options.global, required: !!options.required,
      hint: options.hint || 'Salvo na configuração principal do site.'
    };
  }

  function buildSpecialItems(page, scan, config) {
    const items = [];
    if (page === 'index.html') {
      // Cabeçalho (conteúdo visível do site) - reaproveita chaves existentes.
      const headerSection = 'Cabeçalho do site';
      const headerLogo = text(config.headerLogo).trim();
      const fallbackLogo = text(config.logo).trim();
      items.push({
        kind: 'images', key: 'config:headerLogo', keys: [], configKey: 'headerLogo', configKind: 'configImage',
        label: 'Logo do cabeçalho', name: 'Logo exibida no topo do site', type: 'Imagem',
        current: headerLogo || fallbackLogo, defaultValue: fallbackLogo, original: fallbackLogo,
        alt: text(config.name || 'Igor Auto Elétrica').trim(), hasOverride: !!headerLogo,
        page, pageLabel: pageLabel(page), sectionId: 'global-header', section: headerSection, order: -2000,
        element: 'config', global: true, hint: 'Altera somente a logo do cabeçalho. Se remover, usa a logo principal (Configurações Gerais > Identidade Visual).'
      });
      items.push(makeConfigTextItem(config, { page, sectionId: 'global-header', section: headerSection, order: -1990, label: 'Nome da empresa', configKey: 'name', fallback: scan.defaults.name, type: 'Texto', global: true, required: true, hint: 'Nome exibido no cabeçalho e no site.' }));
      items.push(makeConfigTextItem(config, { page, sectionId: 'global-header', section: headerSection, order: -1980, label: 'Descrição / subtítulo', configKey: 'nameSubtitle', fallback: scan.defaults.nameSubtitle, type: 'Texto', global: true, hint: 'Linha abaixo do nome da marca no cabeçalho.' }));
      items.push(makeConfigTextItem(config, { page, sectionId: 'global-header', section: headerSection, order: -1970, label: 'Texto do botão do topo', configKey: 'headerButtonText', fallback: 'Fale conosco', type: 'Botão', global: true, hint: 'Texto do botão principal do cabeçalho.' }));
      items.push(makeConfigTextItem(config, { page, sectionId: 'global-header', section: headerSection, order: -1960, label: 'Link do botão do topo', configKey: 'headerButtonLink', fallback: 'contato.html', type: 'Link', global: true, hint: 'Destino do botão do cabeçalho (página, âncora, WhatsApp ou URL).' }));

      const nav = navigationSource(config, scan);
      const navConfigured = asArray(config.navigation).length > 0 || asArray(config.navLinks).length > 0;
      nav.forEach((navItem, index) => {
        const navLabel = navItem.label || ('Link ' + (index + 1));
        items.push({
          kind: 'texts', key: 'nav:' + index, keys: [], id: 'nav-' + index, configKind: 'navigation',
          navIndex: index, name: navLabel, label: 'Item do menu · ' + navLabel,
          type: 'Menu', current: navLabel, defaultValue: navLabel, hasOverride: navConfigured,
          page, pageLabel: pageLabel(page), sectionId: 'global-header', section: headerSection,
          order: -1950 + index, element: 'nav', global: true, required: true,
          hint: 'Destino atual: ' + (navItem.href || 'não definido') + ' · altere o texto do item aqui; estrutura/ordem completa em Configurações se necessário.'
        });
      });

      // Contato e rodapé (conteúdo exibido no site)
      const contactSection = 'Contato e rodapé';
      const contactFields = [
        { configKey: 'phone', label: 'WhatsApp', fallback: scan.defaults.contact.phone || '' },
        { configKey: 'email', label: 'E-mail', fallback: scan.defaults.contact.email || '' },
        { configKey: 'insta', label: 'Instagram', fallback: scan.defaults.insta || '' },
        { configKey: 'hours', label: 'Horário de atendimento', fallback: scan.defaults.contact.hours || '' },
        { configKey: 'addressBrief', label: 'Localização curta', fallback: scan.defaults.contact.addressBrief || '' },
        { configKey: 'address', label: 'Endereço completo', fallback: scan.defaults.contact.address || '' },
        { configKey: 'footer', label: 'Texto do rodapé', fallback: scan.defaults.footer || '', aliases: ['footerText'] }
      ];
      contactFields.forEach((field, index) => {
        items.push(makeConfigTextItem(config, {
          page, sectionId: 'global-contact', section: contactSection, order: 100000 + index,
          label: field.label, configKey: field.configKey, aliases: field.aliases || [], fallback: field.fallback,
          type: 'Contato/rodapé', global: true, hint: 'Conteúdo exibido no site (global).'
        }));
      });
    }
    return items;
  }

  function decorateScannedItem(source, page, config) {
    const item = { ...source, keys: [...asArray(source.keys)] };
    const foundText = item.kind === 'texts' ? findOverride(item.keys, config?.contentOverrides) : null;
    const mappedKey = item.kind === 'texts' && item.id ? INDEX_TEXT_CONFIG[item.id] : '';
    if (mappedKey) {
      item.configKey = mappedKey;
      item.configAliases = mappedKey === 'footer' ? ['footerText'] : [];
      if (foundText) {
        item.hasOverride = true;
        item.current = coercedOverrideText(foundText.raw);
        item.overrideKey = foundText.key;
      } else if (hasConfigText(config, mappedKey)) {
        item.hasOverride = true;
        item.current = String(config[mappedKey]);
      } else {
        item.hasOverride = false;
        item.current = item.defaultValue;
      }
      const label = INDEX_TEXT_LABELS[item.id];
      if (label) { item.label = label; item.name = label; }
      item.type = 'Configuração';
      item.hint = item.element && /^h[1-6]$/.test(item.element)
        ? 'Use "|" para quebrar linha. As duas últimas palavras recebem destaque no site.'
        : 'Salvo na configuração principal do site.';
      return item;
    }
    if (item.kind === 'texts') {
      if (foundText) {
        item.hasOverride = true;
        item.current = coercedOverrideText(foundText.raw);
        item.overrideKey = foundText.key;
      }
      return item;
    }
    const found = findOverride(item.keys, config?.imageOverrides);
    if (found) {
      const override = itemObject(found.raw);
      const src = safeImageUrl(override.src || override.url || override.image);
      if (src) item.current = src;
      item.original = safeImageUrl(override.original) || item.defaultValue;
      if (override.alt != null) item.alt = String(override.alt);
      item.name = item.alt || item.name;
      item.hasOverride = true;
      item.overrideKey = found.key;
      item.hidden = !!override.hidden;
      if (override.loop !== undefined) item.loop = override.loop !== false && override.loop !== 0 && override.loop !== 'false';
    }
    if (item.loop === undefined) item.loop = true;
    return item;
  }

  function buildSiteContentItems(page, scan, config) {
    let items = scan.items.map(item => decorateScannedItem(item, page, config));
    if (page === 'contato.html') items = items.filter(item => !(item.kind === 'texts' && CONTACT_TEXT_IDS.has(item.id)));
    items.push(...buildSpecialItems(page, scan, config));
    items.sort((a, b) => numberOr(a.order, 0) - numberOr(b.order, 0) || text(a.label).localeCompare(text(b.label), 'pt-BR'));
    const counters = new Map();
    items.forEach(item => {
      const base = item.label || (item.kind === 'images' ? 'Imagem' : 'Texto');
      const counterKey = item.sectionId + '|' + item.kind + '|' + base;
      const count = (counters.get(counterKey) || 0) + 1;
      counters.set(counterKey, count);
      item.baseLabel = base;
      item.label = count > 1 ? base + ' ' + count : base;
    });
    items.forEach((item, index) => { item.uid = 'cms' + index; });
    return items;
  }

  function collectContentSections(items) {
    const map = new Map();
    asArray(items).forEach(item => {
      if (!map.has(item.sectionId)) map.set(item.sectionId, { id: item.sectionId, label: item.section, order: item.order, items: [] });
      const section = map.get(item.sectionId);
      section.items.push(item);
      section.order = Math.min(section.order, item.order);
      if (item.global) section.global = true;
    });
    return [...map.values()].sort((a, b) => a.order - b.order);
  }

  function currentCmsItem(uid) { return siteContentItems.find(item => item.uid === uid) || null; }

  function pagePickerHtml() {
    return `<nav class="cms-page-tabs" aria-label="Escolher página">
      ${SITE_PAGES.map(page => {
        const active = page.page === siteContentPage;
        return `<button type="button" class="cms-page-card${active ? ' is-active' : ''}" data-cms-page="${escapeHtml(page.page)}" aria-pressed="${active}">
          <span class="cms-page-icon"><i data-lucide="${escapeHtml(page.icon || 'file-text')}" aria-hidden="true"></i></span>
          <span class="cms-page-copy"><strong>${escapeHtml(page.label)}</strong><small>${escapeHtml(page.page)}</small></span>
        </button>`;
      }).join('')}
    </nav>`;
  }

  function renderSectionGrid(sections) {
    if (!sections.length) return '<div class="empty-state">Nenhum campo editável foi encontrado nesta página.</div>';
    const globalNote = siteContentPage === 'index.html'
      ? 'Cabeçalho, menu, nome da empresa e rodapé são globais: a alteração vale para todas as páginas.'
      : 'Cabeçalho, menu, nome da empresa e rodapé ficam na página inicial e valem para todo o site.';
    return `<div class="cms-stage-heading"><div><p class="cms-step">Etapa 2 de 2</p><h3>Escolha uma seção</h3><p>Mostraremos apenas os campos da seção escolhida.</p></div></div>
      <div class="cms-section-grid">
        ${sections.map(section => {
          const texts = section.items.filter(item => item.kind === 'texts').length;
          const images = section.items.filter(item => item.kind === 'images').length;
          return `<button type="button" class="cms-section-card" data-cms-section="${escapeHtml(section.id)}">
            <span class="cms-section-icon"><i data-lucide="${images ? 'image' : 'type'}" aria-hidden="true"></i></span>
            <span class="cms-section-copy"><strong>${escapeHtml(section.label)}</strong><small>${texts} ${texts === 1 ? 'texto' : 'textos'} · ${images} ${images === 1 ? 'imagem' : 'imagens'}</small></span>
            ${section.global ? '<span class="cms-badge cms-badge--global">Global</span>' : ''}
            <span class="cms-section-open">Abrir <i data-lucide="chevron-right" aria-hidden="true"></i></span>
          </button>`;
        }).join('')}
      </div>
      <p class="cms-global-note"><i data-lucide="info" aria-hidden="true"></i>${escapeHtml(globalNote)}</p>`;
  }

  function renderTextField(item) {
    const value = text(item.current);
    const useInput = ['a', 'button', 'nav', 'config'].includes(item.element) && value.length <= 90;
    const fieldId = 'cms_value_' + item.uid;
    const control = useInput
      ? `<input id="${fieldId}" name="value" type="text" value="${escapeHtml(value)}" autocomplete="off">`
      : `<textarea id="${fieldId}" name="value" rows="${Math.max(3, Math.min(8, Math.ceil(value.length / 70) + 1))}">${escapeHtml(value)}</textarea>`;
    const hint = item.hint || (item.configKey ? 'Salvo na configuração principal do site.' : 'Salvo como substituição de conteúdo no Supabase.');
    return `<form class="cms-field cms-field--text" data-cms-field="${escapeHtml(item.uid)}" data-kind="texts" data-initial="${escapeHtml(value)}" novalidate>
      <div class="cms-field-head">
        <div class="cms-field-heading"><span class="cms-field-type">${escapeHtml(item.type)}</span><h4>${escapeHtml(item.label)}</h4></div>
        <div class="cms-field-badges">
          ${item.global ? '<span class="cms-badge cms-badge--global">Global</span>' : ''}
          ${item.configKey ? '<span class="cms-badge">Configuração</span>' : ''}
          ${item.hasOverride ? '<span class="cms-badge cms-badge--changed">Alterado</span>' : '<span class="cms-badge cms-badge--muted">Original</span>'}
        </div>
      </div>
      <div class="cms-field-control">
        <label for="${fieldId}">Novo texto</label>
        ${control}
        <div class="cms-field-meta"><span>${escapeHtml(hint)}</span><span data-cms-count>${value.length} caracteres</span></div>
      </div>
      <p class="form-message" data-field-status role="status" aria-live="polite"></p>
      <div class="cms-field-actions">
        ${item.hasOverride && !item.configKey && item.configKind !== 'navigation' ? '<button type="button" class="btn btn-ghost btn-sm" data-cms-restore>Restaurar original</button>' : ''}
        <button type="button" class="btn btn-ghost btn-sm" data-cms-revert disabled>Desfazer alteração</button>
        <button type="submit" class="btn btn-primary btn-sm" disabled><i data-lucide="save" aria-hidden="true"></i><span>Salvar texto</span></button>
      </div>
    </form>`;
  }

  function renderImageField(item) {
    const uid = item.uid;
    const fileName = 'imageFile_' + uid;
    const hiddenName = 'imageValue_' + uid;
    const altName = 'alt_' + uid;
    const loopName = 'loop_' + uid;
    const current = text(item.current);
    const fileNameLabel = (() => { try { return decodeURIComponent(current.split('/').pop().split('?')[0]) || 'imagem'; } catch { return 'imagem'; } })();
    const isConfigImage = item.configKind === 'configImage';
    const restoreLabel = item.configKey === 'headerLogo' ? 'Usar logo principal' : 'Usar imagem original';
    const kind = item.configKey === 'headerLogo' ? 'logo-header' : 'content';
    const showLoop = !isConfigImage && allowsVideoForKind(kind);
    const loopChecked = item.loop !== false;
    return `<form class="cms-field cms-field--image" data-cms-field="${escapeHtml(uid)}" data-kind="images" data-initial-src="${escapeHtml(current)}" data-initial-alt="${escapeHtml(item.alt || '')}" data-initial-loop="${loopChecked ? '1' : '0'}" novalidate>
      <div class="cms-field-head">
        <div class="cms-field-heading"><span class="cms-field-type">${escapeHtml(item.type)}</span><h4>${escapeHtml(item.label)}</h4><p>${escapeHtml(item.name)}</p></div>
        <div class="cms-field-badges">
          ${item.global ? '<span class="cms-badge cms-badge--global">Global</span>' : ''}
          ${item.hasOverride ? '<span class="cms-badge cms-badge--changed">Personalizada</span>' : '<span class="cms-badge cms-badge--muted">Original</span>'}
        </div>
      </div>
      <div class="cms-image-grid">
        ${renderUploadField({ fileName, hiddenName, label: item.configKey === 'headerLogo' ? 'Selecionar logo do cabeçalho' : 'Selecionar nova mídia', value: current, previewValue: current, kind, hint: item.configKey === 'headerLogo' ? 'PNG, JPG, WebP, GIF ou AVIF · até 25 MB. Prévia imediata; só publica ao salvar.' : 'Imagem/GIF/vídeo. Prévia imediata; só publica ao salvar.', resetOnly: true, clearLabel: 'Cancelar seleção' })}
        <div class="cms-image-side">
          ${isConfigImage ? `<p class="field-hint">Esta alteração afeta apenas o cabeçalho. A logo principal continua em Configurações Gerais &gt; Identidade Visual.</p>` : `<div class="field"><label for="cms_alt_${uid}">Texto alternativo</label><input id="cms_alt_${uid}" name="${altName}" value="${escapeHtml(item.alt || '')}" placeholder="Descrição da imagem"></div>`}
          ${showLoop ? `<div class="field cms-loop-field" data-loop-field><label class="checkbox"><input type="checkbox" name="${loopName}" ${loopChecked ? 'checked' : ''}><span>Repetir continuamente (Loop)</span></label><small class="field-hint" data-loop-hint>Vídeo: reinicia ao terminar quando ativado. GIF: a repetição é controlada quando o navegador suporta; se desativado e não houver suporte, use MP4/WebM para controle total.</small><p class="field-hint cms-loop-warning" data-loop-warning hidden></p></div>` : ''}
          <p class="cms-image-file"><i data-lucide="file-image" aria-hidden="true"></i><span title="${escapeHtml(current)}">${escapeHtml(fileNameLabel)}</span></p>
          <p class="cms-image-meta" data-image-meta="${escapeHtml(current)}">Lendo dimensões…</p>
        </div>
      </div>
      <p class="form-message" data-field-status role="status" aria-live="polite"></p>
      <div class="cms-field-actions">
        ${item.hasOverride ? `<button type="button" class="btn btn-ghost btn-sm" data-cms-restore>${escapeHtml(restoreLabel)}</button>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" data-cms-revert disabled>Desfazer seleção</button>
        <button type="submit" class="btn btn-primary btn-sm" disabled><i data-lucide="upload" aria-hidden="true"></i><span>Salvar mídia</span></button>
      </div>
    </form>`;
  }

  function renderSectionWorkspace(section) {
    const items = section.items;
    const texts = items.filter(item => item.kind === 'texts');
    const images = items.filter(item => item.kind === 'images');
    const typeButton = (type, label, count) => `<button type="button" class="cms-type-button${siteContentType === type ? ' is-active' : ''}" data-cms-type="${type}" aria-pressed="${siteContentType === type}">${escapeHtml(label)} <span>${count}</span></button>`;
    return `<div class="cms-section-workspace">
      <div class="cms-breadcrumb"><button type="button" class="cms-back" data-cms-back><i data-lucide="arrow-left" aria-hidden="true"></i>${escapeHtml(pageLabel(siteContentPage))}</button><span aria-hidden="true">/</span><strong>${escapeHtml(section.label)}</strong></div>
      <div class="cms-workspace-head">
        <div><p class="cms-step">Etapa 2 de 2</p><h3>${escapeHtml(section.label)}</h3><p>${texts.length} ${texts.length === 1 ? 'texto' : 'textos'} e ${images.length} ${images.length === 1 ? 'imagem' : 'imagens'} nesta seção.</p></div>
        <button type="button" class="btn btn-secondary btn-sm" data-cms-refresh><i data-lucide="refresh-cw" aria-hidden="true"></i>Atualizar dados</button>
      </div>
      <div class="cms-toolbar">
        <div class="field cms-search"><label for="cmsSearch">Pesquisar nesta seção</label><input id="cmsSearch" type="search" data-cms-search value="${escapeHtml(siteContentSearch)}" placeholder="Título, botão, imagem…"></div>
        <div class="cms-type-filter" aria-label="Filtrar por tipo">${typeButton('all', 'Todos', items.length)}${typeButton('texts', 'Textos', texts.length)}${typeButton('images', 'Imagens', images.length)}</div>
      </div>
      <p class="cms-visible-count" data-cms-visible-count aria-live="polite">${items.length} campos visíveis</p>
      <div class="cms-field-groups">
        ${texts.length ? `<section class="cms-field-group" data-cms-group="texts"><div class="cms-group-head"><h4>Textos</h4><span>${texts.length}</span></div>${texts.map(renderTextField).join('')}</section>` : ''}
        ${images.length ? `<section class="cms-field-group" data-cms-group="images"><div class="cms-group-head"><h4>Imagens e mídias</h4><span>${images.length}</span></div>${images.map(renderImageField).join('')}</section>` : ''}
      </div>
      <p class="cms-filter-empty" data-cms-filter-empty hidden>Nenhum campo corresponde à pesquisa ou ao filtro.</p>
    </div>`;
  }

  function mountCmsNavigationEditor(host) {
    const section = collectContentSections(siteContentItems).find(item => item.id === siteContentSection);
    if (!section || section.id !== 'global-header') return;
    const groups = host.querySelector('.cms-field-groups');
    if (!groups || groups.querySelector('[data-cms-nav-editor]')) return;
    const wrap = document.createElement('section');
    wrap.className = 'cms-field-group';
    wrap.dataset.cmsGroup = 'nav';
    wrap.dataset.cmsNavEditor = '1';
    wrap.innerHTML = `
      <div class="cms-group-head"><h4>Links do menu (estrutura completa)</h4><span>menu</span></div>
      <div class="cms-field">
        <div class="cms-field-head"><div class="cms-field-heading"><span class="cms-field-type">Navegação</span><h4>Menu do cabeçalho</h4><p>Edite texto, destino, ordem e visibilidade. Salva o menu real do site.</p></div></div>
        <div id="cmsNavigationRows" class="nav-rows"></div>
        <div class="cms-field-actions" style="justify-content:flex-start"><button type="button" class="btn btn-secondary btn-sm" id="cmsNavigationAdd"><i data-lucide="plus" aria-hidden="true"></i>Adicionar link</button><button type="button" class="btn btn-primary btn-sm" id="cmsNavigationSave"><i data-lucide="save" aria-hidden="true"></i><span>Salvar menu</span></button></div>
        <p class="form-message" data-nav-status role="status" aria-live="polite"></p>
      </div>`;
    groups.appendChild(wrap);

    const scan = siteContentScanCache.get('index.html');
    const nav = navigationSource(siteContentConfig, scan);
    renderNavigationRows(nav);
    // renderNavigationRows targets #navigationRows; also support our id
    const cmsRows = wrap.querySelector('#cmsNavigationRows');
    const settingsRows = wrap.querySelector('#navigationRows');
    if (cmsRows && !settingsRows) cmsRows.id = 'navigationRows';
    // re-render into correct container
    const container = wrap.querySelector('#navigationRows');
    if (container) {
      container.innerHTML = nav.map((item, index) => `<div class="nav-row" data-nav-index="${index}">
        <div class="field"><label>Texto do link</label><input name="navLabel" required value="${escapeHtml(item.label || '')}" placeholder="Ex.: Serviços"></div>
        <div class="field"><label>Endereço</label><input name="navHref" required value="${escapeHtml(item.href || '')}" placeholder="servicos.html"></div>
        <div class="field"><label>Ordem</label><input name="navOrder" type="number" min="1" step="1" value="${numberOr(item.order, index + 1)}"></div>
        <button type="button" class="btn btn-danger-soft btn-sm nav-row-remove">Excluir</button>
        <div class="nav-options"><label class="checkbox"><input name="navVisible" type="checkbox"${item.visible === false ? '' : ' checked'}><span>Visível</span></label><label class="checkbox"><input name="navTarget" type="checkbox"${item.target === '_blank' || item.target === true ? ' checked' : ''}><span>Abrir em nova aba</span></label></div>
        <input name="navId" type="hidden" value="${escapeHtml(item.id || randomId())}">
      </div>`).join('');
      container.querySelectorAll('.nav-row-remove').forEach(button => button.addEventListener('click', () => button.closest('.nav-row')?.remove()));
    }

    wrap.querySelector('#cmsNavigationAdd')?.addEventListener('click', () => {
      const container = wrap.querySelector('#navigationRows');
      const rows = [...(container?.querySelectorAll('.nav-row') || [])];
      const row = document.createElement('div');
      row.className = 'nav-row';
      row.innerHTML = `<div class="field"><label>Texto do link</label><input name="navLabel" required value="" placeholder="Ex.: Serviços"></div><div class="field"><label>Endereço</label><input name="navHref" required value="" placeholder="servicos.html"></div><div class="field"><label>Ordem</label><input name="navOrder" type="number" min="1" step="1" value="${rows.length + 1}"></div><button type="button" class="btn btn-danger-soft btn-sm nav-row-remove">Excluir</button><div class="nav-options"><label class="checkbox"><input name="navVisible" type="checkbox" checked><span>Visível</span></label><label class="checkbox"><input name="navTarget" type="checkbox"><span>Abrir em nova aba</span></label></div><input name="navId" type="hidden" value="${randomId()}">`;
      row.querySelector('.nav-row-remove')?.addEventListener('click', () => row.remove());
      container?.appendChild(row);
      renderIcons();
    });

    wrap.querySelector('#cmsNavigationSave')?.addEventListener('click', async () => {
      const status = wrap.querySelector('[data-nav-status]');
      const button = wrap.querySelector('#cmsNavigationSave');
      const fakeForm = { querySelectorAll: (sel) => wrap.querySelectorAll(sel), querySelector: (sel) => wrap.querySelector(sel) };
      if (status) { status.textContent = ''; status.className = 'form-message'; }
      try {
        if (button) { button.disabled = true; button.querySelector('span').textContent = 'Salvando…'; }
        const navigation = collectNavigation(fakeForm);
        navigation.forEach(item => validateLink(item.href, 'Link da navegação'));
        await persistConfig(config => { config.navigation = navigation; });
        siteContentConfig = clone(currentConfig);
        if (status) { status.textContent = 'Menu salvo e confirmado no Supabase.'; status.classList.add('is-success'); }
        notify('Menu salvo e confirmado no Supabase.');
      } catch (error) {
        if (status) { status.textContent = errorMessage(error); status.classList.add('is-error'); }
        notify(errorMessage(error), 'error');
      } finally {
        if (button) { button.disabled = false; button.querySelector('span').textContent = 'Salvar menu'; }
      }
    });
  }

  function paintSiteContent() {
    const host = $('adminContent'); if (!host) return;
    if (!SITE_PAGES.some(item => item.page === siteContentPage)) siteContentPage = 'index.html';
    const scan = siteContentScanCache.get(siteContentPage);
    siteContentItems = scan ? buildSiteContentItems(siteContentPage, scan, siteContentConfig) : [];
    const sections = collectContentSections(siteContentItems);
    const section = sections.find(item => item.id === siteContentSection);
    let body = '';
    if (siteContentError) {
      body = `<div class="form-message is-error" role="alert">${escapeHtml(siteContentError)}</div><div class="cms-error-actions"><button type="button" class="btn btn-primary btn-sm" data-cms-refresh>Tentar novamente</button></div>`;
    } else if (!scan && siteContentLoading) {
      body = `<div class="empty-state cms-loading"><i data-lucide="loader-circle" aria-hidden="true"></i>Lendo o conteúdo real de ${escapeHtml(pageLabel(siteContentPage))}…</div>`;
    } else if (!scan) {
      body = '<div class="empty-state">Não foi possível carregar esta página.</div>';
    } else if (section) {
      body = renderSectionWorkspace(section);
    } else {
      body = renderSectionGrid(sections);
    }
    host.querySelectorAll('img[src^="blob:"]').forEach(image => { try { URL.revokeObjectURL(image.src); } catch { /* prévia já liberada */ } });
    host.innerHTML = `<section class="page-section content-manager" data-cms-studio>
      <div class="page-header cms-page-header"><div><p class="eyebrow">Conteúdo do site</p><h2>CONTEÚDO DO SITE</h2><p>Escolha a página, depois a seção. Edite textos e imagens com prévia e salvamento confirmado no Supabase.</p></div></div>
      <div class="cms-global-note" style="margin-top:0;margin-bottom:14px"><i data-lucide="info" aria-hidden="true"></i><span><strong>Organização:</strong> logo do cabeçalho fica aqui (Página inicial). Nome da empresa, logo principal, favicon, cores, menu/navegação, contato e rodapé ficam em <button type="button" class="btn btn-ghost btn-sm" data-goto="settings" style="margin-left:6px;vertical-align:middle">Configurações Gerais</button></span></div>
      ${pagePickerHtml()}
      ${siteContentLoading && scan ? '<p class="cms-updating"><i data-lucide="loader-circle" aria-hidden="true"></i>Atualizando dados…</p>' : ''}
      <div class="cms-stage">${body}</div>
    </section>`;
    wireCmsUploads(host);
    bindSiteContentEvents(host);
    mountCmsNavigationEditor(host);
    applyCmsFilter(host);
    renderIcons();
    hydrateImageMetadata(host);
  }

  async function renderSiteContent(options = {}) {
    const host = $('adminContent'); if (!host) return;
    if (!SITE_PAGES.some(item => item.page === siteContentPage)) siteContentPage = 'index.html';
    const requestId = ++siteContentRequest;
    siteContentConfig = clone(currentConfig || {});
    siteContentLoading = true;
    siteContentError = '';
    paintSiteContent();
    try {
      if (options.refreshConfig || !Object.keys(siteContentConfig).length) {
        siteContentConfig = await fetchFullConfig();
        currentConfig = clone(siteContentConfig);
      }
      await loadSiteContentScan(siteContentPage, !!options.force);
      if (requestId !== siteContentRequest) return;
      siteContentLoading = false;
      paintSiteContent();
    } catch (error) {
      if (requestId !== siteContentRequest) return;
      siteContentLoading = false;
      siteContentError = errorMessage(error, 'Não foi possível carregar o conteúdo real do site.');
      paintSiteContent();
    }
  }

  function hydrateImageMetadata(root) {
    const tools = window.IgorCmsImages;
    if (!tools?.readMetadata) return;
    root.querySelectorAll('[data-image-meta]').forEach(node => {
      const url = node.getAttribute('data-image-meta') || '';
      if (!url) return;
      const paint = meta => {
        if (!node.isConnected) return;
        if (!meta) { node.textContent = 'Dimensões indisponíveis'; return; }
        node.textContent = [meta.dimensions, meta.format, meta.size].filter(Boolean).join(' · ') || 'Imagem';
      };
      if (imageMetadataCache.has(url)) { paint(imageMetadataCache.get(url)); return; }
      node.textContent = 'Lendo dimensões…';
      tools.readMetadata(url).then(meta => { imageMetadataCache.set(url, meta); paint(meta); }).catch(() => paint(null));
    });
  }

  function wireCmsUploads(host) {
    host.querySelectorAll('form.cms-field[data-kind="images"]').forEach(form => {
      const fileInput = form.querySelector('input[type="file"]');
      const hidden = form.querySelector('input[name^="imageValue_"]');
      if (!fileInput || !hidden) return;
      setupUpload(form, fileInput.name, hidden.name, 'content', { resetOnly: true });
    });
  }

  function bindSiteContentEvents(host) {
    if (host.dataset.cmsEvents === '1') return;
    host.dataset.cmsEvents = '1';
    host.addEventListener('submit', event => {
      const form = event.target.closest?.('form.cms-field');
      if (!form) return;
      event.preventDefault();
      submitCmsField(form);
    });
    host.addEventListener('click', event => {
      if (saving) return;
      const pageButton = event.target.closest?.('[data-cms-page]');
      if (pageButton) {
        const nextPage = pageButton.dataset.cmsPage;
        if (!SITE_PAGES.some(item => item.page === nextPage)) return;
        siteContentPage = nextPage; siteContentSection = ''; siteContentSearch = ''; siteContentType = 'all';
        renderSiteContent();
        return;
      }
      const sectionButton = event.target.closest?.('[data-cms-section]');
      if (sectionButton) { siteContentSection = sectionButton.dataset.cmsSection; siteContentSearch = ''; siteContentType = 'all'; paintSiteContent(); return; }
      if (event.target.closest?.('[data-cms-back]')) { siteContentSection = ''; siteContentSearch = ''; siteContentType = 'all'; paintSiteContent(); return; }
      if (event.target.closest?.('[data-cms-refresh]')) { renderSiteContent({ force: true, refreshConfig: true }); return; }
      const typeButton = event.target.closest?.('[data-cms-type]');
      if (typeButton) { siteContentType = typeButton.dataset.cmsType || 'all'; applyCmsFilter(host); return; }
      const form = event.target.closest?.('form.cms-field');
      if (!form) return;
      if (event.target.closest?.('[data-clear-image]')) {
        updateCmsFieldState(form);
        return;
      }
      if (event.target.closest?.('[data-cms-revert]')) {
        const item = currentCmsItem(form.dataset.cmsField);
        if (!item) return;
        if (form.dataset.kind === 'images') {
          form.querySelector('[data-clear-image]')?.click();
          const alt = form.querySelector('[name="alt_' + item.uid + '"]');
          if (alt) alt.value = form.dataset.initialAlt || '';
          const loopInput = form.querySelector('[name="loop_' + item.uid + '"]');
          if (loopInput) loopInput.checked = form.dataset.initialLoop !== '0';
          form.dataset.uploadedUrl = '';
          // refresh preview loop state
          const hidden = form.querySelector('input[name^="imageValue_"]');
          if (hidden) setPreview(form, hidden.name, hidden.value || '');
        } else {
          const input = form.querySelector('[name="value"]');
          if (input) input.value = form.dataset.initial || '';
        }
        rootMessage(form, '');
        updateCmsFieldState(form);
        return;
      }
      if (event.target.closest?.('[data-cms-restore]')) {
        const item = currentCmsItem(form.dataset.cmsField);
        if (!item) return;
        if (form.dataset.kind === 'images') restoreCmsImage(form, item);
        else restoreCmsText(form, item);
      }
    });
    host.addEventListener('input', event => {
      if (event.target.matches?.('[data-cms-search]')) { siteContentSearch = event.target.value; applyCmsFilter(host); return; }
      const form = event.target.closest?.('form.cms-field');
      if (form) updateCmsFieldState(form);
    });
    host.addEventListener('change', event => {
      const form = event.target.closest?.('form.cms-field');
      if (!form) return;
      if (event.target.matches?.('input[type="file"]')) form.dataset.uploadedUrl = '';
      if (event.target.matches?.('input[name^="loop_"]')) {
        const hidden = form.querySelector('input[name^="imageValue_"]');
        if (hidden) setPreview(form, hidden.name, hidden.value || '');
      }
      updateCmsFieldState(form);
    });
  }

  function updateCmsFieldState(form) {
    if (!form) return;
    const submit = form.querySelector('[type="submit"]');
    const revert = form.querySelector('[data-cms-revert]');
    let dirty = false;
    if (form.dataset.kind === 'images') {
      const file = form.querySelector('input[type="file"]')?.files?.[0];
      const alt = text(form.querySelector('input[name^="alt_"]')?.value).trim();
      const loopInput = form.querySelector('input[name^="loop_"]');
      const loopDirty = loopInput ? (loopInput.checked !== (form.dataset.initialLoop !== '0')) : false;
      dirty = !!file || !!form.dataset.uploadedUrl || alt !== text(form.dataset.initialAlt).trim() || loopDirty;
    } else {
      const input = form.querySelector('[name="value"]');
      if (input) {
        dirty = input.value !== text(form.dataset.initial);
        const count = form.querySelector('[data-cms-count]');
        if (count) count.textContent = input.value.length + ' caracteres';
      }
    }
    if (submit) submit.disabled = !dirty || saving;
    if (revert) revert.disabled = !dirty || saving;
  }

  function applyCmsFilter(host) {
    const query = siteContentSearch.trim().toLowerCase();
    let visible = 0;
    host.querySelectorAll('form.cms-field').forEach(card => {
      const item = currentCmsItem(card.dataset.cmsField);
      if (!item) return;
      const typeOk = siteContentType === 'all' || (siteContentType === 'texts' ? item.kind === 'texts' : item.kind === 'images');
      const haystack = [item.label, item.name, item.current, item.type, item.section, item.hint, item.key].join(' ').toLowerCase();
      const show = typeOk && (!query || haystack.includes(query));
      card.hidden = !show;
      if (show) visible += 1;
    });
    host.querySelectorAll('.cms-field-group').forEach(group => { group.hidden = !group.querySelector('form.cms-field:not([hidden])'); });
    host.querySelectorAll('[data-cms-type]').forEach(button => {
      const active = (button.dataset.cmsType || 'all') === siteContentType;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const count = host.querySelector('[data-cms-visible-count]');
    if (count) count.textContent = visible + (visible === 1 ? ' campo visível' : ' campos visíveis');
    const empty = host.querySelector('[data-cms-filter-empty]');
    if (empty) empty.hidden = visible > 0;
  }

  async function submitCmsField(form) {
    if (saving) return;
    const item = currentCmsItem(form.dataset.cmsField);
    if (!item) return;
    rootMessage(form, '');
    if (item.kind === 'images') return saveCmsImage(form, item);
    return saveCmsText(form, item);
  }

  async function saveNavigationValue(item, value) {
    const scan = siteContentScanCache.get('index.html');
    const source = navigationSource(currentConfig, scan);
    if (!source.length) throw new Error('Nenhum item de menu foi encontrado para atualizar.');
    if (!Number.isInteger(item.navIndex) || !source[item.navIndex]) throw new Error('O item de menu não foi localizado na configuração atual.');
    const next = source.map((navItem, index) => ({ ...navItem, ...(index === item.navIndex ? { label: value } : {}) }));
    await persistConfig(config => { config.navigation = next.map((navItem, index) => ({ ...navItem, order: index + 1 })); });
    const saved = asArray(currentConfig.navigation);
    if (!saved[item.navIndex] || text(saved[item.navIndex].label).trim() !== value) {
      throw new Error('O Supabase não confirmou o texto do menu salvo. A alteração não foi considerada concluída.');
    }
  }

  function removeTextOverrideKeys(mutatorConfig, item, includePrimary = false) {
    const overrides = { ...asObject(mutatorConfig.contentOverrides) };
    asArray(item.keys).forEach(key => {
      if (key && (includePrimary || key !== item.key)) delete overrides[key];
    });
    if (includePrimary && item.key) delete overrides[item.key];
    mutatorConfig.contentOverrides = overrides;
    return overrides;
  }

  async function saveCmsText(form, item) {
    const input = form.querySelector('[name="value"]');
    if (!input) return;
    let value = text(input.value).replace(/\r\n/g, '\n').trim();
    const initial = text(form.dataset.initial);
    if (value === initial) { rootMessage(form, 'Nenhuma alteração para salvar.', 'error'); return; }
    if (item.required && !value) { rootMessage(form, 'Este campo não pode ficar vazio.', 'error'); input.focus(); return; }
    if (item.configKey === 'insta') value = value.replace(/^Instagram\s*/i, '').replace(/^@+/, '').trim();
    setSaving(form, true, 'Salvar texto');
    try {
      if (item.configKind === 'navigation') {
        await saveNavigationValue(item, value);
      } else if (item.configKey) {
        const aliases = asArray(item.configAliases).filter(Boolean);
        await persistConfig(config => {
          config[item.configKey] = value;
          aliases.forEach(alias => { config[alias] = value; });
          // A chave oficial passa a ser a fonte da verdade. Remover também a
          // chave estrutural evita que um override antigo sobreponha o valor
          // novo no site público.
          removeTextOverrideKeys(config, item, true);
        });
        if (String(currentConfig[item.configKey] ?? '') !== value) {
          throw new Error('O Supabase não confirmou o texto salvo. A alteração não foi considerada concluída.');
        }
        aliases.forEach(alias => {
          if (String(currentConfig[alias] ?? '') !== value) throw new Error('O Supabase não confirmou todos os campos derivados deste texto.');
        });
      } else {
        await persistConfig(config => {
          const overrides = removeTextOverrideKeys(config, item);
          overrides[item.key] = value;
          config.contentOverrides = overrides;
        });
        const saved = asObject(currentConfig.contentOverrides)[item.key];
        if (coercedOverrideText(saved) !== value) {
          throw new Error('O Supabase não confirmou o texto salvo. A alteração não foi considerada concluída.');
        }
      }
      siteContentConfig = clone(currentConfig);
      item.current = value;
      item.hasOverride = true;
      setSaving(form, false, 'Salvar texto');
      notify('Texto salvo e confirmado no Supabase. O site público mostrará a alteração.');
      paintSiteContent();
    } catch (error) {
      rootMessage(form, errorMessage(error), 'error');
      notify(errorMessage(error), 'error');
      setSaving(form, false, 'Salvar texto');
      updateCmsFieldState(form);
    }
  }

  async function saveCmsImage(form, item) {
    const fileInput = form.querySelector('input[type="file"]');
    const hidden = form.querySelector('input[name^="imageValue_"]');
    const altInput = form.querySelector('input[name^="alt_"]');
    const loopInput = form.querySelector('input[name^="loop_"]');
    const file = fileInput?.files?.[0];
    const alt = text(altInput?.value).trim();
    let value = text(hidden?.value).trim();
    if (form.dataset.uploadedUrl) value = form.dataset.uploadedUrl;
    const initialSrc = text(form.dataset.initialSrc).trim();
    const initialAlt = text(form.dataset.initialAlt).trim();
    const loop = loopInput ? loopInput.checked : (item.loop !== false);
    const initialLoop = form.dataset.initialLoop !== '0';
    if (!file && !form.dataset.uploadedUrl && value === initialSrc && alt === initialAlt && loop === initialLoop) {
      rootMessage(form, 'Selecione uma nova mídia ou altere uma configuração.', 'error');
      return;
    }
    setSaving(form, true, 'Salvar imagem');
    try {
      if (file && !form.dataset.uploadedUrl) {
        const uploadKind = item.configKey === 'headerLogo' ? 'logo-header' : 'content';
        try { value = await uploadImage(file, uploadKind); }
        catch (error) { throw new Error('Erro ao enviar imagem: ' + errorMessage(error)); }
        form.dataset.uploadedUrl = value;
        cmsDebug('uploadComplete', item.key, value, { page: item.page, section: item.section });
      }
      value = text(value).trim();
      if (!value) throw new Error('Nenhuma URL definitiva de imagem foi retornada.');
      if (value.startsWith('blob:')) throw new Error('A imagem ainda aponta para uma prévia local temporária. Salve novamente.');
      if (!safeImageUrl(value)) throw new Error('A URL da imagem não é válida.');

      if (item.configKind === 'configImage' && item.configKey) {
        // Reaproveita campo existente do config (sem criar chave duplicada).
        await persistConfig(config => { config[item.configKey] = value; });
        if (text(currentConfig[item.configKey]) !== value) {
          throw new Error('O Supabase não confirmou a imagem salva. A alteração não foi considerada concluída.');
        }
        siteContentConfig = clone(currentConfig);
        item.current = value;
        item.alt = alt;
        item.original = safeImageUrl(currentConfig.logo) || item.original || item.defaultValue;
        item.hasOverride = !!text(currentConfig[item.configKey]).trim();
        setSaving(form, false, 'Salvar imagem');
        notify('Logo do cabeçalho salva e confirmada no Supabase.');
        paintSiteContent();
        return;
      }

      const existing = asObject(asObject(currentConfig.imageOverrides)[item.overrideKey || item.key]);
      const original = item.original || item.defaultValue || initialSrc;
      await persistConfig(config => {
        const overrides = { ...asObject(config.imageOverrides) };
        asArray(item.keys).forEach(key => { if (key && key !== item.key) delete overrides[key]; });
        overrides[item.key] = { ...existing, src: value, url: value, image: value, alt, original: existing.original || original, hidden: false, loop: !!loop };
        config.imageOverrides = overrides;
      });
      const saved = asObject(asObject(currentConfig.imageOverrides)[item.key]);
      if (text(saved.src) !== value || text(saved.url) !== value || text(saved.image) !== value || text(saved.alt ?? '') !== alt || (saved.loop !== false) !== !!loop) {
        throw new Error('O Supabase não confirmou a mídia salva. A alteração não foi considerada concluída.');
      }
      cmsDebug('verified', item.key, value, { alt, original, loop });
      siteContentConfig = clone(currentConfig);
      item.current = value;
      item.alt = alt;
      item.original = original;
      item.loop = !!loop;
      form.dataset.initialSrc = value;
      form.dataset.initialAlt = alt;
      form.dataset.initialLoop = loop ? '1' : '0';
      item.hasOverride = true;
      item.overrideKey = item.key;
      setSaving(form, false, 'Salvar imagem');
      notify('Imagem salva e confirmada no Supabase. O site público usará a mesma URL.');
      paintSiteContent();
    } catch (error) {
      rootMessage(form, errorMessage(error), 'error');
      notify(errorMessage(error), 'error');
      setSaving(form, false, 'Salvar imagem');
      updateCmsFieldState(form);
    }
  }

  async function restoreCmsImage(form, item) {
    if (!item.hasOverride || saving) return;
    if (!window.confirm('Remover a imagem substituta e voltar à imagem original?')) return;
    const keys = new Set([...asArray(item.keys), item.overrideKey, item.key].filter(Boolean));
    setSaving(form, true, 'Salvar imagem');
    try {
      if (item.configKind === 'configImage' && item.configKey) {
        await persistConfig(config => { config[item.configKey] = ''; });
        if (text(currentConfig[item.configKey]).trim()) {
          throw new Error('O Supabase não confirmou a restauração da imagem original.');
        }
        siteContentConfig = clone(currentConfig);
        item.original = safeImageUrl(currentConfig.logo) || item.original || item.defaultValue;
        item.current = item.original;
        item.hasOverride = false;
        setSaving(form, false, 'Salvar imagem');
        notify('Logo do cabeçalho restaurada para a logo principal.');
        paintSiteContent();
        return;
      }
      await persistConfig(config => {
        const overrides = { ...asObject(config.imageOverrides) };
        keys.forEach(key => { delete overrides[key]; });
        config.imageOverrides = overrides;
      });
      const overrides = asObject(currentConfig.imageOverrides);
      if ([...keys].some(key => Object.prototype.hasOwnProperty.call(overrides, key))) {
        throw new Error('O Supabase não confirmou a restauração da imagem original.');
      }
      siteContentConfig = clone(currentConfig);
      item.current = item.original || item.defaultValue;
      item.hasOverride = false;
      setSaving(form, false, 'Salvar imagem');
      notify('Imagem original restaurada e confirmada no Supabase.');
      paintSiteContent();
    } catch (error) {
      rootMessage(form, errorMessage(error), 'error');
      notify(errorMessage(error), 'error');
      setSaving(form, false, 'Salvar imagem');
      updateCmsFieldState(form);
    }
  }

  async function restoreCmsText(form, item) {
    if (!item.hasOverride || saving) return;
    if (item.configKey || item.configKind === 'navigation') return;
    if (!window.confirm('Remover o texto substituto e voltar ao texto original do site?')) return;
    const keys = new Set([...asArray(item.keys), item.overrideKey, item.key].filter(Boolean));
    setSaving(form, true, 'Salvar texto');
    try {
      await persistConfig(config => {
        const overrides = { ...asObject(config.contentOverrides) };
        keys.forEach(key => { delete overrides[key]; });
        config.contentOverrides = overrides;
      });
      const overrides = asObject(currentConfig.contentOverrides);
      if ([...keys].some(key => Object.prototype.hasOwnProperty.call(overrides, key))) {
        throw new Error('O Supabase não confirmou a restauração do texto original.');
      }
      siteContentConfig = clone(currentConfig);
      item.current = item.defaultValue;
      item.hasOverride = false;
      setSaving(form, false, 'Salvar texto');
      notify('Texto original restaurado e confirmado no Supabase.');
      paintSiteContent();
    } catch (error) {
      rootMessage(form, errorMessage(error), 'error');
      notify(errorMessage(error), 'error');
      setSaving(form, false, 'Salvar texto');
      updateCmsFieldState(form);
    }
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
      content.innerHTML = `<section class="page-section"><div class="page-header"><div><p class="eyebrow">Configurações</p><h2>Configurações Gerais</h2><p>Gerencie identidade, estrutura, navegação e contato sem duplicar funções.</p></div></div><form id="settingsForm" class="admin-form settings-form novalidate">${renderSettings()}<div class="form-actions"><button class="btn btn-ghost" type="button" data-cancel-settings>Cancelar</button><button class="btn btn-primary" type="submit"><span>Salvar</span></button></div></form></section>`;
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
    ['logo', 'favicon'].forEach(name => setupUpload(form, name + 'File', name, name === 'favicon' ? 'favicon' : 'logo'));

    const syncSettingsView = () => {
      const home = form.querySelector('.settings-home');
      if (home) home.hidden = !!settingsCategory;
      form.querySelectorAll('[data-settings-panel-wrap]').forEach(panel => {
        panel.hidden = panel.dataset.settingsPanelWrap !== settingsCategory;
      });
    };
    form.querySelectorAll('[data-settings-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        settingsCategory = btn.dataset.settingsCat || '';
        syncSettingsView();
        renderIcons();
        form.querySelector('.settings-workspace:not([hidden])')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    });
    form.querySelectorAll('[data-settings-back]').forEach(btn => {
      btn.addEventListener('click', () => { settingsCategory = ''; syncSettingsView(); renderIcons(); });
    });

    form.querySelector('#navigationAdd')?.addEventListener('click', () => {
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
    form?.querySelectorAll('[data-cancel-settings], [data-cancel], .modal-close, [data-cms-revert], [data-cms-restore]').forEach(button => { button.disabled = isSaving; });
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
      const has = name => !!form.querySelector(`[name="${name}"]`);
      const updates = {};

      if (has('name')) updates.name = formValue(form, 'name') || 'Igor Auto Elétrica';
      if (has('nameSubtitle')) updates.nameSubtitle = formValue(form, 'nameSubtitle') || 'Elétrica Automotiva';
      if (has('logo') || has('logoFile')) updates.logo = await readImageValue(form, 'logoFile', 'logo', 'logo');
      // headerLogo é editado em Conteúdo do Site (não duplicar).
      if (has('favicon') || has('faviconFile')) updates.favicon = await readImageValue(form, 'faviconFile', 'favicon', 'favicon');

      if (has('blue')) updates.blue = formValue(form, 'blue') || '#0b2035';
      if (has('yellow')) updates.yellow = formValue(form, 'yellow') || '#f2a51a';
      if (has('blue') || has('yellow')) {
        updates.customTheme = { ...asObject(currentConfig.customTheme), primary: updates.blue || normalizeColor(currentConfig.blue, '#0b2035'), accent: updates.yellow || normalizeColor(currentConfig.yellow, '#f2a51a') };
      }

      const sectionState = {};
      let hasSections = false;
      SECTION_DEFINITIONS.forEach(section => { const name = 'section_' + section.key; if (has(name)) { hasSections = true; sectionState[section.key] = formChecked(form, name); } });
      if (hasSections) updates.sections = { ...asObject(currentConfig.sections), ...sectionState };

      if (has('headerButtonText') || has('headerButtonLink') || has('headerButtonVisible')) {
        const headerButtonLink = formValue(form, 'headerButtonLink'); validateLink(headerButtonLink, 'Link do botão');
        updates.headerButtonText = formValue(form, 'headerButtonText');
        updates.headerButtonLink = headerButtonLink;
        updates.headerButtonVisible = formChecked(form, 'headerButtonVisible');
      }

      if (form.querySelector('.nav-row') || has('navLabel')) {
        const navigation = collectNavigation(form);
        navigation.forEach(item => validateLink(item.href, 'Link da navegação'));
        updates.navigation = navigation;
      }

      if (has('phone')) updates.phone = formValue(form, 'phone').replace(/\D/g, '');
      if (has('email')) updates.email = formValue(form, 'email');
      if (has('insta')) updates.insta = formValue(form, 'insta');
      if (has('addressBrief')) updates.addressBrief = formValue(form, 'addressBrief');
      if (has('address')) { updates.address = formValue(form, 'address'); updates.mapQuery = formValue(form, 'addressMap') || updates.address; }
      if (has('addressMap')) { updates.addressMap = formValue(form, 'addressMap'); if (!updates.mapQuery) updates.mapQuery = updates.addressMap || updates.address || text(currentConfig.address); }
      if (has('hours')) { updates.hours = formValue(form, 'hours'); updates.contactHours = updates.hours; }
      if (has('footer')) { updates.footer = formValue(form, 'footer'); updates.footerText = updates.footer; }

      await persistConfig(config => { Object.assign(config, updates); });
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

  function teamInitials(name) {
    return String(name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('') || 'IG';
  }

  function updateTeamPreview(modal) {
    const form = modal.querySelector('#editorForm[data-entity="team"]');
    if (!form) return;
    const name = formValue(form, 'name') || 'Nome do integrante';
    const role = formValue(form, 'role') || 'Cargo ou função';
    const bio = formValue(form, 'bio') || 'A biografia aparecerá aqui conforme você digitar.';
    const active = formChecked(form, 'active');
    const hidden = form.querySelector('[name="imageValue"]');
    const previewImg = form.querySelector('[data-team-preview-photo]');
    const avatar = form.querySelector('[data-team-preview-avatar]');
    const photo = text(hidden?.value).trim();
    const nameEl = form.querySelector('[data-team-preview-name]');
    const roleEl = form.querySelector('[data-team-preview-role]');
    const bioEl = form.querySelector('[data-team-preview-bio]');
    const statusEl = form.querySelector('[data-team-preview-status]');
    const initialsEl = form.querySelector('[data-team-preview-initials]');
    const countEl = form.querySelector('[data-team-bio-count]');
    if (nameEl) nameEl.textContent = name;
    if (roleEl) roleEl.textContent = role;
    if (bioEl) bioEl.textContent = bio;
    if (statusEl) { statusEl.textContent = active ? 'Visível no site' : 'Oculto'; statusEl.classList.toggle('is-hidden', !active); }
    if (initialsEl) initialsEl.textContent = teamInitials(formValue(form, 'name'));
    if (countEl) countEl.textContent = String(formValue(form, 'bio').length) + '/600 caracteres';
    const preview = modal.querySelector('#f_imageValue_preview');
    const previewSrc = preview?.getAttribute('src') || photo;
    if (previewImg) {
      if (previewSrc) { previewImg.src = previewSrc; previewImg.hidden = false; }
      else { previewImg.removeAttribute('src'); previewImg.hidden = true; }
    }
    if (avatar) avatar.hidden = !!previewSrc;
  }

  async function updateTeamImageMeta(modal, url, file) {
    const form = modal.querySelector('#editorForm[data-entity="team"]');
    if (!form) return;
    const dimEl = form.querySelector('[data-team-meta-dim]');
    const formatEl = form.querySelector('[data-team-meta-format]');
    const sizeEl = form.querySelector('[data-team-meta-size]');
    const set = (dim, format, size) => {
      if (dimEl) dimEl.textContent = dim || '—';
      if (formatEl) formatEl.textContent = format || '—';
      if (sizeEl) sizeEl.textContent = size || '—';
    };
    if (!url && !file) { set('—', '—', '—'); return; }
    const tools = window.IgorCmsImages;
    const format = tools?.formatOf ? tools.formatOf(file?.name || url, file?.type || '') : (file?.name || url || '').split('.').pop()?.toUpperCase() || '—';
    const size = file ? (tools?.formatBytes ? tools.formatBytes(file.size) : Math.round(file.size / 1024) + ' KB') : 'Já salva no site';
    set('Lendo…', format, size);
    try {
      const meta = tools?.readMetadata ? await tools.readMetadata(url, file || null) : null;
      if (!modal.isConnected) return;
      set(meta?.dimensions || 'Indisponível', meta?.format || format, file ? (meta?.size || size) : size);
    } catch {
      if (!modal.isConnected) return;
      set('Indisponível', format, size);
    }
  }

  function setupTeamEditor(modal) {
    const form = modal.querySelector('#editorForm[data-entity="team"]');
    if (!form) return;
    const sync = () => { updateTeamPreview(modal); };
    form.querySelectorAll('input, textarea').forEach(input => {
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    });
    const fileInput = form.querySelector('[name="imageFile"]');
    const hidden = form.querySelector('[name="imageValue"]');
    const clear = form.querySelector('[data-clear-image="imageValue"]');
    const refreshMeta = () => {
      const file = fileInput?.files?.[0] || null;
      const preview = form.querySelector('#f_imageValue_preview');
      const url = preview?.getAttribute('src') || form.querySelector('#f_imageValue_preview_video')?.getAttribute('src') || text(hidden?.value).trim();
      updateTeamImageMeta(modal, url, file);
      sync();
    };
    fileInput?.addEventListener('change', () => setTimeout(refreshMeta, 30));
    clear?.addEventListener('click', () => setTimeout(refreshMeta, 30));
    form.querySelector('[name="mediaLoop"]')?.addEventListener('change', () => {
      if (hidden) setPreview(form, hidden.name, hidden.value || form.querySelector('#f_imageValue_preview_video')?.getAttribute('src') || form.querySelector('#f_imageValue_preview')?.getAttribute('src') || '');
      refreshMeta();
    });
    refreshMeta();
  }

  function setupEntityEditor(modal, entity) {
    const form = modal.querySelector('#editorForm[data-entity="' + entity + '"]');
    if (!form) return;
    const nameEl = form.querySelector('[data-entity-preview-name]');
    const descEl = form.querySelector('[data-entity-preview-desc]');
    const statusEl = form.querySelector('[data-entity-preview-status]');
    const orderEl = form.querySelector('[data-entity-preview-order]');
    const photo = form.querySelector('[data-entity-preview-photo]');
    const placeholder = form.querySelector('[data-entity-preview-placeholder]');
    const sync = () => {
      const name = formValue(form, 'name') || (entity === 'gallery' ? 'Nome da imagem' : entity === 'services' ? 'Nome do serviço' : entity === 'reviews' ? 'Nome do avaliador' : 'Nome do parceiro');
      const desc = formValue(form, 'description') || formValue(form, 'text') || formValue(form, 'url') || (entity === 'reviews' ? 'O texto da avaliação aparecerá aqui.' : entity === 'partners' ? 'O link aparecerá aqui quando cadastrado.' : 'A descrição aparecerá aqui.');
      const active = formChecked(form, 'active');
      const order = Math.max(1, numberOr(formValue(form, 'order'), 1));
      const rating = formValue(form, 'rating');
      if (nameEl) nameEl.textContent = name;
      if (descEl) descEl.textContent = desc;
      if (statusEl) statusEl.textContent = active ? 'Visível' : 'Oculto';
      if (orderEl) orderEl.textContent = entity === 'reviews' ? ('Nota ' + (rating || '0') + '/5') : ('Ordem ' + order);
      const src = form.querySelector('#f_imageValue_preview')?.getAttribute('src') || form.querySelector('#f_imageValue_preview_video')?.getAttribute('src') || text(form.querySelector('[name="imageValue"]')?.value).trim();
      const isVideo = !!src && mediaKindFor(src) === 'video';
      const loop = form.querySelector('[name="mediaLoop"]') ? formChecked(form, 'mediaLoop') : true;
      if (photo) {
        let video = photo.parentElement?.querySelector('[data-entity-preview-video]');
        if (isVideo) {
          photo.hidden = true; photo.removeAttribute('src');
          if (!video) { video = document.createElement('video'); video.dataset.entityPreviewVideo = '1'; video.controls = true; video.muted = true; video.playsInline = true; video.preload = 'metadata'; video.style.width='100%'; video.style.height='100%'; video.style.objectFit='cover'; photo.insertAdjacentElement('afterend', video); }
          video.src = src; video.loop = !!loop; video.hidden = false; video.style.display = '';
        } else {
          if (video) { try{video.pause();}catch{} video.hidden = true; video.style.display='none'; video.removeAttribute('src'); }
          if (src) { photo.src = src; photo.hidden = false; } else { photo.removeAttribute('src'); photo.hidden = true; }
        }
      }
      if (placeholder) placeholder.hidden = !!src;
    };
    form.querySelectorAll('input, textarea, select').forEach(input => {
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
    });
    const fileInput = form.querySelector('[name="imageFile"]');
    const hidden = form.querySelector('[name="imageValue"]');
    const clear = form.querySelector('[data-clear-image="imageValue"]');
    const refreshMeta = () => {
      const file = fileInput?.files?.[0] || null;
      const url = form.querySelector('#f_imageValue_preview')?.getAttribute('src') || form.querySelector('#f_imageValue_preview_video')?.getAttribute('src') || text(hidden?.value).trim();
      updateEntityImageMeta(form, url, file);
      sync();
    };
    fileInput?.addEventListener('change', () => setTimeout(refreshMeta, 30));
    clear?.addEventListener('click', () => setTimeout(refreshMeta, 30));
    form.querySelector('[name="mediaLoop"]')?.addEventListener('change', () => {
      if (hidden) setPreview(form, hidden.name, hidden.value || form.querySelector('#f_imageValue_preview_video')?.getAttribute('src') || form.querySelector('#f_imageValue_preview')?.getAttribute('src') || '');
      refreshMeta();
    });
    refreshMeta();
  }

  async function updateEntityImageMeta(form, url, file) {
    const dimEl = form.querySelector('[data-entity-meta-dim]');
    const formatEl = form.querySelector('[data-entity-meta-format]');
    const sizeEl = form.querySelector('[data-entity-meta-size]');
    const set = (dim, format, size) => {
      if (dimEl) dimEl.textContent = dim || '—';
      if (formatEl) formatEl.textContent = format || '—';
      if (sizeEl) sizeEl.textContent = size || '—';
    };
    if (!url && !file) { set('—', '—', '—'); return; }
    const tools = window.IgorCmsImages;
    const format = tools?.formatOf ? tools.formatOf(file?.name || url, file?.type || '') : (file?.name || url || '').split('.').pop()?.toUpperCase() || '—';
    const size = file ? (tools?.formatBytes ? tools.formatBytes(file.size) : Math.round(file.size / 1024) + ' KB') : 'Já salva no site';
    set('Lendo…', format, size);
    try {
      const meta = tools?.readMetadata ? await tools.readMetadata(url, file || null) : null;
      if (!form.isConnected) return;
      set(meta?.dimensions || 'Indisponível', meta?.format || format, file ? (meta?.size || size) : size);
    } catch {
      if (!form.isConnected) return;
      set('Indisponível', format, size);
    }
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
      const gName = text(source.name || source.title || source.alt || source.description).trim();
      const gDesc = text(source.description || source.alt).trim();
      const gImage = text(source.url || source.src || source.image).trim();
      const gActive = source.active !== false && source.published !== false;
      const gLoop = source.loop !== false;
      body += `
      <div class="entity-editor">
        <div class="entity-editor-main">
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Mídia</p><h3>Imagem, GIF ou vídeo da galeria</h3><p>Selecione a mídia e confira a prévia antes de salvar.</p></div>
            ${renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Selecionar mídia', value: gImage, previewValue: gImage, kind: ENTITY[entity].kind, hint: 'Imagem/GIF até 25 MB ou vídeo MP4/WEBM/MOV até 80 MB.', resetOnly: false, clearLabel: 'Remover mídia' })}
            <div class="team-editor-image-meta" data-entity-image-meta><span><i data-lucide="scan" aria-hidden="true"></i><strong>Dimensões:</strong> <span data-entity-meta-dim>—</span></span><span><i data-lucide="file-image" aria-hidden="true"></i><strong>Formato:</strong> <span data-entity-meta-format>—</span></span><span><i data-lucide="hard-drive" aria-hidden="true"></i><strong>Tamanho:</strong> <span data-entity-meta-size>—</span></span></div>
            <div class="field" style="margin-top:10px"><label class="checkbox"><input type="checkbox" name="mediaLoop" ${gLoop ? 'checked' : ''} data-entity-input="loop"><span>Repetir continuamente (Loop)</span></label><small class="field-hint">Vídeo: reinicia ao terminar. GIF: quando o navegador não permitir controlar repetição, use MP4/WebM.</small></div>
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Informações</p><h3>Detalhes da imagem</h3><p>Use um nome e descrição claros para organizar a galeria.</p></div>
            ${field('name', 'Nome da imagem', gName, 'text', { extra: 'data-entity-input="name"' })}
            ${textarea('description', 'Descrição / texto alternativo', gDesc, { rows: 3, extra: 'data-entity-input="description"' })}
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Organização</p><h3>Exibição</h3><p>Controle a ordem e se a imagem aparece no site.</p></div>
            <div class="field-row">${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1" data-entity-input="order"' })}<div class="field team-editor-toggle-field"><span class="field-label">Visibilidade</span><label class="checkbox team-editor-toggle"><input type="checkbox" name="active"${gActive ? ' checked' : ''} data-entity-input="active"><span>Exibir na galeria do site</span></label></div></div>
          </section>
        </div>
        <aside class="entity-editor-side">
          <div class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Pré-visualização</p><h3>Como ficará</h3><p>A prévia acompanha os campos e a imagem selecionada.</p></div>
            <article class="entity-editor-preview">
              <div class="entity-preview-media"><img data-entity-preview-photo alt=""${gImage ? ` src="${escapeHtml(gImage)}"` : ' hidden'}><div class="entity-preview-placeholder" data-entity-preview-placeholder${gImage ? ' hidden' : ''}><i data-lucide="image" aria-hidden="true"></i><span>Sem imagem</span></div></div>
              <div class="entity-preview-body"><p class="catalog-kicker">Galeria</p><h4 data-entity-preview-name>${escapeHtml(gName || 'Nome da imagem')}</h4><p data-entity-preview-desc>${escapeHtml(gDesc || 'A descrição aparecerá aqui.')}</p><div class="entity-preview-meta"><span class="entity-preview-pill" data-entity-preview-status>${gActive ? 'Visível' : 'Oculta'}</span><span class="entity-preview-pill" data-entity-preview-order>Ordem ${escapeHtml(order)}</span></div></div>
            </article>
            <p class="entity-preview-note"><i data-lucide="info" aria-hidden="true"></i>A alteração só é publicada depois de salvar.</p>
          </div>
        </aside>
      </div>`;
    } else if (entity === 'services') {
      const sName = text(source.name || source.title).trim();
      const sDesc = text(source.description || source.text).trim();
      const sImage = text(source.image || source.coverImage).trim();
      const sActive = source.active !== false;
      const sLoop = source.loop !== false;
      body += `
      <div class="entity-editor">
        <div class="entity-editor-main">
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Informações do serviço</p><h3>Conteúdo principal</h3><p>Edite o nome e a descrição exibidos no site.</p></div>
            ${field('name', 'Nome do serviço', sName, 'text', { required: true, extra: 'data-entity-input="name"' })}
            ${textarea('description', 'Descrição', sDesc, { rows: 5, extra: 'data-entity-input="description"' })}
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Mídia</p><h3>Imagem, GIF ou vídeo do serviço</h3><p>A prévia aparece antes de salvar. A troca só é publicada ao clicar em Salvar.</p></div>
            ${renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Selecionar mídia', value: sImage, previewValue: sImage, kind: ENTITY[entity].kind, hint: 'Imagem/GIF até 25 MB ou vídeo MP4/WEBM/MOV até 80 MB.', resetOnly: false, clearLabel: 'Remover mídia' })}
            <div class="team-editor-image-meta" data-entity-image-meta><span><i data-lucide="scan" aria-hidden="true"></i><strong>Dimensões:</strong> <span data-entity-meta-dim">—</span></span><span><i data-lucide="file-image" aria-hidden="true"></i><strong>Formato:</strong> <span data-entity-meta-format>—</span></span><span><i data-lucide="hard-drive" aria-hidden="true"></i><strong>Tamanho:</strong> <span data-entity-meta-size>—</span></span></div>
            <div class="field" style="margin-top:10px"><label class="checkbox"><input type="checkbox" name="mediaLoop" ${sLoop ? 'checked' : ''} data-entity-input="loop"><span>Repetir continuamente (Loop)</span></label><small class="field-hint">Vídeo: reinicia ao terminar. GIF: quando o navegador não permitir controlar repetição, use MP4/WebM.</small></div>
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Organização</p><h3>Exibição</h3><p>Defina ordem e visibilidade no site.</p></div>
            <div class="field-row">${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1" data-entity-input="order"' })}<div class="field team-editor-toggle-field"><span class="field-label">Visibilidade</span><label class="checkbox team-editor-toggle"><input type="checkbox" name="active"${sActive ? ' checked' : ''} data-entity-input="active"><span>Exibir serviço no site</span></label></div></div>
          </section>
        </div>
        <aside class="entity-editor-side">
          <div class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Pré-visualização</p><h3>Como ficará</h3></div>
            <article class="entity-editor-preview">
              <div class="entity-preview-media"><img data-entity-preview-photo alt=""${sImage ? ` src="${escapeHtml(sImage)}"` : ' hidden'}><div class="entity-preview-placeholder" data-entity-preview-placeholder${sImage ? ' hidden' : ''}><i data-lucide="wrench" aria-hidden="true"></i><span>Sem imagem</span></div></div>
              <div class="entity-preview-body"><p class="catalog-kicker">Serviço</p><h4 data-entity-preview-name>${escapeHtml(sName || 'Nome do serviço')}</h4><p data-entity-preview-desc>${escapeHtml(sDesc || 'A descrição do serviço aparecerá aqui.')}</p><div class="entity-preview-meta"><span class="entity-preview-pill" data-entity-preview-status>${sActive ? 'Visível' : 'Oculto'}</span><span class="entity-preview-pill" data-entity-preview-order>Ordem ${escapeHtml(order)}</span></div></div>
            </article>
            <p class="entity-preview-note"><i data-lucide="info" aria-hidden="true"></i>Prévia visual. O site só muda após salvar.</p>
          </div>
        </aside>
      </div>`;
    } else if (entity === 'team') {
      const teamName = text(source.name || source.nome).trim();
      const teamRole = text(source.role || source.cargo || source.especialidade).trim();
      const teamBio = text(source.bio || source.biografia || source.short || source.apresentacao).trim();
      const teamPhoto = text(source.photo || source.foto || source.image).trim();
      const teamActive = source.active !== false && source.ativo !== false;
      const teamLoop = source.loop !== false;
      body += `
      <div class="team-editor">
        <div class="team-editor-main">
          <section class="team-editor-block">
            <div class="team-editor-block-head">
              <p class="eyebrow">Informações pessoais</p>
              <h3>Quem é este integrante</h3>
              <p>Preencha nome, cargo e uma biografia curta para apresentar a pessoa no site.</p>
            </div>
            <div class="field-row">
              ${field('name', 'Nome completo', teamName, 'text', { required: true, extra: 'maxlength="120" autocomplete="off" data-team-input="name"' })}
              ${field('role', 'Cargo ou função', teamRole, 'text', { extra: 'maxlength="120" autocomplete="off" data-team-input="role"' })}
            </div>
            ${textarea('bio', 'Biografia', teamBio, { rows: 5, extra: 'maxlength="600" data-team-input="bio"' })}
            <p class="field-hint team-editor-count" data-team-bio-count>${teamBio.length}/600 caracteres</p>
          </section>

          <section class="team-editor-block">
            <div class="team-editor-block-head">
              <p class="eyebrow">Fotografia</p>
              <h3>Foto do integrante</h3>
              <p>Selecione uma imagem para ver a prévia antes de salvar. A foto atual só muda quando você clicar em Salvar.</p>
            </div>
            ${renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Selecionar foto', value: teamPhoto, previewValue: teamPhoto, kind: ENTITY[entity].kind, hint: 'JPG, PNG, WebP, GIF ou AVIF · até 25 MB. Use uma foto nítida, de preferência quadrada.', resetOnly: false, clearLabel: 'Remover foto' })}
            <div class="team-editor-image-meta" data-team-image-meta>
              <span><i data-lucide="scan" aria-hidden="true"></i><strong>Dimensões:</strong> <span data-team-meta-dim>—</span></span>
              <span><i data-lucide="file-image" aria-hidden="true"></i><strong>Formato:</strong> <span data-team-meta-format>—</span></span>
              <span><i data-lucide="hard-drive" aria-hidden="true"></i><strong>Tamanho:</strong> <span data-team-meta-size>—</span></span>
            </div>
            <div class="field" style="margin-top:10px"><label class="checkbox"><input type="checkbox" name="mediaLoop" ${teamLoop ? 'checked' : ''} data-team-input="loop"><span>Repetir continuamente (Loop)</span></label><small class="field-hint">Vídeo: reinicia ao terminar. GIF: quando o navegador não permitir controlar repetição, use MP4/WebM.</small></div>
          </section>

          <section class="team-editor-block">
            <div class="team-editor-block-head">
              <p class="eyebrow">Organização</p>
              <h3>Exibição no site</h3>
              <p>Defina a ordem e se este integrante deve aparecer na seção Equipe.</p>
            </div>
            <div class="field-row team-editor-options">
              ${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1" inputmode="numeric" data-team-input="order"' })}
              <div class="field team-editor-toggle-field">
                <span class="field-label">Visibilidade</span>
                <label class="checkbox team-editor-toggle"><input type="checkbox" name="active"${teamActive ? ' checked' : ''} data-team-input="active"><span>Exibir integrante no site</span></label>
                <small class="field-hint">Desmarque para ocultar sem apagar o cadastro.</small>
              </div>
            </div>
          </section>
        </div>

        <aside class="team-editor-preview" aria-label="Pré-visualização do integrante">
          <div class="team-editor-block-head">
            <p class="eyebrow">Pré-visualização</p>
            <h3>Como ficará no site</h3>
            <p>A prévia acompanha o que você digita e a foto selecionada.</p>
          </div>
          <article class="team-preview-card" data-team-preview-card>
            <div class="team-preview-media">
              <img data-team-preview-photo alt=""${teamPhoto ? ` src="${escapeHtml(teamPhoto)}"` : ' hidden'}>
              <div class="team-preview-avatar" data-team-preview-avatar${teamPhoto ? ' hidden' : ''}><span data-team-preview-initials>${escapeHtml((teamName || 'Integrante').split(/\s+/).filter(Boolean).slice(0,2).map(p => p[0].toUpperCase()).join('') || 'IG')}</span></div>
              <span class="team-preview-status" data-team-preview-status>${teamActive ? 'Visível no site' : 'Oculto'}</span>
            </div>
            <div class="team-preview-body">
              <p class="team-admin-label">Equipe</p>
              <h4 data-team-preview-name>${escapeHtml(teamName || 'Nome do integrante')}</h4>
              <p class="team-preview-role" data-team-preview-role>${escapeHtml(teamRole || 'Cargo ou função')}</p>
              <p class="team-preview-bio" data-team-preview-bio>${escapeHtml(teamBio || 'A biografia aparecerá aqui conforme você digitar.')}</p>
            </div>
          </article>
          <p class="team-preview-note"><i data-lucide="info" aria-hidden="true"></i>Esta prévia é apenas visual. O cadastro real só muda após salvar.</p>
        </aside>
      </div>`;
    } else if (entity === 'reviews') {
      const rName = text(source.name || source.nome).trim();
      const rText = text(source.text || source.texto).trim();
      const rImage = text(source.image || source.photo).trim();
      const rRating = Math.max(0, Math.min(5, numberOr(source.rating ?? source.nota, 0)));
      const rActive = source.active !== false && source.ativo !== false;
      const rLoop = source.loop !== false;
      body += `
      <div class="entity-editor">
        <div class="entity-editor-main">
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Informações da avaliação</p><h3>Conteúdo</h3><p>Edite nome, nota e texto da avaliação.</p></div>
            <div class="field-row">${field('name', 'Nome do avaliador', rName, 'text', { required: true, extra: 'data-entity-input="name"' })}${field('rating', 'Nota (0 a 5)', rRating, 'number', { extra: 'min="0" max="5" step="0.5" data-entity-input="rating"' })}</div>
            ${textarea('text', 'Texto da avaliação', rText, { rows: 5, extra: 'data-entity-input="description"' })}
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Foto (opcional)</p><h3>Imagem do avaliador</h3><p>Use apenas se houver foto disponível.</p></div>
            ${renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Selecionar mídia', value: rImage, previewValue: rImage, kind: ENTITY[entity].kind, hint: 'Imagem/GIF até 25 MB ou vídeo MP4/WEBM/MOV até 80 MB.', resetOnly: false, clearLabel: 'Remover mídia' })}
            <div class="team-editor-image-meta" data-entity-image-meta><span><i data-lucide="scan" aria-hidden="true"></i><strong>Dimensões:</strong> <span data-entity-meta-dim>—</span></span><span><i data-lucide="file-image" aria-hidden="true"></i><strong>Formato:</strong> <span data-entity-meta-format>—</span></span><span><i data-lucide="hard-drive" aria-hidden="true"></i><strong>Tamanho:</strong> <span data-entity-meta-size>—</span></span></div>
            <div class="field" style="margin-top:10px"><label class="checkbox"><input type="checkbox" name="mediaLoop" ${rLoop ? 'checked' : ''} data-entity-input="loop"><span>Repetir continuamente (Loop)</span></label><small class="field-hint">Vídeo: reinicia ao terminar. GIF: quando o navegador não permitir controlar repetição, use MP4/WebM.</small></div>
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Organização</p><h3>Exibição</h3></div>
            <div class="field-row">${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1" data-entity-input="order"' })}<div class="field team-editor-toggle-field"><span class="field-label">Visibilidade</span><label class="checkbox team-editor-toggle"><input type="checkbox" name="active"${rActive ? ' checked' : ''} data-entity-input="active"><span>Exibir avaliação no site</span></label></div></div>
          </section>
        </div>
        <aside class="entity-editor-side">
          <div class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Pré-visualização</p><h3>Como ficará</h3></div>
            <article class="entity-editor-preview">
              <div class="entity-preview-media"><img data-entity-preview-photo alt=""${rImage ? ` src="${escapeHtml(rImage)}"` : ' hidden'}><div class="entity-preview-placeholder" data-entity-preview-placeholder${rImage ? ' hidden' : ''}><i data-lucide="user-round" aria-hidden="true"></i><span>Sem foto</span></div></div>
              <div class="entity-preview-body"><p class="catalog-kicker">Avaliação</p><h4 data-entity-preview-name>${escapeHtml(rName || 'Nome do avaliador')}</h4><p data-entity-preview-desc>${escapeHtml(rText || 'O texto da avaliação aparecerá aqui.')}</p><div class="entity-preview-meta"><span class="entity-preview-pill" data-entity-preview-status>${rActive ? 'Visível' : 'Oculta'}</span><span class="entity-preview-pill" data-entity-preview-order>Nota ${escapeHtml(rRating)}/5</span></div></div>
            </article>
            <p class="entity-preview-note"><i data-lucide="info" aria-hidden="true"></i>Prévia visual. O site só muda após salvar.</p>
          </div>
        </aside>
      </div>`;
    } else if (entity === 'partners') {
      const pName = text(source.name || source.nome).trim();
      const pUrl = text(source.url || source.link).trim();
      const pImage = text(source.logo || source.image).trim();
      const pActive = source.active !== false && source.ativo !== false;
      body += `
      <div class="entity-editor">
        <div class="entity-editor-main">
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Informações do parceiro</p><h3>Identificação</h3><p>Cadastre nome e link (quando existir).</p></div>
            <div class="field-row">${field('name', 'Nome do parceiro', pName, 'text', { required: true, extra: 'data-entity-input="name"' })}${field('url', 'Link (opcional)', pUrl, 'url', { extra: 'placeholder="https://..." data-entity-input="url"' })}</div>
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Logotipo</p><h3>Imagem do parceiro</h3><p>Prefira PNG/SVG/WebP com fundo transparente quando possível.</p></div>
            ${renderUploadField({ fileName: 'imageFile', hiddenName: 'imageValue', label: 'Selecionar logotipo', value: pImage, previewValue: pImage, kind: ENTITY[entity].kind, logo: true, hint: 'JPG, PNG, WebP, GIF ou AVIF · até 25 MB.', resetOnly: false, clearLabel: 'Remover logotipo' })}
            <div class="team-editor-image-meta" data-entity-image-meta><span><i data-lucide="scan" aria-hidden="true"></i><strong>Dimensões:</strong> <span data-entity-meta-dim>—</span></span><span><i data-lucide="file-image" aria-hidden="true"></i><strong>Formato:</strong> <span data-entity-meta-format>—</span></span><span><i data-lucide="hard-drive" aria-hidden="true"></i><strong>Tamanho:</strong> <span data-entity-meta-size>—</span></span></div>
          </section>
          <section class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Organização</p><h3>Exibição</h3></div>
            <div class="field-row">${field('order', 'Ordem de exibição', order, 'number', { extra: 'min="1" step="1" data-entity-input="order"' })}<div class="field team-editor-toggle-field"><span class="field-label">Visibilidade</span><label class="checkbox team-editor-toggle"><input type="checkbox" name="active"${pActive ? ' checked' : ''} data-entity-input="active"><span>Exibir parceiro no site</span></label></div></div>
          </section>
        </div>
        <aside class="entity-editor-side">
          <div class="entity-editor-block">
            <div class="entity-editor-block-head"><p class="eyebrow">Pré-visualização</p><h3>Como ficará</h3></div>
            <article class="entity-editor-preview">
              <div class="entity-preview-media" style="background:#fff"><img data-entity-preview-photo class="logo-image" alt=""${pImage ? ` src="${escapeHtml(pImage)}"` : ' hidden'}><div class="entity-preview-placeholder" data-entity-preview-placeholder${pImage ? ' hidden' : ''}><i data-lucide="handshake" aria-hidden="true"></i><span>Sem logotipo</span></div></div>
              <div class="entity-preview-body"><p class="catalog-kicker">Parceiro</p><h4 data-entity-preview-name>${escapeHtml(pName || 'Nome do parceiro')}</h4><p data-entity-preview-desc>${escapeHtml(pUrl || 'O link aparecerá aqui quando cadastrado.')}</p><div class="entity-preview-meta"><span class="entity-preview-pill" data-entity-preview-status>${pActive ? 'Visível' : 'Oculto'}</span><span class="entity-preview-pill" data-entity-preview-order>Ordem ${escapeHtml(order)}</span></div></div>
            </article>
            <p class="entity-preview-note"><i data-lucide="info" aria-hidden="true"></i>Prévia visual. O site só muda após salvar.</p>
          </div>
        </aside>
      </div>`;
    }
    const labels = { gallery: 'imagem', services: 'serviço', team: 'integrante', reviews: 'avaliação', partners: 'parceiro' };
    const title = (editing ? 'Editar ' : 'Adicionar ') + labels[entity];
    const subtitles = {
      team: 'Edite os dados do integrante. A foto só é enviada ao salvar e a prévia é apenas visual.',
      gallery: 'Organize a imagem, descrição e ordem. A alteração só aparece no site depois de salvar.',
      services: 'Atualize o conteúdo do serviço com prévia visual antes de publicar.',
      reviews: 'Revise nome, nota, texto e foto opcional antes de salvar.',
      partners: 'Cadastre o parceiro com logotipo, link e ordem de exibição.'
    };
    const subtitle = subtitles[entity] || 'Campos marcados com * são obrigatórios.';
    const isTeam = entity === 'team';
    const isEntityEditor = ['gallery', 'services', 'reviews', 'partners'].includes(entity);
    const bodyClass = isTeam ? 'team-editor-wrap' : isEntityEditor ? 'entity-editor-wrap' : 'field-row';
    modal.classList.toggle('modal--team', isTeam);
    modal.classList.toggle('modal--entity', isEntityEditor);
    modal.innerHTML = `<form id="editorForm" class="admin-form modal-form${isTeam ? ' modal-form--team' : isEntityEditor ? ' modal-form--entity' : ''}" novalidate data-entity="${entity}" data-index="${editing ? index : ''}">
      <div class="modal-header"><div><h2 id="editorTitle">${escapeHtml(title)}</h2><p>${escapeHtml(subtitle)}</p></div><button type="button" class="icon-button modal-close" data-cancel aria-label="Fechar"><i data-lucide="x" aria-hidden="true"></i></button></div>
      <div class="${bodyClass}">${body}</div><p class="form-message" role="alert" aria-live="polite"></p>
      <div class="form-actions"><button type="button" class="btn btn-ghost" data-cancel>Cancelar</button><button type="submit" class="btn btn-primary"><span>Salvar</span></button></div>
    </form>`;
    setupUpload(modal, 'imageFile', 'imageValue', ENTITY[entity].kind);
    if (isTeam) setupTeamEditor(modal);
    if (isEntityEditor) setupEntityEditor(modal, entity);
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
      const mediaLoop = form.querySelector('[name="mediaLoop"]') ? formChecked(form, 'mediaLoop') : undefined;
      let payload = {};
      if (entity === 'gallery') {
        const name = formValue(form, 'name'); const description = formValue(form, 'description');
        payload = { name, title: original.title || name, alt: description || name, description, url: imageValue, order, active, published: active, loop: !!mediaLoop };
      } else if (entity === 'services') {
        payload = { name: formValue(form, 'name'), description: formValue(form, 'description'), image: imageValue, coverImage: imageValue, order, active, loop: !!mediaLoop };
      } else if (entity === 'team') {
        payload = { name: formValue(form, 'name'), role: formValue(form, 'role'), bio: formValue(form, 'bio'), photo: imageValue, order, active, loop: !!mediaLoop };
      } else if (entity === 'reviews') {
        payload = { name: formValue(form, 'name'), text: formValue(form, 'text'), rating: Math.max(0, Math.min(5, numberOr(formValue(form, 'rating'), 0))), image: imageValue, order, active, loop: !!mediaLoop };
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
    modal.classList.remove('modal--team', 'modal--entity');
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
    renderIcons();
    restoreSession();
  }

  if (window.IGOR_CMS_DEBUG) {
    window.__igorCmsDebug = {
      scan: page => loadSiteContentScan(page, true),
      setState({ page, section, config } = {}) {
        if (page) siteContentPage = page;
        siteContentSection = section || '';
        siteContentSearch = '';
        siteContentType = 'all';
        if (config) { siteContentConfig = clone(config); currentConfig = clone(config); }
        paintSiteContent();
      },
      paint: paintSiteContent,
      state: () => ({ page: siteContentPage, section: siteContentSection, items: siteContentItems, sections: collectContentSections(siteContentItems) }),
      setConfig(config) { currentConfig = clone(config || {}); return currentConfig; },
      renderSection,
      openEditor,
      getConfig: () => clone(currentConfig)
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
