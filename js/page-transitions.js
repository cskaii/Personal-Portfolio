// Independent of the 3D scene and other page scripts, so loading cannot trap visitors.
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const started = performance.now();
  const pageNames = new Map([
    ['/', 'Home'], ['/experience', 'Work Experience'], ['/cca', 'CCA Experience'],
    ['/volunteering', 'Volunteering Experience'], ['/competitions', 'Competition Experience'],
    ['/awards', 'Awards & Certifications'], ['/contact', 'Contact'],
  ]);
  const pageLabel = pathname => `Loading ${pageNames.get(pathname.replace(/\/$/, '') || '/') || 'page'}`;
  let arriving = false;
  let transitionStarted = 0;
  try {
    const stored = JSON.parse(sessionStorage.getItem('portfolio-page-transition') || 'null');
    if (stored && Number.isFinite(stored.startedAt)) {
      const age = Date.now() - stored.startedAt;
      arriving = age >= 0 && age < 15000;
      if (arriving) transitionStarted = stored.startedAt;
    }
    sessionStorage.removeItem('portfolio-page-transition');
  } catch { /* Navigation also works with storage disabled. */ }
  root.classList.add('is-loading');
  if (arriving) root.classList.add('is-arriving');
  let sweepStarted = arriving ? transitionStarted : Date.now();
  let sweepAnimation;
  function syncSweep() {
    const sweep = document.querySelector('.site-loader-sweep');
    if (!sweep?.animate || reduced.matches) return;
    if (!sweepAnimation) sweepAnimation = sweep.animate([
      { transform: 'translateX(-110%)' }, { transform: 'translateX(330%)' },
    ], { duration: 1100, iterations: Infinity, easing: 'ease-in-out' });
    // Reset outgoing motion and resume incoming motion from the same wall-clock epoch.
    sweepAnimation.currentTime = Math.max(0, Date.now() - sweepStarted);
    sweepAnimation.play();
  }
  // Called immediately after the loader markup, before the remaining page is parsed.
  window.portfolioPrepareLoader = () => {
    const status = document.querySelector('.site-loader-status');
    if (status && arriving) status.textContent = pageLabel(location.pathname);
    root.classList.add('is-loader-ready');
    syncSweep();
  };
  let navigating = false;
  let navigationTimer;
  let navigationRecovery;
  let exitTimer;
  let prepared = false;
  const blockedContent = new Set();
  function blockContent() {
    document.querySelectorAll('header.site-header, main, footer.site-footer, .skip-link').forEach(element => {
      if (element.inert) return;
      element.inert = true;
      blockedContent.add(element);
    });
  }

  function reveal() {
    clearTimeout(exitTimer);
    // Keep the sweep alive while the overlay is fading, then stop it completely.
    root.classList.toggle('is-loader-exiting', !reduced.matches);
    blockedContent.forEach(element => { element.inert = false; });
    blockedContent.clear();
    root.classList.remove('is-loading', 'is-leaving', 'is-arriving');
    document.querySelector('.site-loader')?.setAttribute('aria-hidden', 'true');
    if (!reduced.matches) exitTimer = setTimeout(() => {
      root.classList.remove('is-loader-exiting');
      sweepAnimation?.pause();
    }, 450);
    else sweepAnimation?.pause();
  }
  // Never wait indefinitely for a model, image, font, or third-party resource.
  const fallback = setTimeout(reveal, 5000);

  function ready() {
    if (prepared) return;
    prepared = true;
    window.portfolioPrepareLoader();
    if (root.classList.contains('is-loading')) blockContent();
    // One budget includes the outgoing cover, navigation, and incoming hold.
    const minimum = reduced.matches ? 0 : arriving ? 1700 : 2000;
    const elapsed = arriving ? Date.now() - transitionStarted : performance.now() - started;
    setTimeout(() => {
      if (!navigating) reveal();
      clearTimeout(fallback);
    }, Math.max(0, minimum - elapsed));
  }
  // A parser-tail call runs before deferred/module execution and DOMContentLoaded.
  window.portfolioPageParsed = ready;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();

  const routes = new Set(pageNames.keys());
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !routes.has(url.pathname.replace(/\/$/, '') || '/')) return;
    const samePage = (url.pathname.replace(/\/$/, '') || '/') === (location.pathname.replace(/\/$/, '') || '/')
      && url.search === location.search;
    if (samePage) {
      if (!url.hash) {
        event.preventDefault();
        if (window.portfolioSmoother) window.portfolioSmoother.scrollTo(0, true);
        else window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
      }
      return;
    }
    if (reduced.matches) return;
    event.preventDefault();
    if (navigating) return;
    navigating = true;
    blockContent();
    transitionStarted = Date.now();
    sweepStarted = transitionStarted;
    clearTimeout(fallback);
    clearTimeout(exitTimer);
    root.classList.remove('is-loader-exiting');
    root.classList.remove('is-loading', 'is-arriving');
    root.classList.add('is-leaving');
    syncSweep();
    const loader = document.querySelector('.site-loader');
    loader?.setAttribute('aria-hidden', 'false');
    const status = loader?.querySelector('.site-loader-status');
    if (status) status.textContent = pageLabel(url.pathname);
    navigationTimer = setTimeout(() => {
      try { sessionStorage.setItem('portfolio-page-transition', JSON.stringify({ startedAt: transitionStarted })); } catch {}
      // If the browser cancels navigation, the old document must remain usable.
      clearTimeout(navigationRecovery);
      navigationRecovery = setTimeout(() => {
        navigating = false;
        try { sessionStorage.removeItem('portfolio-page-transition'); } catch {}
        reveal();
      }, 8000);
      location.assign(url.href);
    }, 500);
  });

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    clearTimeout(navigationTimer);
    clearTimeout(navigationRecovery);
    navigating = false;
    reveal();
  });
})();
