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
    if (initialized || !loaded || !window.gsap || !window.IntersectionObserver) return;
    restorePosition();
    initialized = true;
    const { gsap, ScrollTrigger } = window;
    if (ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.clearScrollMemory('auto');
    }
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const candidates = [...document.querySelectorAll(
        'main .hero-copy, main .experience-hero > .container, main .intro-highlights > .container, ' +
        'main .section-heading, main .story-heading, main .story-copy > :not(.language-list, .story-challenges), ' +
        'main .language-list > li, main .story-challenges > article, main .education-list > li, ' +
        '.home-page .footer-main > *, main .experience-entry, ' +
        'main .experience-next, main .competition-story, main .proof-card, main .award-row, ' +
        'main .learning-note, main .contact-page-details, main .contact-form-panel, main .skill-panel, main .project-card'
      )];
      const units = candidates.filter(element => !candidates.some(parent => parent !== element && parent.contains(element)));
      // Measure once before GSAP writes transforms. The observer handles subsequent
      // scrolling and layout changes, including expanding the travel list.
      const isShown = element => element.getBoundingClientRect().top < window.innerHeight ||
        element.contains(document.activeElement);
      const initial = units.map(isShown);
      const animations = new Map();
      const observer = new window.IntersectionObserver(entries => {
        let entering = 0;
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const state = animations.get(target);
          if (target.contains(document.activeElement)) continue;
          if (isIntersecting && !state.shown) {
            state.shown = true;
            state.tween.delay(Math.min(entering++, 3) * 0.055).restart(true);
          } else if (!isIntersecting) {
            // Keep passed content readable. Only re-arm after leaving below.
            state.shown = boundingClientRect.top < 0;
            state.tween.progress(state.shown ? 1 : 0).pause();
          }
        }
      });
      units.forEach((element, index) => {
        const tween = gsap.fromTo(element, { opacity: 0, y: 18 }, {
          opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', paused: true
        });
        tween.progress(initial[index] ? 1 : 0).pause();
        animations.set(element, { tween, shown: initial[index] });
        observer.observe(element);
      });
      const resetVisible = () => {
        const visible = units.map(isShown);
        units.forEach((element, index) => {
          const state = animations.get(element);
          state.shown = visible[index];
          state.tween.progress(state.shown ? 1 : 0).pause();
        });
      };
      restoreContent = resetVisible;
      const showFocused = event => animations.forEach((state, element) => {
        if (element.contains(event.target)) {
          state.shown = true;
          state.tween.progress(1).pause();
        }
      });
      document.addEventListener('focusin', showFocused);
      return () => {
        restoreContent = () => {};
        observer.disconnect();
        document.removeEventListener('focusin', showFocused);
      };
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) requestAnimationFrame(() => restoreContent());
    });
    if (!ScrollTrigger) return;
    let refreshFrame;
    const refresh = () => {
      cancelAnimationFrame(refreshFrame);
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    document.addEventListener('toggle', refresh, true);
    window.addEventListener('pageshow', refresh);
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
