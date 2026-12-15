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
defaultCfg.logoPlacements = Array.isArray(defaultCfg.logoPlacements) ? defaultCfg.logoPlacements : [];
defaultCfg.contentOverrides = defaultCfg.contentOverrides && typeof defaultCfg.contentOverrides === 'object' ? defaultCfg.contentOverrides : {};
defaultCfg.imageOverrides = defaultCfg.imageOverrides && typeof defaultCfg.imageOverrides === 'object' ? defaultCfg.imageOverrides : {};
defaultCfg.navigation = Array.isArray(defaultCfg.navigation) ? defaultCfg.navigation : [];
defaultCfg.navLinks = Array.isArray(defaultCfg.navLinks) ? defaultCfg.navLinks : [];
defaultCfg.footerLinks = Array.isArray(defaultCfg.footerLinks) ? defaultCfg.footerLinks : [];
defaultCfg.versions = Array.isArray(defaultCfg.versions) ? defaultCfg.versions : [];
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
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'ico', 'svg'];
const PANO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MIME_BY_EXTENSION = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  ico: 'image/x-icon', svg: 'image/svg+xml'
};

function fileExtension(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return IMAGE_EXTENSIONS.includes(ext) ? ext : '';
}

function randomUploadId() {
  try {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  } catch (error) { /* fallback abaixo */ }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function fileSizeLabel(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1).replace('.0', '') + ' MB';
  return Math.max(1, Math.round(bytes / 1024)) + ' kB';
}

function readImageDimensions(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const dimensions = { width: image.naturalWidth, height: image.naturalHeight };
      URL.revokeObjectURL(objectUrl);
      if (!dimensions.width || !dimensions.height) reject(new Error('A imagem selecionada está vazia ou corrompida.'));
      else resolve(dimensions);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível abrir a imagem. Use um arquivo JPG, PNG ou WebP válido.'));
    };
    image.src = objectUrl;
  });
}

function probeImageUrl(url) {
  return new Promise((resolve, reject) => {
    const probe = new Image();
    let settled = false;
    const finish = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      probe.onload = probe.onerror = null;
      if (error) reject(error); else resolve();
    };
    const timer = setTimeout(() => finish(new Error('tempo esgotado ao abrir a imagem')), 20000);
    probe.onload = () => finish();
    probe.onerror = () => finish(new Error('a imagem não abriu no navegador'));
    probe.src = url + (url.includes('?') ? '&' : '?') + 'probe=' + Date.now();
  });
}

async function verifyImageUrl(url) {
  try {
    const response = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (response.ok) {
      const type = (response.headers.get('content-type') || '').toLowerCase();
      if (!type || type.indexOf('image/') === 0) return;
    }
  } catch (error) { /* HEAD pode ser bloqueado por CORS; validamos pela imagem */ }
  await probeImageUrl(url);
}

async function validatePanoFile(file) {
  const type = String(file.type || '').toLowerCase();
  if (type && !/^image\/(jpeg|jpg|png|webp)$/.test(type)) {
    throw new Error('A foto 360° deve ser JPG, PNG ou WebP. Formatos como HEIC e SVG não são exibidos no tour.');
  }
  const dimensions = await readImageDimensions(file);
  if (dimensions.width < 1024 || dimensions.height < 512) {
    throw new Error('A foto 360° é pequena demais (' + dimensions.width + '×' + dimensions.height + ' px). Use pelo menos 1024×512 px.');
  }
  const ratio = dimensions.width / dimensions.height;
  if (Math.abs(ratio - 2) > 0.16) {
    throw new Error('A foto 360° precisa ser equiretangular na proporção 2:1 (ex.: 4096×2048). A imagem selecionada tem ' +
      dimensions.width + '×' + dimensions.height + ' px (proporção ' + ratio.toFixed(2) + ':1).');
  }
  return dimensions;
}

async function uploadImage(file, kind) {
  if (!file) return null;
  if (!adminAuthorized) throw new Error('Apenas administrador autorizado pode enviar imagens.');
  if (!supabaseClient) throw new Error('A biblioteca do Supabase não carregou. Verifique a conexão com a internet.');
  if (!file.size) throw new Error('O arquivo selecionado está vazio.');

  const ext = fileExtension(file);
  if (!ext) throw new Error('Formato não suportado. Envie JPG, PNG, WebP, GIF ou AVIF.');
  if (kind === 'pano' && !PANO_EXTENSIONS.includes(ext)) {
    throw new Error('A foto 360° deve ser JPG, PNG ou WebP. Formatos como GIF, HEIC e SVG não são exibidos no tour.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('A imagem tem ' + fileSizeLabel(file.size) + ' e ultrapassa o limite de 25 MB. Reduza o arquivo e tente novamente.');
  }
  if (kind === 'pano') await validatePanoFile(file);

  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData?.session) throw new Error('Faça login do administrador antes de enviar imagens.');

  const folder = String(kind || 'files').replace(/[^a-z0-9-]/gi, '') || 'files';
  const path = `${folder}/${Date.now()}-${randomUploadId()}.${ext}`;
  const { error } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, {
      upsert: false,
      contentType: file.type || MIME_BY_EXTENSION[ext] || 'application/octet-stream',
      cacheControl: '3600'
    });
  if (error) throw new Error('Falha no upload para o bucket ' + STORAGE_BUCKET + ': ' + (error.message || error));

  const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  const publicUrl = data && data.publicUrl;
  if (!publicUrl) throw new Error('O upload foi concluído, mas o Supabase não retornou a URL pública da imagem.');

  if (kind === 'favicon') return publicUrl;
  try {
    await verifyImageUrl(publicUrl);
  } catch (error) {
    throw new Error('O upload foi concluído, mas a imagem não ficou acessível publicamente (' + (error.message || error) +
      '). Verifique se o bucket ' + STORAGE_BUCKET + ' é público e se as políticas de leitura permitem acesso.');
  }
  return publicUrl;
}

/* ---------- Configuração na nuvem ---------- */
// Chaves públicas necessárias para renderizar o site. O logo e a foto 360° são
// pesados (base64) e não entram neste carregamento leve: o logo próprio da marca
// é fixo e a foto 360° é buscada separadamente quando o visitante chega na seção.
const PUBLIC_KEYS = [
  'name', 'nameSubtitle', 'blue', 'yellow', 'phone', 'banner', 'heroTitle', 'heroText', 'btn',
  'btnLink', 'insta', 'reviewsUrl', 'reviews', 'footer', 'services', 'servicesComplete',
  'logo', 'headerLogo', 'headerLogoSize', 'headerLogoOffsetX', 'headerLogoOffsetY',
  // CMS total: textos, imagens, navegação, rodapé, contato, SEO
  'contentOverrides', 'imageOverrides', 'navigation', 'navLinks', 'footerLinks',
  'footerText', 'footerTitle', 'copyright', 'hours', 'contactHours', 'email',
  'mapQuery', 'contact', 'serviceDetails', 'seoImage', 'favicon',
  'versions', 'changeLog', 'draft', 'published',
  // Campos das seções da landing page
  'heroKicker', 'introKicker', 'introTitle', 'introText',
  'servicesKicker', 'servicesTitle', 'servicesText',
  'storyKicker', 'storyTitle', 'storyText',
  'spaceKicker', 'spaceTitle', 'spaceText',
  'reviewsKicker', 'reviewsTitle', 'reviewsText',
  'locationKicker', 'locationTitle', 'addressBrief', 'address', 'addressMap',
  'ctaKicker', 'ctaTitle', 'ctaText', 'ctaBtn',
  'seoTitle', 'seoDescription',
  'sections', 'animations',
  // Experiência 360°
  'tour360Enabled', 'tour360Kicker', 'tour360Title', 'tour360Subtitle',
  'tour360Yaw', 'tour360Pitch', 'tour360Zoom', 'tour360ZoomMin', 'tour360ZoomMax',
  'tour360ShowHotspots', 'hotspots',
  'team', 'partners', 'teamKicker', 'teamTitle', 'teamText',
  'logoPlacements',
  'partnersKicker', 'partnersTitle', 'partnersText',
];

function parseJsonValue(value) {
  if (typeof value !== 'string') return value;
  const raw = value.trim();
  if (!raw || (raw[0] !== '{' && raw[0] !== '[')) return value;
  try { return JSON.parse(raw); } catch { return value; }
}

// Versões antigas do painel espalharam uma string JSON em objetos com chaves
// numéricas ("0", "1", ...). Ignoramos essas chaves ao normalizar.
function stripNumericKeys(value) {
  const parsed = parseJsonValue(value);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const clean = {};
  Object.keys(parsed).forEach(key => {
    if (!/^\d+$/.test(key)) clean[key] = parsed[key];
  });
  return clean;
}

function normalizeConfig(raw) {
  const clean = {};
  if (!raw || typeof raw !== 'object') return clean;
  Object.keys(raw).forEach(key => {
    if (raw[key] !== null && raw[key] !== undefined) clean[key] = raw[key];
  });
  if ('sections' in clean) clean.sections = stripNumericKeys(clean.sections);
  if ('animations' in clean) clean.animations = stripNumericKeys(clean.animations);
  if ('contentOverrides' in clean) clean.contentOverrides = parseJsonValue(clean.contentOverrides);
  if ('imageOverrides' in clean) clean.imageOverrides = parseJsonValue(clean.imageOverrides);
  if ('navigation' in clean) { const p = parseJsonValue(clean.navigation); clean.navigation = Array.isArray(p) ? p.filter(Boolean) : []; }
  if ('navLinks' in clean) { const p = parseJsonValue(clean.navLinks); clean.navLinks = Array.isArray(p) ? p.filter(Boolean) : []; }
  if ('footerLinks' in clean) { const p = parseJsonValue(clean.footerLinks); clean.footerLinks = Array.isArray(p) ? p.filter(Boolean) : []; }
  if ('contact' in clean) clean.contact = parseJsonValue(clean.contact);
  if ('serviceDetails' in clean) clean.serviceDetails = parseJsonValue(clean.serviceDetails);
  ['team', 'partners', 'hotspots', 'gallery', 'logoPlacements'].forEach(key => {
    if (!(key in clean)) return;
    const parsed = parseJsonValue(clean[key]);
    clean[key] = Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  });
  if ('pano' in clean) {
    const pano = parseJsonValue(clean.pano);
    clean.pano = typeof pano === 'string'
      ? pano.trim()
      : (pano && typeof pano.url === 'string' ? pano.url.trim() : '');
  }
  return clean;
}

async function loadCloudConfig() {
  // "->" preserva objetos e arrays como JSON; "->>" transformava tudo em texto.
  const select = ['updated_at'].concat(PUBLIC_KEYS.map(key => `${key}:config->${key}`))
    .concat(['gallery:config->gallery', 'pano:config->pano'])
    .join(',');
  const endpoint = `${SUPABASE_URL}/rest/v1/${CONFIG_TABLE}?id=eq.main&select=${encodeURIComponent(select)}`;
  const response = await fetch(endpoint, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const rows = await response.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) {
    window.siteMeta = { updatedAt: '' };
    return null;
  }
  const updatedAt = row.updated_at || '';
  delete row.updated_at;
  window.siteMeta = { updatedAt };
  return normalizeConfig(row);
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

function safeImageUrl(value) {
  const url = String(value || '').trim();
  return (/^https?:\/\//i.test(url) || url.startsWith('/') || url.startsWith('assets/')) ? url : '';
}

function normalizeService(item, index = 0) {
  if (typeof item === 'string') {
    const parts = item.split('|');
    const name = (parts.shift() || 'Serviço').trim();
    const description = parts.join('|').trim();
    return { name, title: name, subtitle: '', description, image: '', coverImage: '', detailImage: '', details: [], previousImage: '', active: true };
  }
  const source = item && typeof item === 'object' ? item : {};
  const name = String(source.name || source.title || 'Serviço').trim();
  const title = String(source.title || source.name || name).trim();
  const description = String(source.description || source.text || '').trim();
  const image = safeImageUrl(source.image || source.img || source.photo || source.picture || source.coverImage || source.cover || '');
  const coverImage = safeImageUrl(source.coverImage || source.cover || source.image || '');
  const detailImage = safeImageUrl(source.detailImage || source.detail || source.image || source.coverImage || '');
  const previousImage = safeImageUrl(source.previousImage || source.previous_image || '');
  const details = Array.isArray(source.details) ? source.details.filter(Boolean).map(String) : (Array.isArray(source.items) ? source.items.filter(Boolean).map(String) : []);
  return {
    name, title, subtitle: String(source.subtitle || source.kicker || '').trim(), description,
    image, coverImage, detailImage, details, previousImage,
    subtitleText: String(source.subtitleText || source.intro || '').trim(),
    cta: String(source.cta || source.button || '').trim(), ctaLink: String(source.ctaLink || source.url || '').trim(),
    alt: String(source.alt || '').trim(), active: source.active !== false
  };
}

function serviceKey(service) {
  return norm(service && service.name ? service.name : service) || ('servico-' + (service.index || 0));
}

function serviceList(value) {
  let list = [];
  if (Array.isArray(value)) {
    list = value.map((item, index) => normalizeService(item, index)).filter(service => service.name);
  } else {
    const text = String(value || '').trim();
    if (text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          list = parsed.map((item, index) => normalizeService(item, index)).filter(service => service.name);
          return list;
        }
      } catch (e) { /* cai para formato legado */ }
    }
    list = text.split('\n')
      .map(line => line.trim()).filter(Boolean)
      .map((line, index) => normalizeService(line, index));
  }
  return list;
}

