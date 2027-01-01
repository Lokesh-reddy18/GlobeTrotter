import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, inSweep, keepOffRocks } from '../src/core/geometry.js';

test('a swing hits what is in front and in range, not behind or beyond', () => {
  const from = { x: 0, z: 0 };
  const forward = { x: 0, y: -1 };
  assert.equal(inSweep(from, forward, { x: 0, z: -2 }, 3, 1.2), true);
  assert.equal(inSweep(from, forward, { x: 0, z: 2 }, 3, 1.2), false);
  assert.equal(inSweep(from, forward, { x: 0, z: -4 }, 3, 1.2), false);
});

test('a point inside a boulder is pushed to its edge', () => {
  const rock = { x: 5, z: 5, r: 2 };
  const point = { x: 6, z: 5 };
  keepOffRocks(point, [rock], 0.5);
  assert.equal(distance(point, rock), 2.5);
});
