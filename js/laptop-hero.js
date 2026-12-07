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
    // The CSS laptop remains visible when WebGL is unavailable.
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

    function resize() {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (ready && !frame) renderer.render(scene, camera);
    }

    function animate(time) {
      frame = 0;
      if (!visible || !ready || document.hidden) return;
      const elapsed = previousTime ? Math.min(time - previousTime, 64) : 16;
      previousTime = time;
      const easing = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 125);
      current.x += (target.x - current.x) * easing;
      current.y += (target.y - current.y) * easing;
      laptop.rotation.set(current.x, current.y, 0);
      laptop.position.y = reducedMotion.matches ? 0 : Math.sin(time * 0.0015) * 0.035;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    }

    function start() {
      if (ready && visible && !document.hidden && !frame) {
        previousTime = 0;
        frame = requestAnimationFrame(animate);
      }
    }

    function makeTerminal() {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 600;
      const context = canvas.getContext('2d');
      context.fillStyle = '#050e0a';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.font = '34px Consolas, monospace';
      const lines = [
        ['#80eda1', 'analyst@linux:~$ nmap -sV lab.local'],
        ['#a8d8b2', 'PORT     STATE SERVICE'],
        ['#a8d8b2', '22/tcp   open  ssh'],
        ['#a8d8b2', '80/tcp   open  http'],
        ['#80eda1', 'analyst@linux:~$ _'],
      ];
      lines.forEach(([color, line], index) => {
        context.fillStyle = color;
        context.fillText(line, 42, 78 + index * 79);
      });
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return texture;
    }

    const loader = new GLTFLoader();
    loader.load(new URL('../models/laptop.glb', import.meta.url).href, (gltf) => {
      laptop.add(gltf.scene);
      const display = gltf.scene.getObjectByName('screen-display');
      if (display) display.visible = false;
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.78, 1.59),
        new THREE.MeshBasicMaterial({ map: makeTerminal(), side: THREE.DoubleSide })
      );
      screen.position.set(0, 0.34, -0.346);
      laptop.add(screen);
      container.prepend(renderer.domElement);
      resize();
      ready = true;
      container.classList.add('is-webgl');
      start();
    }, undefined, (error) => {
      console.warn('3D laptop model could not load:', error);
      renderer.dispose();
    });

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const bounds = renderer.domElement.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height * 0.48;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      // Use the cursor's distance from the laptop as a virtual depth, then
      // convert its x/y offsets to angles. The base depth avoids a jump at center.
      const distance = Math.hypot(dx, dy);
      const depth = Math.max(bounds.width, bounds.height) * 0.85 + distance * 0.35;
      target.y = resting.y + Math.atan2(dx, depth) * 0.65;
      target.x = resting.x - Math.atan2(dy, depth) * 0.45;
    }, { passive: true });
    document.addEventListener('mouseleave', () => Object.assign(target, resting));

    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    }, { threshold: 0 }).observe(container);
    document.addEventListener('visibilitychange', start);
  }
}
