import * as THREE from 'three';

const SILK = '#e9b013';
const ZARI = '#ffe08a';
const CONTRAST = '#a11d2c';

// Heights are in the model's own centimetres, standing in its bind pose.
const WAIST = 106;
const HEM = 5;
const AROUND = 72;
const ARM = /UpperArm|Forearm|Hand|Finger/;

function weave({ borders }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = SILK;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = CONTRAST;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      g.beginPath();
      g.arc(col * 64 + (row % 2) * 32 + 16, row * 64 + 24, 4, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Canvas y runs downwards, so the bottom of the picture is the hem (v = 0).
  for (const edge of borders) {
    const y = edge === 'bottom' ? 512 : 0;
    const band = (from, height, color) => {
      g.fillStyle = color;
      g.fillRect(0, edge === 'bottom' ? y - from - height : y + from, 512, height);
    };
    band(0, 44, CONTRAST);
    band(12, 14, ZARI);
    band(54, 8, CONTRAST);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });
}

// The body's vertices without the arms, as [x, height, front], each remembering which vertex it was.
function trunk(body) {
  const { position, skinIndex, skinWeight } = body.geometry.attributes;
  const points = [];
  for (let i = 0; i < position.count; i++) {
    let bone = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, bone)) bone = k;
    if (ARM.test(body.skeleton.bones[skinIndex.getComponent(i, bone)].name)) continue;
    points.push({ x: position.getX(i), y: position.getZ(i), z: -position.getY(i), i });
  }
  return points;
}

// An oval that just clears the body at one height.
function girth(points, height) {
  const slice = points.filter((p) => Math.abs(p.y - height) < 4);
  const xs = slice.map((p) => Math.abs(p.x));
  const zs = slice.map((p) => p.z);
  const front = Math.max(...zs);
  const back = Math.min(...zs);
  return { half: Math.max(...xs), middle: (front + back) / 2, depth: (front - back) / 2 };
}

const onOval = ({ half, middle, depth }, angle, out) => [
  Math.sin(angle) * (half + out),
  middle + Math.cos(angle) * (depth + out),
];

// Builds a sheet of `rows` x `columns` points and skins it to the body's own skeleton.
function cloth(body, material, rows, columns, vertex) {
  const positions = [];
  const uvs = [];
  const bones = [];
  const weights = [];
  const faces = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      const { at, uv, skin } = vertex(r / rows, c / columns);
      // The mesh is authored z-up, like the body it hangs on.
      positions.push(at[0], -at[2], at[1]);
      uvs.push(...uv);
      for (let k = 0; k < 4; k++) {
        bones.push(skin[k]?.[0] ?? 0);
        weights.push(skin[k]?.[1] ?? 0);
      }
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const a = r * (columns + 1) + c;
      const b = a + columns + 1;
      faces.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  mesh.castShadow = mesh.receiveShadow = true;
  // Bounds come from the bind pose, so a posed leg could otherwise be culled away.
  mesh.frustumCulled = false;
  body.parent.add(mesh);
  mesh.bind(body.skeleton, body.bindMatrix);
}

