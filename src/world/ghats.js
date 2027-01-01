import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { arcade, bastion, chhatri, column, cornice, dome, house, opening } from './architecture.js';
import {
  box,
  builder,
  cone,
  cylinder,
  glowPoints,
  glowing,
  rock,
  shadowed,
  surface,
  windTime,
} from '../graphics/shapes.js';

const EDGE = 16;
const STEPS = 7;
const stepX = (i) => EDGE + 0.6 + i * 1.2;
const stepTop = (i) => 0.3 + i * 0.5;
const UMBRELLAS = [C.saffron, C.cream, C.red, C.gold];
const WALLS = [C.sand, C.rose, C.brick, C.stone];

export function createGhats(scene) {
  const stone = builder();
  const plaster = builder();
  const lit = builder();
  const diyas = [];
  const lamps = [];
  const cloth = new THREE.PlaneGeometry(1.4, 0.7, 16, 4).translate(0.7, -0.35, 0);
  const fabric = new THREE.MeshBasicMaterial({ color: C.saffron, side: THREE.DoubleSide });
  // Tapers the cloth to a pennant and ripples it, harder toward the free end.
  fabric.onBeforeCompile = (shader) => {
    shader.uniforms.wind = windTime;
    shader.vertexShader = `uniform float wind;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed.y = mix(transformed.y, -0.35, transformed.x / 1.5);
      float ripple = sin(transformed.x * 6.0 - wind * 8.0 + modelMatrix[3].z);
      transformed.z += ripple * transformed.x * 0.16;
      transformed.y += ripple * transformed.x * 0.04;`,
    );
  };

  function diya(x, y, z) {
    stone.add(cylinder(0.16, 0.08, 0.12, 6), C.brick, [x, y + 0.06, z]);
    lit.add(cone(0.07, 0.22, 4), C.flame, [x, y + 0.22, z]);
    diyas.push(x, y + 0.24, z);
  }

  function flag(x, y, z, size) {
    stone.add(cylinder(0.05, 0.05, size * 1.6, 5), C.gold, [x, y + size * 0.8, z]);
    const mesh = new THREE.Mesh(cloth, fabric);
    mesh.position.set(x, y + size * 1.6, z);
    mesh.scale.setScalar(size);
    scene.add(mesh);
  }

  // A curving North Indian shikhara: a ribbed tower of ledges that narrows toward the top.
  function tower(x, y, z, width, color) {
    const tiers = 9;
    const height = width * 2.1;
    const radius = (t) => width * 0.68 * (1 - 0.72 * t * t);
    const profile = [];
    for (let i = 0; i < tiers; i++) {
      const low = i / tiers;
      const high = (i + 1) / tiers;
      profile.push(
        new THREE.Vector2(radius(low) * 1.1, low * height),
        new THREE.Vector2(radius(low) * 1.1, (low + 0.2 / tiers) * height),
        new THREE.Vector2(radius(low), (low + 0.3 / tiers) * height),
        new THREE.Vector2(radius(high), high * height),
      );
    }
    profile.push(new THREE.Vector2(0, height));
    stone.add(new THREE.LatheGeometry(profile, 16), color, [x, y, z], [0, Math.PI / 16, 0]);
    return y + height;
  }

  function spire(x, y, z, width, color) {
    const top = tower(x, y, z, width, color);
    for (const [dx, dz] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      tower(x + dx * width * 0.5, y, z + dz * width * 0.5, width * 0.36, color);
    stone.add(
      new THREE.TorusGeometry(width * 0.19, width * 0.09, 10, 24),
      C.stoneDark,
      [x, top + width * 0.08, z],
      [Math.PI / 2, 0, 0],
    );
    stone.add(rock(width * 0.13, 2), C.gold, [x, top + width * 0.26, z]);
    stone.add(cone(width * 0.07, width * 0.3, 12), C.gold, [x, top + width * 0.48, z]);
    flag(x, top + width * 0.4, z, width * 0.35);
  }

  function temple(side, z, size, color) {
    const x = side * (EDGE + 13.5);
    const y = stepTop(STEPS - 1);
    const toRiver = -side * (Math.PI / 2);
    // Moulded plinth.
    for (const [w, h, at, tone] of [
      [7.4, 0.3, 0.15, C.stoneDark],
      [6.8, 0.25, 0.42, C.sand],
      [6.4, 0.35, 0.72, C.stoneDark],
    ]) {
      stone.add(box(w * size, h, w * size), tone, [x, y + at, z]);
    }
    const floor = y + 0.9;
    const wall = 3 * size;
    plaster.add(box(4.6 * size, wall, 4.6 * size), color, [x, floor + wall / 2, z]);
    for (const dx of [-2.3, -0.77, 0.77, 2.3]) {
      stone.add(box(0.3, wall, 0.18), C.sand, [x + dx * size, floor + wall / 2, z + 2.32 * size]);
    }
    for (const dx of [-1.5, 0, 1.5])
      opening(
        stone,
        lit,
        [x + dx * size, floor + 0.5 * size, z + 2.31 * size],
        0,
        0.6 * size,
        1.5 * size,
        C.cream,
        C.woodDark,
      );
    cornice(stone, [x, floor + wall, z], 4.8 * size, 4.8 * size, C.sand);

    // Open porch on the river side: columns joined by cusped arches under a flat roof.
    const front = x - side * 2.35 * size;
    const porch = front - side * 1.5 * size;
    opening(stone, lit, [front, floor, z], toRiver, 1.2 * size, 2.2 * size, C.gold, C.saffron);
    const tall = 2.3 * size;
    for (const dz of [-2.1, -0.7, 0.7, 2.1]) column(stone, [porch, floor, z + dz * size], tall, 0.16 * size, C.cream);
    for (const dz of [-1.4, 0, 1.4])
      arcade(stone, [porch, floor + tall * 0.55, z + dz * size], toRiver, 1.4 * size, tall * 0.55, C.cream);
    const roof = floor + tall * 1.12;
    cornice(stone, [front - side * 0.75 * size, roof, z], 1.7 * size, 4.5 * size, C.red);
    for (const dz of [-1.6, 0, 1.6]) dome(stone, [porch + side * 0.4, roof + 0.3, z + dz * size], 0.45 * size, C.sand);

    spire(x, floor + wall + 0.3, z, 3.4 * size, color);
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1])
        chhatri(stone, [x + dx * 2 * size, floor + wall + 0.3, z + dz * 2 * size], 0.5 * size, color);
    }
    for (const dz of [-2.9, 2.9]) spire(front, y + 0.9, z + dz * size, 1.1 * size, color);
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < STEPS; i++) {
      for (let n = 0; n < 12; n++) {
        const height = stepTop(i) + 1;
        stone.add(box(1.2, height, 7.96), (i + n) % 3 ? C.stone : C.stoneDark, [
          side * stepX(i),
          stepTop(i) - height / 2,
          -64 + n * 8,
        ]);
        // The river's tide mark on the lowest step.
        if (i === 0) stone.add(box(0.06, 0.22, 7.96), 0x4a4232, [side * (stepX(0) - 0.62), 0.11, -64 + n * 8]);
        stone.add(box(0.2, 0.08, 7.96), C.sand, [side * (stepX(i) - 0.55), stepTop(i) + 0.04, -64 + n * 8]);
      }
    }
    const top = stepTop(STEPS - 1);
    stone.add(box(24, top + 1, 96), C.stoneDark, [side * (EDGE + STEPS * 1.2 + 12), top / 2 - 0.5, -20]);

    for (let z = -62; z < 26; z += 1.7) {
      diya(side * (stepX(0) - 0.2), stepTop(0), z);
      if (Math.floor(z / 9) % 2) diya(side * (stepX(3) - 0.2), stepTop(3), z);
    }
    for (let z = -58, n = 0; z < 24; z += 7.5, n++) {
      const step = 1 + (n % 3);
      const x = side * stepX(step);
      stone.add(cylinder(0.06, 0.06, 2.1, 5), C.woodDark, [x, stepTop(step) + 1.05, z + (side > 0 ? 3 : 0)]);
      stone.add(
        cone(1.5, 0.7, 8),
        UMBRELLAS[n % UMBRELLAS.length],
        [x, stepTop(step) + 2.3, z + (side > 0 ? 3 : 0)],
        [0, 0, side * 0.1],
      );
    }
    for (let z = -55; z < 25; z += 11) {
      const x = side * stepX(5);
      stone.add(cylinder(0.08, 0.14, 2.6, 6), C.woodDark, [x, stepTop(5) + 1.3, z]);
      lit.add(box(0.36, 0.5, 0.36), C.flame, [x, stepTop(5) + 2.8, z]);
      stone.add(cone(0.36, 0.3, 4), C.gold, [x, stepTop(5) + 3.2, z]);
      lamps.push(x, stepTop(5) + 2.8, z);
    }

    for (let z = -55; z < 25; z += 19) {
      const x = side * (stepX(0) + 0.4);
      bastion(stone, [x, z + (side > 0 ? 8 : 0)], 1.9, 1.5);
      chhatri(stone, [x, 1.9, z + (side > 0 ? 8 : 0)], 1.05, z % 2 ? C.red : C.sand);
    }

    const offset = side > 0 ? 7 : 0;
    [-56, -40, -23, -7, 11].forEach((z, n) =>
      temple(side, z + offset, [1.25, 1, 1.35, 0.9, 1.1][(n + offset) % 5], WALLS[(n + offset) % WALLS.length]),
    );
    for (let z = -66, n = 0; z < 24; z += 7.5, n++) {
      house(stone, plaster, lit, {
        side,
        x: side * (EDGE + 24),
        y: top,
        z,
        floors: 3 + ((n * 7) % 3),
        color: WALLS[(n + 2) % WALLS.length],
        seed: n + (side > 0 ? 3 : 0),
      });
    }
  }

  // Far skyline, mostly swallowed by the fog.
  // Uneven, in two depths: a city seen through haze, not a row of copies.
  for (let x = -60, n = 0; x <= 60; x += 5.5, n++) {
    const z = -82 - ((n * 7) % 5) * 3;
    const height = 2 + ((n * 11) % 7) * 0.8;
    stone.add(box(4 + ((n * 3) % 4), height, 4), n % 3 ? C.stoneDark : C.brick, [x, height / 2 - 1, z]);
    if ((n * 5) % 3 === 0) spire(x, height - 1, z, 1.2 + ((n * 5) % 7) * 0.35, n % 2 ? C.stoneDark : C.rose);
    else if (n % 2) dome(stone, [x, height - 0.6, z], 1.2 + (n % 3) * 0.3, C.stoneDark);
    else chhatri(stone, [x, height - 1, z], 1.1, C.stoneDark);
    stone.add(box(7, 4 + ((n * 13) % 9), 3), C.rose, [x + 2.5, 1, -108]);
  }

  const walls = shadowed(plaster.geometry(), surface('plaster', 0.22, 0.6));
  const panes = new THREE.Mesh(lit.geometry(), glowing());
  scene.add(shadowed(stone.geometry(), surface('masonry', 0.2, 1)), walls, panes);
  scene.add(glowPoints(diyas, C.flame, 1.1), glowPoints(lamps, C.saffron, 4.5));

  return {
    update(dt) {
      windTime.value += dt;
    },
  };
}
