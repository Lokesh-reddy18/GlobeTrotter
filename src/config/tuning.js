export const PLAYER = { maxHp: 100, healBetweenWaves: 30, speed: 9, radius: 1.2, fireInterval: 0.25 };

// The horse takes time to speed up and turns in an arc (turn is radians per second).
export const HORSE = { speed: 13, accel: 24, brake: 22, turn: 4 };

export const ARROW = { speed: 34, height: 1.4, life: 1.4 };

// Damage is per hit; `range` and `arc` (radians either side of the aim) apply to hand weapons.
export const WEAPONS = {
  bow: { label: 'Bow', interval: 0.25, damage: 10 },
  spear: { label: 'Spear', interval: 0.6, damage: 35, ammo: 6, regrow: 5 },
  torch: { label: 'Torch', interval: 0.45, damage: 16, range: 3.4, arc: 1.35 },
  sword: { label: 'Sword', interval: 0.4, damage: 18, range: 3.2, arc: 1.2 },
};

export const FOOT = { speed: 6.5, crouchSpeed: 3.5, dodgeSpeed: 13, dodgeTime: 0.5, dodgeSafe: 0.6, dodgeCooldown: 1 };

// `scroll` is how fast the ice rushes past during the escape.
export const SLED = { speed: 11, grip: 2.2, scroll: 15 };

// How close (in the open, or crouched) an unaware animal notices the player, and the bonus for a sneak hit.
export const STEALTH = { sight: 14, crouchSight: 6, packRange: 9, sneakBonus: 3 };

export const KUMBHA = { formHp: 450, radius: 2.6, resist: 0.3, attackEvery: 2.4 };

export const YETI = {
  hp: 900,
  radius: 2.2,
  speed: 2.6,
  attackEvery: 2.6,
  meltHits: 5,
  meltTime: 6,
  boulderDamage: 16,
  stampDamage: 18,
};

export const LIONS = { hp: 320, radius: 1.7, speed: 5.5, pounceSpeed: 20, damage: 16, restTime: 1.6 };

export const BOSS = { hp: 800, z: -21, radius: 2.8, fireEvery: 2.6, warnTime: 1.2, fireDamage: 18, blastRadius: 2.6 };

export const RHINO = {
  hp: 700,
  radius: 2.4,
  armour: 0.25,
  dazedBonus: 2.5,
  stalkTime: 2.2,
  windup: 1.1,
  dazedTime: 4,
  stumbleTime: 0.8,
  walkSpeed: 3,
  chargeSpeed: 28,
  chargeDamage: 24,
  chargeLength: 34,
};
