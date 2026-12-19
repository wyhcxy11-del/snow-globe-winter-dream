import * as THREE from 'three';
import { random } from '../utils.js';
import { polarNightAirGLSL } from './PolarNightAir.js';
import { CONSTELLATION_STARS, celestialDirection } from './PolarConstellations.js';

const STAR_DISTANCE = 60;

// Shared tilted galactic plane normal matching WinterBackdrop.js so Milky Way stars align cleanly.
const GALACTIC_NORMAL = new THREE.Vector3(-0.34, 0.92, 0.17).normalize();
const GALACTIC_U = new THREE.Vector3(0, 1, 0).cross(GALACTIC_NORMAL).normalize();
const GALACTIC_V = new THREE.Vector3().crossVectors(GALACTIC_NORMAL, GALACTIC_U).normalize();

// [Horizontal slope, altitude slope, halo diameter, flux, tint, ray strength, azimuth].
const ambientBrightStars = [
  [-0.412, 0.176, 46, 1.98, 0.14, 0.88],
  [-0.318, 0.224, 28, 1.24, 0.28, 0.44],
  [-0.258, 0.132, 26, 1.08, 0.72, 0.42],
  [-0.145, 0.244, 34, 1.54, 0.22, 0.62],
  [-0.018, 0.242, 42, 1.84, 0.12, 0.80], // Polaris-like jewel above the globe crown
  [0.064, 0.218, 30, 1.44, 0.56, 0.50],
  [0.108, 0.176, 25, 1.18, 0.34, 0.40],
  [0.338, 0.264, 44, 1.86, 0.78, 0.80],
  [0.386, 0.158, 27, 1.14, 0.22, 0.38],
  [0.448, 0.214, 32, 1.36, 0.36, 0.54],
  [0.482, 0.122, 22, 0.98, 0.50, 0.32],
  [-0.26, 0.147, 26, 1.12, 0.71, 0.40, 1.52],
  [0.03, 0.230, 42, 1.72, 0.19, 0.79, 1.52],
  [0.27, 0.158, 24, 1.04, 0.38, 0.36, 1.52],
  [-0.28, 0.189, 28, 1.14, 0.24, 0.46, 3.12],
  [0.09, 0.233, 40, 1.68, 0.73, 0.76, 3.12],
  [0.36, 0.138, 23, 0.98, 0.18, 0.32, 3.12],
  [-0.27, 0.161, 36, 1.60, 0.28, 0.66, -1.53],
  [-0.07, 0.245, 29, 1.26, 0.67, 0.52, -1.53],
  [0.29, 0.195, 26, 1.08, 0.42, 0.40, -1.53],
];

