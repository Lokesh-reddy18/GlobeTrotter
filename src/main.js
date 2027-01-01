import './ui/style.css';
import { createArrows } from './combat/arrows.js';
import { createAttacks } from './combat/attacks.js';
import { createAudio } from './audio/sfx.js';
import { LEVELS } from './config/levels.js';
import { PLAYER, WEAPONS } from './config/tuning.js';
import { createEffects } from './graphics/effects.js';
import { createEnemies } from './enemies/enemies.js';
import { inSweep } from './core/geometry.js';
import { createEscape } from './hazards/escape.js';
import { createInput } from './core/input.js';
import { createMusic } from './audio/music.js';
import { COLORS } from './config/palette.js';
import { createPlayer } from './player/player.js';
import { clearEscape, clearWave, createGame, damage, defeatBoss, nextForm } from './game/rules.js';
import { createStory } from './game/story.js';
import { createUi } from './ui/hud.js';
import { createWeapons } from './combat/weapons.js';
import { createScene } from './world/scene.js';
import { createStages } from './game/stages.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const world = createScene(canvas);
const input = createInput(canvas, $('move-stick'), $('aim-stick'), {
  guardButton: $('guard'),
  crouchButton: $('crouch'),
});
const sound = createAudio();
const music = createMusic();
const effects = createEffects(world.scene);
const weapons = createWeapons(world.scene, createArrows(world.scene), sound);
const player = createPlayer(world.scene, world.camera, weapons);
const enemies = createEnemies(world.scene, sound, effects);
const attacks = createAttacks(world.scene, sound, effects);
const story = createStory(world.scene, world);
const escape = createEscape(world.scene);

const { stages, ice, flock, terrace } = createStages(world, { sound, effects, attacks });

let screen = 'loading';
let game = createGame();
let level = LEVELS[0];
let stage = stages[0];
let lines = [];
let afterStory = null;
let escapeLeft = 0;
let form = -1;
let sunkAt = 0;
let freeze = 0;
let shake = 0;

const ui = createUi({
  level: (index) => chooseLevel(Number(index)),
  weapon: (slot) => player.select(level.weapons[slot]),
  nextLevel: () => chooseLevel(game.level + 1),
  retry: startLevel,
  menu: () => {
    loadLevel(game.level);
    setScreen('start');
  },
  next: nextLine,
  skip: () => finishStory(),
  resume,
  pause,
  mute,
});

function setScreen(name) {
  screen = name;
  input.release();
  ui.show(name);
}

// The dry floor is only for the parts of the finale fought off the boat.
function ride(mount) {
  terrace.group.visible = Boolean(level.forms) && mount !== 'boat';
}

function clearField() {
  enemies.clear();
  attacks.clear();
  effects.clear();
  escape.clear();
  for (const each of stages) {
    each.boss.clear();
    for (const hazard of each.hazards) hazard.clear();
  }
}

function loadLevel(index) {
  clearField();
  story.close();
  level = LEVELS[index];
  stage = stages[index];
  for (const each of stages) each.scenery.group.visible = each === stage;
  flock.group.visible = Boolean(stage.birds);
  world.mood(stage.mood);
  music.play(level.key);
  game = createGame(index);
  form = -1;
  stage.enemies.reset?.();
  ice.scrolling = false;
  weapons.clear(level.arena, level.rocks);
  player.reset(level);
  ride(level.mount);
  ui.level(level);
}

function chooseLevel(index) {
  sound.unlock();
  music.unlock();
  loadLevel(index);
  tellStory(level.intro, startLevel);
}

function tellStory(script, then) {
  lines = [...script];
  afterStory = then;
  clearField();
  player.visible = false;
  story.open(lines, { onWater: level.key === 'kashi' });
  setScreen('story');
  nextLine();
}

function finishStory() {
  story.close();
  player.visible = true;
  afterStory();
}

function nextLine() {
  if (!lines.length) return finishStory();
  const [speaker, line] = lines.shift();
  $('speaker').textContent = speaker;
  $('line').textContent = line;
  story.speak(speaker);
}

function startLevel() {
  loadLevel(game.level);
  setScreen('playing');
  if (game.phase !== 'escape') return startWave();
  ice.scrolling = true;
  escapeLeft = level.escape.seconds;
  player.reset({ ...level, arena: level.escape.arena }, 'sled');
  weapons.clear(level.escape.arena);
  ui.banner('Escape the breaking ice!');
}

function startWave() {
  enemies.startWave(level.waves[game.wave], 2, stage.enemies, level);
  ui.banner(`Wave ${game.wave + 1}`);
}

// Wolves come from behind the sled, one at a time.
function spawnWolf() {
  const behind = { mount: 'foot', scroll: 8, arena: { halfWidth: 11, minZ: 22, maxZ: 24 } };
  enemies.startWave({ ...level.escape.wolf, count: 1, specialEvery: 0 }, 0, stage.enemies, behind);
}

function endEscape() {
  clearEscape(game);
  ice.scrolling = false;
  enemies.clear();
  escape.clear();
  effects.clear();
  player.reset(level);
  weapons.clear(level.arena, level.rocks);
  startWave();
  ui.banner('Solid ice. Stand and fight!');
}

// Each of Kumbha's shapes changes how you move, and calls a few old foes.
function takeForm(next) {
  const { mount } = level.forms[next];
  if (next > 0) {
    nextForm(game);
    enemies.clear();
    enemies.startWave({ count: 3, hp: 40, speed: 4, damage: 9, specialEvery: 3 }, 2, stage.enemies, {
      ...level,
      mount,
    });
    ui.banner('Kumbha takes a new shape');
  }
  form = next;
  player.reset(level, mount);
  weapons.clear(level.arena, level.rocks);
  ride(mount);
}

