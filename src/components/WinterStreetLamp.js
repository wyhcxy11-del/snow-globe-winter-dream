import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snowMaterial } from '../utils.js';
import { winterGroundHeight } from './WinterGround.js';

function batchStatic(root, skipSet) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  const remove = [];
  for (const child of root.children) {
    if (!child.isMesh || skipSet.has(child)) continue;
    let geo = child.geometry.clone();
    if (geo.index) {
      const old = geo;
      geo = geo.toNonIndexed();
      old.dispose();
    }
    child.updateMatrix();
    geo.applyMatrix4(child.matrix);
    if (!byMat.has(child.material)) byMat.set(child.material, { geos: [], cast: false });
    const entry = byMat.get(child.material);
    entry.geos.push(geo);
    entry.cast ||= child.castShadow;
    remove.push(child);
  }
  for (const child of remove) {
    root.remove(child);
    child.geometry.dispose();
  }
  for (const [mat, { geos, cast }] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
    geos.forEach(g => g.dispose());
  }
}

export const STREET_LAMP_MODES = ['warm', 'hearth', 'moonlit', 'off'];
export const STREET_LAMP_LABELS = {
  warm: '暖琥珀',
  hearth: '壁炉炽焰',
  moonlit: '月白冰蓝',
  off: '静夜熄灯',
};

const LAMP_PRESETS = {
  warm: {
    glassColor: new THREE.Color('#9c682b'),
    glassEmissive: new THREE.Color('#ffae52'),
    glassIntensity: 2.35,
    lightColor: new THREE.Color('#ffbb66'),
    lightIntensity: 4.4,
    haloColor: new THREE.Color(1.45, 0.86, 0.34),
    haloGlow: 0.72,
  },
  hearth: {
    glassColor: new THREE.Color('#b66a24'),
    glassEmissive: new THREE.Color('#ff9a3c'),
    glassIntensity: 3.45,
    lightColor: new THREE.Color('#ffa24c'),
    lightIntensity: 6.9,
    haloColor: new THREE.Color(1.72, 0.92, 0.34),
    haloGlow: 1.08,
  },
  moonlit: {
    glassColor: new THREE.Color('#5a86a8'),
    glassEmissive: new THREE.Color('#8cd6ff'),
    glassIntensity: 2.78,
    lightColor: new THREE.Color('#9cd8ff'),
    lightIntensity: 5.3,
    haloColor: new THREE.Color(0.66, 1.18, 1.62),
    haloGlow: 0.88,
  },
  off: {
    glassColor: new THREE.Color('#2d3c4e'),
    glassEmissive: new THREE.Color('#192534'),
    glassIntensity: 0.08,
    lightColor: new THREE.Color('#5c7490'),
    lightIntensity: 0.0,
    haloColor: new THREE.Color(0.25, 0.35, 0.45),
    haloGlow: 0.0,
  },
};

