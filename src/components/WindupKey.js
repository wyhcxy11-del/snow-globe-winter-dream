import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function batchNode(root) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  const remove = [];
  for (const child of root.children) {
    if (!child.isMesh) continue;
    let geo = child.geometry.clone();
    if (geo.index) { const old = geo; geo = geo.toNonIndexed(); old.dispose(); }
    child.updateMatrix();
    geo.applyMatrix4(child.matrix);
    if (!byMat.has(child.material)) byMat.set(child.material, []);
    byMat.get(child.material).push(geo);
    remove.push(child);
  }
  for (const c of remove) { root.remove(c); c.geometry.dispose(); }
  for (const [mat, geos] of byMat) {
    const m = new THREE.Mesh(mergeGeometries(geos, false), mat);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    geos.forEach(g => g.dispose());
  }
}

const KEY_Y = 0.642;
const KEY_Z = -1.618;

/** Sculpted Victorian antique-brass wind-up key mounted on the rear (-Z) of the walnut pedestal. */
export function createWindupKey() {
  const group = new THREE.Group();
  group.name = 'Rear antique brass wind-up key';
  group.userData.interactive = 'windup';
  group.position.set(0, KEY_Y, KEY_Z);

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c9a15a', metalness: 0.86, roughness: 0.28, envMapIntensity: 0.98,
  });
  const patinaMat = new THREE.MeshStandardMaterial({
    color: '#785a32', metalness: 0.72, roughness: 0.44, envMapIntensity: 0.75,
  });

  // Recessed circular escutcheon collar seated flush into the rear walnut frieze
  const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.132, 0.034, 24), patinaMat);
  escutcheon.rotation.x = Math.PI / 2;
  escutcheon.position.z = 0.004;
  escutcheon.castShadow = escutcheon.receiveShadow = true;
  group.add(escutcheon);

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.010, 8, 24), brassMat);
  collarRing.position.z = -0.014;
  group.add(collarRing);

  // Rotating key assembly
  const spinner = new THREE.Group();
  spinner.name = 'Rotating brass key handle';
  group.add(spinner);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.185, 14), brassMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.095;
  shaft.castShadow = true;
  spinner.add(shaft);

  const centerBoss = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), brassMat);
  centerBoss.scale.set(1.1, 1.0, 0.68);
  centerBoss.position.z = -0.185;
  spinner.add(centerBoss);

  // Twin Victorian scrolled bow wings (left & right loops)
  for (const side of [-1, 1]) {
    const outerLoop = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.0155, 10, 26), brassMat);
    outerLoop.position.set(side * 0.096, 0, -0.185);
    outerLoop.scale.set(1.06, 0.86, 0.72);
    outerLoop.castShadow = true;
    spinner.add(outerLoop);

    const innerScroll = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.0085, 8, 18), patinaMat);
    innerScroll.position.set(side * 0.092, 0.004, -0.185);
    innerScroll.scale.set(1.0, 0.82, 0.70);
    spinner.add(innerScroll);

    // Tiny decorative side knob
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), brassMat);
    finial.position.set(side * 0.188, 0, -0.185);
    spinner.add(finial);
  }

  // Subtle top & bottom ornamental crests on the key bow
  for (const sy of [-1, 1]) {
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), brassMat);
    crest.position.set(0, sy * 0.046, -0.185);
    spinner.add(crest);
  }
  batchNode(spinner);

  let windBurst = 0;

  return {
    group,
    spinner,
    get angle() { return spinner.rotation.z; },
    windBoost() {
      windBurst = 1;
    },
    update(dt = 1 / 60, musicPlaying = false) {
      if (!(dt > 0)) return;
      windBurst *= Math.exp(-dt * 2.4);
      const baseSpeed = musicPlaying ? 0.58 : 0;
      const burstSpeed = windBurst * 5.2;
      spinner.rotation.z += (baseSpeed + burstSpeed) * dt;
    },
  };
}
