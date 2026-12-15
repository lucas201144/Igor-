/* ==========================================================================
   IGOR AUTO ELÉTRICA — sistema de movimento e scrollytelling.
   Leve, progressivo e desativado quando o usuário pede menos movimento.
   ========================================================================== */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const header = document.querySelector('.main-header, .site-header');
  // Animações podem ser desligadas pelo painel (data-motion="off"); o
  // prefers-reduced-motion do sistema sempre vence.
  const motionOn = () => !reduce && document.documentElement.dataset.motion !== 'off';
  // Intensidade configurada no painel: lida uma vez, não a cada frame de rolagem.
  const readIntensity = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-intensity')) || 1;
  let motionIntensity = readIntensity();
  document.addEventListener('igor:motion', () => { motionIntensity = readIntensity(); });
  const parallaxItems = [...document.querySelectorAll('.parallax')];

  /* ---------- 1. Menu móvel ---------- */
  const toggle = document.querySelector('.nav-toggle');
  const menu = document.querySelector('.navlinks');
  if (toggle && menu) {
    const setOpen = open => {
      header?.setAttribute('data-nav-open', String(open));
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      document.documentElement.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => {
      setOpen(header?.getAttribute('data-nav-open') !== 'true');
    });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && header?.getAttribute('data-nav-open') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 860 && header?.getAttribute('data-nav-open') === 'true') setOpen(false);
    });
  }

  /* ---------- 2. Revelação progressiva ---------- */
  const revealSelector = '.reveal,.motion-reveal,.page-panel,.service-detail,.gallery-item';
  const items = [...document.querySelectorAll(revealSelector)];
  items.forEach((el, i) => {
    if (el.classList.contains('motion-reveal')) return;
    el.classList.add('motion-reveal');
    const adminMode = document.documentElement.dataset.motionMode;
    el.dataset.motion = adminMode || (i % 3 === 1 ? 'right' : 'up');
  });

  const revealAll = () => items.forEach(el => el.classList.add('is-visible', 'visible'));

  if (!motionOn() || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible', 'visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => observer.observe(el));
  }

  // Cascata leve em grupos de cartões.
  document.querySelectorAll('.service-showcase,.page-grid,.story-steps,.gallery-grid').forEach(group => {
    [...group.children].forEach((item, i) => item.style.setProperty('--motion-delay', Math.min(i, 5) * 80 + 'ms'));
    group.classList.add('motion-stagger');
  });

  /* ---------- 3. Barra de progresso + cabeçalho ---------- */
  const progress = document.getElementById('progress');
  const story = document.querySelector('.story');
  const steps = story ? [...story.querySelectorAll('.story-step')] : [];
  const frames = story ? [...story.querySelectorAll('.story-media figure')] : [];
  const stepsTrack = story ? story.querySelector('.story-steps') : null;
  let queued = false;

  const update = () => {
    queued = false;
    const y = window.scrollY || 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;

    if (progress) progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    if (header) header.classList.toggle('scrolled', y > 14);

    if (story && steps.length) {
      const rect = story.getBoundingClientRect();
      const total = Math.max(1, story.offsetHeight - window.innerHeight);
      const traveled = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.18));
      const pct = Math.max(0, Math.min(100, (traveled / total) * 100));
      if (stepsTrack) stepsTrack.style.setProperty('--story-progress', pct + '%');

      const focusLine = window.innerHeight * 0.46;
      let active = 0;
      let nearest = Infinity;
      steps.forEach((step, i) => {
        const box = step.getBoundingClientRect();
        const distance = Math.abs(box.top + box.height * 0.5 - focusLine);
        if (distance < nearest) { nearest = distance; active = i; }
      });

      steps.forEach((step, i) => step.classList.toggle('is-active', i === active));
      frames.forEach((frame, i) => frame.classList.toggle('is-active', i === active));
    }

    if (motionOn() && finePointer) {
      parallaxItems.forEach(el => {
        const box = el.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight) return;
        el.style.setProperty('--parallax-y', ((box.top - window.innerHeight * 0.5) * -0.06 * motionIntensity) + 'px');
      });
    }
  };

  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  document.addEventListener('igor:motion', e => { if (e.detail && !e.detail.enabled) revealAll(); onScroll(); });
  update();

  /* ---------- 4. Lightbox da galeria ---------- */
  const grid = document.querySelector('.gallery-grid');
  if (grid) {
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Foto ampliada');
    box.innerHTML = '<button class="lightbox-close" type="button" aria-label="Fechar">×</button><img alt=""><p class="lightbox-caption"></p>';
    document.body.appendChild(box);

    const img = box.querySelector('img');
    const caption = box.querySelector('.lightbox-caption');
    const close = () => {
      box.classList.remove('is-open');
      document.documentElement.style.overflow = '';
      img.removeAttribute('src');
    };

    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.lightbox-close')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('is-open')) close(); });

    grid.addEventListener('click', e => {
      const item = e.target.closest('.gallery-item');
      if (!item) return;
      const source = item.querySelector('img');
      if (!source) return;
      img.src = source.currentSrc || source.src;
      img.alt = source.alt || '';
      caption.textContent = source.alt || '';
      box.classList.add('is-open');
      document.documentElement.style.overflow = 'hidden';
      box.querySelector('.lightbox-close').focus();
    });
  }

  /* ---------- 5. Links externos seguros ---------- */
  document.querySelectorAll('a[target="_blank"]').forEach(a => {
    if (!String(a.rel).includes('noopener')) a.rel = (a.rel + ' noopener').trim();
  });
})();
