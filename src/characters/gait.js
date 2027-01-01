import * as THREE from 'three';
import { findBone } from '../core/assets.js';
import { aimBone } from './motion.js';

// [walk, run] speeds at which each model's own clips keep the feet planted, at its native size.
export const STRIDE = {
  wraith: [2.05, 5],
  spitter: [1.6, 4.4],
  golem: [2.5, 7],
  hyena: [1.1, 6.2],
  rhino: [0.7, 4.1],
  wolf: [1.65, 8],
  yeti: [1.75, 5],
  knight: [1.65, 4.5],
  spearman: [1.47, 4],
  wizard: [1.55, 4.5],
  lion: [0.95, 4.7],
};

export function chooseGait(speed, walk, run) {
  if (speed < 0.3) return { name: 'idle', rate: 1 };
  if (speed < walk * 2) return { name: 'walk', rate: THREE.MathUtils.clamp(speed / walk, 0.4, 2.2) };
  return { name: 'run', rate: THREE.MathUtils.clamp(speed / run, 0.5, 2.2) };
}

export const turnToward = (object, angle, dt, sharpness = 9) => {
  const turn = angle - object.rotation.y;
  object.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-sharpness * dt));
};

const stands = new WeakMap();

// Most of the humanoid models only walk and run, so a standing, breathing pose is made from the walk.
function standClip(model, animations) {
  if (stands.has(animations)) return stands.get(animations);
  const walk = THREE.AnimationClip.findByName(animations, 'walk');
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(walk).play();
  mixer.setTime(walk.duration * 0.25);
  for (const [side, x] of [
    ['Left', 1],
    ['Right', -1],
  ]) {
    const bone = (name) => findBone(model, `${side}${name}`);
    aimBone(model, bone('UpLeg'), bone('Leg'), [0.07 * x, -1, 0]);
    aimBone(model, bone('Leg'), bone('Foot'), [0.02 * x, -1, -0.03]);
    aimBone(model, bone('Arm'), bone('ForeArm'), [0.3 * x, -1, 0]);
    aimBone(model, bone('ForeArm'), bone('Hand'), [0.15 * x, -1, 0.25]);
  }
  const spine = findBone(model, 'Spine');
  const breath = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.05);
  const tracks = [];
  model.traverse((bone) => {
    if (!bone.isBone) return;
    const still = bone.quaternion.toArray();
    const out = bone === spine ? bone.quaternion.clone().multiply(breath).toArray() : still;
    const position = bone.position.toArray();
    tracks.push(
      new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, [0, 1.5, 3], [...still, ...out, ...still]),
    );
    tracks.push(new THREE.VectorKeyframeTrack(`${bone.name}.position`, [0, 3], [...position, ...position]));
  });
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  const clip = new THREE.AnimationClip('idle', 3, tracks);
  stands.set(animations, clip);
  return clip;
}

// Cross-fades idle, walk and run by how fast the game is actually moving `group`.
export function createGait(model, group, animations, [walk, run]) {
  const find = (name) => animations.find((clip) => clip.name.toLowerCase() === name);
  const idle = find('idle') ?? standClip(model, animations);
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(
    Object.entries({ idle, walk: find('walk'), run: find('run') }).map(([name, clip]) => {
      const action = mixer.clipAction(clip);
      action.play().setEffectiveWeight(name === 'idle' ? 1 : 0);
      return [name, action];
    }),
  );
  // Out of step with one another, so a pack does not march.
  mixer.update(Math.random() * 2);
  const size = model.scale.x;
  const last = new THREE.Vector3();
  let clock = null;
  let speed = 0;
  let death = null;
  return {
    // `drift` is ground speed the position does not show, as when the world scrolls past.
    step(time, drift = 0) {
      const dt = clock === null ? 0 : Math.max(0, time - clock);
      clock = time;
      if (death) return mixer.update(dt);
      if (dt > 0) {
        const moved = Math.hypot(group.position.x - last.x, group.position.z - last.z) / dt + drift;
        speed = THREE.MathUtils.damp(speed, moved, 10, dt);
      }
      last.copy(group.position);
      const gait = chooseGait(speed, walk * size, run * size);
      for (const [name, action] of Object.entries(actions)) {
        action.weight = THREE.MathUtils.damp(action.weight, name === gait.name ? 1 : 0, 10, dt);
        if (name === gait.name) action.timeScale = gait.rate;
      }
      mixer.update(dt);
    },
    // Returns how long the fall takes, or 0 when the model has no clip for it.
    die() {
      const clip = find('death');
      if (!clip) return 0;
      for (const action of Object.values(actions)) action.fadeOut(0.15);
      death = mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce).fadeIn(0.15).play();
      death.clampWhenFinished = true;
      return clip.duration;
    },
  };
}
