/* Scroll motion global da Igor Auto Elétrica — sem dependências externas. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;
  const progress = document.createElement('div');
  progress.className = 'motion-progress';
  progress.setAttribute('aria-hidden','true');
  body.appendChild(progress);

  const revealTargets = [
    ...document.querySelectorAll('.page-content > h1, .page-content > p:not(.pill), .page-content > .page-grid, .page-content > .page-panel, .page-content > section, .page-content > .page-actions, .site-footer, .main-footer')
  ];
  revealTargets.forEach((el,i) => {
    if (el.classList.contains('reveal')) return;
    el.classList.add('motion-reveal');
    if (i % 3 === 1) el.dataset.motion = 'left';
    if (i % 3 === 2) el.dataset.motion = 'right';
  });

  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
    }), {threshold:.12,rootMargin:'0px 0px -5% 0px'});
    document.querySelectorAll('.motion-reveal').forEach(el => io.observe(el));
  } else document.querySelectorAll('.motion-reveal').forEach(el => el.classList.add('is-visible'));

  const header = document.querySelector('.site-header,.main-header');
  let ticking = false;
  const update = () => {
    const y = window.scrollY || 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? y / max * 100 : 0) + '%';
    if (header) header.classList.toggle('scrolled', y > 14);
    if (!reduce) {
      document.querySelectorAll('.hero-forge-inspired .hero-art,.intro-visual,.work-feature,.mini-tile').forEach((el,i) => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > innerHeight) return;
        const speed = el.classList.contains('hero-art') ? .12 : .045;
        el.style.setProperty('--parallax-y', ((rect.top - innerHeight/2) * -speed) + 'px');
      });
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, {passive:true});
  update();

  document.querySelectorAll('.page-panel,.page-grid,.process-steps').forEach(group => {
    [...group.children].forEach((item,i) => item.style.setProperty('--motion-delay',(Math.min(i,6)*85)+'ms'));
    group.classList.add('motion-stagger');
  });
})();
