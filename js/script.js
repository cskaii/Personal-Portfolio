document.documentElement.classList.add('js');
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');
const dropdowns = [...document.querySelectorAll('.nav-dropdown')];
function setMenuOpen(open) {
  if (!open && navigation.contains(document.activeElement)
      && window.matchMedia('(max-width: 960px)').matches) menuButton.focus();
  menuButton.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('is-open', open);
  if (!open) closeDropdowns();
}
function setDropdownOpen(dropdown, open) {
  dropdown.querySelector('.dropdown-toggle').setAttribute('aria-expanded', String(open));
  dropdown.querySelector('.dropdown-menu').hidden = !open;
}
function closeDropdowns(except) {
  dropdowns.forEach(dropdown => { if (dropdown !== except) setDropdownOpen(dropdown, false); });
}
menuButton.addEventListener('click', () => setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true'));
dropdowns.forEach(dropdown => {
  const button = dropdown.querySelector('.dropdown-toggle');
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    closeDropdowns(dropdown);
    setDropdownOpen(dropdown, open);
  });
  dropdown.addEventListener('focusout', event => {
    if (!dropdown.contains(event.relatedTarget)) setDropdownOpen(dropdown, false);
  });
  button.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    closeDropdowns(dropdown);
    setDropdownOpen(dropdown, true);
    const links = dropdown.querySelectorAll('.dropdown-menu a');
    (event.key === 'ArrowDown' ? links[0] : links[links.length - 1]).focus();
  });
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
document.addEventListener('click', event => {
  if (!event.target.closest('.nav-dropdown')) closeDropdowns();
  if (!event.target.closest('.nav-wrap')) setMenuOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('#image-viewer')?.open) return;
  const open = dropdowns.find(dropdown => dropdown.querySelector('.dropdown-toggle').getAttribute('aria-expanded') === 'true');
  if (open) {
    setDropdownOpen(open, false);
    open.querySelector('.dropdown-toggle').focus();
  } else if (menuButton.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    menuButton.focus();
  }
});
window.matchMedia('(min-width: 961px)').addEventListener('change', () => setMenuOpen(false));
if (['experience', 'competitions', 'volunteering', 'cca'].includes(document.body.dataset.page)) {
  const button = document.querySelector('[data-page="experience"].dropdown-toggle');
  button.classList.add('active');
  const currentPage = document.body.dataset.page;
  document.querySelectorAll('#experience-menu a').forEach(link => {
    const slug = new URL(link.href, location.href).pathname.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '');
    if (slug === currentPage) link.setAttribute('aria-current', 'page');
  });
} else if (document.body.dataset.page === 'awards') {
  const link = document.querySelector('[data-page-link="awards"]');
  link.classList.add('active');
  link.setAttribute('aria-current', 'page');
} else if (document.body.dataset.page === 'contact') {
  const link = document.querySelector('[data-page-link="contact"]');
  link.classList.add('active');
  link.setAttribute('aria-current', 'page');
} else {
  const link = navigation.querySelector('[data-section="top"]');
  link.classList.add('active');
  link.setAttribute('aria-current', 'page');
}

document.querySelectorAll('img[src*="Pictures/"], img[src*="Certification and Competition/"]').forEach((image) => {
  const showFallback = () => {
    if (!image.isConnected) return;
    const fallback = document.createElement('div');
    fallback.className = 'image-fallback';
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', `${image.alt} image unavailable`);
    fallback.textContent = 'Image unavailable';
    image.replaceWith(fallback);
  };
  image.addEventListener('error', showFallback, { once: true });
  if (image.complete && image.naturalWidth === 0) showFallback();
});

const viewer = document.querySelector('#image-viewer');
const viewerImage = viewer.querySelector('img');
const viewerCaption = viewer.querySelector('.viewer-caption');
const viewerClose = viewer.querySelector('.viewer-close');
const viewerStage = viewer.querySelector('.viewer-stage');
const viewerOriginal = viewer.querySelector('.viewer-original');
const zoomIn = viewer.querySelector('.viewer-zoom-in');
const zoomOut = viewer.querySelector('.viewer-zoom-out');
const zoomFit = viewer.querySelector('.viewer-fit');
const zoomLevel = viewer.querySelector('.viewer-zoom-level');
let imageZoom = 1;
let lastFocusedElement = null;

