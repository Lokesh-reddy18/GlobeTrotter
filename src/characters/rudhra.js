import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { findBone, loadFbx, textured } from '../core/assets.js';
import clips from './clips.json';
import { aimBone, createPoser, loadMotion } from './motion.js';

const HEIGHT = 2.15;

async function loadModel() {
  const body = textured('models/heroes/body.jpg');
  const head = textured('models/heroes/head.jpg');
  const model = await loadFbx('models/heroes/rudhra.fbx', (name) => (/head/i.test(name) ? head : body));
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  model.scale.multiplyScalar(HEIGHT / size.y);
  return model;
}

const [source, idle, walk, run, crouch, talking] = await Promise.all([
  loadModel(),
  ...['idle', 'walk', 'run', 'crouch', 'talk'].map((name) => loadMotion(`animations/${name}.json`)),
]);
const SLASHES = [clips.slash1, clips.slash2, clips.slash3];
const [ready] = clips.ready.frames;
const [guard] = clips.guard.frames;

// The frame of a clip at `t` (0 → 1), blended with its neighbour.
function sample({ frames }, t) {
  const at = THREE.MathUtils.clamp(t, 0, 1) * (frames.length - 1);
  const a = frames[Math.floor(at)];
  const b = frames[Math.ceil(at)];
  const k = at % 1;
  return Object.fromEntries(
    Object.entries(a).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map((v, i) => v + (b[key][i] - v) * k) : value + (b[key] - value) * k,
    ]),
  );
}

// Ground covered per second by a clip at its natural rate, in game units.
const paceOf = (motion) => (motion.distance * source.scale.x) / motion.duration;

const standard = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...options });
const mesh = (geometry, material) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  return m;
};

// The avatar has short hair, so long locks are added as curved strands, relative to the head bone.
function createHair() {
  const strands = [];
  for (let i = 0; i <= 14; i++) {
    const angle = Math.PI * (0.52 + (i / 14) * 0.96);
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x * 0.04, 0.24, z * 0.04),
      new THREE.Vector3(x * 0.125, 0.17, z * 0.13),
      new THREE.Vector3(x * 0.135, 0.03, z * 0.15),
      new THREE.Vector3(x * 0.16, -0.1 - (i % 3) * 0.025, z * 0.15),
    ]);
    strands.push(new THREE.TubeGeometry(curve, 12, 0.032, 6));
  }
  return mesh(mergeGeometries(strands), standard(0x1c120e));
}

function createQuiver() {
  const quiver = new THREE.Group();
  quiver.add(mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.65, 16), standard(0x4a2c1a)));
  for (const x of [-0.04, 0, 0.04]) {
    const arrow = mesh(new THREE.CapsuleGeometry(0.018, 0.14, 4, 8), standard(0xf3e3c0));
    arrow.position.set(x, 0.4 - Math.abs(x), 0);
    quiver.add(arrow);
  }
  quiver.rotation.z = -0.5;
  return quiver;
}

function createBow() {
  const curve = new THREE.CatmullRomCurve3(
    [
      [0, -0.75, -0.16],
      [0, -0.45, 0.04],
      [0, -0.1, 0.04],
      [0, 0, 0],
      [0, 0.1, 0.04],
      [0, 0.45, 0.04],
      [0, 0.75, -0.16],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const wood = mesh(new THREE.TubeGeometry(curve, 32, 0.03, 8), standard(0x8a5a2b, { metalness: 0.2 }));
  const string = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([curve.getPoint(0), new THREE.Vector3(), curve.getPoint(1)]),
    new THREE.LineBasicMaterial({ color: 0xf3e3c0 }),
  );
  string.frustumCulled = false;
  wood.add(string);
  return { wood, string };
}

// Hand weapons are built along +y from the grip, then turned to point where each pose needs.
function createSpear() {
  const spear = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.028, 0.032, 2.2, 10), standard(0x7a4a26));
  const tip = mesh(new THREE.ConeGeometry(0.075, 0.32, 10), standard(0xcfd4da, { metalness: 0.8, roughness: 0.3 }));
  shaft.position.y = 0.3;
  tip.position.y = 1.55;
  spear.add(shaft, tip);
  return spear;
}

function createTorch() {
  const torch = new THREE.Group();
  const handle = mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.9, 10), standard(0x4e2619));
  handle.position.y = 0.3;
  const wrap = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.24, 12), standard(0x2a1a10, { roughness: 1 }));
  wrap.position.y = 0.8;
  const flames = [
    [0.17, 0.5, 0xff6a14],
    [0.11, 0.42, 0xffb23a],
    [0.06, 0.3, 0xfff0a0],
  ].map(([r, h, color]) => {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }),
    );
    flame.position.y = 0.9 + h / 2;
    torch.add(flame);
    return flame;
  });
  torch.add(handle, wrap);
  torch.userData.flames = flames;
  return torch;
}

