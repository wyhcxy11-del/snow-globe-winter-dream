import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random, snowMaterial } from '../utils.js';
import { winterGroundHeight } from './WinterGround.js';

const LIGHT_MODES = { steady: 0, breathe: 1, chase: 2, aurora: 3 };
const LIGHT_MODE_ORDER = ['steady', 'breathe', 'chase', 'aurora'];
export const EXTERIOR_TREE_LABELS = {
  steady: '暖金常亮',
  breathe: '星夜呼吸',
  chase: '螺旋流光',
  aurora: '极光华彩',
};

const GIFT_FORTUNES = [
  '这一盒装满一整年的好运与雪夜平安',
  '冬夜已深，愿你被温暖与星光轻轻包围',
  '礼盒里的雪铃悄悄许愿：来年万事胜意',
  '松针落雪，暖灯常明，愿喜悦如约而至',
  '拆开一份极夜祝福：岁岁平安，长乐未央',
  '把今夜的极光与炉火，一并系进红丝绒结里',
];

function makeFirCoreGeometry(height, radius, topY, mobile = false) {
  const rows = mobile ? 28 : 42, sides = mobile ? 32 : 48;
  const positions = [], indices = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = topY * (0.08 + t * 0.90);
    const skirt = 1 + 0.10 * Math.exp(-t * 6.5);
    const tierWave = 0.86 + 0.16 * Math.sin(t * Math.PI * 13);
    const baseR = radius * Math.pow(Math.max(0.002, 1 - t * 0.96), 0.78) * skirt * tierWave * 0.74;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const lobe = 0.86 + 0.14 * Math.sin(a * 7 + t * 11) + 0.07 * Math.cos(a * 11 - t * 9);
      positions.push(Math.cos(a) * baseR * lobe, y, Math.sin(a) * baseR * lobe);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      const c = a + sides, d = b + sides;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeTeardropFinialGeo() {
  const profile = [
    [0.0, -1.0], [0.10, -0.82], [0.22, -0.58], [0.46, -0.32],
    [0.78, -0.08], [0.96, 0.16], [0.92, 0.42], [0.68, 0.68],
    [0.36, 0.86], [0.22, 0.98], [0.0, 1.0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(profile, 18);
}

function makeCrystalDropGeo() {
  const profile = [
    [0.0, -1.0], [0.22, -0.52], [0.42, -0.05], [0.34, 0.48], [0.14, 0.92], [0.0, 1.0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(profile, 6);
}

function makeFlatRibbonGeometry(curve, segments, halfWidth, thickness) {
  const positions = [], normals = [], uvs = [], indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), tan = new THREE.Vector3();
  const out = new THREE.Vector3(), across = new THREE.Vector3();
  const ring = [
    [-halfWidth, thickness], [halfWidth, thickness],
    [halfWidth, -thickness], [-halfWidth, -thickness],
  ];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pos);
    curve.getTangentAt(t, tan).normalize();
    out.set(pos.x, 0, pos.z);
    if (out.lengthSq() < 1e-4) out.set(1, 0, 0);
    out.normalize();
    across.crossVectors(tan, out).normalize();
    out.crossVectors(across, tan).normalize();
    const flare = 1 + 0.14 * Math.sin(t * Math.PI * 18);
    for (let k = 0; k < 4; k++) {
      const [a, o] = ring[k];
      const p = pos.clone().addScaledVector(across, a * flare).addScaledVector(out, o);
      positions.push(p.x, p.y, p.z);
      normals.push(out.x, out.y, out.z);
      uvs.push(t * 24, k / 4);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      const a = i * 4 + k, b = i * 4 + k2, c = (i + 1) * 4 + k, d = (i + 1) * 4 + k2;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeBowGeometry(size) {
  const parts = [];
  for (const side of [-1, 1]) {
    const loop = new THREE.TorusGeometry(size * 0.42, size * 0.13, 6, 14).toNonIndexed();
    loop.scale(1.25, 0.72, 0.55);
    loop.rotateZ(side * 0.34);
    loop.rotateY(side * 0.25);
    loop.translate(side * size * 0.44, size * 0.14, 0);
    parts.push(loop);

    const tail = new THREE.BoxGeometry(size * 0.22, size * 0.92, size * 0.06).toNonIndexed();
    tail.rotateZ(side * 0.30);
    tail.translate(side * size * 0.22, -size * 0.42, size * 0.03);
    parts.push(tail);
  }
  const knot = new THREE.SphereGeometry(size * 0.20, 8, 6).toNonIndexed();
  knot.scale(1.0, 0.9, 0.75);
  parts.push(knot);
  const merged = mergeGeometries(parts, false);
  parts.forEach(g => g.dispose());
  return merged;
}

function makeSnowPillowGeo() {
  const geo = new THREE.SphereGeometry(1, 12, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const wave = 1 + 0.12 * Math.sin(z * 5.2 + x * 3.1) + 0.06 * Math.cos(x * 7.4);
    const flatY = y < 0 ? y * 0.28 : Math.pow(y, 0.78);
    p.setXYZ(i, x * wave, flatY, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeMoravianStar(radius) {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e0bd6d', emissive: '#b87d28', emissiveIntensity: 0.55,
    metalness: 0.88, roughness: 0.20,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#fff6da', emissive: '#ffd584', emissiveIntensity: 2.35,
    roughness: 0.18, metalness: 0.22,
  });

  // 8 primary sculptural 4-sided crystal rays (N/S/E/W + 4 diagonals) + 8 shorter secondary rays in 3D
  const primaryDirs = [
    [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
    [0.707, 0.707, 0], [-0.707, 0.707, 0], [0.707, -0.707, 0], [-0.707, -0.707, 0],
    [0, 0.707, 0.707], [0, 0.707, -0.707], [0, -0.707, 0.707], [0, -0.707, -0.707],
  ];
  const secondaryDirs = [
    [0.577, 0.577, 0.577], [-0.577, 0.577, 0.577], [0.577, 0.577, -0.577], [-0.577, 0.577, -0.577],
    [0.577, -0.577, 0.577], [-0.577, -0.577, 0.577], [0.577, -0.577, -0.577], [-0.577, -0.577, -0.577],
  ];
  const up = new THREE.Vector3(0, 1, 0);
  const coreGeos = [];
  const goldGeos = [];

  for (const d of primaryDirs) {
    const dir = new THREE.Vector3(...d).normalize();
    const len = Math.abs(d[1]) > 0.9 ? radius * 1.15 : radius * 0.95;
    const cone = new THREE.ConeGeometry(radius * 0.20, len, 4).toNonIndexed();
    cone.translate(0, len * 0.5, 0);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    coreGeos.push(cone);
  }
  for (const d of secondaryDirs) {
    const dir = new THREE.Vector3(...d).normalize();
    const len = radius * 0.66;
    const cone = new THREE.ConeGeometry(radius * 0.14, len, 4).toNonIndexed();
    cone.translate(0, len * 0.5, 0);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    goldGeos.push(cone);
  }

  // Ornate concentric filigree halo ring framing the Moravian star
  const haloRing = new THREE.TorusGeometry(radius * 0.56, radius * 0.042, 6, 28).toNonIndexed();
  goldGeos.push(haloRing);

  const coreMesh = new THREE.Mesh(mergeGeometries(coreGeos, false), coreMat);
  coreMesh.name = 'Moravian star luminous crystal core';
  const frameMesh = new THREE.Mesh(mergeGeometries(goldGeos, false), goldMat);
  frameMesh.name = 'Moravian star antique gold spikes';
  coreGeos.forEach(g => g.dispose());
  goldGeos.forEach(g => g.dispose());
  group.add(coreMesh, frameMesh);

  return { group, coreMat, goldMat };
}

function addInstanced(parent, geo, mat, items, castShadow = false) {
  if (!items.length) { geo.dispose(); return null; }
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (let i = 0; i < items.length; i++) {
    const { p, q, s, color } = items[i];
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    if (color !== undefined) mesh.setColorAt(i, color instanceof THREE.Color ? color : c.setRGB(color, color, color));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildOutdoorGifts(baseX, baseZ, contacts) {
  const stage = new THREE.Group();
  const snowMat = snowMaterial();
  const sapphirePaper = new THREE.MeshStandardMaterial({ color: '#1b355e', roughness: 0.72 });
  const oxbloodPaper = new THREE.MeshPhysicalMaterial({ color: '#7a192b', roughness: 0.64, sheen: 0.52, sheenColor: '#b55666' });
  const emeraldPaper = new THREE.MeshStandardMaterial({ color: '#1d4438', roughness: 0.74 });
  const ivoryPaper = new THREE.MeshStandardMaterial({ color: '#ebe0cb', roughness: 0.70 });
  const goldRibbon = new THREE.MeshStandardMaterial({ color: '#d4ab5c', metalness: 0.78, roughness: 0.28 });
  const crimsonRibbon = new THREE.MeshPhysicalMaterial({ color: '#9e1c30', roughness: 0.45, sheen: 0.65, sheenColor: '#cf6472' });

  const bowProto = makeBowGeometry(0.16);

  function addBoxParcel({ w, h, d, x, z, yaw, paper, ribbon, yOffset = 0, addSnow = true }) {
    const g = new THREE.Group();
    const gy = winterGroundHeight(x, z) - 0.015 + yOffset;
    g.position.set(x, gy, z);
    g.rotation.y = yaw;

    const body = new THREE.Mesh(new RoundedBoxGeometry(w - 0.016, h - 0.016, d - 0.016, 2, 0.020), paper);
    body.position.y = h * 0.49;
    g.add(body);
    const lidH = h * 0.20;
    const lid = new THREE.Mesh(new RoundedBoxGeometry(w, lidH, d, 2, 0.012), paper);
    lid.position.y = h - lidH * 0.5;
    g.add(lid);

    const rw = Math.min(w, d) * 0.14;
    const bx = new THREE.Mesh(new RoundedBoxGeometry(w + 0.008, h + 0.010, rw, 1, 0.004), ribbon);
    bx.position.y = h * 0.5;
    const bz = new THREE.Mesh(new RoundedBoxGeometry(rw, h + 0.012, d + 0.008, 1, 0.004), ribbon);
    bz.position.y = h * 0.5;
    g.add(bx, bz);

    const bow = new THREE.Mesh(bowProto.clone(), ribbon);
    bow.position.set(0, h + 0.022, 0);
    bow.scale.setScalar(Math.min(w, d) * 1.45);
    g.add(bow);

    if (addSnow) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), snowMat);
      cap.scale.set(w * 0.42, 0.024, d * 0.40);
      cap.position.set(w * 0.06, h + 0.008, -d * 0.05);
      g.add(cap);
    }

    stage.add(g);
    if (yOffset === 0) contacts.push({ point: new THREE.Vector3(x, gy, z), radius: Math.max(w, d) * 0.58 });
  }

  function addHatbox({ r, h, x, z, yaw, paper, ribbon }) {
    const g = new THREE.Group();
    const gy = winterGroundHeight(x, z) - 0.015;
    g.position.set(x, gy, z);
    g.rotation.y = yaw;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, h - 0.01, 22), paper);
    body.position.y = h * 0.49;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h * 0.22, 22), paper);
    lid.position.y = h - h * 0.11;
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, 0.014, 6, 24), ribbon);
    band.rotation.x = Math.PI / 2;
    band.position.y = h * 0.78;
    const bow = new THREE.Mesh(bowProto.clone(), ribbon);
    bow.position.set(0, h + 0.024, 0);
    bow.scale.setScalar(r * 2.2);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), snowMat);
    cap.scale.set(r * 0.76, 0.022, r * 0.72);
    cap.position.set(-r * 0.12, h + 0.008, r * 0.08);
    g.add(body, lid, band, bow, cap);
    stage.add(g);
    contacts.push({ point: new THREE.Vector3(x, gy, z), radius: r * 1.15 });
  }

  // 6 grand snow-dusted heirloom outdoor parcels framing the giant sweeping blue-spruce skirt
  addBoxParcel({ w: 0.92, h: 0.52, d: 0.66, x: baseX + 1.05, z: baseZ + 1.82, yaw: 0.26, paper: oxbloodPaper, ribbon: goldRibbon });
  addHatbox({ r: 0.38, h: 0.54, x: baseX - 0.38, z: baseZ + 2.02, yaw: -0.35, paper: ivoryPaper, ribbon: crimsonRibbon });
  addBoxParcel({ w: 0.72, h: 0.44, d: 0.58, x: baseX + 0.36, z: baseZ + 2.18, yaw: 0.12, paper: sapphirePaper, ribbon: goldRibbon });
  addBoxParcel({ w: 0.45, h: 0.30, d: 0.40, x: baseX + 0.36, z: baseZ + 2.18, yaw: -0.28, paper: ivoryPaper, ribbon: goldRibbon, yOffset: 0.43 });
  addBoxParcel({ w: 0.66, h: 0.42, d: 0.54, x: baseX - 1.32, z: baseZ + 1.54, yaw: 0.44, paper: emeraldPaper, ribbon: goldRibbon });
  addBoxParcel({ w: 0.54, h: 0.34, d: 0.46, x: baseX + 1.72, z: baseZ + 1.08, yaw: -0.42, paper: sapphirePaper, ribbon: crimsonRibbon });
  bowProto.dispose();

  stage.updateMatrixWorld(true);
  const pivotX = baseX + 0.16;
  const pivotZ = baseZ + 1.82;
  const pivotY = winterGroundHeight(pivotX, pivotZ) - 0.015;
  const invPivot = new THREE.Matrix4().makeTranslation(-pivotX, -pivotY, -pivotZ);
  const byMat = new Map();
  const built = new THREE.Group();
  built.name = 'Snow-dusted heirloom outdoor gift parcels';
  built.position.set(pivotX, pivotY, pivotZ);
  built.userData.interactive = 'exterior-gifts';
  built.userData.baseY = pivotY;
  stage.traverse(obj => {
    if (!obj.isMesh) return;
    let geo = obj.geometry;
    if (geo.index) { geo = geo.toNonIndexed(); obj.geometry.dispose(); }
    geo.applyMatrix4(obj.matrixWorld);
    geo.applyMatrix4(invPivot);
    if (!byMat.has(obj.material)) byMat.set(obj.material, []);
    byMat.get(obj.material).push(geo);
  });
  for (const [mat, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    built.add(mesh);
    geos.forEach(g => g.dispose());
  }
  return built;
}

