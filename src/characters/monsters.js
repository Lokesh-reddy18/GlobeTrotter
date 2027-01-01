import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { builder, glow, rock, shadowed, solid } from '../graphics/shapes.js';
import { createGait, STRIDE } from './gait.js';
import { eyes, golem, hyena, instance, playClip, spitter, vulture, wolf, wraith } from './library.js';

const ripple = new THREE.TorusGeometry(0.95, 0.05, 8, 40);

const rippleMaterial = new THREE.MeshBasicMaterial({ color: C.eye });

// Without a biting or striking clip, the body itself lunges.
function lunger(model) {
  let lunge = 0;
  let clock = 0;
  return (time, attack) => {
    const target = attack > 0 ? Math.sin(Math.min(1, attack) * Math.PI) : 0;
    lunge = THREE.MathUtils.damp(lunge, target, 20, Math.max(0, time - clock));
    clock = time;
    model.position.z = lunge * 0.6;
    model.rotation.x = lunge * 0.18;
  };
}

export function createWraith(ranged) {
  const source = ranged ? spitter : wraith;
  const body = instance(source.scene, ranged ? 2.5 : 2.8, ranged ? 0xe0b0ff : 0x8fe0c8);
  const group = new THREE.Group();
  const ring = new THREE.Mesh(ripple, rippleMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.15;
  group.add(body.model, ring);
  const gait = createGait(body.model, group, source.animations, STRIDE[ranged ? 'spitter' : 'wraith']);
  const lunge = lunger(body.model);
  const look = eyes(group, body.model, 'Head', 0.09, 0.2, 0.35);
  return {
    group,
    animate(time, attack = 0, drift = 0) {
      gait.step(time, drift);
      if (!ranged) lunge(time, attack);
      look();
      ring.scale.setScalar(1 + (time % 1) * 0.5);
    },
    die: gait.die,
    flash: body.flash(0xff7050),
    dispose: body.dispose,
  };
}

export function createHyena() {
  return quadruped(hyena, 1.9, 0xd8c0b0, STRIDE.hyena, [0.12, 0.12, 0.3]);
}

export function createVulture() {
  const body = instance(vulture.scene, 1);
  // The model's origin is at its feet; a flyer is positioned from mid-body, and drawn larger than life.
  body.model.position.set(0, 0, 0);
  body.model.scale.setScalar(2.3);
  body.model.position.y = -0.6;
  const holder = new THREE.Group();
  holder.add(body.model);
  const group = new THREE.Group();
  group.add(holder);
  const mixer = new THREE.AnimationMixer(body.model);
  const [flap, glide] = ['Fly', 'Glide'].map((name) => {
    const action = mixer.clipAction(THREE.AnimationClip.findByName(vulture.animations, name));
    action.play().setEffectiveWeight(name === 'Fly' ? 1 : 0);
    return action;
  });
  const beat = Math.random() * 4;
  const last = new THREE.Vector3();
  let clock = null;
  return {
    group,
    // Beats its wings to climb and by turns in level flight, glides down, and banks into a sideways drift.
    animate(time) {
      const dt = clock === null ? 0 : Math.max(0, time - clock);
      clock = time;
      const { position, rotation } = group;
      if (dt > 0) {
        const climb = (position.y - last.y) / dt;
        const drift =
          ((position.x - last.x) * Math.cos(rotation.y) - (position.z - last.z) * Math.sin(rotation.y)) / dt;
        const gliding = climb < -1 || (climb < 1 && (time + beat) % 4 > 2.4);
        glide.weight = THREE.MathUtils.damp(glide.weight, gliding ? 1 : 0, 5, dt);
        flap.weight = 1 - glide.weight;
        holder.rotation.z = THREE.MathUtils.damp(
          holder.rotation.z,
          THREE.MathUtils.clamp(-drift * 0.09, -0.6, 0.6),
          4,
          dt,
        );
        holder.rotation.x = THREE.MathUtils.damp(
          holder.rotation.x,
          THREE.MathUtils.clamp(-climb * 0.09, -0.4, 0.8),
          6,
          dt,
        );
      }
      last.copy(position);
      mixer.update(dt);
    },
    flash: body.flash(0xff7050),
    dispose: body.dispose,
  };
}

export function createGuardian() {
  const body = instance(golem.scene, 7, 0x8a6058);
  const orbit = builder();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    orbit.add(rock(0.3 + (i % 3) * 0.14, 1), C.rock, [Math.cos(angle) * 4.4, (i % 2) * 1.2, Math.sin(angle) * 2.6]);
  }
  const rocks = shadowed(orbit.geometry(), solid());
  const core = glow(C.lava, 2);
  core.position.set(0, 4.4, 1.6);
  const group = new THREE.Group();
  group.add(body.model, rocks, core);
  const gait = createGait(body.model, group, golem.animations, STRIDE.golem);
  const look = eyes(group, body.model, 'Head', 0.22, 0.6, 0.9);
  return {
    group,
    animate(time, charging) {
      gait.step(time);
      look();
      rocks.rotation.y = time * 0.9;
      rocks.position.y = 2.5 + Math.sin(time * 2) * 0.4;
      core.scale.setScalar(charging ? 7 : 2 + Math.sin(time * 4) * 0.4);
    },
    flash: body.flash(0x802010),
  };
}

function quadruped(source, height, tint, stride, eye) {
  const body = instance(source.scene, height, tint);
  const group = new THREE.Group();
  group.add(body.model);
  const gait = createGait(body.model, group, source.animations, stride);
  const lunge = lunger(body.model);
  const look = eyes(group, body.model, 'head', ...eye);
  return {
    group,
    animate(time, attack = 0, drift = 0) {
      gait.step(time, drift);
      lunge(time, attack);
      look();
    },
    die: gait.die,
    flash: body.flash(0xff7050),
    dispose: body.dispose,
  };
}

export const createWolf = () => quadruped(wolf, 1.7, 0x9aa0b8, STRIDE.wolf, [0.09, 0.12, 0.28]);

// The dogs stay put relative to the sled, so they always run.
export function createSledDog() {
  const body = instance(wolf.scene, 1.5, 0xd9b48a);
  const group = new THREE.Group();
  group.add(body.model);
  const mixer = playClip(body.model, wolf.animations, 'run');
  // Faster than recorded, so the paws keep up with the ice rushing past.
  return { group, animate: (time) => mixer.setTime(time * 1.4) };
}

export function createOwl() {
  const owl = createVulture();
  // Dark feathers cannot be tinted white, so a steady pale glow stands in for snow plumage.
  owl.group.traverse((part) => {
    if (!part.isMesh || !part.material.emissive) return;
    part.material.userData.glow = 0x8a90a8;
    part.material.emissive.setHex(0x8a90a8);
  });
  return owl;
}
