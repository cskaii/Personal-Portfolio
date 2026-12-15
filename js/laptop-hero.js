import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

const container = document.querySelector('.laptop-scene');

if (container) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (error) {
    console.warn('3D laptop renderer unavailable:', error);
  }

  if (renderer) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 1.35, 6.2);
    camera.lookAt(0, 0.1, 0.42);
    const laptop = new THREE.Group();
    scene.add(laptop);

    scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x30445c, 1.4));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(-3, 5, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x6dafff, 1.3);
    rimLight.position.set(3, 3, -4);
    scene.add(rimLight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const resting = { x: -0.08, y: -0.22 };
    const current = { ...resting };
    const target = { ...resting };
    let visible = true;
    let ready = false;
    let frame = 0;
    let previousTime = 0;
    const rgbMaterials = [];
    let rgbTime = 0;
    let terminalTime = 0;
    const terminal = makeTerminal();

    function resize() {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (ready && !frame) renderer.render(scene, camera);
    }

    let pendingMouse = null;

    function animate(time) {
      frame = 0;
      if (!visible || !ready || document.hidden) return;
      const elapsed = previousTime ? Math.min(time - previousTime, 64) : 16;
      previousTime = time;
      if (!reducedMotion.matches) rgbTime += elapsed;
      rgbMaterials.forEach((material, index) => {
        material.color.setHSL((rgbTime / 6000 + index * 0.13 + 0.5) % 1, 0.9, 0.55);
        material.emissive.copy(material.color);
      });
      // Sample the latest pointer once per frame, even on high polling rate mice.
      if (pendingMouse) {
        const bounds = container.getBoundingClientRect();
        const dx = pendingMouse.clientX - (bounds.left + bounds.width / 2);
        const dy = pendingMouse.clientY - (bounds.top + bounds.height * 0.48);
        setTargetFromOffset(dx, dy, 0.85, 0.35, 0.65, -0.45, bounds);
        pendingMouse = null;
      }
      const easing = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 125);
      current.x += (target.x - current.x) * easing;
      current.y += (target.y - current.y) * easing;
      laptop.rotation.set(current.x, current.y, 0);
      laptop.position.y = reducedMotion.matches ? 0 : Math.sin(rgbTime * 0.0015) * 0.035;
      // Keep the opening line visible until the loader has fully faded.
      if (!reducedMotion.matches && !document.documentElement.matches('.is-loading, .is-loader-exiting')) {
        terminalTime += elapsed;
      }
      terminal.draw(terminalTime, reducedMotion.matches);
      renderer.render(scene, camera);
      // Keep the matching preview in place until the first frame is drawn.
      if (!container.classList.contains('is-webgl')) {
        container.classList.add('is-webgl');
      }
      if (!reducedMotion.matches) frame = requestAnimationFrame(animate);
    }

    function start() {
      if (ready && visible && !document.hidden && !frame) {
        previousTime = 0;
        frame = requestAnimationFrame(animate);
      }
    }

    function makeTerminal() {
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 440;
      const context = canvas.getContext('2d');
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;

      // A scripted CTF transcript. Only upload a new texture when the text changes.
      const prompt = 'csk@linux:~$ ';
      const frames = [];
      const history = [];
      let duration = 0;
      function add(text, delay, color = '#a7cbbf', { cursor = false, transient = false } = {}) {
        frames.push({ at: duration, lines: [...history.slice(-6), { text, color }], cursor });
        duration += delay;
        if (!cursor && !transient) history.push({ text, color });
      }
      function type(command) {
        for (let i = 0; i < command.length; i++) {
          add(prompt + command.slice(0, i), i ? 95 : 420, '#79ffaf', { cursor: true });
        }
        add(prompt + command, 380, '#79ffaf');
      }
      add('Linux  /  CTF sandbox', 300, '#73dfff');
      add('Session ready.', 350);
      type('./puzzle');
      add('[+] Loading encrypted file', 420);
      add('    4f 70 65 6e 20 43 54 46', 440);
      add('[+] Key found', 430);
      for (let i = 1; i <= 10; i++) {
        add('[' + '#'.repeat(i) + '.'.repeat(10 - i) + '] ' + i * 10 + '%', 125, '#73dfff', { transient: i < 10 });
      }
      add('[+] Unlocked flag.txt', 650);
      type('cat flag.txt');
      add('CTF{access_granted}', 1000, '#ffe38a');
      const finalFrame = frames.length;
      add(prompt, 1800, '#79ffaf', { cursor: true });
      type('clear');

      let previous;
      let blink;
      function draw(time, reduced) {
        const frame = reduced ? frames[finalFrame] : frames.findLast(item => item.at <= time % duration);
        const cursor = frame.cursor && (reduced || time % 1000 < 550);
        if (frame === previous && cursor === blink) return;
        previous = frame;
        blink = cursor;
        context.fillStyle = '#04110e';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.font = 'bold 34px Consolas, "Courier New", monospace';
        frame.lines.forEach(({ text, color }, index) => {
          context.fillStyle = color;
          const y = 59 + index * 57;
          context.fillText(text, 30, y);
          if (cursor && index === frame.lines.length - 1) {
            context.fillRect(30 + context.measureText(text).width, y - 28, 17, 33);
          }
        });
        texture.needsUpdate = true;
      }
      draw(0, reducedMotion.matches);
      return { texture, draw };
    }

    const loader = new GLTFLoader();
    loader.load(new URL('../models/laptop.glb', import.meta.url).href, (gltf) => {
      // Predator-inspired details use the existing local model and lightweight meshes.
      const finishes = {
        'brushed aluminum': 0x181e29, 'aluminum edge': 0x354254,
        'aluminum underside': 0x10151e, 'keyboard deck': 0x080e18,
        'key caps': 0x121a27,
      };
      gltf.scene.traverse(part => {
        if (!part.isMesh || !part.material) return;
        const color = finishes[part.material.name];
        if (color !== undefined) {
          part.material = part.material.clone();
          part.material.color.setHex(color);
          part.material.metalness = 0.45;
          part.material.roughness = 0.4;
        }
      });
      const graphite = new THREE.MeshStandardMaterial({ color: 0x202c3c, metalness: 0.6, roughness: 0.35 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x060b13, roughness: 0.85 });
      const rgb = [0x24d8fa, 0x536dff, 0xae49ff, 0xf04b98, 0xff7742].map(color =>
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, roughness: 0.4 })
      );
      rgbMaterials.push(...rgb);
      function detail(name, size, position, material, rotation = 0) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
        mesh.name = name;
        mesh.position.set(...position);
        mesh.rotation.z = rotation;
        gltf.scene.add(mesh);
        return mesh;
      }
      // A deeper lower shell, dual hinges, and cooling fins give it a gaming silhouette.
      detail('gaming-lower-shell', [3.29, 0.12, 2.22], [0, -0.80, 0.66], graphite);
      const oldHinge = gltf.scene.getObjectByName('hinge');
      if (oldHinge) oldHinge.visible = false;
      for (const side of [-1, 1]) {
        detail(`gaming-hinge-${side}`, [.5, .14, .23], [side * 1.12, -.62, -.43], graphite);
        detail(`side-vent-${side}`, [.028, .10, .72], [side * 1.65, -.78, -.02], dark);
        for (let index = 0; index < 8; index++) {
          detail(`cooling-fin-${side}-${index}`, [.038, .078, .024], [side * 1.67, -.775, -.34 + index * .09], graphite);
        }
        detail(`rear-exhaust-${side}`, [1.04, .13, .16], [side * .95, -.76, -.52], dark);
        for (let index = 0; index < 9; index++) {
          detail(`rear-fin-${side}-${index}`, [.025, .11, .19], [side * .95 - .44 + index * .11, -.76, -.53], graphite);
        }
        detail(`lid-slash-${side}`, [.045, 1.15, .012], [side * 1.0, .35, -.505], rgb[0], side * -.25);
      }
      // Colored borders beneath each key retain the dark raised keycaps.
      const keys = [];
      gltf.scene.traverse(part => { if (/^key-\d+-\d+$/.test(part.name)) keys.push(part); });
      keys.forEach(part => {
        part.geometry.computeBoundingBox();
        const size = part.geometry.boundingBox.getSize(new THREE.Vector3());
        const zone = Math.min(4, Math.max(0, Math.floor((part.position.x + 1.4) / .56)));
        detail(`rgb-${part.name}`, [size.x + .02, .009, size.z + .018], [part.position.x, -.59, part.position.z], rgb[zone]);
      });
      for (let zone = 0; zone < 5; zone++) {
        detail(`front-light-${zone}`, [.59, .018, .014], [-1.2 + zone * .6, -.745, 1.798], rgb[zone]);
      }
      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 512; badgeCanvas.height = 64;
      const badgeContext = badgeCanvas.getContext('2d');
      badgeContext.font = '600 36px Arial';
      badgeContext.textAlign = 'center';
      badgeContext.fillStyle = '#a5c6da';
      badgeContext.fillText('P R E D A T O R', 256, 46);
      const badgeTexture = new THREE.CanvasTexture(badgeCanvas);
      badgeTexture.colorSpace = THREE.SRGBColorSpace;
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(.65, .08), new THREE.MeshBasicMaterial({ map: badgeTexture, transparent: true }));
      badge.name = 'predator-inspired-badge';
      badge.position.set(0, -.55, -.345);
      gltf.scene.add(badge);
      laptop.add(gltf.scene);
      const display = gltf.scene.getObjectByName('screen-display');
      if (display) display.visible = false;
      const screenMaterial = new THREE.MeshBasicMaterial({ map: terminal.texture, side: THREE.DoubleSide, toneMapped: false });
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.78, 1.59), screenMaterial
      );
      screen.position.set(0, 0.34, -0.346);
      laptop.add(screen);
      container.prepend(renderer.domElement);
      renderer.domElement.style.touchAction = 'pan-y';
      resize();
      ready = true;
      start();
    }, undefined, (error) => {
      console.warn('3D laptop model could not load:', error);
      renderer.domElement.remove();
      terminal.texture.dispose();
      renderer.dispose();
    });

    let activePointerId = null;
    const dragStart = { x: 0, y: 0 };

    function setTargetFromOffset(dx, dy, depthScale, distanceScale, yawScale, pitchScale, bounds = container.getBoundingClientRect()) {
      // Use the pointer's distance as a virtual depth so the tilt eases smoothly from center.
      const distance = Math.hypot(dx, dy);
      const depth = Math.max(bounds.width, bounds.height, 1) * depthScale + distance * distanceScale;
      target.y = resting.y + Math.atan2(dx, depth) * yawScale;
      target.x = resting.x + Math.atan2(dy, depth) * pitchScale;
    }

    function resetDrag(event) {
      if (event.pointerId !== activePointerId) return;
      pendingMouse = null;
      activePointerId = null;
      Object.assign(target, resting);
    }

    container.style.touchAction = 'pan-y';
    container.addEventListener('pointerdown', (event) => {
      if (reducedMotion.matches) return;
      if (event.pointerType === 'mouse' || activePointerId !== null) return;
      pendingMouse = null;
      activePointerId = event.pointerId;
      dragStart.x = event.clientX;
      dragStart.y = event.clientY;
      try {
        container.setPointerCapture(event.pointerId);
      } catch {
        // Window listeners still track and release the pointer if capture is unavailable.
      }
    });

    window.addEventListener('pointermove', (event) => {
      if (reducedMotion.matches) return;
      if (event.pointerType === 'mouse') {
        if (!visible || activePointerId !== null) return;
        pendingMouse = event;
        return;
      }
      if (event.pointerId !== activePointerId) return;
      setTargetFromOffset(
        event.clientX - dragStart.x,
        event.clientY - dragStart.y,
        0.55,
        0.2,
        0.85,
        0.55
      );
    }, { passive: true });

    window.addEventListener('pointerup', resetDrag);
    window.addEventListener('pointercancel', resetDrag);
    container.addEventListener('lostpointercapture', resetDrag);
    document.addEventListener('mouseleave', () => {
      pendingMouse = null;
      if (activePointerId === null) Object.assign(target, resting);
    });

    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) pendingMouse = null;
      if (visible) start();
    }, { threshold: 0 }).observe(container);
    document.addEventListener('visibilitychange', start);
    reducedMotion.addEventListener('change', () => {
      pendingMouse = null;
      activePointerId = null;
      Object.assign(target, resting);
      start();
    });
  }
}
