import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { box, builder, cylinder, shadowed, solid } from '../graphics/shapes.js';
import { createSpray } from '../graphics/spray.js';
import { createHorseBody } from '../characters/horse.js';
import { createSledDog } from '../characters/monsters.js';
import { createRider } from './rider.js';

// How far the rider's hips sit above the horse's pelvis bone.
const SADDLE = 0.25;

// Built facing -z, like the boat's bow.
export function createHorse() {
  const horse = createHorseBody();
  horse.group.rotation.y = Math.PI;
  const rider = createRider('ride', 1.55);
  rider.object.position.y = horse.seatHeight() + SADDLE - rider.hip;
  const body = new THREE.Group();
  body.add(horse.group, rider.object);
  const group = new THREE.Group();
  const dust = createSpray({ color: 0xf0d8b0, size: 1.1, width: 0.4, dust: true });
  dust.points.position.z = 0.8;
  group.add(body, dust.points);
  const seat = rider.object.position.y;
  let stride = 0;
  let sit = 0;
  let last = 0;
  let bank = 0;
  let weight = 0;
  return {
    group,
    height: 3,
    aim: (angle) => (rider.object.rotation.y = angle),
    animate(dt, pose) {
      stride += dt * (3 + pose.pace * 11);
      const bob = horse.animate(dt, pose.pace);
      body.position.y = bob;
      // The body rocks with the gallop and banks into turns.
      // Along the way it faces: it digs in and rears its head when pulled up, and stretches out to start.
      const { motion } = pose;
      const surge = motion ? -motion.ax * Math.sin(group.rotation.y) - motion.az * Math.cos(group.rotation.y) : 0;
      weight = THREE.MathUtils.damp(weight, THREE.MathUtils.clamp(-surge * 0.006, -0.1, 0.16), 8, dt);
      body.rotation.x = Math.sin(stride + 1.2) * 0.05 * pose.pace + weight;
      dust.update(dt, pose.pace + Math.max(0, weight) * 6);
      const turn = dt > 0 ? Math.atan2(Math.sin(group.rotation.y - last), Math.cos(group.rotation.y - last)) / dt : 0;
      last = group.rotation.y;
      bank = THREE.MathUtils.damp(bank, THREE.MathUtils.clamp(turn * pose.pace * 0.06, -0.2, 0.2), 6, dt);
      body.rotation.z = bank;
      // The rider rises a beat behind the horse and crouches forward at speed.
      sit = THREE.MathUtils.damp(sit, bob, 18, dt);
      rider.object.position.y = seat + (sit - bob) * 1.6;
      rider.animate(dt, { ...pose, lean: pose.pace * 0.4 + Math.sin(stride) * 0.08 * pose.pace });
    },
  };
}

export function createFoot() {
  const group = new THREE.Group();
  const rider = createRider('stand', 0);
  group.add(rider.object);
  return {
    group,
    height: 1.6,
    aim: (angle) => (rider.object.rotation.y = angle),
    animate(dt, pose) {
      // He leans into the way he is going, and further while getting up to speed.
      const { motion, roll } = pose;
      const upright = !motion || roll !== null;
      const tip = (v, a) => (upright ? 0 : THREE.MathUtils.clamp(v * 0.014 + a * 0.004, -0.2, 0.2));
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, tip(motion?.vz, motion?.az), 12, dt);
      group.rotation.z = THREE.MathUtils.damp(group.rotation.z, -tip(motion?.vx, motion?.ax), 12, dt);
      rider.animate(dt, pose);
    },
  };
}

// A dog sled, built facing -z: the musher stands on the runners behind the basket.
export function createSled() {
  const b = builder();
  for (const side of [-1, 1]) {
    const runner = new THREE.CatmullRomCurve3(
      [
        [0, 0.5, -2.1],
        [0, 0.12, -1.6],
        [0, 0.08, 0],
        [0, 0.08, 1.3],
      ].map(([x, y, z]) => new THREE.Vector3(x + side * 0.55, y, z)),
    );
    b.add(new THREE.TubeGeometry(runner, 20, 0.06, 8), C.woodDark);
    for (const z of [-1.4, -0.5, 0.3]) b.add(cylinder(0.04, 0.04, 0.6), C.wood, [side * 0.55, 0.38, z]);
    b.add(box(0.09, 0.09, 2.2), C.wood, [side * 0.55, 0.68, -0.55]);
    b.add(cylinder(0.04, 0.04, 1.2), C.wood, [side * 0.42, 1.0, 0.42], [-0.25, 0, 0]);
  }
  b.add(box(1.1, 0.07, 1.9), C.wood, [0, 0.45, -0.65]);
  // Something to stand on: the runners sit wider than the musher's feet.
  b.add(box(1.16, 0.06, 0.75), C.woodDark, [0, 0.1, 0.78]);
  b.add(box(0.8, 0.4, 0.9), C.leather, [0, 0.72, -0.9]);
  b.add(box(1.0, 0.08, 0.08), C.gold, [0, 1.57, 0.3]);

  const group = new THREE.Group();
  const body = shadowed(b.geometry(), solid());
  const rider = createRider('sled', 0.12);
  rider.object.position.z = 0.75;
  const places = [
    [-0.8, -3.4],
    [0.8, -3.4],
    [-0.8, -6],
    [0.8, -6],
  ];
  const dogs = places.map(([x, z], i) => {
    const dog = createSledDog();
    dog.group.position.set(x, 0, z);
    dog.group.rotation.y = Math.PI;
    group.add(dog.group);
    return { ...dog, offset: i * 0.21 };
  });
  // A trace from the sled's nose to each dog's harness.
  const traces = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(
      places.flatMap(([x, z]) => [new THREE.Vector3(0, 0.45, -2), new THREE.Vector3(x, 0.95, z)]),
    ),
    new THREE.LineBasicMaterial({ color: C.leather }),
  );
  const snow = createSpray({ color: 0xeaf6ff, size: 0.35, width: 0.55 });
  snow.points.position.z = 1.2;
  group.add(body, rider.object, traces, snow.points);
  let pitch = 0;
  let time = 0;
  return {
    group,
    height: 1.7,
    aim: (angle) => (rider.object.rotation.y = angle),
    animate(dt, pose) {
      time += dt;
      // The musher leans into each turn and rides out the bumps.
      const turn = group.rotation.y;
      body.rotation.z = turn * 0.5;
      // Nose up as the dogs take the strain, nose down as it drags to a halt.
      pitch = THREE.MathUtils.damp(pitch, THREE.MathUtils.clamp(-(pose.motion?.az ?? 0) * 0.006, -0.08, 0.08), 6, dt);
      body.rotation.x = rider.object.rotation.x = pitch;
      rider.object.rotation.z = turn * 1.4;
      rider.object.position.y = 0.12 + Math.abs(Math.sin(time * 11)) * 0.035;
      rider.animate(dt, { ...pose, pace: 0 });
      for (const dog of dogs) dog.animate(time + dog.offset);
      snow.update(dt, 1);
    },
  };
}
