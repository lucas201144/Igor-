/* ==========================================================================
   IGOR AUTO ELÉTRICA — lógica do site, autenticação e painel administrativo.
   Mantém integralmente a integração com Supabase (site_config + Storage).
   ========================================================================== */

const $ = id => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
const setIf = (id, value) => { const v = String(value == null ? '' : value).trim(); if (v) setText(id, v); };

/* Título de seção editável pelo painel.
   Convenção: "|" quebra linha; as duas últimas palavras ficam em ênfase. */
function setHeading(id, value) {
  const el = $(id);
  if (!el) return;
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return;

  const lines = raw.split('|').map(s => s.trim()).filter(Boolean);
  const words = lines.join(' ').split(/\s+/).filter(Boolean);
  const accentCount = words.length > 2 ? 2 : 0;
  const accent = accentCount ? words.splice(-accentCount) : [];

  // reconstrói as linhas removendo as palavras de ênfase da última linha
  const rebuiltLines = [];
  let removed = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (removed >= accentCount) { rebuiltLines.unshift(lines[i]); continue; }
    const w = lines[i].split(/\s+/).filter(Boolean);
    const keep = w.slice(0, Math.max(0, w.length - (accentCount - removed)));
    removed += w.length - keep.length;
    const lineText = keep.join(' ');
    rebuiltLines.unshift(lineText);
  }
  while (rebuiltLines.length && rebuiltLines[rebuiltLines.length - 1] === '') rebuiltLines.pop();

  el.replaceChildren();
  rebuiltLines.forEach((line, idx) => {
    if (idx) el.appendChild(document.createElement('br'));
    if (line) el.appendChild(document.createTextNode(line + (idx === rebuiltLines.length - 1 && accent.length ? ' ' : '')));
  });
  if (accent.length) {
    const em = document.createElement('em');
    em.textContent = accent.join(' ');
    el.appendChild(em);
  }
}
function setAddress(el, value) {
  if (!el) return;
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return;
  el.replaceChildren();
  raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach((line, i) => {
    if (i) el.appendChild(document.createElement('br'));
    el.appendChild(document.createTextNode(line));
  });
}

// Configuração pública do Supabase. A chave publishable/anon pode ficar no frontend;
// nunca coloque service_role aqui.
const SUPABASE_URL = 'https://zitqgkmrndmivgkmzuvq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PIZUvRRpR8JzfVfFIngvHg_SPDfmZBh';
const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
const STORAGE_BUCKET = 'site-assets';
const CONFIG_TABLE = 'site_config';

const cfgNode = $('cfg');
const defaultCfg = cfgNode ? JSON.parse(cfgNode.textContent) : {};

// Número oficial da oficina. Os números abaixo eram usados em versões antigas
// do site e são migrados automaticamente, como já fazia o painel original.
const OFFICIAL_PHONE = '5584981303652';
const LEGACY_PHONES = ['5584981535031', '5584981606145'];
const officialPhone = value => {
  const digits = String(value || '').replace(/\D/g, '');
  return (!digits || LEGACY_PHONES.includes(digits)) ? OFFICIAL_PHONE : digits;
};
defaultCfg.phone = officialPhone(defaultCfg.phone);
defaultCfg.pano = '';
defaultCfg.gallery = Array.isArray(defaultCfg.gallery) ? defaultCfg.gallery : [];
defaultCfg.blue = '#0b2035';
defaultCfg.yellow = '#f2a51a';

let cfg = { ...defaultCfg };
let adminAuthorized = false;
let viewer = null;
let threePromise = null;

const DB_NAME = 'igor-auto-eletrica-site';
const STORE = 'settings';

/* ---------- Cache local (fallback offline) ---------- */
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function dbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function dbSet(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/* ---------- Upload ---------- */
function fileExtension(file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(ext) ? ext : 'jpg';
}
async function uploadImage(file, kind) {
  if (!file) return null;
  if (!adminAuthorized) throw new Error('Apenas administrador autorizado pode enviar imagens.');
  if (!supabaseClient) throw new Error('A biblioteca do Supabase não carregou. Verifique a conexão com a internet.');
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData?.session) throw new Error('Faça login do administrador antes de enviar imagens.');
  const path = `${kind}/${Date.now()}-${crypto.randomUUID()}.${fileExtension(file)}`;
  const { error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type || 'image/jpeg', cacheControl: '3600' });
  if (error) throw error;
  const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/* ---------- Configuração na nuvem ---------- */
