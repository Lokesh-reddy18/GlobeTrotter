import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { builder, glow, rock, shadowed, solid } from '../graphics/shapes.js';
import { eyes, golem, hyena, instance, playClip, spitter, vulture, wolf, wraith } from './library.js';

const ripple = new THREE.TorusGeometry(0.95, 0.05, 8, 40);

const rippleMaterial = new THREE.MeshBasicMaterial({ color: C.eye });

export function createWraith(ranged) {
  const source = ranged ? spitter : wraith;
  const body = instance(source.scene, ranged ? 2.5 : 2.8, ranged ? 0xe0b0ff : 0x8fe0c8);
  const group = new THREE.Group();
  const ring = new THREE.Mesh(ripple, rippleMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.15;
  group.add(body.model, ring);
  const mixer = playClip(body.model, source.animations, 'walk');
  const look = eyes(group, body.model, 'Head', 0.09, 0.2, 0.35);
  return {
    group,
    animate(time) {
      mixer.setTime(time);
      look();
      ring.scale.setScalar(1 + (time % 1) * 0.5);
    },
    flash: body.flash(0xff7050),
    dispose: body.dispose,
  };
}

export function createHyena() {
  const body = instance(hyena.scene, 1.9, 0xd8c0b0);
  const group = new THREE.Group();
  group.add(body.model);
  const mixer = playClip(body.model, hyena.animations, 'run');
  const look = eyes(group, body.model, 'head', 0.12, 0.12, 0.3);
  return {
    group,
    animate(time) {
      mixer.setTime(time);
      look();
    },
    flash: body.flash(0xff7050),
    dispose: body.dispose,
  };
}

export function createVulture(clip = 'Fly') {
  const body = instance(vulture.scene, 1);
  // The model's origin is at its feet; a flyer is positioned from mid-body, and drawn larger than life.
  body.model.position.set(0, 0, 0);
  body.model.scale.setScalar(2.3);
  body.model.position.y = -0.6;
  const group = new THREE.Group();
  group.add(body.model);
  const mixer = playClip(body.model, vulture.animations, clip);
  return {
    group,
    animate: (time) => mixer.setTime(time),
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
  const mixer = playClip(body.model, golem.animations, 'walk');
  const look = eyes(group, body.model, 'Head', 0.22, 0.6, 0.9);
  return {
    group,
    animate(time, charging) {
      mixer.setTime(time * 0.6);
      look();
      rocks.rotation.y = time * 0.9;
      rocks.position.y = 2.5 + Math.sin(time * 2) * 0.4;
      core.scale.setScalar(charging ? 7 : 2 + Math.sin(time * 4) * 0.4);
    },
    flash: body.flash(0x802010),
  };
}

function quadruped(source, height, tint, clip, eye) {
  const body = instance(source.scene, height, tint);
  const group = new THREE.Group();
  group.add(body.model);
  const mixer = playClip(body.model, source.animations, clip);
  const look = eye && eyes(group, body.model, 'head', ...eye);
  return {
    group,
    animate(time) {
      mixer.setTime(time);
      look?.();
    },
    flash: body.flash(0xff7050),
    dispose: body.dispose,
  };
}

export const createWolf = () => quadruped(wolf, 1.7, 0x9aa0b8, 'run', [0.09, 0.12, 0.28]);

export const createSledDog = () => quadruped(wolf, 1.5, 0xd9b48a, 'run');

export function createOwl() {
  const owl = createVulture('Fly');
  // Dark feathers cannot be tinted white, so a steady pale glow stands in for snow plumage.
  owl.group.traverse((part) => {
    if (!part.isMesh || !part.material.emissive) return;
    part.material.userData.glow = 0x8a90a8;
    part.material.emissive.setHex(0x8a90a8);
  });
  return owl;
}