function renderViewerImage() {
  if (!viewer.open || !viewerImage.naturalWidth) return;
  const fitWidth = Math.min(
    Math.max(1, viewerStage.clientWidth - 16),
    Math.max(1, viewerStage.clientHeight - 16) * viewerImage.naturalWidth / viewerImage.naturalHeight,
    viewerImage.naturalWidth
  );
  viewerImage.style.width = `${fitWidth * imageZoom}px`;
}

function setImageZoom(nextZoom) {
  const previousZoom = imageZoom;
  imageZoom = Math.max(1, Math.min(4, nextZoom));
  renderViewerImage();
  zoomLevel.value = `${Math.round(imageZoom * 100)}%`;
  zoomOut.disabled = imageZoom === 1;
  zoomIn.disabled = imageZoom === 4;
  if (imageZoom === 1) {
    viewerStage.scrollLeft = 0;
    viewerStage.scrollTop = 0;
  } else {
    const ratio = imageZoom / previousZoom;
    viewerStage.scrollLeft = (viewerStage.scrollLeft + viewerStage.clientWidth / 2) * ratio - viewerStage.clientWidth / 2;
    viewerStage.scrollTop = (viewerStage.scrollTop + viewerStage.clientHeight / 2) * ratio - viewerStage.clientHeight / 2;
  }
}

zoomIn.addEventListener('click', () => setImageZoom(imageZoom + .5));
zoomOut.addEventListener('click', () => setImageZoom(imageZoom - .5));
zoomFit.addEventListener('click', () => setImageZoom(1));
viewerImage.addEventListener('load', renderViewerImage);
viewerImage.addEventListener('error', () => {
  if (viewer.open) viewerCaption.textContent = 'This image could not load. Try opening the original.';
});
window.addEventListener('resize', renderViewerImage);
viewer.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (['+', '=', '-', '0'].includes(event.key)) {
    event.preventDefault();
    setImageZoom(event.key === '0' ? 1 : imageZoom + (event.key === '-' ? -.5 : .5));
  }
});

document.querySelectorAll('a[href*="Pictures/"], a[href*="Certification and Competition/"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const image = link.querySelector('img');
    if (!image || typeof viewer.showModal !== 'function' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    lastFocusedElement = document.activeElement;
    viewerImage.style.removeProperty('width');
    viewerOriginal.href = link.getAttribute('href');
    viewerImage.src = link.getAttribute('href');
    viewerImage.alt = image.alt;
    viewerCaption.textContent = image.alt;
    viewer.showModal();
    setImageZoom(1);
    document.body.classList.add('viewer-open');
    viewerClose.focus();
  });
});

function cleanupViewer() {
  // A queued close event from an older image must not reset a newly opened viewer.
  if (viewer.open) return;
  document.body.classList.remove('viewer-open');
  viewerImage.removeAttribute('src');
  const focusTarget = lastFocusedElement;
  lastFocusedElement = null;
  focusTarget?.focus({ preventScroll: true });
}
function closeViewer() {
  viewer.close();
  // Native close events are queued; release ScrollSmoother's lock immediately.
  cleanupViewer();
}
viewerClose.addEventListener('click', closeViewer);
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) closeViewer();
});
viewer.addEventListener('cancel', event => {
  event.preventDefault();
  closeViewer();
});
viewer.addEventListener('close', cleanupViewer);

document.querySelector('#year').textContent = new Date().getFullYear();

