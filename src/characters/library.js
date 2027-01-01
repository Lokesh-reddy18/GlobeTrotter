import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { findBone, loadFbx, loadGlb, textured } from '../core/assets.js';
import { COLORS as C } from '../config/palette.js';
import { glow } from '../graphics/shapes.js';
import { drape } from './saree.js';

const horseCoat = textured('models/animals/horse.jpg');
const reins = textured('models/animals/reins.jpg');

// Loaded before the game starts, so nothing can attack while still invisible.
const mandaBody = textured('models/heroes/mandakini-body.jpg');
const mandaHead = textured('models/heroes/mandakini-head.jpg');
const mandaHair = textured('models/heroes/mandakini-hair.png');
Object.assign(mandaHair, { alphaTest: 0.5, side: THREE.DoubleSide });

const GLB = [
  'enemies/wraith',
  'enemies/spitter',
  'enemies/golem',
  'animals/hyena',
  'animals/vulture',
  'animals/rhino',
  'animals/wolf',
  'enemies/yeti',
  'enemies/knight',
  'enemies/spearman',
  'enemies/wizard',
  'animals/lion',
];

export const [horse, mandakini, ...glbs] = await Promise.all([
  loadFbx('models/animals/horse.fbx', (name) => (/rein/i.test(name) ? reins : horseCoat)),
  loadFbx('models/heroes/mandakini.fbx', (name) =>
    /opacity/i.test(name) ? mandaHair : /head/i.test(name) ? mandaHead : mandaBody,
  ),
  ...GLB.map((name) => loadGlb(`models/${name}.glb`)),
]);

drape(mandakini);

export const [wraith, spitter, golem, hyena, vulture, rhino, wolf, yeti, knight, spearman, wizard, lion] = glbs;

// Scales a clone to `height` and stands it on the ground, keeping its own materials so one can flash alone.
export function instance(source, height, tint) {
  const model = clone(source);
  // Skinned bounds are read from the bones, which need their world matrices first.
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const scale = height / (bounds.max.y - bounds.min.y);
  model.scale.multiplyScalar(scale);
  model.position.y = -bounds.min.y * scale;
  const materials = [];
  model.traverse((part) => {
    if (!part.isMesh) return;
    const own = [part.material].flat().map((material) => material.clone());
    for (const material of own) if (tint) material.color.multiply(new THREE.Color(tint));
    part.material = Array.isArray(part.material) ? own : own[0];
    materials.push(...own);
  });
  return {
    model,
    flash: (color) => (on) => materials.forEach((m) => m.emissive.setHex(on ? color : (m.userData.glow ?? 0))),
    materials,
    dispose: () => materials.forEach((m) => m.dispose()),
  };
}

export function playClip(model, animations, name) {
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).play();
  return mixer;
}

export function eyes(group, model, boneName, spread, forward, size) {
  const head = findBone(model, boneName);
  const pair = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = glow(C.eye, size);
    eye.position.set(side * spread, 0, forward);
    pair.add(eye);
  }
  group.add(pair);
  return () => {
    head.updateWorldMatrix(true, false);
    group.worldToLocal(head.getWorldPosition(pair.position));
  };
}
