import { LEVELS } from '../config/levels.js';
import { PLAYER } from '../config/tuning.js';

export const createGame = (level = 0) => ({
  level,
  hp: PLAYER.maxHp,
  wave: 0,
  phase: LEVELS[level].escape ? 'escape' : 'wave',
});

const over = (game) => game.phase === 'won' || game.phase === 'lost';

// Returns false when nothing was hurt. `bossHealth` is null once the boss is beaten but still falling,
// and nothing left over may then turn the win into a loss.
export function damage(game, amount, bossHealth) {
  if (over(game) || (game.phase === 'boss' && bossHealth === null)) return false;
  game.hp = Math.max(0, game.hp - amount);
  if (game.hp === 0) game.phase = 'lost';
  return true;
}

export function clearEscape(game) {
  if (game.phase !== 'escape') return;
  game.hp = PLAYER.maxHp;
  game.phase = 'wave';
}

export function clearWave(game) {
  if (game.phase !== 'wave') return;
  game.hp = Math.min(PLAYER.maxHp, game.hp + PLAYER.healBetweenWaves);
  if (game.wave < LEVELS[game.level].waves.length - 1) game.wave++;
  else game.phase = 'boss';
}

export function nextForm(game) {
  if (game.phase === 'boss') game.hp = Math.min(PLAYER.maxHp, game.hp + PLAYER.healBetweenWaves);
}

// Only reachable from the boss phase, so a beaten boss can never come back.
export function defeatBoss(game) {
  if (game.phase === 'boss') game.phase = 'won';
}
