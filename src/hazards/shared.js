import * as THREE from 'three';

// Each level's twist. update(dt, ctx) gets { player, level, phase, hurt, enemies, sound, effects }.
export const flat = (geometry, material) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
};

export const basic = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });

// A hole with a broken edge, lying in x/y like CircleGeometry.
export function ragged(radius) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const r = radius * (0.88 + Math.random() * 0.22);
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  return new THREE.ShapeGeometry(shape);
}