/** Victorian wrought-iron winter street lamp with snow-capped hexagonal lantern, holly wreath, and interactive multi-mode gas flame. */
export function createWinterStreetLamp({ x = 3.35, z = -1.55, mobile = false, contacts = [] } = {}) {
  const group = new THREE.Group();
  group.name = 'Victorian wrought-iron winter street lamp';
  group.userData.interactive = 'street-lamp';

  const groundY = winterGroundHeight(x, z);
  group.position.set(x, groundY - 0.03, z);

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#22262d', metalness: 0.72, roughness: 0.42, envMapIntensity: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c99f54', metalness: 0.86, roughness: 0.28, envMapIntensity: 0.95,
  });
  const snowMat = snowMaterial();
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1f3b26', roughness: 0.92 });
  const redMat = new THREE.MeshPhysicalMaterial({
    color: '#9b1a28', roughness: 0.45, sheen: 0.50, sheenColor: '#cf5e66',
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: '#9c682b', emissive: '#ffae52', emissiveIntensity: 2.35, roughness: 0.28,
  });
  lanternGlassMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLampUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLampUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLampUv;')
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float mantle = exp(-pow((vLampUv.y - 0.52) / 0.26, 2.0));
        totalEmissiveRadiance *= mix(vec3(0.84, 0.58, 0.30), vec3(1.38, 1.24, 0.92), mantle);
      `);
  };
  lanternGlassMat.customProgramCacheKey = () => 'victorian-gas-lamp-pane-v1';

  // 1. Turned Victorian fluted plinth & tapered cast-iron column (LatheGeometry)
  const postProfile = [
    [0.0, 0.0], [0.24, 0.0], [0.23, 0.09], [0.19, 0.14], [0.18, 0.34],
    [0.14, 0.42], [0.12, 0.68], [0.09, 0.78], [0.072, 0.86],
    [0.056, 2.42], [0.088, 2.50], [0.062, 2.58], [0.052, 2.94],
    [0.115, 3.02], [0.135, 3.06], [0.0, 3.06],
  ].map(([rx, ry]) => new THREE.Vector2(rx, ry));
  const post = new THREE.Mesh(new THREE.LatheGeometry(postProfile, 12), ironMat);
  post.castShadow = true;
  group.add(post);

  // Scrolled ladder crossbar & filigree iron S-brackets below the lantern
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 8), ironMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 2.74;
  group.add(crossbar);

  for (const side of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), brassMat);
    knob.position.set(side * 0.35, 2.74, 0);
    group.add(knob);

    const scrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.055, 2.52, 0),
      new THREE.Vector3(side * 0.14, 2.58, 0),
      new THREE.Vector3(side * 0.19, 2.68, 0),
      new THREE.Vector3(side * 0.24, 2.74, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(scrollCurve, 12, 0.010, 5, false), ironMat));
  }

  // Festive snow-dusted evergreen wreath & crimson silk bow tied to the post collar (animated pendulum rig)
  const wreathY = 2.66;
  const wreathRig = new THREE.Group();
  wreathRig.name = 'Victorian street lamp swinging holly wreath';
  wreathRig.position.set(0, wreathY + 0.14, 0.095);
  group.add(wreathRig);

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 6, 20), pineMat);
  wreath.position.set(0, -0.14, 0);
  wreathRig.add(wreath);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), redMat);
    berry.position.set(Math.cos(a) * 0.145, -0.14 + Math.sin(a) * 0.145, 0.033);
    wreathRig.add(berry);
  }
  for (const side of [-1, 1]) {
    const bowLoop = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 5, 10), redMat);
    bowLoop.position.set(side * 0.038, 0, 0.037);
    bowLoop.rotation.z = side * 0.35;
    wreathRig.add(bowLoop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.085, 0.010), redMat);
    tail.position.set(side * 0.025, -0.055, 0.035);
    tail.rotation.z = side * 0.28;
    wreathRig.add(tail);
  }
  batchStatic(wreathRig, new Set());

  // 2. Hexagonal Victorian Lantern Cage + Warm Glowing Frosted Glass + Snow-Capped Pagoda Roof
  const lanternBaseY = 3.06;
  const lanternTopY = 3.58;
  const lowerR = 0.145;
  const upperR = 0.225;

  const glassCone = new THREE.Mesh(new THREE.CylinderGeometry(upperR * 0.91, lowerR * 0.90, lanternTopY - lanternBaseY, 6, 1, false), lanternGlassMat);
  glassCone.position.y = (lanternBaseY + lanternTopY) * 0.5;
  group.add(glassCone);

  // 6 hexagonal wrought-iron ribs + lower & upper collars
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const p0 = new THREE.Vector3(Math.cos(a) * lowerR, lanternBaseY, Math.sin(a) * lowerR);
    const p1 = new THREE.Vector3(Math.cos(a) * upperR, lanternTopY, Math.sin(a) * upperR);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 2, 0.012, 5, false), ironMat);
    rib.castShadow = true;
    group.add(rib);
  }

  const upperRing = new THREE.Mesh(new THREE.CylinderGeometry(upperR + 0.055, upperR + 0.02, 0.045, 6), ironMat);
  upperRing.position.y = lanternTopY + 0.02;
  group.add(upperRing);

  const pagodaRoof = new THREE.Mesh(new THREE.ConeGeometry(upperR + 0.052, 0.24, 6), ironMat);
  pagodaRoof.position.y = lanternTopY + 0.155;
  pagodaRoof.castShadow = true;
  group.add(pagodaRoof);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 8), brassMat);
  spire.position.y = lanternTopY + 0.34;
  group.add(spire);

  // Thick sculpted snow pillow crowning the pagoda lantern roof + snow cushion at post foot
  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(upperR + 0.048, 0.19, 12), snowMat);
  roofSnow.position.y = lanternTopY + 0.185;
  group.add(roofSnow);

  const baseSnow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 7), snowMat);
  baseSnow.scale.set(1.08, 0.28, 1.04);
  baseSnow.position.y = 0.04;
  group.add(baseSnow);

  const keepUnbatched = new Set([glassCone]);
  batchStatic(group, keepUnbatched);

  // Soft gas-lamp glow halo around the lantern panes
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 3.34, 0], 3));
  const haloUniforms = {
    uHeight: { value: 810 },
    uGlow: { value: 0.96 },
    uColor: { value: LAMP_PRESETS.warm.haloColor.clone() },
  };
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: haloUniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(0.92 * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z), 12.0, 230.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      uniform vec3 uColor;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float glow = exp(-r2 * 4.2) * 0.24 + exp(-r2 * 14.0) * 0.22;
        float edge = 1.0 - smoothstep(0.65, 1.0, r2);
        gl_FragColor = vec4(uColor * glow * uGlow * edge, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const halo = new THREE.Points(haloGeo, haloMat);
  halo.name = 'Victorian street lamp warm halo';
  halo.renderOrder = 7;
  const viewport = new THREE.Vector2();
  halo.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    haloUniforms.uHeight.value = Math.max(1, viewport.y);
  };
  group.add(halo);

  // Warm real PointLight spilling amber light across the right snowbank, pine sprig & glass edge
  const light = new THREE.PointLight('#ffbb66', 4.4, 9.2, 2);
  light.name = 'Victorian street lamp pool';
  light.position.set(-0.18, 3.25, 0.24);
  group.add(light);

  contacts.push({ point: new THREE.Vector3(x, groundY, z), radius: 0.36 });

  let mode = 'warm';
  let currentGlassIntensity = LAMP_PRESETS.warm.glassIntensity;
  let currentLightIntensity = LAMP_PRESETS.warm.lightIntensity;
  let currentHaloGlow = LAMP_PRESETS.warm.haloGlow;
  let ignitionFlash = 0;
  let wreathAngle = 0;
  let wreathVel = 0;

  function setMode(nextMode) {
    if (!(nextMode in LAMP_PRESETS)) return;
    const wasOff = mode === 'off';
    mode = nextMode;
    if (nextMode !== 'off') {
      ignitionFlash = wasOff ? 1.15 : 0.45;
    }
    wreathVel += (nextMode === 'off' ? -1.4 : 2.1);
  }

  function cycleMode() {
    const next = STREET_LAMP_MODES[(STREET_LAMP_MODES.indexOf(mode) + 1) % STREET_LAMP_MODES.length];
    setMode(next);
    return { mode, label: STREET_LAMP_LABELS[mode], isLit: mode !== 'off' };
  }

  return {
    group,
    wreathRig,
    light,
    position: new THREE.Vector3(x, groundY, z),
    get mode() { return mode; },
    get modeLabel() { return STREET_LAMP_LABELS[mode]; },
    get isLit() { return mode !== 'off'; },
    get isBright() { return mode === 'hearth'; },
    setMode,
    cycleMode,
    activate() {
      setMode(mode === 'hearth' ? 'warm' : 'hearth');
    },
    update(time, dt = 1 / 60, weather = null) {
      const preset = LAMP_PRESETS[mode];
      const rate = 1 - Math.exp(-dt * 4.2);
      const wind = weather?.wind ?? 0.35;
      const gust = weather?.gust ?? 0;

      ignitionFlash *= Math.exp(-dt * 5.2);
      currentGlassIntensity = THREE.MathUtils.lerp(currentGlassIntensity, preset.glassIntensity, rate);
      currentLightIntensity = THREE.MathUtils.lerp(currentLightIntensity, preset.lightIntensity, rate);
      currentHaloGlow = THREE.MathUtils.lerp(currentHaloGlow, preset.haloGlow, rate);

      lanternGlassMat.color.lerp(preset.glassColor, rate);
      lanternGlassMat.emissive.lerp(preset.glassEmissive, rate);
      light.color.lerp(preset.lightColor, rate);
      haloUniforms.uColor.value.lerp(preset.haloColor, rate);

      const windFlickerAmp = 0.025 + Math.min(0.08, wind * 0.032 + gust * 0.02);
      const flicker = mode === 'off'
        ? 1
        : 1 + windFlickerAmp * Math.sin(time * (3.1 + wind * 1.4) + 0.7) * Math.sin(time * 7.4);

      lanternGlassMat.emissiveIntensity = (currentGlassIntensity + ignitionFlash * 1.6) * flicker;
      light.intensity = Math.max(0, (currentLightIntensity + ignitionFlash * 3.0) * flicker);
      haloUniforms.uGlow.value = Math.max(0, (currentHaloGlow + ignitionFlash * 0.85) * flicker);

      // Damped pendulum physics for the holly wreath reacting to pull-chain clicks & winter wind
      const windTorque = Math.sin(time * (1.8 + wind * 0.9)) * (0.06 + wind * 0.16 + gust * 0.12);
      const springAccel = -18.0 * wreathAngle - 3.6 * wreathVel + windTorque;
      wreathVel += springAccel * dt;
      wreathAngle = THREE.MathUtils.clamp(wreathAngle + wreathVel * dt, -0.45, 0.45);
      wreathRig.rotation.z = wreathAngle;
      wreathRig.rotation.x = Math.sin(time * 2.2 + 0.4) * (0.02 + wind * 0.04);
    },
  };
}