function finishLevel() {
  $('next-level').hidden = game.level === LEVELS.length - 1;
  $('ending').textContent = `${level.title}: the meteor shard is yours.`;
  setScreen('won');
}

function mute() {
  const muted = sound.toggle();
  music.mute(muted);
  for (const button of document.querySelectorAll('[data-action="mute"]'))
    button.textContent = muted ? 'Sound off' : 'Sound on';
}

function pause() {
  if (screen === 'playing') setScreen('paused');
}

function resume() {
  setScreen('playing');
}

function hurt(amount, from) {
  if (player.defend(from)) {
    if (from) sound.play('block');
    return;
  }
  if (!damage(game, amount, stage.boss.health())) return;
  sound.play('hurt');
  player.flinch();
  effects.burst(player.position, COLORS.red, 8);
  effects.impact(0.6);
  ui.wince();
}

function strikeBoss(at, amount, weapon) {
  const landed = stage.boss.hit(at, amount, weapon);
  if (landed) effects.impact(amount / 70);
  return landed;
}

const targets = {
  point: (at, amount, weapon) => enemies.hit(at, amount) || strikeBoss(at, amount, weapon),
  sweep(from, dir, range, arc, amount, weapon) {
    enemies.sweep(from, dir, range, arc, amount);
    for (const at of stage.boss.targets()) {
      if (inSweep(from, dir, at, range + stage.boss.radius, arc)) strikeBoss(at, amount, weapon);
    }
  },
  nearest: (from) => enemies.nearest(from) ?? stage.boss.targets()[0] ?? null,
};

const enemyContext = { hurt, crouched: () => player.crouched };

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyP') {
    if (screen === 'playing') pause();
    else if (screen === 'paused') resume();
  }
  const slot = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
  if (slot >= 0 && screen === 'playing' && level.weapons[slot]) player.select(level.weapons[slot]);
});
document.addEventListener('visibilitychange', () => document.hidden && pause());

// A whirlpool wears you down once a second, not every frame.
function sinking(time) {
  if (time - sunkAt < 1) return false;
  sunkAt = time;
  return true;
}

function step(dt) {
  player.update(dt, input, targets);
  enemies.update(dt, player.position, enemyContext);
  weapons.update(dt, player.position, targets);
  stage.boss.update(dt, player.position, hurt);
  attacks.update(dt, player.position, hurt);

  const context = {
    player: player.position,
    level,
    phase: game.phase,
    hurt,
    enemies,
    sound,
    effects,
    sinking,
    spawnWolf,
  };
  if (game.phase === 'escape') {
    escape.update(dt, context);
    escapeLeft -= dt;
  } else {
    for (const hazard of stage.hazards) hazard.update(dt, context);
  }

  if (game.phase === 'lost') {
    sound.play('lose');
    return setScreen('lost');
  }
  if (game.phase === 'escape' && escapeLeft <= 0) endEscape();
  if (game.phase === 'wave' && enemies.remaining() === 0) {
    clearWave(game);
    if (game.phase === 'wave') startWave();
    else {
      stage.boss.spawn();
      ui.banner(level.boss);
    }
  }
  if (game.phase !== 'boss') return;
  if (level.forms && stage.boss.form() !== form) takeForm(stage.boss.form());
  if (stage.boss.shrugged?.()) ui.banner('He shrugs it off. Change weapon!');
  if (stage.boss.defeated()) {
    defeatBoss(game);
    sound.play('win');
    ride(level.mount);
    player.reset(level);
    tellStory(level.outro, finishLevel);
  }
}

function hudState() {
  const labels = {
    escape: `Escape: ${Math.ceil(escapeLeft)} s`,
    boss: level.bossShort,
  };
  return {
    health: game.hp / PLAYER.maxHp,
    label: labels[game.phase] ?? `Wave ${game.wave + 1} of ${level.waves.length}`,
    boss: stage.boss.health(),
    weapon: player.weapon,
    ammo: player.weapon === 'spear' ? `Spears ${weapons.ammo()} / ${WEAPONS.spear.ammo}` : '',
    guard: player.kind === 'foot' ? (player.weapon === 'sword' ? 'Block' : 'Dodge') : '',
    crouch: player.kind === 'foot' && Boolean(level.stealth),
  };
}

loadLevel(0);
setScreen('start');

let last = performance.now();
world.renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (screen !== 'paused') {
    stage.scenery.update(dt);
    flock.update(dt);
    effects.update(dt);
    if (screen !== 'playing' && screen !== 'story') player.idle(dt);
  }
  if (screen === 'playing') {
    // A few frames of near-stillness when a blow lands is what gives it weight.
    freeze -= dt;
    step(freeze > 0 ? dt * 0.12 : dt);
    const strength = effects.takeImpact();
    if (strength > 0.12) freeze = Math.min(0.09, strength * 0.12);
    shake = Math.max(shake, strength);
    ui.update(dt, hudState());
  }
  if (screen === 'story') story.update(dt);
  else world.follow(player.position, player.kind === 'horse', player.kind === 'foot');
  if (screen === 'playing') world.shake(shake);
  shake *= Math.exp(-9 * dt);
  world.render();
});

if (import.meta.env.DEV) {
  window.__game = {
    player,
    enemies,
    weapons,
    camera: world.camera,
    renderer: world.renderer,
    get boss() {
      return stage.boss;
    },
    get state() {
      return game;
    },
    get screen() {
      return screen;
    },
  };
}
