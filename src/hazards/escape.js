import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { SLED } from '../config/tuning.js';
import { shadowed, discard } from '../graphics/shapes.js';
import { ICE_ROCKS, iceSurface, rockGeometry } from '../world/rocks.js';
import { basic, flat, ragged } from './shared.js';

// The sled escape: the sled stays near the middle while ice and rubble rush past it.
export function createEscape(scene) {
  const ice = iceSurface();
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
        const shape = ICE_ROCKS[Math.floor(Math.random() * ICE_ROCKS.length)];
        const mesh = hole ? flat(ragged(radius), water) : shadowed(rockGeometry(shape, 0xcfeaff, radius), ice);
        mesh.position.set(THREE.MathUtils.randFloatSpread(20), hole ? 0.12 : radius * 0.4, -60);
        scene.add(mesh);
        obstacles.push({ mesh, radius, hole, struck: false });
      }
      obstacles = obstacles.filter((item) => {
        item.mesh.position.z += SLED.scroll * dt;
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
