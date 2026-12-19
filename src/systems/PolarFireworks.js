import * as THREE from 'three';

const PALETTES = [
  // Champagne gold & starlight ivory
  [new THREE.Color('#ffd87a'), new THREE.Color('#fff4d0')],
  // Festive crimson & warm amber-gold
  [new THREE.Color('#ff546c'), new THREE.Color('#ffc974')],
  // Polar aurora ice-blue & silver
  [new THREE.Color('#6cd6ff'), new THREE.Color('#e8f7ff')],
  // Emerald aurora & amethyst gold
  [new THREE.Color('#64f2c6'), new THREE.Color('#d29eff')],
];

const SLOTS = 4;
const TRAIL_COUNT = 7;

/**
 * Multi-shell 3D Christmas sky fireworks (single THREE.Points draw call + soft burst PointLight).
 * Lives in the distant environment prepass (Layer 1) so bursts naturally sit behind the snow globe
 * and refract softly through its handblown glass dome.
 */
export function createPolarFireworks({ mobile = false, onLaunch = null, onBurst = null } = {}) {
  const group = new THREE.Group();
  group.name = 'Polar night 3D Christmas fireworks';

  const burstCount = mobile ? 42 : 70;
  const perSlot = burstCount + TRAIL_COUNT;
  const totalParticles = SLOTS * perSlot;

  const positions = new Float32Array(totalParticles * 3);
  const colors = new Float32Array(totalParticles * 3);
  const sizes = new Float32Array(totalParticles);
  const alphas = new Float32Array(totalParticles);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));

  const uniforms = { uHeight: { value: 810 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uHeight;
      attribute vec3 aColor;
      attribute float aSize, aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uHeight * projectionMatrix[1][1] * 0.5 / max(1.0, -mv.z), 0.0, 56.0);
        vColor = aColor;
        vAlpha = aAlpha;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.004) discard;
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        vec2 a = abs(p);
        float crossRays = exp(-a.x * 24.0 - a.y * 4.2) + exp(-a.y * 24.0 - a.x * 4.2);
        float core = exp(-r2 * 18.0) * 1.15 + exp(-r2 * 4.5) * 0.42 + crossRays * 0.34;
        float edge = 1.0 - smoothstep(0.65, 1.0, r2);
        gl_FragColor = vec4(vColor * core * vAlpha * edge, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = '3D firework shells and starlight trails';
  points.renderOrder = 8;
  points.frustumCulled = false;
  const viewport = new THREE.Vector2();
  points.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(viewport);
    uniforms.uHeight.value = Math.max(1, viewport.y);
  };
  group.add(points);

  // Soft distant burst light briefly tinting upper evergreens & snowfield when a shell blooms
  const burstLight = new THREE.PointLight('#ffd87a', 0, 28, 1.6);
  burstLight.name = 'Firework sky burst light';
  burstLight.position.set(0, 8.2, -16);
  group.add(burstLight);

  const slots = Array.from({ length: SLOTS }, (_, idx) => ({
    state: 'idle', // 'idle' | 'queued' | 'ascending' | 'burst'
    delay: 0,
    age: 0,
    ascentDur: 0.72,
    burstDur: 2.35,
    startX: 0, startY: -0.5, startZ: -19,
    apexX: 0, apexY: 8.2, apexZ: -19,
    paletteIdx: idx % PALETTES.length,
    particles: Array.from({ length: burstCount }, () => ({
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      phase: 0, size: 0.24, primary: true,
    })),
  }));

  let cursor = 0;
  let paletteCursor = 0;
  let flashIntensity = 0;
  const flashColor = new THREE.Color('#ffd87a');

  function clearSlot(slotIdx) {
    const base = slotIdx * perSlot;
    for (let i = 0; i < perSlot; i++) {
      alphas[base + i] = 0;
    }
  }

  function igniteBurst(slotIdx) {
    const slot = slots[slotIdx];
    slot.state = 'burst';
    slot.age = 0;
    const [colA, colB] = PALETTES[slot.paletteIdx];
    const base = slotIdx * perSlot;

    // Clear ascent trail points
    for (let t = 0; t < TRAIL_COUNT; t++) alphas[base + t] = 0;

    // Fibonacci sphere distribution for lush symmetrical 3D chrysanthemum / willow shell
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const speedScale = 3.2 + Math.random() * 1.1;
    for (let i = 0; i < burstCount; i++) {
      const p = slot.particles[i];
      const yNorm = 1 - (i / Math.max(1, burstCount - 1)) * 2;
      const ringR = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * i + Math.random() * 0.28;
      const radialSpeed = speedScale * (i % 4 === 0 ? 0.62 : (0.88 + Math.random() * 0.26));
      p.px = slot.apexX;
      p.py = slot.apexY;
      p.pz = slot.apexZ;
      p.vx = Math.cos(theta) * ringR * radialSpeed;
      p.vy = yNorm * radialSpeed + 0.55;
      p.vz = Math.sin(theta) * ringR * radialSpeed;
      p.phase = Math.random() * Math.PI * 2;
      p.size = i % 4 === 0 ? (0.34 + Math.random() * 0.14) : (0.42 + Math.random() * 0.18);
      p.primary = i % 3 !== 0;

      const c = p.primary ? colA : colB;
      const pi = base + TRAIL_COUNT + i;
      colors[pi * 3] = c.r * 1.75;
      colors[pi * 3 + 1] = c.g * 1.75;
      colors[pi * 3 + 2] = c.b * 1.75;
      sizes[pi] = p.size;
      positions[pi * 3] = p.px;
      positions[pi * 3 + 1] = p.py;
      positions[pi * 3 + 2] = p.pz;
      alphas[pi] = 1;
    }

    burstLight.position.set(slot.apexX * 0.65, slot.apexY, slot.apexZ + 5);
    flashColor.copy(colA);
    burstLight.color.copy(flashColor);
    flashIntensity = 7.5;
    onBurst?.(slot.paletteIdx);
  }

  function queueShell(delay = 0, centeredBias = false) {
    const slotIdx = cursor;
    cursor = (cursor + 1) % SLOTS;
    const slot = slots[slotIdx];
    clearSlot(slotIdx);

    const spreadX = centeredBias ? 3.4 : 7.6;
    const apexX = (Math.random() * 2 - 1) * spreadX;
    const apexY = 6.9 + Math.random() * 2.5;
    const apexZ = -18.5 - Math.random() * 3.8;
    slot.startX = apexX * 0.72 + (Math.random() - 0.5) * 1.6;
    slot.startY = 0.2;
    slot.startZ = apexZ - 1.2;
    slot.apexX = apexX;
    slot.apexY = apexY;
    slot.apexZ = apexZ;
    slot.ascentDur = 0.66 + Math.random() * 0.18;
    slot.burstDur = 2.25 + Math.random() * 0.55;
    slot.paletteIdx = paletteCursor % PALETTES.length;
    paletteCursor += 1;
    slot.age = 0;
    slot.delay = delay;
    slot.state = delay > 0 ? 'queued' : 'ascending';

    if (slot.state === 'ascending') onLaunch?.();
  }

  return {
    group,
    light: burstLight,
    get activeCount() {
      let n = 0;
      for (const s of slots) if (s.state !== 'idle') n++;
      return n;
    },
    launchOne() {
      queueShell(0, true);
    },
    launchSalvo(count = 3) {
      const shells = THREE.MathUtils.clamp(count, 1, SLOTS);
      for (let i = 0; i < shells; i++) {
        queueShell(i * 0.34, i === 0);
      }
    },
    update(time, dt = 1 / 60, weather = null) {
      if (!(dt > 0)) return;
      const windX = (weather?.wind ?? 0.2) * 0.38;
      let dirtyPos = false;
      let dirtyAlpha = false;
      let dirtyColorSize = false;

      if (flashIntensity > 0.02) {
        flashIntensity *= Math.exp(-dt * 3.6);
        burstLight.intensity = flashIntensity;
      } else if (burstLight.intensity !== 0) {
        burstLight.intensity = 0;
      }

      for (let sIdx = 0; sIdx < SLOTS; sIdx++) {
        const slot = slots[sIdx];
        if (slot.state === 'idle') continue;
        const base = sIdx * perSlot;

        if (slot.state === 'queued') {
          slot.delay -= dt;
          if (slot.delay <= 0) {
            slot.state = 'ascending';
            slot.age = 0;
            onLaunch?.();
          }
          continue;
        }

        if (slot.state === 'ascending') {
          slot.age += dt;
          const u = Math.min(1, slot.age / slot.ascentDur);
          const ease = 1 - Math.pow(1 - u, 2.2);
          for (let t = 0; t < TRAIL_COUNT; t++) {
            const lag = Math.max(0, ease - t * 0.042);
            const px = THREE.MathUtils.lerp(slot.startX, slot.apexX, lag);
            const py = THREE.MathUtils.lerp(slot.startY, slot.apexY, lag);
            const pz = THREE.MathUtils.lerp(slot.startZ, slot.apexZ, lag);
            const pi = base + t;
            positions[pi * 3] = px;
            positions[pi * 3 + 1] = py;
            positions[pi * 3 + 2] = pz;
            colors[pi * 3] = 2.0;
            colors[pi * 3 + 1] = 1.56 - t * 0.12;
            colors[pi * 3 + 2] = 0.85 - t * 0.08;
            sizes[pi] = t === 0 ? 0.52 : Math.max(0.16, 0.38 - t * 0.04);
            alphas[pi] = (1 - t / TRAIL_COUNT) * (0.95 - 0.18 * u);
          }
          dirtyPos = dirtyAlpha = dirtyColorSize = true;
          if (u >= 1) {
            igniteBurst(sIdx);
            dirtyColorSize = true;
          }
          continue;
        }

        if (slot.state === 'burst') {
          slot.age += dt;
          const u = slot.age / slot.burstDur;
          if (u >= 1) {
            slot.state = 'idle';
            clearSlot(sIdx);
            dirtyAlpha = true;
            continue;
          }
          const drag = Math.exp(-dt * 1.48);
          for (let i = 0; i < burstCount; i++) {
            const p = slot.particles[i];
            p.vx = p.vx * drag + windX * dt;
            p.vy = p.vy * drag - 1.75 * dt;
            p.vz = p.vz * drag;
            p.px += p.vx * dt;
            p.py += p.vy * dt;
            p.pz += p.vz * dt;
            const pi = base + TRAIL_COUNT + i;
            positions[pi * 3] = p.px;
            positions[pi * 3 + 1] = p.py;
            positions[pi * 3 + 2] = p.pz;
            const fade = Math.pow(1 - u, 1.35);
            // Sparkle glitter crackle in the second half of bloom
            const crackle = u > 0.35
              ? (0.52 + 0.48 * Math.sin(time * 18.0 + p.phase * 4.3))
              : 1.0;
            alphas[pi] = fade * crackle;
          }
          dirtyPos = dirtyAlpha = true;
        }
      }

      if (dirtyPos) geometry.attributes.position.needsUpdate = true;
      if (dirtyAlpha) geometry.attributes.aAlpha.needsUpdate = true;
      if (dirtyColorSize) {
        geometry.attributes.aColor.needsUpdate = true;
        geometry.attributes.aSize.needsUpdate = true;
      }
    },
  };
}
