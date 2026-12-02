/* Pixel transition inspired by Ilja van Eck's demo; no animation libraries needed. */
(() => {
  const key = 'portfolio-page-transition';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let overlay;
  let navigating = false;
  let safetyTimer;

  function reset() {
    clearTimeout(safetyTimer);
    overlay?.remove();
    overlay = null;
    navigating = false;
    document.documentElement.classList.remove('pixel-arrival');
  }

  function readArrival() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      return saved && saved.path === location.pathname + location.search &&
        Date.now() - saved.time < 10000 && Date.now() >= saved.time;
    } catch { return false; }
  }

  const arriving = readArrival() && !motion.matches;
  if (arriving) {
    document.documentElement.classList.add('pixel-arrival');
    // Always reveal the content even if initialization fails.
    safetyTimer = setTimeout(reset, 1200);
  }

  function buildOverlay(covered) {
    overlay = document.createElement('div');
    overlay.className = 'pixel-transition';
    overlay.setAttribute('aria-hidden', 'true');
    const columns = Math.max(6, Math.min(16, Math.ceil(innerWidth / 100)));
    const rows = Math.ceil(innerHeight / (innerWidth / columns));
    overlay.style.gridTemplateColumns = `repeat(${columns}, 1fr)`;
    overlay.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    for (let i = 0; i < columns * rows; i++) {
      const tile = document.createElement('span');
      tile.style.opacity = covered ? '1' : '0';
      overlay.append(tile);
    }
    document.body.append(overlay);
    return [...overlay.children];
  }

  function animateTiles(tiles, reveal) {
    return Promise.all(tiles.map(tile => {
      const animation = tile.animate(
        [{ opacity: reveal ? 1 : 0 }, { opacity: reveal ? 0 : 1 }],
        { duration: 110, delay: Math.random() * 170, easing: 'steps(1, end)', fill: 'forwards' }
      );
      return animation.finished.catch(() => {});
    }));
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!arriving || motion.matches || !Element.prototype.animate) { reset(); return; }
    try {
      const tiles = buildOverlay(true);
      document.documentElement.classList.remove('pixel-arrival');
      await animateTiles(tiles, true);
    } finally { reset(); }
  }, { once: true });

  document.addEventListener('click', async event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || motion.matches || !Element.prototype.animate) return;
    const link = event.target.closest('a[href]');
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
    // Navigation still completes if an animation fails or stalls.
    const go = () => {
      try {
        sessionStorage.setItem(key, JSON.stringify({
          path: destination.pathname + destination.search, time: Date.now()
        }));
      } catch { /* Navigation also works when storage is unavailable. */ }
      location.assign(destination.href);
    };
    safetyTimer = setTimeout(go, 500);
    try { await animateTiles(buildOverlay(false), false); }
    finally { clearTimeout(safetyTimer); go(); }
  });

  // A cached page must never return with its outgoing cover still visible.
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  motion.addEventListener('change', () => { if (!navigating) reset(); });
})();
