import * as THREE from 'three';
import { random } from '../utils.js';

/** Soft rising chimney hearth smoke that stays gently confined inside the glass dome. */
export function createChimneySmoke({ origin = [0.305, 1.40, -0.21], count = 40, seed = 613 } = {}) {
  const rng = random(seed);
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const lives = new Float32Array(count);
  const spins = new Float32Array(count);
  const seeds = new Float32Array(count);

  const age = new Float32Array(count);
  const duration = new Float32Array(count);
  const driftPhase = new Float32Array(count);
  const riseSpeed = new Float32Array(count);
  const swirlVx = new Float32Array(count);
  const swirlVz = new Float32Array(count);

  const baseX = origin[0], baseY = origin[1], baseZ = origin[2];

  function spawn(i, prewarm = false) {
    duration[i] = 4.2 + rng() * 2.4;
    age[i] = prewarm ? rng() * duration[i] : 0;
    driftPhase[i] = rng() * Math.PI * 2;
    riseSpeed[i] = 0.125 + rng() * 0.045;
    seeds[i] = rng() * 10;
    swirlVx[i] = 0;
    swirlVz[i] = 0;
    updatePuff(i, 0, 0);
  }

  function updatePuff(i, time, swirl) {
    const t = THREE.MathUtils.clamp(age[i] / duration[i], 0, 1);
    const phase = driftPhase[i];
    const height = age[i] * riseSpeed[i];
    // Gentle interior thermal curl leaning slightly inward toward the dome center.
    const curl = Math.pow(t, 1.15);
    const swayX = Math.sin(time * 0.65 + phase + t * 3.1) * (0.028 + 0.11 * curl) - 0.16 * curl;
    const swayZ = Math.cos(time * 0.54 + phase * 1.3 + t * 2.5) * (0.024 + 0.085 * curl) - 0.05 * curl;
    const k = i * 3;
    positions[k] = baseX + swayX + swirlVx[i] * curl;
    positions[k + 1] = baseY + Math.min(height, 0.92);
    positions[k + 2] = baseZ + swayZ + swirlVz[i] * curl;
    sizes[i] = (0.068 + 0.21 * Math.pow(t, 0.78)) * (1 + swirl * 0.28);
    lives[i] = t;
    spins[i] = phase + age[i] * (0.16 + (i % 2 ? 0.08 : -0.08));
  }

  for (let i = 0; i < count; i++) spawn(i, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aLife', new THREE.BufferAttribute(lives, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSpin', new THREE.BufferAttribute(spins, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uHeight: { value: 810 },
    uWarmth: { value: 0 },
    uSwirl: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight;
      attribute float aSize, aLife, aSpin, aSeed;
      varying float vLife, vSpin, vSeed;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = aSize * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z);
        gl_PointSize = clamp(px, 3.0, 96.0);
        vLife = aLife;
        vSpin = aSpin;
        vSeed = aSeed;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWarmth, uSwirl;
      varying float vLife, vSpin, vSeed;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float c = cos(vSpin), s = sin(vSpin);
        vec2 q = mat2(c, -s, s, c) * p;
        // Multi-lobe billow creates an organic smoke tuft without flat circular edges.
        vec2 l1 = q - vec2(0.16 * sin(vSeed * 3.1), 0.14 * cos(vSeed * 2.3));
        vec2 l2 = q + vec2(0.18 * cos(vSeed * 1.9), -0.11 * sin(vSeed * 4.1));
        vec2 l3 = q - vec2(-0.12 * sin(vSeed * 5.2), 0.17 * cos(vSeed * 3.7));
        float tuft = 0.50 * exp(-dot(q, q) * 3.2)
                   + 0.28 * exp(-dot(l1, l1) * 4.6)
                   + 0.24 * exp(-dot(l2, l2) * 5.0)
                   + 0.20 * exp(-dot(l3, l3) * 5.4);
        float edge = 1.0 - smoothstep(0.45, 1.0, dot(p, p));
        float fadeIn = smoothstep(0.0, 0.18, vLife);
        float fadeOut = 1.0 - smoothstep(0.24, 1.0, vLife);
        float alpha = tuft * edge * fadeIn * fadeOut * (0.16 + 0.065 * uWarmth) * (1.0 - 0.35 * uSwirl);
        if (alpha < 0.004) discard;
        // Faint warm hearth glow near the chimney rim fading into moonlit silver-blue mist.
        float ember = (1.0 - smoothstep(0.0, 0.34, vLife)) * (0.55 + 0.45 * uWarmth);
        vec3 coolWisp = vec3(0.56, 0.69, 0.86);
        vec3 warmWisp = vec3(1.06, 0.72, 0.45);
        vec3 color = mix(coolWisp, warmWisp, ember);
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Cottage chimney smoke';
  points.renderOrder = 5;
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
        const a = rng() * Math.PI * 2;
        const kick = 0.14 + rng() * 0.20;
        swirlVx[i] = Math.cos(a) * kick;
        swirlVz[i] = Math.sin(a) * kick;
      }
    },
    update(time, dt = 1 / 60, warmth = 0) {
      if (!(dt > 0)) return;
      swirl *= Math.exp(-dt * 1.15);
      uniforms.uWarmth.value = warmth;
      uniforms.uSwirl.value = swirl;
      const damp = Math.exp(-dt * 1.4);
      const speedMul = 1 + swirl * 0.65;
      for (let i = 0; i < count; i++) {
        age[i] += dt * speedMul;
        swirlVx[i] *= damp;
        swirlVz[i] *= damp;
        if (age[i] >= duration[i]) {
          spawn(i, false);
        } else {
          updatePuff(i, time, swirl);
        }
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aSize.needsUpdate = true;
      geometry.attributes.aLife.needsUpdate = true;
      geometry.attributes.aSpin.needsUpdate = true;
    },
  };
}
