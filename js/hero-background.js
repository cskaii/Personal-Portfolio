const mount = document.querySelector('.page-visual');
const root = document.documentElement;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const covered = () => document.hidden || root.matches('.is-loading, .is-loader-exiting, .is-leaving');

function startBackground(mount) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const pixelRatio = devicePixelRatio || 1;
  const size = () => ({ width: mount.clientWidth, height: mount.clientHeight });
  const state = () => ({ hidden: covered(), reduce: motion.matches });
  let update = () => {};
  let worker;
  function useFallback() {
    worker?.terminate();
    update = () => {};
    canvas.remove();
    import('./background-scene.js?v=1').then(({ createBackground }) => {
      const local = document.createElement('canvas');
      update = createBackground(local, pixelRatio);
      mount.append(local);
      update({ ...size(), ...state() });
    }).catch(error => console.warn('Background unavailable:', error)).finally(scheduleLaptop);
  }
  try {
    const surface = canvas.transferControlToOffscreen();
    worker = new Worker(new URL('./background-scene.js?v=1', import.meta.url), { type: 'module' });
    worker.onerror = useFallback;
    worker.onmessage = scheduleLaptop;
    worker.postMessage({ canvas: surface, pixelRatio, ...size(), ...state() }, [surface]);
    update = data => worker.postMessage(data);
    mount.append(canvas);
  } catch {
    useFallback();
  }
  const resize = new ResizeObserver(() => update(size()));
  resize.observe(mount);
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches || covered()) return;
    const x = (event.clientX / innerWidth - 0.5) * 2;
    const y = (event.clientY / innerHeight - 0.5) * 2;
    update({ x: -Math.atan(y) * 0.1, y: Math.atan(x) * 0.16 });
  }, { passive: true });
  document.addEventListener('mouseleave', () => update({ x: 0, y: 0 }));
  return () => update(state());
}

// Creating the first GPU context can stall compositing even in a worker.
// Wait for the text entrance, excluding the continuous letter wave.
let introReady = !document.querySelector('.hero-copy');
let waitingForIntro = false;
let refresh;
let laptopStarted = false;
let backgroundReady = false;
const laptop = document.querySelector('.laptop-scene');
function scheduleLaptop() {
  backgroundReady = true;
  if (!laptop || laptopStarted || covered()) return;
  requestAnimationFrame(() => {
    if (covered() || laptopStarted) return;
    laptopStarted = true;
    import('./laptop-hero.js?v=31').catch(error => {
      console.warn('Laptop unavailable:', error);
    });
  });
}

function syncVisibility() {
  if (refresh) refresh();
  if (covered()) return;
  if (!introReady && !motion.matches) {
    if (!waitingForIntro) {
      waitingForIntro = true;
      requestAnimationFrame(async () => {
        const copy = document.querySelector('.hero-copy');
        const animations = copy?.getAnimations?.({ subtree: true }) ?? [];
        const entrance = animations.filter(a =>
          a.animationName === 'hero-copy-enter' || a.animationName === 'hero-name-enter');
        await Promise.allSettled(entrance.map(a => a.finished));
        introReady = true;
        syncVisibility();
      });
    }
    return;
  }
  if (!mount || backgroundReady) return scheduleLaptop();
  if (!refresh) {
    refresh = startBackground(mount);
    // A failed or slow worker must not prevent the laptop from loading.
    if (laptop) setTimeout(scheduleLaptop, 3000);
  }
}

new MutationObserver(syncVisibility).observe(root, { attributes: true, attributeFilter: ['class'] });
document.addEventListener('visibilitychange', syncVisibility);
motion.addEventListener('change', syncVisibility);
syncVisibility();
