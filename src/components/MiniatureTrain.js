import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random, snowMaterial } from '../utils.js';
import { terrainHeight } from './Terrain.js';

function batchStaticMeshes(parent, skipSet) {
  parent.updateMatrixWorld(true);
  const groups = new Map();
  const toRemove = [];
  for (const child of parent.children) {
    if (!child.isMesh || skipSet.has(child)) continue;
    let geo = child.geometry.clone();
    if (geo.index) {
      const old = geo;
      geo = geo.toNonIndexed();
      old.dispose();
    }
    child.updateMatrix();
    geo.applyMatrix4(child.matrix);
    if (!groups.has(child.material)) groups.set(child.material, { geos: [], castShadow: false });
    const entry = groups.get(child.material);
    entry.geos.push(geo);
    entry.castShadow ||= child.castShadow;
    toRemove.push(child);
  }
  for (const child of toRemove) {
    parent.remove(child);
    child.geometry.dispose();
  }
  for (const [mat, { geos }] of groups) {
    const merged = mergeGeometries(geos, false);
    const mesh = new THREE.Mesh(merged, mat);
    // Moving cars use a gliding soft contact shadow instead of baking into the static shadow map.
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    geos.forEach(g => g.dispose());
  }
}

function makeContactShadow(width, length) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){
      vec2 p = vUv * 2.0 - 1.0;
      float r2 = dot(p, p);
      float a = exp(-r2 * 2.8) * (1.0 - smoothstep(0.55, 1.0, r2)) * 0.42;
      if (a < 0.004) discard;
      gl_FragColor = vec4(0.05, 0.09, 0.16, a);
    }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.006;
  mesh.renderOrder = 2;
  return mesh;
}

const TRACK_CONTROLS = [
  [0.06, 1.485],
  [0.78, 1.31],
  [1.355, 0.835],
  [1.575, 0.055],
  [1.275, -0.92],
  [0.0, -1.485],
  [-1.255, -0.86],
  [-1.505, 0.14],
  [-1.08, 1.075],
  [-0.50, 1.425],
];

const GAUGE = 0.054;
const HALF_GAUGE = GAUGE * 0.5;
const SLEEPER_COUNT = 96;

function buildTrackCurve() {
  const points = TRACK_CONTROLS.map(([x, z]) => {
    const h = terrainHeight(x, z);
    const y = Math.max(h + 0.016, 0.888);
    return new THREE.Vector3(x, y, z);
  });
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal', 0.5);
  curve.arcLengthDivisions = 400;
  return curve;
}

function buildOffsetRail(curve, lateralOffset, radius) {
  const samples = 180;
  const up = new THREE.Vector3(0, 1, 0);
  const pts = [];
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(up, tan).normalize();
    pts.push(p.clone().addScaledVector(right, lateralOffset).add(new THREE.Vector3(0, 0.010, 0)));
  }
  const railCurve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(railCurve, 220, radius, 6, true);
}

