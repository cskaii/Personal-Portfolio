// Keep the original timeline markers and animate only the blue light on the rail.
for (const timeline of document.querySelectorAll('.experience-timeline')) {
  const details = [...timeline.querySelectorAll('.experience-detail')];
  if (!details.length) continue;
  const flow = document.createElement('span');
  flow.className = 'timeline-flow';
  flow.setAttribute('aria-hidden', 'true');
  timeline.append(flow);
  let visible = false;
  let previousHeight;

  function resize() {
    const first = details[0];
    const last = details.at(-1);
    const height = last.offsetTop + last.offsetHeight - first.offsetTop;
    flow.style.left = `${first.offsetLeft - 8}px`;
    flow.style.top = `${first.offsetTop}px`;
    flow.style.height = `${height}px`;
    flow.style.setProperty('--timeline-distance', `${height}px`);
    flow.style.setProperty('--timeline-duration', `${Math.max(5, Math.min(14, height / 120))}s`);
    // A resized rail should start a fresh pass from its new bottom edge.
    if (previousHeight !== undefined && height !== previousHeight) {
      for (const animation of flow.getAnimations({ subtree: true })) {
        animation.currentTime = 0;
      }
    }
    previousHeight = height;
  }

  function updateMotion() {
    flow.classList.toggle('is-running', visible && !document.hidden);
  }

  new ResizeObserver(resize).observe(timeline);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    updateMotion();
  }).observe(timeline);
  document.addEventListener('visibilitychange', updateMotion);
  resize();
}
