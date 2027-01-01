import * as THREE from 'three';
import { KUMBHA } from '../config/tuning.js';
import { levelByKey } from '../config/levels.js';
import { createSorcerer } from '../characters/people.js';
import { distance } from '../core/geometry.js';
import { createFireball } from '../graphics/meshes.js';
import { createShard, discard } from '../graphics/shapes.js';
import { createReward } from './reward.js';

const SHIFT_TIME = 3;
const FIRE = 0xff5a14;

// Kumbha in three shapes. Same interface as guardian.js, plus form() so the game can change how you move.
export function createKumbhaBoss(scene, sound, effects, attacks) {
  let boss = null;
  const forms = () => levelByKey('finale').forms;
  const fighting = () => boss?.state === 'fighting';

  function shape(form) {
    if (boss?.model) discard(boss.model.group);
    const model = createSorcerer(form === 2 ? 4.8 : 8.5 - form * 1.4);
    model.group.position.set(0, 0, -18);
    const shards = Array.from({ length: 5 }, () => {
      const shard = createShard();
      shard.scale.set(0.45, 0.8, 0.45);
      model.group.add(shard);
      return shard;
    });
    scene.add(model.group);
    return { model, shards };
  }

  const fireball = (p, at, delay, damage) =>
    attacks.blast({ at, from: p.clone().setY(6), rock: createFireball(), delay, radius: 2.5, damage, color: FIRE });

  function attack(player) {
    const p = boss.model.group.position;
    const turn = boss.count++ % 2;
    const toPlayer = Math.atan2(player.x - p.x, player.z - p.z);
    sound.play('fireball');
    if (boss.form === 0) {
      for (const dx of turn ? [-6, 0, 6] : [0]) fireball(p, { x: player.x + dx, z: player.z }, 1.2, 14);
    } else if (boss.form === 1) {
      for (const spread of turn ? [-0.4, 0, 0.4] : [0]) {
        attacks.lane({
          at: p.clone(),
          angle: toPlayer + spread,
          width: 2.6,
          length: 45,
          delay: 1,
          damage: 15,
          color: FIRE,
        });
      }
    } else if (turn) {
      attacks.shockwave({ at: p, reach: 20, speed: 11, damage: 14, color: FIRE });
    } else {
      fireball(p, player.clone(), 1, 14);
      attacks.lane({ at: p.clone(), angle: toPlayer, width: 2.4, length: 26, delay: 0.9, damage: 13, color: FIRE });
    }
  }

  function move(dt, player) {
    const { group } = boss.model;
    const p = group.position;
    if (boss.form === 0) p.x = Math.sin(boss.time * 0.5) * 7;
    else if (boss.form === 1) {
      p.x = THREE.MathUtils.damp(p.x, Math.sin(boss.time * 0.7) * 9, 2, dt);
      p.z = THREE.MathUtils.damp(p.z, -6 + Math.cos(boss.time * 0.7) * 7, 2, dt);
    } else if (distance(p, player) > 3.6) {
      p.x += Math.sin(group.rotation.y) * 2.4 * dt;
      p.z += Math.cos(group.rotation.y) * 2.4 * dt;
    }
    group.rotation.y = Math.atan2(player.x - p.x, player.z - p.z);
  }

  return {
    radius: KUMBHA.radius,
    spawn() {
      boss = {
        form: 0,
        state: 'fighting',
        hp: KUMBHA.formHp,
        age: 0,
        time: 0,
        cooldown: 2.5,
        flash: 0,
        count: 0,
        shard: null,
        shrug: 0,
      };
      Object.assign(boss, shape(0));
      sound.play('roar');
    },
    form: () => (boss ? boss.form : 0),
    // True just after a blow from the wrong weapon, so the game can say so.
    shrugged() {
      const recent = boss?.shrug > 0;
      if (boss) boss.shrug = 0;
      return recent;
    },
    health() {
      if (!boss || boss.state === 'dying' || boss.state === 'done') return null;
      const left = forms().length - 1 - boss.form;
      return (left * KUMBHA.formHp + Math.max(0, boss.hp)) / (forms().length * KUMBHA.formHp);
    },
    targets: () => (fighting() ? [boss.model.group.position] : []),
    defeated: () => boss?.state === 'done',
    hit(point, amount, weapon) {
      if (!fighting() || distance(boss.model.group.position, point) > KUMBHA.radius) return false;
      const weak = forms()[boss.form].weak === weapon;
      boss.hp -= amount * (weak ? 1 : KUMBHA.resist);
      boss.flash = 0.1;
      if (!weak) boss.shrug = 1;
      sound.play(weak ? 'hit' : 'block');
      effects.burst(point, weak ? FIRE : 0x888888, 6);
      if (boss.hp > 0) return true;
      attacks.clear();
      sound.play('roar');
      effects.burst(boss.model.group.position, FIRE, 60);
      boss.age = 0;
      if (boss.form < forms().length - 1) boss.state = 'shifting';
      else {
        boss.state = 'dying';
        boss.shard = createReward(scene, boss.model.group.position, { size: 2, top: 6, seconds: 5 });
        sound.play('shard');
      }
      return true;
    },
    update(dt, player) {
      if (!boss) return;
      const { group } = boss.model;
      boss.age += dt;
      boss.time += dt;
      boss.flash -= dt;
      boss.model.flash(boss.flash > 0);
      boss.model.animate(boss.time);
      boss.shards.forEach((shard, i) => {
        const angle = boss.time * 1.2 + (i / 5) * Math.PI * 2;
        shard.position.set(Math.cos(angle) * 3, 4 + Math.sin(angle * 2) * 0.8, Math.sin(angle) * 3);
      });

      if (boss.state === 'shifting') {
        group.scale.setScalar(Math.max(0.05, 1 - boss.age / SHIFT_TIME));
        group.rotation.y += dt * 12;
        if (boss.age < SHIFT_TIME) return;
        boss.form++;
        Object.assign(boss, shape(boss.form), { state: 'fighting', hp: KUMBHA.formHp, cooldown: 3, count: 0 });
        sound.play('roar');
      } else if (boss.state === 'fighting') {
        move(dt, player);
        boss.cooldown -= dt;
        if (boss.cooldown > 0) return;
        boss.cooldown = KUMBHA.attackEvery;
        attack(player);
      } else {
        group.position.y -= dt;
        group.scale.multiplyScalar(1 - dt * 0.25);
        group.rotation.y += dt * 4;
        if (boss.shard.update(dt)) boss.state = 'done';
      }
    },
    clear() {
      attacks.clear();
      if (!boss) return;
      discard(boss.model.group);
      boss.shard?.remove();
      boss = null;
    },
  };
}