// Canvas coordinates match the 2172px panorama cropped 205px from the top.
function animateMarinaBay(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const stars = Array.from({ length: 96 }, () => [Math.random() * canvas.width, Math.random() * 70]);
  const reflections = Array.from({ length: 230 }, () => [
    Math.random() * canvas.width, 329 + Math.random() * 84, 2 + Math.random() * 15
  ]);

  function line(x, y, endX, endY, color, width) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function flyer(time) {
    ctx.save();
    ctx.translate(1660, 155);
    for (const foot of [-30, 30]) {
      line(0, 0, foot, 110, '#307dd2', 6);
      line(0, 0, foot, 110, '#b8edff', 2);
    }
    for (const radius of [91, 95]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.strokeStyle = radius === 95 ? '#caf6ff' : '#339dff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const angle = tau * (i / 28 + time / 150);
      const x = Math.round(95 * Math.cos(angle));
      const y = Math.round(95 * Math.sin(angle));
      line(0, 0, x, y, '#56aaffaa', 1);
      ctx.fillStyle = '#2374cc';
      ctx.fillRect(x - 6, y - 5, 13, 10);
      ctx.fillStyle = '#ccf6ff';
      ctx.fillRect(x - 5, y - 4, 11, 7);
      ctx.fillStyle = '#21528d';
      ctx.fillRect(x - 4, y - 2, 4, 4);
      ctx.fillRect(x + 1, y - 2, 4, 4);
    }
    ctx.fillStyle = '#e0f9ff';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  function train(time) {
    ctx.save();
    ctx.translate(1722, 273);
    ctx.rotate(-0.03);
    ctx.beginPath();
    ctx.rect(0, -35, 390, 36);
    ctx.clip();
    const start = Math.round(284 + time * 32) % 740 - 190;
    for (let i = 0; i < 3; i++) {
      const x = start + i * 62;
      ctx.fillStyle = '#1a3258';
      ctx.fillRect(x, -23, 61, 23);
      ctx.fillStyle = '#091525';
      ctx.fillRect(x + 6, -4, 9, 4);
      ctx.fillRect(x + 46, -4, 9, 4);
      ctx.fillStyle = '#dbeaff';
      ctx.fillRect(x, -22, 60, 18);
      ctx.fillStyle = '#e43945';
      ctx.fillRect(x, -9, 60, 4);
      for (let w = 3; w < 56; w += 8) {
        ctx.fillStyle = '#143364';
        ctx.fillRect(x + w, -20, 7, 10);
        ctx.fillStyle = '#ffd083';
        ctx.fillRect(x + w + 1, -18, 5, 6);
      }
    }
    ctx.restore();
  }

  function draw(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    flyer(time);
    train(time);
    stars.forEach(([x, y], i) => {
      ctx.globalAlpha = 0.32 + 0.26 * Math.sin(time * 1.6 + i);
      ctx.fillStyle = '#cceaff';
      ctx.fillRect(x, y, 2, 2);
    });
    // Small glints over the tower windows.
    const windows = [[336,135], [365,152], [431,191], [517,171], [810,207],
      [920,184], [930,234], [1070,161], [1173,126], [1231,167], [1282,220]];
    windows.forEach(([x, y], i) => {
      ctx.globalAlpha = 0.65 * Math.max(0, Math.sin(time * 0.85 + i * 4));
      ctx.fillStyle = '#ffe39a';
      ctx.fillRect(x, y, 4, 4);
    });
    reflections.forEach(([x, y, width], i) => {
      ctx.globalAlpha = 0.16 + 0.14 * Math.sin(time * 3 + i);
      ctx.fillStyle = i % 3 ? '#65caff' : '#ffce71';
      ctx.fillRect(x + Math.sin(time * 2 + i) * 5, y, width, 2);
    });
    ctx.globalAlpha = 1;
    // Droplets follow the Merlion's existing arc into the bay.
    ctx.fillStyle = '#e1fdff';
    for (let i = 0; i < 32; i++) {
      const t = (time * 0.85 + i / 32) % 1;
      ctx.fillRect(1459 - 94 * t, 228 + 105 * t * t + 3 * Math.sin(i * 5), 2, 3);
    }
  }

  let visible = false;
  let timer;
  let elapsed = 0;
  function updatePlayback() {
    clearInterval(timer);
    if (motion.matches) draw(0);
    else if (visible && !document.hidden) {
      timer = setInterval(() => draw(elapsed += 0.05), 50);
    }
  }
  draw(0);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(canvas);
  motion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
}

const skyline = document.querySelector('.footer-skyline canvas');
if (skyline) animateMarinaBay(skyline);
