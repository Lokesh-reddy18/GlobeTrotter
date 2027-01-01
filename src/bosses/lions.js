import { levelByKey } from '../config/levels.js';
import { LIONS, PLAYER } from '../config/tuning.js';
import { createLion } from '../characters/beasts.js';
import { distance } from '../core/geometry.js';
import { createChargeLane } from '../graphics/meshes.js';
import { discard } from '../graphics/shapes.js';
import { createReward } from './reward.js';

const CROUCH = 0.75;
const POUNCE = 11;

// Two lions that circle on opposite sides and take turns to spring. Same interface as guardian.js.
export function createLionBoss(scene, sound, effects) {
  let boss = null;
  const alive = () => boss.lions.filter((lion) => lion.hp > 0);
  const limit = () => levelByKey('rome').arena.radius;

  const dropLane = (lion) => {
    if (lion.lane) discard(lion.lane);
    lion.lane = null;
  };

  function prowl(lion, dt, player, hurt) {
    const { group } = lion.model;
    const p = group.position;
    lion.age += dt;
    const face = (x, z) => (group.rotation.y = Math.atan2(x - p.x, z - p.z));

    if (lion.state === 'prowl') {
      const angle = boss.time * 0.5 + lion.side * Math.PI;
      const x = player.x + Math.cos(angle) * 8;
      const z = player.z + Math.sin(angle) * 8;
      face(x, z);
      const gap = Math.hypot(x - p.x, z - p.z);
      if (gap > 0.3) {
        p.x += ((x - p.x) / gap) * LIONS.speed * dt;
        p.z += ((z - p.z) / gap) * LIONS.speed * dt;
      }
      lion.model.animate(boss.time);
      if (lion.age > lion.wait) {
        lion.state = 'crouch';
        lion.age = 0;
        face(player.x, player.z);
        lion.lane = createChargeLane(LIONS.radius * 2, POUNCE);
        lion.lane.position.set(p.x, 0.3, p.z);
        lion.lane.rotation.y = group.rotation.y;
        scene.add(lion.lane);
        sound.play('roar');
      }
    } else if (lion.state === 'crouch') {
      lion.model.animate(boss.time, Math.min(1, lion.age / 0.3), 0.08);
      if (lion.age >= CROUCH) {
        lion.state = 'pounce';
        lion.age = 0;
        lion.struck = false;
      }
    } else if (lion.state === 'pounce') {
      p.x += Math.sin(group.rotation.y) * LIONS.pounceSpeed * dt;
      p.z += Math.cos(group.rotation.y) * LIONS.pounceSpeed * dt;
      p.y = Math.sin(Math.min(1, (lion.age * LIONS.pounceSpeed) / POUNCE) * Math.PI) * 1.6;
      lion.model.animate(
        boss.time,
        0,
        -0.35 * Math.cos(Math.min(1, (lion.age * LIONS.pounceSpeed) / POUNCE) * Math.PI),
      );
      if (!lion.struck && distance(p, player) < LIONS.radius + PLAYER.radius) {
        lion.struck = true;
        hurt(LIONS.damage, p);
      }
      if (lion.age * LIONS.pounceSpeed >= POUNCE) {
        p.y = 0;
        dropLane(lion);
        lion.state = 'rest';
        lion.age = 0;
      }
    } else {
      lion.model.animate(boss.time);
      if (lion.age >= LIONS.restTime) {
        lion.state = 'prowl';
        lion.age = 0;
        // A lone survivor springs more often.
        lion.wait = (alive().length === 1 ? 1.2 : 2.4) + Math.random();
      }
    }
    const out = Math.hypot(p.x, p.z);
    if (out > limit()) {
      p.x *= limit() / out;
      p.z *= limit() / out;
    }
  }

  return {
    radius: LIONS.radius,
    spawn() {
      const lions = [-1, 1].map((sign, side) => {
        const model = createLion();
        model.group.position.set(sign * 11, 0, -9);
        scene.add(model.group);
        return {
          model,
          side,
          hp: LIONS.hp,
          state: 'prowl',
          age: 0,
          wait: 2 + side * 1.6,
          flash: 0,
          lane: null,
          struck: false,
        };
      });
      boss = { lions, time: 0, done: false, shard: null };
      sound.play('roar');
    },
    health() {
      if (!boss) return null;
      const total = boss.lions.reduce((sum, lion) => sum + Math.max(0, lion.hp), 0);
      return total > 0 ? total / (LIONS.hp * 2) : null;
    },
    targets: () => (boss ? alive().map((lion) => lion.model.group.position) : []),
    defeated: () => Boolean(boss?.done),
    hit(point, amount) {
      if (!boss) return false;
      const lion = alive().find((each) => distance(each.model.group.position, point) <= LIONS.radius);
      if (!lion) return false;
      lion.hp -= amount * (lion.state === 'rest' ? 1.5 : 1);
      lion.flash = 0.1;
      sound.play('hit');
      effects.burst(point, 0xffc04d, 6);
      if (lion.hp <= 0) {
        dropLane(lion);
        lion.model.group.position.y = 0;
        sound.play('roar');
        if (!alive().length) {
          boss.shard = createReward(scene, lion.model.group.position);
          sound.play('shard');
        }
      }
      return true;
    },
    update(dt, player, hurt) {
      if (!boss) return;
      boss.time += dt;
      for (const lion of boss.lions) {
        lion.flash -= dt;
        lion.model.flash(lion.flash > 0);
        if (lion.hp > 0) prowl(lion, dt, player, hurt);
        else lion.model.group.rotation.z = Math.min(Math.PI / 2, lion.model.group.rotation.z + dt * 3);
      }
      if (!boss.shard) return;
      boss.done = boss.shard.update(dt);
    },
    clear() {
      if (!boss) return;
      for (const lion of boss.lions) {
        dropLane(lion);
        discard(lion.model.group);
      }
      boss.shard?.remove();
      boss = null;
    },
  };
}