function createSword() {
  const sword = new THREE.Group();
  const steel = standard(0xdfe4ea, { metalness: 0.85, roughness: 0.25 });
  const bronze = standard(0xc08a3a, { metalness: 0.7, roughness: 0.35 });
  const blade = mesh(new THREE.BoxGeometry(0.09, 0.95, 0.025), steel);
  blade.position.y = 0.6;
  const point = mesh(new THREE.ConeGeometry(0.064, 0.18, 4), steel);
  point.position.y = 1.16;
  point.scale.z = 0.3;
  const guard = mesh(new THREE.BoxGeometry(0.3, 0.06, 0.09), bronze);
  guard.position.y = 0.11;
  const grip = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), standard(0x3a2016));
  sword.add(blade, point, guard, grip);
  return sword;
}

// A round shield facing +z.
function createShield() {
  const shield = new THREE.Group();
  const face = mesh(
    new THREE.SphereGeometry(0.62, 28, 10, 0, Math.PI * 2, 0, 0.85),
    standard(0x9c2f22, { side: THREE.DoubleSide }),
  );
  face.rotation.x = Math.PI / 2;
  face.position.z = -0.41;
  const rim = mesh(new THREE.TorusGeometry(0.465, 0.035, 10, 32), standard(0xc08a3a, { metalness: 0.7 }));
  const boss = mesh(new THREE.SphereGeometry(0.12, 16, 12), standard(0xc08a3a, { metalness: 0.8, roughness: 0.3 }));
  boss.position.z = 0.21;
  shield.add(face, rim, boss);
  return shield;
}

// Directions are in the rider's own frame: +z is where they face, +x is their left.
const LEGS = {
  stand: { thigh: [0.16, -1, 0.04], calf: [0.04, -1, -0.04] },
  sled: { thigh: [0.22, -1, 0.18], calf: [0.04, -1, -0.15] },
  ride: { thigh: [1, -0.4, 0.5], calf: [0.25, -1, -0.25] },
  brace: { thigh: [0.3, -1, 0.16], calf: [0.04, -1, -0.16] },
  crouch: { thigh: [0.22, -0.55, 0.85], calf: [0.08, -0.75, -0.66] },
};