function getPublicServices(text) {
  const raw = serviceList(text);
  const nameOf = service => norm(service.name);
  const complete = typeof cfg !== 'undefined' && cfg && cfg.servicesComplete === true;
  if (complete && raw.length) return raw;
  const missing = CANONICAL_SERVICES.filter(service =>
    !raw.some(item => nameOf(item).includes(service.key))
  ).map(service => normalizeService(`${service.name} | ${service.description}`));
  return [...raw, ...missing];
}

function renderServices(text) {
  const host = $('svc');
  if (!host) return;
  host.replaceChildren();
  // Configurações antigas (sem servicesComplete) continuam recebendo os cinco
  // serviços canônicos. Depois que o admin salva a lista, ela é a fonte da verdade.
  const lines = getPublicServices(text).filter(service => service.active !== false)
    .map((service, originalIndex) => ({ service, originalIndex, order: numberOr(service.order ?? service.ordenacao, originalIndex + 1) }))
    .sort((a, b) => a.order - b.order || a.originalIndex - b.originalIndex)
    .map(entry => entry.service);
  lines.forEach((service, index) => {
    const name = service.name || 'Serviço';
    const description = service.description || '';
    const key = norm(name);
    const visual = visualFor(key);
    const customImage = safeImageUrl(service.image || service.coverImage);
    const imageSrc = customImage || visual.img;

    const card = document.createElement('article');
    card.className = 'service-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'link');
    card.setAttribute('aria-label', `${name}. Falar com a oficina sobre este serviço.`);
    card.dataset.serviceName = name;

    const isVideo = /\.(mp4|webm|mov|m4v)(?:[?#].*)?$/i.test(String(imageSrc || ''));
    const mediaLoop = service.loop !== false;
    const img = document.createElement(isVideo ? 'video' : 'img');
    img.src = imageSrc;
    if (isVideo) { img.muted = true; img.loop = !!mediaLoop; img.autoplay = true; img.playsInline = true; img.controls = true; img.preload = 'metadata'; }
    else { img.alt = customImage ? name : ''; img.loading = 'lazy'; img.decoding = 'async'; img.width = 1200; img.height = 800; }
    img.style.objectPosition = customImage ? 'center center' : visual.pos;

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

/* ---------- Logotipos posicionáveis ---------- */
const LOGO_POSITIONS = [
  { id: 'cabecalho', label: 'Cabeçalho', target: 'cabecalho' },
  { id: 'rodape', label: 'Rodapé', target: 'contato' },
  { id: 'banner', label: 'Banner principal', target: 'hero' },
  { id: 'intro', label: 'Seção Sobre', target: 'intro' },
  { id: 'servicos', label: 'Seção Serviços', target: 'servicos' },
  { id: 'parceiros', label: 'Seção Parceiros', target: 'parceiros' },
  { id: 'custom', label: 'Seção personalizada', target: '' }
];

function numberOr(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? n : fallback; }

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function normalizeLogoPlacement(item, index = 0) {
  const source = item && typeof item === 'object' ? item : {};
  return {
    id: String(source.id || ('lp-' + index + '-' + Math.random().toString(36).slice(2, 8))),
    image: safeImageUrl(source.image || source.url || source.logo || ''),
    alt: String(source.alt || source.name || 'Logotipo'),
    position: LOGO_POSITIONS.some(p => p.id === source.position) ? source.position : 'cabecalho',
    customTarget: String(source.customTarget || source.target || '').trim(),
    size: clampNumber(source.size, 10, 300, 100),
    maxWidth: clampNumber(source.maxWidth, 16, 1200, 240),
    maxHeight: clampNumber(source.maxHeight, 16, 800, 120),
    alignX: ['left', 'center', 'right'].includes(source.alignX) ? source.alignX : 'center',
    alignY: ['top', 'middle', 'bottom'].includes(source.alignY) ? source.alignY : 'middle',
    // X/Y sem limite numérico; só rejeita valor inválido.
    offsetX: numberOr(source.offsetX, 0),
    offsetY: numberOr(source.offsetY, 0),
    margin: clampNumber(source.margin, 0, 200, 8),
    spacing: clampNumber(source.spacing, 0, 200, 8),
    showDesktop: source.showDesktop !== false,
    showMobile: source.showMobile !== false,
    active: source.active !== false
  };
}

function logoPlacementList(value) {
  return Array.isArray(value) ? value.map((item, index) => normalizeLogoPlacement(item, index)) : [];
}

function logoTarget(placement) {
  const meta = LOGO_POSITIONS.find(p => p.id === placement.position);
  const id = placement.position === 'custom' ? String(placement.customTarget || '').trim().replace(/^#/, '') : (meta ? meta.target : '');
  if (!id) return null;
  const byId = document.getElementById(id);
  const adminPanel = document.getElementById('panel');
  const isPublicTarget = el => {
    if (!el) return false;
    if (el.id === 'panel' || el.id === 'login') return false;
    if (adminPanel && (el === adminPanel || adminPanel.contains(el))) return false;
    if (el.closest && el.closest('#panel,#login')) return false;
    return true;
  };
  if (byId && isPublicTarget(byId)) return byId;
  let escaped = id;
  try { escaped = window.CSS && CSS.escape ? CSS.escape(id) : id; } catch (e) { /* ignore */ }
  const bySection = document.querySelector('[data-section="' + escaped + '"]');
  return isPublicTarget(bySection) ? bySection : null;
}

function renderLogoPlacements(list) {
  // Remove somente slots criados pelo CMS; nunca altera logo principal nem outros logos.
  document.querySelectorAll('.logo-placement-slot').forEach(slot => slot.remove());
  logoPlacementList(list).forEach(placement => {
    if (!placement.active) return;
    // Logo do cabeçalho é gerenciada por headerLogo/brand-mark (fluxo atual).
    if (placement.position === 'cabecalho') return;
    if (!placement.image) return; // sem logo não cria slot // sem logo não cria slot
    const target = logoTarget(placement);
    if (!target) return; // sem posição real no site
    const slot = document.createElement('div');
    slot.className = 'logo-placement-slot';
    slot.dataset.position = placement.position;
    slot.dataset.showDesktop = String(placement.showDesktop);
    slot.dataset.showMobile = String(placement.showMobile);
    if (!placement.showDesktop) slot.classList.add('lp-desktop-off');
    if (!placement.showMobile) slot.classList.add('lp-mobile-off');
    slot.style.setProperty('--lp-size', String(placement.size / 100));
    slot.style.setProperty('--lp-max-w', placement.maxWidth + 'px');
    slot.style.setProperty('--lp-max-h', placement.maxHeight + 'px');
    slot.style.setProperty('--lp-align-x', placement.alignX === 'left' ? 'flex-start' : placement.alignX === 'right' ? 'flex-end' : 'center');
    slot.style.setProperty('--lp-align-y', placement.alignY === 'top' ? 'flex-start' : placement.alignY === 'bottom' ? 'flex-end' : 'center');
    slot.style.setProperty('--lp-offset-x', placement.offsetX + 'px');
    slot.style.setProperty('--lp-offset-y', placement.offsetY + 'px');
    slot.style.setProperty('--lp-margin', placement.margin + 'px');
    slot.style.setProperty('--lp-spacing', placement.spacing + 'px');

    const img = document.createElement('img');
    img.src = placement.image;
    img.alt = placement.alt || 'Logotipo';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    img.onerror = () => { slot.hidden = true; };
    slot.appendChild(img);
    target.appendChild(slot);
  });
}

function applyFavicon(candidate) {
  const links = [...document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"], link[rel~="apple-touch-icon"]')];
  const href = safeImageUrl(candidate);
  if (!href) {
    links.forEach(link => {
      if (link.dataset.cmsOriginal) { link.href = link.dataset.cmsOriginal; delete link.dataset.cmsOriginal; }
    });
    return;
  }
  const type = href.endsWith('.ico') ? 'image/x-icon' : href.endsWith('.svg') ? 'image/svg+xml' : href.endsWith('.webp') ? 'image/webp' : href.endsWith('.jpg') || href.endsWith('.jpeg') ? 'image/jpeg' : 'image/png';
  if (!links.length) {
    const link = document.createElement('link'); link.rel = 'icon'; link.href = href; link.type = type; document.head.appendChild(link); return;
  }
  links.forEach(link => {
    if (!link.dataset.cmsOriginal) link.dataset.cmsOriginal = link.getAttribute('href') || '';
    link.href = href; link.type = type;
  });
}

/* ---------- Aplicar configuração ---------- */
function apply() {
  const root = document.documentElement.style;
  root.setProperty('--navy', cfg.customTheme?.primary || cfg.blue || '#0b2035');
  root.setProperty('--amber', cfg.customTheme?.accent || cfg.yellow || '#f2a51a');

  setText('nm', cfg.name || 'Igor Auto Elétrica');
  setText('nmSubtitle', cfg.nameSubtitle || 'Elétrica Automotiva');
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

  // Logo enviada substitui IG/AE; `headerLogo` controla SO cabeçalho; não cria marca inventada.
  const logoSrc = safeImageUrl(cfg.logo);
  const headerLogo = safeImageUrl(cfg.headerLogo || logoSrc);
  // Referência do cabeçalho = centro; X negativo=esquerda, X positivo=direita. Sem clamp artificial.
  const headerEl = $('cabecalho');
  if (headerEl) {
    headerEl.style.setProperty('--header-logo-size', numberOr(cfg.headerLogoSize, 36) + 'px');
    headerEl.style.setProperty('--header-logo-x', numberOr(cfg.headerLogoOffsetX, 0) + 'px');
    headerEl.style.setProperty('--header-logo-y', numberOr(cfg.headerLogoOffsetY, 0) + 'px');
  }
  applyFavicon(cfg.favicon || '');
  document.querySelectorAll('.brand-mark').forEach(mark => {
    const inHeader = !!mark.closest('#cabecalho,.main-header,.site-header');
    const src = inHeader ? headerLogo : logoSrc;
    const hasLogo = !!src;
    mark.hidden = false;
    mark.classList.toggle('has-logo', hasLogo);
    mark.classList.toggle('logo-only', hasLogo);
    mark.querySelectorAll('strong, small').forEach(el => { el.style.display = hasLogo ? 'none' : ''; });
    let img = mark.querySelector('img');
    if (!img) {
      img = document.createElement('img');
      img.alt = cfg.name || 'Igor Auto Elétrica';
      img.loading = 'eager';
      img.decoding = 'async';
      img.draggable = false;
      mark.appendChild(img);
      if (mark.id === 'brandMark' && !document.getElementById('logo')) img.id = 'logo';
    }
    if (hasLogo) {
      if (img.getAttribute('src') !== src) img.src = src;
      img.alt = cfg.name || 'Igor Auto Elétrica';
      img.style.display = 'block';
      img.onerror = () => {
        img.style.display = 'none';
        mark.classList.remove('has-logo', 'logo-only');
        mark.querySelectorAll('strong, small').forEach(el => { el.style.display = ''; });
      };
    } else {
      img.removeAttribute('src');
      img.style.display = 'none';
    }
  });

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
  if (reviewsSection) reviewsSection.style.display = '';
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

  // Preservar objetos estruturados (imagem, ordem e active) ao renderizar o site público.
  renderServices(cfg.services);
  renderLogoPlacements(cfg.logoPlacements);

  // CMS: experiência 360°
  setIf('t360K', cfg.tour360Kicker);
  setHeading('t360T', cfg.tour360Title || 'Explore nossa estrutura');
  setIf('t360X', cfg.tour360Subtitle || 'Conheça nossa oficina em uma experiência imersiva.');
  const panoBox = $('panoBox');
  const noPano = $('noPano');
  const tourLink = $('tourLink');
  const tour360Enabled = cfg.tour360Enabled !== false;
  const hasPano = !!cfg.pano && tour360Enabled;
  if (tourLink) tourLink.hidden = !hasPano;
  if (panoBox) panoBox.hidden = !hasPano;
  if (noPano) {
    noPano.hidden = hasPano;
    if (!hasPano) {
      noPano.textContent = tour360Enabled
        ? 'A visita panorâmica 360° estará disponível em breve. Envie uma imagem equiretangular pelo painel.'
        : 'A experiência 360° está desativada no painel. Ative a opção no módulo Tour 360° para publicá-la.';
    }
  }
  const hotspotListEl = $('hotspotList');
  if (hotspotListEl) hotspotListEl.hidden = !(hasPano && cfg.tour360ShowHotspots !== false);
  const tour360TeaserImg = $('tour360TeaserImg');
  const tour360TeaserMedia = $('tour360TeaserMedia');
  if (tour360TeaserImg) { tour360TeaserImg.src = hasPano ? cfg.pano : ''; tour360TeaserImg.hidden = !hasPano; }
  if (tour360TeaserMedia) tour360TeaserMedia.hidden = !hasPano;
  if (hasPano && $('pano')) {
    initTour360(cfg.pano, currentTour360Options()).catch(error => {
      console.error('Tour 360°:', error);
      showTour360Error(error);
    });
  } else if (tour360) { tour360.dispose(); tour360 = null; }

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
  const animCfg = cfg.animations && typeof cfg.animations === 'object' ? cfg.animations : {};
  document.documentElement.dataset.motion = motionOn ? 'on' : 'off';
  document.documentElement.style.setProperty('--motion-speed', String(clamp(animCfg.speed, 0.3, 3, 1)));
  document.documentElement.style.setProperty('--motion-intensity', String(clamp(animCfg.intensity, 0, 2, 1)));
  document.documentElement.dataset.motionMode = ['up','fade','right'].includes(animCfg.mode) ? animCfg.mode : 'up';
  document.dispatchEvent(new CustomEvent('igor:motion', { detail: { enabled: motionOn, speed: clamp(animCfg.speed, 0.3, 3, 1), intensity: clamp(animCfg.intensity, 0, 2, 1) } }));

  renderTeam(); renderPartners(); renderReviews();
  setIf('teamK', cfg.teamKicker); setHeading('teamT', cfg.teamTitle); setIf('teamX', cfg.teamText);
  setIf('partnersK', cfg.partnersKicker); setHeading('partnersT', cfg.partnersTitle); setIf('partnersX', cfg.partnersText);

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

  // CMS total: overrides reais, navegação, rodapé, contato, SEO. `site.js` continua dono de dados.
  if (window.applyCmsOverrides) {
    try { window.applyCmsOverrides(cfg); } catch (e) { console.warn('Overrides CMS não aplicados:', e); }
  }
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

/* ---------- Experiência 360° — showroom digital ---------- */
const TOUR360_DEFAULTS = { yaw: 0, pitch: 0, zoomMin: 35, zoomMax: 100, initialFov: 100, showHotspots: true };

function hotspotMarkerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 96, 96);
  ctx.shadowColor = 'rgba(242,165,26,.9)';
  ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(48, 48, 26, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(242,165,26,.95)'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4; ctx.strokeStyle = '#0b2035'; ctx.stroke();
  ctx.beginPath(); ctx.arc(48, 48, 40, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(242,165,26,.45)'; ctx.lineWidth = 2; ctx.stroke();
  const tex = new THREE.Texture(c); tex.needsUpdate = true; return tex;
}

let tour360 = null;
let tour360InitToken = 0;

function setTour360Overlay(state, message) {
  const overlay = $('tour360Loading');
  const label = $('tour360LoadingText');
  const retry = $('tour360Retry');
  const pano = $('pano');
  if (label) label.textContent = message || '';
  if (overlay) {
    overlay.hidden = state === 'ready';
    overlay.classList.toggle('is-error', state === 'error');
    overlay.setAttribute('aria-live', state === 'error' ? 'assertive' : 'polite');
  }
  if (retry) retry.hidden = state !== 'error';
  if (pano) pano.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
}

function tour360ErrorMessage(error) {
  const message = String((error && error.message) || error || '');
  if (/three-load|failed to fetch|networkerror|load failed|tempo esgotado/i.test(message)) {
    return 'Não foi possível carregar o visualizador 360°. Verifique a conexão e tente novamente.';
  }
  if (/webgl|context/i.test(message)) {
    return 'Este navegador não conseguiu iniciar o visualizador 3D. Atualize o navegador ou ative a aceleração de hardware.';
  }
  if (/foto 360|404|not found|imagem não abriu/i.test(message)) {
    return 'Não foi possível carregar a foto 360°. Confira se a imagem publicada ainda existe no Supabase.';
  }
  return 'Não foi possível exibir o tour 360°. Tente novamente em instantes.';
}

function showTour360Error(error) {
  setTour360Overlay('error', tour360ErrorMessage(error));
}

async function initTour360(url, options) {
  const opts = Object.assign({}, TOUR360_DEFAULTS, options || {});
  const el = $('pano');
  if (!el) return;
  const noPano = $('noPano');
  const popup = $('tour360Popup');
  if (!url) { showTour360Error(new Error('foto 360 ausente')); return; }

  if (tour360 && tour360.url === url && !tour360.hasFailed()) {
    if (tour360.isReady()) setTour360Overlay('ready', '');
    tour360.setHotspots(opts.showHotspots ? (opts.hotspots || []) : []);
    return;
  }
  if (tour360) { tour360.dispose(); tour360 = null; }

  const token = ++tour360InitToken;
  const retry = $('tour360Retry');
  if (retry) {
    retry.onclick = () => {
      if (tour360) { tour360.dispose(); tour360 = null; }
      initTour360(url, opts).catch(showTour360Error);
    };
  }

  setTour360Overlay('loading', 'Carregando panorama 360°…');

  try { await loadThree(); } catch (error) {
    if (token === tour360InitToken) showTour360Error(error);
    return;
  }
  if (token !== tour360InitToken) return;
  if ($('panoBox') && $('panoBox').hidden) return;

  el.replaceChildren();

  let disposed = false;
  let raf = 0;
  let auto = true;

  const width = () => Math.max(el.clientWidth, 1);
  const height = () => Math.max(el.clientHeight, 1);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (error) {
    showTour360Error(error);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width(), height());
  renderer.setClearColor(0x050b12, 1);
  if ('outputEncoding' in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, width() / height(), 1, 1100);
  const geometry = new THREE.SphereGeometry(500, 60, 40);
  geometry.scale(-1, 1, 1);
  const sphere = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x0b2035 }));
  scene.add(sphere);

  const hotspotGroup = new THREE.Group();
  scene.add(hotspotGroup);
  let markerTexture = null;

  const placeOnSphere = (yawDeg, pitchDeg, r) => {
    const phi = THREE.MathUtils.degToRad(90 - (pitchDeg || 0));
    const theta = THREE.MathUtils.degToRad(yawDeg || 0);
    return new THREE.Vector3(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
  };

  let hotspots = [];

  function renderAccessibleList() {
    const list = $('hotspotList');
    if (!list) return;
    list.replaceChildren();
    hotspots.filter(h => h && h.active !== false).forEach((h, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tour360-hotspot-chip';
      b.innerHTML = '<span aria-hidden="true">◎</span> ' + escapeHtml(h.title || ('Ponto ' + (i + 1)));
      b.addEventListener('click', () => { goTo(h.yaw || 0, h.pitch || 0); openPopup(h); });
      list.appendChild(b);
    });
  }

  function setHotspots(list) {
    hotspots = Array.isArray(list) ? list.filter(Boolean) : [];
    while (hotspotGroup.children.length) hotspotGroup.remove(hotspotGroup.children[0]);
    if (opts.showHotspots) {
      if (!markerTexture) markerTexture = hotspotMarkerTexture();
      hotspots.filter(h => h.active !== false).forEach(h => {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTexture, depthTest: false, transparent: true }));
        sprite.position.copy(placeOnSphere(h.yaw || 0, h.pitch || 0, 460));
        sprite.scale.set(34, 34, 1);
        sprite.userData.hotspot = h;
        sprite.renderOrder = 10;
        hotspotGroup.add(sprite);
      });
    }
    renderAccessibleList();
  }

  function openPopup(h) {
    if (!popup || !h) return;
    const title = $('tour360PopupTitle');
    const text = $('tour360PopupText');
    if (title) title.textContent = h.title || '';
    if (text) text.textContent = h.text || '';
    const media = $('tour360PopupMedia');
    const img = String(h.image || '').trim();
    if (media) {
      media.replaceChildren();
      media.hidden = true;
      if (/^https?:\/\//i.test(img) || img.startsWith('/') || img.startsWith('assets/')) {
        const im = document.createElement('img');
        im.src = img;
        im.alt = h.title || '';
        im.loading = 'lazy';
        im.onerror = () => { media.hidden = true; };
        media.appendChild(im);
        media.hidden = false;
      }
    }
    popup.hidden = false;
  }
  function closePopup() { if (popup) popup.hidden = true; }
  if ($('tour360PopupClose')) $('tour360PopupClose').onclick = closePopup;

  let lon = Number(opts.yaw) || 0;
  let lat = clamp(opts.pitch, -85, 85, 0);
  const zoomMin = clamp(opts.zoomMin, 10, 120, TOUR360_DEFAULTS.zoomMin);
  const zoomMax = clamp(opts.zoomMax, 20, 140, TOUR360_DEFAULTS.zoomMax);
  function clampFov(v) { return Math.max(zoomMin, Math.min(zoomMax, v)); }
  let fov = clampFov(numberOr(opts.initialFov, TOUR360_DEFAULTS.initialFov));
  const initial = { lon: lon, lat: lat, fov: fov };
  let dragging = false, moved = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
  const activePointers = new Map();
  let pinchDistance = 0, pinchFov = fov;

  function setZoom(delta) {
    fov = clampFov(fov + delta);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    updateZoomLabel();
  }
  function updateZoomLabel() { setText('zoomLabel', 'Zoom ' + (75 / fov).toFixed(1).replace('.0', '') + '×'); }
  function goTo(yaw, pitch) { lon = yaw; lat = Math.max(-85, Math.min(85, pitch)); }
  function resetView() {
    lon = initial.lon;
    lat = initial.lat;
    fov = initial.fov;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    updateZoomLabel();
    closePopup();
  }

  if ($('zoomIn')) $('zoomIn').onclick = () => setZoom(-7);
  if ($('zoomOut')) $('zoomOut').onclick = () => setZoom(7);
  if ($('zoomReset')) $('zoomReset').onclick = resetView;
  const fullBtn = $('zoomFull');
  const stage = $('panoWrap') || el;
  function toggleFullscreen() {
    const d = document;
    if (!d.fullscreenElement) {
      const request = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (request) request.call(stage);
    } else {
      const exit = d.exitFullscreen || d.webkitExitFullscreen;
      if (exit) exit.call(d);
    }
  }
  if (fullBtn) fullBtn.onclick = toggleFullscreen;

  let hintHidden = false;
  function hideHint() {
    if (hintHidden) return;
    hintHidden = true;
    const hint = $('tour360Hint');
    if (hint) hint.classList.add('is-hidden');
  }

  function onWheel(event) {
    event.preventDefault();
    setZoom(event.deltaY < 0 ? -4 : 4);
    auto = false;
    hideHint();
  }
  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { el.setPointerCapture(event.pointerId); } catch (error) { /* alguns navegadores antigos */ }
    auto = false;
    hideHint();
    if (activePointers.size === 1) {
      dragging = true;
      moved = false;
      downX = lastX = event.clientX;
      downY = lastY = event.clientY;
    } else if (activePointers.size === 2) {
      const points = [...activePointers.values()];
      pinchDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      pinchFov = fov;
      dragging = false;
    }
  }
  function onPointerMove(event) {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2) {
      const points = [...activePointers.values()];
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      if (pinchDistance > 0 && distance > 0) {
        fov = clampFov(pinchFov * (pinchDistance / distance));
        camera.fov = fov;
        camera.updateProjectionMatrix();
        updateZoomLabel();
      }
      return;
    }
    if (!dragging) return;
    const dx = event.clientX - lastX, dy = event.clientY - lastY;
    if (Math.abs(event.clientX - downX) + Math.abs(event.clientY - downY) > 4) moved = true;
    lon -= dx * 0.2;
    lat = Math.max(-85, Math.min(85, lat + dy * 0.2));
    lastX = event.clientX;
    lastY = event.clientY;
  }
  function releasePointer(event, cancelled) {
    if (!activePointers.delete(event.pointerId)) return;
    if (activePointers.size === 0) {
      const shouldPick = dragging && !moved && !cancelled;
      dragging = false;
      if (shouldPick) pickHotspot(event.clientX, event.clientY);
    } else if (activePointers.size === 1) {
      const point = [...activePointers.values()][0];
      dragging = true;
      moved = true;
      lastX = point.x;
      lastY = point.y;
    } else {
      dragging = false;
    }
  }
  function onPointerUp(event) { releasePointer(event, false); }
  function onPointerCancel(event) { releasePointer(event, true); }
  function onTouchMove(event) { if (event.touches.length > 1) event.preventDefault(); }

  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', onPointerUp);
  el.addEventListener('pointercancel', onPointerCancel);
  el.addEventListener('touchmove', onTouchMove, { passive: false });

  function onKeyDown(event) {
    if (document.activeElement !== el) return;
    const step = event.shiftKey ? 10 : 3;
    let handled = true;
    switch (event.key) {
      case 'ArrowLeft': lon -= step; break;
      case 'ArrowRight': lon += step; break;
      case 'ArrowUp': lat = Math.min(85, lat + step); break;
      case 'ArrowDown': lat = Math.max(-85, lat - step); break;
      case '+': case '=': setZoom(-5); break;
      case '-': case '_': setZoom(5); break;
      case '0': resetView(); break;
      default: handled = false;
    }
    if (handled) { event.preventDefault(); hideHint(); }
  }
  el.addEventListener('keydown', onKeyDown);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pickHotspot(clientX, clientY) {
    if (!hotspotGroup.children.length) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(hotspotGroup.children, false)[0];
    if (hit && hit.object.userData.hotspot) openPopup(hit.object.userData.hotspot);
  }

  function resize() {
    if (disposed || !el.isConnected) return;
    if (!el.clientWidth || !el.clientHeight) return;
    camera.aspect = width() / height();
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height());
  }
  window.addEventListener('resize', resize);
  let resizeObserver = null;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(el);
  }
  document.addEventListener('fullscreenchange', resize);

  function onDocumentKeyDown(event) { if (event.key === 'Escape') closePopup(); }
  document.addEventListener('keydown', onDocumentKeyDown);

  function motionOff() {
    return document.documentElement.dataset.motion === 'off' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  auto = !motionOff();
  function onMotion(event) {
    auto = !(event.detail && !event.detail.enabled) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  document.addEventListener('igor:motion', onMotion);

  let isVisible = true;
  let intersectionObserver = null;
  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(entries => {
      isVisible = entries.some(entry => entry.isIntersecting);
    }, { rootMargin: '160px' });
    intersectionObserver.observe(el);
  }

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  let viewerReady = false;
  let viewerFailed = false;
  loader.load(url, texture => {
    if (disposed) { texture.dispose(); return; }
    if (THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    sphere.material.map = texture;
    sphere.material.color.set(0xffffff);
    sphere.material.needsUpdate = true;
    viewerReady = true;
    viewerFailed = false;
    if (noPano) noPano.hidden = true;
    setTour360Overlay('ready', '');
  }, undefined, () => {
    if (disposed) return;
    viewerFailed = true;
    showTour360Error(new Error('Não foi possível carregar a foto 360°.'));
  });

  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (!disposed) {
      viewerFailed = true;
      showTour360Error(new Error('O contexto WebGL foi perdido.'));
    }
  });

  setZoom(0);
  resetView();
  setHotspots(opts.hotspots || []);

  (function render() {
    if (disposed) return;
    raf = requestAnimationFrame(render);
    if (!isVisible || document.hidden) return;
    if (auto && !dragging) lon += 0.02;
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon);
    camera.lookAt(500 * Math.sin(phi) * Math.cos(theta), 500 * Math.cos(phi), 500 * Math.sin(phi) * Math.sin(theta));
    renderer.render(scene, camera);
  })();

  tour360 = {
    url,
    setHotspots,
    resetView,
    isReady: () => viewerReady,
    hasFailed: () => viewerFailed,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('fullscreenchange', resize);
      document.removeEventListener('keydown', onDocumentKeyDown);
      document.removeEventListener('igor:motion', onMotion);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerCancel);
      el.removeEventListener('touchmove', onTouchMove);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      try { if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (error) { /* ignore */ }
      if (sphere.material.map) sphere.material.map.dispose();
      geometry.dispose();
      sphere.material.dispose();
      renderer.dispose();
      if (markerTexture) markerTexture.dispose();
      el.replaceChildren();
    }
  };
}

