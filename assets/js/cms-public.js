/* ==========================================================================
   CMS público total — aplica overrides de texto/imagem, navegação, rodapé,
   contatos e conteúdo de serviços em qualquer página real.
   Sem dados inventados. `site.js` permanece dono no painel; este arquivo só
   renderiza no público. `saveCloudConfig`/`uploadImage` não são chamados aqui.
   ========================================================================== */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://zitqgkmrndmivgkmzuvq.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_PIZUvRRpR8JzfVfFIngvHg_SPDfmZBh';
  const PUBLIC_KEYS = [
    'name', 'nameSubtitle', 'blue', 'yellow', 'phone', 'insta', 'reviewsUrl', 'reviews', 'footer', 'footerText',
    'addressBrief', 'address', 'addressMap', 'hours', 'contactHours', 'email', 'mapQuery',
    'navigation', 'navLinks', 'footerLinks', 'footerTitle', 'copyright',
    'contentOverrides', 'imageOverrides', 'services', 'servicesComplete', 'serviceDetails',
    'logo', 'headerLogo', 'headerLogoSize', 'headerLogoOffsetX', 'headerLogoOffsetY', 'logoPlacements', 'banner', 'pano', 'gallery', 'team', 'partners',
    'seoTitle', 'seoDescription', 'seoImage', 'contact', 'favicon',
    'storyKicker', 'storyTitle', 'storyText', 'spaceKicker', 'spaceTitle', 'spaceText',
    'servicesKicker', 'servicesTitle', 'servicesText', 'reviewsKicker', 'reviewsTitle', 'reviewsText',
    'locationKicker', 'locationTitle', 'ctaKicker', 'ctaTitle', 'ctaText', 'ctaBtn',
    'heroKicker', 'heroTitle', 'heroText', 'btn', 'btnLink'
  ];

  const page = () => (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const isIndex = () => page() === 'index.html' || page() === '' || page() === '/';
  const trim = v => String(v == null ? '' : v).trim();
  const safe = v => {
    const s = trim(v);
    return (/^https?:\/\//i.test(s) || s.startsWith('/') || s.startsWith('assets/')) ? s : '';
  };

  function parseJson(v) {
    if (typeof v !== 'string') return v;
    const s = trim(v); if (!s) return v;
    if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
      try { return JSON.parse(s); } catch (e) { /* preserve */ }
    }
    return v;
  }

  async function loadCfg() {
    try {
      const select = ['updated_at'].concat(PUBLIC_KEYS.map(k => `${k}:config->${k}`)).join(',');
      const url = `${SUPABASE_URL}/rest/v1/site_config?id=eq.main&select=${encodeURIComponent(select)}`;
      const r = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rows = await r.json(); const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) return {};
      const cfg = {}; PUBLIC_KEYS.forEach(k => { if (row[k] !== undefined && row[k] !== null) cfg[k] = parseJson(row[k]); });
      for (const k of ['contentOverrides', 'imageOverrides', 'navigation', 'navLinks', 'footerLinks', 'serviceDetails', 'team', 'partners', 'gallery', 'logoPlacements']) {
        if (cfg[k] === undefined) cfg[k] = Array.isArray(cfg[k]) ? [] : {};
      }
      return cfg;
    } catch (e) {
      console.warn('CMS público indisponível; conteúdo original preservado.', e);
      return {};
    }
  }

  const Keys = window.IgorCmsKeys;

  function excludedCmsElement(el) {
    return Keys?.excludedCmsElement ? Keys.excludedCmsElement(el) : !!el.closest('#adminContent,#panel,#login,.admin-shell,.team-card,.team-photo,.team-modal,.review-card,.review-list,.partner-item,.partners-marquee,.gallery-grid,.gallery-item,.service-card,.service-showcase,.service-detail,.service-detail-media,.logo-placement-slot,.brand-mark,.skip-link,.pano-controls,.tour360-popup,.tour360-hotspots,.lightbox,#progress,#backTop,.floating-wa,#year,#cfg');
  }

  function keyFor(el, type) {
    if (Keys?.keyFor) return Keys.keyFor(el, type, page());
    if (el.dataset.cms) return el.dataset.cms;
    if (el.dataset.cmsKey) return el.dataset.cmsKey;
    if (type === 'image' && el.dataset.cmsImage) return el.dataset.cmsImage;
    if (type !== 'image' && el.dataset.cmsText) return el.dataset.cmsText;
    if (el.id) return `${page()}#${el.id}`;
    const root = document.body || document.documentElement;
    const all = [...root.querySelectorAll(type === 'image' ? 'img' : '*')].filter(node => !excludedCmsElement(node));
    const idx = all.indexOf(el);
    return `${page()}:${type}:${idx}`;
  }

  function keysFor(el, type, includeLegacy = true) {
    if (Keys?.keysFor) return Keys.keysFor(el, type, page(), { legacy: includeLegacy });
    return [el.dataset.cms, el.dataset.cmsKey, type === 'image' ? el.dataset.cmsImage : el.dataset.cmsText, el.id ? `${page()}#${el.id}` : null, el.id, keyFor(el, type)].filter(Boolean);
  }

  function hasLegacyKeys(map) {
    return Object.keys(map || {}).some(key => /^[a-z0-9_.-]+:(?:text|image):\d+$/i.test(key));
  }

  function setTextSafe(el, value) {
    if (value == null) return;
    const text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }

  function setTextPreservingIcon(el, value) {
    if (value == null) return;
    const text = String(value);
    const decorative = [...el.children].filter(child => {
      if (child.tagName === 'SVG' || child.tagName === 'I') return true;
      return child.tagName === 'SPAN' && /^\s*[↗→›←−+×⤢↺]\s*$/.test(child.textContent);
    });
    if (!decorative.length) { setTextSafe(el, text); return; }
    [...el.childNodes].forEach(node => { if (node.nodeType === 3) node.remove(); });
    const anchor = decorative.find(child => child.nextSibling === null) || decorative[0];
    el.insertBefore(document.createTextNode(text + ' '), anchor);
  }

  function applyTextValue(el, value) {
    if (el.tagName === 'A' || el.tagName === 'BUTTON') setTextPreservingIcon(el, value);
    else setTextSafe(el, value);
  }

  function applyTextOverrides(cfg) {
    const map = (cfg.contentOverrides && typeof cfg.contentOverrides === 'object' && !Array.isArray(cfg.contentOverrides)) ? cfg.contentOverrides : {};
    const legacy = hasLegacyKeys(map);
    // Genérico data-cms, id, e chaves page#id / page:...
    document.querySelectorAll('[data-cms], [data-cms-text], [id], .kicker, h1, h2, h3, h4, h5, h6, p, li, small, b, strong, .lede, .btn, .link-arrow, .team-summary-link, .team-more, .service-link, .header-cta, .brand-name b, .brand-name small, .admin-test-link, button, a, figcaption, .hero-meta span, .visual-label span, .space-feature span, .space-feature b, .space-tile span, .space-tile b').forEach(el => {
      if (excludedCmsElement(el)) return;
      if (['SCRIPT', 'STYLE', 'IMG', 'INPUT', 'TEXTAREA', 'SELECT', 'HEADER', 'FOOTER', 'NAV', 'SECTION', 'MAIN', 'ASIDE', 'FORM', 'UL', 'OL', 'DIV', 'PICTURE', 'FIGURE'].includes(el.tagName)) return;
      // Never replace a container that holds structural children; this prevents
      // old bad overrides (ex.: whole header) from flattening the layout.
      if (el.children.length && !['A', 'BUTTON', 'LABEL', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'SMALL', 'SPAN', 'STRONG', 'B', 'EM', 'I', 'FIGCAPTION', 'DD', 'DT', 'TD', 'TH'].includes(el.tagName)) return;
      const keys = keysFor(el, 'text', legacy);
      for (const k of keys) {
        if (map[k] && typeof map[k] === 'object') {
          if (map[k].text != null) { applyTextValue(el, map[k].text); break; }
        } else if (typeof map[k] === 'string') { applyTextValue(el, map[k]); break; }
      }
    });
    // Campos simples reais sem `data-cms`.
    document.querySelectorAll('.brand-name b, .footer-brand b, #nm, #nm3').forEach(el => {
      if (excludedCmsElement(el)) return;
      if (cfg.name != null) setTextSafe(el, cfg.name);
    });
    document.querySelectorAll('.brand-name small, #nmSubtitle').forEach(el => {
      if (excludedCmsElement(el)) return;
      if (cfg.nameSubtitle != null) setTextSafe(el, cfg.nameSubtitle);
    });
    const named = [
      ['footerText', '#fText'], ['footer', '#fText'],
      ['hours', '#contactHours'], ['contactHours', '#contactHours'], ['email', '#contactEmail'], ['address', '#adrT'], ['addressBrief', '#adrB']
    ];
    named.forEach(([key, sel]) => {
      const el = document.querySelector(sel); if (!el || el.closest('#panel,#login')) return;
      const v = cfg[key]; if (v == null) return; setTextSafe(el, Array.isArray(v) ? v.join('\n') : String(v));
    });
  }

  function isVideoMedia(url) {
    return /\.(mp4|webm|mov|m4v)(?:[?#].*)?$/i.test(String(url || '').trim());
  }
  function isGifMedia(url) {
    return /\.gif(?:[?#].*)?$/i.test(String(url || '').trim());
  }
  function syncMediaBox(el, img) {
    const cs = getComputedStyle(img);
    if (el.tagName === 'VIDEO' || el.tagName === 'CANVAS') {
      el.style.objectFit = 'contain';
      el.style.objectPosition = 'center';
      let w = 0;
      let h = 0;
      if (el.tagName === 'VIDEO' && typeof el.videoWidth === 'number') { w = el.videoWidth || 0; h = el.videoHeight || 0; }
      if (el.tagName === 'CANVAS' && el.width > 0 && el.height > 0) { w = el.width; h = el.height; }
      if (w > 0 && h > 0) {
        el.style.aspectRatio = w + ' / ' + h;
        el.style.width = '100%';
        el.style.maxWidth = '100%';
        el.style.height = 'auto';
        el.style.maxHeight = '';
      } else {
        el.style.aspectRatio = '';
        el.style.width = cs.width && cs.width !== '0px' ? cs.width : '100%';
        el.style.maxWidth = cs.maxWidth || '100%';
        el.style.height = cs.height && cs.height !== '0px' ? cs.height : 'auto';
        el.style.maxHeight = cs.maxHeight || '';
      }
      el.style.borderRadius = cs.borderRadius || '';
      return;
    }
    el.style.objectFit = cs.objectFit || 'cover';
    el.style.objectPosition = cs.objectPosition || '';
    el.style.borderRadius = cs.borderRadius || '';
    if (cs.position === 'absolute' || cs.position === 'fixed') {
      el.style.position = cs.position;
      el.style.top = cs.top;
      el.style.right = cs.right;
      el.style.bottom = cs.bottom;
      el.style.left = cs.left;
      el.style.width = cs.width;
      el.style.height = cs.height;
      el.style.maxWidth = 'none';
      el.style.maxHeight = 'none';
      el.style.zIndex = cs.zIndex !== 'auto' ? cs.zIndex : '';
      el.style.margin = '0';
      el.style.display = 'block';
    } else {
      el.style.position = 'relative';
      el.style.top = ''; el.style.right = ''; el.style.bottom = ''; el.style.left = '';
      el.style.zIndex = '';
      el.style.margin = cs.margin || '';
      el.style.width = cs.width && cs.width !== '0px' ? cs.width : '100%';
      el.style.maxWidth = cs.maxWidth || '100%';
      const r = img.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        el.style.aspectRatio = r.width + ' / ' + r.height;
        el.style.height = 'auto';
      } else {
        el.style.height = cs.height && cs.height !== '0px' ? cs.height : 'auto';
      }
      el.style.maxHeight = cs.maxHeight || '';
      el.style.display = cs.display === 'inline' ? 'inline-block' : 'block';
    }
  }
  function ensureVideoForImg(img) {
    let video = img.nextElementSibling;
    if (!(video && video.tagName === 'VIDEO' && video.dataset.cmsVideoFor === (img.id || img.dataset.cmsKey || '1'))) {
      video = document.createElement('video');
      video.dataset.cmsVideoFor = img.id || img.dataset.cmsKey || '1';
      video.muted = true; video.loop = true; video.autoplay = true; video.playsInline = true; video.controls = true; video.preload = 'metadata';
      img.insertAdjacentElement('afterend', video);
    }
    syncMediaBox(video, img);
    img.style.display = 'none'; img.hidden = true;
    video.style.display = getComputedStyle(img).position === 'absolute' || getComputedStyle(img).position === 'fixed' ? 'block' : 'block';
    video.hidden = false;
    return video;
  }
  function hideVideoForImg(img) {
    const video = img.nextElementSibling;
    if (video && video.tagName === 'VIDEO' && video.dataset.cmsVideoFor) {
      try { video.pause(); } catch {}
      video.hidden = true; video.style.display = 'none';
    }
  }
  function ensureGifCanvasForImg(img) {
    let canvas = img.nextElementSibling;
    if (!(canvas && canvas.tagName === 'CANVAS' && canvas.dataset.cmsGifCanvasFor === (img.id || img.dataset.cmsKey || '1'))) {
      // skip over video if present
      if (canvas && canvas.tagName === 'VIDEO' && canvas.dataset.cmsVideoFor) canvas = canvas.nextElementSibling;
      if (!(canvas && canvas.tagName === 'CANVAS' && canvas.dataset.cmsGifCanvasFor === (img.id || img.dataset.cmsKey || '1'))) {
        canvas = document.createElement('canvas');
        canvas.dataset.cmsGifCanvasFor = img.id || img.dataset.cmsKey || '1';
        img.insertAdjacentElement('afterend', canvas);
      }
    }
    syncMediaBox(canvas, img);
    return canvas;
  }
  function hideGifCanvasForImg(img) {
    let node = img.nextElementSibling;
    if (node && node.tagName === 'VIDEO' && node.dataset.cmsVideoFor) node = node.nextElementSibling;
    if (node && node.tagName === 'CANVAS' && node.dataset.cmsGifCanvasFor) {
      node.hidden = true; node.style.display = 'none';
    }
  }
  async function playGifWithLoop(url, canvas, shouldLoop) {
    if (!('ImageDecoder' in window) || typeof ImageDecoder.isTypeSupported !== 'function') return false;
    const support = await ImageDecoder.isTypeSupported('image/gif').catch(() => false);
    if (!support) return false;
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) return false;
    const buf = await res.arrayBuffer();
    const decoder = new ImageDecoder({ data: buf, type: 'image/gif' });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const frameCount = track.frameCount || 0;
    if (!frameCount) { try { decoder.close(); } catch {} return false; }
    const ctx = canvas.getContext('2d');
    let loops = 0;
    while (canvas.isConnected && canvas.dataset.cmsGifSrc === url) {
      for (let i = 0; i < frameCount; i++) {
        if (!canvas.isConnected || canvas.dataset.cmsGifSrc !== url) { try { decoder.close(); } catch {} return true; }
        const result = await decoder.decode({ frameIndex: i });
        const frame = result.image;
        canvas.width = frame.displayWidth || frame.codedWidth;
        canvas.height = frame.displayHeight || frame.codedHeight;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(frame, 0, 0);
        const duration = (frame.duration || 100000) / 1000;
        frame.close();
        if (i < frameCount - 1) await new Promise(r => setTimeout(r, Math.max(20, duration)));
      }
      loops += 1;
      if (!shouldLoop) break;
      // loop infinito quando ativado
      await new Promise(r => setTimeout(r, 20));
    }
    try { decoder.close(); } catch {}
    return true;
  }

  function applyImageOverrides(cfg) {
    const map = (cfg.imageOverrides && typeof cfg.imageOverrides === 'object' && !Array.isArray(cfg.imageOverrides)) ? cfg.imageOverrides : {};
    const legacy = hasLegacyKeys(map);
    document.querySelectorAll('img').forEach(img => {
      if (excludedCmsElement(img)) return;
      const keys = keysFor(img, 'image', legacy);
      let applied = false;
      for (const k of keys) {
        const o = map[k]; if (!o || typeof o !== 'object') continue;
        applied = true;
        if (o.original && !img.dataset.cmsOriginal) img.dataset.cmsOriginal = o.original;
        if (o.alt != null) img.alt = String(o.alt);
        if (o.hidden) { img.hidden = true; img.style.display = 'none'; hideVideoForImg(img); hideGifCanvasForImg(img); break; }
        const src = safe(o.src || o.url || o.image) || (o.original ? safe(o.original) : '');
        const loop = o.loop !== false;
        if (src && isVideoMedia(src) && img.id !== 'logo') {
          const video = ensureVideoForImg(img);
          hideGifCanvasForImg(img);
          if (video.getAttribute('src') !== src) video.src = src;
          video.loop = !!loop;
          video.autoplay = true;
          video.muted = true;
          video.poster = safe(o.poster || '') || '';
          video.setAttribute('aria-label', o.alt || img.alt || 'Vídeo');
          break;
        }
        hideVideoForImg(img);
        if (src && isGifMedia(src) && img.id !== 'logo') {
          if (!loop) {
            const canvas = ensureGifCanvasForImg(img);
            img.hidden = true; img.style.display = 'none';
            canvas.hidden = false; canvas.style.display = '';
            const key = src + '|0';
            if (canvas.dataset.cmsGifKey !== key) {
              canvas.dataset.cmsGifKey = key;
              canvas.dataset.cmsGifSrc = src;
              playGifWithLoop(src, canvas, false).then(ok => {
                if (!ok) {
                  // fallback: GIF nativo (pode loopar no navegador)
                  canvas.hidden = true; canvas.style.display = 'none';
                  img.hidden = false; img.style.display = '';
                  img.src = src;
                  img.title = 'Este navegador não suporta desativar loop de GIF. Use MP4/WebM para controle total.';
                }
              }).catch(() => {
                canvas.hidden = true; canvas.style.display='none'; img.hidden=false; img.style.display=''; img.src=src;
              });
            }
            break;
          }
          // loop ligado: usar GIF nativo (animação/loop natural, máxima compatibilidade)
          hideGifCanvasForImg(img);
          img.hidden = false; img.style.display = '';
          img.src = src;
          break;
        }
        hideGifCanvasForImg(img);
        img.hidden = false; img.style.display = '';
        if (src) { img.src = src; break; }
        if (o.original) { img.src = o.original; break; }
      }
      if (!applied && img.dataset.cmsOriginal && !(img.id === 'logo' && safe(cfg.logo))) { hideVideoForImg(img); hideGifCanvasForImg(img); img.src = img.dataset.cmsOriginal; img.hidden = false; img.style.display = ''; }
    });
    // Logo principal não quebra `GERENCIAR LOGOTIPOS`; substitui IG/AE quando há logo.
    const logo = safe(cfg.logo);
    const headerLogo = safe(cfg.headerLogo || cfg.logo);
    const headerEl = document.getElementById('cabecalho');
    if (headerEl) {
      const num = (v, fallback) => { const n = Number(v); return Number.isFinite(n) ? n : fallback; };
      headerEl.style.setProperty('--header-logo-size', num(cfg.headerLogoSize, 36) + 'px');
      headerEl.style.setProperty('--header-logo-x', num(cfg.headerLogoOffsetX, 0) + 'px');
      headerEl.style.setProperty('--header-logo-y', num(cfg.headerLogoOffsetY, 0) + 'px');
    }
    document.querySelectorAll('.brand-mark').forEach(mark => {
      const inHeader = !!mark.closest('#cabecalho,.main-header,.site-header');
      const src = inHeader ? headerLogo : logo;
      const hasLogo = !!src;
      mark.classList.toggle('has-logo', hasLogo); mark.classList.toggle('logo-only', hasLogo);
      mark.querySelectorAll('strong,small').forEach(el => { el.style.display = hasLogo ? 'none' : ''; });
      let el = mark.querySelector('img');
      if (!el) { el = document.createElement('img'); el.alt = cfg.name || 'Igor Auto Elétrica'; el.loading = 'eager'; mark.appendChild(el); }
      if (hasLogo) { if (el.getAttribute('src') !== src) el.src = src; el.style.display = 'block'; }
      else { if (el.getAttribute('src')) el.removeAttribute('src'); el.style.display = 'none'; }
    });
    const favicon = safe(cfg.favicon);
    if (favicon) {
      let link = document.querySelector('link[rel~="icon"],link[rel="shortcut icon"]');
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      link.href = favicon;
    }
  }

  function navItems(cfg) {
    const raw = cfg.navigation || cfg.navLinks || [];
    if (!Array.isArray(raw)) return [];
    return raw.map((x, i) => ({
      id: trim(x.id || ''), className: trim(x.className || x.class || ''), label: trim(x.label || x.name || x.text), href: trim(x.href || x.url),
      target: x.target ? '_blank' : '', rel: x.target ? 'noopener' : '', visible: x.visible !== false && x.active !== false, order: Number(x.order) || i
    })).filter(x => x.label && x.href && x.visible).sort((a, b) => a.order - b.order);
  }

  function applyHeaderCta(cfg) {
    const el = document.querySelector('.header-cta'); if (!el) return;
    const label = trim(cfg.headerButtonText); const href = trim(cfg.headerButtonLink);
    if (label) {
      const arrow = document.createElement('span'); arrow.textContent = '↗';
      el.replaceChildren(document.createTextNode(label + ' '), arrow);
    }
    if (href) el.href = href;
    if (cfg.headerButtonVisible === false) el.hidden = true;
    else if (cfg.headerButtonVisible === true || label || href) el.hidden = false;
  }

  function applyNavigation(cfg) {
    const items = navItems(cfg); if (!items.length) return; // Keep real public links unless a complete replacement list is supplied.
    document.querySelectorAll('.navlinks').forEach(nav => {
      if (nav.closest('#panel,#login')) return;
      [...nav.querySelectorAll('a')].forEach(a => a.remove());
      items.forEach(item => {
        const a = document.createElement('a'); a.href = item.href; a.textContent = item.label;
        if (item.id && !/^nav-\d+$/.test(item.id)) a.id = item.id;
        if (item.className) a.className = item.className;
        if (item.target) { a.target = '_blank'; a.rel = 'noopener'; }
        const target = item.href.split('#')[0].split('?')[0].replace(/^\.\//, '').toLowerCase();
        const here = page();
        const isHere = !!target && (target === here || (here === 'index.html' && (target === '' || target === '/')));
        a.classList.toggle('active', isHere);
        if (isHere) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        nav.appendChild(a);
      });
    });
  }

  function applyFooter(cfg) {
    if (cfg.footerText != null || cfg.footer != null) setTextSafe(document.querySelector('#fText, .footer-bottom span'), cfg.footerText ?? cfg.footer ?? '');
    if (cfg.copyright) { const el = document.querySelector('.footer-bottom small'); if (el) setTextSafe(el, cfg.copyright); }
    const links = Array.isArray(cfg.footerLinks) ? cfg.footerLinks : [];
    if (links.length) {
      document.querySelectorAll('footer nav').forEach(nav => {
        [...nav.querySelectorAll('a')].forEach(a => a.remove());
        links.filter(x => x.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(x => {
          const a = document.createElement('a'); a.href = trim(x.href || x.url); a.textContent = trim(x.label || x.name); if (!a.href) return; nav.appendChild(a);
        });
      });
    }
    const user = trim(cfg.insta).replace(/^@/, ''); if (!user) return;
    document.querySelectorAll('.footer-instagram').forEach(a => { a.href = 'https://instagram.com/' + encodeURIComponent(user); a.textContent = 'Instagram @' + user; a.target = '_blank'; a.rel = 'noopener'; a.style.display = ''; });
  }

  function applyContacts(cfg) {
    const phoneLabel = trim(cfg.phone || cfg.contact?.phone);
    const phone = phoneLabel.replace(/\D/g, '');
    const email = trim(cfg.email || cfg.contact?.email); const insta = trim(cfg.insta).replace(/^@/, '');
    if (email) { const el = document.querySelector('#contactEmail, [data-contact-email]'); if (el) { setTextSafe(el, email); if (el.tagName === 'A') el.href = 'mailto:' + email; } }
    if (insta) { const el = document.querySelector('#contactInsta, [data-contact-instagram]'); if (el) { setTextSafe(el, '@' + insta); if (el.tagName === 'A') { el.href = 'https://instagram.com/' + encodeURIComponent(insta); el.target = '_blank'; el.rel = 'noopener'; } } document.querySelectorAll('a[href^="https://instagram.com"],a[href^="https://www.instagram.com"]').forEach(a => { a.href = 'https://instagram.com/' + encodeURIComponent(insta); }); }
    const address = trim(cfg.address); if (address) { const el = document.querySelector('#contactAddress, [data-contact-address]'); if (el) setTextSafe(el, address); }
    const addressBrief = trim(cfg.addressBrief); if (addressBrief) { const el = document.querySelector('#contactAddressBrief, [data-contact-address-brief]'); if (el) setTextSafe(el, addressBrief); }
    const hours = trim(cfg.hours || cfg.contactHours); if (hours) { const el = document.querySelector('#contactHours, [data-contact-hours]'); if (el) setTextSafe(el, hours); }
    if (phone) {
      const phoneDisplay = document.querySelector('#contactPhone, [data-contact-phone]'); if (phoneDisplay) setTextSafe(phoneDisplay, phoneLabel);
      document.querySelectorAll('.floating-wa, a[href^="https://wa.me"], a[href^="tel:"]').forEach(a => {
        if (a.closest('#panel,#login')) return;
        if (a.href.startsWith('https://wa.me') || a.classList.contains('floating-wa')) { a.href = 'https://wa.me/' + phone; a.target = '_blank'; a.rel = 'noopener'; }
      });
      document.querySelectorAll('[href^="tel:"]').forEach(a => { a.href = 'tel:+' + phone; });
    }
    const addr = cfg.address; const mapQuery = trim(cfg.mapQuery || cfg.addressMap || cfg.contact?.addressMap || addr || '');
    if (mapQuery) document.querySelectorAll('#mapFrame').forEach(f => { f.src = 'https://maps.google.com/maps?q=' + encodeURIComponent(mapQuery) + '&output=embed'; });
    if (cfg.hours || cfg.contactHours) { const el = document.querySelector('#contactHours, [data-cms="hours"], [data-cms-text="hours"]'); if (el) setTextSafe(el, cfg.hours || cfg.contactHours); }
  }

  function applySeo(cfg) {
    if (cfg.seoTitle && !isIndex()) document.title = cfg.seoTitle;
    const meta = document.querySelector('meta[name="description"]'); if (meta && cfg.seoDescription) meta.content = cfg.seoDescription;
    const ogImage = document.querySelector('meta[property="og:image"]'); const img = safe(cfg.seoImage); if (ogImage && img) ogImage.content = img;
  }

  function renderServiceDetails(cfg) {
    if (!page().endsWith('servicos.html')) return;
    const host = document.querySelector('.page-content'); if (!host) return;
    let list = Array.isArray(cfg.services) ? cfg.services.filter(s => s && s.active !== false && (s.name || s.title)) : [];
    if (!list.length && Array.isArray(cfg.serviceDetails)) list = cfg.serviceDetails.filter(s => s && s.active !== false && (s.name || s.title));
    if (!list.length || cfg.servicesComplete !== true) return; // não remove editorial real se não há lista estruturada completa
    const old = host.querySelectorAll('article.service-detail'); old.forEach(x => x.remove());
    list.forEach((s, i) => {
      const name = s.name || s.title; const title = s.title || name; const subtitle = s.subtitle || s.kicker || '';
      const description = s.description || s.text || ''; const details = Array.isArray(s.details) ? s.details : (Array.isArray(s.items) ? s.items : []);
      const img = safe(s.coverImage || s.cover || s.image || s.detailImage || ''); const detailImg = safe(s.detailImage || s.image || s.coverImage || s.cover || '');
      const a = document.createElement('article'); a.className = 'service-detail'; a.id = trim(s.id || s.key || s.slug || name.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, ''));
      a.innerHTML = `<div class="service-detail-media"></div><div class="service-detail-body"><span class="kicker"></span><h2></h2><p class="service-subtitle"></p><p class="service-description"></p><ul></ul><div class="page-actions"><a class="service-cta" target="_blank" rel="noopener"><span>↗</span></a></div></div>`;
      const media = a.querySelector('.service-detail-media');
      if (detailImg) { const image = document.createElement('img'); image.src = detailImg; image.alt = s.alt || title; image.loading = 'lazy'; image.decoding = 'async'; media.appendChild(image); }
      a.querySelector('.kicker').textContent = subtitle || `${String(i + 1).padStart(2, '0')} · ${name}`;
      a.querySelector('h2').textContent = title; a.querySelector('.service-subtitle').textContent = s.subtitleText || s.intro || '';
      a.querySelector('.service-description').textContent = description; const ul = a.querySelector('ul');
      details.forEach(d => { const li = document.createElement('li'); li.textContent = String(d); ul.appendChild(li); }); if (!details.length) ul.remove();
      const cta = a.querySelector('.service-cta'); cta.textContent = s.cta || s.button || 'Falar sobre ' + name + ' '; const span = document.createElement('span'); span.textContent = '↗'; cta.appendChild(span);
      cta.href = s.ctaLink || s.url || ('https://wa.me/' + (cfg.phone || '').replace(/\D/g, ''));
      host.insertBefore(a, host.querySelector('.final-cta') || null);
    });
  }

  function markCmsReady(source) {
    window.__igorCmsReady = true;
    try { document.dispatchEvent(new CustomEvent('igor:cms-ready', { detail: { source } })); } catch (e) { /* CustomEvent indisponível */ }
  }

  function applyCms(cfg) {
    applyTextOverrides(cfg); applyImageOverrides(cfg); applyHeaderCta(cfg); applyNavigation(cfg); applyFooter(cfg); applyContacts(cfg); applySeo(cfg); renderServiceDetails(cfg);
    document.documentElement.dataset.cmsReady = '1';
    markCmsReady('cms-public');
  }

  async function start() {
    // Não duplicar site.js no index; `site.js` chama `window.applyCmsOverrides`.
    const draft = (() => { try { return JSON.parse(localStorage.getItem('igor-cms-draft') || 'null'); } catch (e) { return null; } })();
    const cloud = await loadCfg(); const cfg = { ...cloud, ...(draft || {}) };
    if (isIndex()) { window.__cmsPublicConfig = cfg; return; } // site.js principal governa index
    applyCms(cfg);
  }

  window.applyCmsOverrides = applyCms;
  window.applyCmsPublic = applyCms;
  window.__cmsPublicLoad = loadCfg;
  start();
})();
