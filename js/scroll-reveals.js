/* Viewport reveals: visible content stays shown; blocks below the viewport reset. */
(() => {
  let initialized = false;
  let startFrame;
  let loaded = document.readyState === 'complete';
  let restoreContent = () => {};
  let saveTimer;
  const positionKey = 'portfolio-scroll-position:' + location.pathname + location.search;
  const navigationType = performance.getEntriesByType('navigation')[0]?.type;
  let savedY;
  try {
    const stored = sessionStorage.getItem(positionKey);
    if (stored !== null && Number.isFinite(Number(stored))) savedY = Number(stored);
  } catch { /* Native restoration remains available if storage is disabled. */ }
  function restorePosition() {
    if (savedY !== undefined && (navigationType === 'reload' || navigationType === 'back_forward')) {
      if (window.portfolioSmoother) window.portfolioSmoother.scrollTop(savedY);
      else window.scrollTo({ top: savedY, behavior: 'instant' });
    }
  }
  function savePosition() {
    clearTimeout(saveTimer);
    if (!initialized) return;
    try { sessionStorage.setItem(positionKey, String(window.portfolioSmoother?.scrollTop() ?? window.scrollY)); } catch {}
  }
  window.addEventListener('scroll', () => {
    // Storage is synchronous: save once scrolling settles, rather than every frame.
    clearTimeout(saveTimer);
    saveTimer = setTimeout(savePosition, 150);
  }, { passive: true });
  window.addEventListener('pagehide', savePosition);
  if (document.readyState !== 'loading') restorePosition();
  else document.addEventListener('DOMContentLoaded', restorePosition, { once: true });

  function initialize() {
    if (initialized || !loaded || !window.gsap || !window.ScrollTrigger) return;
    restorePosition();
    initialized = true;
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.clearScrollMemory('auto');
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', context => {
      const candidates = [...document.querySelectorAll(
        'main .hero-copy, main .experience-hero > .container, main .intro-highlights > .container, ' +
        'main .section-heading, main .story-heading, main .story-copy, main .experience-entry, ' +
        'main .experience-next, main .competition-story, main .proof-card, main .award-row, ' +
        'main .learning-note, main .contact-page-details, main .contact-form-panel, main .skills-grid, main .project-card'
      )];
      const units = candidates.filter(element => !candidates.some(parent => parent !== element && parent.contains(element)));
      const initialVisibility = units.map(element => element.getBoundingClientRect().top < window.innerHeight);
      const animations = units.map((element, index) => {
        const shown = initialVisibility[index];
        const tween = gsap.fromTo(element, { opacity: 0, y: 12 }, {
          opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', paused: true
        });
        // Set the initial state immediately, without playing a loading fade.
        tween.progress(shown ? 1 : 0).pause();
        return { element, tween };
      });
      const readVisibility = () => animations.map(({ element }) =>
        element.getBoundingClientRect().top < window.innerHeight || element.contains(document.activeElement));
      context.add('resetVisible', () => {
        const visible = readVisibility();
        animations.forEach(({ tween }, index) => tween.progress(visible[index] ? 1 : 0).pause());
      });
      restoreContent = context.resetVisible;
      const visibleScrollY = () => window.portfolioSmoother?.scrollTop() ?? window.scrollY;
      let lastY = visibleScrollY();
      let armed = false;
      let refreshing = false;
      const armFrame = requestAnimationFrame(() => { lastY = visibleScrollY(); armed = true; });
      const refreshStart = () => { refreshing = true; };
      const refreshEnd = () => {
        lastY = visibleScrollY();
        refreshing = false;
        history.scrollRestoration = 'auto';
      };
      ScrollTrigger.addEventListener('refreshInit', refreshStart);
      ScrollTrigger.addEventListener('refresh', refreshEnd);
      context.add('updateViewport', () => {
        const nextY = visibleScrollY();
        const delta = nextY - lastY;
        if (!armed || refreshing || Math.abs(delta) < 0.5) return;
        lastY = nextY;
        const visible = readVisibility();
        animations.forEach(({ tween }, index) => {
          // Reversing scroll direction must never hide text still on screen.
          // Reset a block only after it has moved completely below the viewport.
          if (visible[index]) tween.play();
          else tween.reverse();
        });
      });
      let viewportFrame;
      const scheduleViewport = () => {
        if (viewportFrame) return;
        viewportFrame = requestAnimationFrame(() => {
          viewportFrame = 0;
          context.updateViewport();
        });
      };
      ScrollTrigger.create({
        start: 0, end: () => Math.max(1, ScrollTrigger.maxScroll(window)),
        onUpdate: scheduleViewport
      });
      document.addEventListener('portfolio:scroll', scheduleViewport);
      const showFocused = event => animations.forEach(({ element, tween }) => {
        if (element.contains(event.target)) tween.progress(1).pause();
      });
      document.addEventListener('focusin', showFocused);
      return () => {
        if (restoreContent === context.resetVisible) restoreContent = () => {};
        cancelAnimationFrame(armFrame);
        cancelAnimationFrame(viewportFrame);
        document.removeEventListener('portfolio:scroll', scheduleViewport);
        document.removeEventListener('focusin', showFocused);
        ScrollTrigger.removeEventListener('refreshInit', refreshStart);
        ScrollTrigger.removeEventListener('refresh', refreshEnd);
      };
    });
    let refreshFrame;
    const refresh = () => {
      cancelAnimationFrame(refreshFrame);
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    document.addEventListener('toggle', refresh, true);
    window.addEventListener('pageshow', event => {
      if (event.persisted) requestAnimationFrame(() => { restoreContent(); refresh(); });
    });
    if (window.ResizeObserver) {
      const main = document.querySelector('main');
      if (main) new ResizeObserver(refresh).observe(main);
    }
    document.fonts?.ready.then(refresh);
  }
  function schedule() {
    if (!loaded) return;
    cancelAnimationFrame(startFrame);
    // Allow native scroll restoration to finish before measuring any reveal blocks.
    startFrame = requestAnimationFrame(() => { startFrame = requestAnimationFrame(initialize); });
  }
  window.addEventListener('load', () => { loaded = true; schedule(); }, { once: true });
  window.addEventListener('pageshow', () => { loaded = true; schedule(); });
  document.querySelector('#gsap-library')?.addEventListener('load', schedule, { once: true });
  document.querySelector('#scrolltrigger-library')?.addEventListener('load', schedule, { once: true });
  schedule();
})();
