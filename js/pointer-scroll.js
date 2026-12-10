// Decorative enhancements stay independent of navigation and page animations.
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const progress = document.createElement('div');
  progress.className = 'scroll-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.append(progress);
  const percentage = document.createElement('div');
  percentage.className = 'scroll-percentage';
  percentage.setAttribute('role', 'meter');
  percentage.setAttribute('aria-label', 'Page scroll progress');
  percentage.setAttribute('aria-valuemin', '0');
  percentage.setAttribute('aria-valuemax', '100');
  document.body.append(percentage);

  let scrollFrame = 0;
  function updateProgress() {
    scrollFrame = 0;
    const height = root.scrollHeight - root.clientHeight;
    const position = window.portfolioSmoother?.scrollTop() ?? window.scrollY;
    const fraction = height > 0 ? Math.max(0, Math.min(1, position / height)) : 0;
    progress.style.transform = `scaleX(${fraction})`;
    const value = String(Math.round(fraction * 100));
    if (percentage.getAttribute('aria-valuenow') !== value) {
      percentage.textContent = `${value}%`;
      percentage.setAttribute('aria-valuenow', value);
    }
  }
  function scheduleProgress() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress);
  }
  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  window.addEventListener('pageshow', scheduleProgress);
  document.addEventListener('portfolio:scroll', scheduleProgress);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(document.body);
  updateProgress();

  const cursor = document.createElement('div');
  cursor.className = 'portfolio-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  const dot = document.createElement('span');
  dot.className = 'portfolio-cursor-dot';
  const ring = document.createElement('span');
  ring.className = 'portfolio-cursor-ring';
  cursor.append(dot, ring);
  document.body.append(cursor);

  const nativeTargets = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), iframe, dialog[open], [disabled], [aria-disabled="true"]';
  const interactiveTargets = 'a[href], button, summary, label[for], [role="button"], .laptop-scene';
  function hideCursor() {
    root.classList.remove('has-custom-cursor');
    cursor.classList.remove('is-hovering', 'is-pressed');
  }
  function trackPointer(event) {
    if (!mouse.matches || reduced.matches || event.pointerType !== 'mouse'
        || event.target.closest(nativeTargets) || document.querySelector('dialog[open]')) {
      hideCursor();
      return;
    }
    // One shared position keeps the ring centered even during fast movement.
    cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    root.classList.add('has-custom-cursor');
    cursor.classList.toggle('is-hovering', !!event.target.closest(interactiveTargets));
  }
  document.addEventListener('pointermove', trackPointer, { passive: true });
  document.addEventListener('pointerover', trackPointer, { passive: true });
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse') hideCursor();
    else cursor.classList.add('is-pressed');
  }, { passive: true });
  document.addEventListener('pointerup', () => cursor.classList.remove('is-pressed'), { passive: true });
  document.documentElement.addEventListener('pointerleave', hideCursor);
  document.addEventListener('pointercancel', hideCursor);
  document.addEventListener('keydown', hideCursor);
  document.addEventListener('visibilitychange', hideCursor);
  window.addEventListener('blur', hideCursor);
  window.addEventListener('pagehide', hideCursor);
  reduced.addEventListener('change', hideCursor);
  mouse.addEventListener('change', hideCursor);
})();
