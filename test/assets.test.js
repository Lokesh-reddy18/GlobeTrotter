import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { LEVELS } from '../src/config/levels.js';

const source = readdirSync('src', { recursive: true })
  .filter((file) => file.endsWith('.js'))
  .map((file) => readFileSync(`src/${file}`, 'utf8'))
  .join('\n');
const found = (pattern) => [...source.matchAll(pattern)];

// Asset paths are plain strings, so a typo or a moved file would otherwise only show while loading.
test('every asset the code asks for is in public/', () => {
  const paths = [
    ...found(/['`]((?:models|textures|animations)\/[\w/-]+\.\w+)['`]/g).map((m) => m[1]),
    ...found(/'((?:animals|enemies|heroes)\/[\w-]+)'/g).map((m) => `models/${m[1]}.glb`),
    ...found(/\[([^\]]*)\]\.map\(\(name\) => loadMotion/g).flatMap((m) =>
      [...m[1].matchAll(/'(\w+)'/g)].map((name) => `animations/${name[1]}.json`),
    ),
    ...found(/surface\('(\w+)', [\d.]+(?:, ([\d.]+))?\)/g).flatMap((m) =>
      m[2] === '0' ? [`textures/${m[1]}.jpg`] : [`textures/${m[1]}.jpg`, `textures/${m[1]}_normal.jpg`],
    ),
    ...LEVELS.map((level) => `music/default/${level.key}.mp3`),
    'logo.svg',
  ];
  assert.ok(paths.length > 40, `only ${paths.length} paths found, so a pattern has stopped matching`);
  assert.deepEqual(
    paths.filter((path) => !existsSync(`public/${path}`)),
    [],
  );
});
