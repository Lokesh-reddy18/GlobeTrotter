import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { box, builder, cylinder, glow, glowing, rock, shadowed, solid, surface } from '../graphics/shapes.js';
import { createSpray } from '../graphics/spray.js';
import { createRower } from '../characters/rower.js';
import { createRider } from './rider.js';

function boatOutline(halfWidth, halfLength) {
  const shape = new THREE.Shape();
  shape.moveTo(0, halfLength);
  shape.quadraticCurveTo(halfWidth * 1.5, halfLength * 0.35, halfWidth * 0.75, -halfLength * 0.6);
  shape.quadraticCurveTo(halfWidth * 0.5, -halfLength, 0, -halfLength);
  shape.quadraticCurveTo(-halfWidth * 0.5, -halfLength, -halfWidth * 0.75, -halfLength * 0.6);
  shape.quadraticCurveTo(-halfWidth * 1.5, halfLength * 0.35, 0, halfLength);
  return shape;
}

// The shape is drawn in x/y, then laid flat so the bow points towards -z.
const slab = (b, color, halfWidth, halfLength, height, y) =>
  b.add(
    new THREE.ExtrudeGeometry(boatOutline(halfWidth, halfLength), { depth: height, bevelEnabled: false }),
    color,
    [0, y, 0],
    [-Math.PI / 2, 0, 0],
  );

function createHull() {
  const b = builder();
  const lamps = builder();
  slab(b, C.woodDark, 0.8, 2.4, 0.25, 0);
  slab(b, C.wood, 1.02, 2.7, 0.35, 0.25);
  slab(b, C.red, 1.06, 2.78, 0.14, 0.45);
  slab(b, C.gold, 1.12, 2.88, 0.08, 0.6);
  slab(b, C.woodDark, 0.9, 2.45, 0.04, 0.68);
  for (const [z, lean] of [
    [-2.75, -0.5],
    [2.75, 0.5],
  ]) {
    b.add(cylinder(0.08, 0.17, 1.1), C.wood, [0, 1.05, z], [lean, 0, 0]);
    b.add(rock(0.17), C.gold, [0, 1.6, z + Math.sign(z) * 0.28]);
  }
  for (const side of [-1, 1]) {
    for (let z = -1.6; z <= 1.6; z += 0.4) {
      const x = side * (1.12 - z * z * 0.07 + (z < 0 ? z * 0.08 : 0));
      b.add(rock(0.11), Math.round(z * 5) % 4 ? C.saffron : C.gold, [x, 0.62 - Math.cos(z * 4) * 0.07, z]);
    }
  }
  lamps.add(rock(0.13), C.flame, [0, 0.82, 2.35]);
  const group = new THREE.Group();
  const lamp = glow(C.flame, 0.9);
  lamp.position.set(0, 0.82, 2.35);
  group.add(shadowed(b.geometry(), surface('bark', 0.9, 0)), new THREE.Mesh(lamps.geometry(), glowing()), lamp);
  return group;
}

const INBOARD = 0.7;

function createOar(side) {
  const b = builder();
  b.add(cylinder(0.045, 0.045, 3.1, 8), C.wood, [side * (1.55 - INBOARD), 0, 0], [0, 0, Math.PI / 2]);
  b.add(box(0.7, 0.05, 0.3), C.gold, [side * 2.6, 0, 0]);
  const oar = shadowed(b.geometry(), solid());
  oar.position.set(side * 0.82, 0.98, 1.65);
  return oar;
}

// A soft V of broken water trailing the stern.
function createWake() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  for (let i = 0; i < 260; i++) {
    const along = Math.random();
    const side = Math.random() < 0.5 ? -1 : 1;
    context.fillStyle = `rgba(235, 246, 255, ${(1 - along) * 0.5})`;
    context.beginPath();
    context.ellipse(
      64 + side * (6 + along * 50) + (Math.random() - 0.5) * 12,
      along * 128,
      1.5 + Math.random() * 3,
      1 + Math.random() * 5,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 7).rotateX(-Math.PI / 2), material);
  wake.position.set(0, 0.12, 5.8);
  return wake;
}

export function createBoat() {
  const group = new THREE.Group();
  const hull = new THREE.Group();
  const rider = createRider('brace', 0.7);
  rider.object.position.z = -0.6;
  const rower = createRower({ y: 1.12, z: 0.95 });
  const bench = shadowed(box(1.5, 0.12, 0.5), new THREE.MeshStandardMaterial({ color: C.woodDark, roughness: 0.9 }));
  bench.position.set(0, 0.95, 0.9);
  const oars = [createOar(-1), createOar(1)];
  const wake = createWake();
  const hands = [new THREE.Vector3(), new THREE.Vector3()];
  hull.add(createHull(), bench, rider.object, rower.object, ...oars);
  const splash = createSpray({ color: 0xbfe4ff, size: 0.22, width: 0.9 });
  splash.points.position.z = -1.6;
  group.add(hull, wake, splash.points);
  let roll = 0;
  let pitch = 0;
  let stroke = 0;
  let effort = 0;
  return {
    group,
    height: 2.1,
    aim: (angle) => (rider.object.rotation.y = angle),
    animate(dt, pose) {
      effort = THREE.MathUtils.damp(effort, pose.pace > 0.05 ? 1 : 0, 4, dt);
      // She keeps a slow stroke going even when drifting.
      stroke += dt * (2 + effort * 3.6);
      const swing = Math.sin(stroke) * (0.16 + effort * 0.24);
      oars.forEach((oar, i) => {
        const side = i ? 1 : -1;
        // The blade dips on the pull and lifts clear on the way back.
        oar.rotation.set(0, side * swing, side * (-0.3 + Math.cos(stroke) * 0.13));
        oar.updateMatrix();
        hands[i].set(-side * INBOARD, 0, 0).applyMatrix4(oar.matrix);
      });
      rower.animate(hands, 0.12 + swing * 0.9);
      // The boat does the moving, so the archer's feet stay planted.
      rider.animate(dt, { ...pose, pace: 0 });
      // Rides the swell, heels away from a turn and dips as it gathers or loses way.
      const { vx = 0, vz = 0, az = 0 } = pose.motion ?? {};
      roll = THREE.MathUtils.damp(roll, vx * 0.014, 3, dt);
      pitch = THREE.MathUtils.damp(pitch, THREE.MathUtils.clamp(az * 0.004, -0.07, 0.07), 3, dt);
      hull.rotation.z = roll + Math.sin(stroke * 0.43) * 0.025;
      hull.rotation.x = pitch + Math.sin(stroke) * 0.012 * effort + Math.sin(stroke * 0.61) * 0.018;
      splash.update(dt, Math.hypot(vx, vz) / 10);
      wake.material.opacity = effort * 0.85;
      wake.scale.x = 1 + Math.sin(stroke * 1.7) * 0.05;
    },
  };
}
