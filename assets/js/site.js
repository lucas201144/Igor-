
const $ = id => document.getElementById(id);
// Configuração pública do Supabase. A chave publishable/anon pode ficar no frontend; nunca coloque service_role aqui.
const SUPABASE_URL = 'https://icjnyczcggtovesogxsj.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ej_chSpln0elhTrsEZjF8Q_ysK-iirx';
const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
const STORAGE_BUCKET = 'site-assets';
const CONFIG_TABLE = 'site_config';
const defaultCfg = JSON.parse($('cfg').textContent);
defaultCfg.pano = ''; // Adicione sua própria foto 360°.
defaultCfg.gallery = Array.isArray(defaultCfg.gallery) ? defaultCfg.gallery : [];
defaultCfg.blue = '#0b2035';
defaultCfg.yellow = '#f2a51a';
let cfg = {...defaultCfg};
let adminAuthorized = false;
let viewer = null;
const DB_NAME = 'igor-auto-eletrica-site';
const STORE = 'settings';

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
function readFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
}

function fileExtension(file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  return ['jpg','jpeg','png','webp','gif','avif'].includes(ext) ? ext : 'jpg';
}
async function uploadImage(file, kind) {
  if (!file) return null;
  if (!adminAuthorized) throw new Error('Apenas administrador autorizado pode enviar imagens.');
  if (!supabaseClient) throw new Error('A biblioteca do Supabase não carregou. Verifique a conexão com a internet.');
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData?.session) throw new Error('Faça login do administrador antes de enviar imagens.');
  const path = `${kind}/${Date.now()}-${crypto.randomUUID()}.${fileExtension(file)}`;
  const { error } = await supabaseClient.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: false, contentType: file.type || 'image/jpeg', cacheControl: '3600' });
  if (error) throw error;
  const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