function createLocoSteam(seed = 881) {
  const count = 20;
  const rng = random(seed);
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const lives = new Float32Array(count);
  const ages = new Float32Array(count);
  const durations = new Float32Array(count);
  const phases = new Float32Array(count);

  const originY = 0.168;
  const originZ = 0.072;

  function respawn(i, prewarm = false) {
    durations[i] = 1.4 + rng() * 0.8;
    ages[i] = prewarm ? rng() * durations[i] : 0;
    phases[i] = rng() * Math.PI * 2;
    stepPuff(i, 0, 1);
  }

  function stepPuff(i, time, runFactor) {
    const t = THREE.MathUtils.clamp(ages[i] / durations[i], 0, 1);
    const k = i * 3;
    const driftBack = (0.04 + 0.17 * runFactor) * Math.pow(t, 1.05);
    const rise = (0.14 + 0.14 * runFactor) * Math.pow(t, 0.82);
    positions[k] = Math.sin(time * 2.1 + phases[i] + t * 4) * (0.008 + 0.025 * t);
    positions[k + 1] = originY + rise;
    positions[k + 2] = originZ - driftBack;
    sizes[i] = 0.018 + 0.056 * Math.pow(t, 0.72);
    lives[i] = t;
  }

  for (let i = 0; i < count; i++) respawn(i, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aLife', new THREE.BufferAttribute(lives, 1).setUsage(THREE.DynamicDrawUsage));

  const uniforms = { uHeight: { value: 810 }, uRun: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight;
      attribute float aSize, aLife;
      varying float vLife;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z), 2.5, 42.0);
        vLife = aLife;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRun;
      varying float vLife;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float body = exp(-r2 * 3.4) * (1.0 - smoothstep(0.5, 1.0, r2));
        float fade = smoothstep(0.0, 0.16, vLife) * (1.0 - smoothstep(0.28, 1.0, vLife));
        float alpha = body * fade * (0.14 + 0.16 * uRun);
        if (alpha < 0.004) discard;
        vec3 col = mix(vec3(0.95, 0.88, 0.80), vec3(0.68, 0.78, 0.90), smoothstep(0.0, 0.6, vLife));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Locomotive chimney steam';
  points.renderOrder = 5;
  points.frustumCulled = false;

  const viewport = new THREE.Vector2();
  points.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    uniforms.uHeight.value = Math.max(1, viewport.y);
  };

  return {
    points,
    puffBurst() {
      for (let i = 0; i < count; i++) ages[i] *= 0.4;
    },
    update(time, dt, runFactor) {
      uniforms.uRun.value = runFactor;
      if (!(dt > 0)) return;
      const rate = 0.55 + 0.75 * runFactor;
      for (let i = 0; i < count; i++) {
        ages[i] += dt * rate;
        if (ages[i] >= durations[i]) respawn(i, false);
        else stepPuff(i, time, runFactor);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aSize.needsUpdate = true;
      geometry.attributes.aLife.needsUpdate = true;
    },
  };
}

