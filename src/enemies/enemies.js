import * as THREE from 'three';
import { PLAYER, SLED, STEALTH } from '../config/tuning.js';
import { createSpearMesh, createWarningRing } from '../graphics/meshes.js';
import { COLORS } from '../config/palette.js';
import { glow, discard } from '../graphics/shapes.js';
import { distance, inSweep, keepOffRocks } from '../core/geometry.js';
import { turnToward } from '../characters/gait.js';

const RISE_TIME = 1.2;

const RADIUS = 0.9;

const HOVER = 4;

const DIVE_TIME = 0.9;

const DIVE_RADIUS = 2;

const GROUNDED_TIME = 1.5;

const WINDUP = 0.6;

const RECOVER = 0.7;

const FALL_TIME = 0.9;

const KNOCK_DECAY = 10;

const orbGeometry = new THREE.IcosahedronGeometry(0.35, 1);

const orbMaterial = new THREE.MeshBasicMaterial({ color: COLORS.eye });

function spawnPoint(player, arena, low) {
  const point = new THREE.Vector3();
  let tries = 0;
  do {
    point.set(THREE.MathUtils.randFloatSpread(arena.halfWidth * 2), 0, THREE.MathUtils.randFloat(low, arena.maxZ));
    if (arena.radius && Math.hypot(point.x, point.z) > arena.radius) continue;
    if (distance(point, player) >= 12) break;
  } while (++tries < 60);
  return point;
}