async function loadCloudConfig() {
  if (!supabaseClient) return null;
  const { data, error } = await supabaseClient.from(CONFIG_TABLE).select('config').eq('id', 'main').maybeSingle();
  if (error) throw error;
  return data?.config || null;
}
async function saveCloudConfig(config) {
  if (!adminAuthorized) throw new Error('Apenas administrador autorizado pode salvar alterações.');
  if (!supabaseClient) throw new Error('Supabase não inicializado.');
  const { data: sessionData } = await supabaseClient.auth.getSession();
  if (!sessionData?.session) throw new Error('Sessão expirada. Entre novamente no painel administrativo.');
  const { error } = await supabaseClient.from(CONFIG_TABLE).upsert({ id: 'main', config, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
}
function apply() {
  const root = document.documentElement.style;
  root.setProperty('--blue', cfg.customTheme?.primary || cfg.blue || '#0c2035');
  root.setProperty('--yellow', cfg.customTheme?.accent || cfg.yellow || '#e9a01b');
  ['nm','nm3'].forEach(id => $(id).textContent = cfg.name || 'Igor Auto Elétrica');
  const titleText = String(cfg.heroTitle || 'ENERGIA PARA SEGUIR EM FRENTE.').trim();
  const titleWords = titleText.split(/\\s+/);
  const accentWords = titleWords.splice(-2).join(' ');
  $('hTitle').replaceChildren(document.createTextNode(titleWords.join(' ') + ' '));
  const accent = document.createElement('em'); accent.textContent = accentWords; $('hTitle').appendChild(accent);
  $('hText').textContent = cfg.heroText || '';
  $('fText').textContent = cfg.footer || '';
  document.title = cfg.name || 'Igor Auto Elétrica';

  const logo = $('logo');
  const brandMark = $('brandMark');
  if (cfg.logo) { logo.src = cfg.logo; logo.style.display = 'block'; if (brandMark) brandMark.hidden = true; }
  else { logo.removeAttribute('src'); logo.style.display = 'none'; if (brandMark) brandMark.hidden = false; }

  const hero = $('hero');
  if (cfg.banner) {
    hero.style.backgroundImage = `linear-gradient(#0002,#0002), url("${cfg.banner}")`;
    hero.style.backgroundPosition = 'center center';
    hero.style.backgroundSize = 'cover';
    hero.classList.add('has');
  } else {
    hero.style.backgroundImage = '';
    hero.classList.remove('has');
  }

  const button = $('wa');
  button.textContent = cfg.btn || 'Fale conosco';
  button.href = cfg.btnLink || (cfg.phone ? 'https://wa.me/' + cfg.phone.replace(/\D/g,'') : '#contato');
  if (button.href.startsWith('http')) { button.target = '_blank'; button.rel = 'noopener'; }
  else { button.removeAttribute('target'); }
  const floating = $('floatingWa');
  floating.href = cfg.phone ? 'https://wa.me/' + cfg.phone.replace(/\D/g,'') : '#contato';
  floating.target = cfg.phone ? '_blank' : '';
  if (!cfg.phone) floating.removeAttribute('target');

  const reviewsUrl = String(cfg.reviewsUrl || cfg.reviews?.url || '').trim();
  const reviewsSection = $('avaliacoes');
  const reviewsLink = $('reviewsLink');
  const reviewsButton = $('reviewsButton');
  if (reviewsSection) reviewsSection.style.display = reviewsUrl ? '' : 'none';
  if (reviewsLink) reviewsLink.style.display = reviewsUrl ? 'inline-flex' : 'none';
  if (reviewsButton && reviewsUrl) reviewsButton.href = reviewsUrl;

  const user = (cfg.insta || '').replace(/^@/, '').trim();
  ['igTop','igFoot'].forEach(id => {
    const a = $(id);
    if (user) {
      a.href = 'https://instagram.com/' + encodeURIComponent(user);
      a.style.display = id === 'igTop' ? 'inline-flex' : 'inline';
      a.textContent = id === 'igTop' ? 'Instagram' : 'Instagram @' + user;
    } else a.style.display = 'none';
  });

  const services = $('svc');
  services.replaceChildren();
  const serviceText = Array.isArray(cfg.services)
    ? cfg.services.filter(item => item && item.active !== false).map(item => String(item.name || 'Serviço') + ' | ' + String(item.description || '')).join('\n')
    : (typeof cfg.services === 'string' ? cfg.services : (defaultCfg.services || ''));
  serviceText.split('\n').filter(line => line.trim()).forEach(line => {
    const parts = line.split('|');
    const card = document.createElement('div');
    card.className = 'card';
    const icon = document.createElement('div'); icon.className = 'service-icon';
    icon.setAttribute('aria-hidden','true');
    const serviceName = (parts[0] || '').trim().toLowerCase();
    const iconMarkup = serviceName.includes('alternador')
      ? '<svg class="ui-icon" viewBox="0 0 24 24"><path d="m13 2-9 12h7l-1 8 10-13h-7z"/></svg>'
      : serviceName.includes('partida')
      ? '<svg class="ui-icon" viewBox="0 0 24 24"><path d="m14.5 6.5 3 3M4 20l4.5-1 9.8-9.8a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z"/><path d="m13 8 3 3"/></svg>'
      : serviceName.includes('farol') || serviceName.includes('iluminação')
      ? '<svg class="ui-icon" viewBox="0 0 24 24"><path d="M10 18h4M11 22h2M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1.2 1.3-1.3 2.5h-4.4c-.1-1.2-.5-1.9-1.3-2.5Z"/><path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M19.1 4.9l-1.4 1.4M20 12h2"/></svg>'
      : '<svg class="ui-icon" viewBox="0 0 24 24"><path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11l2 2v5h-2v-2H5v2H3v-5l2-2Z"/><path d="M5 11h14M7 14h.01M17 14h.01"/></svg>';
    icon.innerHTML = iconMarkup;
    card.appendChild(icon);
    const title = document.createElement('b');
    title.textContent = parts.shift().trim();
    card.appendChild(title);
    if (parts.length) {
      card.appendChild(document.createElement('br'));
      card.appendChild(document.createTextNode(parts.join('|').trim()));
    }
    card.tabIndex = 0; card.setAttribute('role','link');
    const openService = () => {
      const message = 'Olá! Gostaria de informações sobre o serviço: ' + title.textContent + '.';
      if (cfg.phone) window.open('https://wa.me/' + cfg.phone.replace(/\D/g,'') + '?text=' + encodeURIComponent(message), '_blank', 'noopener');
      else document.getElementById('contato').scrollIntoView({behavior:'smooth'});
    };
    card.addEventListener('click', openService);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openService(); } });
    services.appendChild(card);
  });

  $('tourLink').style.display = cfg.pano ? 'inline' : 'none';
  $('panoBox').style.display = cfg.pano ? 'block' : 'none';
  $('noPano').style.display = cfg.pano ? 'none' : 'block';
  if (cfg.pano) initPano(cfg.pano);
  const mapQuery = encodeURIComponent((cfg.name || 'Igor Auto Elétrica') + ', Parnamirim, RN');
  $('mapFrame').src = 'https://maps.google.com/maps?q=' + mapQuery + '&t=&z=13&ie=UTF8&iwloc=&output=embed';
  $('mapRoute').href = 'https://www.google.com/maps/dir/?api=1&destination=' + mapQuery;
}
function initPano(url) {
  if (!window.THREE) {
    $('noPano').textContent = 'O visualizador 360° precisa de conexão com a internet para carregar. O restante do site funciona normalmente.';
    $('noPano').style.display = 'block';
    return;
  }
  if (viewer === url) return;
  viewer = url;
  const el = $('pano');
  el.replaceChildren();
  const width = () => Math.max(el.clientWidth, 1);
  const height = () => Math.max(el.clientHeight, 1);
  const scene = new THREE.Scene();
  let fov = 75;
  const camera = new THREE.PerspectiveCamera(fov, width()/height(), 1, 1100);
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width(), height());
  el.appendChild(renderer.domElement);
  const geometry = new THREE.SphereGeometry(500, 60, 40);
  geometry.scale(-1, 1, 1);
  new THREE.TextureLoader().load(url, texture => {
    scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map:texture})));
  }, undefined, () => {
    $('noPano').textContent = 'Não foi possível carregar a foto 360°. Tente enviar a imagem novamente.';
    $('noPano').style.display = 'block';
  });
  let lon = 0, lat = 0, dragging = false, lastX = 0, lastY = 0, auto = true;
  const setZoom = delta => { fov = Math.max(35, Math.min(100, fov + delta)); camera.fov = fov; camera.updateProjectionMatrix(); $('zoomLabel').textContent = 'Zoom ' + (75 / fov).toFixed(1).replace('.0','') + '×'; };
  $('zoomIn').onclick = () => setZoom(-7);
  $('zoomOut').onclick = () => setZoom(7);
  el.onwheel = e => { e.preventDefault(); setZoom(e.deltaY < 0 ? -4 : 4); };
  el.ontouchmove = e => { if (e.touches.length > 1) e.preventDefault(); };
  $('zoomLabel').textContent = 'Zoom 1×';
  el.onpointerdown = e => { dragging = true; auto = false; lastX=e.clientX; lastY=e.clientY; el.setPointerCapture(e.pointerId); };
  el.onpointerup = () => dragging = false;
  el.onpointercancel = () => dragging = false;
  el.onpointermove = e => {
    if (!dragging) return;
    lon -= (e.clientX-lastX)*.2;
    lat = Math.max(-85, Math.min(85, lat+(e.clientY-lastY)*.2));
    lastX=e.clientX; lastY=e.clientY;
  };
  const resize = () => {
    if (!el.isConnected) return;
    camera.aspect = width()/height();
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height());
  };
  window.addEventListener('resize', resize);
  (function render() {
    if (viewer !== url) { renderer.dispose(); geometry.dispose(); return; }
    requestAnimationFrame(render);
    if (auto) lon += .04;
    const phi = THREE.MathUtils.degToRad(90-lat);
    const theta = THREE.MathUtils.degToRad(lon);
    camera.lookAt(500*Math.sin(phi)*Math.cos(theta), 500*Math.cos(phi), 500*Math.sin(phi)*Math.sin(theta));
    renderer.render(scene, camera);
  })();
}
const fields = {
  fName:'name', fHTitle:'heroTitle', fHText:'heroText', fBtn:'btn',
  fBtnLink:'btnLink', fSvc:'services', fPhone:'phone', fInsta:'insta',
  fFoot:'footer', fReviews:'reviewsUrl', fBlue:'blue', fYellow:'yellow'
};
function openPanel() {
  if (!adminAuthorized) { $('lgMsg').textContent = 'Acesso exclusivo para administrador autorizado.'; return; }
  for (const id in fields) {
    const value = cfg[fields[id]];
    $(id).value = id === 'fSvc' && Array.isArray(value)
      ? value.filter(item => item && item.active !== false).map(item => `${item.name || ''} | ${item.description || ''}`).join('\n')
      : (id === 'fReviews' ? (cfg.reviewsUrl || cfg.reviews?.url || '') : (value || ''));
  }
  $('fNoBanner').checked = false;
  $('panel').style.display = 'block';
}
$('lg').addEventListener('click', e => {
  e.preventDefault(); $('lgMsg').textContent=''; $('pw').value='';
  $('login').style.display='flex'; $('authEmail').focus();
});
$('lgX').onclick = () => $('login').style.display='none';
$('lgGo').onclick = async () => {
  const msg = $('lgMsg');
  msg.style.color = '#d33';
  if (!supabaseClient) { msg.textContent = 'Não foi possível carregar o Supabase. Verifique sua conexão.'; return; }
  const email = $('authEmail').value.trim();
  const password = $('pw').value;
  if (!email || !password) { msg.textContent = 'Digite o e-mail e a senha do administrador.'; return; }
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
    $('login').style.display='none';
    openPanel();
    msg.textContent = '';
  } catch (err) { msg.textContent = 'Falha no login: ' + (err.message || 'verifique e-mail e senha.'); }
  finally { $('lgGo').disabled = false; $('lgGo').textContent = 'Entrar'; }
};
$('pw').onkeydown = e => { if (e.key === 'Enter') $('lgGo').click(); };
$('authEmail').onkeydown = e => { if (e.key === 'Enter') $('pw').focus(); };
$('close').onclick = () => $('panel').style.display='none';
$('backTop').onclick = () => window.scrollTo({top:0,behavior:'smooth'});
function updateScrollUI(){
  const max = document.documentElement.scrollHeight - window.innerHeight;
  $('progress').style.width = (max > 0 ? window.scrollY / max * 100 : 0) + '%';
  $('backTop').classList.toggle('show', window.scrollY > 420);
}
window.addEventListener('scroll', updateScrollUI, {passive:true});
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); } }), {threshold:.12});
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
} else document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
$('save').onclick = async () => {
  const msg = $('msg');
  const saveButton = $('save');
  saveButton.disabled = true;
  msg.textContent = 'Enviando imagens e salvando no Supabase…';
  try {
    for (const id in fields) cfg[fields[id]] = $(id).value;
    cfg.name = cfg.name.trim() || 'Igor Auto Elétrica';
    cfg.phone = (cfg.phone || '').replace(/\D/g, '');
    cfg.reviews = {...(cfg.reviews || {}), url: cfg.reviewsUrl || cfg.reviews?.url || ''};
    if ($('fNoBanner').checked) cfg.banner = '';
    const logo = await uploadImage($('fLogo').files[0], 'logo');
    const banner = await uploadImage($('fBanner').files[0], 'banner');
    const pano = await uploadImage($('fPano').files[0], 'pano');
    const galleryFiles = [...$('fGallery').files];
    const galleryUrls = [];
    for (const file of galleryFiles) galleryUrls.push(await uploadImage(file, 'gallery'));
    if (galleryUrls.length) cfg.gallery = [...(cfg.gallery || []), ...galleryUrls.map(url => ({url, alt:'Foto da Igor Auto Elétrica'}))];
    if (logo) cfg.logo = logo;
    if (banner) cfg.banner = banner;
    if (pano) cfg.pano = pano;
    await saveCloudConfig(cfg);
    await dbSet('config', cfg); // cache local/fallback para este navegador
    apply();
    $('fLogo').value = ''; $('fBanner').value = ''; $('fPano').value = ''; $('fGallery').value = '';
    msg.style.color = '#16803c';
    msg.textContent = 'Salvo no Supabase! As imagens foram enviadas ao Storage e as configurações foram publicadas para todos os visitantes.';
  } catch (err) {
    msg.style.color = '#d33';
    msg.textContent = 'Não foi possível salvar no Supabase: ' + (err.message || err) + '. Confira a tabela, o bucket e as políticas SQL indicadas na conversa.';
  } finally { saveButton.disabled = false; }
};
(async function start() {
  try {
    // Supabase é a fonte principal; IndexedDB fica como fallback se a rede estiver indisponível.
    let saved = null;
    try { saved = await loadCloudConfig(); }
    catch (cloudError) { console.warn('Não foi possível carregar do Supabase; tentando cache local:', cloudError); }
    if (!saved) saved = await dbGet('config');
    if (saved) cfg = {...defaultCfg, ...saved};
  } catch (e) { console.warn('Usando configurações padrão:', e); }
  apply();
})();


