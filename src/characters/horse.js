import * as THREE from 'three';
import { findBone } from '../core/assets.js';
import { horse, instance } from './library.js';

const LEGS = [
  { bones: ['L Thigh', 'L Calf', 'L Foot'], phase: 0, fold: 1 },
  { bones: ['R Thigh', 'R Calf', 'R Foot'], phase: 0.7, fold: 1 },
  { bones: ['L UpperArm', 'L Forearm', 'L Hand'], phase: 3.1, fold: -1 },
  { bones: ['R UpperArm', 'R Forearm', 'R Hand'], phase: 3.8, fold: -1 },
];

export function createHorseBody() {
  const body = instance(horse, 3.1);
  const group = new THREE.Group();
  group.add(body.model);
  const bone = (name) => findBone(body.model, `horse ${name}`);
  const legs = LEGS.map((leg) => ({ ...leg, bones: leg.bones.map(bone) }));
  const neck = bone('Neck');
  const tail = bone('Tail');
  const pelvis = bone('Pelvis');
  const rest = [neck, tail, ...legs.flatMap((leg) => leg.bones)].map((b) => [b, b.quaternion.clone()]);

  const axis = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  const world = new THREE.Quaternion();
  const parentWorld = new THREE.Quaternion();
  const delta = new THREE.Quaternion();

  // Rotates a bone about the horse's side-to-side axis, whatever the rig's local axes are.
  function swing(target, angle) {
    target.updateWorldMatrix(true, false);
    group.getWorldQuaternion(facing);
    delta.setFromAxisAngle(axis.set(1, 0, 0).applyQuaternion(facing), angle);
    target.getWorldQuaternion(world).premultiply(delta);
    target.parent.getWorldQuaternion(parentWorld).invert();
    target.quaternion.copy(parentWorld.multiply(world));
  }

  let gait = 0;
  return {
    group,
    // `pace` runs from 0 (standing) to 1 (full gallop). Returns how far the saddle bobs.
    animate(dt, pace) {
      gait += dt * (3 + pace * 11);
      for (const [b, quaternion] of rest) b.quaternion.copy(quaternion);
      const reach = Math.min(1, pace * 1.5);
      for (const {
        bones: [upper, lower, foot],
        phase,
        fold,
      } of legs) {
        const step = gait + phase;
        const lift = Math.max(0, -Math.cos(step)) * reach;
        swing(upper, Math.sin(step) * 0.5 * reach);
        swing(lower, lift * 0.9 * fold);
        swing(foot, lift * 0.6 * fold);
      }
      swing(neck, Math.sin(gait) * 0.12 * pace + Math.sin(gait * 0.4) * 0.03);
      swing(tail, -0.75 + Math.sin(gait * 0.7) * 0.15);
      return Math.abs(Math.sin(gait)) * 0.16 * pace;
    },
    seatHeight() {
      group.updateWorldMatrix(true, true);
      return group.worldToLocal(pelvis.getWorldPosition(new THREE.Vector3())).y;
    },
  };
}
