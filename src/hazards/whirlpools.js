import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { basic, flat } from './shared.js';

export function createWhirlpools(scene) {
  const PULL = 4.5;
  const pools = Array.from({ length: 2 }, () => {
    const group = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const arc = flat(
        new THREE.TorusGeometry(0.8 + i * 0.8, 0.07, 6, 40, Math.PI * 1.4),
        basic(0xbfe8ff, 0.5 - i * 0.08),
      );
      arc.rotation.z = i * 1.7;
      group.add(arc);
    }
    group.add(flat(new THREE.CircleGeometry(1.3, 32), basic(0x02111e, 0.75)));
    group.visible = false;
    scene.add(group);
    return { group, age: 0 };
  });
  let time = 0;

  return {
    update(dt, { player, level, hurt, sinking }) {
      time += dt;
      pools.forEach((pool, i) => {
        const { group } = pool;
        pool.age -= dt;
        if (pool.age <= 0) {
          pool.age = 11 + i * 3;
          const { halfWidth, minZ, maxZ } = level.arena;
          group.position.set(
            (i ? 1 : -1) * THREE.MathUtils.randFloat(3, halfWidth - 2),
            0.15,
            THREE.MathUtils.randFloat(minZ + 3, maxZ - 5),
          );
          group.visible = true;
        }
        group.children.forEach((arc, k) => (arc.rotation.z += dt * (4 - k * 0.6)));
        const gap = distance(player, group.position);
        if (gap > PULL || gap < 0.05) return;
        const drag = (1 - gap / PULL) * 7 * dt;
        player.x += ((group.position.x - player.x) / gap) * drag;
        player.z += ((group.position.z - player.z) / gap) * drag;
        if (gap < 1.4 && sinking(time)) hurt(5);
      });
    },
    clear() {
      for (const pool of pools) {
        pool.age = 0;
        pool.group.visible = false;
      }
    },
  };
}
