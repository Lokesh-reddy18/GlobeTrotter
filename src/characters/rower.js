import * as THREE from 'three';
import { findBone } from '../core/assets.js';
import { createMandakini } from './people.js';
import { aimBone, reach } from './motion.js';

// Mandakini on the bench, facing the stern as a rower does, with her hands on the two oar handles.
export function createRower(seat) {
  const object = createMandakini();
  const bones = Object.fromEntries(
    [
      'Pelvis',
      'Spine1',
      'Head',
      'LThigh',
      'LCalf',
      'LFoot',
      'RThigh',
      'RCalf',
      'RFoot',
      'LUpperArm',
      'LForearm',
      'LHand',
      'RUpperArm',
      'RForearm',
      'RHand',
    ].map((name) => [name, findBone(object, `Bip01${name}`)]),
  );
  const rest = Object.values(bones).map((bone) => [bone, bone.quaternion.clone()]);
  object.updateWorldMatrix(true, true);
  object.position.set(0, seat.y - object.worldToLocal(bones.Pelvis.getWorldPosition(new THREE.Vector3())).y, seat.z);
  const grip = new THREE.Vector3();

  return {
    object,
    // `hands` are the oar handles in the boat's space; `lean` tips her back and forth with the stroke.
    animate(hands, lean) {
      for (const [bone, quaternion] of rest) bone.quaternion.copy(quaternion);
      aimBone(object, bones.Spine1, bones.Head, [0, 1, lean]);
      for (const [name, x] of [
        ['L', 1],
        ['R', -1],
      ]) {
        aimBone(object, bones[`${name}Thigh`], bones[`${name}Calf`], [0.2 * x, -0.05, 1]);
        aimBone(object, bones[`${name}Calf`], bones[`${name}Foot`], [0.02 * x, -1, 0.35]);
        grip.copy(hands[x > 0 ? 1 : 0]).sub(object.position);
        reach(object, bones[`${name}UpperArm`], bones[`${name}Forearm`], bones[`${name}Hand`], grip, [x, -0.7, -0.4]);
      }
    },
  };
}
