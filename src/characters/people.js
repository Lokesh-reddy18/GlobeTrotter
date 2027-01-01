import * as THREE from 'three';
import { findBone } from '../core/assets.js';
import clips from './clips.json';
import { aimBone } from './motion.js';
import { createGait, STRIDE } from './gait.js';
import { COLORS as C } from '../config/palette.js';
import { builder, glow, shadowed, solid } from '../graphics/shapes.js';
import { instance, knight, mandakini, spearman, wizard, yeti } from './library.js';

// A walking figure with an optional weapon that follows its right hand, swung along a captured clip.
function humanoid(source, height, stride, { tint, weapon, strike, thrown, flash = 0x8a2c10 } = {}) {
  const body = instance(source.scene, height, tint);
  const group = new THREE.Group();
  group.add(body.model);
  const gait = createGait(body.model, group, source.animations, stride);
  const limbs =
    strike &&
    ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand'].map((name) =>
      findBone(body.model, name),
    );
  const hand = weapon && findBone(body.model, 'RightHand');
  const up = new THREE.Vector3(0, 1, 0);
  const grip = new THREE.Vector3();
  if (weapon) group.add(weapon);
  // Talking with the free hand, for story scenes; `weight` 0 hangs it by the side.
  const gesture = (time, weight) => {
    const blend = (rest, raised) => rest.map((v, i) => v + (raised[i] - v) * weight);
    const [upper, fore, hand] = ['LeftArm', 'LeftForeArm', 'LeftHand'].map((name) => findBone(body.model, name));
    aimBone(group, upper, fore, blend([0.3, -1, 0], [0.55 + Math.sin(time * 1.3) * 0.2, -0.7, 0.4]));
    const lift = 0.1 + Math.sin(time * 2.1) * 0.35 + Math.sin(time * 0.7) * 0.2;
    aimBone(group, fore, hand, blend([0.15, -1, 0.25], [0.15, lift, 0.8]));
  };
  return {
    group,
    gesture,
    // `attack` runs 0 → 1 through a blow, landing about halfway.
    animate(time, attack = 0, drift = 0) {
      gait.step(time, drift);
      if (!weapon) return;
      let frame = null;
      if (attack > 0) {
        frame = strike.frames[Math.round(Math.min(1, attack) * (strike.frames.length - 1))];
        const [upper, fore, wrist, otherUpper, otherFore, otherWrist] = limbs;
        aimBone(group, upper, fore, frame.ru);
        aimBone(group, fore, wrist, frame.rf);
        aimBone(group, otherUpper, otherFore, frame.lu);
        aimBone(group, otherFore, otherWrist, frame.lf);
      }
      weapon.visible = !(thrown && attack > 0.5);
      hand.updateWorldMatrix(true, false);
      group.worldToLocal(hand.getWorldPosition(weapon.position));
      if (frame) weapon.quaternion.setFromUnitVectors(up, grip.set(...frame.grip).normalize());
      else weapon.rotation.set(0.5, 0, 0);
    },
    die: gait.die,
    flash: body.flash(flash),
    dispose: body.dispose,
  };
}

function blade(length, color) {
  const b = builder();
  b.add(new THREE.BoxGeometry(0.09, length, 0.035), color, [0, length / 2, 0]);
  b.add(new THREE.BoxGeometry(0.3, 0.07, 0.1), C.gold, [0, 0.08, 0]);
  return shadowed(b.geometry(), solid());
}

export const createGladiator = () =>
  humanoid(knight, 2.4, STRIDE.knight, { tint: 0xd8b090, weapon: blade(1.1, 0xe8ecf0), strike: clips.slash1 });

export const createSpearThrower = () =>
  humanoid(spearman, 2.3, STRIDE.spearman, { weapon: blade(1.6, C.wood), strike: clips.throw, thrown: true });

export function createYeti() {
  // A dim warm glow: it stays on while the ice armour is melted.
  return humanoid(yeti, 5.6, STRIDE.yeti, { tint: 0xe8f2ff, flash: 0x6a2408 });
}

export function createSorcerer(height) {
  const figure = humanoid(wizard, height, STRIDE.wizard, { tint: 0x8a4050 });
  const staff = builder();
  staff.add(new THREE.CylinderGeometry(0.06, 0.08, height * 0.95, 8), C.woodDark, [0, height * 0.48, 0]);
  const rod = shadowed(staff.geometry(), solid());
  const orb = glow(C.lava, height * 0.35);
  orb.position.set(-height * 0.34, height, 0.2);
  rod.position.set(-height * 0.34, 0, 0.2);
  figure.group.add(rod, orb);
  return figure;
}

export function createMandakini() {
  const body = instance(mandakini, 2.05);
  const group = new THREE.Group();
  group.add(body.model);
  return group;
}
