import * as THREE from 'three';
import { COLORS as C } from '../config/palette.js';
import { box, builder, cylinder, glowPoints, shadowed, solid } from '../graphics/shapes.js';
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
  group.add(body);
  const seat = rider.object.position.y;
  let stride = 0;
  let sit = 0;
  let last = 0;
  let bank = 0;
  return {
    group,
    height: 3,
    aim: (angle) => (rider.object.rotation.y = angle),
    animate(dt, pose) {
      stride += dt * (3 + pose.pace * 11);
      const bob = horse.animate(dt, pose.pace);
      body.position.y = bob;
      // The body rocks with the gallop and banks into turns.
      body.rotation.x = Math.sin(stride + 1.2) * 0.05 * pose.pace;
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
    animate: rider.animate,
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
  b.add(box(0.8, 0.4, 0.9), C.leather, [0, 0.72, -0.9]);
  b.add(box(1.0, 0.08, 0.08), C.gold, [0, 1.57, 0.3]);

  const group = new THREE.Group();
  const body = shadowed(b.geometry(), solid());
  const rider = createRider('sled', 0.12);
  rider.object.position.z = 0.75;
  const places = [
    [-0.7, -3.2],
    [0.7, -3.2],
    [-0.7, -4.9],
    [0.7, -4.9],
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
  // Snow thrown up behind the runners.
  const flakes = Array.from({ length: 90 }, (_, i) => ({ age: i / 90, side: i % 2 ? 1 : -1 }));
  const spray = glowPoints(
    flakes.flatMap(() => [0, -5, 0]),
    0xeaf6ff,
    0.35,
  );
  group.add(body, rider.object, traces, spray);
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
      rider.object.rotation.z = turn * 1.4;
      rider.object.position.y = 0.12 + Math.abs(Math.sin(time * 11)) * 0.035;
      rider.animate(dt, { ...pose, pace: 0 });
      for (const dog of dogs) dog.animate(time + dog.offset);
      const at = spray.geometry.attributes.position;
      flakes.forEach((flake, i) => {
        flake.age = (flake.age + dt * 2.2) % 1;
        const t = flake.age;
        at.setXYZ(
          i,
          flake.side * (0.55 + t * (0.4 + (i % 7) * 0.12)),
          0.1 + Math.sin(t * Math.PI) * (0.3 + (i % 5) * 0.1),
          1.2 + t * 4,
        );
      });
      at.needsUpdate = true;
    },
  };
}
