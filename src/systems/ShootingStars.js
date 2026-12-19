import * as THREE from 'three';
import { random } from '../utils.js';

const SKY_RADIUS = 58;
const SEGMENTS = 18;
const AMBIENT_SLOTS = 2;
const SHOWER_SLOTS = 8;
const TOTAL_SLOTS = AMBIENT_SLOTS + SHOWER_SLOTS;

/** Occasional delicate polar shooting stars + on-demand cascading wish meteor shower. */
export function createShootingStars({ seed = 4301 } = {}) {
  const rng = random(seed);
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const group = new THREE.Group();
  group.name = 'Polar shooting stars and wish shower';

  const basePositions = new Float32Array((SEGMENTS + 1) * 2 * 3);
  const uv = new Float32Array((SEGMENTS + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    uv.set([u, -1, u, 1], i * 4);
    if (i < SEGMENTS) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const meteors = [];
  const startDir = new THREE.Vector3();
  const endDir = new THREE.Vector3();
  const tangentAxis = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const pointDir = new THREE.Vector3();
  const prevDir = new THREE.Vector3();
  const segTangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();

  function makeMeteor(ambient, initialDelay) {
    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(new Float32Array(basePositions.length), 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', posAttr);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(indices);

    const uniforms = {
      uOpacity: { value: 0 },
      uCloudCover: { value: 0 },
      uCloudFloor: { value: 0 },
      uTint: { value: new THREE.Color('#dceeff') },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 view = mat3(viewMatrix) * position;
          gl_Position = projectionMatrix * vec4(view, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity, uCloudCover, uCloudFloor;
        uniform vec3 uTint;
        varying vec2 vUv;
        void main() {
          float across = abs(vUv.y);
          float along = vUv.x;
          float widthProfile = mix(0.26, 1.0, pow(along, 1.35));
          float core = exp(-pow(across / max(0.08, widthProfile * 0.42), 2.0) * 3.8);
          float tailFade = pow(along, 2.25) * (1.0 - smoothstep(0.955, 1.0, along));
          float headFlare = exp(-pow((1.0 - along) / 0.068, 2.0)) * exp(-across * across * 3.0) * 1.55;
          float skyClear = max(uCloudFloor, exp(-2.0 * uCloudCover));
          float intensity = (core * tailFade + headFlare) * uOpacity * skyClear;
          if (intensity < 0.002) discard;
          vec3 color = mix(uTint * vec3(0.72, 0.88, 1.15), vec3(1.55, 1.54, 1.65), clamp(headFlare + core * along, 0.0, 1.0));
          gl_FragColor = vec4(color * intensity, 1.0);
        }
      `,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -988;
    mesh.visible = false;
    group.add(mesh);

    return {
      mesh,
      geometry,
      posAttr,
      uniforms,
      ambient,
      active: false,
      armed: ambient,
      cooldown: initialDelay,
      age: 0,
      duration: 1.0,
      arcLength: 0.24,
      halfWidth: 0.14,
      brightness: 0.92,
      start: new THREE.Vector3(),
      dir: new THREE.Vector3(),
    };
  }

  for (let i = 0; i < TOTAL_SLOTS; i++) {
    const isAmbient = i < AMBIENT_SLOTS;
    meteors.push(makeMeteor(isAmbient, isAmbient ? 4.2 + i * 5.8 + rng() * 2.5 : Infinity));
  }

  function launch(m, isShower = false) {
    // Wish shower meteors sweep gracefully across the visible front aurora sector in parallel diagonal arcs!
    const frontBias = isShower || rng() < 0.72;
    const azimuth = frontBias
      ? -Math.PI / 2 + (rng() - 0.5) * (isShower ? 1.15 : 1.45)
      : rng() * Math.PI * 2;
    const altitude = isShower ? 0.22 + rng() * 0.34 : 0.24 + rng() * 0.36;
    const horiz = Math.cos(altitude);
    startDir.set(Math.cos(azimuth) * horiz, Math.sin(altitude), Math.sin(azimuth) * horiz).normalize();

    tangentAxis.crossVectors(upVec, startDir).normalize();
    const tilt = isShower
      ? (0.76 + rng() * 0.26) // Cohesive radiant direction during shower
      : (rng() < 0.5 ? 1 : -1) * (0.68 + rng() * 0.42);
    const down = isShower ? (-0.42 - rng() * 0.24) : (-0.35 - rng() * 0.36);
    endDir.copy(tangentAxis).multiplyScalar(tilt).addScaledVector(upVec, down).normalize();
    endDir.addScaledVector(startDir, -endDir.dot(startDir)).normalize();

    m.start.copy(startDir);
    m.dir.copy(endDir);
    m.duration = isShower ? 1.25 + rng() * 0.65 : 0.85 + rng() * 0.55;
    m.arcLength = isShower ? 0.28 + rng() * 0.20 : 0.16 + rng() * 0.16;
    m.halfWidth = isShower ? 0.21 + rng() * 0.08 : 0.12 + rng() * 0.06;
    m.brightness = isShower ? 1.52 : 0.96;
    m.uniforms.uCloudFloor.value = isShower ? 0.65 : 0;
    m.age = 0;
    m.active = true;
    m.mesh.visible = true;
    // Mix icy silver-blue & warm champagne-gold shooting stars during wish shower
    if (isShower && rng() < 0.45) {
      m.uniforms.uTint.value.setRGB(1.0, 0.91, 0.76);
    } else {
      m.uniforms.uTint.value.setRGB(0.80 + rng() * 0.16, 0.90 + rng() * 0.08, 1.0);
    }
  }

  function updateRibbon(m, progress) {
    const headAngle = progress * m.arcLength;
    const trailSpan = m.arcLength * (0.36 + 0.24 * Math.sin(progress * Math.PI));
    const tailAngle = Math.max(0, headAngle - trailSpan);
    const arr = m.posAttr.array;

    for (let i = 0; i <= SEGMENTS; i++) {
      const u = i / SEGMENTS;
      const theta = THREE.MathUtils.lerp(tailAngle, headAngle, u);
      pointDir.copy(m.start).multiplyScalar(Math.cos(theta))
        .addScaledVector(m.dir, Math.sin(theta)).normalize();

      const prevTheta = theta - 0.004;
      prevDir.copy(m.start).multiplyScalar(Math.cos(prevTheta))
        .addScaledVector(m.dir, Math.sin(prevTheta)).normalize();
      segTangent.subVectors(pointDir, prevDir).normalize();
      sideVec.crossVectors(segTangent, pointDir).normalize();

      const hw = m.halfWidth * (0.45 + 0.55 * u);
      const px = pointDir.x * SKY_RADIUS;
      const py = pointDir.y * SKY_RADIUS;
      const pz = pointDir.z * SKY_RADIUS;
      const idx = i * 6;
      arr[idx] = px - sideVec.x * hw;
      arr[idx + 1] = py - sideVec.y * hw;
      arr[idx + 2] = pz - sideVec.z * hw;
      arr[idx + 3] = px + sideVec.x * hw;
      arr[idx + 4] = py + sideVec.y * hw;
      arr[idx + 5] = pz + sideVec.z * hw;
    }
    m.posAttr.needsUpdate = true;
  }

  return {
    group,
    triggerShower() {
      // Stagger 8 radiant shooting stars across ~2.6 seconds so multiple streaks shine together!
      for (let i = AMBIENT_SLOTS; i < TOTAL_SLOTS; i++) {
        const m = meteors[i];
        m.active = false;
        m.mesh.visible = false;
        m.armed = true;
        m.cooldown = (i - AMBIENT_SLOTS) * 0.28 + rng() * 0.14;
      }
    },
    update(dt = 1 / 60, cloudCover = 0) {
      if (!(dt > 0)) return;
      for (const m of meteors) {
        if (reduced.matches && m.ambient) {
          m.mesh.visible = false;
          continue;
        }
        m.uniforms.uCloudCover.value = cloudCover;
        if (!m.active) {
          if (!m.armed) continue;
          m.cooldown -= dt;
          if (m.cooldown <= 0) launch(m, !m.ambient);
          continue;
        }
        m.age += dt;
        const p = m.age / m.duration;
        if (p >= 1) {
          m.active = false;
          m.mesh.visible = false;
          m.uniforms.uOpacity.value = 0;
          if (m.ambient) {
            m.cooldown = 6.5 + rng() * 8.5;
          } else {
            m.armed = false;
          }
          continue;
        }
        const envelope = Math.sin(p * Math.PI);
        m.uniforms.uOpacity.value = Math.pow(envelope, 0.72) * m.brightness;
        updateRibbon(m, p);
      }
    },
  };
}
