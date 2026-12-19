import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { winterGroundHeight } from './WinterGround.js';

function batchGroup(root) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  const remove = [];
  for (const child of root.children) {
    if (!child.isMesh) continue;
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
    root.remove(child);
    child.geometry.dispose();
  }
  for (const [mat, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    geos.forEach(g => g.dispose());
  }
}

/** Graceful frost-white winter stag standing beside the grand Christmas tree gazing toward the snow globe. */
export function createWinterStag({ x = -2.36, z = -0.46, rotationY = 0.90, contacts = [] } = {}) {
  const group = new THREE.Group();
  group.name = 'Graceful winter stag gazing at the snow globe';
  group.userData.interactive = 'stag';

  const groundY = winterGroundHeight(x, z);
  group.position.set(x, groundY - 0.015, z);
  group.rotation.y = rotationY;

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: '#e8edf3',
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.74,
    sheenColor: '#d9ebff',
    sheenRoughness: 0.62,
    envMapIntensity: 0.65,
  });
  const chestMat = new THREE.MeshPhysicalMaterial({
    color: '#f4f7fb',
    roughness: 0.84,
    sheen: 0.62,
    sheenColor: '#e8f3ff',
    sheenRoughness: 0.70,
  });
  const hoofMat = new THREE.MeshStandardMaterial({ color: '#2b282b', roughness: 0.46, metalness: 0.14 });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: '#c9a66c', emissive: '#e6c278', emissiveIntensity: 0, roughness: 0.42, metalness: 0.48, envMapIntensity: 0.85,
  });
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: '#951c2b', roughness: 0.48, sheen: 0.62, sheenColor: '#d05b66',
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d7af5d', metalness: 0.86, roughness: 0.24 });

  const bodyRig = new THREE.Group();
  group.add(bodyRig);

  // 1. Sculpted organic torso (chest, barrel, tapered flank, hindquarters, short tail)
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), coatMat);
  chest.scale.set(0.84, 1.02, 1.18);
  chest.position.set(0, 0.78, 0.22);
  bodyRig.add(chest);

  const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 10), chestMat);
  chestRuff.scale.set(0.76, 1.12, 0.85);
  chestRuff.position.set(0, 0.79, 0.34);
  bodyRig.add(chestRuff);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.44, 16), coatMat);
  barrel.rotation.x = Math.PI / 2 - 0.05;
  barrel.scale.set(0.86, 1, 1.05);
  barrel.position.set(0, 0.76, 0.02);
  bodyRig.add(barrel);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 12), coatMat);
  rump.scale.set(0.85, 0.96, 1.14);
  rump.position.set(0, 0.77, -0.22);
  bodyRig.add(rump);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 10), chestMat);
  tail.position.set(0, 0.74, -0.39);
  tail.rotation.x = -2.2;
  bodyRig.add(tail);

  // Arched slender neck curve
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.82, 0.26),
    new THREE.Vector3(0, 0.97, 0.35),
    new THREE.Vector3(0, 1.14, 0.39),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 14, 0.076, 12, false);
  // Taper neck smoothly toward throat
  const np = neckGeo.attributes.position;
  for (let i = 0; i < np.count; i++) {
    const vy = np.getY(i);
    const t = THREE.MathUtils.clamp((vy - 0.82) / 0.34, 0, 1);
    const shrink = THREE.MathUtils.lerp(1.18, 0.74, t);
    const cx = np.getX(i);
    np.setX(i, cx * shrink);
  }
  neckGeo.computeVertexNormals();
  bodyRig.add(new THREE.Mesh(neckGeo, coatMat));

  // Crimson velvet collar + tiny hanging antique-brass sleigh bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 20), collarMat);
  collar.position.set(0, 0.94, 0.34);
  collar.rotation.set(Math.PI / 2 - 0.42, 0, 0);
  bodyRig.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), brassMat);
  bell.position.set(0, 0.885, 0.432);
  bodyRig.add(bell);

  // 2. Four anatomically poised slender legs with knees, hocks, and hooves
  function addLeg(pts, rTop, rBot) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const legGeo = new THREE.TubeGeometry(curve, 14, 1, 9, false);
    const lp = legGeo.attributes.position;
    const center = new THREE.Vector3();
    for (let i = 0; i < lp.count; i++) {
      const ring = Math.floor(i / 10);
      const t = ring / 14;
      curve.getPointAt(t, center);
      const radius = THREE.MathUtils.lerp(rTop, rBot, Math.pow(t, 0.65));
      lp.setXYZ(
        i,
        center.x + (lp.getX(i) - center.x) * radius,
        center.y + (lp.getY(i) - center.y) * radius,
        center.z + (lp.getZ(i) - center.z) * radius,
      );
    }
    legGeo.computeVertexNormals();
    bodyRig.add(new THREE.Mesh(legGeo, coatMat));

    const foot = pts[pts.length - 1];
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(rBot * 0.92, rBot * 1.15, 0.048, 9), hoofMat);
    hoof.position.set(foot[0], foot[1] + 0.022, foot[2] + 0.006);
    bodyRig.add(hoof);

    // Register snow contact shadow in world coordinates
    const wx = x + foot[0] * Math.cos(rotationY) + foot[2] * Math.sin(rotationY);
    const wz = z - foot[0] * Math.sin(rotationY) + foot[2] * Math.cos(rotationY);
    contacts.push({ point: new THREE.Vector3(wx, winterGroundHeight(wx, wz), wz), radius: 0.14 });
  }

  // Front legs (left slightly stepped forward in serene poised stance)
  addLeg([[-0.088, 0.72, 0.24], [-0.092, 0.42, 0.29], [-0.088, 0.19, 0.31], [-0.086, 0.0, 0.34]], 0.056, 0.021);
  addLeg([[0.088, 0.72, 0.22], [0.092, 0.42, 0.23], [0.090, 0.19, 0.21], [0.088, 0.0, 0.20]], 0.056, 0.021);
  // Hind legs (graceful hock angle)
  addLeg([[-0.094, 0.74, -0.22], [-0.098, 0.46, -0.32], [-0.094, 0.22, -0.27], [-0.092, 0.0, -0.25]], 0.068, 0.022);
  addLeg([[0.094, 0.74, -0.24], [0.098, 0.46, -0.36], [0.094, 0.22, -0.33], [0.092, 0.0, -0.32]], 0.068, 0.022);

  contacts.push({ point: new THREE.Vector3(x, groundY, z), radius: 0.42 });
  batchGroup(bodyRig);

  // 3. Articulated Sculpted Head + Ears + Multi-Tined Branching Antlers
  const headRig = new THREE.Group();
  headRig.name = 'Winter stag head and antlers';
  headRig.position.set(0, 1.15, 0.39);
  bodyRig.add(headRig);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10), coatMat);
  cranium.scale.set(0.82, 0.88, 1.18);
  cranium.position.set(0, 0.02, 0.03);
  headRig.add(cranium);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.052, 0.16, 12), coatMat);
  snout.rotation.x = Math.PI / 2 + 0.16;
  snout.scale.set(0.86, 1, 0.80);
  snout.position.set(0, -0.015, 0.125);
  headRig.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), hoofMat);
  nose.scale.set(1.0, 0.82, 0.85);
  nose.position.set(0, -0.032, 0.205);
  headRig.add(nose);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), hoofMat);
    eye.position.set(side * 0.048, 0.026, 0.078);
    headRig.add(eye);

    // Leaf-shaped alert ears
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.115, 8), coatMat);
    ear.scale.set(0.55, 1, 0.88);
    ear.position.set(side * 0.068, 0.075, -0.015);
    ear.rotation.set(-0.35, side * 0.25, -side * 0.72);
    headRig.add(ear);

    // Sweeping branching antique-champagne antlers (main beam + 3 graceful tines)
    const beam = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.032, 0.065, 0.015),
      new THREE.Vector3(side * 0.115, 0.185, -0.045),
      new THREE.Vector3(side * 0.195, 0.305, -0.025),
      new THREE.Vector3(side * 0.165, 0.415, 0.055),
    ]);
    headRig.add(new THREE.Mesh(new THREE.TubeGeometry(beam, 16, 0.0095, 6, false), antlerMat));

    const tines = [
      [[side * 0.065, 0.115, -0.010], [side * 0.088, 0.175, 0.075]],
      [[side * 0.145, 0.235, -0.038], [side * 0.225, 0.305, 0.035]],
      [[side * 0.185, 0.320, -0.010], [side * 0.255, 0.388, -0.055]],
    ];
    for (const [a, b] of tines) {
      const tCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
      headRig.add(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 8, 0.0062, 5, false), antlerMat));
    }
  }

  batchGroup(headRig);

  let greetAge = -1;

  return {
    group,
    headRig,
    position: new THREE.Vector3(x, groundY, z),
    get isGreeting() { return greetAge >= 0; },
    greet() {
      greetAge = 0;
    },
    update(time, dt = 1 / 60) {
      let bowX = 0;
      let tossY = 0;
      let shimmer = 0;
      if (greetAge >= 0) {
        greetAge += dt;
        const dur = 1.8;
        if (greetAge >= dur) {
          greetAge = -1;
        } else {
          const u = greetAge / dur;
          const env = Math.sin(u * Math.PI);
          // Graceful courtly nod followed by a gentle proud lift of the golden antlers
          bowX = Math.sin(u * Math.PI * 1.45) * 0.34 * env;
          tossY = Math.sin(u * Math.PI * 3.0) * 0.18 * env;
          shimmer = env * env * 1.15;
        }
      }
      antlerMat.emissiveIntensity = shimmer;
      // Gentle living breath and serene attentive gaze toward the glowing snow globe
      headRig.rotation.y = Math.sin(time * 0.38) * 0.14 - 0.06 + tossY;
      headRig.rotation.x = Math.sin(time * 0.55 + 1.2) * 0.045 + bowX;
      bodyRig.scale.y = 1 + Math.sin(time * 1.15) * 0.006 + shimmer * 0.012;
    },
  };
}
