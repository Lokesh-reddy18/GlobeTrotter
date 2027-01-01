import * as THREE from 'three';
import { levelByKey } from '../config/levels.js';
import { createRopeBorder } from '../world/border.js';
import { createBoss } from '../bosses/guardian.js';
import { createGladiator, createSpearThrower } from '../characters/people.js';
import { createHyena, createOwl, createVulture, createWolf, createWraith } from '../characters/monsters.js';
import { createCrackingIce } from '../hazards/cracking-ice.js';
import { createStampede } from '../hazards/stampede.js';
import { createTraps } from '../hazards/traps.js';
import { createWhirlpools } from '../hazards/whirlpools.js';
import { createKumbhaBoss } from '../bosses/kumbha.js';
import { createLionBoss } from '../bosses/lions.js';
import { COLORS } from '../config/palette.js';
import { createRhinoBoss } from '../bosses/rhino.js';
import { createYetiBoss } from '../bosses/yeti.js';
import { createAntarctica } from '../world/antarctica.js';
import { createArena } from '../world/arena.js';
import { createFlock } from '../world/flock.js';
import { createGhats } from '../world/ghats.js';
import { createFloatingDiyas } from '../world/props.js';
import { createSavanna } from '../world/savanna.js';
import { createTerrace } from '../world/terrace.js';
import { createWater } from '../world/water.js';

// Each place lives in its own group, so switching levels just toggles visibility.
function scenery(world, ...builders) {
  const group = new THREE.Group();
  world.scene.add(group);
  const parts = builders.map((build) => build(group));
  return { group, update: (dt) => parts.forEach((part) => part?.update?.(dt)) };
}

export function createStages(world, { sound, effects, attacks }) {
  // Further out at bow and stern, where the boat reaches well past its own position.
  const rope = (key) => (group) => {
    const { halfWidth, minZ, maxZ } = levelByKey(key).arena;
    createRopeBorder(group, { halfWidth, minZ: minZ - 1.4, maxZ: maxZ + 1.4 });
  };
  const ice = { scrolling: false };
  const terrace = scenery(world, createTerrace);
  const flock = scenery(world, createFlock);

  // The finale sends back foes from earlier eras in turn.
  let era = 0;
  const anyEra = [() => createWraith(false), createHyena, createWolf];

  // What differs between levels, in the same order as LEVELS in config/levels.js.
  const stages = [
    {
      scenery: scenery(world, createWater, createGhats, createFloatingDiyas, rope('kashi')),
      mood: 'dusk',
      birds: true,
      boss: createBoss(world.scene, sound, effects),
      hazards: [createWhirlpools],
      enemies: {
        melee: () => createWraith(false),
        special: () => createWraith(true),
        specialType: 'ranged',
        spark: COLORS.eye,
        body: COLORS.wraith,
      },
    },
    {
      scenery: scenery(world, createSavanna),
      mood: 'dusk',
      birds: true,
      boss: createRhinoBoss(world.scene, sound, effects),
      hazards: [createStampede],
      enemies: {
        melee: createHyena,
        special: createVulture,
        specialType: 'diver',
        spark: COLORS.eye,
        body: COLORS.hyena,
      },
    },
    {
      scenery: scenery(world, (group) => createAntarctica(group, ice)),
      mood: 'ice',
      boss: createYetiBoss(world.scene, sound, effects, attacks),
      hazards: [createCrackingIce],
      enemies: { melee: createWolf, special: createOwl, specialType: 'diver', spark: 0xcdeeff, body: 0x8899aa },
    },
    {
      scenery: scenery(world, (group) => createArena(group, world.renderer)),
      mood: 'noon',
      boss: createLionBoss(world.scene, sound, effects),
      hazards: [createTraps],
      enemies: {
        melee: createGladiator,
        special: createSpearThrower,
        specialType: 'ranged',
        spark: 0xfff0c0,
        body: COLORS.red,
        shields: true,
        spears: true,
      },
    },
    {
      scenery: scenery(world, createWater, createGhats, rope('finale')),
      mood: 'dusk',
      birds: true,
      boss: createKumbhaBoss(world.scene, sound, effects, attacks),
      hazards: [],
      enemies: {
        melee: () => anyEra[era++ % anyEra.length](),
        reset: () => (era = 0),
        special: createSpearThrower,
        specialType: 'ranged',
        spark: COLORS.eye,
        body: COLORS.wraith,
        spears: true,
      },
    },
  ];

  // A hazard lives in its level's group, so its fixed parts only show there.
  for (const stage of stages) stage.hazards = stage.hazards.map((create) => create(stage.scenery.group));

  return { stages, ice, flock, terrace };
}
