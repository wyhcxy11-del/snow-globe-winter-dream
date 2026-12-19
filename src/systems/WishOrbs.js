import * as THREE from 'three';

const MAX_ORBS = 8;
const SPARKS_PER_ORB = 8;
const TOTAL_POINTS = MAX_ORBS * (1 + SPARKS_PER_ORB);

/** Luminous champagne-gold wish orbs that rise out of the snow globe into the polar aurora sky. */
export function createWishOrbs({ bannerElement = null } = {}) {
  const positions = new Float32Array(TOTAL_POINTS * 3);
  const sizes = new Float32Array(TOTAL_POINTS);
  const alphas = new Float32Array(TOTAL_POINTS);
  const kinds = new Float32Array(TOTAL_POINTS); // 1 = orb core, 0 = trailing spark

  const orbs = Array.from({ length: MAX_ORBS }, (_, idx) => ({
    active: false,
    age: 0,
    duration: 13.5,
    phase: idx * 1.9,
    startX: 0,
    startZ: 0,
    driftX: 0,
    driftZ: 0,
    riseSpeed: 0.45,
  }));

  for (let i = 0; i < MAX_ORBS; i++) {
    const base = i * (1 + SPARKS_PER_ORB);
    kinds[base] = 1;
    sizes[base] = 0.34;
    for (let s = 1; s <= SPARKS_PER_ORB; s++) {
      kinds[base + s] = 0;
      sizes[base + s] = 0.060 + (s % 3) * 0.018;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

  const uniforms = { uHeight: { value: 810 }, uTime: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight, uTime;
      attribute float aSize, aAlpha, aKind;
      varying float vAlpha, vKind;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float pulse = aKind > 0.5 ? (0.92 + 0.12 * sin(uTime * 3.1 + position.y * 2.2)) : 1.0;
        float px = aSize * pulse * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z);
        gl_PointSize = clamp(px, 0.0, 96.0);
        vAlpha = aAlpha;
        vKind = aKind;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha, vKind;
      void main() {
        if (vAlpha < 0.004) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float edge = 1.0 - smoothstep(0.65, 1.0, r2);
        if (vKind > 0.5) {
          float core = exp(-r2 * 14.0);
          float inner = exp(-r2 * 4.8) * 0.52;
          float outer = exp(-r2 * 1.9) * 0.24;
          vec3 tint = mix(vec3(1.48, 0.96, 0.44), vec3(1.96, 1.76, 1.32), core);
          gl_FragColor = vec4(tint * (core + inner + outer) * vAlpha * edge, 1.0);
        } else {
          float spark = exp(-r2 * 12.0) * 0.85;
          gl_FragColor = vec4(vec3(1.75, 1.32, 0.68) * spark * vAlpha * edge, 1.0);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Ascending golden wish orbs';
  points.renderOrder = 8;
  points.frustumCulled = false;

  const viewport = new THREE.Vector2();
  points.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    uniforms.uHeight.value = Math.max(1, viewport.y);
  };

  let cursor = 0;
  let bannerTimer = 0;

  function showNotice(label, durationMs = 5200) {
    if (!bannerElement || !label) return;
    bannerElement.textContent = label;
    bannerElement.hidden = false;
    bannerElement.classList.remove('is-floating');
    void bannerElement.offsetWidth;
    bannerElement.classList.add('is-floating');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      bannerElement.hidden = true;
      bannerElement.classList.remove('is-floating');
    }, durationMs);
  }

  function showWishBanner(text) {
    const label = text ? `「${text}」` : '一颗冬夜星愿，已升向极光深处';
    showNotice(label, 5200);
  }

  return {
    points,
    showNotice,
    get activeCount() {
      return orbs.reduce((n, o) => n + (o.active ? 1 : 0), 0);
    },
    release(wishText = '') {
      const orb = orbs[cursor];
      cursor = (cursor + 1) % MAX_ORBS;
      orb.active = true;
      orb.age = 0;
      orb.duration = 12.5 + Math.random() * 2.5;
      orb.phase = Math.random() * Math.PI * 2;
      orb.startX = -0.22 + (Math.random() - 0.5) * 0.45;
      orb.startZ = -0.10 + (Math.random() - 0.5) * 0.45;
      orb.driftX = (Math.random() - 0.5) * 0.24;
      orb.driftZ = -0.18 - Math.random() * 0.20;
      orb.riseSpeed = 0.62 + Math.random() * 0.14;
      const clean = typeof wishText === 'string' ? wishText.trim().slice(0, 28) : '';
      showWishBanner(clean);
      return orb;
    },
    update(time, dt = 1 / 60) {
      uniforms.uTime.value = time;
      if (!(dt > 0)) return;
      let dirty = false;
      for (let i = 0; i < MAX_ORBS; i++) {
        const o = orbs[i];
        const base = i * (1 + SPARKS_PER_ORB);
        if (!o.active) {
          if (alphas[base] > 0) {
            for (let s = 0; s <= SPARKS_PER_ORB; s++) alphas[base + s] = 0;
            dirty = true;
          }
          continue;
        }
        dirty = true;
        o.age += dt;
        const p = o.age / o.duration;
        if (p >= 1) {
          o.active = false;
          for (let s = 0; s <= SPARKS_PER_ORB; s++) alphas[base + s] = 0;
          continue;
        }
        const fade = THREE.MathUtils.smoothstep(p, 0, 0.08) * (1 - THREE.MathUtils.smoothstep(p, 0.72, 1));
        const y = 3.85 + o.age * o.riseSpeed + 0.06 * o.age * o.age * 0.25;
        const sway = 0.16 + 0.22 * p;
        const x = o.startX + o.driftX * o.age + Math.sin(o.age * 0.85 + o.phase) * sway;
        const z = o.startZ + o.driftZ * o.age + Math.cos(o.age * 0.72 + o.phase) * sway;

        const k = base * 3;
        positions[k] = x;
        positions[k + 1] = y;
        positions[k + 2] = z;
        alphas[base] = fade;

        // Trailing golden sparks floating softly beneath the ascending orb
        for (let s = 1; s <= SPARKS_PER_ORB; s++) {
          const lag = s * 0.19;
          const tLag = Math.max(0, o.age - lag);
          const sp = base + s;
          const sk = sp * 3;
          const swirlAngle = o.phase + s * 1.35 + time * 1.4;
          const spread = 0.04 + s * 0.016;
          positions[sk] = o.startX + o.driftX * tLag + Math.sin(tLag * 0.85 + o.phase) * sway + Math.cos(swirlAngle) * spread;
          positions[sk + 1] = 3.85 + tLag * o.riseSpeed + 0.06 * tLag * tLag * 0.25 - 0.03 * s;
          positions[sk + 2] = o.startZ + o.driftZ * tLag + Math.cos(tLag * 0.72 + o.phase) * sway + Math.sin(swirlAngle) * spread;
          alphas[sp] = fade * Math.max(0, 1 - s / (SPARKS_PER_ORB + 1)) * 0.72;
        }
      }
      if (dirty) {
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.aAlpha.needsUpdate = true;
      }
    },
    dispose() {
      clearTimeout(bannerTimer);
      if (bannerElement) bannerElement.hidden = true;
    },
  };
}
