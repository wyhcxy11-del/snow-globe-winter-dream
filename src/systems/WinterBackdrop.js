import * as THREE from 'three';
import { polarAuroraGLSL } from './PolarAurora.js';
import { polarNightAirGLSL } from './PolarNightAir.js';
import { createPolarStars } from './PolarStars.js';
import { createPolarConstellations } from './PolarConstellations.js';
import { createShootingStars } from './ShootingStars.js';

export const STAR_MODE_ORDER = ['constellations', 'milkyway', 'subtle'];
export const STAR_MODE_LABELS = {
  constellations: '星河星座',
  milkyway: '纯净星河',
  subtle: '静谧夜空',
};

const STAR_MODE_CONFIG = {
  constellations: { starIntensity: 1.08, milkyWay: 1.0, constellations: 1.0 },
  milkyway: { starIntensity: 1.08, milkyWay: 1.0, constellations: 0.0 },
  subtle: { starIntensity: 0.44, milkyWay: 0.22, constellations: 0.0 },
};

// The camera and the PMREM capture look into the same distant light field.
// Direction is measured in world space, independent of the rotating miniature.
export function createWinterBackdrop({ reflection = false, mobile = false } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uAuroraTime: { value: 0 },
    uReflection: { value: reflection ? 1 : 0 },
    uCloudCover: { value: 0 },
    uSkyTint: { value: new THREE.Vector3(1, 1, 1) },
    uHorizonGlow: { value: new THREE.Vector3(0, 0, 0) },
    uMilkyWayTint: { value: new THREE.Vector3(0.76, 0.88, 1.12) },
    uMilkyWayBoost: { value: 1.0 },
    uAuroraA: { value: new THREE.Vector3(0.095, 0.253, 0.197) },
    uAuroraB: { value: new THREE.Vector3(0.072, 0.157, 0.225) },
    uAuroraC: { value: new THREE.Vector3(0.140, 0.112, 0.211) },
    uAuroraBoost: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false,
    defines: { AURORA_STEPS: reflection ? 14 : mobile ? 15 : 24 },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
      }`,
    fragmentShader: `
      varying vec3 vWorld;
      uniform float uTime, uAuroraTime, uReflection, uCloudCover, uAuroraBoost, uMilkyWayBoost;
      uniform vec3 uSkyTint, uHorizonGlow, uMilkyWayTint, uAuroraA, uAuroraB, uAuroraC;

      ${polarAuroraGLSL}
      ${polarNightAirGLSL}

      // Procedural 360-degree Milky Way galaxy band with organic nebula clouds,
      // dark interstellar dust rift, and delicate micro-stardust sheen.
      vec3 polarMilkyWay(vec3 d) {
        float aboveHorizon = smoothstep(0.015, 0.145, d.y);
        if (aboveHorizon <= 0.001 || uMilkyWayBoost <= 0.002) return vec3(0.0);
        // Shared tilted galactic plane normal matching PolarStars.js
        vec3 galN = normalize(vec3(-0.34, 0.92, 0.17));
        vec3 galU = normalize(cross(vec3(0.0, 1.0, 0.0), galN));
        vec3 galV = normalize(cross(galN, galU));
        float lat = dot(d, galN);
        float lon = atan(dot(d, galV), dot(d, galU));

        // 3D domain-warped FBM along the galactic coordinates (seamless across 360°)
        vec3 p = d * 4.6 + vec3(1.8, -2.3, 4.1);
        float n1 = nightNoise(p);
        float n2 = nightNoise(p * 2.15 + vec3(3.4, -1.7, 2.2));
        float n3 = nightNoise(p * 4.60 + vec3(-4.1, 5.2, 1.3));
        float fbm = 0.56 * n1 + 0.30 * n2 + 0.14 * n3;

        float warpedLat = lat + (fbm - 0.5) * 0.135;
        float wideBand = exp(-pow(warpedLat / 0.23, 2.0));
        float coreBand = exp(-pow(warpedLat / 0.102, 2.0));

        // Interstellar dark dust rift carving organically along the galactic heart
        float riftNoise = nightNoise(d * 8.4 + vec3(7.1, 2.4, -3.6));
        float riftOffset = (riftNoise - 0.5) * 0.072;
        float darkRift = exp(-pow((warpedLat + riftOffset) / 0.040, 2.0)) * smoothstep(0.30, 0.72, n2);

        // Brighter galactic core sector arching across the front-upper sky
        float coreSector = 0.62 + 0.38 * (0.5 + 0.5 * cos(lon + 1.15));
        float knots = smoothstep(0.32, 0.78, fbm);

        vec3 outerNebula = vec3(0.036, 0.056, 0.112) * wideBand * (0.54 + 0.88 * knots);
        vec3 innerGlow = vec3(0.064, 0.088, 0.152) * coreBand * (0.48 + 0.96 * n2) * coreSector;
        vec3 warmDust = vec3(0.056, 0.042, 0.032) * coreBand * smoothstep(0.40, 0.80, n1) * coreSector;

        // Subtle high-frequency cosmic stardust powder inside the galactic band
        float dustPowder = pow(nightNoise(d * 31.0 + vec3(11.3, 4.7, -8.2)), 3.8) * coreBand * 0.078;

        vec3 galaxy = (outerNebula + innerGlow + warmDust + vec3(0.78, 0.88, 1.04) * dustPowder);
        galaxy *= (1.0 - 0.68 * darkRift);
        return galaxy * uMilkyWayTint * aboveHorizon * uMilkyWayBoost;
      }

      // Photographic 3D ray-traced lunar sphere: multi-octave basalt maria,
      // micro-crater relief shading along a real 3D curved terminator,
      // Lommel-Seeliger regolith reflectance, and misty polar ice-crystal halo.
      float lunarRelief(vec3 q) {
        float c1 = nightNoise(q * 7.8 + vec3(3.1, -2.4, 1.9));
        float c2 = nightNoise(q * 17.5 + vec3(-5.2, 4.3, 2.7));
        float c3 = nightNoise(q * 34.0 + vec3(1.8, 6.1, -4.4));
        return 0.52 * c1 + 0.32 * c2 + 0.16 * c3;
      }

      vec3 applyPolarMoon(vec3 skyCol, vec3 d, float transmission) {
        vec3 moonDir = normalize(vec3(0.39, 0.142, -1.0));
        vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
        vec3 moonUp = cross(moonDir, moonRight);
        float cosA = dot(d, moonDir);
        if (cosA < 0.84) return skyCol;

        vec2 p = vec2(dot(d, moonRight), dot(d, moonUp));
        float r = length(p);
        float moonR = 0.0175;
        float atten = transmission * exp(-1.05 * uCloudCover) * mix(1.0, 0.40, uReflection);

        // Soft misty atmospheric lunar halo offset gently toward the sunlit hemisphere
        vec2 haloP = p - vec2(-moonR * 0.22, moonR * 0.07);
        float hr = length(haloP);
        float innerHalo = exp(-pow(hr / (moonR * 2.3), 2.0)) * 0.15;
        float midHalo = exp(-pow(hr / (moonR * 5.6), 2.0)) * 0.044;
        float iceRing = exp(-pow((hr - moonR * 4.2) / (moonR * 1.45), 2.0)) * 0.014;
        vec3 haloTint = vec3(0.62, 0.78, 1.02) * uSkyTint;
        vec3 outCol = skyCol + haloTint * (innerHalo + midHalo + iceRing) * atten;

        float discMask = 1.0 - smoothstep(moonR * 0.945, moonR * 1.015, r);
        if (discMask <= 0.001) return outCol;

        // Reconstruct true 3D sphere surface normal
        vec2 u = p / moonR;
        float r2 = min(dot(u, u), 0.999);
        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 N = vec3(u.x, u.y, nz);

        // Multi-scale lunar maria (dark basalt basins) & highland craters in 3D sphere space
        vec3 sp = vec3(N.x * 1.15 - 0.15, N.y * 1.10 + 0.08, N.z);
        float mareField = 0.62 * nightNoise(sp * 2.35 + vec3(1.6, -0.9, 2.4))
                        + 0.38 * nightNoise(sp * 4.90 + vec3(-2.8, 3.2, 1.1));
        // Concentrate prominent dark maria across the upper-left / central lunar face
        float basinBias = smoothstep(-0.35, 0.55, -N.x * 0.45 + N.y * 0.55 + 0.20);
        float mare = smoothstep(0.45, 0.68, mareField + basinBias * 0.10);

        // Finite-difference crater relief normal perturbation (dramatic along the 3D terminator!)
        float eps = 0.045;
        float h0 = lunarRelief(sp);
        float hx = lunarRelief(sp + vec3(eps, 0.0, 0.0));
        float hy = lunarRelief(sp + vec3(0.0, eps, 0.0));
        vec3 Nbumped = normalize(N + vec3(h0 - hx, h0 - hy, 0.0) * 1.35);

        // 3D directional sunlight (~72% waxing gibbous phase, facing toward the snow globe)
        vec3 sunDir = normalize(vec3(-0.78, 0.24, 0.58));
        float ndlGeom = dot(N, sunDir);
        float ndlBump = max(0.0, dot(Nbumped, sunDir));
        float ndv = max(0.06, N.z);

        // Lommel-Seeliger real lunar regolith scattering + soft terminator relief feather
        float terminator = smoothstep(-0.04, 0.22, ndlGeom + (h0 - 0.5) * 0.08);
        float lommel = (ndlBump / (ndlBump + ndv * 0.72 + 0.07)) * terminator;

        // Authentic lunar albedo: cool dusty highlands vs darker basalt maria + tiny bright crater rays
        vec3 highlandCol = vec3(0.95, 0.94, 0.91);
        vec3 mareCol = vec3(0.47, 0.50, 0.57);
        float microRay = smoothstep(0.68, 0.88, h0) * (1.0 - mare) * 0.14;
        vec3 albedo = mix(highlandCol, mareCol, mare) + vec3(microRay);

        // Subtle limb softening + whisper-faint sky-blended earthshine on the shadow side
        float limbSoft = smoothstep(0.0, 0.30, nz);
        vec3 litSurface = albedo * (0.12 + 1.52 * lommel) * mix(0.76, 1.0, limbSoft) * uSkyTint;
        vec3 darkSurface = mix(skyCol, vec3(0.045, 0.068, 0.105) * uSkyTint, 0.38);

        // Blend physically: lit side gleams clearly; shadowed limb merges gracefully into night sky
        float phaseVis = smoothstep(-0.08, 0.18, ndlGeom);
        vec3 moonCol = mix(darkSurface, litSurface, phaseVis);
        // Atmospheric extinction dims the moon realistically behind storm clouds
        moonCol = mix(skyCol, moonCol, clamp(atten, 0.0, 1.0));
        return mix(outCol, moonCol, discMask);
      }

      void main() {
        vec3 d = normalize(vWorld-cameraPosition);
        float transmission = exp(-polarCloudDepth(d, uAuroraTime, uCloudCover));
        vec3 night = polarTwilight(d, uTime, uCloudCover, transmission) * uSkyTint;
        float horizonBand = exp(-pow((d.y - 0.035) / 0.18, 2.0));
        night += uHorizonGlow * horizonBand * (0.55 + 0.45 * transmission);
        vec3 milkyWay = polarMilkyWay(d);
        night += milkyWay * transmission * exp(-1.15 * uCloudCover) * mix(1.0, 0.30, uReflection);
        night = applyPolarMoon(night, d, transmission);
        vec3 aurora = polarAurora(d, uAuroraTime, AURORA_STEPS);
        night += aurora * transmission * exp(-.85 * uCloudCover) * mix(1., .14, uReflection);
        // The shaded sky hemisphere and lit snow beneath it also light metals
        // and the glass. Only the environment capture needs its ground hemisphere.
        float ground = smoothstep(.03,.49,-d.y)*uReflection;
        vec3 reflectedSnow = vec3(.32,.40,.51)*(.70+.30*max(-d.x,0.));
        vec3 colour = mix(night,reflectedSnow,ground);
        colour += (nightHash(vec3(gl_FragCoord.xy,1.))-.5)*.00030;
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(52,36,20), material);
  mesh.name='Distant blue-hour sky'; mesh.renderOrder=-1000;
  const stars = reflection ? null : createPolarStars({ mobile });
  if (stars) mesh.add(stars.points);
  const constellations = reflection ? null : createPolarConstellations();
  if (constellations) mesh.add(constellations.lines);
  const shootingStars = reflection ? null : createShootingStars();
  if (shootingStars) mesh.add(shootingStars.group);

  let starMode = 'constellations';
  let targetMilkyWay = STAR_MODE_CONFIG.constellations.milkyWay;
  let currentMilkyWay = targetMilkyWay;

  function setStarMode(mode) {
    if (!(mode in STAR_MODE_CONFIG)) return;
    starMode = mode;
    const cfg = STAR_MODE_CONFIG[mode];
    targetMilkyWay = cfg.milkyWay;
    stars?.setIntensity(cfg.starIntensity);
    constellations?.setVisibility(cfg.constellations);
  }
  setStarMode('constellations');

  function cycleStarMode() {
    const next = STAR_MODE_ORDER[(STAR_MODE_ORDER.indexOf(starMode) + 1) % STAR_MODE_ORDER.length];
    setStarMode(next);
    return { mode: starMode, label: STAR_MODE_LABELS[starMode] };
  }

  return {
    mesh,
    stars,
    constellations,
    get starMode() { return starMode; },
    get starModeLabel() { return STAR_MODE_LABELS[starMode]; },
    setStarMode,
    cycleStarMode,
    setTheme(theme) {
      if (!theme) return;
      uniforms.uSkyTint.value.copy(theme.skyTint);
      uniforms.uHorizonGlow.value.copy(theme.horizonGlow);
      if (theme.milkyWayTint) uniforms.uMilkyWayTint.value.copy(theme.milkyWayTint);
      uniforms.uAuroraA.value.copy(theme.auroraA);
      uniforms.uAuroraB.value.copy(theme.auroraB);
      uniforms.uAuroraC.value.copy(theme.auroraC);
      uniforms.uAuroraBoost.value = theme.auroraBoost;
    },
    triggerMeteorShower() {
      shootingStars?.triggerShower();
    },
    update(time, cloudCover = 0, auroraTime = time, dt = 1 / 60) {
      uniforms.uTime.value = time;
      uniforms.uAuroraTime.value = auroraTime;
      uniforms.uCloudCover.value = cloudCover;
      currentMilkyWay += (targetMilkyWay - currentMilkyWay) * (1 - Math.exp(-dt * 4.0));
      uniforms.uMilkyWayBoost.value = currentMilkyWay;
      stars?.setSkyConditions(cloudCover, auroraTime, dt);
      constellations?.update(cloudCover, auroraTime, dt);
      shootingStars?.update(dt, cloudCover);
    },
    resize(pixelHeight) { stars?.resize(pixelHeight); },
  };
}
