/* Reveal the name after the loader; nested spans keep the entrance and wave independent. */
(() => {
  const heading = document.querySelector('.hero-copy h1');
  if (!heading) return;

  const name = heading.textContent.trim();
  const fragment = document.createDocumentFragment();
  let index = 0;
  name.split(/\s+/).forEach((word, wordIndex) => {
    if (wordIndex) fragment.append(document.createTextNode(' '));
    const group = document.createElement('span');
    group.className = 'hero-name-word';
    group.setAttribute('aria-hidden', 'true');
    for (const character of word) {
      const letter = document.createElement('span');
      letter.className = 'hero-name-letter';
      letter.style.setProperty('--letter-index', index++);
      const float = document.createElement('span');
      float.className = 'hero-name-float';
      float.textContent = character;
      letter.append(float);
      group.append(letter);
    }
    fragment.append(group);
  });
  heading.setAttribute('aria-label', name);
  heading.replaceChildren(fragment);
  const copy = heading.closest('.hero-copy');
  copy.style.setProperty('--last-letter', index - 1);
  copy.classList.add('is-intro-pending');

  const root = document.documentElement;
  const observer = new MutationObserver(startWhenReady);
  function startWhenReady() {
    if (['is-loading', 'is-loader-exiting', 'is-leaving'].some(state => root.classList.contains(state))) return;
    copy.classList.replace('is-intro-pending', 'is-intro-playing');
    observer.disconnect();
  }
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  startWhenReady();
})();
