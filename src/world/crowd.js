import * as THREE from 'three';
import { findBone, texturesReady } from '../core/assets.js';
import { createMandakini } from '../characters/people.js';
import { aimBone } from '../characters/motion.js';
import { createRudhra } from '../characters/rudhra.js';

// Arm directions [upper, forearm] for the left arm; the right one is mirrored.
const ARMS = {
  down: [
    [0.18, -1, 0.05],
    [0.08, -1, 0.35],
  ],
  up: [
    [0.55, 0.75, 0.1],
    [0.12, 1, 0.15],
  ],
};
const POSES = [
  ['down', 'down'],
  ['up', 'down'],
  ['up', 'up'],
];
const TUNICS = [0xffffff, 0xffb8a0, 0xbcd0ff, 0xffe2a8, 0xd8c0f0];

// Their own dark clothes vanish against the stands, so they are dressed in pale cloth that each seat tints.
const cloth = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 1 });
const dress = (material) => (material.map?.image?.src?.includes('body') ? cloth : material);

function people() {
  const hero = createRudhra();
  hero.update(0, {
    stance: 'stand',
    pace: 0,
    weapon: 'none',
    swing: 1,
    blocking: false,
    crouched: false,
    loaded: false,
  });
  return [hero.object, createMandakini()].map((figure) => {
    figure.traverse((part) => {
      if (part.isMesh && part.material)
        part.material = Array.isArray(part.material) ? part.material.map(dress) : dress(part.material);
    });
    return figure;
  });
}

// A snapshot of one posed figure on a transparent background.
function snapshot(renderer, figure, pose) {
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight(0xfff0d8, 2);
  light.position.set(-1, 2, 3);
  scene.add(figure, new THREE.HemisphereLight(0xffffff, 0x806050, 1.8), light);
  pose.forEach((arm, side) => {
    const mirror = side ? -1 : 1;
    const [upper, fore, hand] = ['UpperArm', 'Forearm', 'Hand'].map((part) =>
      findBone(figure, `Bip01${side ? 'R' : 'L'}${part}`),
    );
    const [a, b] = ARMS[arm].map(([x, y, z]) => [x * mirror, y, z]);
    aimBone(figure, upper, fore, a);
    aimBone(figure, fore, hand, b);
  });
  const camera = new THREE.OrthographicCamera(-0.75, 0.75, 2.75, -0.05, 0.1, 10);
  camera.position.z = 5;
  const target = new THREE.WebGLRenderTarget(128, 256, { colorSpace: THREE.SRGBColorSpace });
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, 1);
  return target.texture;
}

// Hundreds of spectators as flat pictures of the real figures: six draw calls however full the stands are.
export function createCrowd(renderer, seats) {
  const group = new THREE.Group();
  const kinds = 2 * POSES.length;
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const geometry = new THREE.PlaneGeometry(0.93, 1.74).translate(0, 0.87, 0);
  const rows = Array.from({ length: kinds }, (_, kind) => {
    const taken = seats.filter((_, i) => (i * 7) % kinds === kind);
    const material = new THREE.MeshBasicMaterial({ alphaTest: 0.5, visible: false });
    const mesh = new THREE.InstancedMesh(geometry, material, taken.length);
    taken.forEach(([x, y, z], i) => {
      mesh.setMatrixAt(i, matrix.makeTranslation(x, y, z));
      mesh.setColorAt(i, tint.set(TUNICS[(i + kind) % TUNICS.length]));
    });
    group.add(mesh);
    return { mesh, taken, cheering: kind % POSES.length };
  });

  texturesReady().then(() => {
    const figures = POSES.map(people);
    rows.forEach(({ mesh }, kind) => {
      mesh.material.map = snapshot(
        renderer,
        figures[kind % POSES.length][Math.floor(kind / POSES.length)],
        POSES[kind % POSES.length],
      );
      mesh.material.visible = true;
      mesh.material.needsUpdate = true;
    });
  });

  return {
    group,
    // Those with raised arms bounce.
    update(time) {
      for (const { mesh, taken, cheering } of rows) {
        if (!cheering) continue;
        taken.forEach(([x, y, z], i) =>
          mesh.setMatrixAt(i, matrix.makeTranslation(x, y + Math.max(0, Math.sin(time * 6 + i)) * 0.18 * cheering, z)),
        );
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
