/* Sistema de movimento editorial e scrollytelling da Igor Auto Elétrica. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const progress = document.querySelector('.motion-progress') || document.createElement('div');
  progress.className = 'motion-progress';
  progress.setAttribute('aria-hidden','true');
  if (!progress.isConnected) document.body.appendChild(progress);

  // Entrada progressiva de conteúdo em todas as páginas.
  const selectors = '.page-content > h1,.page-content > p:not(.pill),.page-content > .page-grid,.page-content > .page-panel,.page-content > section,.page-content > .page-actions,.site-footer,.main-footer';
  document.querySelectorAll(selectors).forEach((el,i) => {
    if (el.classList.contains('motion-reveal')) return;
    el.classList.add('motion-reveal');
    el.dataset.motion = i % 2 ? 'right' : 'up';
  });

  const revealItems = [...document.querySelectorAll('.motion-reveal,.reveal')];
  if (!reduce && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible','visible');
        observer.unobserve(entry.target);
      }
    }), {threshold:.13,rootMargin:'0px 0px -7% 0px'});
    revealItems.forEach(el => observer.observe(el));
  } else revealItems.forEach(el => el.classList.add('is-visible','visible'));

  // Sequência narrativa: cada etapa ganha foco conforme a pessoa avança.
  const story = document.querySelector('.process-section');
  const steps = story ? [...story.querySelectorAll('.process-steps article')] : [];
  const header = document.querySelector('.site-header,.main-header');
  let busy = false;
  const update = () => {
    const y = window.scrollY || 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = (max > 0 ? (y/max*100) : 0) + '%';
    if (header) header.classList.toggle('scrolled', y > 14);

    if (story && steps.length) {
      const rect = story.getBoundingClientRect();
      const total = Math.max(1, story.offsetHeight - innerHeight);
      const traveled = Math.min(total,Math.max(0,-rect.top + innerHeight*.16));
      const pct = Math.max(0,Math.min(100,traveled/total*100));
      story.querySelector('.process-steps').style.setProperty('--story-progress',pct+'%');
      const focusLine = innerHeight*.48;
      let active = 0, nearest = Infinity;
      steps.forEach((step,i) => {
        const box = step.getBoundingClientRect();
        const center = box.top + box.height*.5;
        const distance = Math.abs(center-focusLine);
        if (distance < nearest) {nearest=distance;active=i;}
      });
      steps.forEach((step,i) => step.classList.toggle('is-active',i===active));
    }

    if (!reduce) {
      document.querySelectorAll('.hero-forge-inspired .hero-art,.intro-visual,.work-feature,.mini-tile').forEach(el => {
        const box = el.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight) return;
        const speed = el.classList.contains('hero-art') ? .13 : .055;
        el.style.setProperty('--parallax-y',((box.top-innerHeight*.5)*-speed)+'px');
      });
    }
    busy = false;
  };
  const onScroll = () => { if (!busy) { busy=true; requestAnimationFrame(update); } };
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll,{passive:true});
  update();

  // Entrada em cascata para cartões, sem atraso excessivo.
  document.querySelectorAll('.page-grid,.process-steps,#svc').forEach(group => {
    [...group.children].forEach((item,i) => item.style.setProperty('--motion-delay',Math.min(i,5)*90+'ms'));
    group.classList.add('motion-stagger');
  });

  // Reforça acessibilidade: links externos abrem em nova aba sem perder contexto.
  document.querySelectorAll('a[target="_blank"]').forEach(a => {
    if (!a.rel.includes('noopener')) a.rel = (a.rel+' noopener').trim();
  });
})();