// Chaves públicas necessárias para renderizar o site. O logo e a foto 360° são
// pesados (base64) e não entram neste carregamento leve: o logo próprio da marca
// é fixo e a foto 360° é buscada separadamente quando o visitante chega na seção.
const PUBLIC_KEYS = [
  'name', 'blue', 'yellow', 'phone', 'banner', 'heroTitle', 'heroText', 'btn',
  'btnLink', 'insta', 'reviewsUrl', 'footer', 'services',
  // Campos das seções da landing page
  'heroKicker', 'introKicker', 'introTitle', 'introText',
  'servicesKicker', 'servicesTitle', 'servicesText',
  'storyKicker', 'storyTitle', 'storyText',
  'spaceKicker', 'spaceTitle', 'spaceText',
  'reviewsKicker', 'reviewsTitle', 'reviewsText',
  'locationKicker', 'locationTitle', 'addressBrief', 'address', 'addressMap',
  'ctaKicker', 'ctaTitle', 'ctaText', 'ctaBtn',
  'seoTitle', 'seoDescription',
  'sections', 'animations'
];

async function loadCloudConfig() {
  const select = PUBLIC_KEYS.map(key => `${key}:config->>${key}`)
    .concat(['gallery:config->gallery', 'pano:config->>pano'])
    .join(',');
  const endpoint = `${SUPABASE_URL}/rest/v1/${CONFIG_TABLE}?id=eq.main&select=${encodeURIComponent(select)}`;
  const response = await fetch(endpoint, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const rows = await response.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;
  const clean = {};
  for (const key of Object.keys(row)) {
    if (row[key] !== null && row[key] !== undefined) clean[key] = row[key];
  }
  return clean;
}
async function saveCloudConfig(config) {
  if (!adminAuthorized) throw new Error('Apenas administrador autorizado pode salvar alterações.');
  if (!supabaseClient) throw new Error('Supabase não inicializado.');
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData?.session) throw new Error('Sessão expirada. Entre novamente no painel administrativo.');
  const { error } = await supabaseClient
    .from(CONFIG_TABLE)
    .upsert({ id: 'main', config, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
}

/* ---------- Serviços ---------- */
const norm = value => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

const SERVICE_VISUALS = [
  { match: ['alternador'], img: 'assets/images/servico-alternador.jpg', pos: 'center 55%' },
  { match: ['partida'], img: 'assets/images/servico-alternador.jpg', pos: '70% 45%' },
  { match: ['farol', 'ilumin'], img: 'assets/images/servico-farois.jpg', pos: 'center 55%' },
  { match: ['peca', 'componente'], img: 'assets/images/servico-pecas.jpg', pos: 'center 78%' },
  { match: ['eletric'], img: 'assets/images/oficina-equipe.jpg', pos: 'center 45%' }
];

function iconFor(name) {
  if (name.includes('alternador')) {
    return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-9 12h7l-1 8 10-13h-7z"/></svg>';
  }
  if (name.includes('partida')) {
    return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6.5 3 3M4 20l4.5-1 9.8-9.8a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z"/><path d="m13 8 3 3"/></svg>';
  }
  if (name.includes('farol') || name.includes('ilumin')) {
    return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 18h4M11 22h2M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1.2 1.3-1.3 2.5h-4.4c-.1-1.2-.5-1.9-1.3-2.5Z"/><path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M19.1 4.9l-1.4 1.4M20 12h2"/></svg>';
  }
  if (name.includes('peca') || name.includes('componente')) {
    return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/><circle cx="12" cy="12" r="4"/></svg>';
  }
  return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11l2 2v5h-2v-2H5v2H3v-5l2-2Z"/><path d="M5 11h14M7 14h.01M17 14h.01"/></svg>';
}

function visualFor(name) {
  const found = SERVICE_VISUALS.find(v => v.match.some(m => name.includes(m)));
  return found || { img: 'assets/images/oficina-equipe.jpg', pos: 'center 45%' };
}

// Garante que os serviços reais da oficina continuem presentes mesmo quando a
// configuração salva no Supabase for anterior a esta versão. Serviços que já
// existem na nuvem são preservados exatamente como o administrador escreveu.
const CANONICAL_SERVICES = [
  { key: 'eletrica', name: 'Elétrica automotiva', description: 'Diagnóstico e reparos nos sistemas elétricos do veículo.' },
  { key: 'alternador', name: 'Alternadores', description: 'Verificação e manutenção do sistema de carga.' },
  { key: 'partida', name: 'Motor de partida', description: 'Diagnóstico e manutenção do sistema de partida.' },
  { key: 'farois', name: 'Faróis e iluminação', description: 'Verificação e reparos na iluminação automotiva.' },
  { key: 'pecas', name: 'Peças automotivas', description: 'Peças e componentes para o sistema elétrico.' }
];

function mergeServices(text) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
  const missing = CANONICAL_SERVICES.filter(service =>
    !lines.some(line => norm(line).includes(service.key))
  );
  return [...lines, ...missing.map(s => `${s.name} | ${s.description}`)];
}

function renderServices(text) {
  const host = $('svc');
  if (!host) return;
  host.replaceChildren();
  const lines = mergeServices(text);
  lines.forEach((line, index) => {
    const parts = line.split('|');
    const name = (parts.shift() || 'Serviço').trim();
    const description = parts.join('|').trim();
    const key = norm(name);
    const visual = visualFor(key);

    const card = document.createElement('article');
    card.className = 'service-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'link');
    card.setAttribute('aria-label', `${name}. Falar com a oficina sobre este serviço.`);

    const img = document.createElement('img');
    img.src = visual.img;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 1200;
    img.height = 800;
    img.style.objectPosition = visual.pos;

    const top = document.createElement('div');
    top.className = 'service-top';
    top.innerHTML = `<span class="service-index">${String(index + 1).padStart(2, '0')} / ${String(lines.length).padStart(2, '0')}</span>`;

    const icon = document.createElement('span');
    icon.className = 'service-icon';
    icon.innerHTML = iconFor(key);
    top.appendChild(icon);

    const title = document.createElement('h3');
    title.textContent = name;

    const desc = document.createElement('p');
    desc.textContent = description;

    const link = document.createElement('span');
    link.className = 'service-link';
    link.textContent = 'Falar sobre este serviço';

    card.append(img, top, title, desc, link);

    const openService = () => {
      const message = 'Olá! Gostaria de informações sobre o serviço: ' + name + '.';
      if (cfg.phone) {
        window.open('https://wa.me/' + String(cfg.phone).replace(/\D/g, '') + '?text=' + encodeURIComponent(message), '_blank', 'noopener');
      } else {
        location.href = 'contato.html';
      }
    };
    card.addEventListener('click', openService);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openService(); }
    });

    host.appendChild(card);
  });
}

