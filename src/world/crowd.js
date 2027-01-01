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
  out: [
    [1, -0.15, 0.1],
    [0.6, 0.75, 0.25],
  ],
  clap: [
    [0.25, -0.6, 0.65],
    [-0.75, 0.35, 0.6],
  ],
};
const POSES = [
  ['down', 'down'],
  ['up', 'down'],
  ['up', 'up'],
  ['clap', 'clap'],
  ['out', 'down'],
];
// Dyed wool and linen, one to each kind of spectator.
const CLOTHS = [0x8a2f25, 0xb0793a, 0x5e6b45, 0x3f5572, 0xcdbd9a, 0x6d4a66, 0x7a5236, 0xa8a196, 0x35625e, 0x9c4f2e];

// Their own dark clothes vanish against the stands, so they are dressed in the cloth of their kind.
function people(color) {
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const dress = (material) => (material.map?.image?.src?.includes('body') ? cloth : material);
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
    // Lit like everything else, so the stands take on the sun's colour and the haze.
    const material = new THREE.MeshLambertMaterial({ alphaTest: 0.5, visible: false });
    const mesh = new THREE.InstancedMesh(geometry, material, taken.length);
    taken.forEach(([x, y, z], i) => {
      mesh.setMatrixAt(i, matrix.makeTranslation(x, y, z));
      mesh.setColorAt(i, tint.setScalar(0.65 + ((i * 13 + kind * 5) % 9) / 22));
    });
    group.add(mesh);
    return { mesh, taken, pose: kind % POSES.length };
  });

  texturesReady().then(() => {
    rows.forEach(({ mesh, pose }, kind) => {
      mesh.material.map = snapshot(renderer, people(CLOTHS[kind])[Math.floor(kind / POSES.length)], POSES[pose]);
      mesh.material.visible = true;
      mesh.material.needsUpdate = true;
    });
  });

  return {
    group,
    // Cheering rolls round the stands in a wave; in between, each shifts in their own time.
    update(time) {
      for (const { mesh, taken, pose } of rows) {
        // The first pose has both arms down, and stays seated.
        if (!pose) continue;
        taken.forEach(([x, y, z], i) => {
          const wave = Math.max(0, Math.sin(Math.atan2(x, z) * 2 - time * 1.6)) ** 4;
          const hop = Math.abs(Math.sin(time * 7 + i)) * wave * 0.4 + Math.max(0, Math.sin(time * 2 + i * 1.7)) * 0.05;
          mesh.setMatrixAt(i, matrix.makeTranslation(x, y + hop, z));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
