import * as THREE from 'three';
import { loadJson } from '../core/assets.js';

// Captured movement (Microsoft Rocketbox), played onto any model with the same "Bip01" skeleton.
export async function loadMotion(file) {
  const { duration, tracks } = await loadJson(file);
  let distance = 0;
  const sampled = tracks.map(({ name, times, values }) => {
    const [node, property] = name.split('.');
    // The only position kept is the hips': its height is used, and how far it travels sets the stride.
    if (property === 'position') distance = Math.abs(values.at(-1) - values[2]);
    const Track = property === 'position' ? THREE.VectorKeyframeTrack : THREE.QuaternionKeyframeTrack;
    return { node, property, sample: new Track(name, times, values).createInterpolant() };
  });
  return { duration, distance, tracks: sampled };
}

// Sampled by hand rather than with an AnimationMixer, because the arms are re-posed on top each frame.
export function createPoser(model) {
  const nodes = new Map();
  model.traverse((node) => nodes.set(node.name, node));
  const q = new THREE.Quaternion();
  // `phase` runs 0 → 1 through the clip; `weight` blends it over what is already posed.
  return (motion, phase, weight = 1) => {
    if (weight <= 0.001) return;
    const time = THREE.MathUtils.euclideanModulo(phase, 1) * motion.duration;
    for (const { node, property, sample } of motion.tracks) {
      const bone = nodes.get(node);
      if (!bone) continue;
      const value = sample.evaluate(time);
      if (property === 'position') bone.position.y = THREE.MathUtils.lerp(bone.position.y, value[1], weight);
      else bone.quaternion.slerp(q.fromArray(value), weight);
    }
  };
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const delta = new THREE.Quaternion();
const world = new THREE.Quaternion();
const parentWorld = new THREE.Quaternion();
const facing = new THREE.Quaternion();

// Swings `bone` until the line to `child` points along `direction` (in `frame`'s space), whatever the rig's local axes are.
export function aimBone(frame, bone, child, direction) {
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(from);
  child.getWorldPosition(to).sub(from).normalize();
  frame.getWorldQuaternion(facing);
  delta.setFromUnitVectors(
    to,
    from
      .set(...direction)
      .normalize()
      .applyQuaternion(facing),
  );
  bone.getWorldQuaternion(world).premultiply(delta);
  bone.parent.getWorldQuaternion(parentWorld).invert();
  bone.quaternion.copy(parentWorld.multiply(world));
}

// Two-bone reach: bends an arm or leg so its end lands on `target`, with the middle joint toward `pole`.
const root = new THREE.Vector3();
const mid = new THREE.Vector3();
const end = new THREE.Vector3();
const toward = new THREE.Vector3();
const side = new THREE.Vector3();
export function reach(frame, upper, lower, tip, target, pole) {
  upper.updateWorldMatrix(true, true);
  frame.worldToLocal(upper.getWorldPosition(root));
  frame.worldToLocal(lower.getWorldPosition(mid));
  frame.worldToLocal(tip.getWorldPosition(end));
  const a = root.distanceTo(mid);
  const b = mid.distanceTo(end);
  toward.subVectors(target, root);
  const length = THREE.MathUtils.clamp(toward.length(), Math.abs(a - b) + 0.01, a + b - 0.01);
  toward.normalize();
  side
    .set(...pole)
    .addScaledVector(toward, -side.dot(toward))
    .normalize();
  const along = (a * a + length * length - b * b) / (2 * length);
  mid
    .copy(toward)
    .multiplyScalar(along)
    .addScaledVector(side, Math.sqrt(a * a - along * along));
  end.copy(toward).multiplyScalar(length).sub(mid);
  aimBone(frame, upper, lower, mid.toArray());
  aimBone(frame, lower, tip, end.toArray());
}
