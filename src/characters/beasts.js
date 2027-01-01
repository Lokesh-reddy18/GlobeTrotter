import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { builder, createShard, glowing, rock } from '../graphics/shapes.js';
import { instance, lion, rhino } from './library.js';

// Lion and rhino play their own idle, walk and run, picked by how fast the game is moving them.
function animal(source, height, tint, natural) {
  const body = instance(source.scene, height, tint);
  const holder = new THREE.Group();
  holder.add(body.model);
  const group = new THREE.Group();
  group.add(holder);
  const mixer = new THREE.AnimationMixer(body.model);
  const actions = Object.fromEntries(
    ['Idle', 'Walk', 'Run'].map((name) => {
      const action = mixer.clipAction(THREE.AnimationClip.findByName(source.animations, name));
      action.play().setEffectiveWeight(name === 'Idle' ? 1 : 0);
      return [name, action];
    }),
  );
  // Speeds at which the walk and run clips keep the feet planted, at this size.
  const walk = natural.walk * body.model.scale.x;
  const run = natural.run * body.model.scale.x;
  const last = new THREE.Vector3();
  let clock = null;
  return {
    group,
    holder,
    flash: body.flash(0x802010),
    step(time) {
      const dt = clock === null ? 0 : time - clock;
      clock = time;
      const speed = dt > 0 ? Math.hypot(group.position.x - last.x, group.position.z - last.z) / dt : 0;
      last.copy(group.position);
      const gait = speed < 0.3 ? 'Idle' : speed < (walk + run) / 2 ? 'Walk' : 'Run';
      for (const [name, action] of Object.entries(actions)) {
        action.weight = THREE.MathUtils.damp(action.weight, name === gait ? 1 : 0, 12, dt);
      }
      actions.Walk.timeScale = THREE.MathUtils.clamp(speed / walk, 0.6, 2.2);
      actions.Run.timeScale = THREE.MathUtils.clamp(speed / run, 0.7, 2.2);
      mixer.update(dt);
    },
  };
}

export function createLion() {
  const beast = animal(lion, 2.4, null, { walk: 0.95, run: 4.7 });
  return {
    group: beast.group,
    // `crouch` 0 → 1 sinks it before a spring; `pitch` tips it through the leap.
    animate(time, crouch = 0, pitch = 0) {
      beast.step(time);
      beast.holder.position.y = -crouch * 0.35;
      beast.holder.rotation.x = pitch;
    },
    flash: beast.flash,
  };
}

export function createRhino() {
  const beast = animal(rhino, 4, null, { walk: 0.7, run: 4.1 });
  const shard = createShard();
  shard.scale.set(0.4, 0.7, 0.4);
  shard.position.set(0, 3.7, -0.9);
  const stars = builder();
  for (let i = 0; i < 3; i++) stars.add(rock(0.24), C.flame, [Math.cos(i * 2.1) * 1.1, 0, Math.sin(i * 2.1) * 1.1]);
  const dizzy = new THREE.Mesh(stars.geometry(), glowing());
  dizzy.position.set(0, 4.4, 2.6);
  dizzy.visible = false;
  beast.holder.add(shard);
  beast.group.add(dizzy);
  return {
    group: beast.group,
    animate(time, state) {
      beast.step(time);
      // Head down and trembling is the warning before a charge.
      const windup = state === 'windup';
      beast.holder.rotation.x = windup ? 0.12 : 0;
      beast.holder.rotation.z = windup ? Math.sin(time * 30) * 0.04 : 0;
      shard.rotation.y = time * 1.5;
      dizzy.visible = state === 'dazed';
      dizzy.rotation.y = time * 5;
    },
    flash: beast.flash,
  };
}
