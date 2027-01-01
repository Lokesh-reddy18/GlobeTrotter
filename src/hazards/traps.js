import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { createWarningRing } from '../graphics/meshes.js';
import { builder, shadowed, surface } from '../graphics/shapes.js';
import { flat } from './shared.js';

// A circular saw blade with hooked teeth, standing in the x/y plane.
function sawBlade(material) {
  const TEETH = 18;
  const shape = new THREE.Shape();
  for (let i = 0; i <= TEETH; i++) {
    const angle = (i / TEETH) * Math.PI * 2;
    const at = (turn, r) => [Math.cos(angle + turn) * r, Math.sin(angle + turn) * r];
    if (i === 0) shape.moveTo(...at(0, 1.12));
    else shape.lineTo(...at(0, 1.12));
    if (i === TEETH) break;
    shape.lineTo(...at(0.26, 1.42));
    shape.lineTo(...at(0.24, 1.14));
  }
  const disc = shadowed(
    new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }),
    material,
  );
  for (const face of [-0.03, 0.08]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.025, 6, 40), material);
    ring.position.z = face;
    disc.add(ring);
    for (let k = 0; k < 5; k++) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), material);
      bolt.position.set(Math.cos(k * 1.257) * 0.42, Math.sin(k * 1.257) * 0.42, face);
      disc.add(bolt);
    }
  }
  const hub = shadowed(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 20), material);
  hub.rotation.x = Math.PI / 2;
  disc.add(hub);
  return disc;
}

export function createTraps(scene) {
  const iron = new THREE.MeshStandardMaterial({ color: 0xaeb4bd, metalness: 0.9, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b3a3c, metalness: 0.75, roughness: 0.5 });
  const pit = new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 1 });
  const masonry = surface('sandstone', 0.5, 1);
  const spikes = [
    [-8, -6],
    [8, -6],
    [-8, 7],
    [8, 7],
    [0, -11],
    [0, 12],
  ].map(([x, z], i) => {
    const base = new THREE.Group();
    base.position.set(x, 0, z);
    const hole = flat(new THREE.CircleGeometry(1.9, 40), pit);
    hole.position.y = 0.03;
    const rim = shadowed(new THREE.TorusGeometry(1.92, 0.11, 8, 48), dark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.06;
    // A collar of worn blocks, each set a little differently.
    const blocks = builder();
    for (let k = 0; k < 18; k++) {
      const angle = (k / 18) * Math.PI * 2;
      blocks.add(
        new THREE.BoxGeometry(0.7, 0.14 + Math.random() * 0.06, 0.42),
        0xb89a74,
        [Math.sin(angle) * 2.24, 0.05, Math.cos(angle) * 2.24],
        [0, angle + (Math.random() - 0.5) * 0.06, 0],
      );
    }
    base.add(hole, rim, shadowed(blocks.geometry(), masonry));
    // The grate the spikes come up through.
    for (let k = -3; k <= 3; k++) {
      const length = 2 * Math.sqrt(1.9 * 1.9 - (k * 0.52) ** 2);
      for (const turn of [0, Math.PI / 2]) {
        const bar = shadowed(new THREE.BoxGeometry(0.07, 0.05, length), dark);
        bar.position.set(turn ? 0 : k * 0.52, 0.07, turn ? k * 0.52 : 0);
        bar.rotation.y = turn;
        base.add(bar);
      }
    }
    const points = new THREE.Group();
    for (let a = -2; a <= 2; a++) {
      for (let c = -2; c <= 2; c++) {
        if (a * a + c * c > 5) continue;
        const cone = shadowed(new THREE.ConeGeometry(0.1, 1.7, 10), iron);
        cone.position.set(a * 0.52 + 0.26, 0.85, c * 0.52 + 0.26);
        points.add(cone);
      }
    }
    points.position.set(x, -1.8, z);
    const warning = createWarningRing(1.9);
    warning.position.set(x, 0.16, z);
    scene.add(base, points, warning);
    return { points, warning, at: { x, z }, offset: i * 0.9, sprung: false };
  });
  const blades = [-1, 1].map((side) => {
    const disc = sawBlade(iron);
    // The slot in the floor that the blade runs along.
    const slot = flat(new THREE.PlaneGeometry(29, 0.34), pit);
    slot.position.set(0, 0.05, side * 2.5);
    const blur = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 40),
      new THREE.MeshBasicMaterial({
        color: 0xdfe6ee,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    disc.add(blur);
    for (const edge of [-0.24, 0.24]) {
      const rail = shadowed(new THREE.BoxGeometry(29, 0.07, 0.09), dark);
      rail.position.set(0, 0.06, side * 2.5 + edge);
      scene.add(rail);
    }
    scene.add(disc, slot);
    return { disc, side };
  });
  let time = 0;
  let safeUntil = 0;

  return {
    update(dt, { player, hurt, enemies, effects }) {
      time += dt;
      for (const trap of spikes) {
        const cycle = (time + trap.offset) % 5.4;
        const up = cycle > 4;
        trap.warning.visible = cycle > 3 && !up;
        trap.points.position.y = THREE.MathUtils.damp(trap.points.position.y, up ? 0 : -1.8, 22, dt);
        if (up && !trap.sprung) {
          if (distance(player, trap.at) < 1.9) hurt(12);
          enemies.blast(trap.at, 2, 45);
        }
        trap.sprung = up;
      }
      for (const { disc, side } of blades) {
        disc.position.set(Math.sin(time * 0.8 * side) * 13, 0.7, side * 2.5);
        disc.rotation.z -= dt * 16 * side;
        if (Math.random() < dt * 18) effects.burst({ x: disc.position.x, y: 0, z: disc.position.z }, 0xffd27a, 1);
        if (time > safeUntil && distance(player, disc.position) < 1.5) {
          safeUntil = time + 1;
          hurt(12);
        }
        enemies.blast(disc.position, 1.4, 120 * dt);
      }
    },
    clear() {
      time = 0;
      safeUntil = 0;
      for (const trap of spikes) {
        trap.points.position.y = -1.8;
        trap.warning.visible = false;
        trap.sprung = false;
      }
    },
  };
}
