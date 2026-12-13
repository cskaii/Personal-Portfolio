import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { clone } from './vendor/utils/SkeletonUtils.js';
import { createPhoenixGame } from './phoenix-gameplay.js?v=7';

// The supplied rigs face +X. Align their heads over the existing collision shapes.
function prepare(model) {
  model.updateMatrixWorld(true);
  const head = model.getObjectByName('Head').getWorldPosition(new THREE.Vector3());
  model.rotation.y = -Math.PI / 2;
  model.scale.setScalar(.85);
  model.position.set(head.z * .85, 0, -head.x * .85);
  model.traverse(node => {
    if (node.isSkinnedMesh) node.frustumCulled = false;
  });
  model.updateMatrixWorld(true);
}

// Solve each arm once in model space before attaching it to a moving actor.
function poseArm(model, side) {
  const joint = name => model.getObjectByName(side + '_' + name);
  const point = bone => bone.getWorldPosition(new THREE.Vector3());
  const shoulder = joint('Shoulder'), elbow = joint('Elbow'), hand = joint('Hand');
  const start = point(shoulder);
  const upper = start.distanceTo(point(elbow)), lower = point(elbow).distanceTo(point(hand));
  const left = side === 'L';
  const wrist = left ? new THREE.Vector3(-.025,1.31,.43) : new THREE.Vector3(-.13,1.29,.23);
  const direction = wrist.clone().sub(start);
  const length = direction.length();
  direction.normalize();
  const along = (upper ** 2 - lower ** 2 + length ** 2) / (2 * length);
  const bend = new THREE.Vector3(left ? .55 : -.55,-1,0);
  bend.addScaledVector(direction,-bend.dot(direction)).normalize();
  const target = start.addScaledVector(direction,along)
    .addScaledVector(bend, Math.sqrt(Math.max(0,upper ** 2 - along ** 2)));
  function align(bone, end, goal) {
    const origin = point(bone);
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      point(end).sub(origin).normalize(), goal.clone().sub(origin).normalize()
    );
    const world = bone.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert())
      .multiply(rotation).multiply(world);
  }
  align(shoulder, elbow, target);
  align(elbow, hand, wrist);
  align(hand, joint('Middle1'), new THREE.Vector3(-.09,1.35,left ? .52 : .31));
}

function attach(bot, model) {
  prepare(model);
  for (const child of bot.root.children) child.visible = child === bot.prop || child.position.y > 2;
  const joints = [];
  for (const side of ['L', 'R']) {
    poseArm(model, side);
    for (const name of ['Hip', 'Knee']) {
      const bone = model.getObjectByName(side + '_' + name);
      const axis = new THREE.Vector3(-1, 0, 0).applyQuaternion(
        bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()
      );
      joints.push({bone, axis, rest: bone.quaternion.clone(), name, sign: side === 'L' ? 1 : -1});
    }
  }
  bot.root.add(model);
  let phase = bot.index, weight = 0;
  bot.animate = (dt, distance) => {
    phase += distance * Math.PI / .65;
    weight = THREE.MathUtils.damp(weight, Math.min(1, distance / Math.max(.001, dt * 1.5)), 12, dt);
    const stride = Math.sin(phase) * weight;
    for (const {bone, axis, rest, name, sign} of joints) {
      const swing = stride * sign;
      const lift = Math.max(0, Math.cos(phase) * sign) * weight;
      const angle = name === 'Hip' ? swing * .32 + lift * .23 : -.52 * lift;
      bone.quaternion.setFromAxisAngle(axis, angle).multiply(rest);
    }
    model.position.y = -.035 * stride * stride;
    bot.prop.position.y = 1.35 + model.position.y;
  };
}

function portrait(rig, model) {
  prepare(model);
  const frame = new THREE.Group();
  frame.add(model);
  frame.rotation.y = -.25;
  frame.scale.set(.23, .23 * 960 / 540, .23);
  frame.position.set(-.66, -1.5, .15);
  model.traverse(node => {
    if (node.isMesh) {
      node.renderOrder = 2;
      node.material.transparent = true;
    }
  });
  rig.hudScene.add(frame, new THREE.HemisphereLight(0xffffff, 0xc3d4ff, 2.6));
}

async function loadAgents(game, refresh) {
  const rig = game.previewRig;
  const loader = new GLTFLoader();
  let disposed = false;
  rig.modelDisposers.push(() => { disposed = true; });
  const names = new Set(['Phoenix', ...rig.bots.map(bot => bot.name)]);
  for (const name of names) {
    if (disposed) return;
    try {
      const {scene} = await loader.loadAsync('/models/agents/' + name.toLowerCase() + '.glb');
      const resources = new Set();
      function track(model) {
        model.traverse(node => {
          if (!node.isMesh) return;
          resources.add(node.geometry);
          resources.add(node.material);
          if (node.skeleton) resources.add(node.skeleton);
          if (node.material.map) resources.add(node.material.map);
        });
      }
      track(scene);
      const release = () => resources.forEach(resource => resource.dispose());
      if (disposed) return release();
      rig.modelDisposers.push(release);
      if (name === 'Phoenix') portrait(rig, scene);
      else {
        const members = rig.bots.filter(bot => bot.name === name);
        // Clone before posing so both teams have independent skeletons and shared textures.
        const models = members.map((_, i) => i ? clone(scene) : scene);
        members.forEach((bot, i) => {
          track(models[i]);
          attach(bot, models[i]);
        });
      }
      refresh();
    } catch (error) {
      console.warn('Could not load agent ' + name, error);
    }
  }
}

// The animated laptop preview shares its WebGL renderer with the arena scene.
export async function createPhoenixPreview(renderer, refresh = () => {}) {
  const game = createPhoenixGame(THREE, { renderer, preview: true, width: 768, height: 432 });
  game.render();
  loadAgents(game, refresh);
  return game;
}
