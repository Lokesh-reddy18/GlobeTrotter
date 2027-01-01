import * as THREE from 'three';
import { createSorcerer } from '../characters/people.js';
import { COLORS as C } from '../config/palette.js';
import { box, builder, cylinder, glowPoints, glowing, shadowed, surface } from '../graphics/shapes.js';
import { arcade, column, cornice } from './architecture.js';
import { createCrowd } from './crowd.js';

const WALL = 19;
const TRAVERTINE = 0xe2cda4;
const TAU = Math.PI * 2;

export function createArena(scene, renderer) {
  const stone = builder();
  const lit = builder();
  const flames = [];
  const crowd = [];

  const floor = new THREE.Mesh(new THREE.CircleGeometry(WALL, 72).rotateX(-Math.PI / 2), surface('earth', 0.14));
  floor.geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({ length: floor.geometry.attributes.position.count }, () =>
        new THREE.Color(0xe6c48c).toArray(),
      ).flat(),
      3,
    ),
  );
  floor.receiveShadow = true;

  // The wall and tiers are built in segments; the side nearest the camera stays low so the fight is visible.
  const SEGMENTS = 44;
  for (let i = 0; i < SEGMENTS; i++) {
    const angle = (i / SEGMENTS) * TAU;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const turn = angle + Math.PI;
    const width = (TAU * WALL) / SEGMENTS + 0.15;
    const low = z > 0.45;
    stone.add(
      box(width, low ? 1 : 3, 0.8),
      TRAVERTINE,
      [x * (WALL + 0.4), low ? 0.5 : 1.5, z * (WALL + 0.4)],
      [0, angle, 0],
    );
    if (low) continue;
    for (let tier = 0; tier < 5; tier++) {
      const r = WALL + 2 + tier * 2;
      const wide = (TAU * r) / SEGMENTS + 0.2;
      stone.add(box(wide, 1.3, 2.1), tier % 2 ? C.stone : TRAVERTINE, [x * r, 2.4 + tier * 1.3, z * r], [0, angle, 0]);
      for (let seat = -1; seat <= 1; seat++) {
        const a = angle + (seat / 3) * (TAU / SEGMENTS);
        if (Math.random() < 0.85) crowd.push([Math.sin(a) * r, 3 + tier * 1.3, Math.cos(a) * r]);
      }
    }
    const top = WALL + 12.5;
    column(stone, [x * top, 8.5, z * top], 4.6, 0.35, TRAVERTINE);
    arcade(
      stone,
      [Math.sin(angle + Math.PI / SEGMENTS) * top, 11, Math.cos(angle + Math.PI / SEGMENTS) * top],
      turn,
      (TAU * top) / SEGMENTS,
      2.6,
      TRAVERTINE,
    );
    cornice(stone, [x * (top + 0.4), 13.8, z * (top + 0.4)], 1, 1, TRAVERTINE);
    if (i % 4 === 0) {
      stone.add(box(1.4, 3.6, 0.1), C.red, [x * (WALL - 0.05), 2.6, z * (WALL - 0.05)], [0, angle, 0]);
    }
    if (i % 4 === 2) {
      stone.add(cylinder(0.4, 0.2, 0.5), C.woodDark, [x * (WALL - 0.4), 3.3, z * (WALL - 0.4)]);
      lit.add(new THREE.ConeGeometry(0.35, 0.9, 10), C.flame, [x * (WALL - 0.4), 4, z * (WALL - 0.4)]);
      flames.push(x * (WALL - 0.4), 4, z * (WALL - 0.4));
    }
  }

  // The patron's box, facing the camera.
  stone.add(box(9, 0.6, 4), TRAVERTINE, [0, 4.4, -WALL - 1.4]);
  stone.add(box(9.6, 0.4, 4.4), C.red, [0, 10, -WALL - 1.6]);
  for (const x of [-4.2, -1.8, 1.8, 4.2]) column(stone, [x, 4.7, -WALL + 0.3], 4.6, 0.25, TRAVERTINE);
  stone.add(box(7, 1.4, 0.2), C.red, [0, 5.4, -WALL + 0.65]);
  const patron = createSorcerer(3.6);
  patron.group.position.set(0, 4.7, -WALL - 1);

  const people = createCrowd(renderer, crowd);

  const marble = shadowed(stone.geometry(), surface('stone', 0.28));
  scene.add(
    floor,
    marble,
    people.group,
    new THREE.Mesh(lit.geometry(), glowing()),
    glowPoints(flames, C.saffron, 4),
    patron.group,
  );

  let time = 0;
  return {
    update(dt) {
      time += dt;
      patron.animate(0);
      people.update(time);
    },
  };
}
