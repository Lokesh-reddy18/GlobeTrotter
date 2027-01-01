import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { url } from '../core/assets.js';

export function createWater(scene) {
  const normals = new THREE.TextureLoader().load(url('textures/waternormals.jpg'));
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  // The reflection is a second render of the scene, so phones get a smaller one.
  const size = matchMedia('(pointer: coarse)').matches ? 256 : 512;
  const water = new Water(new THREE.PlaneGeometry(36, 130), {
    textureWidth: size,
    textureHeight: size,
    waterNormals: normals,
    sunDirection: new THREE.Vector3(-24, 22, -10).normalize(),
    sunColor: 0xffa05c,
    waterColor: 0x10557a,
    distortionScale: 2,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.z = -35;
  water.material.uniforms.size.value = 2.5;
  water.receiveShadow = true;
  scene.add(water);

  return {
    update(dt) {
      water.material.uniforms.time.value += dt * 0.6;
    },
  };
}
