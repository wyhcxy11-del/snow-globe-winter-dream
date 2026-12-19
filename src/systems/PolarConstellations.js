import * as THREE from 'three';
import { polarNightAirGLSL } from './PolarNightAir.js';

const CONSTELLATION_RADIUS = 59.5;

/**
 * Helper projecting front-slope coordinates [x, y, azimuth] onto the celestial sphere,
 * matching PolarStars.js so every constellation line endpoint meets its anchor star exactly.
 */
export function celestialDirection(x, y, azimuth = 0) {
  const stretch = 1 / Math.hypot(x, y, 1);
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  return new THREE.Vector3(
    stretch * (x * c - s),
    stretch * y,
    -stretch * (x * s + c),
  );
}

/**
 * Iconic winter-night constellations spanning both the hero front sky (Cassiopeia, Orion)
 * and the 360° orbiting sky (Big Dipper, Cygnus).
 * Each star: [x, y, size, flux, tint(0=ice-blue..1=warm-amber), rayStrength, azimuth]
 */
export const WINTER_CONSTELLATIONS = [
  {
    name: 'Cassiopeia',
    stars: [
      [-0.205, 0.224, 26, 1.38, 0.24, 0.50, 0], // Caph
      [-0.165, 0.186, 30, 1.54, 0.72, 0.58, 0], // Schedar (warm gold)
      [-0.122, 0.208, 33, 1.68, 0.16, 0.66, 0], // Gamma Cas (icy blue-white)
      [-0.080, 0.178, 26, 1.30, 0.22, 0.46, 0], // Ruchbah
      [-0.044, 0.220, 25, 1.24, 0.19, 0.44, 0], // Segin
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    name: 'Orion',
    stars: [
      [0.158, 0.232, 36, 1.78, 0.92, 0.74, 0], // Betelgeuse (warm amber-red supergiant)
      [0.242, 0.240, 29, 1.42, 0.18, 0.52, 0], // Bellatrix
      [0.182, 0.174, 28, 1.48, 0.14, 0.54, 0], // Alnitak (belt 1)
      [0.210, 0.181, 30, 1.56, 0.16, 0.58, 0], // Alnilam (belt 2)
      [0.238, 0.188, 28, 1.42, 0.18, 0.50, 0], // Mintaka (belt 3)
      [0.168, 0.114, 26, 1.34, 0.20, 0.48, 0], // Saiph
      [0.272, 0.122, 38, 1.88, 0.08, 0.80, 0], // Rigel (brilliant ice-blue)
    ],
    edges: [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]],
  },
  {
    name: 'BigDipper',
    stars: [
      [-0.24, 0.28, 32, 1.52, 0.68, 0.58, 1.65], // Dubhe
      [-0.21, 0.20, 26, 1.28, 0.22, 0.46, 1.65], // Merak
      [-0.11, 0.19, 25, 1.22, 0.20, 0.42, 1.65], // Phecda
      [-0.10, 0.26, 24, 1.15, 0.24, 0.40, 1.65], // Megrez
      [0.01, 0.29, 31, 1.48, 0.18, 0.56, 1.65],  // Alioth
      [0.11, 0.31, 29, 1.40, 0.20, 0.50, 1.65],  // Mizar
      [0.23, 0.26, 32, 1.54, 0.14, 0.58, 1.65],  // Alkaid
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    name: 'Cygnus',
    stars: [
      [-0.02, 0.36, 36, 1.72, 0.14, 0.72, -2.25], // Deneb
      [-0.01, 0.26, 29, 1.38, 0.52, 0.52, -2.25], // Sadr
      [0.01, 0.14, 26, 1.24, 0.76, 0.46, -2.25],  // Albireo
      [-0.14, 0.27, 25, 1.20, 0.24, 0.42, -2.25], // Gienah
      [0.13, 0.25, 26, 1.26, 0.20, 0.45, -2.25],  // Fawaris
    ],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
];

/** Flattened anchor star array for PolarStars.js to render crisp glowing star cores at every vertex. */
export const CONSTELLATION_STARS = WINTER_CONSTELLATIONS.flatMap(c => c.stars);

/**
 * Gossamer-thin additive celestial constellation lines that feather smoothly near each anchor star
 * and respect atmospheric cloud extinction. Single draw call (THREE.LineSegments).
 */
export function createPolarConstellations() {
  const positions = [];
  const lineProgress = [];
  const phases = [];

  for (const [cIdx, constellation] of WINTER_CONSTELLATIONS.entries()) {
    const dirs = constellation.stars.map(([x, y, , , , , az = 0]) =>
      celestialDirection(x, y, az).multiplyScalar(CONSTELLATION_RADIUS),
    );
    for (const [eIdx, [a, b]] of constellation.edges.entries()) {
      const pa = dirs[a];
      const pb = dirs[b];
      positions.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
      lineProgress.push(0, 1);
      const ph = cIdx * 1.7 + eIdx * 0.43;
      phases.push(ph, ph);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aLineT', new THREE.Float32BufferAttribute(lineProgress, 1));
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));

  const uniforms = {
    uRadius: { value: CONSTELLATION_RADIUS },
    uCloudCover: { value: 0 },
    uTime: { value: 0 },
    uOpacity: { value: 1 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aLineT, aPhase;
      uniform float uRadius, uCloudCover, uTime;
      varying float vLineT, vClear, vPhase;
      ${polarNightAirGLSL}
      void main() {
        vec3 view = mat3(viewMatrix) * position;
        gl_Position = projectionMatrix * vec4(view, 1.0);
        vec3 ray = position / uRadius;
        float cloudDepth = polarCloudDepth(ray, uTime, uCloudCover);
        vClear = smoothstep(0.04, 0.16, ray.y) * exp(-cloudDepth - 1.05 * uCloudCover);
        vLineT = aLineT;
        vPhase = aPhase;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uTime;
      varying float vLineT, vClear, vPhase;
      void main() {
        if (uOpacity < 0.004) discard;
        // Feather smoothly at both star endpoints so lines never cut across bright star cores.
        float endFade = smoothstep(0.0, 0.17, vLineT) * smoothstep(1.0, 0.83, vLineT);
        float breathe = 0.78 + 0.22 * sin(uTime * 0.55 + vPhase);
        float alpha = endFade * vClear * uOpacity * breathe * 0.34;
        if (alpha < 0.002) discard;
        vec3 tint = mix(vec3(0.62, 0.82, 1.04), vec3(0.96, 0.88, 0.74), 0.26);
        gl_FragColor = vec4(tint * alpha, alpha);
      }
    `,
  });

  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'Winter night celestial constellations';
  lines.frustumCulled = false;
  lines.renderOrder = -991;

  let targetOpacity = 1;
  let currentOpacity = 1;

  return {
    lines,
    count: WINTER_CONSTELLATIONS.length,
    get opacity() { return currentOpacity; },
    setVisibility(value) {
      targetOpacity = THREE.MathUtils.clamp(value, 0, 1);
    },
    update(cloudCover = 0, time = 0, dt = 1 / 60) {
      uniforms.uCloudCover.value = cloudCover;
      uniforms.uTime.value = time;
      currentOpacity += (targetOpacity - currentOpacity) * (1 - Math.exp(-dt * 4.5));
      uniforms.uOpacity.value = currentOpacity;
      lines.visible = currentOpacity > 0.004;
    },
  };
}