/* ---------- Aplicar configuração ---------- */
function apply() {
  const root = document.documentElement.style;
  root.setProperty('--navy', cfg.customTheme?.primary || cfg.blue || '#0b2035');
  root.setProperty('--amber', cfg.customTheme?.accent || cfg.yellow || '#f2a51a');

  setText('nm', cfg.name || 'Igor Auto Elétrica');
  setText('nm3', cfg.name || 'Igor Auto Elétrica');

  // Título do hero: duas linhas de texto e a última dupla de palavras em itálico âmbar.
  const titleEl = $('hTitle');
  if (titleEl) {
    const titleText = String(cfg.heroTitle || 'ENERGIA PARA SEGUIR EM FRENTE.')
      .replace(/\s+/g, ' ').trim();
    const words = titleText.split(' ').filter(Boolean);
    const accentWords = words.length > 2 ? words.splice(-2) : [];
    const lines = [];
    if (words.length > 2) {
      const mid = Math.floor(words.length / 2);
      lines.push(words.slice(0, mid).join(' '), words.slice(mid).join(' '));
    } else if (words.length) {
      lines.push(words.join(' '));
    }

    titleEl.replaceChildren();
    lines.forEach((line, index) => {
      if (index) titleEl.appendChild(document.createElement('br'));
      titleEl.appendChild(document.createTextNode(line + ' '));
    });
    if (accentWords.length) {
      if (lines.length) titleEl.appendChild(document.createElement('br'));
      const accent = document.createElement('em');
      accent.textContent = accentWords.join(' ');
      titleEl.appendChild(accent);
    }
  }

  setText('hText', cfg.heroText || '');
  setText('fText', cfg.footer || '');
  if (cfg.name) document.title = cfg.name + ' · Elétrica automotiva';

  // O símbolo quadrado IG/AE é permanente. Um logo enviado pelo painel é
  // exibido dentro do mesmo quadrado (nunca substitui a marca).
  const logo = $('logo');
  const brandMark = $('brandMark');
  const logoSrc = String(cfg.logo || '').trim();
  const isRemoteLogo = /^https?:\/\//i.test(logoSrc);
  if (brandMark) brandMark.hidden = false;
  if (logo) {
    if (isRemoteLogo) {
      logo.src = logoSrc;
      logo.style.display = 'block';
      logo.onerror = () => { logo.style.display = 'none'; brandMark?.classList.remove('has-logo'); };
      if (brandMark && !brandMark.contains(logo)) brandMark.appendChild(logo);
      brandMark?.classList.add('has-logo');
    } else {
      logo.removeAttribute('src');
      logo.style.display = 'none';
      brandMark?.classList.remove('has-logo');
      if (logoSrc) console.warn('Logo salvo como base64 foi ignorado por performance. Envie novamente pelo painel para que fique no Supabase Storage.');
    }
  }

  // A capa é fotográfica (arquivo local substituível). cfg.banner permanece
  // disponível no painel para compatibilidade, mas não sobrescreve a capa.
  const hero = $('hero');
  if (hero) { hero.style.backgroundImage = 'none'; hero.classList.remove('has'); }

  // Botão principal — preserva a seta decorativa.
  const button = $('wa');
  if (button) {
    button.replaceChildren();
    button.appendChild(document.createTextNode(cfg.btn || 'Fale conosco'));
    const arrow = document.createElement('span');
    arrow.textContent = '↗';
    button.appendChild(arrow);
    button.href = cfg.btnLink || (cfg.phone ? 'https://wa.me/' + String(cfg.phone).replace(/\D/g, '') : 'contato.html');
    if (button.href.startsWith('http')) { button.target = '_blank'; button.rel = 'noopener'; }
    else button.removeAttribute('target');
  }

  const floating = $('floatingWa');
  if (floating) {
    floating.href = cfg.phone ? 'https://wa.me/' + String(cfg.phone).replace(/\D/g, '') : 'contato.html';
    if (cfg.phone) { floating.target = '_blank'; floating.rel = 'noopener'; }
    else floating.removeAttribute('target');
  }

  const reviewsUrl = String(cfg.reviewsUrl || cfg.reviews?.url || '').trim();
  const reviewsSection = $('avaliacoes');
  const reviewsLink = $('reviewsLink');
  const reviewsButton = $('reviewsButton');
  if (reviewsSection) reviewsSection.style.display = reviewsUrl ? '' : 'none';
  if (reviewsLink) reviewsLink.style.display = '';
  if (reviewsButton && reviewsUrl) reviewsButton.href = reviewsUrl;

  const user = String(cfg.insta || '').replace(/^@/, '').trim();
  ['igTop', 'igFoot'].forEach(id => {
    const a = $(id);
    if (!a) return;
    if (user) {
      a.href = 'https://instagram.com/' + encodeURIComponent(user);
      a.style.display = 'inline-flex';
      a.textContent = id === 'igTop' ? 'Instagram' : 'Instagram @' + user;
      a.target = '_blank';
      a.rel = 'noopener';
    } else {
      a.style.display = 'none';
    }
  });

  const serviceText = Array.isArray(cfg.services)
    ? cfg.services.filter(item => item && item.active !== false)
        .map(item => String(item.name || 'Serviço') + ' | ' + String(item.description || '')).join('\n')
    : (typeof cfg.services === 'string' ? cfg.services : (defaultCfg.services || ''));
  renderServices(serviceText);

  const panoBox = $('panoBox');
  const noPano = $('noPano');
  const tourLink = $('tourLink');
  if (tourLink) tourLink.hidden = !cfg.pano;
  if (panoBox) panoBox.style.display = cfg.pano ? 'block' : 'none';
  if (noPano) noPano.style.display = cfg.pano ? 'none' : 'block';
  if (cfg.pano) initPano(cfg.pano);

  // CMS: textos das seções (campo vazio preserva o texto do design)
  setIf('heroKicker', cfg.heroKicker);
  setIf('iK', cfg.introKicker);
  setHeading('iT', cfg.introTitle);
  setIf('iX', cfg.introText);
  setIf('sK', cfg.servicesKicker);
  setHeading('sT', cfg.servicesTitle);
  setIf('sX', cfg.servicesText);
  setIf('stK', cfg.storyKicker);
  setHeading('stT', cfg.storyTitle);
  setIf('stX', cfg.storyText);
  setIf('spK', cfg.spaceKicker);
  setHeading('spT', cfg.spaceTitle);
  setIf('spX', cfg.spaceText);
  setIf('rvK', cfg.reviewsKicker);
  setHeading('rvT', cfg.reviewsTitle);
  setIf('rvX', cfg.reviewsText);
  setIf('lcK', cfg.locationKicker);
  setHeading('lcT', cfg.locationTitle);
  setIf('adrB', cfg.addressBrief);
  setAddress($('adrT'), cfg.address);
  setIf('ctaK', cfg.ctaKicker);
  setHeading('ctaT', cfg.ctaTitle);
  setIf('ctaX', cfg.ctaText);
  const ctaBtn = $('ctaBtn');
  if (ctaBtn && cfg.ctaBtn) {
    const arrow = document.createElement('span');
    arrow.textContent = '↗';
    ctaBtn.replaceChildren(document.createTextNode(cfg.ctaBtn + ' '), arrow);
  }

  // CMS: visibilidade das seções
  const sections = cfg.sections && typeof cfg.sections === 'object' ? cfg.sections : {};
  document.querySelectorAll('[data-section]').forEach(el => {
    const key = el.dataset.section;
    el.hidden = sections[key] === false;
  });

  // CMS: animações globais (o prefers-reduced-motion sempre vence)
  const motionOn = !(cfg.animations && cfg.animations.enabled === false);
  document.documentElement.dataset.motion = motionOn ? 'on' : 'off';
  document.dispatchEvent(new CustomEvent('igor:motion', { detail: { enabled: motionOn } }));

  // CMS: SEO da página inicial
  if (cfg.seoTitle) {
    document.title = cfg.seoTitle;
    const og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute('content', cfg.seoTitle);
  }
  if (cfg.seoDescription) {
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', cfg.seoDescription);
    const ogd = document.querySelector('meta[property="og:description"]');
    if (ogd) ogd.setAttribute('content', cfg.seoDescription);
  }

  const mapFrame = $('mapFrame');
  const mapRoute = $('mapRoute');
  const mapQuery = encodeURIComponent(
    cfg.addressMap ||
    (cfg.address ? String(cfg.address).replace(/\s*\n\s*/g, ', ') : '') ||
    ((cfg.name || 'Igor Auto Elétrica') + ', Parnamirim, RN')
  );
  if (mapFrame) mapFrame.src = 'https://maps.google.com/maps?q=' + mapQuery + '&t=&z=13&ie=UTF8&iwloc=&output=embed';
  if (mapRoute) mapRoute.href = 'https://www.google.com/maps/dir/?api=1&destination=' + mapQuery;
}

