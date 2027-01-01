import { BOSS } from '../config/tuning.js';
import { distance } from '../core/geometry.js';
import { createFireball, createWarningRing } from '../graphics/meshes.js';
import { createGuardian } from '../characters/monsters.js';
import { COLORS } from '../config/palette.js';
import { discard } from '../graphics/shapes.js';
import { createReward } from './reward.js';

const RISE_TIME = 2.5;

export function createBoss(scene, sound, effects) {
  let boss = null;
  const fireballs = [];

  const removeFireball = (i) => {
    discard(fireballs[i].mesh, fireballs[i].ring);
    fireballs.splice(i, 1);
  };
  const clearFireballs = () => {
    for (let i = fireballs.length - 1; i >= 0; i--) removeFireball(i);
  };

  function launch(target) {
    const mesh = createFireball();
    const ring = createWarningRing(BOSS.blastRadius);
    ring.position.set(target.x, 0.35, target.z);
    mesh.position.copy(boss.model.group.position).setY(6);
    scene.add(mesh, ring);
    fireballs.push({ mesh, ring, from: mesh.position.clone(), to: ring.position.clone(), age: 0 });
  }

  const fighting = () => boss?.state === 'fighting';

  return {
    spawn() {
      const model = createGuardian();
      model.group.position.set(0, -8, BOSS.z);
      scene.add(model.group);
      boss = { model, state: 'rising', age: 0, time: 0, hp: BOSS.hp, cooldown: 1.5, flash: 0, shard: null };
      sound.play('roar');
    },
    health: () => (boss && boss.hp > 0 ? boss.hp / BOSS.hp : null),
    radius: BOSS.radius,
    targets: () => (fighting() ? [boss.model.group.position] : []),
    defeated: () => boss?.state === 'done',
    hit(point, amount) {
      if (!fighting() || distance(boss.model.group.position, point) > BOSS.radius) return false;
      boss.hp -= amount;
      boss.flash = 0.1;
      sound.play('hit');
      effects.burst(point, COLORS.lava, 5);
      if (boss.hp <= 0) {
        boss.state = 'dying';
        boss.age = 0;
        boss.shard = createReward(scene, boss.model.group.position);
        clearFireballs();
        sound.play('shard');
      }
      return true;
    },
    update(dt, player, hurt) {
      if (!boss) return;
      const { group } = boss.model;
      boss.age += dt;
      boss.time += dt;
      boss.flash -= dt;
      boss.model.flash(boss.flash > 0);
      boss.model.animate(boss.time, fighting() && boss.cooldown < 0.6);

      if (boss.state === 'rising') {
        group.position.y = -8 * (1 - Math.min(1, boss.age / RISE_TIME));
        if (boss.age >= RISE_TIME) boss.state = 'fighting';
      } else if (boss.state === 'fighting') {
        const enraged = boss.hp < BOSS.hp / 2;
        group.position.x = Math.sin(boss.time * (enraged ? 0.8 : 0.5)) * 8;
        boss.cooldown -= dt;
        if (boss.cooldown <= 0) {
          boss.cooldown = enraged ? BOSS.fireEvery * 0.75 : BOSS.fireEvery;
          for (const offset of enraged ? [-7, 0, 7] : [0]) {
            launch({ x: player.x + offset, z: player.z });
          }
          sound.play('fireball');
        }
      } else {
        group.position.y -= dt * 2.5;
        group.scale.multiplyScalar(1 - dt * 0.35);
        if (boss.shard.update(dt)) boss.state = 'done';
      }

      for (let i = fireballs.length - 1; i >= 0; i--) {
        const ball = fireballs[i];
        ball.age += dt;
        const t = Math.min(1, ball.age / BOSS.warnTime);
        ball.mesh.position.lerpVectors(ball.from, ball.to, t);
        ball.mesh.position.y += Math.sin(t * Math.PI) * 6;
        ball.mesh.rotation.x += dt * 8;
        ball.ring.scale.setScalar(1 + Math.sin(ball.age * 18) * 0.06);
        if (t < 1) continue;
        if (distance(ball.to, player) < BOSS.blastRadius) hurt(BOSS.fireDamage);
        sound.play('blast');
        effects.burst(ball.to, COLORS.flame, 24);
        removeFireball(i);
      }
    },
    clear() {
      clearFireballs();
      if (!boss) return;
      discard(boss.model.group);
      boss.shard?.remove();
      boss = null;
    },
  };
}
