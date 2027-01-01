import * as THREE from 'three';
import { YETI } from '../config/tuning.js';
import { createYeti } from '../characters/people.js';
import { distance } from '../core/geometry.js';
import { rock, discard } from '../graphics/shapes.js';
import { createReward } from './reward.js';

const ICE = 0xcdeeff;

// Same interface as guardian.js.
export function createYetiBoss(scene, sound, effects, attacks) {
  let boss = null;
  const iceMaterial = new THREE.MeshStandardMaterial({
    color: ICE,
    emissive: 0x335577,
    roughness: 0.2,
    flatShading: true,
  });
  const fighting = () => boss?.state === 'fighting';

  return {
    radius: YETI.radius,
    spawn() {
      const model = createYeti();
      model.group.position.set(0, 0, -24);
      scene.add(model.group);
      boss = {
        model,
        state: 'fighting',
        hp: YETI.hp,
        age: 0,
        time: 0,
        cooldown: 2,
        flash: 0,
        heat: 0,
        melted: 0,
        pose: 0,
        shard: null,
      };
      sound.play('roar');
    },
    health: () => (boss && boss.hp > 0 ? boss.hp / YETI.hp : null),
    targets: () => (fighting() ? [boss.model.group.position] : []),
    defeated: () => boss?.state === 'done',
    hit(point, amount, weapon) {
      if (!fighting() || distance(boss.model.group.position, point) > YETI.radius) return false;
      // Its ice armour halves blows until enough fire has melted it.
      boss.hp -= amount * (boss.melted > 0 ? 2 : 0.6);
      if (weapon === 'torch' && boss.melted <= 0 && ++boss.heat >= YETI.meltHits) {
        boss.heat = 0;
        boss.melted = YETI.meltTime;
        sound.play('crack');
        effects.burst(boss.model.group.position, ICE, 40);
      }
      boss.flash = 0.1;
      sound.play('hit');
      effects.burst(point, boss.melted > 0 ? 0xff8a1e : ICE, 6);
      if (boss.hp <= 0) {
        boss.state = 'dying';
        boss.age = 0;
        boss.shard = createReward(scene, boss.model.group.position);
        attacks.clear();
        sound.play('shard');
      }
      return true;
    },
    update(dt, player) {
      if (!boss) return;
      const { group } = boss.model;
      const p = group.position;
      boss.age += dt;
      boss.flash -= dt;
      boss.melted -= dt;
      boss.pose -= dt;
      boss.model.flash(boss.flash > 0 || boss.melted > 0);

      if (boss.state !== 'fighting') {
        group.rotation.x = Math.min(Math.PI / 2, boss.age);
        if (boss.shard.update(dt)) boss.state = 'done';
        return;
      }
      const range = distance(p, player);
      group.rotation.y = Math.atan2(player.x - p.x, player.z - p.z);
      if (range > 3.5 && boss.pose <= 0) {
        boss.time += dt;
        p.x += Math.sin(group.rotation.y) * YETI.speed * dt;
        p.z += Math.cos(group.rotation.y) * YETI.speed * dt;
      }
      boss.model.animate(boss.time);

      boss.cooldown -= dt;
      if (boss.cooldown > 0) return;
      boss.cooldown = YETI.attackEvery * (boss.hp < YETI.hp / 2 ? 0.75 : 1);
      boss.pose = 0.9;
      if (range < 8) {
        attacks.shockwave({ at: p, reach: 14, speed: 13, damage: YETI.stampDamage, color: ICE });
        return;
      }
      const chunk = new THREE.Mesh(rock(0.9, 1), iceMaterial);
      attacks.blast({
        at: player.clone(),
        from: p.clone().setY(5),
        rock: chunk,
        delay: 1.1,
        radius: 2.4,
        damage: YETI.boulderDamage,
        color: ICE,
      });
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