/**
 * Bespoke monumental polar blue-spruce outdoor Christmas tree (height 6.85, radius 2.52).
 * Distinct from the interior miniature spruce: 14-tier sweeping silver-blue fir,
 * crimson & champagne velvet ribbon swags with bows, sapphire/pearl/gold European teardrop finials,
 * faceted crystal icicles, upright branch-tip wax candles, dual-tone lights, and 3D Moravian star.
 */
export function createExteriorChristmasTree({
  x = -4.95,
  z = -3.65,
  height = 6.85,
  radius = 2.52,
  mobile = false,
  contacts = [],
} = {}) {
  const group = new THREE.Group();
  group.name = 'Grand Polar Blue-Spruce Christmas Tree';

  const treeGroup = new THREE.Group();
  treeGroup.userData.interactive = 'exterior-tree';
  const groundY = winterGroundHeight(x, z);
  treeGroup.position.set(x, groundY - 0.06, z);
  treeGroup.rotation.y = 0.36;
  group.add(treeGroup);

  const rng = random(202612);
  const rand = (a, b) => a + rng() * (b - a);
  const v = (px = 0, py = 0, pz = 0) => new THREE.Vector3(px, py, pz);
  const up = v(0, 1, 0);
  const identity = new THREE.Quaternion();

  const topY = height * 0.92;
  const levels = 14;

  // Distinct silver-blue polar noble fir materials
  const coreMat = new THREE.MeshStandardMaterial({ color: '#163338', roughness: 0.94 });
  const twigMat = new THREE.MeshStandardMaterial({ color: '#22494f', roughness: 0.84 });
  const needleMat = new THREE.MeshStandardMaterial({ color: '#56848a', roughness: 0.62, metalness: 0.04, envMapIntensity: 0.78 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.95 });
  const snowMat = snowMaterial();
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: '#d8eef9', roughness: 0.14, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  });
  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: '#1b418e', metalness: 0.42, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.35,
  });
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: '#f2e6cf', metalness: 0.16, roughness: 0.24, clearcoat: 0.82, clearcoatRoughness: 0.12, sheen: 0.55, sheenColor: '#fff6e4',
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4ab5a', metalness: 0.88, roughness: 0.22, envMapIntensity: 1.1 });
  const crimsonVelvetMat = new THREE.MeshPhysicalMaterial({
    color: '#8f172a', roughness: 0.54, sheen: 0.80, sheenColor: '#d96674', sheenRoughness: 0.55,
  });
  const champagneRibbonMat = new THREE.MeshPhysicalMaterial({
    color: '#d9ba7c', metalness: 0.48, roughness: 0.34, sheen: 0.55, sheenColor: '#fff0ca',
  });
  const waxMat = new THREE.MeshStandardMaterial({ color: '#f4ebda', roughness: 0.74 });

  // Inner tiered blue-spruce volume & sturdy dark bark trunk
  const core = new THREE.Mesh(makeFirCoreGeometry(height, radius, topY, mobile), coreMat);
  core.castShadow = core.receiveShadow = true;
  treeGroup.add(core);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.025, radius * 0.075, topY * 0.92, 12), barkMat);
  trunk.position.y = topY * 0.45;
  trunk.castShadow = true;
  treeGroup.add(trunk);

  // Collect instanced foliage, snow, icicles, finials, candles & bulbs
  const woodSegs = [], twigFans = [], needles = [], snowPillows = [], icicles = [];
  const sapphires = [], pearls = [], goldFinials = [], crystalDrops = [], finialCaps = [];
  const candleBodies = [], candleCups = [], candleFlames = [];
  const bulbs = [];

  const pushSegment = (a, b, r, list = woodSegs) => {
    const dir = b.clone().sub(a);
    list.push({
      p: a.clone().add(b).multiplyScalar(0.5),
      q: new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
      s: v(r, dir.length(), r),
    });
  };

  const sprayCount = mobile ? 4 : 6;
  const needlesPerSpray = mobile ? 5 : 8;

  for (let tier = 0; tier < levels; tier++) {
    const p = tier / (levels - 1);
    const skirtBoost = 1 + 0.10 * Math.exp(-p * 6.5);
    const reach = radius * Math.pow(1 - p * 0.93, 0.78) * skirtBoost;
    const yBase = topY * (0.09 + p * 0.84);
    const branchCount = Math.round(13 - p * 6.5);
    const tierPhase = tier * 2.39996;

    for (let j = 0; j < branchCount; j++) {
      const a = tierPhase + (j / branchCount) * Math.PI * 2 + rand(-0.14, 0.14);
      const dir = v(Math.cos(a), 0, Math.sin(a));
      const side = v(-dir.z, 0, dir.x);
      const len = reach * rand(0.86, 1.06);
      const droop = height * (0.032 + (1 - p) * rand(0.032, 0.062));
      const tipLift = height * rand(0.015, 0.030);
      const y0 = yBase + height * rand(-0.022, 0.022);

      const pt = t => {
        const q = dir.clone().multiplyScalar(len * t);
        q.y = y0 - droop * Math.sin(t * Math.PI * 0.60) + tipLift * Math.pow(t, 3.6);
        return q;
      };

      for (let k = 0; k < 4; k++) {
        pushSegment(pt(k / 4), pt((k + 1) / 4), height * (0.0046 - k * 0.00085) * (1 - p * 0.45));
      }

      // Layered lateral blue-spruce fans + frosted radial 3D needles
      for (let k = 0; k < sprayCount; k++) {
        const t = 0.16 + (k / sprayCount) * 0.78;
        const origin = pt(t);
        for (const sgn of [-1, 1]) {
          const spLen = len * (0.36 - t * 0.18) * rand(0.85, 1.15);
          const end = origin.clone()
            .addScaledVector(dir, spLen * 0.50)
            .addScaledVector(side, sgn * spLen * 0.80);
          end.y += height * rand(-0.014, 0.016);
          const mLook = new THREE.Matrix4().lookAt(end, origin, up);
          const qLook = new THREE.Quaternion().setFromRotationMatrix(mLook);
          const segLen = origin.distanceTo(end);
          twigFans.push({
            p: origin.clone().lerp(end, 0.5),
            q: qLook,
            s: v(height * 0.0095, height * 0.0052, segLen),
            color: new THREE.Color().setRGB(rand(0.75, 1.05), rand(0.88, 1.12), rand(0.92, 1.16)),
          });

          const fDir = end.clone().sub(origin).normalize();
          for (let n = 0; n < needlesPerSpray; n++) {
            const nt = (n + 0.3) / needlesPerSpray;
            const np = origin.clone().lerp(end, nt);
            const na = n * 2.2 + sgn;
            const nOut = side.clone().multiplyScalar(Math.cos(na)).addScaledVector(up, Math.sin(na) * 0.6 + 0.35).addScaledVector(fDir, 0.65).normalize();
            needles.push({
              p: np,
              q: new THREE.Quaternion().setFromUnitVectors(up, nOut),
              s: v(height * 0.0014, height * rand(0.014, 0.024), height * 0.0014),
              color: new THREE.Color().setRGB(rand(0.68, 0.96), rand(0.88, 1.14), rand(0.94, 1.22)),
            });
          }
        }
      }

      // Sculpted overhanging snow pillows + occasional delicate glass icicles
      if (rng() < 0.84) {
        const sA = pt(rand(0.28, 0.45)), sB = pt(rand(0.82, 0.99));
        const mid = sA.clone().lerp(sB, 0.5);
        mid.y += height * 0.011;
        const mLook = new THREE.Matrix4().lookAt(sB, sA, up);
        snowPillows.push({
          p: mid,
          q: new THREE.Quaternion().setFromRotationMatrix(mLook),
          s: v(len * rand(0.11, 0.16), height * rand(0.012, 0.018), sA.distanceTo(sB) * 0.58),
          color: rand(0.92, 1.0),
        });
        if (tier >= 1 && tier <= 8 && rng() < 0.24) {
          const tip = pt(rand(0.82, 0.96));
          const iceLen = height * rand(0.018, 0.032);
          icicles.push({
            p: tip.clone().add(v(0, -iceLen * 0.55, 0)),
            q: new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), Math.PI),
            s: v(height * 0.0026, iceLen, height * 0.0026),
          });
        }
      }

      // Luxury European teardrop glass finials & faceted crystal drops
      if (tier >= 1 && tier <= levels - 3 && rng() < 0.48) {
        const dropPos = pt(rand(0.68, 0.92));
        const kind = rng();
        if (kind < 0.24) {
          const ch = height * rand(0.024, 0.033);
          dropPos.y -= ch * 1.05;
          crystalDrops.push({ p: dropPos, q: identity, s: v(ch * 0.65, ch, ch * 0.65) });
          finialCaps.push({ p: dropPos.clone().add(v(0, ch * 0.95, 0)), q: identity, s: v(ch * 0.24, ch * 0.22, ch * 0.24) });
        } else {
          const fh = height * rand(0.022, 0.030) * (1 - p * 0.22);
          dropPos.y -= fh * 1.10;
          const item = { p: dropPos, q: identity, s: v(fh * 0.72, fh, fh * 0.72) };
          if (kind < 0.56) sapphires.push(item);
          else if (kind < 0.80) pearls.push(item);
          else goldFinials.push(item);
          finialCaps.push({ p: dropPos.clone().add(v(0, fh * 0.96, 0)), q: identity, s: v(fh * 0.26, fh * 0.22, fh * 0.26) });
        }
      }

      // Upright European vintage wax candles clipped onto outer branch tips
      if (tier >= 1 && tier <= levels - 2 && (tier + j) % 3 === 0 && rng() < 0.76) {
        const cPos = pt(rand(0.86, 0.98));
        cPos.y += height * 0.008;
        const cH = height * 0.024;
        candleCups.push({ p: cPos.clone(), q: identity, s: v(cH * 0.34, cH * 0.14, cH * 0.34) });
        candleBodies.push({ p: cPos.clone().add(v(0, cH * 0.52, 0)), q: identity, s: v(cH * 0.13, cH, cH * 0.13) });
        const fPos = cPos.clone().add(v(0, cH * 1.14, 0));
        candleFlames.push({ p: fPos, q: identity, s: v(cH * 0.14, cH * 0.28, cH * 0.14) });
        bulbs.push({ p: fPos, t: p, isCandle: true, tint: new THREE.Color('#ffcb70') });
      }
    }
  }

  // Cascading wide scalloped velvet & champagne ribbon swags spiraling down the tree + hand-tied bows
  const bowItems = [];
  const swagConfigs = [
    { mat: crimsonVelvetMat, offsetAngle: 0.2, turns: 4.6, width: 0.070, bows: true },
    { mat: champagneRibbonMat, offsetAngle: 3.35, turns: 4.6, width: 0.052, bows: false },
  ];
  for (const cfg of swagConfigs) {
    const swagPts = [];
    const total = 220;
    const swagsPerTurn = 4;
    for (let i = 0; i <= total; i++) {
      const t = i / total;
      const a = t * Math.PI * 2 * cfg.turns + cfg.offsetAngle;
      const skirtBoost = 1 + 0.10 * Math.exp(-t * 6.5);
      const r = radius * Math.pow(1 - t * 0.92, 0.78) * skirtBoost * 0.93;
      const dip = Math.sin(t * cfg.turns * swagsPerTurn * Math.PI) ** 2;
      const sag = -height * (0.042 - 0.024 * t) * dip;
      const y = topY * (0.11 + t * 0.80) + sag;
      swagPts.push(v(Math.cos(a) * r, y, Math.sin(a) * r));
      // Place hand-tied velvet bows at upper swag crests
      if (cfg.bows && i > 8 && i < total - 12 && i % Math.round(total / 16) === 0) {
        const outDir = v(Math.cos(a), 0, Math.sin(a)).normalize();
        const mBow = new THREE.Matrix4().lookAt(v(Math.cos(a) * (r + 1), y, Math.sin(a) * (r + 1)), v(Math.cos(a) * r, y, Math.sin(a) * r), up);
        const bowScale = height * (0.036 - t * 0.014);
        bowItems.push({
          p: v(Math.cos(a) * (r + 0.03), y + 0.02, Math.sin(a) * (r + 0.03)),
          q: new THREE.Quaternion().setFromRotationMatrix(mBow),
          s: v(bowScale, bowScale, bowScale),
        });
      }
    }
    const swagCurve = new THREE.CatmullRomCurve3(swagPts);
    const swagMesh = new THREE.Mesh(makeFlatRibbonGeometry(swagCurve, mobile ? 140 : 220, cfg.width, 0.008), cfg.mat);
    swagMesh.castShadow = swagMesh.receiveShadow = true;
    treeGroup.add(swagMesh);

    // Add dual-tone warm-gold & ice-white fairy bulbs woven alongside each ribbon swag
    for (const [idx, bp] of swagCurve.getSpacedPoints(mobile ? 52 : 68).entries()) {
      const t = idx / (mobile ? 52 : 68);
      const isIceWhite = idx % 4 === 1;
      bulbs.push({
        p: bp.clone().add(v(rand(-0.04, 0.04), rand(-0.03, 0.03), rand(-0.04, 0.04))),
        t,
        isCandle: false,
        tint: isIceWhite ? new THREE.Color('#eef6ff') : new THREE.Color('#ffcb74'),
      });
    }
  }

  // Instantiate all foliage, snow, icicles, finials, bows & candles
  addInstanced(treeGroup, new THREE.CylinderGeometry(0.55, 1, 1, 4), barkMat, woodSegs, true);
  addInstanced(treeGroup, new THREE.BoxGeometry(1, 0.7, 1), twigMat, twigFans, false);
  addInstanced(treeGroup, new THREE.ConeGeometry(0.45, 1, 3), needleMat, needles, false);
  addInstanced(treeGroup, makeSnowPillowGeo(), snowMat, snowPillows, true);
  addInstanced(treeGroup, new THREE.ConeGeometry(1, 1, 5), iceMat, icicles, false);

  const finialGeo = makeTeardropFinialGeo();
  addInstanced(treeGroup, finialGeo, sapphireMat, sapphires, true);
  addInstanced(treeGroup, finialGeo.clone(), pearlMat, pearls, true);
  addInstanced(treeGroup, finialGeo.clone(), goldMat, goldFinials, true);
  addInstanced(treeGroup, makeCrystalDropGeo(), iceMat, crystalDrops, false);
  addInstanced(treeGroup, new THREE.CylinderGeometry(0.55, 0.9, 1, 8), goldMat, finialCaps, false);
  addInstanced(treeGroup, makeBowGeometry(1), crimsonVelvetMat, bowItems, true);

  addInstanced(treeGroup, new THREE.CylinderGeometry(1, 0.75, 1, 8), goldMat, candleCups, false);
  addInstanced(treeGroup, new THREE.CylinderGeometry(0.95, 1, 1, 8), waxMat, candleBodies, false);

  // Glowing candle flames + fairy light curtain synchronized with tree light modes
  const lightTime = { value: 0 };
  const lightModeUniform = { value: 0 };
  const starPulseUniform = { value: 0 };
  const ignitionUniform = { value: -1 };
  const lampStrength = { value: 1 };

  const flameMat = new THREE.MeshStandardMaterial({
    color: '#ffe3a3', emissive: '#ffbe55', emissiveIntensity: 3.4, roughness: 0.2,
  });
  addInstanced(treeGroup, new THREE.SphereGeometry(1, 7, 6), flameMat, candleFlames, false);

  // Dual-tone fairy light glints + Moravian star 8-point crown burst
  const glintPositions = [], glintDiameters = [], glintRays = [], glintPhases = [], glintColors = [];
  for (let i = 0; i < bulbs.length; i++) {
    const b = bulbs[i];
    const accent = b.isCandle || i % 9 === 2;
    glintPositions.push(b.p.x, b.p.y, b.p.z);
    glintDiameters.push(height * (b.isCandle ? 0.044 : accent ? 0.036 : 0.022));
    glintRays.push(b.isCandle ? 0.36 : accent ? 0.28 : 0.05);
    glintPhases.push(b.t);
    glintColors.push(b.tint.r, b.tint.g, b.tint.b);
  }
  const starY = height - 0.14;
  glintPositions.push(0, starY, 0);
  glintDiameters.push(height * 0.24);
  glintRays.push(0.92);
  glintPhases.push(-1);
  glintColors.push(1.0, 0.93, 0.78);

  const glintGeo = new THREE.BufferGeometry();
  glintGeo.setAttribute('position', new THREE.Float32BufferAttribute(glintPositions, 3));
  glintGeo.setAttribute('aDiameter', new THREE.Float32BufferAttribute(glintDiameters, 1));
  glintGeo.setAttribute('aRays', new THREE.Float32BufferAttribute(glintRays, 1));
  glintGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(glintPhases, 1));
  glintGeo.setAttribute('aTint', new THREE.Float32BufferAttribute(glintColors, 3));

  const glintMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uHeight: { value: 810 },
      uLamp: lampStrength,
      uLightTime: lightTime,
      uLightMode: lightModeUniform,
      uStarPulse: starPulseUniform,
      uIgnition: ignitionUniform,
    },
    vertexShader: /* glsl */ `
      attribute float aDiameter, aRays, aPhase;
      attribute vec3 aTint;
      uniform float uHeight, uLightTime, uLightMode, uStarPulse, uIgnition;
      varying float vRays, vWave, vIsStar;
      varying vec3 vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float isStar = step(aPhase, -0.5);
        float wave = 1.0;
        vec3 tint = aTint;
        if (isStar < 0.5) {
          if (uLightMode > 2.5) {
            float cyc = aPhase * 4.2 - uLightTime * 0.85;
            float w1 = 0.5 + 0.5 * sin(cyc);
            float w2 = 0.5 + 0.5 * sin(cyc + 2.094);
            vec3 emerald = vec3(0.46, 0.98, 0.82);
            vec3 iceBlue = vec3(0.56, 0.86, 1.05);
            vec3 champagne = vec3(1.05, 0.86, 0.56);
            tint = mix(mix(emerald, iceBlue, w1), champagne, w2 * 0.58);
            wave = 0.72 + 0.68 * pow(0.5 + 0.5 * sin(uLightTime * 2.1 + aPhase * 9.5), 2.0);
          } else if (uLightMode > 1.5) {
            float ph = fract(aPhase * 3.6 - uLightTime * 0.42);
            wave = 0.24 + 1.38 * pow(0.5 + 0.5 * cos((ph - 0.5) * 6.283185), 4.2);
          } else if (uLightMode > 0.5) {
            float br = 0.5 + 0.5 * sin(uLightTime * 1.45 - aPhase * 3.14159);
            wave = 0.45 + 0.85 * br * br;
          } else {
            wave = 0.88 + 0.16 * sin(uLightTime * 2.4 + aPhase * 37.0);
          }
          if (uIgnition > -0.25) {
            float dist = abs(aPhase - uIgnition);
            float sweep = exp(-dist * dist * 46.0);
            wave += sweep * 1.45;
            tint = mix(tint, vec3(1.18, 0.98, 0.72), sweep * 0.72);
          }
        } else {
          if (uLightMode > 2.5) {
            tint = mix(vec3(0.74, 0.98, 0.90), vec3(1.05, 0.94, 0.76), 0.5 + 0.5 * sin(uLightTime * 1.3));
          }
          wave = 0.96 + 0.16 * (0.5 + 0.5 * sin(uLightTime * 1.5)) + uStarPulse * 0.85;
        }
        gl_PointSize = clamp(aDiameter * (0.85 + 0.22 * wave) * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z), 3.0, 185.0);
        vRays = aRays;
        vWave = wave;
        vIsStar = isStar;
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLamp;
      varying float vRays, vWave, vIsStar;
      varying vec3 vTint;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d2 = dot(p, p);
        if (d2 >= 1.0) discard;
        vec2 axis = abs(mat2(0.951, -0.309, 0.309, 0.951) * p);
        float crossL = exp(-axis.x * 64.0 - axis.y * 4.8) + exp(-axis.y * 74.0 - axis.x * 5.2);
        vec2 diag = abs(mat2(0.7071, -0.7071, 0.7071, 0.7071) * axis);
        float diagL = (exp(-diag.x * 54.0 - diag.y * 6.5) + exp(-diag.y * 54.0 - diag.x * 6.5)) * 0.58 * vIsStar;
        float core = exp(-d2 * 96.0);
        float halo = exp(-d2 * 7.8) * (0.18 + 0.10 * vIsStar);
        float alpha = (halo + core * 0.44 + (crossL + diagL) * vRays) * (1.0 - smoothstep(0.68, 1.0, d2));
        vec3 col = mix(vTint * vec3(1.38, 0.96, 0.68), vec3(1.88, 1.66, 1.24), core);
        gl_FragColor = vec4(col, alpha * uLamp * vWave);
      }
    `,
  });

  const glints = new THREE.Points(glintGeo, glintMat);
  glints.name = 'Polar blue-spruce fairy lights and star glints';
  glints.renderOrder = 7;
  const viewport = new THREE.Vector2();
  glints.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    glintMat.uniforms.uHeight.value = Math.max(1, viewport.y);
  };
  treeGroup.add(glints);

  // Monumental 3D 8-point Moravian Star Topper (independent picking target)
  const moravian = makeMoravianStar(height * 0.068);
  moravian.group.position.y = starY;
  moravian.group.userData.interactive = 'exterior-star';
  treeGroup.add(moravian.group);

  // Ceremonial cascading golden & ice-white starfall sparkles (single lightweight Points)
  const sparkCount = mobile ? 72 : 120;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkAlphas = new Float32Array(sparkCount);
  const sparkSizes = new Float32Array(sparkCount);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparks = Array.from({ length: sparkCount }, () => ({
    active: false, age: 0, life: 2.2,
    px: 0, py: 0, pz: 0,
    vx: 0, vy: 0, vz: 0,
    swirl: 0, phase: 0,
  }));
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sparkAlphas, 1).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSizes, 1).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkColors, 3).setUsage(THREE.DynamicDrawUsage));
  const sparkUniforms = { uHeight: { value: 810 } };
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sparkUniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight;
      attribute float aAlpha, aSize;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z), 0.0, 64.0);
        vAlpha = aAlpha;
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha < 0.005) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        vec2 a = abs(p);
        float star = exp(-a.x * 26.0 - a.y * 4.5) + exp(-a.y * 26.0 - a.x * 4.5);
        float core = exp(-r2 * 18.0) + exp(-r2 * 5.0) * 0.35 + star * 0.45;
        float edge = 1.0 - smoothstep(0.65, 1.0, r2);
        gl_FragColor = vec4(vColor * core * vAlpha * edge, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const starfallPoints = new THREE.Points(sparkGeo, sparkMat);
  starfallPoints.name = 'Grand exterior tree ceremonial starfall sparkles';
  starfallPoints.renderOrder = 8;
  starfallPoints.frustumCulled = false;
  starfallPoints.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    sparkUniforms.uHeight.value = Math.max(1, viewport.y);
  };
  group.add(starfallPoints);

  let sparkCursor = 0;
  function spawnTreeStarfall(count = sparkCount, mode = 'ceremony') {
    const aurora = lightMode === 'aurora';
    for (let i = 0; i < count; i++) {
      const s = sparks[sparkCursor];
      const idx = sparkCursor;
      sparkCursor = (sparkCursor + 1) % sparkCount;
      s.active = true;
      s.age = 0;
      if (mode === 'gifts') {
        const a = Math.random() * Math.PI * 2;
        const rad = 0.25 + Math.random() * 1.15;
        s.life = 1.5 + Math.random() * 1.1;
        s.px = giftsGroup.position.x + Math.cos(a) * rad;
        s.py = giftsGroup.position.y + 0.38 + Math.random() * 0.24;
        s.pz = giftsGroup.position.z + Math.sin(a) * rad * 0.65;
        s.vx = Math.cos(a) * (0.32 + Math.random() * 0.55);
        s.vy = 1.15 + Math.random() * 1.05;
        s.vz = Math.sin(a) * (0.32 + Math.random() * 0.55);
        s.swirl = (Math.random() - 0.5) * 1.4;
        s.phase = Math.random() * Math.PI * 2;
        sparkSizes[idx] = 0.14 + Math.random() * 0.11;
        const isWarm = Math.random() < 0.72;
        sparkColors[idx * 3] = isWarm ? 1.85 : 1.35;
        sparkColors[idx * 3 + 1] = isWarm ? 1.42 : 1.68;
        sparkColors[idx * 3 + 2] = isWarm ? 0.72 : 1.95;
      } else {
        const fromStar = i < count * 0.42;
        const t = fromStar ? 0.94 + Math.random() * 0.06 : 0.24 + Math.random() * 0.72;
        const a = Math.random() * Math.PI * 2;
        const rad = fromStar ? (0.14 + Math.random() * 0.42) : (radius * (1 - t * 0.86) * (0.58 + Math.random() * 0.52));
        s.life = 2.4 + Math.random() * 1.8;
        s.px = x + Math.cos(a) * rad;
        s.py = groundY + height * t;
        s.pz = z + Math.sin(a) * rad;
        s.vx = Math.cos(a) * (fromStar ? (0.45 + Math.random() * 0.65) : (0.14 + Math.random() * 0.24));
        s.vy = fromStar ? (0.35 + Math.random() * 0.65) : (-0.28 - Math.random() * 0.42);
        s.vz = Math.sin(a) * (fromStar ? (0.45 + Math.random() * 0.65) : (0.14 + Math.random() * 0.24));
        s.swirl = (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 1.1);
        s.phase = Math.random() * Math.PI * 2;
        sparkSizes[idx] = fromStar ? (0.18 + Math.random() * 0.14) : (0.13 + Math.random() * 0.10);
        if (aurora && Math.random() < 0.6) {
          sparkColors[idx * 3] = 0.72;
          sparkColors[idx * 3 + 1] = 1.72;
          sparkColors[idx * 3 + 2] = 1.56;
        } else if (Math.random() < 0.68) {
          sparkColors[idx * 3] = 1.88;
          sparkColors[idx * 3 + 1] = 1.48;
          sparkColors[idx * 3 + 2] = 0.78;
        } else {
          sparkColors[idx * 3] = 1.38;
          sparkColors[idx * 3 + 1] = 1.66;
          sparkColors[idx * 3 + 2] = 1.98;
        }
      }
      sparkPositions[idx * 3] = s.px;
      sparkPositions[idx * 3 + 1] = s.py;
      sparkPositions[idx * 3 + 2] = s.pz;
      sparkAlphas[idx] = 1;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.aAlpha.needsUpdate = true;
    sparkGeo.attributes.aSize.needsUpdate = true;
    sparkGeo.attributes.aColor.needsUpdate = true;
  }

  // Warm ambient PointLight bathing the giant fir, snow-dusted gifts, and winter stag
  const warmLightColor = new THREE.Color('#ffc87c');
  const auroraLightColor = new THREE.Color('#7cebd6');
  const light = new THREE.PointLight('#ffc87c', 4.2, 11.5, 2);
  light.name = 'Grand exterior blue-spruce glow';
  light.position.set(radius * 0.52, height * 0.42, radius * 0.95);
  treeGroup.add(light);

  // Bake generous ground contact shadows under the giant sweeping skirt + 6 gift parcels
  contacts.push({ point: new THREE.Vector3(x, groundY, z), radius: 2.05 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gx = x + Math.cos(a) * 1.55;
    const gz = z + Math.sin(a) * 1.55;
    contacts.push({ point: new THREE.Vector3(gx, winterGroundHeight(gx, gz), gz), radius: 0.72 });
  }
  const giftsGroup = buildOutdoorGifts(x, z, contacts);
  group.add(giftsGroup);

  let lightMode = 'steady';
  let brightness = 0.72, target = 0.72;
  let ignitionProgress = -1;
  let starSpinBoost = 0;
  let starAngle = 0;
  let giftBounceAge = -1;
  let fortuneIndex = 0;

  function triggerCeremony() {
    ignitionProgress = -0.18;
    starPulseUniform.value = 1.15;
    starSpinBoost = Math.max(starSpinBoost, 4.6);
    target = 1.05;
    spawnTreeStarfall(mobile ? 56 : 96, 'ceremony');
  }

  function bounceGifts() {
    giftBounceAge = 0;
    spawnTreeStarfall(mobile ? 28 : 44, 'gifts');
    const fortune = GIFT_FORTUNES[fortuneIndex % GIFT_FORTUNES.length];
    fortuneIndex += 1;
    return fortune;
  }

  return {
    group,
    treeGroup,
    starGroup: moravian.group,
    giftsGroup,
    light,
    height,
    radius,
    position: new THREE.Vector3(x, groundY, z),
    get lightMode() { return lightMode; },
    get lightModeLabel() { return EXTERIOR_TREE_LABELS[lightMode]; },
    get activeSparkles() {
      let n = 0;
      for (const s of sparks) if (s.active) n++;
      return n;
    },
    get giftBounceActive() { return giftBounceAge >= 0; },
    setLightMode(mode) {
      if (!(mode in LIGHT_MODES)) return;
      lightMode = mode;
      lightModeUniform.value = LIGHT_MODES[mode];
    },
    cycleLightMode() {
      const next = LIGHT_MODE_ORDER[(LIGHT_MODE_ORDER.indexOf(lightMode) + 1) % LIGHT_MODE_ORDER.length];
      lightMode = next;
      lightModeUniform.value = LIGHT_MODES[next];
      triggerCeremony();
      return { mode: lightMode, label: EXTERIOR_TREE_LABELS[lightMode] };
    },
    triggerStarPulse() {
      starPulseUniform.value = 1.25;
      starSpinBoost = Math.max(starSpinBoost, 5.2);
    },
    triggerCeremony,
    bounceGifts,
    activate() {
      target = target > 0.85 ? 0.72 : 1.05;
    },
    update(time, dt = 1 / 60) {
      lightTime.value = time;
      if (starPulseUniform.value > 0.001) starPulseUniform.value *= Math.exp(-dt * 1.05);
      if (ignitionProgress >= -0.25) {
        ignitionProgress += dt * 1.18;
        if (ignitionProgress > 1.38) {
          ignitionProgress = -1;
          ignitionUniform.value = -1;
        } else {
          ignitionUniform.value = ignitionProgress;
        }
      }
      brightness += (target - brightness) * (1 - Math.exp(-dt * 2.2));
      const twinkle = 1 + 0.028 * Math.sin(time * 2.3 + 0.9) * Math.sin(time * 5.9);
      const modePulse = lightMode === 'breathe'
        ? 0.78 + 0.34 * (0.5 + 0.5 * Math.sin(time * 1.45))
        : lightMode === 'chase'
          ? 0.94 + 0.14 * Math.sin(time * 2.65)
          : lightMode === 'aurora'
            ? 0.96 + 0.18 * Math.sin(time * 1.9)
            : 1;
      const ignitionBoost = ignitionProgress >= -0.25 ? 0.25 : 0;
      lampStrength.value = (0.78 + brightness * 0.72 + ignitionBoost) * twinkle * modePulse;
      flameMat.emissiveIntensity = (2.8 + brightness * 1.4) * twinkle * modePulse;
      moravian.coreMat.emissiveIntensity = (1.6 + brightness * 1.2) * (0.88 + 0.20 * modePulse + starPulseUniform.value * 0.82);
      moravian.goldMat.emissiveIntensity = (0.38 + brightness * 0.30) * (0.90 + 0.16 * modePulse + starPulseUniform.value * 0.52);

      starSpinBoost *= Math.exp(-dt * 1.85);
      starAngle += dt * starSpinBoost;
      moravian.group.rotation.y = Math.sin(time * 0.35) * 0.12 + starAngle;
      const starScale = 1 + starPulseUniform.value * 0.16;
      moravian.group.scale.setScalar(starScale);

      const targetColor = lightMode === 'aurora' ? auroraLightColor : warmLightColor;
      light.color.lerp(targetColor, 1 - Math.exp(-dt * 3.5));
      light.intensity = (2.2 + brightness * 2.1 + starPulseUniform.value * 1.4) * twinkle * modePulse;

      // Outdoor gifts elastic hop + squash-and-stretch celebration
      if (giftBounceAge >= 0) {
        giftBounceAge += dt;
        const dur = 0.88;
        if (giftBounceAge >= dur) {
          giftBounceAge = -1;
          giftsGroup.position.y = giftsGroup.userData.baseY;
          giftsGroup.scale.set(1, 1, 1);
        } else {
          const u = giftBounceAge / dur;
          const env = Math.exp(-u * 4.2);
          const hop = Math.abs(Math.sin(u * Math.PI * 2.2)) * 0.18 * env;
          const stretch = Math.sin(u * Math.PI * 4.4) * 0.08 * env;
          giftsGroup.position.y = giftsGroup.userData.baseY + hop;
          giftsGroup.scale.set(1 - stretch * 0.55, 1 + stretch, 1 - stretch * 0.55);
        }
      }

      // Advance ceremonial starfall & gift sparkle particles
      let sparkDirty = false;
      for (let i = 0; i < sparkCount; i++) {
        const s = sparks[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          sparkAlphas[i] = 0;
          sparkDirty = true;
          continue;
        }
        const u = s.age / s.life;
        s.vy -= 0.72 * dt;
        const swirlX = Math.cos(time * 2.6 + s.phase) * s.swirl * 0.32;
        const swirlZ = Math.sin(time * 2.6 + s.phase) * s.swirl * 0.32;
        s.px += (s.vx + swirlX) * dt;
        s.py += s.vy * dt;
        s.pz += (s.vz + swirlZ) * dt;
        s.vx *= Math.exp(-dt * 0.8);
        s.vz *= Math.exp(-dt * 0.8);
        const fadeIn = THREE.MathUtils.smoothstep(u, 0, 0.10);
        const fadeOut = 1 - THREE.MathUtils.smoothstep(u, 0.55, 1);
        const twinkleS = 0.72 + 0.28 * Math.sin(time * 9.5 + s.phase * 3.1);
        sparkPositions[i * 3] = s.px;
        sparkPositions[i * 3 + 1] = s.py;
        sparkPositions[i * 3 + 2] = s.pz;
        sparkAlphas[i] = fadeIn * fadeOut * twinkleS;
        sparkDirty = true;
      }
      if (sparkDirty) {
        sparkGeo.attributes.position.needsUpdate = true;
        sparkGeo.attributes.aAlpha.needsUpdate = true;
      }
    },
  };
}
