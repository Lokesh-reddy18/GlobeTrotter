import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COLORS as C } from '../config/palette.js';
import { glow } from '../graphics/shapes.js';

const MOODS = {
  dusk: {
    fog: C.fog,
    sky: [C.fog, C.horizon, C.skyMid, C.skyTop],
    sun: 0xffa05c,
    sunPower: 2.3,
    above: 0xffc9a0,
    below: 0x3a2a55,
    exposure: 1,
  },
  ice: {
    fog: 0x8fa9c8,
    sky: [0x8fa9c8, 0xc3d9ee, 0x3f6f9c, 0x0b1c3f],
    sun: 0xdbeaff,
    sunPower: 1.8,
    above: 0xbcd8ff,
    below: 0x35506e,
    exposure: 0.72,
  },
  noon: {
    fog: 0xd9b48c,
    sky: [0xd9b48c, 0xf2d2a0, 0x86aed4, 0x3a6fae],
    sun: 0xfff0d0,
    sunPower: 2.6,
    above: 0xffe8c8,
    below: 0x6a5040,
    exposure: 0.7,
  },
};

function paintSky(geometry, colorsAt) {
  const position = geometry.attributes.position;
  const stops = [0, 0.04, 0.12, 0.45].map((h, i) => [h, new THREE.Color(colorsAt[i])]);
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i) / 200;
    const next = stops.findIndex(([h]) => h > height);
    if (next <= 0) color.copy(stops.at(next)[1]);
    else {
      const [low, from] = stops[next - 1];
      const [high, to] = stops[next];
      color.lerpColors(from, to, (height - low) / (high - low));
    }
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

function createSky() {
  const geometry = new THREE.SphereGeometry(200, 24, 48);
  const sky = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -1;

  // The falling meteor that starts the story.
  for (let i = 0; i < 9; i++) {
    const trail = glow(i ? C.saffron : C.cream, i ? 9 - i * 0.8 : 11);
    trail.material.fog = false;
    trail.position.set(-50 + i * 3, 16 + i * 1.6, -180);
    sky.add(trail);
  }
  return sky;
}

export function createScene(canvas) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Filmic tone curve plus soft light from all round: highlights roll off and metal has something to reflect.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.fog, 40, 115);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.2;
  const sky = createSky();
  scene.add(sky);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 300);

  const ambient = new THREE.HemisphereLight(0xffc9a0, 0x3a2a55, 1.2);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffa05c, 2.3);
  sun.position.set(-24, 22, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.001;
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 100 });
  scene.add(sun, sun.target);
  const sunOffset = sun.position.clone();

  let zoom = 1;
  let follow = 0.5;
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    // Portrait screens are narrow, so widen the lens, follow the boat sideways and thin the fog.
    const portrait = camera.aspect < 1;
    camera.fov = portrait ? 70 : 55;
    zoom = portrait ? 1.05 : 1;
    follow = portrait ? 0.85 : 0.5;
    scene.fog.far = portrait ? 150 : 115;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    // On horseback the arena is wide open, so the camera stays right behind the rider.
    mood(name) {
      const mood = MOODS[name];
      renderer.toneMappingExposure = mood.exposure;
      scene.fog.color.set(mood.fog);
      paintSky(sky.geometry, mood.sky);
      sun.color.set(mood.sun);
      sun.intensity = mood.sunPower;
      ambient.color.set(mood.above);
      ambient.groundColor.set(mood.below);
    },
    // Close-up for story scenes.
    look(position, target) {
      camera.position.copy(position);
      camera.lookAt(target);
      sky.position.copy(camera.position);
    },
    shake(amount) {
      camera.position.x += THREE.MathUtils.randFloatSpread(amount * 0.9);
      camera.position.y += THREE.MathUtils.randFloatSpread(amount * 0.7);
    },
    follow(player, riding, close) {
      // Shadows are sharpest in a small box, so the box travels with the player.
      sun.target.position.set(player.x, 0, player.z - 6);
      sun.position.copy(sun.target.position).add(sunOffset);
      const x = player.x * (riding || close ? 0.95 : follow);
      const z = player.z * (riding || close ? 1 : player.z > 0 ? 0.8 : 0.5);
      // On foot the fighting is close up, so the camera comes in.
      const near = close ? 0.78 : 1;
      camera.position.set(x, 11 * zoom * near, z + 19 * zoom * near);
      camera.lookAt(x, 1, z - 9 * near);
      sky.position.copy(camera.position);
    },
    render: () => renderer.render(scene, camera),
  };
}
