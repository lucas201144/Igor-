/* Igor Auto Elétrica — sistema de movimento do site.
   Um único arquivo, dois módulos independentes:
     A. Interações de ponteiro (mouse): cursor próprio, brilho/inclinação,
        borda luminosa, botões magnéticos, luz do hero e parallax.
     B. Movimento editorial (todas as telas): revelação de texto, faixa
        horizontal de serviços, esqueletos reais, entrada de imagens e rodapé.
   Regras: transform/opacity, rAF compartilhado, sem efeitos pesados fora da tela. */
(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const motionOff = () => document.documentElement.dataset.motion === 'off';
  const canAnimate = () => !reduce && !motionOff();
  const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : fn => setTimeout(fn, 16);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const px = v => v.toFixed(2) + 'px';
  const now = () => (window.performance && performance.now ? performance.now() : Date.now());

  // Intensidade configurada no painel (0 a 2). Lida uma vez e atualizada só
  // quando a configuração muda, para não forçar estilo a cada movimento.
  const readIntensity = () => {
    const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-intensity'));
    return Number.isFinite(value) && value > 0 ? Math.min(2, value) : 1;
  };
  let motionIntensity = readIntensity();
  document.addEventListener('igor:motion', () => { motionIntensity = readIntensity(); });

  // Um único loop de requestAnimationFrame para todas as tarefas visuais.
  let frameId = 0;
  const tasks = new Set();
  const runFrame = () => {
    frameId = 0;
    const list = Array.from(tasks);
    tasks.clear();
    list.forEach(task => task());
  };
  const schedule = task => {
    tasks.add(task);
    if (!frameId) frameId = raf(runFrame);
  };

  /* ====================================================================
     A. PONTEIRO (somente mouse, sem movimento reduzido)
     ==================================================================== */
  if (fine && !reduce) (() => {
    const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false, last: 0 };
    const GLOW = '.service-card, .gallery-item, .team-card, .final-cta, .space-feature, .space-tile, .intro-visual';
    const MAGNET = '.btn, .header-cta, .floating-wa, #backTop, .partners-nav, .team-more, .lightbox-close';

    /* ---------- cursor ---------- */
    const cursor = document.createElement('div');
    cursor.className = 'fx-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    ['dot', 'ring', 'halo'].forEach(part => {
      const node = document.createElement('span');
      node.className = 'fx-cursor-' + part;
      cursor.appendChild(node);
    });
    document.body.appendChild(cursor);
    document.documentElement.classList.add('fx-cursor-on');
    const dot = cursor.querySelector('.fx-cursor-dot');
    const ring = cursor.querySelector('.fx-cursor-ring');
    const halo = cursor.querySelector('.fx-cursor-halo');
    const dotPos = { x: pointer.x, y: pointer.y };
    const ringPos = { x: pointer.x, y: pointer.y };
    const haloPos = { x: pointer.x, y: pointer.y };
    const paintCursor = () => {
      dotPos.x = lerp(dotPos.x, pointer.x, 0.6); dotPos.y = lerp(dotPos.y, pointer.y, 0.6);
      ringPos.x = lerp(ringPos.x, pointer.x, 0.2); ringPos.y = lerp(ringPos.y, pointer.y, 0.2);
      haloPos.x = lerp(haloPos.x, ringPos.x, 0.12); haloPos.y = lerp(haloPos.y, ringPos.y, 0.12);
      dot.style.transform = `translate3d(${px(dotPos.x)},${px(dotPos.y)},0)`;
      ring.style.transform = `translate3d(${px(ringPos.x)},${px(ringPos.y)},0)`;
      halo.style.transform = `translate3d(${px(haloPos.x)},${px(haloPos.y)},0)`;
      const settled = Math.abs(ringPos.x - pointer.x) < 0.2 && Math.abs(ringPos.y - pointer.y) < 0.2;
      if (!settled || now() - pointer.last < 400) schedule(paintCursor);
    };

    /* ---------- brilho, inclinação e borda dos cartões ---------- */
    let glowCurrent = null, glowEvent = null;
    let magCurrent = null, magRect = null, magEvent = null;
    const clearGlow = el => { if (el) ['--mx', '--my', '--rx', '--ry'].forEach(n => el.style.removeProperty(n)); };
    const clearMag = el => { if (el) ['--mag-x', '--mag-y'].forEach(n => el.style.removeProperty(n)); };
    const tiltMax = el => el.classList.contains('team-card') ? 4 : el.classList.contains('service-card') ? 3 : el.classList.contains('gallery-item') ? 2.5 : 0;
    const ensureBorder = el => {
      if (el.querySelector('.fx-border')) return;
      const span = document.createElement('span');
      span.className = 'fx-border';
      span.setAttribute('aria-hidden', 'true');
      el.appendChild(span);
    };
    const paintGlow = () => {
      const el = glowCurrent, event = glowEvent;
      if (!el || !event || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clamp(event.clientX - rect.left, 0, rect.width);
      const y = clamp(event.clientY - rect.top, 0, rect.height);
      el.style.setProperty('--mx', px(x));
      el.style.setProperty('--my', px(y));
      const max = tiltMax(el) * motionIntensity;
      if (max) {
        ensureBorder(el);
        el.style.setProperty('--rx', (((y / rect.height) - 0.5) * -max).toFixed(2) + 'deg');
        el.style.setProperty('--ry', (((x / rect.width) - 0.5) * max).toFixed(2) + 'deg');
      }
    };
    const paintMag = () => {
      const el = magCurrent, event = magEvent, rect = magRect;
      if (!el || !event || !rect || !el.isConnected) return;
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const limit = Math.max(rect.width, rect.height) / 2 + 40;
      const strength = clamp(1 - Math.sqrt(dx * dx + dy * dy) / limit, 0, 1);
      el.style.setProperty('--mag-x', px(clamp(dx * 0.18 * strength * motionIntensity, -6, 6)));
      el.style.setProperty('--mag-y', px(clamp(dy * 0.18 * strength * motionIntensity, -6, 6)));
    };

    /* ---------- hero e parallax ---------- */
    const hero = document.querySelector('.hero');
    const heroMedia = hero ? hero.querySelector('.hero-media') : null;
    const parallaxRoots = Array.prototype.slice.call(document.querySelectorAll('.intro-visual, .space-feature, .space-tile, .page-hero'))
      .filter(root => root.querySelector('img'));
    const updateHero = event => {
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      hero.style.setProperty('--hx', px(nx * -14 * motionIntensity));
      hero.style.setProperty('--hy', px(ny * -8 * motionIntensity));
      hero.style.setProperty('--mx', ((nx + 0.5) * 100).toFixed(1) + '%');
      hero.style.setProperty('--my', ((ny + 0.5) * 100).toFixed(1) + '%');
    };
    const clearHero = () => ['--hx', '--hy', '--mx', '--my'].forEach(n => hero.style.removeProperty(n));
    const updateParallax = (root, event) => {
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      root.style.setProperty('--fx-x', (-x * motionIntensity).toFixed(3));
      root.style.setProperty('--fx-y', (-y * motionIntensity).toFixed(3));
    };
    const clearParallax = root => { root.style.removeProperty('--fx-x'); root.style.removeProperty('--fx-y'); };

    /* ---------- um único listener de movimento alimenta todos os efeitos ---------- */
    const onPointerMove = event => {
      if (motionOff()) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.last = now();
      if (!pointer.active) { pointer.active = true; cursor.classList.add('is-in'); }
      schedule(paintCursor);

      const target = event.target;
      if (!target || !target.closest) return;

      const glow = target.closest(GLOW);
      if (glow) {
        if (glow !== glowCurrent) { clearGlow(glowCurrent); glowCurrent = glow; }
        glowEvent = event;
        schedule(paintGlow);
      } else if (glowCurrent) {
        clearGlow(glowCurrent);
        glowCurrent = null;
      }

      const mag = target.closest(MAGNET);
      if (mag) {
        if (mag !== magCurrent) { clearMag(magCurrent); magCurrent = mag; magRect = mag.getBoundingClientRect(); }
        magEvent = event;
        schedule(paintMag);
      } else if (magCurrent) {
        clearMag(magCurrent);
        magCurrent = null;
        magRect = null;
      }

      if (hero && hero.contains(target)) updateHero(event);
      parallaxRoots.forEach(root => { if (root.contains(target)) updateParallax(root, event); });
    };

    const onPointerOut = event => {
      if (event.relatedTarget) {
        if (hero && hero.contains(event.target) && !hero.contains(event.relatedTarget)) clearHero();
        parallaxRoots.forEach(root => { if (root.contains(event.target) && !root.contains(event.relatedTarget)) clearParallax(root); });
        return;
      }
      pointer.active = false;
      cursor.classList.remove('is-in');
      clearGlow(glowCurrent); glowCurrent = null;
      clearMag(magCurrent); magCurrent = null; magRect = null;
      if (hero) clearHero();
      parallaxRoots.forEach(clearParallax);
    };

    // Ao desligar as animações pelo painel, limpa os efeitos pendentes.
    document.addEventListener('igor:motion', event => {
      if (event.detail && event.detail.enabled === false) {
        clearGlow(glowCurrent); glowCurrent = null;
        clearMag(magCurrent); magCurrent = null; magRect = null;
        if (hero) clearHero();
        parallaxRoots.forEach(clearParallax);
        cursor.classList.remove('is-in');
      }
    });

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', () => cursor.classList.add('is-press'), { passive: true });
    document.addEventListener('pointerup', () => cursor.classList.remove('is-press'), { passive: true });
    document.addEventListener('pointerover', event => {
      const target = event.target;
      if (!target || !target.closest) return;
      const text = target.closest('input, textarea, select, [contenteditable="true"]');
      const link = target.closest('a, button, [role="button"], label, summary, .gallery-item, .service-card, .team-card');
      cursor.classList.toggle('is-text', !!text);
      cursor.classList.toggle('is-link', !!link && !text);
    }, { passive: true });
    document.addEventListener('pointerout', onPointerOut, { passive: true });
  })();

  /* ====================================================================
     B. CARREGAMENTO (independe de movimento: reserva espaço sem animar)
     ==================================================================== */
  const withSkeleton = (host, count, kind) => {
    if (!host) return;
    let nodes = [];
    const observer = new MutationObserver(() => {
      const hasReal = Array.prototype.some.call(host.children, child => !child.classList.contains('sk-item'));
      if (hasReal) remove();
    });
    const remove = () => {
      nodes.forEach(node => node.remove());
      nodes = [];
      host.removeAttribute('aria-busy');
      observer.disconnect();
    };
    for (let i = 0; i < count; i++) {
      const item = document.createElement('div');
      item.className = 'sk-item sk-' + kind;
      item.setAttribute('aria-hidden', 'true');
      host.appendChild(item);
      nodes.push(item);
    }
    host.setAttribute('aria-busy', 'true');
    observer.observe(host, { childList: true });
    setTimeout(remove, 9000);
  };
  withSkeleton(document.getElementById('teamGrid'), 3, 'team');
  // A quantidade de esqueletos acompanha as colunas reais da galeria (menos CLS).
  withSkeleton(document.querySelector('.gallery-grid'), window.innerWidth < 620 ? 4 : 3, 'gallery');

  /* ====================================================================
     C. MOVIMENTO EDITORIAL (celular, tablet e desktop)
     ==================================================================== */
  if (!canAnimate()) return;

  /* ---------- C1. Revelação de texto com máscara ---------- */
  const splitWords = root => {
    const words = [];
    const walk = node => {
      if (node.nodeType === 3) {
        const text = node.textContent;
        if (!text.trim()) return;
        const frag = document.createDocumentFragment();
        text.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const word = document.createElement('span');
          word.className = 'split-word';
          const inner = document.createElement('span');
          inner.className = 'split-word-inner';
          inner.textContent = part;
          word.appendChild(inner);
          frag.appendChild(word);
          words.push(inner);
        });
        node.parentNode.replaceChild(frag, node);
        return;
      }
      if (node.nodeType !== 1) return;
      if (/^(BR|IMG|VIDEO|SVG|CANVAS|SCRIPT|STYLE)$/.test(node.tagName)) return;
      if (node.getAttribute('aria-hidden') === 'true') return;
      Array.prototype.slice.call(node.childNodes).forEach(walk);
    };
    Array.prototype.slice.call(root.childNodes).forEach(walk);
    words.forEach((word, i) => word.style.setProperty('--w', i));
    return words.length;
  };

  const splitTargets = Array.prototype.slice.call(document.querySelectorAll(
    '.page-hero h1, .section-heading h1, .section-heading h2, .intro-copy h2, .final-cta h2, .story-copy h2, .tour360-heading h1'
  ));
  if (splitTargets.length) {
    const splitObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-split-in');
        splitObserver.unobserve(entry.target);
      });
    }, { threshold: 0.2 }) : null;
    splitTargets.forEach(root => {
      let busy = false;
      const mo = new MutationObserver(() => {
        if (busy || root.querySelector('.split-word')) return;
        busy = true;
        mo.disconnect();
        splitWords(root);
        root.classList.add('is-split-in');
        mo.observe(root, { childList: true, subtree: true });
        busy = false;
      });
      if (splitWords(root)) {
        root.classList.add('split-ready');
        if (splitObserver) splitObserver.observe(root); else root.classList.add('is-split-in');
        // O CMS pode substituir o texto depois; nesse caso reaplica a máscara.
        mo.observe(root, { childList: true, subtree: true });
      }
    });
  }

  /* ---------- B2. Faixa horizontal de serviços (desktop, fixada) ---------- */
  const section = document.querySelector('.services-section');
  if (section) {
    const showcase = section.querySelector('.service-showcase');
    const heading = section.querySelector('.section-heading');
    const header = document.querySelector('.main-header, .site-header');
    const debounce = (fn, wait) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, wait || 120); }; };
    let pin = null, progressFill = null, state = null, frame = 0;

    const update = () => {
      frame = 0;
      if (!state) return;
      const rect = section.getBoundingClientRect();
      const p = clamp((state.headerH - rect.top) / state.distance, 0, 1);
      showcase.style.transform = `translate3d(${(-p * state.distance).toFixed(2)}px,0,0)`;
      if (progressFill) progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
    };
    const onScroll = () => { if (!frame) frame = raf(update); };

    const teardown = () => {
      window.removeEventListener('scroll', onScroll);
      section.classList.remove('is-hscroll');
      section.style.height = '';
      ['--hscroll-header', '--hscroll-pin-h'].forEach(n => section.style.removeProperty(n));
      if (showcase) showcase.style.transform = '';
      if (pin) {
        section.insertBefore(heading, pin);
        section.insertBefore(showcase, pin);
        pin.remove();
      }
      pin = progressFill = null;
      state = null;
    };

    const measure = () => {
      teardown();
      const cards = showcase ? showcase.children.length : 0;
      if (!showcase || !heading || cards < 3 || window.innerWidth < 1025 || !canAnimate()) return;
      const headerH = header ? header.offsetHeight : 0;
      pin = document.createElement('div');
      pin.className = 'hscroll-pin';
      section.insertBefore(pin, heading);
      pin.appendChild(heading);
      pin.appendChild(showcase);
      const progress = document.createElement('div');
      progress.className = 'hscroll-progress';
      progress.setAttribute('aria-hidden', 'true');
      progressFill = document.createElement('i');
      progress.appendChild(progressFill);
      pin.appendChild(progress);
      section.classList.add('is-hscroll');
      section.style.setProperty('--hscroll-header', headerH + 'px');
      const pinH = window.innerHeight - headerH;
      section.style.setProperty('--hscroll-pin-h', pinH + 'px');
      const style = getComputedStyle(pin);
      const available = pin.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const distance = showcase.scrollWidth - available;
      if (!(distance > 80)) { teardown(); return; }
      state = { distance, headerH };
      section.style.height = (pinH + distance) + 'px';
      pin.addEventListener('focusin', event => {
        const card = event.target.closest ? event.target.closest('.service-card') : null;
        if (!card || !state || card.offsetParent !== showcase) return;
        const rect = section.getBoundingClientRect();
        const sectionTop = rect.top + window.scrollY;
        const p = clamp((card.offsetLeft - 32) / state.distance, 0, 1);
        window.scrollTo({ top: sectionTop - state.headerH + p * state.distance, behavior: 'smooth' });
      });
      window.addEventListener('scroll', onScroll, { passive: true });
      update();
    };

    const scheduleMeasure = debounce(measure, 140);
    new MutationObserver(scheduleMeasure).observe(showcase || section, { childList: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    document.addEventListener('igor:cms-ready', scheduleMeasure);
    document.addEventListener('igor:motion', scheduleMeasure);
    measure();
  }

  /* ---------- C4. Entrada suave das imagens ---------- */
  const waiting = [];
  Array.prototype.forEach.call(document.querySelectorAll('img[loading="lazy"]'), img => {
    if (img.complete) return;
    img.classList.add('img-waiting');
    waiting.push(img);
    const done = () => { img.classList.remove('img-waiting'); img.classList.add('img-shown'); };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  });
  if (waiting.length) setTimeout(() => waiting.forEach(img => img.classList.remove('img-waiting')), 9000);

  /* ---------- B5. Entrada do rodapé e dos parceiros ---------- */
  if ('IntersectionObserver' in window) {
    const softTargets = [document.querySelector('footer'), document.querySelector('.partners-section')].filter(Boolean);
    const softObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        softObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    softTargets.forEach(el => {
      if (el.closest('.reveal, .motion-reveal')) return;
      el.classList.add('soft-reveal');
      softObserver.observe(el);
    });
  }

  /* ---------- B6. Pausa de animações fora da tela ou com a aba oculta ---------- */
  if ('IntersectionObserver' in window) {
    const pauseObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
    }, { rootMargin: '120px 0px' });
    document.querySelectorAll('.hero, .partners-section, .final-cta, .story, .space-section, .services-section, .tour360-section')
      .forEach(el => pauseObserver.observe(el));
  }
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('is-hidden', document.hidden);
  });
})();
