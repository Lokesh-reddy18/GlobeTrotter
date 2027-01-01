import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { box, cone, cylinder, rock } from '../graphics/shapes.js';

const SHADOW = 0x2a1820;

const vectors = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
const lathe = (points, sides = 16) => new THREE.LatheGeometry(vectors(points), sides);

// Outline of a pointed arch, standing on y = 0.
function archPath(path, width, height) {
  const half = width / 2;
  path.moveTo(-half, 0);
  path.lineTo(-half, height * 0.62);
  path.quadraticCurveTo(-half, height * 0.88, 0, height);
  path.quadraticCurveTo(half, height * 0.88, half, height * 0.62);
  path.lineTo(half, 0);
  path.closePath();
  return path;
}

const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });

// A framed window or doorway facing `turn` (radians around y), with a sill.
export function opening(stone, glass, [x, y, z], turn, width, height, trim, glassColor = SHADOW) {
  const at = (out) => [x + Math.sin(turn) * out, y, z + Math.cos(turn) * out];
  glass.add(new THREE.ShapeGeometry(archPath(new THREE.Shape(), width, height), 6), glassColor, at(0.03), [0, turn, 0]);
  const frame = archPath(new THREE.Shape(), width * 1.36, height * 1.14);
  frame.holes.push(archPath(new THREE.Path(), width, height));
  stone.add(extrude(frame, 0.16), trim, at(0), [0, turn, 0]);
  stone.add(box(width * 1.6, 0.1, 0.3), trim, at(0.1), [0, turn, 0]);
}

// Turned stone column: stepped base, tapering shaft, bell capital.
export function column(stone, [x, y, z], height, radius, color) {
  const r = radius;
  stone.add(box(r * 3, r * 0.8, r * 3), color, [x, y + r * 0.4, z]);
  stone.add(
    lathe(
      [
        [r * 1.35, 0],
        [r * 1.35, height * 0.05],
        [r, height * 0.09],
        [r * 1.15, height * 0.13],
        [r * 0.92, height * 0.17],
        [r * 0.72, height * 0.74],
        [r * 0.95, height * 0.78],
        [r * 0.75, height * 0.82],
        [r * 1.4, height * 0.92],
        [r * 1.4, height * 0.95],
      ],
      12,
    ),
    color,
    [x, y + r * 0.8, z],
  );
  stone.add(box(r * 3.4, height * 0.05, r * 3.4), color, [x, y + r * 0.8 + height * 0.975, z]);
}

// A wall panel with an arched cut-out, spanning two columns.
export function arcade(stone, [x, y, z], turn, width, height, color) {
  const panel = new THREE.Shape(
    vectors([
      [-width / 2, 0],
      [width / 2, 0],
      [width / 2, height],
      [-width / 2, height],
    ]),
  );
  const half = width / 2;
  const cut = new THREE.Path();
  cut.moveTo(-half * 0.86, 0);
  // Small scallops give the cusped arch seen on temple porches.
  for (let i = 1; i <= 7; i++) {
    const angle = Math.PI * (1 - i / 7);
    const middle = angle + Math.PI / 14;
    cut.quadraticCurveTo(
      Math.cos(middle) * half * 0.66,
      Math.sin(middle) * height * 0.56,
      Math.cos(angle) * half * 0.86,
      Math.sin(angle) * height * 0.72,
    );
  }
  panel.holes.push(cut);
  stone.add(extrude(panel, 0.2), color, [x, y, z], [0, turn, 0]);
}

export function cornice(stone, [x, y, z], width, depth, color) {
  stone.add(box(width + 0.2, 0.14, depth + 0.2), color, [x, y, z]);
  stone.add(box(width + 0.55, 0.12, depth + 0.55), color, [x, y + 0.13, z]);
  stone.add(box(width + 0.3, 0.1, depth + 0.3), color, [x, y + 0.24, z]);
}

export function finial(stone, [x, y, z], size) {
  stone.add(
    lathe(
      [
        [0, 0],
        [size * 0.5, 0.05 * size],
        [size * 0.2, 0.3 * size],
        [size * 0.42, 0.65 * size],
        [size * 0.12, size],
      ],
      10,
    ),
    C.gold,
    [x, y, z],
  );
  stone.add(cone(size * 0.14, size * 0.7, 8), C.gold, [x, y + size * 1.3, z]);
}

export function dome(stone, [x, y, z], radius, color) {
  const r = radius;
  stone.add(
    lathe(
      [
        [r * 1.08, 0],
        [r * 1.08, r * 0.12],
        [r * 0.9, r * 0.18],
        [r * 1.04, r * 0.5],
        [r * 0.92, r * 0.82],
        [r * 0.62, r * 1.08],
        [r * 0.25, r * 1.24],
        [0, r * 1.3],
      ],
      20,
    ),
    color,
    [x, y, z],
  );
  finial(stone, [x, y + r * 1.26, z], r * 0.4);
}