/* ---------- Visita 360° (Three.js sob demanda) ---------- */
function loadThree() {
  if (window.THREE) return Promise.resolve();
  if (threePromise) return threePromise;
  threePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('three-load'));
    document.head.appendChild(script);
  });
  return threePromise;
}

async function initPano(url) {
  try { await loadThree(); } catch {
    const noPano = $('noPano');
    if (noPano) {
      noPano.textContent = 'O visualizador 360° precisa de conexão com a internet para carregar. O restante do site funciona normalmente.';
      noPano.style.display = 'block';
    }
    return;
  }
  if (viewer === url) return;
  viewer = url;

  const el = $('pano');
  if (!el) return;
  el.replaceChildren();
  const width = () => Math.max(el.clientWidth, 1);
  const height = () => Math.max(el.clientHeight, 1);

  const scene = new THREE.Scene();
  let fov = 75;
  const camera = new THREE.PerspectiveCamera(fov, width() / height(), 1, 1100);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width(), height());
  el.appendChild(renderer.domElement);

  const geometry = new THREE.SphereGeometry(500, 60, 40);
  geometry.scale(-1, 1, 1);
  new THREE.TextureLoader().load(url, texture => {
    scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture })));
  }, undefined, () => {
    const noPano = $('noPano');
    if (noPano) {
      noPano.textContent = 'Não foi possível carregar a foto 360°. Tente enviar a imagem novamente.';
      noPano.style.display = 'block';
    }
  });

  let lon = 0, lat = 0, dragging = false, lastX = 0, lastY = 0, auto = true;
  const setZoom = delta => {
    fov = Math.max(35, Math.min(100, fov + delta));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    setText('zoomLabel', 'Zoom ' + (75 / fov).toFixed(1).replace('.0', '') + '×');
  };
  if ($('zoomIn')) $('zoomIn').onclick = () => setZoom(-7);
  if ($('zoomOut')) $('zoomOut').onclick = () => setZoom(7);

  el.onwheel = e => { e.preventDefault(); setZoom(e.deltaY < 0 ? -4 : 4); };
  el.ontouchmove = e => { if (e.touches.length > 1) e.preventDefault(); };
  setText('zoomLabel', 'Zoom 1×');

  el.onpointerdown = e => { dragging = true; auto = false; lastX = e.clientX; lastY = e.clientY; el.setPointerCapture(e.pointerId); };
  el.onpointerup = () => { dragging = false; };
  el.onpointercancel = () => { dragging = false; };
  el.onpointermove = e => {
    if (!dragging) return;
    lon -= (e.clientX - lastX) * .2;
    lat = Math.max(-85, Math.min(85, lat + (e.clientY - lastY) * .2));
    lastX = e.clientX; lastY = e.clientY;
  };

  const resize = () => {
    if (!el.isConnected) return;
    camera.aspect = width() / height();
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height());
  };
  window.addEventListener('resize', resize);

  (function render() {
    if (viewer !== url) { renderer.dispose(); geometry.dispose(); return; }
    requestAnimationFrame(render);
    if (auto) lon += .04;
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon);
    camera.lookAt(500 * Math.sin(phi) * Math.cos(theta), 500 * Math.cos(phi), 500 * Math.sin(phi) * Math.sin(theta));
    renderer.render(scene, camera);
  })();
}

