import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/config/levels.js';
import { PLAYER } from '../src/config/tuning.js';
import { clearEscape, clearWave, createGame, damage, defeatBoss, nextForm } from '../src/game/rules.js';

LEVELS.forEach((level, index) =>
  test(`${level.title}: waves, then the boss, then won for good`, () => {
    const game = createGame(index);
    if (level.escape) {
      clearWave(game);
      defeatBoss(game);
      assert.equal(game.phase, 'escape');
      clearEscape(game);
    }
    defeatBoss(game);
    assert.equal(game.phase, 'wave');
    for (let i = 0; i < level.waves.length; i++) clearWave(game);
    assert.equal(game.phase, 'boss');
    assert.equal(damage(game, 999, null), false);
    damage(game, 50);
    nextForm(game);
    assert.equal(game.hp, PLAYER.maxHp - 50 + PLAYER.healBetweenWaves);
    defeatBoss(game);
    clearWave(game);
    damage(game, 999);
    assert.equal(game.phase, 'won');
  }),
);

test('damage ends the game and healing is capped', () => {
  const game = createGame();
  damage(game, 10);
  clearWave(game);
  assert.equal(game.hp, PLAYER.maxHp);
  damage(game, 999);
  assert.equal(game.hp, 0);
  assert.equal(game.phase, 'lost');
  clearWave(game);
  assert.equal(game.hp, 0);
});
