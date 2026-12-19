import * as THREE from 'three';
import { random } from '../utils.js';
import { terrainHeight } from '../components/Terrain.js';

const CENTER_Y = 2.15;
const MAX_RADIUS = 1.88;

/** Warm miniature golden motes drifting quietly among the tree boughs and cottage path. */
export function createWarmFireflies({ mobile = false, seed = 919 } = {}) {
  const count = mobile ? 22 : 34;
  const rng = random(seed);
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const hues = new Float32Array(count);

  const anchors = new Float32Array(count * 3);
  const radii = new Float32Array(count * 3);
  const freqs = new Float32Array(count * 3);
  const offsets = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    let x, y, z;
    if (i < Math.floor(count * 0.55)) {
      // Halo around the decorated spruce tree
      const a = rng() * Math.PI * 2;
      const r = 0.42 + rng() * 0.72;
      x = -0.30 + Math.cos(a) * r;
      z = -0.19 + Math.sin(a) * r;
      y = 1.28 + rng() * 1.85;
    } else if (i < Math.floor(count * 0.82)) {
      // Cozy lantern & doorstep meadow zone
      x = 0.20 + rng() * 0.82;
      z = 0.32 + rng() * 0.82;
      y = 1.15 + rng() * 0.92;
    } else {
      // Soft open snow-air drift
      const a = rng() * Math.PI * 2;
      const r = 0.45 + rng() * 1.05;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      y = 1.35 + rng() * 1.45;
    }
    const floor = terrainHeight(x, z) + 0.14;
    if (y < floor) y = floor;
    const dy = y - CENTER_Y;
    const dist = Math.hypot(x, dy, z);
    if (dist > MAX_RADIUS - 0.15) {
      const s = (MAX_RADIUS - 0.15) / dist;
      x *= s; y = CENTER_Y + dy * s; z *= s;
    }

    const k = i * 3;
    anchors[k] = x; anchors[k + 1] = y; anchors[k + 2] = z;
    positions[k] = x; positions[k + 1] = y; positions[k + 2] = z;
    radii[k] = 0.08 + rng() * 0.14;
    radii[k + 1] = 0.06 + rng() * 0.11;
    radii[k + 2] = 0.08 + rng() * 0.14;
    freqs[k] = 0.24 + rng() * 0.26;
    freqs[k + 1] = 0.19 + rng() * 0.22;
    freqs[k + 2] = 0.22 + rng() * 0.25;
    sizes[i] = 0.022 + rng() * 0.024;
    phases[i] = rng() * Math.PI * 2;
    hues[i] = rng();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aHue', new THREE.BufferAttribute(hues, 1));

  const uniforms = {
    uHeight: { value: 810 },
    uTime: { value: 0 },
    uGlow: { value: 1 },
    uSwirl: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight, uTime, uGlow, uSwirl;
      attribute float aSize, aPhase, aHue;
      varying float vAlpha, vHue;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float pulse = 0.5 + 0.5 * sin(uTime * (0.95 + aHue * 0.65) + aPhase * 3.1);
        float twinkle = 0.20 + 0.80 * pulse * pulse * pulse;
        float boost = clamp(twinkle + uSwirl * 0.45, 0.15, 1.35);
        float px = aSize * (0.85 + 0.45 * boost) * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z);
        gl_PointSize = clamp(px, 2.5, 36.0);
        vAlpha = boost * (0.58 + 0.42 * uGlow);
        vHue = aHue;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha, vHue;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float core = exp(-r2 * 18.0);
        float halo = exp(-r2 * 4.2) * 0.42;
        float edge = 1.0 - smoothstep(0.62, 1.0, r2);
        vec3 warmGold = mix(vec3(1.55, 0.92, 0.32), vec3(1.72, 1.28, 0.62), vHue);
        vec3 centerTint = vec3(1.90, 1.56, 1.05);
        vec3 color = mix(warmGold, centerTint, core);
        gl_FragColor = vec4(color * (core + halo) * vAlpha * edge, 0.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Warm glowing firefly motes';
  points.renderOrder = 6;
  points.frustumCulled = false;

  const viewport = new THREE.Vector2();
  points.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    uniforms.uHeight.value = Math.max(1, viewport.y);
  };

  let swirl = 0;

  return {
    points,
    shake() {
      swirl = 1;
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        const a = rng() * Math.PI * 2;
        const kick = 0.22 + rng() * 0.34;
        offsets[k] += Math.cos(a) * kick;
        offsets[k + 1] += 0.18 + rng() * 0.30;
        offsets[k + 2] += Math.sin(a) * kick;
      }
    },
    update(time, dt = 1 / 60, lighting = null) {
      const slow = reduced.matches ? 0.25 : 1;
      uniforms.uTime.value = time * slow;
      if (lighting) {
        const glow = THREE.MathUtils.clamp(((lighting.tree ?? 1) + (lighting.house ?? 1)) * 0.5, 0.4, 2.0);
        uniforms.uGlow.value = glow;
      }
      if (!(dt > 0)) return;
      swirl *= Math.exp(-dt * 0.65);
      uniforms.uSwirl.value = swirl;
      const settle = Math.exp(-dt * 0.95);
      const t = time * slow;

      for (let i = 0; i < count; i++) {
        const k = i * 3;
        const ph = phases[i];
        if (swirl > 0.005) {
          const ox = offsets[k], oz = offsets[k + 2];
          const rot = dt * swirl * 1.45;
          const c = Math.cos(rot), s = Math.sin(rot);
          offsets[k] = (ox * c - oz * s) * settle;
          offsets[k + 2] = (ox * s + oz * c) * settle;
          offsets[k + 1] *= settle;
        } else {
          offsets[k] *= settle;
          offsets[k + 1] *= settle;
          offsets[k + 2] *= settle;
        }

        let x = anchors[k] + Math.sin(t * freqs[k] + ph) * radii[k] + offsets[k];
        let y = anchors[k + 1] + Math.sin(t * freqs[k + 1] + ph * 1.7) * radii[k + 1] + offsets[k + 1];
        let z = anchors[k + 2] + Math.cos(t * freqs[k + 2] + ph * 1.3) * radii[k + 2] + offsets[k + 2];

        const floor = terrainHeight(x, z) + 0.12;
        if (y < floor) y = floor;
        const dy = y - CENTER_Y;
        const dist = Math.hypot(x, dy, z);
        if (dist > MAX_RADIUS) {
          const sc = MAX_RADIUS / dist;
          x *= sc; y = CENTER_Y + dy * sc; z *= sc;
        }
        positions[k] = x;
        positions[k + 1] = y;
        positions[k + 2] = z;
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