/* ---------- Painel administrativo ---------- */
const fields = {
  fName: 'name', fHTitle: 'heroTitle', fHText: 'heroText', fBtn: 'btn',
  fBtnLink: 'btnLink', fSvc: 'services', fPhone: 'phone', fInsta: 'insta',
  fFoot: 'footer', fReviews: 'reviewsUrl', fBlue: 'blue', fYellow: 'yellow',
  // Endereço
  fAdrB: 'addressBrief', fAdrT: 'address', fAdrMap: 'addressMap',
  // Seções da página inicial
  fIK: 'introKicker', fIT: 'introTitle', fIX: 'introText',
  fSK: 'servicesKicker', fST: 'servicesTitle', fSX: 'servicesText',
  fStK: 'storyKicker', fStT: 'storyTitle', fStX: 'storyText',
  fSpK: 'spaceKicker', fSpT: 'spaceTitle', fSpX: 'spaceText',
  fRvK: 'reviewsKicker', fRvT: 'reviewsTitle', fRvX: 'reviewsText',
  fLcK: 'locationKicker', fLcT: 'locationTitle',
  fCtaK: 'ctaKicker', fCtaT: 'ctaTitle', fCtaX: 'ctaText', fCtaBtn: 'ctaBtn',
  // SEO
  fSeoTitle: 'seoTitle', fSeoDesc: 'seoDescription'
};

