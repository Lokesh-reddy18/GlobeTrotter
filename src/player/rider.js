import * as THREE from 'three';
import { createRudhra } from '../characters/rudhra.js';

export function createRider(stance, seat) {
  const object = new THREE.Group();
  const rudhra = createRudhra();
  object.add(rudhra.object);
  object.position.y = seat;
  return {
    object,
    hip: rudhra.hip,
    animate(dt, pose) {
      rudhra.update(dt, { ...pose, stance });
    },
  };
}
