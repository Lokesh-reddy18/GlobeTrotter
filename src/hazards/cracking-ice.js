import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { basic, flat, ragged } from './shared.js';
import { discard } from '../graphics/shapes.js';

// Jagged cracks that wander out from the middle and fork, drawn once and reused at any angle.
function crackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.strokeStyle = '#fff';
  context.lineCap = 'round';
  const wander = (x, y, angle, width) => {
    while (width > 0.4) {
      angle += (Math.random() - 0.5) * 0.9;
      const nx = x + Math.cos(angle) * 14;
      const ny = y + Math.sin(angle) * 14;
      if (Math.hypot(nx - 128, ny - 128) > 124) return;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(nx, ny);
      context.stroke();
      [x, y] = [nx, ny];
      width *= 0.86;
      if (width > 1.5 && Math.random() < 0.3) wander(x, y, angle + (Math.random() < 0.5 ? 1 : -1), width * 0.6);
    }
  };
  for (let i = 0; i < 7; i++) wander(128, 128, (i / 7) * Math.PI * 2 + Math.random() * 0.5, 5);
  return new THREE.CanvasTexture(canvas);
}

export function createCrackingIce(scene) {
  const RADIUS = 2.3;
  const CRACK = 1.6;
  const OPEN = 6;
  const water = basic(0x06283c, 0.95);
  const lines = basic(0x2f6f9e, 0.95);
  lines.map = crackTexture();
  const rim = basic(0xe8f8ff, 0.9);
  let holes = [];
  let wait = 2;

  function crack(at) {
    const group = new THREE.Group();
    group.position.set(at.x, 0.12, at.z);
    const web = flat(new THREE.PlaneGeometry(RADIUS * 2.4, RADIUS * 2.4), lines);
    web.rotation.z = Math.random() * Math.PI * 2;
    group.add(web);
    const hole = flat(ragged(RADIUS), water);
    hole.position.y = 0.02;
    // A pale lip of broken ice round the water.
    const lip = new THREE.Mesh(hole.geometry, rim);
    lip.scale.setScalar(1.08);
    lip.position.z = -0.01;
    hole.add(lip);
    // Drawn after the cracks, which end at the water.
    hole.renderOrder = lip.renderOrder = 1;
    hole.visible = false;
    group.add(hole);
    scene.add(group);
    holes.push({ group, hole, age: 0, dunked: false });
  }

  return {
    update(dt, { player, level, hurt, enemies, sound }) {
      wait -= dt;
      if (wait <= 0) {
        wait = 1.8;
        const { halfWidth, minZ, maxZ } = level.arena;
        crack({
          x: THREE.MathUtils.clamp(player.x + THREE.MathUtils.randFloatSpread(12), -halfWidth, halfWidth),
          z: THREE.MathUtils.clamp(player.z + THREE.MathUtils.randFloatSpread(12), minZ, maxZ),
        });
      }
      holes = holes.filter((entry) => {
        entry.age += dt;
        const open = entry.age > CRACK;
        if (open && !entry.hole.visible) {
          entry.hole.visible = true;
          sound.play('crack');
        }
        if (open) {
          const centre = entry.group.position;
          const gap = distance(player, centre);
          // Falling in costs health once, and you haul yourself back onto the edge.
          if (gap < RADIUS) {
            if (!entry.dunked) hurt(9);
            entry.dunked = true;
            const push = RADIUS / Math.max(gap, 0.1);
            player.x = centre.x + (player.x - centre.x) * push;
            player.z = centre.z + (player.z - centre.z || 0.1) * push;
          }
          enemies.blast(centre, RADIUS * 0.7, 40 * dt);
        }
        if (entry.age < CRACK + OPEN) return true;
        discard(entry.group);
        return false;
      });
    },
    clear() {
      for (const entry of holes) discard(entry.group);
      holes = [];
      wait = 2;
    },
  };
}
