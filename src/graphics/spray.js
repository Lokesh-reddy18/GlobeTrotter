import * as THREE from 'three';
import { glowPoints } from './shapes.js';

// Flecks thrown up and back along +z: snow, water or dust.
export function createSpray({ color, size, width, dust = false }) {
  const flecks = Array.from({ length: 90 }, (_, i) => ({ age: i / 90, side: i % 2 ? 1 : -1 }));
  const points = glowPoints(
    flecks.flatMap(() => [0, -5, 0]),
    color,
    size,
  );
  // Dust hides what is behind it rather than lighting it up.
  if (dust) Object.assign(points.material, { blending: THREE.NormalBlending, opacity: 0.8 });
  const full = points.material.opacity;
  return {
    points,
    update(dt, strength) {
      points.visible = strength > 0.02;
      points.material.opacity = full * Math.min(1, strength);
      const at = points.geometry.attributes.position;
      flecks.forEach((fleck, i) => {
        fleck.age = (fleck.age + dt * 2.2) % 1;
        const t = fleck.age;
        at.setXYZ(
          i,
          fleck.side * (width + t * (0.4 + (i % 7) * 0.12)),
          0.1 + Math.sin(t * Math.PI) * (0.3 + (i % 5) * 0.1),
          t * 4,
        );
      });
      at.needsUpdate = true;
    },
  };
}
