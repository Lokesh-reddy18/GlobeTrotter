import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { basic, flat } from './shared.js';
import { discard } from '../graphics/shapes.js';

export function createCrackingIce(scene) {
  const RADIUS = 2.3;
  const CRACK = 1.6;
  const OPEN = 6;
  const water = basic(0x06283c, 0.95);
  const lines = basic(0x3a7ca8, 0.9);
  let holes = [];
  let wait = 2;

  function crack(at) {
    const group = new THREE.Group();
    group.position.set(at.x, 0.12, at.z);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + Math.random();
      const line = flat(new THREE.PlaneGeometry(0.09, RADIUS * 1.1), lines);
      line.position.set(Math.sin(angle) * RADIUS * 0.5, 0, Math.cos(angle) * RADIUS * 0.5);
      line.rotation.z = angle;
      group.add(line);
    }
    const hole = flat(new THREE.CircleGeometry(RADIUS, 9), water);
    hole.visible = false;
    group.add(hole);
    scene.add(group);
    holes.push({ group, hole, age: 0, dunked: false });
  }

  return {
    update(dt, { player, level, hurt, enemies, sound }) {
      wait -= dt;
      if (wait <= 0) {
        wait = 1.8;
        const { halfWidth, minZ, maxZ } = level.arena;
        crack({
          x: THREE.MathUtils.clamp(player.x + THREE.MathUtils.randFloatSpread(12), -halfWidth, halfWidth),
          z: THREE.MathUtils.clamp(player.z + THREE.MathUtils.randFloatSpread(12), minZ, maxZ),
        });
      }
      holes = holes.filter((entry) => {
        entry.age += dt;
        const open = entry.age > CRACK;
        if (open && !entry.hole.visible) {
          entry.hole.visible = true;
          sound.play('crack');
        }
        if (open) {
          const centre = entry.group.position;
          const gap = distance(player, centre);
          // Falling in costs health once, and you haul yourself back onto the edge.
          if (gap < RADIUS) {
            if (!entry.dunked) hurt(9);
            entry.dunked = true;
            const push = RADIUS / Math.max(gap, 0.1);
            player.x = centre.x + (player.x - centre.x) * push;
            player.z = centre.z + (player.z - centre.z || 0.1) * push;
          }
          enemies.blast(centre, RADIUS * 0.7, 40 * dt);
        }
        if (entry.age < CRACK + OPEN) return true;
        discard(entry.group);
        return false;
      });
    },
    clear() {
      for (const entry of holes) discard(entry.group);
      holes = [];
      wait = 2;
    },
  };
}
