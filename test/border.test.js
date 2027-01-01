import test from 'node:test';
import assert from 'node:assert/strict';
import { around } from '../src/world/border.js';

test('the border runs all the way round, outside where the hero can walk', () => {
  const arena = { halfWidth: 10, minZ: -5, maxZ: 8 };
  const posts = [];
  around(arena, 1, 3, (x, z, angle, next) => posts.push([x, z, next]));
  assert.ok(posts.every(([x, z]) => Math.abs(x) >= 11 || z <= -6 || z >= 9));
  // Each span ends where the following one starts, including back at the first.
  posts.forEach(([, , next], i) => assert.deepEqual(next, posts[(i + 1) % posts.length].slice(0, 2)));
});
