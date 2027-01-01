import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { url } from '../core/assets.js';
import { COLORS } from '../config/palette.js';

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cylinder = (top, bottom, h, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, Math.max(sides, 16));
export const cone = (r, h, sides = 8) => new THREE.ConeGeometry(r, h, sides);
export const rock = (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
export const torus = (r, tube, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 5, 14, arc);

const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();

// Collects coloured shapes and merges them into one mesh, i.e. one draw call.
export function builder() {
  const parts = [];
  return {
    add(
      shape,
      color,
      [x = 0, y = 0, z = 0] = [],
      [rx = 0, ry = 0, rz = 0, order = 'XYZ'] = [],
      [sx = 1, sy = 1, sz = 1] = [],
    ) {
      const geometry = shape.index ? shape.toNonIndexed() : shape;
      geometry.deleteAttribute('uv');
      matrix.compose(
        new THREE.Vector3(x, y, z),
        rotation.setFromEuler(euler.set(rx, ry, rz, order)),
        new THREE.Vector3(sx, sy, sz),
      );
      geometry.applyMatrix4(matrix);
      const { r, g, b } = new THREE.Color(color);
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(geometry);
    },
    geometry: () => mergeGeometries(parts),
  };
}

export const solid = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
export const glowing = () => new THREE.MeshBasicMaterial({ vertexColors: true });

const textures = new THREE.TextureLoader();

function tiling(file) {
  const texture = textures.load(url(`textures/${file}.jpg`));
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Vertex colours tinted by a photo texture and its relief, both projected along the world axes,
// so merged shapes need no UVs.
export function surface(file, repeat, relief = 0.8) {
  const grain = tiling(file);
  const bumps = relief ? tiling(`${file}_normal`) : null;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const slide = { value: 0 };
  material.userData.slide = slide;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      grain: { value: grain },
      bumps: { value: bumps },
      repeat: { value: repeat },
      relief: { value: relief },
      slide,
    });
    shader.vertexShader = `varying vec3 vAt;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader =
      `uniform sampler2D grain;\nuniform sampler2D bumps;\nuniform float repeat;\nuniform float relief;\nuniform float slide;\nvarying vec3 vAt;\n${shader.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 face = abs(normalize(cross(dFdx(vAt), dFdy(vAt))));
        vec3 at = vAt - vec3(0.0, 0.0, slide);
        face = pow(face, vec3(4.0));
        face /= face.x + face.y + face.z;
        diffuseColor.rgb *= 1.4 * (texture2D(grain, at.zy * repeat).rgb * face.x
          + texture2D(grain, at.xz * repeat).rgb * face.y
          + texture2D(grain, at.xy * repeat).rgb * face.z);`,
        )
        // Darker grain is a little smoother, so light catches the surface unevenly.
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor *= clamp(0.55 + 0.6 * dot(diffuseColor.rgb, vec3(0.33)) / max(dot(vColor.rgb, vec3(0.33)), 0.01), 0.75, 1.15);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          relief
            ? `vec2 tx = texture2D(bumps, at.zy * repeat).xy * 2.0 - 1.0;
          vec2 ty = texture2D(bumps, at.xz * repeat).xy * 2.0 - 1.0;
          vec2 tz = texture2D(bumps, at.xy * repeat).xy * 2.0 - 1.0;
          vec3 tilt = vec3(0.0, tx.y, tx.x) * face.x + vec3(ty.x, 0.0, ty.y) * face.y + vec3(tz, 0.0) * face.z;
          normal = normalize(normal + mat3(viewMatrix) * tilt * relief);`
            : '',
        );
  };
  // Without this, materials with different options could share one compiled program.
  material.customProgramCacheKey = () => `surface${relief ? 'Relief' : ''}`;
  return material;
}

export const windTime = { value: 0 };

// Bends a mesh in the wind, more toward the top of its UVs; each instance gets its own phase.
export function windy(material, amount) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = windTime;
    shader.uniforms.sway = { value: amount };
    shader.vertexShader = `uniform float wind;\nuniform float sway;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec3 root = vec3(0.0);
      #ifdef USE_INSTANCING
        root = instanceMatrix[3].xyz;
      #endif
      float gust = sin(wind * 1.8 + root.x * 0.35 + root.z * 0.2) + 0.4 * sin(wind * 4.3 + root.z);
      transformed.x += gust * sway * uv.y * uv.y;`,
    );
  };
  material.customProgramCacheKey = () => 'windy';
  return material;
}

export function shadowed(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

let glowMap;
function glowTexture() {
  if (glowMap) return glowMap;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  glowMap = new THREE.CanvasTexture(canvas);
  return glowMap;
}

const glowOptions = (color) => ({
  map: glowTexture(),
  color,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

export function glow(color, size) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial(glowOptions(color)));
  sprite.scale.setScalar(size);
  return sprite;
}

export function glowPoints(positions, color, size) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ ...glowOptions(color), size }));
  points.frustumCulled = false;
  return points;
}

export function createShard() {
  const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), new THREE.MeshBasicMaterial({ color: COLORS.shard }));
  shard.scale.y = 1.8;
  shard.add(glow(COLORS.shard, 7));
  return shard;
}

// A broken, angular lump: for ice and cliffs, where rock() is too smooth.
export function crag(size) {
  const geometry = new THREE.IcosahedronGeometry(size, 1);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    // Shared corners must move together, so the jitter comes from where the corner is.
    const noise = Math.sin(point.x * 12.9 + point.y * 78.2 + point.z * 37.7) * 43758.5;
    point.multiplyScalar(0.65 + (noise - Math.floor(noise)) * 0.65);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Removing from the scene does not free GPU memory. Skinned geometry belongs to the loaded model that every
// copy shares, so only the copy's skeleton is freed; other shared shapes are simply uploaded again when next drawn.
export function discard(...objects) {
  for (const object of objects) {
    object.removeFromParent();
    object.traverse((part) => {
      if (part.isSkinnedMesh) part.skeleton.dispose();
      else part.geometry?.dispose();
    });
  }
}