/** Procedural 3-car vintage Christmas steam express on a curved snow-rim track inside the glass dome. */
export function createMiniatureTrain({ mobile = false, seed = 2025 } = {}) {
  const group = new THREE.Group();
  group.name = 'Miniature Christmas Express';
  const rng = random(seed);
  const trackCurve = buildTrackCurve();
  const trackLength = trackCurve.getLength();
  const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // Materials matching the heirloom walnut/brass/enamel aesthetic of the snow globe
  const steelMat = new THREE.MeshStandardMaterial({ color: '#7a7772', metalness: 0.78, roughness: 0.34 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#4c3525', roughness: 0.92 });
  const snowMat = snowMaterial();
  const oxbloodMat = new THREE.MeshPhysicalMaterial({
    color: '#8f1924', metalness: 0.18, roughness: 0.28, clearcoat: 0.62, clearcoatRoughness: 0.16,
  });
  const forestMat = new THREE.MeshPhysicalMaterial({
    color: '#1e4230', metalness: 0.14, roughness: 0.34, clearcoat: 0.42, clearcoatRoughness: 0.22,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#e5d8bd', roughness: 0.62 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#242325', metalness: 0.62, roughness: 0.48 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#cfa352', metalness: 0.86, roughness: 0.24 });
  const coalMat = new THREE.MeshStandardMaterial({ color: '#1b1a1d', roughness: 0.78, metalness: 0.15 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#234028', roughness: 0.92 });
  const windowGlow = new THREE.MeshStandardMaterial({
    color: '#9e6828', emissive: '#ffad4d', emissiveIntensity: 2.15, roughness: 0.30,
  });
  const headlampGlow = new THREE.MeshStandardMaterial({
    color: '#ffe5a6', emissive: '#ffd07a', emissiveIntensity: 3.4, roughness: 0.15,
  });

  // 1. Continuous twin curved rails
  const leftRail = new THREE.Mesh(buildOffsetRail(trackCurve, -HALF_GAUGE, 0.0040), steelMat);
  const rightRail = new THREE.Mesh(buildOffsetRail(trackCurve, HALF_GAUGE, 0.0040), steelMat);
  leftRail.name = 'Inner steel rail';
  rightRail.name = 'Outer steel rail';
  leftRail.receiveShadow = rightRail.receiveShadow = true;
  group.add(leftRail, rightRail);

  // 2. Instanced oak sleepers + grounding timber trestle bents along the rim
  const sleeperGeo = new RoundedBoxGeometry(0.092, 0.009, 0.017, 1, 0.002);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, SLEEPER_COUNT);
  sleepers.name = 'Weathered oak railway sleepers';
  sleepers.castShadow = sleepers.receiveShadow = true;

  const up = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();
  const postMatrices = [];
  const snowMatrices = [];
  const lookMat = new THREE.Matrix4();

  for (let i = 0; i < SLEEPER_COUNT; i++) {
    const t = i / SLEEPER_COUNT;
    const p = trackCurve.getPointAt(t);
    const tan = trackCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(up, tan).normalize();
    const normal = new THREE.Vector3().crossVectors(tan, right).normalize();
    lookMat.makeBasis(right, normal, tan);
    dummy.position.set(p.x, p.y + 0.004, p.z);
    dummy.quaternion.setFromRotationMatrix(lookMat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);

    // Grounding timber trestle posts only where the track genuinely bridges above a snow dip
    const groundY = terrainHeight(p.x, p.z);
    if (i % 4 === 0 && p.y - groundY > 0.048) {
      const bottomY = Math.min(groundY - 0.015, 0.74);
      const height = Math.max(0.04, p.y - bottomY);
      for (const side of [-0.032, 0.032]) {
        const px = p.x + right.x * side;
        const pz = p.z + right.z * side;
        dummy.position.set(px, bottomY + height * 0.5, pz);
        dummy.quaternion.identity();
        dummy.scale.set(0.010, height, 0.010);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());
      }
    }

    // Occasional soft snow tufts perched on sleeper outer tips
    if (rng() < 0.42) {
      const side = rng() < 0.5 ? -1 : 1;
      dummy.position.set(p.x + right.x * side * 0.039, p.y + 0.009, p.z + right.z * side * 0.039);
      dummy.quaternion.setFromAxisAngle(up, rng() * Math.PI * 2);
      dummy.scale.set(0.012 + rng() * 0.007, 0.005 + rng() * 0.003, 0.010 + rng() * 0.006);
      dummy.updateMatrix();
      snowMatrices.push(dummy.matrix.clone());
    }
  }
  sleepers.instanceMatrix.needsUpdate = true;
  group.add(sleepers);

  if (postMatrices.length) {
    const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.58, 1, 6), sleeperMat, postMatrices.length);
    postMesh.name = 'Snow-rim timber trestle posts';
    postMatrices.forEach((m, i) => postMesh.setMatrixAt(i, m));
    postMesh.instanceMatrix.needsUpdate = true;
    postMesh.castShadow = postMesh.receiveShadow = true;
    group.add(postMesh);
  }
  if (snowMatrices.length) {
    const sleeperSnow = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), snowMat, snowMatrices.length);
    sleeperSnow.name = 'Snow tufts on railway ties';
    snowMatrices.forEach((m, i) => sleeperSnow.setMatrixAt(i, m));
    sleeperSnow.instanceMatrix.needsUpdate = true;
    group.add(sleeperSnow);
  }

  // Helper to build merged miniature wheel pairs (2 draw calls per pair instead of 5)
  const spinningWheels = [];
  const wheelTireGeo = new THREE.CylinderGeometry(1, 1, 1, 14).toNonIndexed();
  wheelTireGeo.rotateZ(Math.PI / 2);
  const wheelHubGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.15, 8).toNonIndexed();
  wheelHubGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.0032, 0.0032, GAUGE + 0.014, 6).toNonIndexed();
  axleGeo.rotateZ(Math.PI / 2);

  function addWheelPair(parent, zPos, radius) {
    const axleGroup = new THREE.Group();
    axleGroup.position.set(0, radius + 0.012, zPos);
    const ironParts = [axleGeo.clone()];
    const brassParts = [];
    for (const side of [-1, 1]) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(side * (HALF_GAUGE + 0.002), 0, 0),
        new THREE.Quaternion(),
        new THREE.Vector3(0.007, radius, radius),
      );
      const t = wheelTireGeo.clone().applyMatrix4(m);
      ironParts.push(t);
      const h = wheelHubGeo.clone().applyMatrix4(m);
      brassParts.push(h);
    }
    axleGroup.add(new THREE.Mesh(mergeGeometries(ironParts, false), ironMat));
    axleGroup.add(new THREE.Mesh(mergeGeometries(brassParts, false), brassMat));
    ironParts.forEach(g => g.dispose());
    brassParts.forEach(g => g.dispose());
    parent.add(axleGroup);
    spinningWheels.push({ mesh: axleGroup, radius });
  }

  // 3. Car 1: Vintage Steam Locomotive
  const loco = new THREE.Group();
  loco.name = 'Vintage steam locomotive';
  loco.userData.interactive = 'train';

  const chassis = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.018, 0.215, 1, 0.004), ironMat);
  chassis.position.set(0, 0.036, 0.005);
  chassis.castShadow = true;
  loco.add(chassis);

  // Sculpted front cowcatcher (pilot)
  const pilot = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.044, 4), ironMat);
  pilot.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  pilot.scale.set(1.05, 1, 0.42);
  pilot.position.set(0, 0.026, 0.125);
  loco.add(pilot);

  for (const sx of [-0.022, 0.022]) {
    const buffer = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0045, 0.014, 8), brassMat);
    buffer.rotation.x = Math.PI / 2;
    buffer.position.set(sx, 0.037, 0.118);
    loco.add(buffer);
  }

  // Deep oxblood boiler + black smokebox + brass bands
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.116, 16), oxbloodMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.078, 0.024);
  boiler.castShadow = true;
  loco.add(boiler);

  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.0345, 0.0345, 0.036, 16), ironMat);
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 0.078, 0.088);
  smokebox.castShadow = true;
  loco.add(smokebox);

  const smokeDoor = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), ironMat);
  smokeDoor.scale.z = 0.28;
  smokeDoor.position.set(0, 0.078, 0.106);
  loco.add(smokeDoor);

  for (const bz of [-0.012, 0.028, 0.068]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.0338, 0.0022, 6, 18), brassMat);
    band.position.set(0, 0.078, bz);
    loco.add(band);
  }

  // Flared brass-rimmed smokestack + steam dome + bell
  const stackBase = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.044, 12), ironMat);
  stackBase.position.set(0, 0.124, 0.078);
  loco.add(stackBase);

  const stackFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0095, 0.022, 12), ironMat);
  stackFlare.position.set(0, 0.150, 0.078);
  loco.add(stackFlare);

  const stackRim = new THREE.Mesh(new THREE.TorusGeometry(0.0162, 0.0026, 6, 14), brassMat);
  stackRim.rotation.x = Math.PI / 2;
  stackRim.position.set(0, 0.161, 0.078);
  loco.add(stackRim);

  const steamDome = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.024, 12), brassMat);
  steamDome.position.set(0, 0.114, 0.028);
  loco.add(steamDome);
  const domeCap = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), brassMat);
  domeCap.position.set(0, 0.126, 0.028);
  loco.add(domeCap);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.012, 10), brassMat);
  bell.position.set(0, 0.120, 0.055);
  loco.add(bell);

  // Brass headlamp + warm beam light illuminating track ahead
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.015, 10), brassMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 0.106, 0.108);
  loco.add(lampHousing);

  const lampLens = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 10, 8), headlampGlow);
  lampLens.scale.z = 0.45;
  lampLens.position.set(0, 0.106, 0.115);
  loco.add(lampLens);

  const headlampLight = new THREE.PointLight('#ffc168', mobile ? 0.34 : 0.44, 0.92, 2);
  headlampLight.name = 'Locomotive warm headlamp';
  headlampLight.position.set(0, 0.095, 0.19);
  loco.add(headlampLight);

  // Engineer's cab with warm glowing side windows & snow-dusted roof
  const cab = new THREE.Mesh(new RoundedBoxGeometry(0.078, 0.086, 0.072, 1, 0.005), oxbloodMat);
  cab.position.set(0, 0.086, -0.068);
  cab.castShadow = true;
  loco.add(cab);

  const cabWindowSide = new THREE.Mesh(new THREE.BoxGeometry(0.081, 0.032, 0.038), windowGlow);
  cabWindowSide.position.set(0, 0.098, -0.068);
  loco.add(cabWindowSide);

  const cabRoof = new THREE.Mesh(new RoundedBoxGeometry(0.092, 0.011, 0.092, 1, 0.004), ironMat);
  cabRoof.position.set(0, 0.133, -0.066);
  loco.add(cabRoof);

  const cabSnow = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), snowMat);
  cabSnow.scale.set(0.044, 0.009, 0.044);
  cabSnow.position.set(0, 0.141, -0.066);
  loco.add(cabSnow);

  addWheelPair(loco, -0.062, 0.019);
  addWheelPair(loco, -0.008, 0.019);
  addWheelPair(loco, 0.066, 0.0135);

  const steam = createLocoSteam(seed + 17);
  loco.add(steam.points);
  group.add(loco);

  // 4. Car 2: Forest-Green Coal Tender
  const tender = new THREE.Group();
  tender.name = 'Vintage coal tender';
  const tenderFrame = new THREE.Mesh(new RoundedBoxGeometry(0.066, 0.015, 0.132, 1, 0.003), ironMat);
  tenderFrame.position.set(0, 0.033, 0);
  tender.add(tenderFrame);

  const tenderBody = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.048, 0.122, 1, 0.005), forestMat);
  tenderBody.position.set(0, 0.062, 0);
  tenderBody.castShadow = true;
  tender.add(tenderBody);

  const tenderTrim = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.007, 0.126, 1, 0.002), brassMat);
  tenderTrim.position.set(0, 0.087, 0);
  tender.add(tenderTrim);

  // Sculpted coal mound + tiny frost dusting
  for (let i = 0; i < 9; i++) {
    const coal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014 + rng() * 0.009, 0), coalMat);
    coal.position.set((rng() - 0.5) * 0.034, 0.086 + rng() * 0.015, (rng() - 0.5) * 0.076);
    coal.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    tender.add(coal);
  }
  const coalSnow = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), snowMat);
  coalSnow.scale.set(0.020, 0.006, 0.030);
  coalSnow.position.set(0.006, 0.102, -0.012);
  tender.add(coalSnow);

  addWheelPair(tender, -0.036, 0.0135);
  addWheelPair(tender, 0.036, 0.0135);
  group.add(tender);

  // 5. Car 3: Festive Illuminated Passenger & Gift Coach
  const coach = new THREE.Group();
  coach.name = 'Festive illuminated Christmas coach';
  const coachFrame = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.015, 0.184, 1, 0.003), ironMat);
  coachFrame.position.set(0, 0.033, 0);
  coach.add(coachFrame);

  const coachLower = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.038, 0.156, 1, 0.004), oxbloodMat);
  coachLower.position.set(0, 0.056, 0.006);
  coachLower.castShadow = true;
  coach.add(coachLower);

  const coachUpper = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.038, 0.154, 1, 0.004), creamMat);
  coachUpper.position.set(0, 0.090, 0.006);
  coach.add(coachUpper);

  // 3 warm-glowing arched/paned windows along both sides
  for (const wz of [-0.042, 0.006, 0.054]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.077, 0.024, 0.030), windowGlow);
    pane.position.set(0, 0.091, wz);
    coach.add(pane);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.079, 0.004, 0.034), brassMat);
    sill.position.set(0, 0.077, wz);
    coach.add(sill);
  }

  // Curved clerestory roof + snow pillow + miniature roof gifts
  const roofMain = new THREE.Mesh(new RoundedBoxGeometry(0.088, 0.012, 0.186, 1, 0.005), ironMat);
  roofMain.position.set(0, 0.114, 0.002);
  coach.add(roofMain);

  const roofClerestory = new THREE.Mesh(new RoundedBoxGeometry(0.050, 0.012, 0.146, 1, 0.004), oxbloodMat);
  roofClerestory.position.set(0, 0.124, 0.004);
  coach.add(roofClerestory);

  const roofSnow = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), snowMat);
  roofSnow.scale.set(0.036, 0.007, 0.066);
  roofSnow.position.set(0, 0.131, 0.006);
  coach.add(roofSnow);

  // Tiny festive wreath on the rear end of the coach
  const rearWreath = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0045, 6, 14), pineMat);
  rearWreath.position.set(0, 0.076, -0.074);
  coach.add(rearWreath);
  const wreathBow = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), oxbloodMat);
  wreathBow.position.set(0, 0.090, -0.076);
  coach.add(wreathBow);

  // Tiny roof parcel tied with gold ribbon
  const parcel = new THREE.Mesh(new RoundedBoxGeometry(0.028, 0.022, 0.028, 1, 0.003), forestMat);
  parcel.position.set(0, 0.140, -0.028);
  parcel.rotation.y = 0.25;
  coach.add(parcel);
  const parcelBand = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.024, 0.005), brassMat);
  parcelBand.position.copy(parcel.position);
  parcelBand.rotation.copy(parcel.rotation);
  coach.add(parcelBand);

  addWheelPair(coach, -0.054, 0.0135);
  addWheelPair(coach, 0.056, 0.0135);
  const keepDynamic = new Set();
  batchStaticMeshes(loco, keepDynamic);
  batchStaticMeshes(tender, keepDynamic);
  batchStaticMeshes(coach, keepDynamic);
  loco.add(makeContactShadow(0.115, 0.25));
  tender.add(makeContactShadow(0.105, 0.16));
  coach.add(makeContactShadow(0.108, 0.21));
  wheelTireGeo.dispose();
  wheelHubGeo.dispose();
  axleGeo.dispose();
  group.add(coach);

  // Place each car independently along the spline arc length
  const cars = [
    { mesh: loco, lag: 0 },
    { mesh: tender, lag: 0.195 },
    { mesh: coach, lag: 0.370 },
  ];
  const carBasis = new THREE.Matrix4();
  const carPos = new THREE.Vector3();
  const carTan = new THREE.Vector3();
  const carRight = new THREE.Vector3();
  const carNormal = new THREE.Vector3();

  // Start the train gracefully on the front-left promenade where the viewer immediately sees it!
  let progress = 0.87;
  let running = true;
  let speedFactor = 1;

  function placeCars(arcU) {
    for (const car of cars) {
      let u = (arcU - car.lag / trackLength) % 1;
      if (u < 0) u += 1;
      trackCurve.getPointAt(u, carPos);
      trackCurve.getTangentAt(u, carTan).normalize();
      carRight.crossVectors(up, carTan).normalize();
      carNormal.crossVectors(carTan, carRight).normalize();
      carBasis.makeBasis(carRight, carNormal, carTan);
      car.mesh.position.copy(carPos);
      car.mesh.quaternion.setFromRotationMatrix(carBasis);
    }
  }
  placeCars(progress);

  // Measure track bounds for diagnostics & automated tests
  let maxRadius = 0;
  for (let i = 0; i < 200; i++) {
    const p = trackCurve.getPointAt(i / 200);
    maxRadius = Math.max(maxRadius, Math.hypot(p.x, p.z));
  }

  return {
    group,
    loco,
    trackCurve,
    trackLength,
    maxRadius,
    get running() { return running; },
    setRunning(next) {
      running = Boolean(next);
      if (running) steam.puffBurst();
    },
    toggleRunning() {
      running = !running;
      if (running) steam.puffBurst();
      return running;
    },
    activate() {
      return this.toggleRunning();
    },
    getLocoPosition(target = new THREE.Vector3()) {
      return target.copy(loco.position);
    },
    update(time, dt = 1 / 60) {
      if (!(dt > 0)) return;
      const targetSpeed = running ? (reducedMotion.matches ? 0.35 : 1) : 0;
      speedFactor = THREE.MathUtils.damp(speedFactor, targetSpeed, 2.8, dt);
      const linearDist = dt * 0.215 * speedFactor;
      progress = (progress + linearDist / trackLength) % 1;
      placeCars(progress);
      for (const w of spinningWheels) {
        w.mesh.rotation.x += linearDist / w.radius;
      }
      const lampFlicker = 0.96 + 0.04 * Math.sin(time * 5.2);
      headlampLight.intensity = (mobile ? 0.34 : 0.44) * lampFlicker;
      steam.update(time, dt, speedFactor);
    },
  };
}
