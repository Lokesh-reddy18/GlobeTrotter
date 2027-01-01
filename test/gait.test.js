import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseGait } from '../src/characters/gait.js';

test('the clip and its speed follow how fast the body is moving', () => {
  assert.equal(chooseGait(0, 2, 8).name, 'idle');
  assert.deepEqual(chooseGait(3, 2, 8), { name: 'walk', rate: 1.5 });
  assert.deepEqual(chooseGait(8, 2, 8), { name: 'run', rate: 1 });
  assert.equal(chooseGait(40, 2, 8).rate, 2.2);
});
