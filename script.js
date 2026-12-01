const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');

menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.lastElementChild.textContent = open ? '×' : '☰';
  menuButton.firstChild.textContent = open ? 'Close' : 'Menu';
  navigation.classList.toggle('open', open);
});

navigation?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton.lastElementChild.textContent = '☰';
    menuButton.firstChild.textContent = 'Menu';
    navigation.classList.remove('open');
  });
});

document.querySelectorAll('.project-media img, .proof-image img, .community-media img').forEach((image) => {
  const showFallback = () => {
    if (!image.isConnected) return;
    const fallback = document.createElement('div');
    fallback.className = 'image-fallback';
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', `${image.alt} image pending`);
    fallback.innerHTML = '<span>VISUAL EVIDENCE</span><strong>Image coming soon</strong>';
    image.replaceWith(fallback);
  };
  image.addEventListener('error', showFallback, { once: true });
  if (image.complete && image.naturalWidth === 0) showFallback();
});

// To enable the download, put the PDF in public/ and set data-resume-url
// on #resume in index.html to "public/resume.pdf".
const resume = document.querySelector('#resume');
const resumeUrl = resume?.dataset.resumeUrl?.trim();
if (resumeUrl) {
  const download = document.querySelector('#resume-download');
  download.href = resumeUrl;
  download.hidden = false;
  document.querySelector('#resume-pending').hidden = true;
}

document.querySelector('#year').textContent = new Date().getFullYear();