function clamp(v, min, max, fallback) { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function initPano(url) { return initTour360(url, currentTour360Options()); }

function currentTour360Options() {
  const hotspots = Array.isArray(cfg.hotspots) ? cfg.hotspots : [];
  return {
    yaw: Number(cfg.tour360Yaw) || 0,
    pitch: Number(cfg.tour360Pitch) || 0,
    initialFov: clamp(cfg.tour360Zoom, 10, 140, TOUR360_DEFAULTS.initialFov),
    zoomMin: clamp(cfg.tour360ZoomMin, 10, 120, TOUR360_DEFAULTS.zoomMin),
    zoomMax: clamp(cfg.tour360ZoomMax, 20, 140, TOUR360_DEFAULTS.zoomMax),
    showHotspots: cfg.tour360ShowHotspots !== false,
    hotspots
  };
}

/* ---------- Painel administrativo ---------- */
const fields = {
  fName: 'name', fNameSubtitle: 'nameSubtitle', fHTitle: 'heroTitle', fHText: 'heroText', fBtn: 'btn',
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
  fSeoTitle: 'seoTitle', fSeoDesc: 'seoDescription',
  // Experiência 360°
  fT360K: 'tour360Kicker', fT360T: 'tour360Title', fT360X: 'tour360Subtitle',
  fT360Yaw: 'tour360Yaw', fT360Pitch: 'tour360Pitch', fT360Zoom: 'tour360Zoom',
  fT360ZoomMin: 'tour360ZoomMin', fT360ZoomMax: 'tour360ZoomMax',
  fTeamK: 'teamKicker', fTeamT: 'teamTitle', fTeamX: 'teamText',
  fPartnersK: 'partnersKicker', fPartnersT: 'partnersTitle', fPartnersX: 'partnersText'
};

const TOUR360_BOOLS = { t360Enabled: 'tour360Enabled', t360ShowHotspots: 'tour360ShowHotspots' };

const sectionToggles = {
  secIntro: 'intro', secServices: 'services', secStory: 'story', secSpace: 'space',
  secReviews: 'reviews', secLocation: 'location', secCta: 'cta', secTour360: 'tour360',
  secTeam: 'team', secPartners: 'partners'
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
  if ($('fAnimSpeed')) $('fAnimSpeed').value = (cfg.animations && cfg.animations.speed) ?? '';
  if ($('fAnimIntensity')) $('fAnimIntensity').value = (cfg.animations && cfg.animations.intensity) ?? '';
  if ($('fAnimMode')) $('fAnimMode').value = (cfg.animations && cfg.animations.mode) || 'up';
  if ($('fHeaderLogoSize')) $('fHeaderLogoSize').value = numberOr(cfg.headerLogoSize, 36);
  if ($('fHeaderLogoOffsetX')) $('fHeaderLogoOffsetX').value = numberOr(cfg.headerLogoOffsetX, 0);
  if ($('fHeaderLogoOffsetY')) $('fHeaderLogoOffsetY').value = numberOr(cfg.headerLogoOffsetY, 0);
  renderServicesAdmin(cfg.services);
  renderLogoPlacementsAdmin(cfg.logoPlacements);
  renderTeamAdmin(Array.isArray(cfg.team) ? cfg.team : []);
  renderReviewsAdmin(Array.isArray(cfg.reviews) ? cfg.reviews : []);
  renderPartnersAdmin(Array.isArray(cfg.partners) ? cfg.partners : []);
  for (const id in TOUR360_BOOLS) { const el = $(id); if (el) el.checked = cfg[TOUR360_BOOLS[id]] !== false; }
  if ($('fT360Yaw')) $('fT360Yaw').value = cfg.tour360Yaw ?? '';
  if ($('fT360Pitch')) $('fT360Pitch').value = cfg.tour360Pitch ?? '';
  if ($('fT360Zoom')) $('fT360Zoom').value = cfg.tour360Zoom ?? 100;
  if ($('fT360ZoomMin')) $('fT360ZoomMin').value = cfg.tour360ZoomMin ?? '';
  if ($('fT360ZoomMax')) $('fT360ZoomMax').value = cfg.tour360ZoomMax ?? '';
  renderHotspotsAdmin(Array.isArray(cfg.hotspots) ? cfg.hotspots : []);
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

function appendCmsVersion(config, previous) {
  const history = Array.isArray(config.versions) ? config.versions.slice() : [];
  const snapshot = { ...(previous || {}) }; delete snapshot.versions; delete snapshot.draft;
  const entry = { id: 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), label: 'Antes da publicação', snapshot };
  config.versions = [entry, ...history].slice(0, 12);
  return config.versions;
}

function restoreCmsVersion(versionId) {
  const list = Array.isArray(cfg.versions) ? cfg.versions : [];
  const version = list.find(v => v.id === versionId); if (!version || !version.snapshot) return false;
  const snapshot = JSON.parse(JSON.stringify(version.snapshot));
  const versions = list.slice();
  cfg = normalizeConfig({ ...cfg, ...snapshot, versions });
  apply();
  try { if ($('panel') && $('panel').style.display !== 'none') openPanel(); } catch (e) { /* preserve */ }
  document.dispatchEvent(new CustomEvent('igor:cms-restored', { detail: { versionId } }));
  return true;
}

function restoreCmsDraft() {
  try { localStorage.removeItem('igor-cms-draft'); } catch (e) { /* ignore */ }
  // Cancela alterações não salvas recarregando publicado + re-abrindo.
  return (async () => {
    let saved = null;
    try { saved = await loadCloudConfig(); } catch (e) { saved = await dbGet('config'); }
    if (!saved) saved = await dbGet('config');
    cfg = normalizeConfig({ ...defaultCfg, ...(saved || {}) }); cfg.phone = officialPhone(cfg.phone); apply();
    try { if ($('panel') && $('panel').style.display !== 'none') openPanel(); } catch (e) { /* preserve */ }
    document.dispatchEvent(new CustomEvent('igor:cms-cancelled'));
    return true;
  })();
}

window.restoreCmsVersion = restoreCmsVersion;
window.restoreCmsDraft = restoreCmsDraft;

if ($('save')) $('save').onclick = async () => {
  const msg = $('msg');
  const saveButton = $('save');
  saveButton.disabled = true;
  if (msg) msg.textContent = 'Salvando configurações no Supabase…';
  try {
    for (const id in fields) {
      const el = $(id);
      if (el) cfg[fields[id]] = el.value;
    }
    cfg.name = String(cfg.name || '').trim() || 'Igor Auto Elétrica';
    cfg.phone = String(cfg.phone || '').replace(/\D/g, '');
    cfg.reviewsUrl = cfg.reviewsUrl || (cfg.reviews && !Array.isArray(cfg.reviews) ? cfg.reviews.url || '' : '');
    const reviewList = collectReviews();
    if (reviewList.length || Array.isArray(cfg.reviews)) cfg.reviews = reviewList;
    // CMS: seções visíveis e animações. stripNumericKeys remove a poluição
    // deixada por versões antigas que salvavam esses objetos como texto.
    const sectionsCfg = {};
    for (const id in sectionToggles) sectionsCfg[sectionToggles[id]] = $(id) ? $(id).checked : true;
    cfg.sections = { ...stripNumericKeys(cfg.sections), ...sectionsCfg };
    cfg.animations = {
      ...stripNumericKeys(cfg.animations),
      enabled: $('fAnim') ? $('fAnim').checked : true,
      speed: clamp($('fAnimSpeed')?.value, 0.3, 3, 1),
      intensity: clamp($('fAnimIntensity')?.value, 0, 2, 1),
      mode: $('fAnimMode') ? $('fAnimMode').value : 'up'
    };
    // Serviços estruturados: imagem, texto, ordem e estado individual por card.
    prepareServiceImagePrevious();
    await uploadCmsRowImages('servicesAdmin', 'svc-photo-file', 'svc-image', 'service', msg);
    await uploadCmsRowImages('servicesAdmin', 'svc-detail-file', 'svc-detail-image', 'service', msg);
    cfg.services = collectServices();
    cfg.servicesComplete = cfg.services.length > 0;
    // CMS: catálogo
    await uploadCmsRowImages('teamAdmin', 'tm-photo-file', 'tm-photo', 'team', msg);
    await uploadCmsRowImages('partnersAdmin', 'pt-logo-file', 'pt-logo', 'partner', msg);
    cfg.team = collectTeam();
    cfg.partners = collectPartners();
    // Logotipos posicionáveis independentes; não substitui cfg.logo nem parceiros.
    await uploadCmsRowImages('logoPlacementsAdmin', 'lp-image-file', 'lp-image', 'logo-placement', msg);
    cfg.logoPlacements = collectLogoPlacements();
    // CMS: experiência 360°
    for (const id in TOUR360_BOOLS) { const el = $(id); if (el) cfg[TOUR360_BOOLS[id]] = el.checked; }
    cfg.tour360Yaw = Number($('fT360Yaw')?.value) || 0;
    cfg.tour360Pitch = Number($('fT360Pitch')?.value) || 0;
    cfg.tour360Zoom = clamp($('fT360Zoom')?.value ?? cfg.tour360Zoom, 10, 140, 100);
    cfg.tour360ZoomMin = clamp($('fT360ZoomMin')?.value, 10, 120, 35);
    cfg.tour360ZoomMax = clamp($('fT360ZoomMax')?.value, 20, 140, 100);
    cfg.hotspots = collectHotspots();

    const noBanner = !!$('fNoBanner')?.checked;
    const logoFile = $('fLogo')?.files?.[0] || null;
    const headerLogoFile = $('fHeaderLogo')?.files?.[0] || null;
    const bannerFile = noBanner ? null : ($('fBanner')?.files?.[0] || null);
  const faviconFile = $('fFavicon')?.files?.[0] || null;
    const panoFile = $('fPano')?.files?.[0] || null;
    const galleryFiles = [...($('fGallery')?.files || [])];

    if (logoFile && msg) msg.textContent = 'Enviando logotipo…';
    const logo = await uploadImage(logoFile, 'logo');
    if (headerLogoFile && msg) msg.textContent = 'Enviando logotipo só cabeçalho…';
    const headerLogo = await uploadImage(headerLogoFile, 'logo-header');
    if (bannerFile && msg) msg.textContent = 'Enviando banner…';
    const banner = await uploadImage(bannerFile, 'banner');
    if (faviconFile && msg) msg.textContent = 'Enviando favicon.';
    const favicon = faviconFile ? await uploadImage(faviconFile, 'favicon') : null;
    if (favicon) cfg.favicon = favicon;
    if (panoFile && msg) msg.textContent = 'Validando e enviando foto 360° (proporção 2:1)…';
    const pano = await uploadImage(panoFile, 'pano');

    const galleryUrls = [];
    for (let i = 0; i < galleryFiles.length; i++) {
      if (msg) msg.textContent = 'Enviando foto ' + (i + 1) + ' de ' + galleryFiles.length + ' da galeria…';
      galleryUrls.push(await uploadImage(galleryFiles[i], 'gallery'));
    }

    const galleryHost = $('galleryPreview');
    const galleryManaged = !!(galleryHost && galleryHost.getAttribute('data-gallery-ready') === '1');
    let galleryItems = Array.isArray(cfg.gallery) ? cfg.gallery.slice() : [];
    if (galleryManaged) {
      galleryItems = [...galleryHost.querySelectorAll('figure[data-url]')].map(figure => ({
        url: figure.getAttribute('data-url'),
        alt: (figure.querySelector('.gallery-alt')?.value || '').trim()
      })).filter(item => item.url);
    }
    if (galleryUrls.length) {
      cfg.gallery = [
        ...galleryItems,
        ...galleryUrls.map(url => ({ url, alt: '' }))
      ];
    } else if (galleryManaged) {
      cfg.gallery = galleryItems;
    }
    if (logo) cfg.logo = logo;
    if (headerLogo) cfg.headerLogo = headerLogo;
    if (banner) cfg.banner = banner;
    if (noBanner) cfg.banner = '';
    if (pano) cfg.pano = pano;

    cfg.headerLogoSize = numberOr($('fHeaderLogoSize')?.value, numberOr(cfg.headerLogoSize, 36));
    cfg.headerLogoOffsetX = numberOr($('fHeaderLogoOffsetX')?.value, numberOr(cfg.headerLogoOffsetX, 0));
    cfg.headerLogoOffsetY = numberOr($('fHeaderLogoOffsetY')?.value, numberOr(cfg.headerLogoOffsetY, 0));

    if (msg) msg.textContent = 'Publicando configurações no Supabase…';
    appendCmsVersion(cfg, JSON.parse(JSON.stringify(cfg)));
    await saveCloudConfig(cfg);
    await dbSet('config', cfg);
    window.siteMeta = { ...(window.siteMeta || {}), updatedAt: new Date().toISOString() };
    apply();
    renderServicesAdmin(cfg.services);
    syncServicesField();
    renderLogoPlacementsAdmin(cfg.logoPlacements);

    ['fLogo', 'fHeaderLogo', 'fBanner', 'fFavicon', 'fPano', 'fGallery'].forEach(id => { if ($(id)) $(id).value = ''; });
    if ($('fNoBanner')) $('fNoBanner').checked = false;
    document.querySelectorAll('#teamAdmin .tm-photo-file, #partnersAdmin .pt-logo-file, #servicesAdmin .svc-photo-file, #servicesAdmin .svc-detail-file, #logoPlacementsAdmin .lp-image-file').forEach(input => { input.value = ''; });
    document.dispatchEvent(new CustomEvent('igor:saved', {
      detail: {
        hasPano: !!cfg.pano,
        galleryCount: Array.isArray(cfg.gallery) ? cfg.gallery.length : 0,
        servicesCount: Array.isArray(cfg.services) ? cfg.services.length : 0,
        logoPlacementsCount: Array.isArray(cfg.logoPlacements) ? cfg.logoPlacements.length : 0
      }
    }));
    if (msg) {
      msg.style.color = '#0f7a3d';
      msg.textContent = 'Salvo no Supabase! As configurações e imagens foram publicadas para todos os visitantes.' +
        (pano ? ' A foto 360° foi enviada, verificada e já está no tour.' : '');
    }
  } catch (err) {
    if (msg) {
      msg.style.color = '#b42318';
      msg.textContent = 'Não foi possível salvar: ' + (err.message || err) + '. Confira a conexão, a sessão de administrador e as permissões do Supabase.';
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
    if (saved) cfg = normalizeConfig({ ...defaultCfg, ...saved });
    cfg.phone = officialPhone(cfg.phone);
    // Pré-visualização sem publicar: `localStorage` temporário + `?cmsPreview=1`.
    try {
      const preview = new URLSearchParams(location.search).get('cmsPreview') === '1';
      if (preview) {
        const draft = JSON.parse(localStorage.getItem('igor-cms-draft') || 'null');
        if (draft && typeof draft === 'object') cfg = normalizeConfig({ ...cfg, ...draft });
      }
    } catch (e) { /* preview opcional */ }
  } catch (e) {
    console.warn('Usando configurações padrão:', e);
  }
  apply();
  window.__igorCmsReady = true;
  try { document.dispatchEvent(new CustomEvent('igor:cms-ready', { detail: { source: 'site' } })); } catch (e) { /* CustomEvent indisponível */ }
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

function highlightAdmTarget() {
  let target = '';
  try { target = new URLSearchParams(location.search).get('highlight') || ''; } catch (e) { /* ignore */ }
  if (!target && location.hash) target = decodeURIComponent(location.hash.slice(1));
  if (!target) return;
  const escaped = window.CSS && CSS.escape ? CSS.escape(target) : target;
  const el = document.getElementById(target)
    || document.querySelector('[data-section="' + escaped + '"]')
    || document.querySelector('[data-where-target="' + escaped + '"]');
  if (!el) return;
  el.classList.add('is-adm-target');
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => el.classList.remove('is-adm-target'), 2600);
}
window.addEventListener('load', () => window.setTimeout(highlightAdmTarget, 120));

/* ---------- Painel: hotspots da experiência 360° ---------- */
function hotspotRowHTML(h, i) {
  const id = 'hs' + i;
  return '<div class="hotspot-row" data-i="' + i + '">' +
    '<label class="hotspot-row-head"><input type="checkbox" class="hs-active" ' + (h.active === false ? '' : 'checked') + '> Ponto ' + (i + 1) + '</label>' +
    '<input type="text" class="hs-title" placeholder="Título" value="' + escapeHtml(h.title || '') + '">' +
    '<textarea class="hs-text" rows="2" placeholder="Informação exibida ao clicar">' + escapeHtml(h.text || '') + '</textarea>' +
    '<input type="text" class="hs-image" placeholder="Imagem complementar (URL https, opcional)" value="' + escapeHtml(h.image || '') + '">' +
    '<div class="row"><div><label>Yaw (horizontal)</label><input type="number" class="hs-yaw" step="1" value="' + (Number(h.yaw) || 0) + '"></div>' +
    '<div><label>Pitch (vertical)</label><input type="number" class="hs-pitch" step="1" value="' + (Number(h.pitch) || 0) + '"></div></div>' +
    '<button type="button" class="btn hs-remove" style="background:var(--paper-2);color:var(--ink);border:1px solid var(--paper-3);margin-top:8px">Remover ponto</button>' +
    '</div>';
}

function renderHotspotsAdmin(list) {
  const host = $('hotspotsAdmin');
  if (!host) return;
  host.replaceChildren();
  list.forEach((h, i) => { host.insertAdjacentHTML('beforeend', hotspotRowHTML(h, i)); });
  host.querySelectorAll('.hs-remove').forEach(btn => btn.addEventListener('click', () => {
    btn.closest('.hotspot-row').remove();
  }));
}

function collectHotspots() {
  const host = $('hotspotsAdmin');
  if (!host) return Array.isArray(cfg.hotspots) ? cfg.hotspots : [];
  return [...host.querySelectorAll('.hotspot-row')].map(row => ({
    id: 'hs-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
    active: row.querySelector('.hs-active').checked,
    title: row.querySelector('.hs-title').value.trim(),
    text: row.querySelector('.hs-text').value.trim(),
    image: row.querySelector('.hs-image').value.trim(),
    yaw: Number(row.querySelector('.hs-yaw').value) || 0,
    pitch: Number(row.querySelector('.hs-pitch').value) || 0
  })).filter(h => h.title || h.text || h.image);
}

if ($('hotspotAdd')) $('hotspotAdd').addEventListener('click', () => {
  const host = $('hotspotsAdmin');
  if (!host) return;
  const i = host.querySelectorAll('.hotspot-row').length;
  host.insertAdjacentHTML('beforeend', hotspotRowHTML({ title: '', text: '', image: '', yaw: 0, pitch: 0, active: true }, i));
  const added = host.lastElementChild;
  added.querySelector('.hs-remove').addEventListener('click', () => added.remove());
  added.querySelector('.hs-title').focus();
});
/* ---------- Nossa equipe + Parceiros (CMS, nada inventado) ---------- */
function starsHTML(n, label) {
  const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  let s = '';
  for (let i = 1; i <= 5; i++) s += i <= v ? '★' : '☆';
  return '<span class="team-stars" role="img" aria-label="' + escapeHtml(label || (v + ' de 5')) + '">' + s + '</span>';
}

function renderTeam() {
  const grid = $('teamGrid'); const empty = $('teamEmpty');
  if (!grid) return;
  const section = grid.closest('.team-section');
  if (section) section.querySelectorAll('.team-summary-link').forEach(link => link.remove());
  const list = (Array.isArray(cfg.team) ? cfg.team : [])
    .filter(t => t && t.active !== false && t.ativo !== false && (t.name || t.nome || t.photo || t.foto))
    .map((t, i) => ({ ...t, _order: numberOr(t.order ?? t.ordenacao ?? i, i) }))
    .sort((a, b) => a._order - b._order);
  const summary = grid.dataset.teamSummary === '1';
  const items = summary ? list.slice(0, 3) : list;
  grid.replaceChildren();
  if (empty) empty.hidden = list.length > 0;
  items.forEach((t, i) => {
    const card = document.createElement('article');
    // renderTeam replaces server-rendered cards after motion.js has scanned the DOM;
    // these replacements must not retain the hidden initial motion-reveal state.
    card.className = 'team-card motion-reveal is-visible visible';
    const photo = String(t.photo || t.foto || '').trim();
    const safePhoto = safeImageUrl(photo);
    const name = t.name || t.nome || '';
    const role = t.role || t.cargo || t.especialidade || '';
    const especialidades = Array.isArray(t.especialidades) ? t.especialidades.filter(Boolean).join(' · ') : (t.especialidades || '');
    const short = t.short || t.apresentacao || t['apresentação'] || '';
    const bio = t.bio || t.biografia || short;
    card.innerHTML =
      '<div class="team-photo">' +
        (safePhoto ? '<img src="' + escapeHtml(safePhoto) + '" alt="' + escapeHtml(name || 'Profissional') + '" loading="lazy" decoding="async">' : '') +
      '</div>' +
      '<div class="team-body">' +
        '<h3>' + escapeHtml(name) + '</h3>' +
        '<p class="team-role">' + escapeHtml(role) + '</p>' +
        (especialidades ? '<p class="team-short">' + escapeHtml(especialidades) + '</p>' : '') +
        (short && short !== especialidades ? '<p class="team-short">' + escapeHtml(short) + '</p>' : '') +
        (!summary && bio && bio !== short ? '<p class="team-bio">' + escapeHtml(bio) + '</p>' : '') +
        (!summary ? teamSocialHTML(t) : '') +
        (summary ? '' : '<button type="button" class="team-more">Ver biografia <span aria-hidden="true">→</span></button>') +
      '</div>';
    const img = card.querySelector('img');
    if (img) img.onerror = () => { img.style.display = 'none'; };
    const more = card.querySelector('.team-more');
    if (more) more.addEventListener('click', () => openTeamModal({ ...t, name, role, photo: safePhoto, bio }, safePhoto));
    grid.appendChild(card);
  });
  if (summary && list.length) {
    const a = document.createElement('a');
    a.className = 'link-arrow team-summary-link';
    a.href = 'equipe.html';
    a.innerHTML = 'Conheça nossa equipe <span aria-hidden="true">↗</span>';
    const heading = section?.querySelector('.section-heading');
    (heading || grid).appendChild(a);
  }
}

function teamSocialHTML(t) {
  const social = (t.social && typeof t.social === 'object') ? t.social : {};
  const links = [
    ['Instagram', social.instagram || t.instagram],
    ['Facebook', social.facebook || t.facebook],
    ['YouTube', social.youtube || t.youtube],
    ['Outro link', social.other || social.outros || t.otherLink || t.outros]
  ].filter(([, href]) => /^https?:\/\//i.test(String(href || '')) || String(href || '').startsWith('@'));
  if (!links.length) return '';
  return '<div class="team-social">' + links.map(([label, href]) => {
    const url = String(href).startsWith('@') ? 'https://instagram.com/' + String(href).slice(1) : String(href);
    return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(label) + '</a>';
  }).join('') + '</div>';
}

function openTeamModal(t, safePhoto) {
  const modal = $('teamModal'); if (!modal) return;
  $('teamModalTitle').textContent = t.name || '';
  $('teamModalRole').textContent = t.role || '';
  $('teamModalBio').textContent = t.bio || t.short || '';
  const stars = Number(t.stars) || 0;
  const starsEl = $('teamModalStars');
  starsEl.textContent = '';
  starsEl.innerHTML = starsHTML(stars, stars + ' de 5 informado pelo administrador');
  const media = $('teamModalMedia'); media.replaceChildren();
  if (safePhoto) { const im = document.createElement('img'); im.src = safePhoto; im.alt = t.name || ''; media.appendChild(im); }
  if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
}
if ($('teamModalClose')) $('teamModalClose').addEventListener('click', () => $('teamModal').close ? $('teamModal').close() : $('teamModal').removeAttribute('open'));

function renderReviews() {
  const host = $('reviewsList'); if (!host) return;
  const list = (Array.isArray(cfg.reviews) ? cfg.reviews : [])
    .filter(r => r && r.active !== false && (r.name || r.text || r.texto))
    .map((r, i) => ({ ...r, _order: numberOr(r.order ?? r.ordenacao ?? i, i) }))
    .sort((a, b) => a._order - b._order);
  host.replaceChildren();
  list.forEach(r => {
    const card = document.createElement('article');
    card.className = 'review-card motion-reveal';
    const rating = Math.max(0, Math.min(5, numberOr(r.rating ?? r.nota, 0)));
    const name = r.name || r.nome || '';
    const text = r.text || r.texto || '';
    const platform = r.platform || r.plataforma || 'Origem não informada';
    const url = String(r.url || r.link || '').trim();
    const image = safeImageUrl(r.image || r.photo || r.foto || '');
    card.innerHTML = (image ? '<img class="review-image" src="' + escapeHtml(image) + '" alt="" loading="lazy" decoding="async">' : '') +
      '<div class="review-content"><div class="review-head"><strong>' + escapeHtml(name) + '</strong><span>' + escapeHtml(platform) + '</span></div>' +
      (rating ? '<p class="review-rating" aria-label="Nota ' + rating + ' de 5">' + rating + '/5</p>' : '') +
      '<p>' + escapeHtml(text) + '</p>' +
      (r.date || r.data ? '<small>' + escapeHtml(r.date || r.data) + '</small>' : '') +
      (/^https?:\/\//i.test(url) ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">Ver avaliação original ↗</a>' : '') + '</div>';
    if (image) { const img = card.querySelector('img'); if (img) img.onerror = () => { img.style.display = 'none'; }; }
    host.appendChild(card);
  });
  const empty = $('reviewsListEmpty'); if (empty) empty.hidden = list.length > 0;
}

function renderReviewsAdmin(list) {
  const host = $('reviewsAdmin'); if (!host) return; host.replaceChildren();
  const items = Array.isArray(list) ? list : [];
  items.forEach((r, i) => host.insertAdjacentHTML('beforeend', reviewsRowHTML(r, i)));
  const empty = $('reviewsAdminEmpty'); if (empty) empty.hidden = items.length > 0;
}
function reviewsRowHTML(r, i) {
  return '<div class="cms-row review-row" data-i="' + i + '">' +
    '<label class="cms-row-head"><input type="checkbox" class="rv-active" ' + (r.active === false ? '' : 'checked') + '> Avaliação ' + (i + 1) + '</label>' +
    '<div class="admin-fields"><div class="admin-field"><label>Nome público</label><input class="rv-name" value="' + escapeHtml(r.name || r.nome || '') + '"></div>' +
    '<div class="admin-field"><label>Nota</label><input type="number" class="rv-rating" min="0" max="5" step="0.5" value="' + numberOr(r.rating ?? r.nota, 0) + '"></div>' +
    '<div class="admin-field"><label>Plataforma</label><input class="rv-platform" value="' + escapeHtml(r.platform || r.plataforma || '') + '"></div>' +
    '<div class="admin-field"><label>Data opcional</label><input class="rv-date" value="' + escapeHtml(r.date || r.data || '') + '"></div></div>' +
    '<label>Texto da avaliação</label><textarea class="rv-text" rows="3">' + escapeHtml(r.text || r.texto || '') + '</textarea>' +
    '<div class="admin-fields"><div class="admin-field"><label>Link original</label><input class="rv-url" value="' + escapeHtml(r.url || r.link || '') + '"></div>' +
    '<div class="admin-field"><label>Ordem</label><input type="number" class="rv-order" min="1" value="' + numberOr(r.order ?? r.ordenacao, i + 1) + '"></div></div>' +
    '<div class="cms-row-actions"><button type="button" class="btn rv-remove">Remover</button></div></div>';
}
function collectReviews() {
  const host = $('reviewsAdmin'); if (!host || !host.querySelector('.review-row')) return Array.isArray(cfg.reviews) ? cfg.reviews : [];
  return [...host.querySelectorAll('.review-row')].map((r, i) => ({
    active: r.querySelector('.rv-active').checked,
    name: r.querySelector('.rv-name').value.trim(),
    rating: numberOr(r.querySelector('.rv-rating').value, 0),
    text: r.querySelector('.rv-text').value.trim(),
    date: r.querySelector('.rv-date').value.trim(),
    url: r.querySelector('.rv-url').value.trim(),
    platform: r.querySelector('.rv-platform').value.trim(),
    order: numberOr(r.querySelector('.rv-order').value, i + 1)
  })).filter(r => r.name || r.text || r.url);
}
function renderPartners() {
  const track = $('partnersTrack'); const empty = $('partnersEmpty'); const marquee = $('partnersMarquee');
  if (!track) return;
  const list = (Array.isArray(cfg.partners) ? cfg.partners : []).filter(p => p && p.active !== false && (p.name || p.logo)).sort((a, b) => numberOr(a.order, 0) - numberOr(b.order, 0));
  track.replaceChildren();
  if (empty) empty.hidden = list.length > 0;
  if (marquee) marquee.style.display = list.length ? '' : 'none';
  const items = list.slice();
  // duplica para movimento contínuo sem “salto”
  const make = p => {
    const cell = document.createElement('div');
    cell.className = 'partner-item';
    const logo = String(p.logo || '').trim();
    const safeLogo = (/^https?:\/\//i.test(logo) || logo.startsWith('/') || logo.startsWith('assets/')) ? logo : '';
    const inner = safeLogo
      ? '<img src="' + escapeHtml(safeLogo) + '" alt="' + escapeHtml(p.name || 'Parceiro') + '" loading="lazy" decoding="async">'
      : '<span class="partner-name">' + escapeHtml(p.name || '') + '</span>';
    const url = String(p.url || '').trim();
    cell.innerHTML = (/^https?:\/\//i.test(url))
      ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + inner + '</a>'
      : '<span>' + inner + '</span>';
    const img = cell.querySelector('img'); if (img) img.onerror = () => { img.style.display = 'none'; };
    return cell;
  };
  items.forEach(p => track.appendChild(make(p)));
  if (items.length) items.forEach(p => track.appendChild(make(p))); // clone para loop
  track.dataset.originalCount = String(items.length);
}

if ($('partnersPrev')) $('partnersPrev').addEventListener('click', () => { const m = $('partnersMarquee'); if (m) m.scrollBy({ left: -m.clientWidth * 0.7, behavior: 'smooth' }); });
if ($('partnersNext')) $('partnersNext').addEventListener('click', () => { const m = $('partnersMarquee'); if (m) m.scrollBy({ left: m.clientWidth * 0.7, behavior: 'smooth' }); });

/* ---------- Painel: editores de equipe e parceiros ---------- */
function teamRowHTML(t, i) {
  const social = (t.social && typeof t.social === 'object') ? t.social : {};
  const especialidades = Array.isArray(t.especialidades) ? t.especialidades.join('\n') : (t.especialidades || '');
  return '<div class="cms-row" data-i="' + i + '">' +
    '<label class="cms-row-head"><input type="checkbox" class="tm-active" ' + (t.active === false ? '' : 'checked') + '> Profissional ' + (i + 1) + '</label>' +
    '<div class="row"><div style="flex:1"><label>Nome completo</label><input type="text" class="tm-name" value="' + escapeHtml(t.name || t.nome || '') + '"></div>' +
    '<div><label>Cargo / especialidade</label><input type="text" class="tm-role" value="' + escapeHtml(t.role || t.cargo || '') + '"></div></div>' +
    '<div class="row"><div style="flex:1"><label>Especialidades (uma por linha)</label><textarea class="tm-especialidades" rows="2">' + escapeHtml(especialidades) + '</textarea></div>' +
    '<div><label>Ordem</label><input type="number" class="tm-order" min="1" step="1" value="' + numberOr(t.order ?? t.ordenacao, i + 1) + '"></div></div>' +
    '<label>Foto (URL https)</label><input type="text" class="tm-photo" value="' + escapeHtml(t.photo || t.foto || '') + '">' +
    '<label>Ou envie uma foto</label><input type="file" class="tm-photo-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif">' +
    '<small class="admin-hint">O upload substitui a URL ao salvar. JPG, PNG, WebP, GIF ou AVIF até 25 MB. Sem dados inventados.</small>' +
    '<label>Apresentação curta</label><input type="text" class="tm-short" value="' + escapeHtml(t.short || t.apresentacao || t['apresentação'] || '') + '">' +
    '<label>Biografia</label><textarea class="tm-bio" rows="3">' + escapeHtml(t.bio || t.biografia || '') + '</textarea>' +
    '<label>Apresentação (texto opcional separado)</label><textarea class="tm-apresentacao" rows="2">' + escapeHtml(t.apresentacao || t['apresentação'] || '') + '</textarea>' +
    '<fieldset><legend>Redes sociais e links opcionais</legend><div class="admin-fields">' +
      '<div class="admin-field"><label>Instagram</label><input class="tm-instagram" value="' + escapeHtml(social.instagram || t.instagram || '') + '" placeholder="https://..."></div>' +
      '<div class="admin-field"><label>Facebook</label><input class="tm-facebook" value="' + escapeHtml(social.facebook || t.facebook || '') + '" placeholder="https://..."></div>' +
      '<div class="admin-field"><label>YouTube</label><input class="tm-youtube" value="' + escapeHtml(social.youtube || t.youtube || '') + '" placeholder="https://..."></div>' +
      '<div class="admin-field"><label>Outro link</label><input class="tm-other" value="' + escapeHtml(social.other || social.outros || t.otherLink || t.outros || '') + '" placeholder="https://..."></div>' +
    '</div></fieldset>' +
    '<div class="row"><div><label>Estrelas (0–5, informado por você)</label><input type="number" class="tm-stars" min="0" max="5" step="1" value="' + (Number(t.stars) || 0) + '"></div></div>' +
    '<div class="cms-row-actions">' + '<button type="button" class="btn" data-move="-1" aria-label="Mover para cima">↑</button>' + '<button type="button" class="btn" data-move="1" aria-label="Mover para baixo">↓</button>' + '<button type="button" class="btn tm-remove">Remover</button>' + '</div></div>';
}
function partnerRowHTML(p, i) {
  const placements = Array.isArray(p.placements) ? p.placements : [];
  return '<div class="cms-row" data-i="' + i + '">' +
    '<label class="cms-row-head"><input type="checkbox" class="pt-active" ' + (p.active === false ? '' : 'checked') + '> Parceiro ' + (i + 1) + '</label>' +
    '<div class="admin-fields"><div class="admin-field"><label>Nome</label><input type="text" class="pt-name" value="' + escapeHtml(p.name || '') + '"></div><div class="admin-field"><label>Link externo opcional</label><input type="text" class="pt-url" value="' + escapeHtml(p.url || p.link || '') + '"></div><div class="admin-field"><label>Ordem</label><input type="number" class="pt-order" min="1" value="' + numberOr(p.order, i + 1) + '"></div></div>' +
    '<label>Descrição opcional</label><textarea class="pt-description" rows="2">' + escapeHtml(p.description || p.descricao || '') + '</textarea>' +
    '<label>Logo (URL https, proporção preservada)</label><input type="text" class="pt-logo" value="' + escapeHtml(p.logo || '') + '"><label>Ou envie um logo</label><input type="file" class="pt-logo-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"><small class="admin-hint">JPG, PNG, WebP, GIF ou AVIF até 25 MB. Proporção preservada.</small>' +
    '<fieldset><legend>Locais de exibição</legend><label><input type="checkbox" class="pt-placement-partners" ' + (placements.includes('partners') || placements.includes('parceiros') || !placements.length ? 'checked' : '') + '> Seção de parceiros</label><label><input type="checkbox" class="pt-placement-footer" ' + (placements.includes('footer') || placements.includes('rodape') ? 'checked' : '') + '> Rodapé</label><label><input type="checkbox" class="pt-placement-sponsors" ' + (placements.includes('sponsors') || placements.includes('patrocinadores') ? 'checked' : '') + '> Patrocinadores</label></fieldset>' +
    '<div class="cms-row-actions"><button type="button" class="btn" data-move="-1">↑</button><button type="button" class="btn" data-move="1">↓</button><button type="button" class="btn pt-remove">Remover</button></div></div>';
}

function wireCmsRows(host, reorderSel, removeSel) {
  if (!host) return;
  // Delegação única: evita registrar listeners duplicados ao adicionar/renderizar linhas.
  if (host._cmsRowsWired) return;
  host._cmsRowsWired = true;
  host.addEventListener('click', event => {
    const move = event.target.closest ? event.target.closest('[data-move]') : null;
    if (move && host.contains(move)) {
      const row = move.closest('.cms-row');
      const dir = Number(move.dataset.move);
      const sibling = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (!sibling) return;
      if (dir < 0) host.insertBefore(row, sibling);
      else host.insertBefore(sibling, row);
      return;
    }
    const remove = event.target.closest ? event.target.closest('.' + removeSel) : null;
    if (remove && host.contains(remove)) {
      if (!window.confirm('Confirmar exclusão? Esta ação será publicada ao salvar.')) return;
      remove.closest('.cms-row').remove();
    }
  });
}

function serviceImageSrc(service) {
  const custom = safeImageUrl(service && (service.image || service.coverImage));
  if (custom) return custom;
  return visualFor(norm(service && service.name)).img;
}

function serviceRowHTML(service, i) {
  const image = safeImageUrl(service.image);
  const previousImage = safeImageUrl(service.previousImage);
  const imageSrc = serviceImageSrc(service);
  const originalImage = image;
  return '<div class="cms-row svc-row" data-i="' + i + '">' +
    '<label class="cms-row-head"><input type="checkbox" class="svc-active" ' + (service.active === false ? '' : 'checked') + '> Serviço ' + (i + 1) + '</label>' +
    '<input type="hidden" class="svc-image" value="' + escapeHtml(image) + '">' +
    '<input type="hidden" class="svc-previous-image" value="' + escapeHtml(previousImage) + '">' +
    '<input type="hidden" class="svc-original-image" value="' + escapeHtml(originalImage) + '">' +
    '<div class="row"><div style="flex:1"><label>Nome</label><input type="text" class="svc-name" value="' + escapeHtml(service.name || '') + '"></div>' +
    '<div><label>Ordem</label><input type="number" class="svc-order" min="1" value="' + (i + 1) + '" readonly aria-readonly="true"></div></div>' +
    '<div class="row"><div style="flex:1"><label>Título na página de serviço</label><input type="text" class="svc-title" value="' + escapeHtml(service.title || service.name || '') + '"></div>' +
    '<div style="flex:1"><label>Subtítulo / kicker</label><input type="text" class="svc-subtitle" value="' + escapeHtml(service.subtitle || '') + '"></div></div>' +
    '<label>Descrição</label><textarea class="svc-desc" rows="2">' + escapeHtml(service.description || '') + '</textarea>' +
    '<label>Texto introdutório da página de serviço</label><input type="text" class="svc-subtitle-text" value="' + escapeHtml(service.subtitleText || '') + '">' +
    '<label>Detalhes (um por linha)</label><textarea class="svc-details" rows="3">' + escapeHtml((service.details || []).join('\n')) + '</textarea>' +
    '<label>Imagem de detalhe / segunda imagem</label><input type="text" class="svc-detail-image" value="' + escapeHtml(safeImageUrl(service.detailImage)) + '" placeholder="URL https">' +
    '<label>Ou envie imagem de detalhe</label><input type="file" class="svc-detail-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif">' +
    '<label>Imagem atual</label>' +
    '<div class="svc-image-current">' +
      '<img class="svc-current-image" src="' + escapeHtml(imageSrc) + '" alt="Imagem atual do serviço ' + escapeHtml(service.name || '') + '" loading="lazy" decoding="async">' +
      '<span class="svc-image-state">' + (image ? 'Imagem própria' : 'Imagem padrão do site') + '</span>' +
    '</div>' +
    '<label>Enviar nova imagem</label><input type="file" class="svc-photo-file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif">' +
    '<small class="admin-hint">Computador ou celular. JPG, PNG, WebP, GIF ou AVIF até 25 MB. A troca afeta somente este serviço.</small>' +
    '<div class="svc-photo-preview" hidden><img class="svc-photo-preview-img" alt="Prévia da nova imagem"><span>Prévia antes de salvar</span></div>' +
    '<div class="cms-row-actions">' +
      '<button type="button" class="btn svc-remove-image">Remover imagem</button>' +
      '<button type="button" class="btn svc-restore"' + (previousImage ? '' : ' disabled') + '>Restaurar imagem anterior</button>' +
    '</div>' +
    '<div class="cms-row-actions">' +
      '<button type="button" class="btn" data-move="-1" aria-label="Mover serviço para cima">↑</button>' +
      '<button type="button" class="btn" data-move="1" aria-label="Mover serviço para baixo">↓</button>' +
      '<button type="button" class="btn svc-remove" style="background:var(--paper-2);color:var(--ink);border:1px solid var(--paper-3)">Remover serviço</button>' +
    '</div></div>';
}

function syncServicesField() {
  const fSvc = $('fSvc');
  if (!fSvc) return;
  const active = collectServices().filter(service => service.active !== false);
  fSvc.value = active.map(service => `${service.name} | ${service.description}`).join('\n');
  fSvc.dispatchEvent(new Event('input', { bubbles: true }));
}

function renderServicesAdmin(list) {
  const host = $('servicesAdmin'); if (!host) return;
  const raw = Array.isArray(list) ? list : serviceList(list);
  const source = getPublicServices(raw).filter(service => service.name);
  host.replaceChildren();
  source.forEach((service, i) => host.insertAdjacentHTML('beforeend', serviceRowHTML(service, i)));
  wireCmsRows(host, 'svc', 'svc-remove');
  wireServicesAdmin(host);
  syncServicesField();
  const empty = $('servicesAdminEmpty');
  if (empty) empty.hidden = source.length > 0;
}

function wireServicesAdmin(host) {
  if (!host || host._servicesAdminWired) return;
  host._servicesAdminWired = true;

  host.addEventListener('input', event => {
    if (event.target.closest('.svc-name') || event.target.closest('.svc-desc')) syncServicesField();
  });
  host.addEventListener('change', event => {
    const row = event.target.closest('.svc-row');
    if (!row) return;
    if (event.target.closest('.svc-active')) syncServicesField();
    if (event.target.closest('.svc-photo-file')) showServicePhotoPreview(row, event.target);
  });
  host.addEventListener('click', event => {
    const row = event.target.closest('.svc-row');
    if (!row) return;
    if (event.target.closest('.svc-remove-image')) { removeServiceImage(row); return; }
    if (event.target.closest('.svc-restore')) { restoreServiceImage(row); return; }
    window.setTimeout(syncServicesField, 0);
  });
}

function currentServiceImage(row) {
  return (row.querySelector('.svc-image').value || '').trim();
}

function updateServiceImagePreview(row) {
  const current = currentServiceImage(row);
  const image = row.querySelector('.svc-current-image');
  const state = row.querySelector('.svc-image-state');
  const previous = (row.querySelector('.svc-previous-image').value || '').trim();
  const restore = row.querySelector('.svc-restore');
  if (image) image.src = serviceImageSrc({ name: row.querySelector('.svc-name').value, image: current });
  if (state) state.textContent = current ? 'Imagem própria' : 'Imagem padrão do site';
  if (restore) restore.disabled = !previous;
}

function showServicePhotoPreview(row, input) {
  const file = input.files && input.files[0];
  const preview = row.querySelector('.svc-photo-preview');
  const img = row.querySelector('.svc-photo-preview-img');
  if (!file) { if (preview) preview.hidden = true; return; }
  try {
    const url = URL.createObjectURL(file);
    if (img) {
      img.onload = () => { URL.revokeObjectURL(url); };
      img.onerror = () => { URL.revokeObjectURL(url); };
      img.src = url;
    }
    if (preview) preview.hidden = false;
  } catch (e) {
    if (preview) preview.hidden = true;
  }
}

function removeServiceImage(row) {
  if (!window.confirm('Remover a imagem deste serviço? Será usada a imagem padrão. A remoção será publicada ao salvar.')) return;
  const current = currentServiceImage(row);
  if (current) row.querySelector('.svc-previous-image').value = current;
  row.querySelector('.svc-image').value = '';
  const file = row.querySelector('.svc-photo-file'); if (file) file.value = '';
  const preview = row.querySelector('.svc-photo-preview'); if (preview) preview.hidden = true;
  updateServiceImagePreview(row);
  syncServicesField();
}

function restoreServiceImage(row) {
  const current = currentServiceImage(row);
  const previous = (row.querySelector('.svc-previous-image').value || '').trim();
  if (!previous) return;
  row.querySelector('.svc-previous-image').value = current;
  row.querySelector('.svc-image').value = previous;
  const file = row.querySelector('.svc-photo-file'); if (file) file.value = '';
  const preview = row.querySelector('.svc-photo-preview'); if (preview) preview.hidden = true;
  updateServiceImagePreview(row);
  syncServicesField();
}

function prepareServiceImagePrevious() {
  const host = $('servicesAdmin'); if (!host) return;
  host.querySelectorAll('.svc-row').forEach(row => {
    const input = row.querySelector('.svc-photo-file');
    if (!(input && input.files && input.files[0])) return;
    const current = currentServiceImage(row);
    if (current) row.querySelector('.svc-previous-image').value = current;
    row.querySelector('.svc-original-image').value = current;
  });
}

function collectServices() {
  const host = $('servicesAdmin'); if (!host || !host.querySelector('.svc-row')) return serviceList(cfg.services);
  return [...host.querySelectorAll('.svc-row')].map(row => {
    const image = (row.querySelector('.svc-image').value || '').trim();
    const previousImage = (row.querySelector('.svc-previous-image').value || '').trim();
    const name = row.querySelector('.svc-name').value.trim();
    const detailImage = (row.querySelector('.svc-detail-image')?.value || '').trim();
    const details = (row.querySelector('.svc-details')?.value || '').split('\n').map(s => s.trim()).filter(Boolean);
    return {
      name,
      title: (row.querySelector('.svc-title')?.value || name).trim(),
      subtitle: (row.querySelector('.svc-subtitle')?.value || '').trim(),
      subtitleText: (row.querySelector('.svc-subtitle-text')?.value || '').trim(),
      description: row.querySelector('.svc-desc').value.trim(),
      details,
      image: safeImageUrl(image),
      coverImage: safeImageUrl(image),
      detailImage: safeImageUrl(detailImage),
      previousImage: safeImageUrl(previousImage),
      active: row.querySelector('.svc-active').checked
    };
  }).filter(service => service.name || service.image);
}

function logoPlacementRowHTML(p, i) {
  const options = LOGO_POSITIONS.map(pos =>
    '<option value="' + pos.id + '"' + (p.position === pos.id ? ' selected' : '') + '>' + pos.label + '</option>'
  ).join('');
  const img = p.image || '';
  return '<div class="cms-row lp-row" data-i="' + i + '">' +
    '<label class="cms-row-head"><input type="checkbox" class="lp-active" ' + (p.active === false ? '' : 'checked') + '> Logotipo ' + (i + 1) + '</label>' +
    '<input type="hidden" class="lp-id" value="' + escapeHtml(p.id || '') + '">' +
    '<input type="hidden" class="lp-image" value="' + escapeHtml(img) + '">' +
    '<div class="lp-current">' + (img ? '<img class="lp-current-image" src="' + escapeHtml(img) + '" alt="Logo atual" loading="lazy" decoding="async">' : '<span>Nenhuma imagem.</span>') +
      '<span class="lp-image-state">' + (img ? 'Imagem atual · transparência preservada' : 'Sem imagem') + '</span></div>' +
    '<label>Logo com fundo transparente (PNG/WebP)</label><input type="file" class="lp-image-file" accept="image/png,image/webp,image/jpeg,image/gif,image/avif">' +
    '<small class="admin-hint">Computador ou celular. Não corta, não deforma, não adiciona fundo, não altera a imagem original.</small>' +
    '<div class="lp-local-preview" hidden><img class="lp-local-preview-img" alt="Prévia local"><span>Prévia antes de salvar</span></div>' +
    '<label>Posição</label><select class="lp-position">' + options + '</select>' +
    '<div class="lp-custom-field"' + (p.position === 'custom' ? '' : ' hidden') + '><label>ID ou data-section real</label><input type="text" class="lp-custom-target" value="' + escapeHtml(p.customTarget || '') + '" placeholder="ex.: id-da-secao">' +
      '<small class="admin-hint">Só aceita elemento existente na estrutura real do site.</small></div>' +
    '<div class="lp-preview" role="img" aria-label="Prévia da posição"><span class="lp-preview-label">' + escapeHtml((LOGO_POSITIONS.find(x => x.id === p.position) || {}).label || 'Seção') + '</span><img class="lp-preview-img" src="' + escapeHtml(img) + '" alt="Prévia da logo"><span class="lp-preview-empty">Sem imagem</span></div>' +
    '<div class="row">' +
      '<div><label>Tamanho (%)</label><input type="number" class="lp-size" min="10" max="300" value="' + p.size + '"></div>' +
      '<div><label>Largura máx. (px)</label><input type="number" class="lp-width" min="16" max="1200" value="' + p.maxWidth + '"></div>' +
      '<div><label>Altura máx. (px)</label><input type="number" class="lp-height" min="16" max="800" value="' + p.maxHeight + '"></div></div>' +
    '<div class="row">' +
      '<div><label>Alinhamento horizontal</label><select class="lp-align-x"><option value="left"' + (p.alignX === 'left' ? ' selected' : '') + '>Esquerda</option><option value="center"' + (p.alignX === 'center' ? ' selected' : '') + '>Centro</option><option value="right"' + (p.alignX === 'right' ? ' selected' : '') + '>Direita</option></select></div>' +
      '<div><label>Alinhamento vertical</label><select class="lp-align-y"><option value="top"' + (p.alignY === 'top' ? ' selected' : '') + '>Topo</option><option value="middle"' + (p.alignY === 'middle' ? ' selected' : '') + '>Meio</option><option value="bottom"' + (p.alignY === 'bottom' ? ' selected' : '') + '>Base</option></select></div></div>' +
    '<div class="row">' +
      '<div><label>Posição X (px)</label><input type="number" class="lp-offset-x" step="1" value="' + p.offsetX + '"></div>' +
      '<div><label>Posição Y (px)</label><input type="number" class="lp-offset-y" step="1" value="' + p.offsetY + '"></div></div>' +
    '<div class="row">' +
      '<div><label>Margem (px)</label><input type="number" class="lp-margin" min="0" max="200" value="' + p.margin + '"></div>' +
      '<div><label>Espaçamento (px)</label><input type="number" class="lp-spacing" min="0" max="200" value="' + p.spacing + '"></div></div>' +
    '<label class="admin-check"><input type="checkbox" class="lp-desktop" ' + (p.showDesktop ? 'checked' : '') + '> Visível no computador</label>' +
    '<label class="admin-check"><input type="checkbox" class="lp-mobile" ' + (p.showMobile ? 'checked' : '') + '> Visível no celular</label>' +
    '<p class="admin-help">Arraste a prévia para ajustar X/Y. Proporção original preservada.</p>' +
    '<div class="cms-row-actions">' +
      '<button type="button" class="btn" data-move="-1" aria-label="Mover posição para cima">↑</button>' +
      '<button type="button" class="btn" data-move="1" aria-label="Mover posição para baixo">↓</button>' +
      '<button type="button" class="btn lp-duplicate">Duplicar posição</button>' +
      '<button type="button" class="btn lp-remove">Remover posição</button></div></div>';
}

function renderLogoPlacementsAdmin(list) {
  const host = $('logoPlacementsAdmin'); if (!host) return;
  const source = logoPlacementList(list);
  host.replaceChildren();
  source.forEach((p, i) => host.insertAdjacentHTML('beforeend', logoPlacementRowHTML(p, i)));
  wireCmsRows(host, 'lp', 'lp-remove');
  const empty = $('logoPlacementsEmpty'); if (empty) empty.hidden = source.length > 0;
  document.dispatchEvent(new CustomEvent('igor:logos-admin-rendered'));
}

function collectLogoPlacements() {
  const host = $('logoPlacementsAdmin'); if (!host) return [];
  return [...host.querySelectorAll('.lp-row')].map((row, index) => normalizeLogoPlacement({
    id: row.querySelector('.lp-id').value || ('lp-' + Date.now() + '-' + index),
    image: row.querySelector('.lp-image').value.trim(),
    alt: 'Logotipo',
    position: row.querySelector('.lp-position').value,
    customTarget: row.querySelector('.lp-custom-target').value.trim(),
    size: row.querySelector('.lp-size').value,
    maxWidth: row.querySelector('.lp-width').value,
    maxHeight: row.querySelector('.lp-height').value,
    alignX: row.querySelector('.lp-align-x').value,
    alignY: row.querySelector('.lp-align-y').value,
    offsetX: row.querySelector('.lp-offset-x').value,
    offsetY: row.querySelector('.lp-offset-y').value,
    margin: row.querySelector('.lp-margin').value,
    spacing: row.querySelector('.lp-spacing').value,
    showDesktop: row.querySelector('.lp-desktop').checked,
    showMobile: row.querySelector('.lp-mobile').checked,
    active: row.querySelector('.lp-active').checked
  }, index)).filter(p => p.image);
}

function renderTeamAdmin(list) {
  const host = $('teamAdmin'); if (!host) return; host.replaceChildren();
  list.forEach((t, i) => host.insertAdjacentHTML('beforeend', teamRowHTML(t, i)));
  wireCmsRows(host, 'tm', 'tm-remove');
}
function renderPartnersAdmin(list) {
  const host = $('partnersAdmin'); if (!host) return; host.replaceChildren();
  list.forEach((p, i) => host.insertAdjacentHTML('beforeend', partnerRowHTML(p, i)));
  wireCmsRows(host, 'pt', 'pt-remove');
}

function collectTeam() {
  const host = $('teamAdmin'); if (!host || !host.querySelector('.cms-row')) return Array.isArray(cfg.team) ? cfg.team : [];
  return [...host.querySelectorAll('.cms-row')].map((r, i) => ({
    active: r.querySelector('.tm-active').checked,
    name: r.querySelector('.tm-name').value.trim(),
    role: r.querySelector('.tm-role').value.trim(),
    photo: r.querySelector('.tm-photo').value.trim(),
    short: r.querySelector('.tm-short').value.trim(),
    bio: r.querySelector('.tm-bio').value.trim(),
    apresentacao: r.querySelector('.tm-apresentacao').value.trim(),
    especialidades: r.querySelector('.tm-especialidades').value.split('\n').map(x => x.trim()).filter(Boolean),
    order: numberOr(r.querySelector('.tm-order').value, i + 1),
    social: {
      instagram: r.querySelector('.tm-instagram').value.trim(),
      facebook: r.querySelector('.tm-facebook').value.trim(),
      youtube: r.querySelector('.tm-youtube').value.trim(),
      other: r.querySelector('.tm-other').value.trim()
    },
    stars: Math.max(0, Math.min(5, Number(r.querySelector('.tm-stars').value) || 0))
  })).filter(t => t.name || t.photo);
}
function collectPartners() {
  const host = $('partnersAdmin'); if (!host || !host.querySelector('.cms-row')) return Array.isArray(cfg.partners) ? cfg.partners : [];
  return [...host.querySelectorAll('.cms-row')].map((r, i) => ({
    active: r.querySelector('.pt-active').checked,
    name: r.querySelector('.pt-name').value.trim(),
    url: r.querySelector('.pt-url').value.trim(),
    logo: r.querySelector('.pt-logo').value.trim(),
    description: r.querySelector('.pt-description').value.trim(),
    order: numberOr(r.querySelector('.pt-order').value, i + 1),
    placements: [
      r.querySelector('.pt-placement-partners').checked ? 'partners' : '',
      r.querySelector('.pt-placement-footer').checked ? 'footer' : '',
      r.querySelector('.pt-placement-sponsors').checked ? 'sponsors' : ''
    ].filter(Boolean)
  })).filter(p => p.name || p.logo);
}

async function uploadCmsRowImages(hostId, fileClass, urlClass, kind, msg) {
  const host = $(hostId);
  if (!host) return;
  const rows = [...host.querySelectorAll('.cms-row')];
  for (let i = 0; i < rows.length; i++) {
    const input = rows[i].querySelector('.' + fileClass);
    const file = input && input.files && input.files[0];
    if (!file) continue;
    if (msg) msg.textContent = 'Enviando ' + (kind === 'team' ? 'foto do profissional' : kind === 'service' ? 'imagem do serviço' : kind === 'logo-placement' ? 'logo posicionável' : 'logo do parceiro') +
      ' (' + (i + 1) + '/' + rows.length + ')…';
    const url = await uploadImage(file, kind);
    const field = rows[i].querySelector('.' + urlClass);
    if (field && url) field.value = url;
    if (kind === 'service' && rows[i].classList.contains('svc-row')) updateServiceImagePreview(rows[i]);
  }
}

if ($('serviceAdd')) $('serviceAdd').addEventListener('click', () => {
  const host = $('servicesAdmin'); if (!host) return;
  const i = host.querySelectorAll('.svc-row').length;
  host.insertAdjacentHTML('beforeend', serviceRowHTML({ name: '', description: '', image: '', previousImage: '', active: true }, i));
  wireServicesAdmin(host);
  syncServicesField();
  host.lastElementChild.querySelector('.svc-name').focus();
});
if ($('teamAdd')) $('teamAdd').addEventListener('click', () => {
  const host = $('teamAdmin'); if (!host) return;
  const i = host.querySelectorAll('.cms-row').length;
  host.insertAdjacentHTML('beforeend', teamRowHTML({ name: '', role: '', photo: '', short: '', bio: '', apresentacao: '', especialidades: [], order: i + 1, social: {}, stars: 0, active: true }, i));
  wireCmsRows(host, 'tm', 'tm-remove');
  host.lastElementChild.querySelector('.tm-name').focus();
});
if ($('reviewAdd')) $('reviewAdd').addEventListener('click', () => {
  const host = $('reviewsAdmin'); if (!host) return; const i = host.querySelectorAll('.review-row').length;
  host.insertAdjacentHTML('beforeend', reviewsRowHTML({ active: true, order: i + 1 }, i)); host.lastElementChild.querySelector('.rv-name').focus();
});
if ($('reviewsAdmin')) $('reviewsAdmin').addEventListener('click', event => {
  const b = event.target.closest('.rv-remove'); if (!b) return; if (!window.confirm('Remover esta avaliação?')) return; b.closest('.review-row').remove(); renderReviewsAdmin(collectReviews());
});
if ($('partnerAdd')) $('partnerAdd').addEventListener('click', () => {
  const host = $('partnersAdmin'); if (!host) return;
  const i = host.querySelectorAll('.cms-row').length;
  host.insertAdjacentHTML('beforeend', partnerRowHTML({ name: '', url: '', logo: '', description: '', order: i + 1, placements: ['partners'], active: true }, i));
  wireCmsRows(host, 'pt', 'pt-remove');
  host.lastElementChild.querySelector('.pt-name').focus();
});