// Microinterações acessíveis: não interfere na configuração, autenticação ou gravação do Supabase.
(function addVisualInteractions(){
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('header');
  const updateHeader = () => { if (header) header.classList.toggle('scrolled', window.scrollY > 12); };
  updateHeader();
  window.addEventListener('scroll', updateHeader, {passive:true});

  // Destaca no menu a seção que está visível.
  const navLinks = [...document.querySelectorAll('.navlinks a[href^="#"]')];
  const navSections = navLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && navSections.length) {
    const navObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
      });
    }, {rootMargin:'-25% 0px -60% 0px', threshold:0});
    navSections.forEach(section => navObserver.observe(section));
  }

  // Pequena inclinação nos cartões apenas com mouse/trackpad; no celular fica estável.
  if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', event => {
      const card = event.target.closest('#svc .card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      const rx = (0.5 - y) * 3;
      const ry = (x - 0.5) * 4;
      card.style.transform = `perspective(850px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
    }, {passive:true});
    document.addEventListener('pointerout', event => {
      const card = event.target.closest('#svc .card');
      if (card && !card.contains(event.relatedTarget)) card.style.transform = '';
    });
  }

  // Feedback tátil/visual nos botões sem bloquear o comportamento original.
  document.addEventListener('click', event => {
    const control = event.target.closest('.btn, .pano-controls button, #backTop');
    if (!control || reduceMotion) return;
    control.classList.remove('tap-feedback');
    void control.offsetWidth;
    control.classList.add('tap-feedback');
    window.setTimeout(() => control.classList.remove('tap-feedback'), 320);
  });
})();

