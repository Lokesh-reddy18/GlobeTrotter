import { loadRock } from '../core/assets.js';
import { builder, surface } from '../graphics/shapes.js';

// Scanned rocks, each centred with a ground half-width of 1. Their heights differ.
export const [round, flat, tall, lumpy] = await Promise.all([
  loadRock('models/rocks/rock_07.bin'),
  loadRock('models/rocks/rock_09.bin'),
  loadRock('models/rocks/namaqualand_boulder_04.bin'),
  loadRock('models/rocks/moon_rock_04.bin'),
]);

export const ICE_ROCKS = [round, tall, lumpy];

// The same scans read as ice when pale, glossy and lit blue from within at the edges.
let shared;
export function iceSurface() {
  if (shared) return shared;
  const ice = surface('rock', 0.22, 0.9);
  ice.roughness = 0.16;
  ice.flatShading = true;
  ice.envMapIntensity = 1.6;
  const textured = ice.onBeforeCompile;
  ice.onBeforeCompile = (shader, renderer) => {
    textured(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.02, 0.09, 0.16)
        + vec3(0.08, 0.3, 0.5) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);`,
    );
  };
  ice.customProgramCacheKey = () => 'ice';
  return (shared = ice);
}

// One rock as a coloured geometry, for things that come and go on their own.
export function rockGeometry(shape, color, size) {
  const b = builder();
  b.add(shape.clone(), color, [0, 0, 0], [0, Math.random() * 6, 0], [size, size, size]);
  return b.geometry();
}