// Wraps the model in a saree: a pleated skirt, and a pallu from the right hip over the left shoulder.
export function drape(model) {
  let body;
  model.traverse((part) => part.isSkinnedMesh && (body ??= part));
  const points = trunk(body);
  const bone = (name) => body.skeleton.bones.findIndex((b) => b.name.replace(/[ _]/g, '') === `Bip01${name}`);
  const [pelvis, leftThigh, rightThigh, leftCalf, rightCalf] = ['Pelvis', 'LThigh', 'RThigh', 'LCalf', 'RCalf'].map(
    bone,
  );
  const hips = girth(points, 90);
  const smooth = THREE.MathUtils.smoothstep;

  // The skirt falls straight from the hips, and bends with the legs when she sits.
  const skirtShape = (height) => {
    const own = girth(points, height);
    const fall = smooth(90 - height, 0, 40);
    return {
      half: Math.max(own.half, hips.half * (1 - 0.08 * fall) * (height < 90 ? 1 : 0)),
      middle: own.middle,
      depth: Math.max(own.depth, hips.depth * (1 - 0.15 * fall) * (height < 90 ? 1 : 0)),
    };
  };
  const shapes = new Map();
  cloth(body, weave({ borders: ['bottom'] }), 40, AROUND, (down, round) => {
    const height = THREE.MathUtils.lerp(WAIST, HEM, down);
    if (!shapes.has(height)) shapes.set(height, skirtShape(height));
    const angle = (round - 0.5) * Math.PI * 2;
    const pleat = Math.max(0, 1 - Math.abs(angle) / 0.8) * Math.sin(angle * 30) * 1.1 * smooth(down, 0, 0.4);
    const [x, z] = onOval(shapes.get(height), angle, 2.3 + pleat);
    const left = smooth(x, -9, 9);
    const leg = 1 - smooth(height, 76, 96);
    const shin = 1 - smooth(height, 40, 62);
    return {
      at: [x, height, z],
      uv: [round * 3, 1 - down],
      // Both legs share the middle, so the cloth never splits; at most four of these are ever non-zero.
      skin: [
        [pelvis, 1 - leg],
        [leftThigh, leg * (1 - shin) * left],
        [rightThigh, leg * (1 - shin) * (1 - left)],
        [leftCalf, leg * shin * left],
        [rightCalf, leg * shin * (1 - left)],
      ].filter(([, weight]) => weight > 0),
    };
  });

  // The pallu's centre line: across the front, over the shoulder, then hanging down the back.
  const shoulder = points.filter((p) => Math.abs(p.x - 8.5) < 3 && p.y < 150);
  const top = shoulder.reduce((best, p) => (p.y > best.y ? p : best));
  const on = (height, angle) => {
    const [x, z] = onOval(girth(points, height), angle, 2.2);
    return new THREE.Vector3(x, height, z);
  };
  const line = new THREE.CatmullRomCurve3([
    on(102, -1.25),
    on(113, -0.55),
    on(124, 0.05),
    on(134, 0.4),
    new THREE.Vector3(8.5, top.y + 2, top.z),
    on(134, 2.8),
    on(116, 2.85),
    on(94, 2.9),
    on(70, 2.95).add(new THREE.Vector3(0, 0, -5)),
    on(52, 3.0).add(new THREE.Vector3(0, 0, -6)),
  ]);
  const nearest = (p) =>
    points.reduce(
      (best, q) => {
        const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
        return d < best.d ? { d, i: q.i } : best;
      },
      { d: Infinity },
    ).i;
  const { skinIndex, skinWeight } = body.geometry.attributes;
  const outward = new THREE.Vector3();
  const across = new THREE.Vector3();
  cloth(body, weave({ borders: ['bottom', 'top'] }), 60, 8, (along, side) => {
    const centre = line.getPoint(along);
    outward.set(centre.x, Math.max(0, centre.y - 132) * 1.6, centre.z - hips.middle).normalize();
    across.crossVectors(line.getTangent(along), outward).normalize();
    // Gathered narrow on the shoulder, spread across the chest and the fall.
    const width = 16 - 9 * Math.max(0, 1 - Math.abs(centre.y - top.y) / 12);
    const p = centre.clone().addScaledVector(across, (side - 0.5) * width);
    if (p.y < 144) {
      const oval = girth(points, p.y);
      const reach = Math.hypot(p.x / (oval.half + 1.8), (p.z - oval.middle) / (oval.depth + 1.8));
      // Anything that would sink into her is pushed back out to the surface.
      if (reach < 1) p.set(p.x / reach, p.y, oval.middle + (p.z - oval.middle) / reach);
    }
    p.addScaledVector(outward, Math.sin(side * Math.PI * 5) * 0.5);
    const i = nearest(p);
    return {
      at: [p.x, p.y, p.z],
      uv: [along * 4, side],
      skin:
        p.y < 92
          ? [[pelvis, 1]]
          : [0, 1, 2, 3].map((k) => [skinIndex.getComponent(i, k), skinWeight.getComponent(i, k)]),
    };
  });
}
