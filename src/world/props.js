import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { builder, cone, cylinder, glowPoints, glowing, rock } from '../graphics/shapes.js';

const COUNT = 45;
const FAR = -60;
const NEAR = 24;

export function createFloatingDiyas(scene) {
  const b = builder();
  b.add(cylinder(0.24, 0.12, 0.16, 7), C.brick);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    b.add(
      rock(0.12),
      i % 2 ? C.saffron : C.gold,
      [Math.cos(angle) * 0.3, -0.02, Math.sin(angle) * 0.3],
      [],
      [1, 0.4, 1],
    );
  }
  b.add(cone(0.08, 0.26, 4), C.flame, [0, 0.2, 0]);

  const mesh = new THREE.InstancedMesh(b.geometry(), glowing(), COUNT);
  const start = Array.from({ length: COUNT }, () => [
    THREE.MathUtils.randFloatSpread(29),
    THREE.MathUtils.randFloat(FAR, NEAR),
  ]);
  const halos = glowPoints(new Float32Array(COUNT * 3), C.flame, 1.5);
  const halo = halos.geometry.attributes.position;
  mesh.frustumCulled = false;
  scene.add(mesh, halos);

  const matrix = new THREE.Matrix4();
  let time = 0;
  return {
    update(dt) {
      time += dt;
      start.forEach(([x, z], i) => {
        const driftedZ = FAR + ((z - FAR + time * 0.6) % (NEAR - FAR));
        const y = 0.2 + Math.sin(time * 1.7 + i) * 0.07;
        matrix.setPosition(x + Math.sin(time * 0.3 + i) * 0.6, y, driftedZ);
        mesh.setMatrixAt(i, matrix);
        halo.setXYZ(i, x + Math.sin(time * 0.3 + i) * 0.6, y + 0.25, driftedZ);
      });
      mesh.instanceMatrix.needsUpdate = true;
      halo.needsUpdate = true;
    },
  };
}