const sectionToggles = {
  secIntro: 'intro', secServices: 'services', secStory: 'story', secSpace: 'space',
  secReviews: 'reviews', secLocation: 'location', secCta: 'cta'
};

function openPanel() {
  if (!adminAuthorized) {
    if ($('lgMsg')) $('lgMsg').textContent = 'Acesso exclusivo para administrador autorizado.';
    return;
  }
  for (const id in fields) {
    const el = $(id);
    if (!el) continue;
    const value = cfg[fields[id]];
    if (id === 'fSvc' && Array.isArray(value)) {
      el.value = value.filter(item => item && item.active !== false)
        .map(item => `${item.name || ''} | ${item.description || ''}`).join('\n');
    } else if (id === 'fReviews') {
      el.value = cfg.reviewsUrl || cfg.reviews?.url || '';
    } else {
      el.value = value || '';
    }
  }
  if ($('fNoBanner')) $('fNoBanner').checked = false;
  const sectionsCfg = (cfg.sections && typeof cfg.sections === 'object') ? cfg.sections : {};
  for (const id in sectionToggles) {
    const el = $(id);
    if (el) el.checked = sectionsCfg[sectionToggles[id]] !== false;
  }
  const animEl = $('fAnim');
  if (animEl) animEl.checked = !(cfg.animations && cfg.animations.enabled === false);
  if ($('panel')) $('panel').style.display = 'block';
}

