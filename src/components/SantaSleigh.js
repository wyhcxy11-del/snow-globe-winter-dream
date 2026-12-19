import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from '../utils.js';

const ORBIT_RADIUS = 1.20;
const BASE_Y = 3.24;
const BOB_AMP = 0.11;
const TRAIL_COUNT = 48;

function batchChildren(parent) {
  parent.updateMatrixWorld(true);
  const byMat = new Map();
  const remove = [];
  for (const child of parent.children) {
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
    parent.remove(child);
    child.geometry.dispose();
  }
  for (const [mat, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = false;
    parent.add(mesh);
    geos.forEach(g => g.dispose());
  }
}

/** Miniature Santa sleigh & two galloping reindeer circling high inside the snow globe with a golden stardust wake. */
export function createSantaSleigh({ mobile = false, seed = 1225 } = {}) {
  const group = new THREE.Group();
  group.name = 'Miniature Santa sleigh and reindeer';
  const rng = random(seed);
  const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const crimsonMat = new THREE.MeshPhysicalMaterial({
    color: '#a31624', roughness: 0.30, metalness: 0.14, clearcoat: 0.55, clearcoatRoughness: 0.18,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d7ad5c', metalness: 0.86, roughness: 0.24 });
  const furMat = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.88 });
  const sackMat = new THREE.MeshStandardMaterial({ color: '#70492c', roughness: 0.90 });
  const deerMat = new THREE.MeshStandardMaterial({ color: '#7c5335', roughness: 0.82 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: '#bfa174', roughness: 0.52, metalness: 0.28 });
  const greenGiftMat = new THREE.MeshStandardMaterial({ color: '#245238', roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f0c8a8', roughness: 0.75 });
  const rudolphNoseMat = new THREE.MeshStandardMaterial({
    color: '#ff4242', emissive: '#ff2e2e', emissiveIntensity: 3.4, roughness: 0.2,
  });

  // Rig moves along the upper-dome circular flight path, facing +Z locally
  const rig = new THREE.Group();
  rig.name = 'Flying sleigh rig';
  rig.scale.setScalar(1.22);
  group.add(rig);

  // 1. Ornate Sleigh + Santa + Gift Sack (at z = -0.11)
  const sleigh = new THREE.Group();
  sleigh.position.set(0, 0, -0.11);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.038, 0.112), crimsonMat);
  body.position.set(0, 0.032, 0);
  sleigh.add(body);

  // Curved high back & scrolled dashboard
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.044, 0.014), crimsonMat);
  backrest.position.set(0, 0.056, -0.052);
  backrest.rotation.x = -0.22;
  sleigh.add(backrest);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.032, 0.012), crimsonMat);
  dash.position.set(0, 0.050, 0.054);
  dash.rotation.x = 0.28;
  sleigh.add(dash);

  // Twin swept golden-brass runners + struts
  for (const side of [-1, 1]) {
    const runnerPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.032, 0.008, -0.066),
      new THREE.Vector3(side * 0.032, 0.004, 0.045),
      new THREE.Vector3(side * 0.032, 0.016, 0.072),
      new THREE.Vector3(side * 0.032, 0.036, 0.078),
      new THREE.Vector3(side * 0.032, 0.042, 0.064),
    ]);
    sleigh.add(new THREE.Mesh(new THREE.TubeGeometry(runnerPath, 16, 0.0036, 5, false), brassMat));

    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.114), brassMat);
    sideTrim.position.set(side * 0.035, 0.050, 0);
    sleigh.add(sideTrim);

    for (const sz of [-0.035, 0.032]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.022, 5), brassMat);
      strut.position.set(side * 0.031, 0.016, sz);
      sleigh.add(strut);
    }
  }

  // Gift sack & tiny festive parcel in the rear
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.030, 10, 7), sackMat);
  sack.scale.set(1.0, 0.92, 1.12);
  sack.position.set(-0.005, 0.060, -0.025);
  sleigh.add(sack);
  const miniGift = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.018, 0.020), greenGiftMat);
  miniGift.position.set(0.014, 0.065, -0.022);
  miniGift.rotation.y = 0.4;
  sleigh.add(miniGift);

  // Sculpted miniature Santa seated at front of sleigh
  const santaTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.038, 10), crimsonMat);
  santaTorso.position.set(0, 0.064, 0.016);
  sleigh.add(santaTorso);
  const santaCollar = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 5, 10), furMat);
  santaCollar.rotation.x = Math.PI / 2;
  santaCollar.position.set(0, 0.082, 0.016);
  sleigh.add(santaCollar);
  const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.013, 9, 7), skinMat);
  santaHead.position.set(0, 0.093, 0.017);
  sleigh.add(santaHead);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.018, 7), furMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.082, 0.026);
  sleigh.add(beard);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.0135, 0.026, 8), crimsonMat);
  hatCone.position.set(0, 0.110, 0.012);
  hatCone.rotation.x = -0.28;
  sleigh.add(hatCone);
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 5), furMat);
  hatPom.position.set(0, 0.121, 0.005);
  sleigh.add(hatPom);

  batchChildren(sleigh);
  rig.add(sleigh);

  // 2. Two Galloping Reindeer ahead of sleigh (lead deer has Rudolph's glowing red nose!)
  const legPairs = [];
  function createReindeer(zPos, isLead) {
    const deer = new THREE.Group();
    deer.position.set(0, 0.036, zPos);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.062, 10), deerMat);
    torso.rotation.x = Math.PI / 2;
    deer.add(torso);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), deerMat);
    chest.position.set(0, 0.002, 0.030);
    deer.add(chest);
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 8, 6), deerMat);
    rump.position.set(0, 0.001, -0.029);
    deer.add(rump);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.012, 0.032, 8), deerMat);
    neck.position.set(0, 0.019, 0.038);
    neck.rotation.x = 0.45;
    deer.add(neck);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0032, 5, 10), crimsonMat);
    collar.position.set(0, 0.014, 0.035);
    collar.rotation.x = Math.PI / 2 - 0.45;
    deer.add(collar);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), deerMat);
    head.scale.set(0.85, 0.9, 1.45);
    head.position.set(0, 0.036, 0.050);
    deer.add(head);

    if (isLead) {
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 7, 6), rudolphNoseMat);
      nose.position.set(0, 0.035, 0.066);
      deer.add(nose);
    }

    // Delicate branching antlers
    for (const side of [-1, 1]) {
      const mainAntler = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0020, 0.028, 5), antlerMat);
      mainAntler.position.set(side * 0.008, 0.054, 0.044);
      mainAntler.rotation.set(-0.35, 0, -side * 0.36);
      deer.add(mainAntler);
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.0010, 0.0014, 0.014, 4), antlerMat);
      tine.position.set(side * 0.013, 0.058, 0.048);
      tine.rotation.set(0.35, 0, -side * 0.20);
      deer.add(tine);
    }

    batchChildren(deer);

    // Articulated front & rear leg pairs animate in a lively gallop
    const legGeo = new THREE.CylinderGeometry(0.0030, 0.0022, 0.036, 5);
    legGeo.translate(0, -0.018, 0);
    const frontLegs = new THREE.Group();
    frontLegs.position.set(0, -0.002, 0.022);
    const rearLegs = new THREE.Group();
    rearLegs.position.set(0, -0.002, -0.022);
    for (const side of [-1, 1]) {
      const fl = new THREE.Mesh(legGeo, deerMat);
      fl.position.x = side * 0.0085;
      frontLegs.add(fl);
      const rl = new THREE.Mesh(legGeo, deerMat);
      rl.position.x = side * 0.0085;
      rearLegs.add(rl);
    }
    deer.add(frontLegs, rearLegs);
    legPairs.push({ frontLegs, rearLegs, phase: isLead ? 0 : 1.7 });
    rig.add(deer);
  }

  createReindeer(0.055, false);
  createReindeer(0.165, true);

  // Delicate curved gilt reins connecting Santa to both reindeer
  for (const side of [-1, 1]) {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.018, 0.068, -0.075),
      new THREE.Vector3(side * 0.016, 0.052, 0.005),
      new THREE.Vector3(side * 0.012, 0.056, 0.090),
      new THREE.Vector3(side * 0.010, 0.058, 0.200),
    ]);
    rig.add(new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 14, 0.0013, 4, false), brassMat));
  }

  // 3. Shimmering Golden Stardust Wake trailing behind the sleigh
  const trailCount = mobile ? 32 : TRAIL_COUNT;
  const trailPos = new Float32Array(trailCount * 3);
  const trailSize = new Float32Array(trailCount);
  const trailLife = new Float32Array(trailCount);
  const trailAge = new Float32Array(trailCount);
  const trailDur = new Float32Array(trailCount);
  const trailVel = new Float32Array(trailCount * 3);

  function getOrbitPos(angle, target = new THREE.Vector3()) {
    const r = ORBIT_RADIUS + Math.sin(angle * 2) * 0.045;
    const y = BASE_Y + Math.sin(angle * 2 + 0.6) * BOB_AMP;
    return target.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  let angle = -0.9; // Starts gracefully in the upper front-right quadrant
  const curPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const rightAxis = new THREE.Vector3();
  const orthoUp = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();
  const wakeOrigin = new THREE.Vector3();

  function placeRig(a) {
    getOrbitPos(a, curPos);
    getOrbitPos(a + 0.04, nextPos);
    forward.subVectors(nextPos, curPos).normalize();
    rightAxis.crossVectors(upAxis, forward).normalize();
    orthoUp.crossVectors(forward, rightAxis).normalize();
    basisMat.makeBasis(rightAxis, orthoUp, forward);
    rig.position.copy(curPos);
    rig.quaternion.setFromRotationMatrix(basisMat);
    // Subtle graceful banking inward along the circular orbit
    rig.rotateZ(0.11);
  }
  placeRig(angle);

  function spawnTrail(i, prewarm = false) {
    trailDur[i] = 1.6 + rng() * 1.1;
    trailAge[i] = prewarm ? rng() * trailDur[i] : 0;
    const sampleAngle = prewarm ? angle - trailAge[i] * 0.26 : angle;
    getOrbitPos(sampleAngle, wakeOrigin);
    const k = i * 3;
    trailPos[k] = wakeOrigin.x + (rng() - 0.5) * 0.07;
    trailPos[k + 1] = wakeOrigin.y + (rng() - 0.5) * 0.05;
    trailPos[k + 2] = wakeOrigin.z + (rng() - 0.5) * 0.07;
    trailVel[k] = (rng() - 0.5) * 0.025;
    trailVel[k + 1] = -0.028 - rng() * 0.025;
    trailVel[k + 2] = (rng() - 0.5) * 0.025;
    trailSize[i] = 0.014 + rng() * 0.018;
    trailLife[i] = 1 - trailAge[i] / trailDur[i];
  }
  for (let i = 0; i < trailCount; i++) spawnTrail(i, true);

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSize, 1));
  trailGeo.setAttribute('aLife', new THREE.BufferAttribute(trailLife, 1).setUsage(THREE.DynamicDrawUsage));

  const trailUniforms = { uHeight: { value: 810 } };
  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: trailUniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight;
      attribute float aSize, aLife;
      varying float vLife;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = aSize * (0.4 + 0.7 * aLife) * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z);
        gl_PointSize = clamp(px, 2.0, 26.0);
        vLife = aLife;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float core = exp(-r2 * 16.0);
        float halo = exp(-r2 * 4.5) * 0.35;
        float alpha = (core + halo) * smoothstep(0.0, 0.25, vLife) * vLife * 0.78;
        vec3 col = mix(vec3(1.55, 0.96, 0.38), vec3(1.90, 1.62, 1.08), core);
        gl_FragColor = vec4(col * alpha, 0.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.name = 'Santa sleigh golden stardust trail';
  trailPoints.renderOrder = 6;
  trailPoints.frustumCulled = false;
  const viewport = new THREE.Vector2();
  trailPoints.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    trailUniforms.uHeight.value = Math.max(1, viewport.y);
  };
  group.add(trailPoints);

  return {
    group,
    rig,
    getOrbitPosition: getOrbitPos,
    update(time, dt = 1 / 60) {
      if (!(dt > 0)) return;
      const rate = reducedMotion.matches ? 0.08 : 0.26;
      angle += dt * rate;
      placeRig(angle);

      // Lively synchronized reindeer gallop
      const gallopSpeed = reducedMotion.matches ? 2.5 : 7.8;
      for (const lp of legPairs) {
        const g = Math.sin(time * gallopSpeed + lp.phase);
        lp.frontLegs.rotation.x = 0.52 * g - 0.12;
        lp.rearLegs.rotation.x = -0.52 * g + 0.12;
      }

      for (let i = 0; i < trailCount; i++) {
        trailAge[i] += dt;
        if (trailAge[i] >= trailDur[i]) {
          spawnTrail(i, false);
        } else {
          const k = i * 3;
          trailPos[k] += trailVel[k] * dt;
          trailPos[k + 1] += trailVel[k + 1] * dt;
          trailPos[k + 2] += trailVel[k + 2] * dt;
          trailLife[i] = Math.max(0, 1 - trailAge[i] / trailDur[i]);
        }
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.aLife.needsUpdate = true;
    },
  };
}
