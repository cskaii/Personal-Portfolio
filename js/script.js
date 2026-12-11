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

const footer = document.querySelector('.site-footer');
if (footer) {
  const circuit = document.createElement('div');
  circuit.className = 'footer-circuit';
  circuit.setAttribute('aria-hidden', 'true');
  circuit.innerHTML = `
    <svg viewBox="0 0 1200 150" preserveAspectRatio="none" focusable="false">
      <path class="trace" d="M4 63H160L200 97H386L435 48H640L684 82H850L897 40H1196" />
      <path class="trace trace-secondary" d="M72 25H280L315 55H450M610 119H765L792 97H988M943 15H1112L1140 43H1196" />
      <rect class="node" x="0" y="59" width="8" height="8" />
      <rect class="node" x="156" y="59" width="8" height="8" />
      <rect class="node" x="382" y="93" width="8" height="8" />
      <rect class="node" x="636" y="44" width="8" height="8" />
      <rect class="node" x="846" y="78" width="8" height="8" />
      <rect class="node" x="1110" y="11" width="8" height="8" />
      <rect class="node" x="1192" y="36" width="8" height="8" />
      <rect class="pulse" x="-8" y="-2" width="16" height="4" rx="1">
        <animateMotion dur="12s" repeatCount="indefinite" path="M4 63H160L200 97H386L435 48H640L684 82H850L897 40H1196" />
      </rect>
    </svg>`;
  footer.prepend(circuit);
}
