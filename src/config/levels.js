export const NAMES = { hero: 'Rudhra', guide: 'Mandakini', villain: 'Kumbha' };

const { hero, guide, villain } = NAMES;

// Boulders on the savanna: they block movement, and the rhino stuns itself on them.
export const ROCKS = [
  { x: -11, z: -8, r: 2.4 },
  { x: 12, z: -6, r: 2.4 },
  { x: -9, z: 9, r: 2.2 },
  { x: 10, z: 10, r: 2.2 },
];

// Every `specialEvery`-th enemy is the level's special one (spitter, vulture, owl or spear thrower).
export const LEVELS = [
  {
    key: 'kashi',
    title: 'Ghats of Kashi',
    mount: 'boat',
    weapons: ['bow'],
    arena: { halfWidth: 13, minZ: -12, maxZ: 18 },
    waves: [
      { count: 6, hp: 20, speed: 2.4, damage: 8, specialEvery: 0 },
      { count: 9, hp: 30, speed: 3.0, damage: 10, specialEvery: 0 },
      { count: 12, hp: 40, speed: 3.4, damage: 12, specialEvery: 3 },
    ],
    boss: 'Ulkaraksha, the Meteor Guardian',
    bossShort: 'Meteor guardian',
    hint: 'Aim with the mouse, hold to shoot. Steer clear of the whirlpools.',
    touchHint: 'Drag the right side to aim and shoot. Steer clear of the whirlpools.',
    intro: [
      [guide, `A fallen meteor has torn time open, ${hero}. ${villain} is hunting its shards.`],
      [guide, 'The first one lies under the Ganga. Its guardians will not give it up.'],
      [hero, 'Then I will take the boat out at dusk.'],
    ],
    outro: [
      [hero, 'The first shard. It is still warm.'],
      [villain, `You saved one, ${hero}. And your shard has just shown me where the others fell.`],
      [guide, 'Then we must reach them first. Africa is next.'],
    ],
  },
  {
    key: 'savanna',
    title: 'African Savanna',
    mount: 'foot',
    weapons: ['spear'],
    stealth: true,
    rocks: ROCKS,
    arena: { halfWidth: 24, minZ: -22, maxZ: 20 },
    waves: [
      { count: 5, hp: 40, speed: 5.0, damage: 8, specialEvery: 0 },
      { count: 7, hp: 50, speed: 5.6, damage: 10, specialEvery: 4 },
      { count: 8, hp: 60, speed: 6.0, damage: 11, specialEvery: 3 },
    ],
    boss: 'Gandaka, the Meteor Rhino',
    bossShort: 'Meteor rhino',
    hint: 'Shift to crouch and creep up. Pick your spears back up. Right click dodges.',
    touchHint: 'Crouch and creep up. Pick your spears back up.',
    intro: [
      [guide, 'The second shard struck the savanna. The hunters here lend you their spears.'],
      [guide, 'Bows frighten the herd. Stay low in the grass and let the spear speak once.'],
      [guide, `${villain} has poisoned the great rhino. Make it charge into the rocks.`],
    ],
    outro: [
      [hero, 'The rhino breathes. It was only the meteor driving it.'],
      [guide, `${hero}, my star map is gone. ${villain} took it while you fought.`],
      [hero, 'Then he knows the way to the ice. We follow.'],
    ],
  },
  {
    key: 'antarctica',
    title: 'Antarctic Ice',
    mount: 'foot',
    weapons: ['torch'],
    escape: {
      seconds: 45,
      arena: { halfWidth: 9, minZ: -3, maxZ: 9 },
      wolfEvery: 3.2,
      wolf: { hp: 16, speed: 6, damage: 7 },
    },
    arena: { halfWidth: 18, minZ: -16, maxZ: 16 },
    waves: [
      { count: 7, hp: 45, speed: 5.0, damage: 9, specialEvery: 4 },
      { count: 10, hp: 55, speed: 5.6, damage: 11, specialEvery: 3 },
    ],
    boss: 'Himasura, the Meteor Yeti',
    bossShort: 'Meteor yeti',
    hint: 'Click to swing the torch. Right click dodges. Keep off cracking ice.',
    touchHint: 'Drag the right side to swing the torch. Keep off cracking ice.',
    intro: [
      [villain, `A bow, on the ice? Let us see you draw it, ${hero}.`],
      [hero, 'The string has frozen. It snapped in my hands.'],
      [guide, 'The ice behind you is breaking! Take the sled and the torch. Go!'],
    ],
    outro: [
      [hero, 'Three shards. Fire did what arrows could not.'],
      [guide, `${villain} has gone to Rome, and his soldiers are waiting for you.`],
    ],
  },
  {
    key: 'rome',
    title: 'Roman Arena',
    mount: 'foot',
    weapons: ['sword'],
    arena: { halfWidth: 17, minZ: -17, maxZ: 17, radius: 17 },
    waves: [
      { count: 4, hp: 50, speed: 3.4, damage: 10, specialEvery: 0 },
      { count: 6, hp: 60, speed: 3.8, damage: 11, specialEvery: 3 },
      { count: 8, hp: 70, speed: 4.2, damage: 12, specialEvery: 3 },
    ],
    boss: 'The Twin Lions',
    bossShort: 'Twin lions',
    hint: 'Hold right click to block. Strike gladiators as they swing. Lure foes into the traps.',
    touchHint: 'Hold Block against blows. Strike gladiators as they swing. Use the traps.',
    intro: [
      [villain, 'Seize him. Take the shards. Give the crowd a show.'],
      [hero, 'My shards, my torch, everything. He has it all.'],
      [guide, 'They have given you a sword and a shield. Wait for their swing, then answer it.'],
    ],
    outro: [
      [hero, 'The crowd is on its feet. And that box is empty.'],
      [guide, 'He has fled to where it began, carrying every shard. Kashi.'],
    ],
  },
  {
    key: 'finale',
    title: 'Return to Kashi',
    mount: 'foot',
    weapons: ['bow', 'spear', 'torch', 'sword'],
    arena: { halfWidth: 13, minZ: -16, maxZ: 18 },
    waves: [
      { count: 6, hp: 40, speed: 3.6, damage: 9, specialEvery: 3 },
      { count: 9, hp: 50, speed: 4.2, damage: 10, specialEvery: 3 },
    ],
    // Kumbha changes form twice; each form changes how you move and what hurts him.
    forms: [
      { mount: 'boat', weak: 'bow' },
      { mount: 'horse', weak: 'spear' },
      { mount: 'foot', weak: 'sword' },
    ],
    boss: 'Kumbha, Keeper of the Shards',
    bossShort: 'Kumbha',
    hint: 'Keys 1 to 4 change weapon. Watch which one hurts him.',
    touchHint: 'Tap a weapon to change. Watch which one hurts him.',
    intro: [
      [villain, `Five shards make a door through all of time, ${hero}. I only need to open it.`],
      [guide, 'Use everything the ages taught you. Each of his shapes fears a different weapon.'],
    ],
    outro: [
      [hero, 'The shards are still. Time can heal now.'],
      [guide, 'The river remembers. So will I.'],
      [hero, 'Then row me home.'],
    ],
  },
];

export const levelByKey = (key) => LEVELS.find((level) => level.key === key);