function gaussian(rng) {
  const u1 = Math.max(1e-6, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function createPolarStars({ mobile = false } = {}) {
  const rng = random(84017);
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const backgroundCount = mobile ? 3200 : 5200;
  const heroStars = [...CONSTELLATION_STARS, ...ambientBrightStars];
  const count = backgroundCount + heroStars.length;

  const positions = new Float32Array(3 * count);
  const profiles = new Float32Array(4 * count);
  const twinkles = new Float32Array(2 * count); // [speed, phase]

  const galacticCount = Math.floor(backgroundCount * 0.45);
  const dir = new THREE.Vector3();

  for (let i = 0; i < backgroundCount; i++) {
    if (i < galacticCount) {
      // Concentrate 45% of stars naturally along the tilted Milky Way galactic belt
      const lon = rng() * Math.PI * 2;
      const lat = THREE.MathUtils.clamp(gaussian(rng) * 0.165, -0.58, 0.58);
      const cosLat = Math.cos(lat);
      dir
        .copy(GALACTIC_U).multiplyScalar(Math.cos(lon) * cosLat)
        .addScaledVector(GALACTIC_V, Math.sin(lon) * cosLat)
        .addScaledVector(GALACTIC_NORMAL, Math.sin(lat))
        .normalize();
      if (dir.y < -0.02) dir.y = Math.abs(dir.y) * 0.85 + 0.04;
      dir.normalize();
    } else {
      // Uniform in azimuth and sine of altitude keeps the pole seam-free across 360°.
      const azimuth = rng() * 2 * Math.PI;
      const altitude = Math.pow(rng(), 0.92);
      const horizontal = Math.sqrt(1 - altitude * altitude);
      dir.set(horizontal * Math.cos(azimuth), altitude, horizontal * Math.sin(azimuth));
    }

    positions.set([dir.x * STAR_DISTANCE, dir.y * STAR_DISTANCE, dir.z * STAR_DISTANCE], i * 3);
    const magnitude = rng() ** 3.1;
    const inBand = i < galacticCount ? 1.12 : 1.0;
    const size = (2.6 + 3.4 * magnitude) * (i < galacticCount ? 0.94 : 1.0);
    const flux = (0.34 + 0.88 * magnitude) * inBand;
    // Realistic spectral tint distribution: mostly crisp blue-white / pure white with warm gold/amber accents
    const tint = rng() < 0.72 ? rng() * 0.48 : 0.48 + rng() * 0.52;
    const microRay = magnitude > 0.76 ? 0.24 + (magnitude - 0.76) * 1.4 : 0;
    profiles.set([size, flux, tint, microRay], i * 4);
    twinkles.set([1.2 + rng() * 3.2, rng() * Math.PI * 2], i * 2);
  }

  for (const [index, [x, y, size, flux, tint, rayStrength, azimuth = 0]] of heroStars.entries()) {
    const p = celestialDirection(x, y, azimuth).multiplyScalar(STAR_DISTANCE);
    const i = backgroundCount + index;
    positions.set([p.x, p.y, p.z], i * 3);
    profiles.set([size, flux, tint, rayStrength], i * 4);
    twinkles.set([0.9 + (index % 7) * 0.28, index * 1.37], i * 2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aProfile', new THREE.BufferAttribute(profiles, 4));
  geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 2));

  const uniforms = {
    uPixelHeight: { value: 810 },
    uRadius: { value: STAR_DISTANCE },
    uCloudCover: { value: 0 },
    uTime: { value: 0 },
    uTwinkleTime: { value: 0 },
    uStarIntensity: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aProfile;
      attribute vec2 aTwinkle;
      uniform float uPixelHeight, uRadius, uCloudCover, uTime, uTwinkleTime, uStarIntensity;
      varying float vFlux, vTint, vRays, vHaze;
      ${polarNightAirGLSL}
      void main() {
        // Strip translation so a dolly or orbit changes only where we look.
        vec3 view = mat3(viewMatrix) * position;
        gl_Position = projectionMatrix * vec4(view, 1.);
        vec3 ray = position / uRadius;
        float cloudDepth = polarCloudDepth(ray, uTime, uCloudCover);
        // Atmospheric scintillation: calmer at zenith, livelier near the cold horizon.
        float lowAlt = 1.0 - smoothstep(0.06, 0.42, ray.y);
        float scintAmp = mix(0.14, 0.34, lowAlt) * (aProfile.w > 0.3 ? 0.62 : 1.0);
        float scint = 1.0 - scintAmp * (0.5 + 0.5 * sin(uTwinkleTime * aTwinkle.x + aTwinkle.y))
                          * (0.65 + 0.35 * sin(uTwinkleTime * (aTwinkle.x * 1.73) - aTwinkle.y * 0.7));
        float scaleBoost = mix(0.84, 1.06, clamp(uStarIntensity, 0.0, 1.3));
        gl_PointSize = clamp(aProfile.x * scaleBoost * (0.92 + 0.14 * scint) * uPixelHeight / 810., 2.1, 118.);
        vFlux = aProfile.y * scint * uStarIntensity * smoothstep(.010, .108, ray.y) * exp(-cloudDepth - .72 * uCloudCover);
        vHaze = max(1. - smoothstep(.03, .23, ray.y), .50 * (1. - exp(-cloudDepth)));
        vTint = aProfile.z;
        vRays = aProfile.w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vFlux, vTint, vRays, vHaze;

      float rayLight(float along, float across, float reach) {
        float t = abs(along) / reach;
        float width = mix(.148, .043, smoothstep(0., .72, t)) * (1. + .40 * vHaze);
        float crossRay = across / width;
        return exp2(-2.2 * crossRay * crossRay - 4.2 * t * t);
      }

      vec3 spectralColor(float t) {
        // B/A icy blue-white -> F pure white -> G champagne gold -> K/M warm amber
        vec3 blueWhite = vec3(0.56, 0.78, 1.06);
        vec3 pureWhite = vec3(0.95, 0.97, 1.02);
        vec3 warmGold = vec3(1.04, 0.87, 0.62);
        vec3 amberRed = vec3(1.06, 0.68, 0.44);
        if (t < 0.38) return mix(blueWhite, pureWhite, t / 0.38);
        if (t < 0.74) return mix(pureWhite, warmGold, (t - 0.38) / 0.36);
        return mix(warmGold, amberRed, (t - 0.74) / 0.26);
      }

      void main() {
        vec2 p = (vec2(gl_PointCoord.x, 1. - gl_PointCoord.y) - .5) * 2.;
        float rr = dot(p, p);
        if (rr >= 1.0) discard;
        float edge = 1. - smoothstep(.57, 1., rr);
        if (vRays < .001) {
          vec3 light = spectralColor(vTint);
          float pin = exp2(-6.2 * rr) + 0.16 * exp2(-2.4 * rr);
          gl_FragColor = vec4(light * vFlux * pin, edge);
          return;
        }

        // Expressive four-point starlight rays with realistic spectral glow halo.
        float tilt = .42 * (vTint - .41);
        float c = cos(tilt), s = sin(tilt);
        vec2 q = mat2(c, s, -s, c) * p;
        float spread = 1. + .70 * vHaze;
        float core = exp2(-105. * rr / spread) + .22 * exp2(-22. * rr / spread);
        float longerRay = rayLight(q.y, q.x - .04 * q.y * q.y, q.y > 0. ? .90 : .73);
        float shorterRay = rayLight(q.x, q.y + .035 * q.x * q.x, q.x > 0. ? .61 : .69);
        float rays = (.36 * longerRay + .24 * shorterRay) * vRays * (1. - .64 * vHaze);
        vec3 glowTint = spectralColor(vTint);
        vec3 coreTint = mix(glowTint, vec3(1.0), .62);
        float halo = (.034 + .042 * vHaze) * exp2(-3.8 * rr / spread);
        gl_FragColor = vec4((coreTint * (core + rays) + glowTint * halo) * vFlux, edge);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Distant twinkling stars in the polar night sky';
  points.frustumCulled = false;
  points.renderOrder = -990;

  let targetIntensity = 1.0;
  let currentIntensity = 1.0;

  return {
    points,
    count,
    resize(pixelHeight) { uniforms.uPixelHeight.value = pixelHeight; },
    setIntensity(value) { targetIntensity = value; },
    setSkyConditions(cover, time, dt = 1 / 60) {
      uniforms.uCloudCover.value = cover;
      uniforms.uTime.value = time;
      uniforms.uTwinkleTime.value = reduced.matches ? 0 : time;
      currentIntensity += (targetIntensity - currentIntensity) * (1 - Math.exp(-dt * 4.0));
      uniforms.uStarIntensity.value = currentIntensity;
    },
  };
}
