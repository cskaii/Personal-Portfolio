import * as THREE from 'three';

// The timeline stays readable if WebGL is unavailable; CSS supplies the rail.
for (const timeline of document.querySelectorAll('.experience-timeline')) {
  const details = [...timeline.querySelectorAll('.experience-detail')];
  if (!details.length) continue;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    continue;
  }
  const canvas = renderer.domElement;
  canvas.className = 'timeline-sculpture';
  canvas.setAttribute('aria-hidden', 'true');
  timeline.append(canvas);
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-40, 40, 1, -1, 0.1, 500);
  camera.position.z = 150;
  scene.add(new THREE.HemisphereLight(0xe9f6ff, 0x293f64, 2.8));
  const key = new THREE.DirectionalLight(0xffffff, 4);
  key.position.set(-35, 60, 90);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x48bfff, 2.8);
  rim.position.set(40, -30, 45);
  scene.add(rim);

  const blue = new THREE.MeshPhysicalMaterial({
    color: 0x1678bb, metalness: 0.35, roughness: 0.2,
    clearcoat: 1, clearcoatRoughness: 0.12,
  });
  const silver = new THREE.MeshStandardMaterial({ color: 0x96bbd0, metalness: 0.65, roughness: 0.26 });
  const light = new THREE.MeshBasicMaterial({ color: 0x8eeaff });
  const sphereGeometry = new THREE.SphereGeometry(7, 24, 16);
  const ringGeometry = new THREE.TorusGeometry(11.5, 1.05, 8, 48);
  const nodes = details.map(() => {
    const group = new THREE.Group();
    const sphere = new THREE.Mesh(sphereGeometry, blue);
    const ring = new THREE.Mesh(ringGeometry, silver);
    ring.rotation.set(0.5, -0.5, 0);
    group.add(sphere, ring);
    scene.add(group);
    return { group, ring };
  });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1, 12), silver);
  rail.position.z = -9;
  scene.add(rail);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 8), light);
  pulse.position.z = -6;
  scene.add(pulse);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let height = 1;
  let start = 0;
  let end = 0;
  let pointer = 0;
  let tilt = 0;
  let elapsed = 0;
  let previous = 0;

  function render(time) {
    frame = 0;
    if (!visible || document.hidden) return;
    const delta = previous ? Math.min(time - previous, 50) : 0;
    previous = time;
    if (!reduced.matches) elapsed += delta;
    tilt += ((reduced.matches ? 0 : pointer) - tilt) * 0.08;
    nodes.forEach(({ ring }, index) => {
      ring.rotation.x = 0.5 + (reduced.matches ? 0 : Math.sin(elapsed * 0.0005 + index) * 0.3);
      ring.rotation.y = -0.5 + tilt * 0.35;
      ring.rotation.z = reduced.matches ? 0 : elapsed * 0.00012 + index * 0.6;
    });
    pulse.visible = !reduced.matches;
    pulse.position.y = height / 2 - (start + ((elapsed / 6500) % 1) * (end - start));
    renderer.render(scene, camera);
    if (!reduced.matches) frame = requestAnimationFrame(render);
  }

  function startRendering() {
    if (!frame && visible && !document.hidden) {
      previous = 0;
      frame = requestAnimationFrame(render);
    }
  }

  function resize() {
    height = Math.max(1, timeline.offsetHeight);
    // Keep the narrow transparent canvas inexpensive even on long timelines.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5, 4096 / height));
    renderer.setSize(80, height);
    canvas.style.left = `${details[0].offsetLeft - 39}px`;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    nodes.forEach(({ group }, index) => {
      const detail = details[index];
      const marker = getComputedStyle(detail, '::before');
      const y = detail.offsetTop + parseFloat(marker.top) + 7;
      group.position.y = height / 2 - y;
    });
    start = details[0].offsetTop;
    const last = details.at(-1);
    end = last.offsetTop + last.offsetHeight;
    rail.scale.y = Math.max(1, end - start);
    rail.position.y = height / 2 - (start + end) / 2;
    startRendering();
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    timeline.classList.remove('timeline-webgl');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    timeline.classList.add('timeline-webgl');
    resize();
  });
  timeline.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    const bounds = timeline.getBoundingClientRect();
    pointer = THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
  }, { passive: true });
  timeline.addEventListener('pointerleave', () => { pointer = 0; });
  new ResizeObserver(resize).observe(timeline);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (!visible) { cancelAnimationFrame(frame); frame = 0; }
    else startRendering();
  }).observe(timeline);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else startRendering();
  });
  reduced.addEventListener('change', startRendering);
  timeline.classList.add('timeline-webgl');
  resize();
}