// The domed, open pavilion that lines the Varanasi riverfront.
export function chhatri(stone, [x, y, z], size, color) {
  stone.add(box(size * 1.7, 0.18, size * 1.7), C.cream, [x, y + 0.09, z]);
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1])
      column(stone, [x + dx * size * 0.62, y + 0.18, z + dz * size * 0.62], size * 1.15, size * 0.09, C.cream);
  }
  const eaves = y + 0.35 + size * 1.23;
  stone.add(
    lathe(
      [
        [0, 0],
        [size * 1.25, 0],
        [size * 1.18, 0.12],
        [size * 0.85, 0.24],
        [0, 0.24],
      ],
      8,
    ),
    color,
    [x, eaves, z],
    [0, Math.PI / 8, 0],
  );
  dome(stone, [x, eaves + 0.22, z], size * 0.72, color);
}

// A corner tower of the ghats: an eight-sided stone platform standing in the river.
export function bastion(stone, [x, z], height, radius) {
  stone.add(cylinder(radius * 1.12, radius * 1.22, 0.5), C.stoneDark, [x, 0.1, z]);
  stone.add(cylinder(radius, radius * 1.08, height), C.stone, [x, height / 2, z]);
  for (const level of [0.55, 1])
    stone.add(cylinder(radius * 1.16, radius * 1.04, 0.16), C.sand, [x, height * level, z]);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    stone.add(rock(0.13, 1), C.sand, [
      x + Math.cos(angle) * radius * 1.05,
      height + 0.2,
      z + Math.sin(angle) * radius * 1.05,
    ]);
  }
}

// A tall riverfront house with rows of windows, a balcony and a parapet. `side` is which bank it stands on.
export function house(stone, plaster, glass, { side, x, y, z, floors, color, seed }) {
  const width = 5;
  const depth = 6;
  const storey = 2.1;
  const height = floors * storey;
  const front = x - side * (width / 2);
  const toRiver = -side * (Math.PI / 2);
  plaster.add(box(width, height, depth), color, [x, y + height / 2, z]);
  stone.add(box(width + 0.3, 0.6, depth + 0.3), C.stoneDark, [x, y + 0.3, z]);

  for (let floor = 0; floor < floors; floor++) {
    const base = y + floor * storey + 0.55;
    cornice(stone, [x, y + (floor + 1) * storey - 0.2, z], width, depth, C.sand);
    for (let i = -1; i <= 1; i++) {
      const warm = (seed + floor * 3 + i * 5) % 4 === 0 ? C.flame : undefined;
      opening(stone, glass, [front, base, z + i * 1.7], toRiver, 0.7, 1.15, C.cream, warm);
    }
    for (const dx of [-1.2, 1.2]) {
      const warm = (seed + floor + dx * 5) % 3 === 0 ? C.flame : undefined;
      opening(stone, glass, [x + dx, base, z + depth / 2], 0, 0.7, 1.15, C.cream, warm);
    }
  }

  // Overhanging balcony on brackets, roofed with a small dome.
  const deck = y + (floors - 1) * storey + 0.25;
  const out = front - side * 0.5;
  stone.add(box(1.1, 0.18, 2.2), C.sand, [out, deck, z]);
  for (const dz of [-0.9, 0, 0.9])
    stone.add(box(0.9, 0.16, 0.16), C.cream, [front - side * 0.25, deck - 0.32, z + dz], [0, 0, side * 0.62]);
  for (let dz = -1; dz <= 1; dz += 0.25)
    stone.add(cylinder(0.035, 0.05, 0.55), C.cream, [out - side * 0.48, deck + 0.36, z + dz]);
  stone.add(box(0.12, 0.08, 2.2), C.sand, [out - side * 0.48, deck + 0.66, z]);
  for (const dz of [-1, 1]) column(stone, [out - side * 0.4, deck, z + dz], 1.4, 0.07, C.cream);
  dome(stone, [out, deck + 1.65, z], 0.75, C.brick);

  const roof = y + height;
  for (let dz = -depth / 2; dz <= depth / 2; dz += 0.6)
    stone.add(box(0.2, 0.42, 0.34), color, [front + side * 0.1, roof + 0.25, z + dz]);
  for (let dx = -width / 2; dx <= width / 2; dx += 0.6)
    stone.add(box(0.34, 0.42, 0.2), color, [x + dx, roof + 0.25, z + depth / 2 - 0.1]);
  if (seed % 2) chhatri(stone, [x, roof, z], 1.1, seed % 4 === 1 ? C.red : C.sand);
}