if ($('lg')) $('lg').addEventListener('click', e => {
  e.preventDefault();
  if ($('lgMsg')) $('lgMsg').textContent = '';
  if ($('pw')) $('pw').value = '';
  if ($('login')) $('login').style.display = 'flex';
  if ($('authEmail')) $('authEmail').focus();
});
if ($('lgX')) $('lgX').onclick = () => { if ($('login')) $('login').style.display = 'none'; };

if ($('lgGo')) $('lgGo').onclick = async () => {
  const msg = $('lgMsg');
  if (msg) { msg.style.color = '#b42318'; }
  if (!supabaseClient) { if (msg) msg.textContent = 'Não foi possível carregar o Supabase. Verifique sua conexão.'; return; }
  const email = $('authEmail').value.trim();
  const password = $('pw').value;
  if (!email || !password) { if (msg) msg.textContent = 'Digite o e-mail e a senha do administrador.'; return; }
  $('lgGo').disabled = true; $('lgGo').textContent = 'Entrando…';
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const user = data?.user;
    if (user?.app_metadata?.role !== 'admin') {
      await supabaseClient.auth.signOut();
      throw new Error('Esta conta não tem permissão de administrador. Solicite ao responsável a liberação do acesso.');
    }
    adminAuthorized = true;
    if ($('login')) $('login').style.display = 'none';
    openPanel();
    if (msg) msg.textContent = '';
  } catch (err) {
    if (msg) msg.textContent = 'Falha no login: ' + (err.message || 'verifique e-mail e senha.');
  } finally {
    $('lgGo').disabled = false; $('lgGo').textContent = 'Entrar';
  }
};

if ($('pw')) $('pw').onkeydown = e => { if (e.key === 'Enter') $('lgGo').click(); };
if ($('authEmail')) $('authEmail').onkeydown = e => { if (e.key === 'Enter') $('pw').focus(); };
if ($('close')) $('close').onclick = () => { if ($('panel')) $('panel').style.display = 'none'; };
if ($('backTop')) $('backTop').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });

function updateScrollUI() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const bar = $('progress');
  if (bar) bar.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + '%';
  if ($('backTop')) $('backTop').classList.toggle('show', window.scrollY > 420);
}
window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

