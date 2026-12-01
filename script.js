document.documentElement.classList.add('js');
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');
const dropdowns = [...document.querySelectorAll('.nav-dropdown')];
function setMenuOpen(open) {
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
  document.querySelectorAll('#experience-menu a').forEach(link => {
    const currentPage = { experience: 'experience.html', competitions: 'competitions.html', volunteering: 'volunteering.html', cca: 'cca.html' }[document.body.dataset.page];
    if (link.getAttribute('href') === currentPage) link.setAttribute('aria-current', 'page');
  });
} else if (document.body.dataset.page === 'awards') {
  const link = document.querySelector('[data-page-link="awards"]');
  link.classList.add('active');
  link.setAttribute('aria-current', 'page');
} else {
  const sections = [...document.querySelectorAll('main section[id]')];
  let scheduled = false;
  function updateActiveSection() {
    let current = 'top';
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= 135) current = section.id;
    }
    if (['education', 'learning', 'testing', 'work', 'contributing', 'skills'].includes(current)) current = 'about';
    navigation.querySelectorAll('[data-section]').forEach(link => {
      const active = link.dataset.section === current;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    scheduled = false;
  }
  function queueSectionUpdate() {
    if (!scheduled) { scheduled = true; requestAnimationFrame(updateActiveSection); }
  }
  window.addEventListener('scroll', queueSectionUpdate, { passive: true });
  window.addEventListener('resize', queueSectionUpdate);
  window.addEventListener('hashchange', queueSectionUpdate);
  updateActiveSection();
}

document.querySelectorAll('img[src^="Pictures/"], img[src^="Certification and Competition/"]').forEach((image) => {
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

document.querySelectorAll('a[href^="Pictures/"], a[href^="Certification and Competition/"]').forEach((link) => {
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

viewerClose.addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('close', () => {
  document.body.classList.remove('viewer-open');
  viewerImage.removeAttribute('src');
  lastFocusedElement?.focus();
});

document.querySelector('#year').textContent = new Date().getFullYear();
