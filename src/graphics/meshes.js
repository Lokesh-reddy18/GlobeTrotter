import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { box, builder, cone, cylinder, glow, rock, shadowed, solid } from './shapes.js';

const once = (make) => {
  let value;
  return () => (value ??= make());
};

export const arrowGeometry = once(() => {
  const b = builder();
  b.add(box(0.07, 0.07, 1.2), C.cream);
  b.add(cone(0.14, 0.4, 4), C.flame, [0, 0, 0.75], [Math.PI / 2, 0, 0]);
  b.add(box(0.3, 0.02, 0.3), C.saffron, [0, 0, -0.5]);
  b.add(box(0.02, 0.3, 0.3), C.saffron, [0, 0, -0.5]);
  return b.geometry();
});

export function createFireball() {
  const ball = new THREE.Mesh(rock(0.7), new THREE.MeshBasicMaterial({ color: C.lava }));
  ball.add(glow(C.flame, 4));
  return ball;
}

export function createWarningRing(radius) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.8, radius, 56),
    new THREE.MeshBasicMaterial({ color: C.lava, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

export function createChargeLane(width, length) {
  const geometry = new THREE.PlaneGeometry(width, length);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, length / 2);
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ color: C.lava, transparent: true, opacity: 0.35, depthWrite: false }),
  );
}

// Lies along +y, like the one in the hero's hand.
export function createSpearMesh() {
  const b = builder();
  b.add(cylinder(0.04, 0.045, 2, 8), C.wood);
  b.add(cone(0.11, 0.4, 8), C.cream, [0, 1.15, 0]);
  return shadowed(b.geometry(), solid());
}
