import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snowMaterial } from '../utils.js';
import { terrainHeight } from './Terrain.js';

function batchStatic(parent, skip) {
  parent.updateMatrixWorld(true);
  const byMat = new Map();
  const remove = [];
  for (const child of parent.children) {
    if (!child.isMesh || skip.has(child)) continue;
    let geo = child.geometry.clone();
    if (geo.index) {
      const old = geo;
      geo = geo.toNonIndexed();
      old.dispose();
    }
    child.updateMatrix();
    geo.applyMatrix4(child.matrix);
    if (!byMat.has(child.material)) byMat.set(child.material, []);
    byMat.get(child.material).push(geo);
    remove.push(child);
  }
  for (const child of remove) {
    parent.remove(child);
    child.geometry.dispose();
  }
  for (const [mat, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    geos.forEach(g => g.dispose());
  }
}

/** Sculpted miniature snowman standing beside the cottage doorstep with knitted scarf, top hat, and joyful wave. */
export function createSnowman({ x = 0.36, z = 0.86 } = {}) {
  const group = new THREE.Group();
  group.name = 'Cottage doorstep snowman';
  group.userData.interactive = 'snowman';
  const baseY = terrainHeight(x, z);
  group.position.set(x, baseY - 0.008, z);
  group.rotation.y = -0.22;

  const bodyRig = new THREE.Group();
  group.add(bodyRig);

  const snowMat = snowMaterial();
  const scarfMat = new THREE.MeshPhysicalMaterial({
    color: '#9e1c28', roughness: 0.62, sheen: 0.55, sheenColor: '#d4585c', sheenRoughness: 0.72,
  });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#242329', roughness: 0.78 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: '#df6b24', roughness: 0.68 });
  const coalMat = new THREE.MeshStandardMaterial({ color: '#1b1a1e', roughness: 0.42, metalness: 0.12 });
  const twigMat = new THREE.MeshStandardMaterial({ color: '#4d3524', roughness: 0.94 });

  // Slightly irregular sculpted snow spheres
  function snowBall(radius, y, scaleY = 0.92) {
    const geo = new THREE.SphereGeometry(radius, 18, 14);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const bump = 1 + Math.sin(vx * 35 + vy * 28) * 0.032 + Math.cos(vz * 31 - vx * 24) * 0.026;
      p.setXYZ(i, vx * bump, vy * scaleY * bump, vz * bump);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, snowMat);
    mesh.position.y = y;
    bodyRig.add(mesh);
  }

  snowBall(0.072, 0.058, 0.88);
  snowBall(0.053, 0.150, 0.92);
  snowBall(0.039, 0.226, 0.96);

  // Knitted crimson collar + draped flowing scarf tails
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0115, 8, 20), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.set(0, 0.193, 0);
  bodyRig.add(scarfCollar);

  const tailCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.026, 0.190, 0.025),
    new THREE.Vector3(0.044, 0.158, 0.044),
    new THREE.Vector3(0.050, 0.120, 0.046),
  ]);
  bodyRig.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve1, 12, 0.0085, 6, false), scarfMat));

  const tailCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.018, 0.188, 0.030),
    new THREE.Vector3(0.026, 0.155, 0.050),
    new THREE.Vector3(0.024, 0.130, 0.054),
  ]);
  bodyRig.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve2, 10, 0.0072, 6, false), scarfMat));

  // Beveled dark charcoal top hat tilted playfully with crimson ribbon band & snow tuft
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0.004, 0.258, -0.002);
  hatGroup.rotation.set(-0.08, 0, -0.14);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.047, 0.007, 18), hatMat);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.026, 0.046, 16), hatMat);
  crown.position.y = 0.026;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0278, 0.0272, 0.009, 16), scarfMat);
  band.position.y = 0.009;
  const hatSnow = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 6), snowMat);
  hatSnow.scale.set(1.05, 0.32, 0.95);
  hatSnow.position.set(-0.002, 0.050, 0.002);
  hatGroup.add(brim, crown, band, hatSnow);
  // Apply hat transform onto children before batching
  hatGroup.updateMatrix();
  for (const part of [...hatGroup.children]) {
    part.applyMatrix4(hatGroup.matrix);
    bodyRig.add(part);
  }

  // Turned carrot nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.0072, 0.036, 9), carrotMat);
  nose.rotation.x = Math.PI / 2 + 0.08;
  nose.position.set(0, 0.226, 0.048);
  bodyRig.add(nose);

  // Coal eyes, smile pebbles & 3 belly buttons
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 7, 5), coalMat);
    eye.position.set(sx * 0.013, 0.236, 0.035);
    bodyRig.add(eye);
  }
  for (let i = -2; i <= 2; i++) {
    const smile = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 4), coalMat);
    smile.position.set(i * 0.0062, 0.214 + (i * i) * 0.0010, 0.0365 - Math.abs(i) * 0.0014);
    bodyRig.add(smile);
  }
  for (const [by, bz] of [[0.168, 0.050], [0.144, 0.053], [0.118, 0.048]]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 7, 5), coalMat);
    btn.position.set(0, by, bz);
    bodyRig.add(btn);
  }

  // Grounding snow cushion around base
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 7), snowMat);
  cushion.scale.set(1.06, 0.24, 1.02);
  cushion.position.y = 0.010;
  bodyRig.add(cushion);

  batchStatic(bodyRig, new Set());

  // Dynamic curved twig arms (each batched into 1 draw call)
  function makeTwigArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.046, 0.162, 0.004);
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.042, 0.018, 0.010),
      new THREE.Vector3(side * 0.074, 0.046, 0.014),
    ]);
    const geos = [new THREE.TubeGeometry(mainCurve, 10, 0.0036, 5, false).toNonIndexed()];
    for (const [dx, dy, dz] of [[0.014, 0.018, 0.003], [0.016, 0.004, 0.010]]) {
      const fork = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.056, 0.032, 0.012),
        new THREE.Vector3(side * (0.056 + dx), 0.032 + dy, 0.012 + dz),
      ]);
      geos.push(new THREE.TubeGeometry(fork, 5, 0.0020, 4, false).toNonIndexed());
    }
    arm.add(new THREE.Mesh(mergeGeometries(geos, false), twigMat));
    geos.forEach(g => g.dispose());
    bodyRig.add(arm);
    return arm;
  }

  const leftArm = makeTwigArm(-1);
  const rightArm = makeTwigArm(1);

  let cheer = 0;

  return {
    group,
    get cheering() { return cheer > 0.05; },
    activate() {
      cheer = 1;
    },
    update(time, dt = 1 / 60) {
      if (!(dt > 0)) return;
      cheer *= Math.exp(-dt * 1.45);
      const idleWave = Math.sin(time * 1.6) * 0.045;
      const cheerWave = Math.sin(time * 14.0) * 0.42 * cheer;
      leftArm.rotation.z = idleWave - cheerWave;
      rightArm.rotation.z = -idleWave + cheerWave;
      bodyRig.position.y = Math.abs(Math.sin(time * 9.5)) * 0.032 * cheer;
      bodyRig.rotation.z = Math.sin(time * 6.5) * 0.08 * cheer;
    },
  };
}