// `ctx.hurt(amount, from)` and `ctx.crouched()` come from the player.
export function createEnemies(scene, sound, effects) {
  let queue = [];
  let look = null;
  let level = null;
  const live = [];
  const shots = [];
  const fallen = [];

  const release = ({ model }) => {
    discard(model.group);
    model.dispose();
  };
  const removeEnemy = (i) => {
    if (live[i].dive) discard(live[i].dive.ring);
    release(live[i]);
    live.splice(i, 1);
  };
  // The beaten stop counting at once, but stay on screen long enough to topple.
  const topple = (i) => {
    const [enemy] = live.splice(i, 1);
    if (enemy.dive) discard(enemy.dive.ring);
    enemy.model.flash(false);
    enemy.model.group.rotation.order = 'YXZ';
    fallen.push({ ...enemy, age: 0, clock: enemy.age, dies: enemy.model.die?.() ?? 0 });
  };
  const removeShot = (i) => {
    discard(shots[i].mesh);
    shots.splice(i, 1);
  };

  // Sneaking enemies are already standing about; the rest rise from below, behind the far edge.
  const standing = () => level.stealth || level.mount === 'foot';

  function spawn(config, special, player) {
    const type = special ? look.specialType : 'melee';
    const model = special ? look.special() : look.melee();
    const { arena } = level;
    model.group.position.copy(
      spawnPoint(player, arena, level.stealth ? arena.minZ : arena.minZ - (arena.radius ? 0 : 8)),
    );
    model.group.position.y = -3;
    model.group.rotation.y = Math.atan2(player.x - model.group.position.x, player.z - model.group.position.z);
    scene.add(model.group);
    live.push({
      model,
      config,
      type,
      hp: config.hp,
      age: 0,
      cooldown: 1,
      flash: 0,
      dive: null,
      grounded: 0,
      alert: !level.stealth,
      knock: new THREE.Vector3(),
      from: player,
      windup: 0,
      recover: 0,
      wander: Math.random() * Math.PI * 2,
    });
  }

  function alertAround(enemy) {
    enemy.alert = true;
    const p = enemy.model.group.position;
    for (const other of live) if (distance(other.model.group.position, p) < STEALTH.packRange) other.alert = true;
  }

  // Divers circle above, mark a spot on the ground, swoop onto it, rest there, then climb back.
  function fly(enemy, dt, player, ctx) {
    const p = enemy.model.group.position;
    enemy.cooldown -= dt;
    enemy.grounded -= dt;
    if (enemy.dive) {
      const { from, ring } = enemy.dive;
      enemy.dive.age += dt;
      const t = Math.min(1, enemy.dive.age / DIVE_TIME);
      p.lerpVectors(from, ring.position, t * t);
      if (t < 1) return;
      if (distance(p, player) < DIVE_RADIUS) ctx.hurt(enemy.config.damage, p);
      discard(ring);
      enemy.dive = null;
      enemy.cooldown = 3.5;
      // Only hand weapons need the pause to reach them.
      enemy.grounded = level.mount === 'foot' ? GROUNDED_TIME : 0;
      return;
    }
    if (enemy.grounded > 0) return;
    const angle = enemy.age * 0.8 + enemy.config.speed;
    p.x = THREE.MathUtils.damp(p.x, player.x + Math.cos(angle) * 7, 1.2, dt);
    p.z = THREE.MathUtils.damp(p.z, player.z + Math.sin(angle) * 7, 1.2, dt);
    p.y = THREE.MathUtils.damp(p.y, HOVER, 2, dt);
    if (enemy.cooldown > 0) return;
    const ring = createWarningRing(DIVE_RADIUS);
    ring.position.set(player.x, 0.4, player.z);
    scene.add(ring);
    enemy.dive = { from: p.clone(), ring, age: 0 };
  }

  function shoot(from, to, damage) {
    const mesh = look.spears ? createSpearMesh() : new THREE.Mesh(orbGeometry, orbMaterial);
    mesh.position.set(from.x, 1.4, from.z);
    const direction = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
    if (look.spears) mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    else mesh.add(glow(COLORS.eye, 2));
    scene.add(mesh);
    shots.push({ mesh, direction, damage, life: 4 });
  }

  function wound(i, amount, point) {
    const enemy = live[i];
    const sneak = !enemy.alert;
    enemy.hp -= amount * (sneak ? STEALTH.sneakBonus : 1);
    enemy.flash = 0.12;
    // Blows shove their target back and interrupt a light wind-up.
    const p = enemy.model.group.position;
    enemy.knock.set(p.x - enemy.from.x, 0, p.z - enemy.from.z).setLength(Math.min(9, amount * 0.35));
    if (amount >= 16) enemy.windup = 0;
    effects.impact(enemy.hp > 0 ? amount / 90 : 0.5);
    alertAround(enemy);
    sound.play('hit');
    effects.burst(point, look.spark, 4);
    if (enemy.hp > 0) return;
    effects.burst(point, look.body, 18);
    topple(i);
  }

  // A shield stops blows from the front except while its owner is mid-attack.
  function shielded(enemy, point) {
    if (!look.shields || enemy.type !== 'melee' || enemy.windup > 0 || enemy.recover > 0) return false;
    sound.play('block');
    effects.burst(point, 0xfff0c0, 4);
    return true;
  }

  function moveGround(enemy, dt, player, ctx) {
    const p = enemy.model.group.position;
    const dx = player.x - p.x;
    const dz = player.z - p.z;
    const range = Math.hypot(dx, dz);
    const ranged = enemy.type === 'ranged';
    const reach = ranged ? 11 : PLAYER.radius + RADIUS;
    enemy.recover -= dt;

    if (enemy.windup > 0) {
      enemy.windup -= dt;
      if (ranged) turnToward(enemy.model.group, Math.atan2(dx, dz), dt);
      if (enemy.windup <= 0) {
        enemy.recover = RECOVER;
        if (ranged) shoot(p, player, enemy.config.damage);
        else if (range <= reach + 0.9) ctx.hurt(enemy.config.damage, p);
      }
      return;
    }
    turnToward(enemy.model.group, Math.atan2(dx, dz), dt);
    // Shooters would otherwise hang back beyond the far edge, out of reach of a hand weapon.
    const outside = p.z < level.arena.minZ || Math.abs(p.x) > level.arena.halfWidth;
    if (range > reach || (outside && range > 2)) {
      p.x += (dx / range) * enemy.config.speed * dt;
      p.z += (dz / range) * enemy.config.speed * dt;
    }
    enemy.cooldown -= dt;
    if (enemy.cooldown > 0 || range > reach + 0.2) return;
    enemy.cooldown = ranged ? 2.4 : look.shields ? 2.1 : 1.2;
    // Shooters always show their wind-up; only shielded foes do for a close blow.
    if (ranged || look.shields) enemy.windup = WINDUP;
    else {
      enemy.recover = RECOVER;
      ctx.hurt(enemy.config.damage, p);
    }
  }

  function wanderAbout(enemy, dt) {
    const p = enemy.model.group.position;
    enemy.wander += dt * 0.4;
    if (enemy.type === 'diver') {
      p.y = THREE.MathUtils.damp(p.y, HOVER, 2, dt);
      p.x += Math.cos(enemy.wander * 2) * 3 * dt;
      p.z += Math.sin(enemy.wander * 2) * 3 * dt;
    } else {
      p.x += Math.cos(enemy.wander) * 0.7 * dt;
      p.z += Math.sin(enemy.wander) * 0.7 * dt;
    }
    turnToward(enemy.model.group, Math.atan2(Math.cos(enemy.wander), Math.sin(enemy.wander)), dt);
  }

  return {
    startWave(config, delay, levelLook, currentLevel) {
      look = levelLook;
      level = currentLevel;
      queue = Array.from({ length: config.count }, (_, i) => ({
        wait: delay + i * (level.stealth ? 0.1 : 0.8),
        config,
        special: config.specialEvery > 0 && i % config.specialEvery === 0,
      }));
    },
    remaining: () => live.length + queue.length,
    nearest(from) {
      let best = null;
      for (const { model, age } of live) {
        const p = model.group.position;
        if (age >= RISE_TIME && (!best || distance(p, from) < distance(best, from))) best = p;
      }
      return best;
    },
    // A projectile at `point`.
    hit(point, amount) {
      // shortcut: hits ignore height, so arrows also reach flying vultures; add a height check if that looks wrong.
      const i = live.findIndex((e) => e.age >= RISE_TIME && distance(e.model.group.position, point) < RADIUS);
      if (i < 0) return false;
      if (!shielded(live[i], point)) wound(i, amount, point);
      return true;
    },
    // A swing of a hand weapon: everything on the ground inside the arc.
    sweep(from, dir, range, arc, amount) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i].model.group.position;
        if (live[i].age < RISE_TIME || p.y > 2.6 || !inSweep(from, dir, p, range + RADIUS, arc)) continue;
        if (!shielded(live[i], p)) wound(i, amount, p);
      }
    },
    // Traps and stampedes hurt whatever stands there.
    blast(point, radius, amount) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i].model.group.position;
        if (p.y < 2 && live[i].age >= RISE_TIME && distance(p, point) < radius) wound(i, amount, p);
      }
    },
    update(dt, player, ctx) {
      for (let i = queue.length - 1; i >= 0; i--) {
        const pending = queue[i];
        pending.wait -= dt;
        if (pending.wait > 0) continue;
        spawn(pending.config, pending.special, player);
        queue.splice(i, 1);
      }

      for (let i = fallen.length - 1; i >= 0; i--) {
        const body = fallen[i];
        const { group } = body.model;
        body.age += dt;
        group.position.addScaledVector(body.knock, dt);
        // A beast felled behind the sled is left behind with the ice.
        if (level.scroll) group.position.z += SLED.scroll * dt;
        body.knock.multiplyScalar(Math.exp(-4 * dt));
        // Those with a death clip fall by it; the rest topple.
        const lasts = body.dies ? body.dies + 0.6 : FALL_TIME;
        const t = body.age / lasts;
        if (body.dies) body.model.animate(body.clock + body.age);
        else group.rotation.x = -Math.min(1, t * t * 2.5) * (Math.PI / 2);
        // Flyers drop; everyone sinks away at the end.
        const floor = body.dies ? 0 : 0.2;
        group.position.y = t < 0.7 ? Math.max(floor, group.position.y - dt * 12) : group.position.y - dt * 2.5;
        if (t < 1) continue;
        release(body);
        fallen.splice(i, 1);
      }

      for (const enemy of live) {
        const p = enemy.model.group.position;
        enemy.from = player;
        p.addScaledVector(enemy.knock, dt);
        enemy.knock.multiplyScalar(Math.exp(-KNOCK_DECAY * dt));
        enemy.age += dt;
        enemy.flash -= dt;
        // A white-hot flash while winding up is the cue to block, then strike.
        enemy.model.flash(enemy.flash > 0 || enemy.windup > 0);
        let attack = 0;
        if (enemy.windup > 0) attack = (1 - enemy.windup / WINDUP) * 0.5;
        else if (enemy.recover > 0) attack = 1 - (enemy.recover / RECOVER) * 0.5;
        enemy.model.animate(enemy.age, attack, level.scroll);
        if (enemy.age < RISE_TIME) {
          p.y = standing() ? 0 : -3 * (1 - enemy.age / RISE_TIME);
          continue;
        }
        if (!enemy.alert) {
          const sight = ctx.crouched() ? STEALTH.crouchSight : STEALTH.sight;
          if (distance(p, player) < sight) {
            alertAround(enemy);
            sound.play('alert');
          } else {
            wanderAbout(enemy, dt);
            continue;
          }
        }
        if (enemy.type === 'diver') {
          turnToward(enemy.model.group, Math.atan2(player.x - p.x, player.z - p.z), dt, 5);
          fly(enemy, dt, player, ctx);
          continue;
        }
        p.y = Math.sin(enemy.age * 3) * 0.08;
        moveGround(enemy, dt, player, ctx);
        keepOffRocks(p, level.rocks, RADIUS);
      }

      // Keep them from stacking into one another.
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i].model.group.position;
          const b = live[j].model.group.position;
          const gap = distance(a, b);
          if (gap >= RADIUS * 2 || gap === 0) continue;
          const push = (RADIUS * 2 - gap) / 2 / gap;
          const x = (a.x - b.x) * push;
          const z = (a.z - b.z) * push;
          a.x += x;
          a.z += z;
          b.x -= x;
          b.z -= z;
        }
      }

      for (let i = shots.length - 1; i >= 0; i--) {
        const shot = shots[i];
        shot.life -= dt;
        shot.mesh.position.addScaledVector(shot.direction, 11 * dt);
        const struck = distance(shot.mesh.position, player) < PLAYER.radius;
        if (struck) ctx.hurt(shot.damage, shot.mesh.position);
        if (struck || shot.life <= 0) removeShot(i);
      }
    },
    clear() {
      queue = [];
      for (let i = live.length - 1; i >= 0; i--) removeEnemy(i);
      fallen.splice(0).forEach(release);
      for (let i = shots.length - 1; i >= 0; i--) removeShot(i);
    },
  };
}
