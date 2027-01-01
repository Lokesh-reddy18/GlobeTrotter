import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { builder, cylinder, glowPoints, glowing, rock, shadowed, surface } from '../graphics/shapes.js';

// Calls place(x, z, angle, next) about every `step` along the edge, `pad` outside where the hero can go.
export function around({ halfWidth, minZ, maxZ }, pad, step, place) {
  const x = halfWidth + pad;
  const corners = [
    [-x, minZ - pad],
    [x, minZ - pad],
    [x, maxZ + pad],
    [-x, maxZ + pad],
  ];
  corners.forEach(([ax, az], side) => {
    const [bx, bz] = corners[(side + 1) % 4];
    const count = Math.ceil(Math.hypot(bx - ax, bz - az) / step);
    const at = (i) => [ax + ((bx - ax) * i) / count, az + ((bz - az) * i) / count];
    for (let i = 0; i < count; i++) place(...at(i), Math.atan2(bx - ax, bz - az), at(i + 1));
  });
}

// Lamp posts roped together. They stand in the river and on the stone landing alike.
export function createRopeBorder(scene, arena) {
  const posts = builder();
  const lamps = builder();
  const flames = [];
  around(arena, 1.8, 4, (x, z, angle, [nx, nz]) => {
    posts.add(cylinder(0.12, 0.16, 1.5), C.woodDark, [x, 0.45, z]);
    posts.add(rock(0.2, 1), C.gold, [x, 1.28, z]);
    lamps.add(rock(0.12, 1), C.flame, [x, 1.55, z]);
    flames.push(x, 1.55, z);
    const sag = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, 1.1, z),
      new THREE.Vector3((x + nx) / 2, 0.45, (z + nz) / 2),
      new THREE.Vector3(nx, 1.1, nz),
    );
    posts.add(new THREE.TubeGeometry(sag, 12, 0.07, 6), C.saffron);
  });
  scene.add(
    shadowed(posts.geometry(), surface('bark', 0.9, 0)),
    new THREE.Mesh(lamps.geometry(), glowing()),
    glowPoints(flames, C.flame, 1.4),
  );
}

// A stake fence, as round a hunters' camp.
export function createFence(scene, arena) {
  const wood = builder();
  around(arena, 1, 1.1, (x, z, angle, [nx, nz]) => {
    const height = 1.1 + Math.random() * 0.45;
    wood.add(
      cylinder(0.07, 0.13, height),
      C.woodDark,
      [x, height / 2, z],
      [(Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2],
    );
    const length = Math.hypot(nx - x, nz - z);
    for (const y of [0.5, 0.95])
      wood.add(
        cylinder(0.055, 0.055, length + 0.15),
        C.wood,
        [(x + nx) / 2, y + (Math.random() - 0.5) * 0.12, (z + nz) / 2],
        [Math.PI / 2, angle, 0, 'YXZ'],
      );
  });
  scene.add(shadowed(wood.geometry(), surface('bark', 0.9, 0)));
}
