import * as THREE from 'three';

const GRAVITY = 14;

export function createEffects(scene) {
  const geometry = new THREE.TetrahedronGeometry(0.11);
  const materials = new Map();
  const bits = [];
  const remove = (i) => {
    scene.remove(bits[i].mesh);
    bits.splice(i, 1);
  };

  let shock = 0;

  return {
    // How hard the latest blow landed, 0 to 1; the game loop turns it into a pause and a shake.
    impact(strength) {
      shock = Math.max(shock, strength);
    },
    takeImpact() {
      const strength = shock;
      shock = 0;
      return strength;
    },
    burst(at, color, count) {
      if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color }));
      for (let n = 0; n < count; n++) {
        const mesh = new THREE.Mesh(geometry, materials.get(color));
        mesh.position.set(at.x, Math.max(at.y, 1), at.z);
        const velocity = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() * 0.8 + 0.2,
          Math.random() - 0.5,
        ).multiplyScalar(9);
        scene.add(mesh);
        bits.push({ mesh, velocity, life: 0.6 });
      }
    },
    update(dt) {
      for (let i = bits.length - 1; i >= 0; i--) {
        const bit = bits[i];
        bit.life -= dt;
        bit.velocity.y -= GRAVITY * dt;
        bit.mesh.position.addScaledVector(bit.velocity, dt);
        bit.mesh.rotation.x += dt * 9;
        if (bit.life <= 0) remove(i);
      }
    },
    clear() {
      for (let i = bits.length - 1; i >= 0; i--) remove(i);
    },
  };
}
