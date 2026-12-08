// Independent of the 3D scene and other page scripts, so loading cannot trap visitors.
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const started = performance.now();
  let arriving = false;
  try {
    arriving = sessionStorage.getItem('portfolio-page-transition') === '1';
    sessionStorage.removeItem('portfolio-page-transition');
  } catch { /* Navigation also works with storage disabled. */ }
  root.classList.add('is-loading');
  if (arriving) root.classList.add('is-arriving');
  let navigating = false;
  let navigationTimer;

  function reveal() {
    root.classList.remove('is-loading', 'is-leaving', 'is-arriving');
    document.querySelector('.site-loader')?.setAttribute('aria-hidden', 'true');
  }
  // Never wait indefinitely for a model, image, font, or third-party resource.
  const fallback = setTimeout(reveal, 5000);

  function ready() {
    const minimum = reduced.matches ? 0 : arriving ? 1200 : 2000;
    setTimeout(() => {
      if (!navigating) reveal();
      clearTimeout(fallback);
    }, Math.max(0, minimum - (performance.now() - started)));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();

  const routes = new Set(['/', '/experience', '/cca', '/volunteering', '/competitions', '/awards', '/contact']);
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !routes.has(url.pathname.replace(/\/$/, '') || '/')) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    if (reduced.matches) return;
    event.preventDefault();
    if (navigating) return;
    navigating = true;
    clearTimeout(fallback);
    root.classList.remove('is-loading', 'is-arriving');
    root.classList.add('is-leaving');
    const loader = document.querySelector('.site-loader');
    loader?.setAttribute('aria-hidden', 'false');
    const status = loader?.querySelector('.site-loader-status');
    if (status) status.textContent = 'Opening page';
    navigationTimer = setTimeout(() => {
      try { sessionStorage.setItem('portfolio-page-transition', '1'); } catch {}
      location.assign(url.href);
    }, 500);
  });

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    clearTimeout(navigationTimer);
    navigating = false;
    reveal();
  });
})();