if ($('save')) $('save').onclick = async () => {
  const msg = $('msg');
  const saveButton = $('save');
  saveButton.disabled = true;
  if (msg) msg.textContent = 'Enviando imagens e salvando no Supabase…';
  try {
    for (const id in fields) {
      const el = $(id);
      if (el) cfg[fields[id]] = el.value;
    }
    cfg.name = String(cfg.name || '').trim() || 'Igor Auto Elétrica';
    cfg.phone = String(cfg.phone || '').replace(/\D/g, '');
    cfg.reviews = { ...(cfg.reviews || {}), url: cfg.reviewsUrl || cfg.reviews?.url || '' };
    // CMS: seções visíveis e animações
    const sectionsCfg = {};
    for (const id in sectionToggles) sectionsCfg[sectionToggles[id]] = $(id) ? $(id).checked : true;
    cfg.sections = { ...(cfg.sections || {}), ...sectionsCfg };
    cfg.animations = { ...(cfg.animations || {}), enabled: $('fAnim') ? $('fAnim').checked : true };
    if ($('fNoBanner')?.checked) cfg.banner = '';

    const logo = await uploadImage($('fLogo').files[0], 'logo');
    const banner = await uploadImage($('fBanner').files[0], 'banner');
    const pano = await uploadImage($('fPano').files[0], 'pano');
    const galleryFiles = [...($('fGallery').files || [])];
    const galleryUrls = [];
    for (const file of galleryFiles) galleryUrls.push(await uploadImage(file, 'gallery'));

    if (galleryUrls.length) {
      cfg.gallery = [...(cfg.gallery || []), ...galleryUrls.map(url => ({ url, alt: 'Foto da Igor Auto Elétrica' }))];
    }
    if (logo) cfg.logo = logo;
    if (banner) cfg.banner = banner;
    if (pano) cfg.pano = pano;

    await saveCloudConfig(cfg);
    await dbSet('config', cfg);
    apply();

    ['fLogo', 'fBanner', 'fPano', 'fGallery'].forEach(id => { if ($(id)) $(id).value = ''; });
    if (msg) {
      msg.style.color = '#0f7a3d';
      msg.textContent = 'Salvo no Supabase! As imagens foram enviadas ao Storage e as configurações foram publicadas para todos os visitantes.';
    }
  } catch (err) {
    if (msg) {
      msg.style.color = '#b42318';
      msg.textContent = 'Não foi possível salvar no Supabase: ' + (err.message || err) + '. Confira a tabela, o bucket e as políticas SQL indicadas na conversa.';
    }
  } finally {
    saveButton.disabled = false;
  }
};

/* ---------- Inicialização ---------- */
// Primeira pintura imediata com o conteúdo do HTML: os serviços e o título
// aparecem sem esperar a resposta do Supabase (sem "flash" de seção vazia).
apply();

(async function start() {
  try {
    // Supabase é a fonte principal; IndexedDB fica como fallback se a rede estiver indisponível.
    let saved = null;
    try { saved = await loadCloudConfig(); }
    catch (cloudError) { console.warn('Não foi possível carregar do Supabase; tentando cache local:', cloudError); }
    if (!saved) saved = await dbGet('config');
    if (saved) cfg = { ...defaultCfg, ...saved };
    cfg.phone = officialPhone(cfg.phone);
  } catch (e) {
    console.warn('Usando configurações padrão:', e);
  }
  apply();
})();

/* ---------- Microinterações acessíveis ---------- */
(function addVisualInteractions() {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('.main-header, .site-header');
  const updateHeader = () => { if (header) header.classList.toggle('scrolled', window.scrollY > 12); };
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  // Inclinação sutil nos cartões, apenas com mouse/trackpad.
  if (!reduceMotion && document.documentElement.dataset.motion !== 'off' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', event => {
      const card = event.target.closest('.service-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      const rx = (0.5 - y) * 2;
      const ry = (x - 0.5) * 2.5;
      card.style.transform = `perspective(1100px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
    }, { passive: true });
    document.addEventListener('pointerout', event => {
      const card = event.target.closest('.service-card');
      if (card && !card.contains(event.relatedTarget)) card.style.transform = '';
    });
  }

  // Feedback visual nos botões sem bloquear o comportamento original.
  document.addEventListener('click', event => {
    const control = event.target.closest('.btn, .pano-controls button, #backTop');
    if (!control || reduceMotion || document.documentElement.dataset.motion === 'off') return;
    control.classList.remove('tap-feedback');
    void control.offsetWidth;
    control.classList.add('tap-feedback');
    window.setTimeout(() => control.classList.remove('tap-feedback'), 320);
  });
})();
