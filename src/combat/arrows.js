import * as THREE from 'three';
import { ARROW } from '../config/tuning.js';
import { arrowGeometry } from '../graphics/meshes.js';
import { glowing } from '../graphics/shapes.js';

export function createArrows(scene) {
  const material = glowing();
  const live = [];

  const remove = (i) => {
    scene.remove(live[i].mesh);
    live.splice(i, 1);
  };

  return {
    fire(x, y, z, dirX, dirZ) {
      const mesh = new THREE.Mesh(arrowGeometry(), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.atan2(dirX, dirZ);
      scene.add(mesh);
      live.push({ mesh, dirX, dirZ, life: ARROW.life });
    },
    // `hit(position)` returns true when the arrow struck something.
    update(dt, hit) {
      for (let i = live.length - 1; i >= 0; i--) {
        const arrow = live[i];
        arrow.life -= dt;
        arrow.mesh.position.y = THREE.MathUtils.damp(arrow.mesh.position.y, ARROW.height, 8, dt);
        arrow.mesh.position.x += arrow.dirX * ARROW.speed * dt;
        arrow.mesh.position.z += arrow.dirZ * ARROW.speed * dt;
        if (arrow.life <= 0 || hit(arrow.mesh.position)) remove(i);
      }
    },
    clear() {
      for (let i = live.length - 1; i >= 0; i--) remove(i);
    },
  };
}
