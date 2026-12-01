const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');

function setMenuOpen(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.lastElementChild.textContent = open ? '⌃' : '⌄';
  navigation.hidden = !open;
}

menuButton.addEventListener('click', () => {
  setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenuOpen(false));
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.nav-control')) setMenuOpen(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenuOpen(false);
});

document.querySelectorAll('img[src^="public/assets/"]').forEach((image) => {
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
let lastFocusedElement = null;

document.querySelectorAll('a[href^="public/assets/"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const image = link.querySelector('img');
    if (!image) return;
    lastFocusedElement = document.activeElement;
    viewerImage.src = link.getAttribute('href');
    viewerImage.alt = image.alt;
    viewerCaption.textContent = image.alt;
    viewer.showModal();
    viewerClose.focus();
  });
});

viewerClose.addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('close', () => {
  viewerImage.removeAttribute('src');
  lastFocusedElement?.focus();
});

// Add a PDF in public/ and set data-resume-url="public/resume.pdf" in index.html.
const resume = document.querySelector('#resume');
const resumeUrl = resume?.dataset.resumeUrl?.trim();
if (resumeUrl) {
  const download = document.querySelector('#resume-download');
  download.href = resumeUrl;
  download.hidden = false;
  document.querySelector('#resume-pending').hidden = true;
}

document.querySelector('#year').textContent = new Date().getFullYear();
