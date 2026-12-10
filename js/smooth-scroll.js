// Create ScrollSmoother before the page's reveal ScrollTriggers.
(() => {
  const { gsap, ScrollTrigger, ScrollSmoother } = window;
  if (!gsap || !ScrollTrigger || !ScrollSmoother) return;
  const main = document.querySelector('main');
  const footer = document.querySelector('.site-footer');
  const header = document.querySelector('.site-header');
  if (!main || !footer || !header) return;

  gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
  const root = document.documentElement;
  const wrapper = document.createElement('div');
  const content = document.createElement('div');
  wrapper.id = 'smooth-wrapper';
  content.id = 'smooth-content';
  main.before(wrapper);
  wrapper.append(content);
  content.append(main, footer);

  gsap.matchMedia().add('(min-width: 961px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    const y = window.scrollY;
    let headerHeight;
    const sizeHeader = () => {
      const height = header.offsetHeight;
      if (height === headerHeight) return;
      headerHeight = height;
      root.style.setProperty('--smooth-header-height', `${height}px`);
    };
    sizeHeader();
    root.classList.add('has-smooth-scroll');
    const smoother = ScrollSmoother.create({
      wrapper, content, smooth: .45, smoothTouch: false, effects: false,
      onUpdate: () => document.dispatchEvent(new Event('portfolio:scroll')),
    });
    window.portfolioSmoother = smoother;
    smoother.scrollTop(y);
    const observer = window.ResizeObserver ? new ResizeObserver(sizeHeader) : null;
    observer?.observe(header);

    // Keep the image viewer's own zoom/pan scroll independent of page scrolling.
    const syncDialog = () => {
      const paused = document.body.classList.contains('viewer-open');
      if (smoother.paused() !== paused) smoother.paused(paused);
    };
    const dialogObserver = new MutationObserver(syncDialog);
    dialogObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    syncDialog();

    const scrollToHash = (hash, animate) => {
      let target;
      try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return; }
      if (target) smoother.scrollTo(target, animate, `top ${header.offsetHeight + 20}px`);
    };
    const followAnchor = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href]');
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
      let target;
      try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch { return; }
      if (!target) return;
      event.preventDefault();
      if (location.hash !== url.hash) history.pushState(null, '', url.hash);
      scrollToHash(url.hash, true);
      // Preserve native skip-link keyboard focus behavior.
      if (link.classList.contains('skip-link')) {
        if (!target.hasAttribute('tabindex')) {
          target.setAttribute('tabindex', '-1');
          target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
        }
        target.focus({ preventScroll: true });
      }
    };
    const followHash = () => scrollToHash(location.hash, false);
    const refresh = () => ScrollTrigger.refresh();
    document.addEventListener('click', followAnchor);
    window.addEventListener('hashchange', followHash);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('load', refresh, { once: true });

    return () => {
      const position = smoother.scrollTop();
      observer?.disconnect();
      dialogObserver.disconnect();
      document.removeEventListener('click', followAnchor);
      window.removeEventListener('hashchange', followHash);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('load', refresh);
      smoother.kill();
      window.portfolioSmoother = null;
      root.classList.remove('has-smooth-scroll');
      root.style.removeProperty('--smooth-header-height');
      window.scrollTo({ top: position, behavior: 'instant' });
      document.dispatchEvent(new Event('portfolio:scroll'));
    };
  });
})();
