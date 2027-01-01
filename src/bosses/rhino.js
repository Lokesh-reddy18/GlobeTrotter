import * as THREE from 'three';
import { PLAYER, RHINO } from '../config/tuning.js';
import { ROCKS } from '../config/levels.js';
import { distance } from '../core/geometry.js';
import { createChargeLane } from '../graphics/meshes.js';
import { createRhino } from '../characters/beasts.js';
import { COLORS } from '../config/palette.js';
import { discard } from '../graphics/shapes.js';
import { createReward } from './reward.js';

const START_Z = -34;

// Same interface as guardian.js, so main.js can treat every level's boss alike.
export function createRhinoBoss(scene, sound, effects) {
  let boss = null;

  const fighting = () => boss && !['arriving', 'dying', 'done'].includes(boss.state);
  const enraged = () => boss.hp < RHINO.hp / 2;

  function enter(state) {
    boss.state = state;
    boss.age = 0;
  }

  function removeLane() {
    if (boss?.lane) discard(boss.lane);
    if (boss) boss.lane = null;
  }

  function windUp(player) {
    const p = boss.model.group.position;
    boss.direction.set(player.x - p.x, 0, player.z - p.z).normalize();
    boss.model.group.rotation.y = Math.atan2(boss.direction.x, boss.direction.z);
    boss.lane = createChargeLane(RHINO.radius * 2, RHINO.chargeLength);
    boss.lane.position.set(p.x, 0.3, p.z);
    boss.lane.rotation.y = boss.model.group.rotation.y;
    scene.add(boss.lane);
    sound.play('roar');
    enter('windup');
  }

  return {
    spawn() {
      const model = createRhino();
      model.group.position.set(0, 0, START_Z);
      scene.add(model.group);
      boss = {
        model,
        state: 'arriving',
        age: 0,
        time: 0,
        hp: RHINO.hp,
        flash: 0,
        travelled: 0,
        struck: false,
        shard: null,
        lane: null,
        direction: new THREE.Vector3(),
      };
      sound.play('roar');
    },
    health: () => (boss && boss.hp > 0 ? boss.hp / RHINO.hp : null),
    radius: RHINO.radius,
    targets: () => (fighting() ? [boss.model.group.position] : []),
    defeated: () => boss?.state === 'done',
    hit(point, amount) {
      if (!fighting() || distance(boss.model.group.position, point) > RHINO.radius) return false;
      const dazed = boss.state === 'dazed';
      boss.hp -= amount * (dazed ? RHINO.dazedBonus : RHINO.armour);
      boss.flash = 0.1;
      sound.play('hit');
      // Grey chips show the armour is blocking; fire shows a clean hit.
      effects.burst(point, dazed ? COLORS.lava : COLORS.rhino, dazed ? 8 : 3);
      if (boss.hp <= 0) {
        removeLane();
        boss.shard = createReward(scene, boss.model.group.position);
        sound.play('shard');
        enter('dying');
      }
      return true;
    },
    update(dt, player, hurt) {
      if (!boss) return;
      const { group } = boss.model;
      const p = group.position;
      boss.age += dt;
      boss.time += dt;
      boss.flash -= dt;
      boss.model.flash(boss.flash > 0);
      boss.model.animate(boss.time, boss.state);

      const face = () => (group.rotation.y = Math.atan2(player.x - p.x, player.z - p.z));
      const walk = (speed) => {
        p.x += Math.sin(group.rotation.y) * speed * dt;
        p.z += Math.cos(group.rotation.y) * speed * dt;
      };

      if (boss.state === 'arriving') {
        face();
        walk(RHINO.walkSpeed * 4);
        if (boss.age >= 1.8) enter('stalk');
      } else if (boss.state === 'stalk') {
        face();
        if (distance(p, player) > 8) walk(RHINO.walkSpeed);
        if (boss.age >= RHINO.stalkTime * (enraged() ? 0.6 : 1)) windUp(player);
      } else if (boss.state === 'windup') {
        if (boss.age >= RHINO.windup * (enraged() ? 0.75 : 1)) {
          boss.travelled = 0;
          boss.struck = false;
          enter('charge');
        }
      } else if (boss.state === 'charge') {
        const step = RHINO.chargeSpeed * dt;
        p.addScaledVector(boss.direction, step);
        boss.travelled += step;
        effects.burst(p, COLORS.earth, 1);
        if (!boss.struck && distance(p, player) < RHINO.radius + PLAYER.radius) {
          boss.struck = true;
          hurt(RHINO.chargeDamage);
        }
        const rock = ROCKS.find((r) => distance(p, r) < r.r + 1.6);
        if (rock) {
          // Head first into stone: stunned long enough to be worth throwing everything at.
          p.addScaledVector(boss.direction, -1);
          removeLane();
          sound.play('blast');
          effects.burst(p, COLORS.stoneDark, 30);
          enter('dazed');
        } else if (boss.travelled >= RHINO.chargeLength || Math.abs(p.x) > 30 || Math.abs(p.z) > 30) {
          removeLane();
          enter('stumble');
        }
      } else if (boss.state === 'stumble') {
        if (boss.age >= RHINO.stumbleTime) enter('stalk');
      } else if (boss.state === 'dazed') {
        if (boss.age >= RHINO.dazedTime) enter('stalk');
      } else {
        group.rotation.z = Math.min(Math.PI / 2, boss.age);
        if (boss.shard.update(dt)) boss.state = 'done';
      }
    },
    clear() {
      if (!boss) return;
      removeLane();
      discard(boss.model.group);
      boss.shard?.remove();
      boss = null;
    },
  };
}
