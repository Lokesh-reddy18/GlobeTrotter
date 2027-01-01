import * as THREE from 'three';

// Each level's twist. update(dt, ctx) gets { player, level, phase, hurt, enemies, sound, effects }.
export const flat = (geometry, material) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
};

export const basic = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
