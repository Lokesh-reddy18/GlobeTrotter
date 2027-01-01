import * as THREE from 'three';
import { NAMES } from '../config/levels.js';
import { createMandakini, createSorcerer } from '../characters/people.js';
import { createRudhra } from '../characters/rudhra.js';
import { createPoser, loadMotion } from '../characters/motion.js';
import { shadowed, surface } from '../graphics/shapes.js';

const femaleIdle = await loadMotion('animations/idle-female.json');

// The speakers stand on the level's own scenery while the camera moves between them.
export function createStory(scene, world) {
  const rudhra = createRudhra();
  const kumbha = createSorcerer(3.8);
  const mandakini = createMandakini();
  const poseMandakini = createPoser(mandakini);
  const cast = {
    [NAMES.hero]: { object: rudhra.object, at: [-1.2, 0, 6], turn: 0.35, height: 2.6, distance: 5.5 },
    [NAMES.guide]: { object: mandakini, at: [-4, 0, 5], turn: 0.55, height: 2, distance: 5 },
    [NAMES.villain]: { object: kumbha.group, at: [4, 0, 3], turn: -0.5, height: 3.8, distance: 8.5 },
  };
  for (const { object, at, turn } of Object.values(cast)) {
    object.position.set(...at);
    object.rotation.y = turn;
    object.visible = false;
    scene.add(object);
  }
  // Something to stand on where the level is open water.
  const plinth = shadowed(new THREE.CylinderGeometry(6.5, 7, 0.5, 48), surface('stone', 0.3));
  plinth.position.set(-0.5, -0.24, 4.5);
  plinth.visible = false;
  scene.add(plinth);

  const position = new THREE.Vector3();
  const target = new THREE.Vector3();
  const wantPosition = new THREE.Vector3();
  const wantTarget = new THREE.Vector3();
  let time = 0;
  let cut = true;

  return {
    open(lines, { onWater }) {
      for (const [name, { object }] of Object.entries(cast))
        object.visible = lines.some(([speaker]) => speaker === name);
      plinth.visible = onWater;
      cut = true;
    },
    speak(name) {
      const { at, height, distance } = cast[name];
      // Aim low so the speaker sits above the text.
      wantTarget.set(at[0], height * 0.48, at[2]);
      wantPosition.set(at[0] - at[0] * 0.25, height * 0.8, at[2] + distance);
    },
    update(dt) {
      time += dt;
      const ease = cut ? 1 : 1 - Math.exp(-4 * dt);
      cut = false;
      position.lerp(wantPosition, ease);
      target.lerp(wantTarget, ease);
      world.look(position, target);
      rudhra.update(dt, {
        stance: 'stand',
        pace: 0,
        weapon: 'none',
        swing: 1,
        blocking: false,
        crouched: false,
        loaded: false,
      });
      kumbha.animate(time * 0.4);
      poseMandakini(femaleIdle, time / femaleIdle.duration);
    },
    close() {
      for (const { object } of Object.values(cast)) object.visible = false;
      plinth.visible = false;
    },
  };
}
