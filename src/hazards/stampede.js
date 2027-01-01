import * as THREE from 'three';
import { createHorseBody } from '../characters/horse.js';
import { distance } from '../core/geometry.js';
import { createChargeLane } from '../graphics/meshes.js';

export function createStampede(scene) {
  const WARNING = 2;
  const SPEED = 24;
  const herd = Array.from({ length: 7 }, (_, i) => {
    const horse = createHorseBody();
    horse.group.rotation.y = Math.PI / 2;
    horse.group.visible = false;
    scene.add(horse.group);
    return { horse, offset: i * 3.2 + (i % 3), side: (i % 3) - 1 };
  });
  const lane = createChargeLane(6, 70);
  lane.rotation.y = Math.PI / 2;
  lane.visible = false;
  scene.add(lane);
  let wait = 9;
  let age = 0;
  let running = false;
  let struck = false;
  let row = 0;

  const stop = () => {
    running = false;
    lane.visible = false;
    for (const { horse } of herd) horse.group.visible = false;
  };

  return {
    update(dt, { player, level, phase, hurt, enemies, sound }) {
      if (!running) {
        wait -= dt;
        if (wait > 0 || phase !== 'wave') return;
        running = true;
        struck = false;
        age = 0;
        row = THREE.MathUtils.clamp(
          player.z + THREE.MathUtils.randFloatSpread(6),
          level.arena.minZ + 3,
          level.arena.maxZ - 3,
        );
        lane.position.set(-35, 0.3, row);
        lane.visible = true;
        sound.play('alert');
        return;
      }
      age += dt;
      if (age < WARNING) return;
      let last = 0;
      for (const { horse, offset, side } of herd) {
        const x = -34 + (age - WARNING) * SPEED - offset;
        last = x;
        horse.group.visible = x > -34 && x < 36;
        horse.group.position.set(x, 0, row + side * 1.8);
        horse.animate(dt, 1);
        if (!horse.group.visible) continue;
        if (!struck && distance(horse.group.position, player) < 2) {
          struck = true;
          hurt(15);
        }
        enemies.blast(horse.group.position, 1.8, 60);
      }
      if (last > 36) {
        stop();
        wait = 13;
      }
    },
    clear() {
      stop();
      wait = 9;
    },
  };
}
