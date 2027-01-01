import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { builder, createShard, glowing, rock } from '../graphics/shapes.js';
import { createGait, STRIDE } from './gait.js';
import { instance, lion, rhino } from './library.js';

// Lion and rhino play their own idle, walk and run, and flinch when struck.
function animal(source, height, tint, stride) {
  const body = instance(source.scene, height, tint);
  const holder = new THREE.Group();
  holder.add(body.model);
  const group = new THREE.Group();
  group.add(holder);
  const gait = createGait(body.model, group, source.animations, stride);
  const flash = body.flash(0x802010);
  let struck = false;
  let flinch = 0;
  let clock = 0;
  return {
    group,
    holder,
    flash(on) {
      if (on && !struck) flinch = 1;
      struck = on;
      flash(on);
    },
    // `squash` 0 → 1 flattens the body, as on landing.
    step(time, squash = 0) {
      const dt = Math.max(0, time - clock);
      clock = time;
      gait.step(time);
      flinch = THREE.MathUtils.damp(flinch, 0, 9, dt);
      body.model.position.z = -flinch * 0.25;
      holder.scale.set(1 + squash * 0.05, 1 - squash * 0.14 - flinch * 0.05, 1);
    },
  };
}

export function createLion() {
  const beast = animal(lion, 2.4, null, STRIDE.lion);
  const { holder } = beast;
  let airborne = false;
  let landing = 0;
  let clock = 0;
  return {
    group: beast.group,
    // `crouch` 0 → 1 sinks it before a spring; `pitch` tips it through the leap.
    animate(time, crouch = 0, pitch = 0) {
      const dt = Math.max(0, time - clock);
      clock = time;
      const leaping = beast.group.position.y > 0.05;
      if (airborne && !leaping) landing = 1;
      airborne = leaping;
      landing = THREE.MathUtils.damp(landing, 0, 8, dt);
      beast.step(time, landing);
      holder.position.y = THREE.MathUtils.damp(holder.position.y, -crouch * 0.35, 20, dt);
      holder.rotation.x = THREE.MathUtils.damp(holder.rotation.x, pitch, 18, dt);
    },
    flash: beast.flash,
  };
}

export function createRhino() {
  const beast = animal(rhino, 4, null, STRIDE.rhino);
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
  let before = null;
  let jolt = 0;
  let clock = 0;
  return {
    group: beast.group,
    animate(time, state) {
      const dt = Math.max(0, time - clock);
      clock = time;
      // Hitting a rock, or skidding to a stop, throws its weight forward.
      if (state !== before && (state === 'dazed' || state === 'stumble')) jolt = state === 'dazed' ? 1 : 0.6;
      before = state;
      jolt = THREE.MathUtils.damp(jolt, 0, 4, dt);
      beast.step(time, jolt);
      // Head down and trembling is the warning before a charge.
      const windup = state === 'windup';
      const pitch = windup ? 0.14 : state === 'charge' ? 0.08 : jolt * 0.2;
      beast.holder.rotation.x = THREE.MathUtils.damp(beast.holder.rotation.x, pitch, 10, dt);
      beast.holder.rotation.z = windup ? Math.sin(time * 30) * 0.04 : 0;
      shard.rotation.y = time * 1.5;
      dizzy.visible = state === 'dazed';
      dizzy.rotation.y = time * 5;
    },
    flash: beast.flash,
  };
}
