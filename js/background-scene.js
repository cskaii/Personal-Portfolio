import * as THREE from './vendor/three/three.module.js';

export function createBackground(canvas, pixelRatio) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  camera.position.z = 10;
  const field = new THREE.Group();
  scene.add(field);
  renderer.setPixelRatio(Math.min(pixelRatio, 1));
  renderer.setClearColor(0x000000, 0);

  const grid = new THREE.GridHelper(30, 28, 0x65b7e8, 0x356e9a);
  grid.rotation.x = Math.PI / 2;
  grid.rotation.z = -0.13;
  grid.position.z = -4;
  grid.material.transparent = true;
  grid.material.opacity = 0.075;
  grid.material.depthWrite = false;
  field.add(grid);

  let seed = 19;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const points = new Float32Array(140 * 3);
  for (let index = 0; index < 140; index++) {
    points[index * 3] = (random() - 0.5) * 17;
    points[index * 3 + 1] = (random() - 0.5) * 7;
    points[index * 3 + 2] = -3 - random() * 2;
  }
  const pointGeometry = new THREE.BufferGeometry();
  pointGeometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  field.add(new THREE.Points(pointGeometry, new THREE.PointsMaterial({ color: 0x96deff, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false })));

  const shapes = [
    { geometry: new THREE.IcosahedronGeometry(0.55, 0), x: -0.78, y: 0.53, z: -2.1, color: 0x79d7f6 },
    { geometry: new THREE.OctahedronGeometry(0.43), x: 0.76, y: -0.48, z: -2.4, color: 0x78e0d1 },
    { geometry: new THREE.DodecahedronGeometry(0.38), x: -0.82, y: -0.52, z: -2.6, color: 0x83b9ff },
    { geometry: new THREE.TetrahedronGeometry(0.45), x: 0.82, y: 0.55, z: -2.2, color: 0x90d6ff },
    { geometry: new THREE.BoxGeometry(0.6, 0.6, 0.6), x: -0.61, y: -0.12, z: -3, color: 0x6bbbc8 },
    { geometry: new THREE.ConeGeometry(0.38, 0.8, 6), x: -0.48, y: 0.78, z: -3.6, color: 0x78e0d1 },
    { geometry: new THREE.TorusGeometry(0.56, 0.055, 6, 40), x: 0.57, y: 0.77, z: -2.7, color: 0x91aaff },
    { geometry: new THREE.TorusKnotGeometry(0.3, 0.075, 48, 6), x: -0.88, y: 0.02, z: -1.6, color: 0x79d7f6 },
    { geometry: new THREE.IcosahedronGeometry(0.32, 0), x: 0.88, y: 0.12, z: -3.2, color: 0x78e0d1 },
    { geometry: new THREE.TorusGeometry(0.42, 0.035, 6, 36), x: -0.32, y: -0.82, z: -3.5, color: 0x83b9ff },
    { geometry: new THREE.OctahedronGeometry(0.3), x: 0.28, y: 0.88, z: -4, color: 0x96deff },
    { geometry: new THREE.BoxGeometry(0.38, 0.38, 0.38), x: 0.55, y: -0.78, z: -2.8, color: 0xa69dff },
    { geometry: new THREE.DodecahedronGeometry(0.26), x: -0.55, y: 0.35, z: -4.1, color: 0x6bbbc8 },
  ].map((item, index) => {
    const mesh = new THREE.Mesh(item.geometry, new THREE.MeshBasicMaterial({
      color: item.color, wireframe: true, transparent: true,
      opacity: index < 4 ? 0.32 : 0.25, depthWrite: false,
    }));
    mesh.name = `background-shape-${index}`;
    // Share geometry: a faint surface gives the wireframe volume without extra lighting.
    mesh.add(new THREE.Mesh(item.geometry, new THREE.MeshBasicMaterial({
      color: item.color, transparent: true, opacity: 0.045, depthWrite: false,
    })));
    mesh.userData.anchor = { x: item.x, y: item.y, z: item.z };
    mesh.userData.rest = new THREE.Vector3();
    field.add(mesh);
    return mesh;
  });

  let reduced = false;
  let paused = true;
  const current = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  let frame = 0;
  let previousTime = 0;
  let motionTime = 0;

  function resize(width, height) {
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    const compact = width <= 760;
    pointGeometry.setDrawRange(0, compact ? 70 : 140);
    const vertical = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (const shape of shapes) {
      const { x, y, z } = shape.userData.anchor;
      const heightAtDepth = vertical * (camera.position.z - z);
      shape.position.set(x * heightAtDepth * camera.aspect * 0.5, y * heightAtDepth * 0.5, z);
      shape.userData.rest.copy(shape.position);
      shape.visible = !compact || shapes.indexOf(shape) < 8;
    }

  }

  function animate(time) {
    frame = 0;
    if (paused) return;
    const elapsed = previousTime ? Math.min(time - previousTime, 64) : 16;
    previousTime = time;
    if (!reduced) motionTime += elapsed;
    const smoothing = reduced ? 1 : 1 - Math.exp(-elapsed / 160);
    current.x += (target.x - current.x) * smoothing;
    current.y += (target.y - current.y) * smoothing;
    field.rotation.set(current.x, current.y, 0);
    shapes.forEach((shape, index) => {
      const rest = shape.userData.rest;
      const phase = index * 1.7;
      const clock = reduced ? 0 : motionTime;
      shape.rotation.y = phase * 0.35 + clock * (0.00008 + index * 0.000006);
      shape.rotation.x = phase * 0.2 + clock * (0.00004 + index * 0.000004);
      shape.position.x = rest.x + (reduced ? 0 : Math.sin(clock * 0.00023 + phase) * 0.12);
      shape.position.y = rest.y + (reduced ? 0 : Math.cos(clock * 0.0003 + phase) * 0.16);
    });
    renderer.render(scene, camera);
    if (!reduced) frame = requestAnimationFrame(animate);
  }

  function start() {
    if (!frame && !paused) {
      previousTime = 0;
      frame = requestAnimationFrame(animate);
    }
  }

  return ({ width, height, hidden, reduce, x, y }) => {
    if (width !== undefined) resize(width, height);
    if (x !== undefined) {
      target.x = x;
      target.y = y;
    }
    if (hidden !== undefined) {
      paused = hidden;
      reduced = reduce;
      if (reduced) target.x = target.y = 0;
    }
    start();
  };
}

if (typeof document === 'undefined') {
  let update;
  self.onmessage = ({ data }) => {
    if (data.canvas) update = createBackground(data.canvas, data.pixelRatio);
    update(data);
    if (data.canvas) requestAnimationFrame(() => self.postMessage("ready"));
  };
}
