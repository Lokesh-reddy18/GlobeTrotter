import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { box, builder, shadowed, surface } from '../graphics/shapes.js';

// A broad stone landing laid over the river, for the parts of the finale fought on dry ground.
export function createTerrace(scene) {
  const b = builder();
  for (let x = -15; x <= 15; x += 3) {
    for (let z = -63; z <= 30; z += 3) {
      b.add(box(2.96, 0.5, 2.96), (x / 3 + z / 3) % 2 ? C.stone : C.sand, [x, -0.19, z]);
    }
  }
  b.add(new THREE.TorusGeometry(9, 0.18, 8, 64), C.red, [0, 0.08, 0], [Math.PI / 2, 0, 0], [1, 1, 0.2]);
  scene.add(shadowed(b.geometry(), surface('masonry', 0.2, 1)));
  return { update() {} };
}
