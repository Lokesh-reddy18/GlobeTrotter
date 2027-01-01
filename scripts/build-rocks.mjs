// Downloads CC0 rock scans from Poly Haven and reduces them to small meshes in public/models/rocks/.
// Each file is: vertex count, index count (uint32), positions (float32), indices (uint16).
// Only the shape is kept; the game textures them itself. Run: node scripts/build-rocks.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const ROCKS = ['rock_07', 'rock_09', 'namaqualand_boulder_04', 'moon_rock_04'];
const TRIANGLES = 1600;

const get = async (url) => {
  const response = await fetch(url, { headers: { 'User-Agent': 'game-asset-fetch' } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
};

await MeshoptSimplifier.ready;
mkdirSync('public/models/rocks', { recursive: true });

for (const name of ROCKS) {
  const { gltf } = (await (await get(`https://api.polyhaven.com/files/${name}`)).json()).gltf['1k'];
  const doc = await (await get(gltf.url)).json();
  const [file] = Object.keys(gltf.include).filter((path) => path.endsWith('.bin'));
  const bin = Buffer.from(await (await get(gltf.include[file].url)).arrayBuffer());

  const read = (index) => {
    const { bufferView, byteOffset = 0, componentType, count, type } = doc.accessors[index];
    const view = doc.bufferViews[bufferView];
    const width = type === 'VEC3' ? 3 : 1;
    const size = componentType === 5123 ? 2 : 4;
    const method = { 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' }[componentType];
    const start = (view.byteOffset ?? 0) + byteOffset;
    return Array.from({ length: count * width }, (_, i) =>
      bin[method](start + Math.floor(i / width) * (view.byteStride ?? width * size) + (i % width) * size),
    );
  };
  const [{ attributes, indices }] = doc.meshes[0].primitives;
  const points = read(attributes.POSITION);

  // Texture seams split corners that belong together, which would stop the simplifier.
  const welded = new Map();
  const positions = [];
  const corners = read(indices).map((i) => {
    const key = points.slice(i * 3, i * 3 + 3).join();
    if (!welded.has(key)) {
      welded.set(key, positions.length / 3);
      positions.push(...points.slice(i * 3, i * 3 + 3));
    }
    return welded.get(key);
  });
  const [kept] = MeshoptSimplifier.simplify(new Uint32Array(corners), new Float32Array(positions), 3, TRIANGLES * 3, 1);

  const remap = new Map();
  const out = [];
  const index = Uint16Array.from(kept, (i) => {
    if (!remap.has(i)) {
      remap.set(i, out.length / 3);
      out.push(...positions.slice(i * 3, i * 3 + 3));
    }
    return remap.get(i);
  });
  // Centred, with the longer ground half-width as 1, so the game can size them by radius.
  const range = [0, 1, 2].map((axis) => {
    const values = out.filter((_, i) => i % 3 === axis);
    return [Math.min(...values), Math.max(...values)];
  });
  const half = Math.max(range[0][1] - range[0][0], range[2][1] - range[2][0]) / 2;
  const shape = Float32Array.from(out, (v, i) => (v - (range[i % 3][0] + range[i % 3][1]) / 2) / half);

  writeFileSync(
    `public/models/rocks/${name}.bin`,
    Buffer.concat([
      Buffer.from(new Uint32Array([shape.length / 3, index.length]).buffer),
      Buffer.from(shape.buffer),
      Buffer.from(index.buffer),
    ]),
  );
  const height = (range[1][1] - range[1][0]) / half;
  console.log(name, `${index.length / 3} triangles, height ${height.toFixed(2)}`);
}
