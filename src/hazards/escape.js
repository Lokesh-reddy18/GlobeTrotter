import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { crag, shadowed, discard } from '../graphics/shapes.js';
import { basic, flat } from './shared.js';

// The sled escape: the sled stays near the middle while ice and rubble rush past it.
export function createEscape(scene) {
  const SPEED = 15;
  const ice = new THREE.MeshStandardMaterial({
    color: 0xbfe6ff,
    roughness: 0.25,
    emissive: 0x16334a,
    flatShading: true,
  });
  const water = basic(0x06283c, 0.95);
  let obstacles = [];
  let wait = 1;
  let wolfWait = 3;

  return {
    update(dt, { player, level, hurt, sound, effects, spawnWolf }) {
      wait -= dt;
      if (wait <= 0) {
        wait = 0.75;
        const hole = Math.random() < 0.5;
        const radius = THREE.MathUtils.randFloat(1.1, 1.9);
        const mesh = hole ? flat(new THREE.CircleGeometry(radius, 9), water) : shadowed(crag(radius), ice);
        mesh.position.set(THREE.MathUtils.randFloatSpread(20), hole ? 0.12 : radius * 0.4, -60);
        scene.add(mesh);
        obstacles.push({ mesh, radius, hole, struck: false });
      }
      obstacles = obstacles.filter((item) => {
        item.mesh.position.z += SPEED * dt;
        if (!item.struck && distance(item.mesh.position, player) < item.radius + 0.8) {
          item.struck = true;
          hurt(item.hole ? 10 : 8);
          sound.play('crack');
          effects.burst(player, 0xcdeeff, 16);
        }
        if (item.mesh.position.z < 30) return true;
        discard(item.mesh);
        return false;
      });
      wolfWait -= dt;
      if (wolfWait <= 0) {
        wolfWait = level.escape.wolfEvery;
        spawnWolf();
      }
    },
    clear() {
      for (const item of obstacles) discard(item.mesh);
      obstacles = [];
      wait = 1;
      wolfWait = 3;
    },
  };
}
