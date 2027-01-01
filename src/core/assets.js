import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const url = (file) => `${import.meta.env.BASE_URL}${file}`;

const textures = new THREE.TextureLoader();

// Drives the loading bar: everything fetched through here is counted.
let wanted = 0;
let done = 0;
function tracked(promise) {
  wanted++;
  return promise.then((value) => {
    done++;
    const bar = document.getElementById('loading-fill');
    if (bar) bar.style.width = `${(done / wanted) * 100}%`;
    return value;
  });
}

const pictures = [];
export const texturesReady = () => Promise.all(pictures);

export function textured(file) {
  let map;
  pictures.push(new Promise((loaded) => (map = textures.load(url(file), loaded, undefined, loaded))));
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
}

function prepare(root) {
  root.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = part.receiveShadow = true;
    // Bounds come from the bind pose, so a posed limb could otherwise be culled away.
    if (part.isSkinnedMesh) part.frustumCulled = false;
    if (!part.geometry.attributes.normal) {
      part.geometry.computeVertexNormals();
      part.material.flatShading = false;
    }
  });
  return root;
}

// Rocketbox FBX files point at huge .tga textures; we ship small JPGs and assign them by material name.
export const loadFbx = (file, materialFor) => tracked(readFbx(file, materialFor));
export const loadJson = (file) => tracked(readJson(file));
export const loadGlb = (file) => tracked(readGlb(file));
export const loadRock = (file) => tracked(readRock(file));

// The small format written by scripts/build-rocks.mjs.
async function readRock(file) {
  const response = await fetch(url(file));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  const data = await response.arrayBuffer();
  const [vertices, indices] = new Uint32Array(data, 0, 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data, 8, vertices * 3), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(data, 8 + vertices * 12, indices), 1));
  geometry.computeVertexNormals();
  return geometry;
}

async function readFbx(file, materialFor) {
  const manager = new THREE.LoadingManager();
  manager.addHandler(/\.tga$/i, { load: () => new THREE.Texture(), setPath() {} });
  const model = await new FBXLoader(manager).loadAsync(url(file));
  model.traverse((part) => {
    if (!part.isMesh) return;
    const pick = (old) => materialFor(old.name);
    part.material = Array.isArray(part.material) ? part.material.map(pick) : pick(part.material);
  });
  return prepare(model);
}

async function readJson(file) {
  const response = await fetch(url(file));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json();
}

async function readGlb(file) {
  const { scene, animations } = await new GLTFLoader().loadAsync(url(file));
  return { scene: prepare(scene), animations };
}

// FBXLoader and GLTFLoader disagree on how spaces in bone names survive, so compare without them.
export function findBone(model, name) {
  const plain = (text) => text.replace(/[ _.]/g, '').toLowerCase();
  let found;
  model.traverse((o) => {
    if (o.isBone && plain(o.name) === plain(name)) found ??= o;
  });
  if (!found) throw new Error(`Model has no bone ${name}`);
  return found;
}
