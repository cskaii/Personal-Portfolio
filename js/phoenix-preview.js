import * as THREE from 'three';
import { createPhoenixGame } from './phoenix-gameplay.js?v=2';

// The animated laptop preview shares its WebGL renderer with the arena scene.
export async function createPhoenixPreview(renderer) {
  const game = createPhoenixGame(THREE, { renderer, preview: true, width: 768, height: 432 });
  game.render();
  return game;
}
