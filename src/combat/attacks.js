import * as THREE from 'three';
import { distance } from '../core/geometry.js';
import { createChargeLane, createWarningRing } from '../graphics/meshes.js';
import { discard } from '../graphics/shapes.js';

// Warned attacks shared by bosses: every one shows where it will land before it does.
// They pass no `from` to hurt(), so a shield cannot stop them; move or dodge.
export function createAttacks(scene, sound, effects) {
  let live = [];

  const add = (attack) => {
    scene.add(...attack.meshes);
    live.push(attack);
  };

  return {
    // A spot that erupts after `delay`; with `rock`, something also arcs down onto it from `from`.
    blast({ at, delay, radius, damage, color, from, rock }) {
      const ring = createWarningRing(radius);
      ring.position.set(at.x, 0.35, at.z);
      const end = new THREE.Vector3(at.x, 0.6, at.z);
      const start = from?.clone();
      if (rock) rock.position.copy(start);
      add({
        meshes: rock ? [ring, rock] : [ring],
        age: 0,
        tick(player, hurt) {
          const t = Math.min(1, this.age / delay);
          ring.scale.setScalar(1 + Math.sin(this.age * 18) * 0.06);
          if (rock) {
            rock.position.lerpVectors(start, end, t);
            rock.position.y += Math.sin(t * Math.PI) * 6;
            rock.rotation.x += 0.15;
          }
          if (t < 1) return false;
          if (distance(at, player) < radius) hurt(damage);
          sound.play('blast');
          effects.burst(end, color, 22);
          effects.impact(0.35);
          return true;
        },
      });
    },
    // A ring that spreads along the ground; dodge through it.
    shockwave({ at, reach, speed, damage, color }) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.06, 8, 64),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(at.x, 0.4, at.z);
      let struck = false;
      sound.play('blast');
      add({
        meshes: [ring],
        age: 0,
        tick(player, hurt) {
          const radius = 1 + this.age * speed;
          ring.scale.set(radius, radius, 4);
          if (!struck && Math.abs(distance(ring.position, player) - radius) < 0.8) {
            struck = true;
            hurt(damage);
          }
          return radius > reach;
        },
      });
    },
    // A straight strip that fires after `delay`.
    lane({ at, angle, width, length, delay, damage, color }) {
      const strip = createChargeLane(width, length);
      strip.position.set(at.x, 0.3, at.z);
      strip.rotation.y = angle;
      const dirX = Math.sin(angle);
      const dirZ = Math.cos(angle);
      add({
        meshes: [strip],
        age: 0,
        tick(player, hurt) {
          if (this.age < delay) return false;
          const along = (player.x - at.x) * dirX + (player.z - at.z) * dirZ;
          const across = Math.abs((player.x - at.x) * dirZ - (player.z - at.z) * dirX);
          if (along > 0 && along < length && across < width / 2 + 0.5) hurt(damage);
          sound.play('blast');
          for (let d = 2; d < length; d += 2.5)
            effects.burst({ x: at.x + dirX * d, y: 0.5, z: at.z + dirZ * d }, color, 3);
          return true;
        },
      });
    },
    update(dt, player, hurt) {
      live = live.filter((attack) => {
        attack.age += dt;
        if (!attack.tick(player, hurt)) return true;
        discard(...attack.meshes);
        return false;
      });
    },
    clear() {
      for (const attack of live) discard(...attack.meshes);
      live = [];
    },
  };
}
