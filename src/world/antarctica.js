import * as THREE from 'three';
import { builder, createShard, glowPoints, shadowed, surface } from '../graphics/shapes.js';
import { ICE_ROCKS, iceSurface, round, tall } from './rocks.js';
import { levelByKey } from '../config/levels.js';
import { around } from './border.js';
import { SLED } from '../config/tuning.js';

const PATCH = 50;
const spread = THREE.MathUtils.randFloatSpread;
const between = THREE.MathUtils.randFloat;

// A jagged block of ice, lumpier toward the top.
function berg(b, x, z, size) {
  const add = (shape, color, at, turn, [sx, sy, sz]) =>
    b.add(shape.clone(), color, at, turn, [sx * size, sy * size, sz * size]);
  const pick = ICE_ROCKS[Math.floor(Math.random() * ICE_ROCKS.length)];
  add(pick, 0xd6efff, [x, size * 0.35, z], [spread(0.3), spread(6), spread(0.2)], [1, between(0.8, 1.6), 1]);
  add(round, 0x9fd0f0, [x + size * 0.7, size * 0.2, z + size * 0.4], [spread(1), spread(6), 0], [0.6, 0.6, 0.6]);
  if (size > 2) add(tall, 0xeaf7ff, [x - size * 0.2, size * 1.2, z], [0, spread(6), spread(0.3)], [0.5, 1.5, 0.5]);
}

// A low pressure ridge of broken ice, along `place`'s line.
function chunk(b, x, z) {
  const size = between(0.7, 1.15);
  const pick = ICE_ROCKS[Math.floor(Math.random() * ICE_ROCKS.length)];
  b.add(pick.clone(), 0x8fc6ee, [x, size * 0.3, z], [spread(0.3), spread(6), spread(0.3)], [size, size, size]);
}

// `state.scrolling` rushes the side ice past during the sled escape.
export function createAntarctica(scene, state) {
  const snow = surface('snow', 0.12, 0.7);
  const ice = iceSurface();

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 240, 60, 60).rotateX(-Math.PI / 2).translate(0, 0, -50),
    snow,
  );
  const p = floor.geometry.attributes.position;
  const colors = [];
  const [white, blue] = [new THREE.Color(0xe8f4ff), new THREE.Color(0x9cc4e4)];
  const color = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const along = (z * Math.PI * 2) / PATCH;
    const patch = Math.sin(x * 0.13 + Math.sin(along) * 2) * Math.sin(along * 2);
    color.copy(white).lerp(blue, THREE.MathUtils.smoothstep(patch, 0.1, 0.8));
    colors.push(color.r, color.g, color.b);
  }
  floor.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  floor.receiveShadow = true;

  const far = builder();
  for (let x = -110; x <= 110; x += 17) berg(far, x + spread(8), between(-100, -75), between(5, 10));
  for (let x = -40; x <= 40; x += 11) berg(far, x + spread(5), between(-42, -30), between(1.5, 3));

  // Two copies of the side ice, so one can wrap round behind the other while scrolling.
  const LENGTH = 100;
  const side = builder();
  for (let z = -LENGTH / 2; z < LENGTH / 2; z += 7) {
    for (const s of [-1, 1]) {
      berg(side, s * between(22, 30), z + spread(3), between(1.4, 3.6));
      berg(side, s * between(34, 55), z + spread(6), between(2, 6));
    }
  }
  const sides = side.geometry();
  const { arena, escape } = levelByKey('antarctica');
  const bank = builder();
  for (let z = -LENGTH / 2; z < LENGTH / 2; z += 5) {
    for (const s of [-1, 1]) chunk(bank, s * (escape.arena.halfWidth + 2), z + spread(1.5));
  }
  const edges = bank.geometry();
  const banks = [];
  const belts = [0, -LENGTH].map((z) => {
    const belt = shadowed(sides, ice);
    const run = shadowed(edges, ice);
    banks.push(run);
    belt.add(run);
    belt.position.z = z;
    scene.add(belt);
    return belt;
  });

  const edge = builder();
  around(arena, 1.3, 1.6, (x, z) => chunk(edge, x, z));
  const ridge = shadowed(edge.geometry(), ice);
  const flakes = [];
  for (let i = 0; i < 900; i++) flakes.push(spread(80), between(0, 22), between(-70, 30));
  const snowfall = glowPoints(flakes, 0xffffff, 0.25);

  const heart = createShard();
  heart.scale.set(2.4, 5, 2.4);
  heart.position.set(-22, 5, -62);

  scene.add(floor, shadowed(far.geometry(), ice), ridge, snowfall, heart);

  let time = 0;
  let travelled = 0;
  return {
    update(dt) {
      time += dt;
      const pos = snowfall.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 2.2;
        let z = pos.getZ(i) + (state.scrolling ? dt * SLED.scroll * 1.4 : 0);
        if (y < 0) y += 22;
        if (z > 30) z -= 100;
        pos.setXYZ(i, pos.getX(i) + Math.sin(time + i) * dt * 0.6, y, z);
      }
      pos.needsUpdate = true;
      ridge.visible = !state.scrolling;
      for (const run of banks) run.visible = state.scrolling;
      if (state.scrolling) {
        travelled += dt * SLED.scroll;
        floor.position.z = travelled % PATCH;
        snow.userData.slide.value = travelled;
        for (const belt of belts) {
          belt.position.z += dt * SLED.scroll;
          if (belt.position.z >= LENGTH) belt.position.z -= LENGTH * 2;
        }
      }
      heart.rotation.y = time * 0.6;
    },
  };
}
