/* GSAP sliding cover: the same reveal on first visits and internal navigation. */
(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  let overlay;
  let tween;
  let navigating = false;
  let safetyTimer;
  let finishNavigation;

  function reset() {
    clearTimeout(safetyTimer);
    tween?.kill();
    tween = null;
    overlay?.remove();
    overlay = null;
    navigating = false;
    finishNavigation = null;
    root.classList.remove('page-entering');
  }

  // Start before the first paint to avoid a flash of uncovered content.
  // No image-loading wait: deferred GSAP is ready at DOMContentLoaded.
  if (!motion.matches) {
    root.classList.add('page-entering');
    safetyTimer = setTimeout(reset, 900);
  }

  function buildOverlay() {
    overlay = document.createElement('div');
    overlay.className = 'page-transition';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.append(overlay);
    return overlay;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const gsap = window.gsap;
    if (motion.matches || !gsap || !root.classList.contains('page-entering')) {
      reset();
      return;
    }
    try {
      clearTimeout(safetyTimer);
      safetyTimer = setTimeout(reset, 500);
      const panel = buildOverlay();
      gsap.set(panel, { yPercent: 0 });
      root.classList.remove('page-entering');
      tween = gsap.to(panel, {
        yPercent: -100, duration: 0.32, ease: 'power2.inOut', onComplete: reset
      });
    } catch { reset(); }
  }, { once: true });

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
    reset();
    navigating = true;
    let committed = false;
    const go = () => {
      if (committed) return;
      committed = true;
      clearTimeout(safetyTimer);
      try { location.assign(destination.href); }
      catch { reset(); }
    };
    finishNavigation = go;
    // Preserve navigation if the animation is interrupted or fails to finish.
    safetyTimer = setTimeout(go, 500);
    try {
      const panel = buildOverlay();
      window.gsap.set(panel, { yPercent: 100 });
      tween = window.gsap.to(panel, {
        yPercent: 0, duration: 0.28, ease: 'power2.inOut', onComplete: go
      });
    } catch { go(); }
  });

  // Clear a cover retained by the browser's back/forward cache.
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  motion.addEventListener('change', () => {
    if (motion.matches) {
      finishNavigation?.();
      reset();
    }
  });
})();
