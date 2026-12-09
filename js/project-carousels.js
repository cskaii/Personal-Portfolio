// Each original image link remains usable without JavaScript and opens in the image viewer.
for (const carousel of document.querySelectorAll('.project-carousel')) {
  const track = carousel.querySelector('.project-carousel-track');
  const slides = [...track.querySelectorAll('a')];
  if (!slides.length) continue;
  const controls = carousel.querySelector('.project-carousel-controls');
  const previous = controls.querySelector('[data-direction="previous"]');
  const next = controls.querySelector('[data-direction="next"]');
  const counter = controls.querySelector('output');
  let index = 0;
  let pointer = null;
  let suppressClickUntil = 0;
  let renderedIndex = 0;
  let requestId = 0;
  let animations = [];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  async function show(nextIndex, { focus = false, animate = true } = {}) {
    index = (nextIndex + slides.length) % slides.length;
    const selected = index;
    const request = ++requestId;
    const image = slides[selected].querySelector('img');
    // Hidden lazy images may never fetch, so decode() alone can wait indefinitely.
    // Start fetching the selected image before waiting for the crossfade.
    if (image) image.loading = 'eager';
    // Keep the current screenshot visible until the next one can be painted.
    if (animate && image?.decode && !image.complete) {
      let timeout;
      try {
        await Promise.race([
          image.decode(),
          new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Image loading timed out')), 8000); }),
        ]);
      } catch {
        if (request !== requestId) return;
        counter.textContent = `${renderedIndex + 1} / ${slides.length} — image unavailable`;
        return;
      } finally {
        clearTimeout(timeout);
      }
    }
    if (request !== requestId) return;
    animations.forEach(animation => animation.cancel());
    animations = [];
    const outgoing = slides[renderedIndex];
    const incoming = slides[selected];
    const fade = animate && !reduced.matches && outgoing !== incoming && !!incoming.animate;
    slides.forEach((slide, position) => {
      slide.hidden = position !== selected && !(fade && slide === outgoing);
      slide.inert = position !== selected;
      slide.setAttribute('aria-hidden', String(position !== selected));
      slide.style.zIndex = position === selected ? '1' : '0';
      slide.setAttribute('aria-label', `${carousel.dataset.project}: image ${position + 1} of ${slides.length}. Open full image`);
    });
    renderedIndex = selected;
    counter.textContent = `${selected + 1} / ${slides.length}`;
    if (fade) {
      const options = { duration: 220, easing: 'ease-out' };
      const fadeOut = outgoing.animate([{ opacity: 1 }, { opacity: 0 }], options);
      const fadeIn = incoming.animate([{ opacity: 0 }, { opacity: 1 }], options);
      animations = [fadeOut, fadeIn];
      fadeIn.onfinish = () => {
        if (request !== requestId) return;
        outgoing.hidden = true;
        animations = [];
      };
    }
    if (focus) incoming.focus();
  }
  previous.disabled = next.disabled = slides.length < 2;
  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  track.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || slides.length < 2) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const keepFocus = slides.includes(document.activeElement);
    show(event.key === 'Home' ? 0 : event.key === 'End' ? slides.length - 1 : index + (event.key === 'ArrowRight' ? 1 : -1), { focus: keepFocus });
  });
  track.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || slides.length < 2) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }, { passive: true });
  track.addEventListener('pointerup', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    suppressClickUntil = performance.now() + 400;
    show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
  track.addEventListener('pointercancel', () => { pointer = null; });
  track.addEventListener('click', event => {
    if (performance.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  controls.hidden = false;
  show(0, { animate: false });
  carousel.classList.add('is-carousel-ready');
}
