import * as THREE from 'three';
import { ARROW, WEAPONS } from '../config/tuning.js';
import { createSpearMesh } from '../graphics/meshes.js';
import { keepOffRocks } from '../core/geometry.js';
import { discard } from '../graphics/shapes.js';

const SPEAR = { speed: 30, life: 0.75, pickup: 1.8 };

// The four weapons share one interface: attack() once per press interval, update() every frame.
// `targets.point` and `targets.sweep` are how anything gets hurt.
export function createWeapons(scene, arrows, sound) {
  const flying = [];
  const grounded = [];
  let arena = null;
  let rocks;
  let ammo = WEAPONS.spear.ammo;
  let regrow = 0;

  const remove = (list, i) => {
    discard(list[i].mesh);
    list.splice(i, 1);
  };

  // A spear that has landed waits on the ground to be picked up again.
  function land(spear) {
    const p = spear.mesh.position;
    p.x = THREE.MathUtils.clamp(p.x, -arena.halfWidth, arena.halfWidth);
    p.z = THREE.MathUtils.clamp(p.z, arena.minZ, arena.maxZ);
    keepOffRocks(p, rocks, 0);
    p.y = 0.7;
    spear.mesh.rotation.x = 2.7;
    grounded.push(spear);
  }

  const attacks = {
    bow(from, dir, height) {
      arrows.fire(from.x + dir.x, height, from.z + dir.y, dir.x, dir.y);
      sound.play('bow');
    },
    spear(from, dir, height) {
      if (ammo <= 0) return;
      ammo--;
      const mesh = createSpearMesh();
      mesh.position.set(from.x + dir.x, height, from.z + dir.y);
      mesh.rotation.set(Math.PI / 2, 0, -Math.atan2(dir.x, dir.y), 'ZXY');
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir.x, 0, dir.y).normalize());
      scene.add(mesh);
      flying.push({ mesh, dir: new THREE.Vector3(dir.x, 0, dir.y), life: SPEAR.life });
      sound.play('bow');
    },
  };
  for (const name of ['torch', 'sword']) {
    attacks[name] = (from, dir, height, targets) => {
      const { range, arc, damage } = WEAPONS[name];
      targets.sweep(from, dir, range, arc, damage, name);
      sound.play('swing');
    };
  }

  return {
    ammo: () => ammo,
    attack(name, from, dir, height, targets) {
      attacks[name](from, dir, height, targets);
    },
    update(dt, player, targets) {
      arrows.update(dt, (point) => targets.point(point, WEAPONS.bow.damage, 'bow'));

      for (let i = flying.length - 1; i >= 0; i--) {
        const spear = flying[i];
        spear.life -= dt;
        spear.mesh.position.addScaledVector(spear.dir, SPEAR.speed * dt);
        spear.mesh.position.y = THREE.MathUtils.damp(spear.mesh.position.y, ARROW.height, 8, dt);
        if (spear.life <= 0 || targets.point(spear.mesh.position, WEAPONS.spear.damage, 'spear')) {
          flying.splice(i, 1);
          land(spear);
        }
      }

      for (let i = grounded.length - 1; i >= 0; i--) {
        const p = grounded[i].mesh.position;
        if (Math.hypot(p.x - player.x, p.z - player.z) > SPEAR.pickup) continue;
        ammo = Math.min(WEAPONS.spear.ammo, ammo + 1);
        remove(grounded, i);
        sound.play('pick');
      }

      // Never leave the player unarmed: an empty hand slowly gets a new spear.
      regrow = ammo === 0 ? regrow + dt : 0;
      if (regrow >= WEAPONS.spear.regrow) {
        regrow = 0;
        ammo = 1;
      }
    },
    clear(nextArena, nextRocks) {
      arena = nextArena;
      rocks = nextRocks;
      arrows.clear();
      for (let i = flying.length - 1; i >= 0; i--) remove(flying, i);
      for (let i = grounded.length - 1; i >= 0; i--) remove(grounded, i);
      ammo = WEAPONS.spear.ammo;
      regrow = 0;
    },
  };
}
