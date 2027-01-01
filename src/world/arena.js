import * as THREE from 'three';
import { createSorcerer } from '../characters/people.js';
import { COLORS as C } from '../config/palette.js';
import { box, builder, cylinder, glowPoints, glowing, shadowed, surface, windTime } from '../graphics/shapes.js';
import { arcade, column, cornice } from './architecture.js';
import { createCrowd } from './crowd.js';

const WALL = 19;
const TRAVERTINE = 0xe2cda4;
const TAU = Math.PI * 2;

// Swallow-tailed cloth with a gold border, hanging from its top edge and stirring more toward the hem.
function bannerCloth() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 320;
  const context = canvas.getContext('2d');
  const tail = (inset) => {
    context.beginPath();
    context.moveTo(inset, 0);
    context.lineTo(128 - inset, 0);
    context.lineTo(128 - inset, 320 - inset * 2);
    context.lineTo(64, 270 - inset);
    context.lineTo(inset, 320 - inset * 2);
    context.fill();
  };
  context.fillStyle = '#c99a3c';
  tail(0);
  context.fillStyle = '#8e1f1c';
  tail(9);
  context.strokeStyle = '#c99a3c';
  context.lineWidth = 7;
  context.beginPath();
  context.arc(64, 120, 30, 0, TAU);
  context.stroke();
  // Weave and grime, so it does not read as flat paint.
  for (let i = 0; i < 2600; i++) {
    context.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,220,180'},0.07)`;
    context.globalCompositeOperation = 'source-atop';
    context.fillRect(Math.random() * 128, Math.random() * 320, 2, 7);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const fabric = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  fabric.onBeforeCompile = (shader) => {
    shader.uniforms.wind = windTime;
    shader.vertexShader = `uniform float wind;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float fall = 1.0 - uv.y;
      transformed.z += (sin(wind * 2.6 + uv.y * 5.0 + modelMatrix[3].x) * 0.5 + 0.5) * fall * 0.35;`,
    );
  };
  fabric.customProgramCacheKey = () => 'banner';
  return { cloth: new THREE.PlaneGeometry(1.6, 4, 6, 16).translate(0, -2, 0), fabric };
}

export function createArena(scene, renderer) {
  const stone = builder();
  const lit = builder();
  const flames = [];
  const crowd = [];
  const { cloth, fabric } = bannerCloth();

  const floor = new THREE.Mesh(new THREE.CircleGeometry(WALL, 72).rotateX(-Math.PI / 2), surface('sand', 0.16, 0.9));
  floor.geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({ length: floor.geometry.attributes.position.count }, () =>
        new THREE.Color(0xe6c48c).toArray(),
      ).flat(),
      3,
    ),
  );
  floor.receiveShadow = true;

  // The wall and tiers are built in segments; the side nearest the camera stays low so the fight is visible.
  const SEGMENTS = 44;
  for (let i = 0; i < SEGMENTS; i++) {
    const angle = (i / SEGMENTS) * TAU;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const turn = angle + Math.PI;
    const width = (TAU * WALL) / SEGMENTS + 0.15;
    const low = z > 0.45;
    stone.add(
      box(width, low ? 1 : 3, 0.8),
      TRAVERTINE,
      [x * (WALL + 0.4), low ? 0.5 : 1.5, z * (WALL + 0.4)],
      [0, angle, 0],
    );
    if (low) continue;
    for (let tier = 0; tier < 5; tier++) {
      const r = WALL + 2 + tier * 2;
      const wide = (TAU * r) / SEGMENTS + 0.2;
      stone.add(box(wide, 1.3, 2.1), tier % 2 ? C.stone : TRAVERTINE, [x * r, 2.4 + tier * 1.3, z * r], [0, angle, 0]);
      for (let seat = -1; seat <= 1; seat++) {
        const a = angle + (seat / 3) * (TAU / SEGMENTS);
        if (Math.random() < 0.85) crowd.push([Math.sin(a) * r, 3 + tier * 1.3, Math.cos(a) * r]);
      }
    }
    const top = WALL + 12.5;
    column(stone, [x * top, 8.5, z * top], 4.6, 0.35, TRAVERTINE);
    arcade(
      stone,
      [Math.sin(angle + Math.PI / SEGMENTS) * top, 11, Math.cos(angle + Math.PI / SEGMENTS) * top],
      turn,
      (TAU * top) / SEGMENTS,
      2.6,
      TRAVERTINE,
    );
    cornice(stone, [x * (top + 0.4), 13.8, z * (top + 0.4)], 1, 1, TRAVERTINE);
    if (i % 4 === 0) {
      const banner = new THREE.Mesh(cloth, fabric);
      banner.position.set(x * (WALL - 0.25), 4.5, z * (WALL - 0.25));
      banner.rotation.y = turn;
      scene.add(banner);
      stone.add(
        cylinder(0.07, 0.07, 1.8),
        C.gold,
        [x * (WALL - 0.25), 4.55, z * (WALL - 0.25)],
        [0, angle, Math.PI / 2],
      );
    }
    if (i % 4 === 2) {
      stone.add(cylinder(0.4, 0.2, 0.5), C.woodDark, [x * (WALL - 0.4), 3.3, z * (WALL - 0.4)]);
      lit.add(new THREE.ConeGeometry(0.35, 0.9, 10), C.flame, [x * (WALL - 0.4), 4, z * (WALL - 0.4)]);
      flames.push(x * (WALL - 0.4), 4, z * (WALL - 0.4));
    }
  }

  // The patron's box, facing the camera.
  stone.add(box(9, 0.6, 4), TRAVERTINE, [0, 4.4, -WALL - 1.4]);
  stone.add(box(9.6, 0.4, 4.4), C.red, [0, 10, -WALL - 1.6]);
  for (const x of [-4.2, -1.8, 1.8, 4.2]) column(stone, [x, 4.7, -WALL + 0.3], 4.6, 0.25, TRAVERTINE);
  stone.add(box(7, 1.4, 0.2), C.red, [0, 5.4, -WALL + 0.65]);
  const patron = createSorcerer(3.6);
  patron.group.position.set(0, 4.7, -WALL - 1);

  const people = createCrowd(renderer, crowd);

  const marble = shadowed(stone.geometry(), surface('sandstone', 0.22, 1));
  scene.add(
    floor,
    marble,
    people.group,
    new THREE.Mesh(lit.geometry(), glowing()),
    glowPoints(flames, C.saffron, 4),
    patron.group,
  );

  let time = 0;
  return {
    update(dt) {
      time += dt;
      windTime.value += dt;
      patron.animate(0);
      people.update(time);
    },
  };
}
