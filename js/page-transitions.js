/* GSAP sliding cover: the same reveal on first visits and internal navigation. */
(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const slideDuration = 0.6;
  const navigationKey = 'portfolio-slide-navigation';
  let internalArrival = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(navigationKey));
    sessionStorage.removeItem(navigationKey);
    internalArrival = Boolean(saved && saved.path === location.pathname + location.search &&
      Date.now() - saved.time >= 0 && Date.now() - saved.time < 10000);
  } catch { /* Use the full entrance when storage is unavailable. */ }
  let overlay;
  let tween;
  let navigating = false;
  let safetyTimer;
  let finishNavigation;
  const animatedStyles = new Map();

  function rememberStyles(elements) {
    elements.forEach(element => {
      if (!animatedStyles.has(element)) animatedStyles.set(element, element.getAttribute('style'));
    });
  }

  function reset() {
    clearTimeout(safetyTimer);
    tween?.kill();
    tween = null;
    animatedStyles.forEach((style, element) => {
      if (style === null) element.removeAttribute('style');
      else element.setAttribute('style', style);
    });
    animatedStyles.clear();
    overlay?.remove();
    overlay = null;
    navigating = false;
    finishNavigation = null;
    root.classList.remove('page-entering');
    window.dispatchEvent?.(new Event('portfolio:page-ready'));
  }

  // Each HTML head supplies the cover before any external assets load.
  // Do not add it back if its early fail-safe already revealed the page.

  function buildOverlay() {
    overlay = document.createElement('div');
    overlay.className = 'page-transition';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.append(overlay);
    return overlay;
  }

  let entryStarted = false;
  function enterPage() {
    if (entryStarted || document.readyState === 'loading') return;
    const gsap = window.gsap;
    if (!gsap && !motion.matches) return;
    entryStarted = true;
    if (motion.matches || !gsap || !root.classList.contains('page-entering')) {
      reset();
      return;
    }
    try {
      clearTimeout(safetyTimer);
      safetyTimer = setTimeout(reset, 2000);
      const panel = buildOverlay();
      gsap.set(panel, { x: 0, y: 0, yPercent: internalArrival ? 0 : 100 });
      const intro = document.querySelector('main .hero-copy, main .experience-hero > .container');
      // Animate complete text blocks, preserving natural reading order and link semantics.
      const text = intro ? [...intro.children].filter(element =>
        element.matches('h1, p, .hero-actions')
      ) : [];
      rememberStyles(text);
      if (internalArrival) gsap.set(text, { opacity: 0 });
      root.classList.remove('page-entering');
      tween = gsap.timeline({ onComplete: reset });
      // Refreshes and direct visits include the same cover phase as link navigation.
      const revealAt = internalArrival ? 0 : slideDuration + 0.05;
      if (!internalArrival) {
        tween.to(panel, { yPercent: 0, duration: slideDuration, ease: 'power3.inOut' }, 0.05);
        tween.set(text, { opacity: 0 }, revealAt);
      }
      tween.call(() => window.dispatchEvent(new Event('portfolio:page-covered')), [], revealAt);
      tween.to(panel, {
        yPercent: -100, duration: slideDuration, ease: 'power3.inOut'
      }, revealAt);
      if (text.length) {
        tween.to(text, {
          opacity: 1, duration: 0.45,
          stagger: 0.04, ease: 'power2.out'
        }, revealAt + 0.2);
      }
    } catch { reset(); }
  }
  document.addEventListener('DOMContentLoaded', enterPage, { once: true });
  document.querySelector('#gsap-library')?.addEventListener('load', enterPage, { once: true });
  document.querySelector('#gsap-library')?.addEventListener('error', reset, { once: true });
  if (document.readyState !== 'loading') enterPage();

  const prefetched = new Set();
  function warmLink(link) {
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/\.html$/i.test(url.pathname) ||
        url.pathname === location.pathname || prefetched.has(url.pathname + url.search)) return;
    if (navigator.connection?.saveData) return;
    prefetched.add(url.pathname + url.search);
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = url.origin + url.pathname + url.search;
    document.head.append(hint);
  }
  document.addEventListener('pointerover', event => warmLink(event.target.closest?.('a[href]')), { passive: true });
  document.addEventListener('focusin', event => warmLink(event.target.closest?.('a[href]')));
  document.addEventListener('touchstart', event => warmLink(event.target.closest?.('a[href]')), { passive: true });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || motion.matches || !window.gsap) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') ||
        (link.target && link.target.toLowerCase() !== '_self')) return;
    const destination = new URL(link.href, location.href);
    if (destination.origin !== location.origin ||
        !/\.html$/i.test(destination.pathname) ||
        (destination.pathname === location.pathname && destination.search === location.search)) return;

    event.preventDefault();
    if (navigating) return;
    warmLink(link);
    reset();
    navigating = true;
    let committed = false;
    const go = () => {
      if (committed) return;
      committed = true;
      clearTimeout(safetyTimer);
      try {
        sessionStorage.setItem(navigationKey, JSON.stringify({
          path: destination.pathname + destination.search, time: Date.now()
        }));
      } catch { /* Storage restrictions must never prevent navigation. */ }
      try { location.assign(destination.href); }
      catch { reset(); }
    };
    finishNavigation = go;
    // Preserve navigation if the animation is interrupted or fails to finish.
    safetyTimer = setTimeout(go, 1200);
    try {
      const panel = buildOverlay();
      window.gsap.set(panel, { x: 0, y: 0, yPercent: 100 });
      tween = window.gsap.timeline({ onComplete: go });
      // Keep the current page opaque until the cover completely conceals it.
      tween.to(panel, { yPercent: 0, duration: slideDuration, ease: 'power3.inOut' }, 0.05);
    } catch { go(); }
  });

  // Cached history restores do not rerun scripts or DOMContentLoaded.
  // Replay the full entrance with the same timing as refreshes and link navigation.
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    reset();
    internalArrival = false;
    entryStarted = false;
    if (motion.matches || !window.gsap) return;
    root.classList.add('page-entering');
    enterPage();
  });
  motion.addEventListener('change', () => {
    if (motion.matches) {
      finishNavigation?.();
      reset();
    }
  });
})();
