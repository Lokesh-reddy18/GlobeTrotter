import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { levelByKey, ROCKS } from '../config/levels.js';
import { COLORS as C } from '../config/palette.js';
import {
  box,
  builder,
  cone,
  cylinder,
  glow,
  glowPoints,
  glowing,
  shadowed,
  solid,
  surface,
  windTime,
  windy,
} from '../graphics/shapes.js';
import { flat, lumpy, round } from './rocks.js';
import { createFence } from './border.js';

const { halfWidth, minZ, maxZ } = levelByKey('savanna').arena;
const spread = THREE.MathUtils.randFloatSpread;
const between = THREE.MathUtils.randFloat;

// Weathered granite: broad lumps, then cracks and grit, and a flat base that sits in the ground.
function boulder(radius, detail = 10) {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  const wave = (k, seed) =>
    Math.sin(v.x * k + seed) * Math.sin(v.y * k * 1.3 + seed * 2) * Math.sin(v.z * k * 0.9 + seed * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(radius);
    const crack = -Math.max(0, 0.12 - Math.abs(wave(3.1, 4))) * 0.5;
    v.multiplyScalar(radius * (1 + wave(2.2, 1) * 0.45 + wave(5.5, 2) * 0.16 + wave(13, 3) * 0.05 + crack));
    p.setXYZ(i, v.x, Math.max(v.y * 0.72, -radius * 0.35), v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A far hill with gullied flanks and a broken crest.
function ridge(width, height, seed) {
  const geometry = new THREE.CylinderGeometry(width * 0.35, width, height, 72, 14);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getZ(i), p.getX(i));
    const up = p.getY(i) / height + 0.5;
    const gully =
      1 +
      Math.sin(angle * 9 + seed) * 0.14 +
      Math.sin(angle * 23 + seed * 2 + up * 3) * 0.07 +
      Math.sin(up * 17 + seed) * 0.03;
    const crest = up > 0.98 ? Math.sin(angle * 5 + seed) * height * 0.14 : 0;
    p.setXYZ(i, p.getX(i) * gully, p.getY(i) + crest, p.getZ(i) * gully);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function leafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const angle = between(0, Math.PI * 2);
    const reach = Math.sqrt(Math.random()) * 54;
    context.fillStyle = `hsl(${between(60, 85)}, ${between(35, 55)}%, ${between(22, 40)}%)`;
    context.beginPath();
    context.ellipse(
      64 + Math.cos(angle) * reach,
      64 + Math.sin(angle) * reach,
      9,
      3.5,
      between(0, Math.PI),
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function instanced(geometry, material, placements) {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  const dummy = new THREE.Object3D();
  placements.forEach(({ position, rotation, scale, color }, i) => {
    dummy.position.set(...position);
    dummy.rotation.set(...rotation);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (color) mesh.setColorAt(i, new THREE.Color(color));
  });
  return mesh;
}

// One tuft of bent, tapering blades.
function tuft() {
  const blades = [];
  for (let i = 0; i < 7; i++) {
    const blade = new THREE.PlaneGeometry(0.07, 1, 1, 4).translate(0, 0.5, 0);
    const p = blade.attributes.position;
    const lean = between(0.1, 0.5);
    for (let k = 0; k < p.count; k++) {
      const h = p.getY(k);
      p.setXYZ(k, p.getX(k) * (1 - h * 0.9), h * between(0.98, 1), lean * h * h);
    }
    blade.rotateY((i / 7) * Math.PI * 2);
    blade.translate(spread(0.25), 0, spread(0.25));
    blades.push(blade);
  }
  const geometry = mergeGeometries(blades);
  geometry.computeVertexNormals();
  return geometry;
}

// A branch along a curve, thinning toward its end.
function bough(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, 10, radius, 8);
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  const centre = new THREE.Vector3();
  for (let i = 0; i <= 10; i++) {
    curve.getPointAt(i / 10, centre);
    for (let k = 0; k <= 8; k++) {
      const at = i * 9 + k;
      v.fromBufferAttribute(p, at)
        .sub(centre)
        .multiplyScalar(1 - (i / 10) * 0.6)
        .add(centre);
      p.setXYZ(at, v.x, v.y, v.z);
    }
  }
  return geometry;
}

// Earth that shades smoothly into patches of dry grass.
function terrain() {
  const geometry = new THREE.PlaneGeometry(260, 220, 130, 110).rotateX(-Math.PI / 2).translate(0, 0, -40);
  const p = geometry.attributes.position;
  const [earth, grass, dark] = [C.earth, C.grass, C.grassDark].map((hex) => new THREE.Color(hex));
  const color = new THREE.Color();
  const patch = (x, z) => Math.sin(x * 0.17 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.21 + Math.sin(x * 0.09) * 2);
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    color
      .copy(earth)
      .lerp(grass, THREE.MathUtils.smoothstep(patch(x, z), 0, 0.6))
      .lerp(dark, THREE.MathUtils.smoothstep(patch(z + 31, x - 17), 0.2, 0.8));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export function createSavanna(scene) {
  const ground = builder();
  const props = builder();
  const wood = builder();
  const leaves = [];
  const lit = builder();
  const torches = [];

  ground.add(new THREE.CircleGeometry(7, 48), C.water, [-halfWidth - 9, 0.05, -6], [-Math.PI / 2, 0, 0]);

  const tufts = Array.from({ length: matchMedia('(pointer: coarse)').matches ? 700 : 1600 }, (_, i) => ({
    position: [spread(100), 0, between(-75, 28)],
    rotation: [0, between(0, Math.PI * 2), 0],
    scale: between(0.5, 1.3),
    color: i % 3 ? C.grass : C.grassDark,
  }));
  // Tall stands inside the arena to creep through.
  for (let clump = 0; clump < 26; clump++) {
    const x = spread(halfWidth * 1.8);
    const z = between(minZ, 14);
    // Clear of the start, where the story camera also stands.
    if (Math.abs(x) < 9 && z > -4) continue;
    for (let i = 0; i < 14; i++) {
      tufts.push({
        position: [x + spread(3), 0, z + spread(3)],
        rotation: [0, between(0, Math.PI * 2), 0],
        scale: between(1.5, 2.1),
        color: C.grass,
      });
    }
  }
  const grass = instanced(
    tuft(),
    windy(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), 0.14),
    tufts,
  );
  grass.receiveShadow = true;

  function acacia(x, z, size) {
    // A leaning trunk that forks into limbs reaching up into each crown.
    const lean = spread(0.7);
    const limb = (points, thick) =>
      wood.add(
        bough(
          points.map(([dx, dy, dz]) => new THREE.Vector3(x + dx * size, dy * size, z + dz * size)),
          thick * size,
        ),
        C.woodDark,
      );
    limb(
      [
        [0, -0.2, 0],
        [lean * 0.3, 1.4, 0],
        [lean, 2.8, 0],
      ],
      0.42,
    );
    for (const [dx, dy] of [
      [-1.7, 4.7],
      [1.6, 5],
      [0, 5.5],
    ])
      limb(
        [
          [lean, 2.7, 0],
          [dx * 0.4 + lean * 0.5, dy - 1.1, spread(0.5)],
          [dx, dy, spread(0.8)],
        ],
        0.2,
      );
    for (const [dx, dy, r] of [
      [-1.7, 4.7, 2],
      [1.6, 5, 2.3],
      [0, 5.5, 1.9],
    ]) {
      for (let i = 0; i < 55; i++) {
        const angle = between(0, Math.PI * 2);
        const reach = Math.sqrt(Math.random()) * r * size;
        leaves.push({
          position: [
            x + dx * size + Math.cos(angle) * reach,
            dy * size + spread(0.6) * size,
            z + Math.sin(angle) * reach,
          ],
          rotation: [-Math.PI / 2 + spread(1.4), spread(1.4), between(0, Math.PI)],
          scale: size * between(0.8, 1.3),
        });
      }
    }
  }

  // Trees and boulders stay outside the arena, so the horse never runs through them.
  for (let z = -60; z <= 28; z += 9) {
    for (const side of [-1, 1]) {
      acacia(side * (halfWidth + between(4, 16)), z + spread(5), between(0.8, 1.4));
      const size = between(0.7, 1.8);
      props.add(
        (z % 2 ? round : lumpy).clone(),
        C.stoneDark,
        [side * (halfWidth + between(2.5, 8)), size * 0.2, z + spread(8)],
        [spread(0.3), spread(3), 0],
        [size, size, size],
      );
    }
  }
  for (let x = -40; x <= 40; x += 13) acacia(x + spread(6), minZ - between(12, 26), between(0.9, 1.6));

  // A ring of torches shows where the arena ends.
  const torch = (x, z) => {
    wood.add(cylinder(0.08, 0.12, 1.5, 5), C.woodDark, [x, 0.75, z]);
    lit.add(cone(0.18, 0.45, 5), C.flame, [x, 1.7, z]);
    torches.push(x, 1.75, z);
  };
  for (let x = -halfWidth; x <= halfWidth; x += 6) {
    torch(x, minZ - 1.5);
    torch(x, maxZ + 1.5);
  }
  for (let z = minZ + 6; z < maxZ; z += 6) {
    torch(-halfWidth - 1.5, z);
    torch(halfWidth + 1.5, z);
  }

  // Two ranges, the farther one paler, so distance reads.
  for (let x = -120, n = 0; x <= 120; x += 21, n++) {
    const height = 6 + ((n * 7) % 9);
    props.add(ridge(11 + (n % 4) * 2, height, n), C.mesa, [x + ((n * 13) % 7), height / 2 - 1, -104 - (n % 3) * 6]);
    props.add(ridge(16, height * 1.5, n + 40), C.rose, [x + 11, height * 0.75 - 1, -135 - (n % 2) * 8]);
  }

  // Loose stones break up the bare ground.
  const pebbles = instanced(
    boulder(0.2, 1),
    new THREE.MeshStandardMaterial({ color: C.stoneDark, roughness: 1 }),
    Array.from({ length: 500 }, () => ({
      position: [spread(70), 0.02, between(-55, 26)],
      rotation: [0, between(0, 6), 0],
      scale: between(0.2, 1),
    })),
  );
  pebbles.receiveShadow = true;

  // Boulders inside the arena: cover to sneak behind, and what stops the rhino.
  for (const { x, z, r } of ROCKS) {
    props.add(round.clone(), C.stoneDark, [x, r * 0.35, z], [0, x, 0], [r * 1.05, r * 1.4, r * 1.05]);
    props.add(flat.clone(), C.stone, [x + r * 0.8, r * 0.1, z + r * 0.5], [0, z, 0], [r * 0.6, r * 0.6, r * 0.6]);
  }

  // The meteor crater.
  props.add(new THREE.TorusGeometry(7, 1.6, 10, 40), C.rock, [14, 0.2, -52], [Math.PI / 2, 0, 0]);
  props.add(lumpy.clone(), C.rock, [14, 1.2, -52], [0, 1, 0], [3.4, 3.4, 3.4]);
  for (let i = 0; i < 7; i++)
    lit.add(
      box(0.25, 0.1, 4),
      C.lava,
      [14 + Math.cos(i) * 3.6, 0.1, -52 + Math.sin(i) * 3.6],
      [0, -i + Math.PI / 2, 0],
    );
  const heart = glow(C.lava, 16);
  heart.position.set(14, 3, -50);

  const foliage = instanced(
    new THREE.PlaneGeometry(1.1, 1.1),
    windy(
      new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }),
      0.12,
    ),
    leaves,
  );
  foliage.castShadow = true;

  const earth = surface('earth', 0.12);
  const floor = new THREE.Mesh(terrain(), earth);
  floor.receiveShadow = true;
  const pond = new THREE.Mesh(ground.geometry(), solid());
  scene.add(
    floor,
    pond,
    grass,
    foliage,
    shadowed(props.geometry(), surface('rock', 0.3, 1.5)),
    pebbles,
    shadowed(wood.geometry(), surface('bark', 0.7, 0)),
    new THREE.Mesh(lit.geometry(), glowing()),
    glowPoints(torches, C.saffron, 3),
    heart,
  );

  createFence(scene, levelByKey('savanna').arena);

  let time = 0;
  return {
    update(dt) {
      time += dt;
      windTime.value += dt;
      heart.scale.setScalar(15 + Math.sin(time * 2) * 3);
    },
  };
}