export function createRudhra() {
  const object = new THREE.Group();
  const model = clone(source);
  object.add(model);
  const bones = Object.fromEntries(
    [
      'Pelvis',
      'Spine1',
      'Head',
      'LUpperArm',
      'LForearm',
      'LHand',
      'RUpperArm',
      'RForearm',
      'RHand',
      'LThigh',
      'LCalf',
      'LFoot',
      'RThigh',
      'RCalf',
      'RFoot',
    ].map((name) => [name, findBone(model, `Bip01${name}`)]),
  );
  const rest = [];
  model.traverse((b) => b.isBone && rest.push([b, b.quaternion.clone(), b.position.clone()]));
  const pose = createPoser(model);
  const bow = createBow();
  const hair = createHair();
  const quiver = createQuiver();
  const held = { spear: createSpear(), torch: createTorch(), sword: createSword() };
  const shield = createShield();
  object.add(bow.wood, hair, quiver, shield, ...Object.values(held));
  object.updateWorldMatrix(true, true);
  const hip = object.worldToLocal(bones.Pelvis.getWorldPosition(new THREE.Vector3())).y;

  const world = new THREE.Quaternion();
  const parentWorld = new THREE.Quaternion();
  const hand = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const along = new THREE.Vector3();
  const vertical = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const sideways = new THREE.Vector3(1, 0, 0);
  let time = 0;
  let gait = 0;
  let stride = 0;
  let moving = 0;
  let twist = 0;

  // Turns `bone` about an axis of the rider's own frame (vertical unless said), keeping its pose.
  function swivel(bone, angle, about = vertical) {
    bone.updateWorldMatrix(true, false);
    object.getWorldQuaternion(parentWorld);
    turn.setFromAxisAngle(axis.copy(about).applyQuaternion(parentWorld), angle);
    bone.getWorldQuaternion(world).premultiply(turn);
    bone.parent.getWorldQuaternion(parentWorld).invert();
    bone.quaternion.copy(parentWorld.multiply(world));
  }

  const point = (bone, child, direction) => aimBone(object, bone, child, direction);

  const arm = (side, upper, fore) => {
    point(bones[`${side}UpperArm`], bones[`${side}Forearm`], upper);
    point(bones[`${side}Forearm`], bones[`${side}Hand`], fore);
  };
  const place = (prop, bone, direction) => {
    object.worldToLocal(bone.getWorldPosition(prop.position));
    if (direction) prop.quaternion.setFromUnitVectors(up, along.set(...direction).normalize());
  };

  return {
    object,
    hip,
    // pose: { stance, pace, speed, travel (movement angle from where he aims), weapon,
    //         swing (0 just attacked … 1 ready), combo, roll (0 → 1 while dodging), blocking, crouched, loaded }
    update(
      dt,
      {
        stance,
        speed = 0,
        travel = 0,
        weapon,
        swing,
        combo = 0,
        roll = null,
        blocking,
        crouched,
        loaded,
        lean: tilt = 0,
        hit = 0,
        talk = 0,
        talkPhase = 0,
      },
    ) {
      time += dt;
      for (const [b, quaternion, position] of rest) {
        b.quaternion.copy(quaternion);
        b.position.copy(position);
      }

      const standing = stance === 'stand';
      moving = THREE.MathUtils.damp(moving, standing && speed > 0.4 ? 1 : 0, 12, dt);
      // Backpedalling plays the stride in reverse with the hips turned the other way.
      const backward = Math.abs(travel) > 1.9;
      const lead = backward ? travel - Math.sign(travel) * Math.PI : travel;
      twist = THREE.MathUtils.damp(twist, moving > 0.5 ? THREE.MathUtils.clamp(lead, -1.3, 1.3) : 0, 10, dt);

      if (crouched) {
        pose(crouch, time / crouch.duration);
      } else {
        pose(idle, time / idle.duration);
        pose(talking, talkPhase, talk);
        const running = THREE.MathUtils.smoothstep(speed, paceOf(walk), paceOf(run));
        const length = THREE.MathUtils.lerp(walk.distance, run.distance, running) * source.scale.x;
        // Matching the stride to the ground covered stops the feet sliding.
        stride += ((backward ? -1 : 1) * speed * dt) / length;
        pose(walk, stride, moving);
        pose(run, stride, moving * running);
      }
      object.updateWorldMatrix(true, true);

      // No captured clips for these: riding, on the sled, and creeping while crouched.
      const creeping = crouched && speed > 0.4;
      if (!standing || creeping) {
        // Steps keep pace with the ground covered, and the hips bob with them.
        gait += dt * (creeping ? speed * 2.2 : 7);
        const { thigh, calf } = LEGS[crouched ? 'crouch' : stance];
        for (const [side, x] of [
          ['L', 1],
          ['R', -1],
        ]) {
          const step = creeping ? Math.sin(gait) * x : 0;
          const lift = creeping ? Math.max(0, Math.cos(gait) * x) : 0;
          point(bones[`${side}Thigh`], bones[`${side}Calf`], [thigh[0] * x, thigh[1], thigh[2] + step * 0.4]);
          point(bones[`${side}Calf`], bones[`${side}Foot`], [calf[0] * x, calf[1], calf[2] + step * 0.2 - lift * 0.5]);
        }
      }

      if (stance === 'ride') point(bones.Spine1, bones.Head, [0, 1, 0.08 + tilt]);

      // The hips follow the feet while the chest stays on the target.
      swivel(bones.Pelvis, twist);
      swivel(bones.Spine1, -twist);
      const melee = weapon === 'torch' || weapon === 'sword';
      const sway = Math.sin(stride * Math.PI * 2) * 0.25 * moving;

      bow.wood.visible = quiver.visible = weapon === 'bow';
      held.spear.visible = weapon === 'spear' && loaded && swing > 0.7;
      held.torch.visible = weapon === 'torch';
      held.sword.visible = shield.visible = weapon === 'sword';
      // Attacks and the guard come from captured clips; the bow has none, so it is posed by hand.
      const captured = melee ? SLASHES[combo % SLASHES.length] : clips.throw;
      const acting = swing < 1 && weapon !== 'bow' && weapon !== 'none';
      let frame = melee ? (blocking ? guard : ready) : null;
      if (acting) frame = sample(captured, swing);
      // Ease in and out, so a clip never snaps on or off.
      const blend = acting ? Math.min(1, swing / 0.12, (1 - swing) / 0.25) : 1;
      const mix = (key, rest) => (acting ? frame[key].map((v, i) => rest[i] + (v - rest[i]) * blend) : frame[key]);
      let grip = null;

      // After loosing, the hand flicks back past the ear, reaches to the string, then draws.
      const follow = 1 - THREE.MathUtils.smoothstep(swing, 0.15, 0.4);
      const draw = swing < 0.15 ? 1 : THREE.MathUtils.smoothstep(swing, 0.5, 1);
      if (weapon === 'bow') {
        // An archer stands side-on with the face to the target.
        swivel(bones.Spine1, -0.55);
        swivel(bones.Head, 0.55);
        arm('L', [0.12, -0.02 + follow * 0.08, 1], [-0.08, follow * 0.1, 1]);
        arm('R', [-1, 0.05, 0.55 - draw * 0.65], [0.85, 0.22, 0.75 - draw * 0.35]);
      } else if (weapon === 'spear' && !acting) {
        arm('L', [0.35, -0.25 - sway, 0.9], [0.1, -sway, 1]);
        arm('R', [-0.75, 0.25, -0.35], [0.15, 0.95, 0.15]);
      } else if (frame) {
        if (acting) swivel(bones.Spine1, frame.yaw * blend * 0.8);
        arm('R', mix('ru', ready.ru), mix('rf', ready.rf));
        grip = mix('grip', ready.grip);
        // On the sled the free hand holds the bar.
        if (weapon === 'torch' && stance === 'sled') arm('L', [0.2, -0.6, 0.75], [-0.1, -0.15, 1]);
        else if (weapon === 'torch') arm('L', [0.45, -0.75, 0.2 + sway], [0.1, -0.35, 0.9]);
        else if (acting || blocking) arm('L', mix('lu', guard.lu), mix('lf', guard.lf));
        else arm('L', [0.55, -0.7, 0.35 + sway], [-0.1, -0.15, 1]);
      }

      if (roll !== null) {
        // The roll takes over the whole body, turned to face the way he is diving.
        const tumble = sample(clips.roll, roll);
        const cos = Math.cos(travel);
        const sin = Math.sin(travel);
        const turned = ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin];
        for (const [b, quaternion] of rest) b.quaternion.copy(quaternion);
        model.position.y = (tumble.height - 1) * hip;
        object.updateWorldMatrix(true, true);
        swivel(bones.Pelvis, travel);
        point(bones.Pelvis, bones.Spine1, turned(tumble.hips));
        point(bones.Spine1, bones.Head, turned(tumble.spine));
        for (const [side, thigh, shin] of [
          ['L', 'lt', 'ls'],
          ['R', 'rt', 'rs'],
        ]) {
          point(bones[`${side}Thigh`], bones[`${side}Calf`], turned(tumble[thigh]));
          point(bones[`${side}Calf`], bones[`${side}Foot`], turned(tumble[shin]));
        }
        arm('L', turned(tumble.lu), turned(tumble.lf));
        arm('R', turned(tumble.ru), turned(tumble.rf));
        grip = turned(tumble.grip);
      } else {
        model.position.y = creeping ? Math.abs(Math.cos(gait)) * 0.05 : 0;
      }

      // A blow knocks the chest and head back.
      if (hit > 0) {
        swivel(bones.Spine1, -hit * 0.35, sideways);
        swivel(bones.Head, -hit * 0.25, sideways);
      }

      object.updateWorldMatrix(true, true);
      place(hair, bones.Head);
      place(quiver, bones.Spine1);
      quiver.position.y += 0.12;
      quiver.position.z -= 0.2;

      place(bow.wood, bones.LHand);
      bow.wood.position.z += 0.06;
      object.worldToLocal(bones.RHand.getWorldPosition(hand)).sub(bow.wood.position);
      const string = bow.string.geometry.attributes.position;
      // The string is straight until the hand is back on it.
      const pull = swing >= 0.5 ? THREE.MathUtils.smoothstep(swing, 0.5, 0.65) : 0;
      string.setXYZ(1, hand.x * pull, hand.y * pull, Math.min(-0.16, -0.16 * (1 - pull) + hand.z * pull));
      string.needsUpdate = true;

      place(held.spear, bones.RHand, [0, 0.05, 1]);
      place(held.torch, bones.RHand, grip ?? [-0.15, 1, 0.35]);
      place(held.sword, bones.RHand, grip ?? [-0.2, 0.75, 0.65]);
      place(shield, bones.LHand);
      shield.position.z += 0.12;
      shield.quaternion.setFromAxisAngle(up, blocking ? 0 : 0.5);
      if (roll !== null) shield.visible = held.spear.visible = false;
      held.torch.userData.flames.forEach((flame, i) =>
        flame.scale.set(1, 0.8 + 0.3 * Math.abs(Math.sin(time * (11 + i * 4) + i)), 1),
      );
    },
  };
}
