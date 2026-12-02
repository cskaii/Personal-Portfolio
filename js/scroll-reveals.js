/* Scroll reveals using locally bundled GSAP and ScrollTrigger. */
(() => {
  let initialized = false;
  const revealed = new WeakSet();

  function initialize(event) {
    if (initialized || document.readyState === 'loading' || !window.gsap || !window.ScrollTrigger) return;
    if (event?.type !== 'portfolio:page-covered' &&
        (document.documentElement?.classList.contains('page-entering') ||
        document.querySelector('body > .page-transition'))) return;
    initialized = true;
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);

    const media = gsap.matchMedia();
    media.add({
      animate: '(prefers-reduced-motion: no-preference)',
      wide: '(min-width: 761px)'
    }, context => {
      if (!context.conditions.animate) return;
      // Certificate cards and competition stories fade as a unit, without moving pictures.
      // Wait for the page cover, then reveal visible text and prepare upcoming text.
      const targets = [...document.querySelectorAll(
        'main .section-heading, main .story-heading, main .experience-date, ' +
        'main .experience-detail > h2, main .experience-detail > p, main .work-story, ' +
        'main .competition-story, main .proof-card, main .award-row, main .learning-note, ' +
        'main .contact-page-details, main .contact-form-panel > h2, ' +
        'main .story-copy > p, main .story-challenges > article, main .education-list > li, ' +
        'main .interest-list > article, main .skill-panel, main .form-field, ' +
        'main .cca-activity, main .experience-detail > ul'
      )].filter(element => !revealed.has(element) && element.getBoundingClientRect().top >= 0);

      const projectGroups = [...document.querySelectorAll('main .projects-grid')]
        .flatMap(grid => {
          const text = [...grid.querySelectorAll('.project-card > div:last-child')]
            .filter(element => !revealed.has(element) && element.getBoundingClientRect().top >= 0);
          // Side-by-side text reveals together. Stacked cards reveal separately.
          return context.conditions.wide
            ? (text.length ? [{ trigger: text[0], text }] : [])
            : text.map(element => ({ trigger: element, text: [element] }));
        });
      const allTargets = [...targets, ...projectGroups.flatMap(group => group.text)];
      const containsMedia = element => element.matches('.competition-story, .proof-card');
      // Prepare content behind the cover, before any of it becomes visible.
      gsap.set(allTargets.filter(element => !containsMedia(element)), { opacity: 0, y: 18 });
      gsap.set(allTargets.filter(containsMedia), { opacity: 0 });

      const queued = new Set();
      context.add('reveal', (elements, stagger = 0.06) => {
        const pending = elements.filter(element => !revealed.has(element));
        if (!pending.length) return;
        if (document.querySelector('body > .page-transition')) {
          pending.forEach(element => queued.add(element));
          return;
        }
        pending.forEach(element => revealed.add(element));
        const settings = {
          opacity: 1, duration: 0.6,
          // A fast jump must not queue seconds of stagger before visible text appears.
          stagger: stagger === 0 ? 0 : { amount: Math.min(0.18, (pending.length - 1) * stagger) },
          ease: 'power2.out', clearProps: 'opacity,transform', overwrite: 'auto'
        };
        const text = pending.filter(element => !containsMedia(element));
        const media = pending.filter(containsMedia);
        if (text.length) gsap.to(text, { ...settings, y: 0 });
        if (media.length) gsap.to(media, settings);
      });
      const startQueued = () => {
        context.reveal([...queued], 0);
        queued.clear();
      };
      window.addEventListener('portfolio:page-ready', startQueued);

      ScrollTrigger.batch(targets, {
        start: 'top 88%', once: true, interval: 0.06,
        onEnter: elements => context.reveal(elements)
      });
      projectGroups.forEach(({ trigger, text }) => ScrollTrigger.create({
        trigger, start: 'top 88%', once: true,
        onEnter: () => context.reveal(text, 0)
      }));

      const showFocused = event => {
        const focused = allTargets.filter(element => element.contains(event.target));
        if (!focused.length) return;
        focused.forEach(element => revealed.add(element));
        gsap.killTweensOf(focused);
        gsap.set(focused, { clearProps: 'opacity,transform' });
      };
      document.addEventListener('focusin', showFocused);
      return () => {
        document.removeEventListener('focusin', showFocused);
        window.removeEventListener('portfolio:page-ready', startQueued);
      };
    });

    // Opening details, loading fonts, and restoring history can change page geometry.
    let refreshFrame;
    const refresh = () => {
      cancelAnimationFrame(refreshFrame);
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    document.addEventListener('toggle', refresh, true);
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(refresh);
      const main = document.querySelector('main');
      if (main) observer.observe(main);
    }
    document.fonts?.ready.then(refresh);
  }

  document.addEventListener('DOMContentLoaded', initialize, { once: true });
  document.querySelector('#gsap-library')?.addEventListener('load', initialize, { once: true });
  document.querySelector('#scrolltrigger-library')?.addEventListener('load', initialize, { once: true });
  window.addEventListener?.('portfolio:page-ready', initialize);
  window.addEventListener?.('portfolio:page-covered', initialize);
  initialize();
})();
