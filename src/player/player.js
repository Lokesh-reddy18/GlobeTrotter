import * as THREE from 'three';
import { ARROW, FOOT, HORSE, PLAYER, SLED, WEAPONS } from '../config/tuning.js';
import { createMotion, keepOffRocks } from '../core/geometry.js';
import { createBoat } from './boat.js';
import { createFoot, createHorse, createSled } from './mounts.js';

// How long each weapon's attack animation plays.
const SWING_TIME = { bow: 0.3, spear: 0.55, torch: 0.42, sword: 0.4 };
const FLINCH = 0.3;
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createPlayer(scene, camera, weapons) {
  const mounts = { boat: createBoat(), horse: createHorse(), foot: createFoot(), sled: createSled() };
  for (const each of Object.values(mounts)) scene.add(each.group);
  const position = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ARROW.height);
  const target = new THREE.Vector3();
  const facing = new THREE.Vector2(0, -1);
  const dash = new THREE.Vector2();
  const slide = new THREE.Vector2();
  const stride = new THREE.Vector2();
  const motion = createMotion();
  let aimed = Math.PI;
  let hurtTime = 0;
  let level;
  let kind;
  let mount;
  let weapon = 'bow';
  let heading = Math.PI;
  let speed = 0;
  let cooldown = 0;
  let swing = 1;
  let combo = 0;
  let time = 0;
  let dashTime = 0;
  let safeTime = 0;
  let dashCooldown = 0;
  let blocking = false;
  let crouched = false;

  const clampToArena = () => {
    const { halfWidth, minZ, maxZ, radius } = level.arena;
    position.x = THREE.MathUtils.clamp(position.x, -halfWidth, halfWidth);
    position.z = THREE.MathUtils.clamp(position.z, minZ, maxZ);
    const out = Math.hypot(position.x, position.z);
    if (radius && out > radius) position.multiplyScalar(radius / out);
    keepOffRocks(position, level.rocks, 0.6);
  };

  const movers = {
    boat(dt, move) {
      position.x += move.x * PLAYER.speed * dt;
      position.z += move.z * PLAYER.speed * dt;
      position.y = Math.sin(time * 2) * 0.08;
      const { rotation } = mount.group;
      rotation.y = THREE.MathUtils.damp(rotation.y, -move.x * 0.35, 6, dt);
      rotation.z = Math.sin(time * 1.6) * 0.03;
      return Math.hypot(move.x, move.z);
    },
    // `heading` is atan2(x, z) of the direction the horse runs.
    horse(dt, move) {
      const push = Math.min(1, Math.hypot(move.x, move.z));
      if (push > 0.1) {
        const turn = turnBy(heading, Math.atan2(move.x, move.z));
        heading += THREE.MathUtils.clamp(turn, -HORSE.turn * dt, HORSE.turn * dt);
        speed = Math.min(HORSE.speed * push, speed + HORSE.accel * dt);
      } else {
        speed = Math.max(0, speed - HORSE.brake * dt);
      }
      position.x += Math.sin(heading) * speed * dt;
      position.z += Math.cos(heading) * speed * dt;
      mount.group.rotation.y = heading + Math.PI;
      return speed / HORSE.speed;
    },
    foot(dt, move) {
      if (dashTime > 0) {
        stride.copy(dash).multiplyScalar(FOOT.dodgeSpeed);
      } else {
        // A raised shield slows you down; feet take a moment to start and stop.
        const walk = (crouched ? FOOT.crouchSpeed : FOOT.speed) * (blocking ? 0.35 : 1);
        stride.x = THREE.MathUtils.damp(stride.x, move.x * walk, 14, dt);
        stride.y = THREE.MathUtils.damp(stride.y, move.z * walk, 14, dt);
      }
      position.x += stride.x * dt;
      position.z += stride.y * dt;
      return Math.min(1, stride.length() / FOOT.speed);
    },
    // Runners on ice: the sled keeps sliding after you stop steering.
    sled(dt, move) {
      slide.x = THREE.MathUtils.damp(slide.x, move.x * SLED.speed, SLED.grip, dt);
      slide.y = THREE.MathUtils.damp(slide.y, move.z * SLED.speed * 0.6, SLED.grip, dt);
      position.x += slide.x * dt;
      position.z += slide.y * dt;
      mount.group.rotation.y = -slide.x * 0.035;
      return 1;
    },
  };

  return {
    position,
    get weapon() {
      return weapon;
    },
    get crouched() {
      return crouched;
    },
    get kind() {
      return kind;
    },
    set visible(value) {
      mount.group.visible = value;
    },
    select(name) {
      if (level.weapons.includes(name)) weapon = name;
    },
    // `arena` and `mountKind` override the level's, for the escape and Kumbha's forms.
    reset(nextLevel, mountKind = nextLevel.mount) {
      level = nextLevel;
      kind = mountKind;
      mount = mounts[kind];
      for (const each of Object.values(mounts)) each.group.visible = each === mount;
      mount.group.rotation.set(0, 0, 0);
      position.set(0, 0, 4);
      mount.group.position.copy(position);
      facing.set(0, -1);
      slide.set(0, 0);
      stride.set(0, 0);
      mount.aim(Math.PI);
      heading = aimed = Math.PI;
      hurtTime = 0;
      if (!level.weapons.includes(weapon)) weapon = level.weapons[0];
      speed = cooldown = dashTime = safeTime = dashCooldown = 0;
      swing = 1;
      blocking = crouched = false;
    },
    flinch() {
      hurtTime = FLINCH;
    },
    // True when an attack coming from `from` is dodged or caught on the shield.
    defend(from) {
      if (safeTime > 0) return true;
      if (!blocking || !from) return false;
      const toward = Math.atan2(from.x - position.x, from.z - position.z);
      return Math.abs(turnBy(Math.atan2(facing.x, facing.y), toward)) < 1.3;
    },
    update(dt, input, targets) {
      time += dt;
      const move = input.move();
      const guard = input.guard();
      const onFoot = kind === 'foot';
      blocking = onFoot && weapon === 'sword' && guard.held;
      crouched = onFoot && input.crouch();
      dashTime -= dt;
      safeTime -= dt;
      dashCooldown -= dt;
      if (onFoot && weapon !== 'sword' && guard.pressed && dashCooldown <= 0) {
        const length = Math.hypot(move.x, move.z);
        dash.set(move.x, move.z);
        if (length < 0.1) dash.copy(facing).negate();
        dash.normalize();
        dashTime = FOOT.dodgeTime;
        safeTime = FOOT.dodgeSafe;
        dashCooldown = FOOT.dodgeCooldown;
      }

      const pace = movers[kind](dt, move);
      clampToArena();
      mount.group.position.copy(position);

      const aim = input.aim();
      if (aim.pointer) {
        raycaster.setFromCamera(aim.pointer, camera);
        if (raycaster.ray.intersectPlane(aimPlane, target)) {
          facing.set(target.x - position.x, target.z - position.z).normalize();
        }
      } else if (aim.direction) {
        facing.set(aim.direction.x, aim.direction.z).normalize();
      } else if (aim.shooting) {
        const nearest = targets.nearest(position);
        if (nearest) facing.set(nearest.x - position.x, nearest.z - position.z).normalize();
      }
      // Only the body eases round; attacks leave along `facing` at once.
      aimed += turnBy(aimed, Math.atan2(facing.x, facing.y)) * (1 - Math.exp(-18 * dt));
      mount.aim(aimed - mount.group.rotation.y);

      cooldown -= dt;
      swing = Math.min(1, swing + dt / SWING_TIME[weapon]);
      if (aim.shooting && cooldown <= 0 && !blocking) {
        cooldown = WEAPONS[weapon].interval;
        swing = 0;
        combo++;
        weapons.attack(weapon, position, facing, mount.height, targets);
      }
      const onGround = kind === 'foot';
      const speedNow = onGround ? stride.length() : 0;
      const roll = onGround && dashTime > 0 ? 1 - dashTime / FOOT.dodgeTime : null;
      const travel = speedNow > 0.4 ? turnBy(Math.atan2(facing.x, facing.y), Math.atan2(stride.x, stride.y)) : 0;
      hurtTime = Math.max(0, hurtTime - dt);
      mount.animate(dt, {
        motion: motion(dt, position),
        hit: Math.sin((hurtTime / FLINCH) * Math.PI),
        pace,
        speed: speedNow,
        travel,
        weapon,
        swing,
        combo,
        roll,
        blocking,
        crouched,
        loaded: weapons.ammo() > 0,
      });
    },
    // Keeps the pose alive on screens where nothing is being controlled.
    idle(dt) {
      mount.animate(dt, { pace: 0, weapon, swing: 1, blocking: false, crouched: false, loaded: true });
    },
  };
}
