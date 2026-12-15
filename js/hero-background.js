const mount = document.querySelector('.page-visual');
const root = document.documentElement;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const covered = () => document.hidden || root.matches('.is-loading, .is-loader-exiting, .is-leaving');

function startBackground(mount) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const pixelRatio = devicePixelRatio || 1;
  const size = () => ({ width: mount.clientWidth, height: mount.clientHeight });
  const state = () => ({ hidden: document.hidden, reduce: motion.matches });
  let update = () => {};
  let worker;
  function useFallback() {
    worker?.terminate();
    update = () => {};
    canvas.remove();
    import('./background-scene.js?v=2').then(({ createBackground }) => {
      const local = document.createElement('canvas');
      update = createBackground(local, pixelRatio);
      mount.append(local);
      update({ ...size(), ...state() });
    }).catch(error => console.warn('Background unavailable:', error));
  }
  try {
    const surface = canvas.transferControlToOffscreen();
    worker = new Worker(new URL('./background-scene.js?v=2', import.meta.url), { type: 'module' });
    worker.onerror = useFallback;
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

let refresh;
function syncVisibility() {
  if (refresh) refresh();
  else if (mount && !document.hidden) refresh = startBackground(mount);
}

document.addEventListener('visibilitychange', syncVisibility);
motion.addEventListener('change', syncVisibility);
syncVisibility();
