import * as THREE from 'three';

export const THEMES = {
  polar: {
    label: '极夜蓝调',
    bg: 0x030911,
    skyTint: [1, 1, 1],
    horizonGlow: [0, 0, 0],
    milkyWayTint: [0.80, 0.92, 1.18],
    auroraA: [0.095, 0.253, 0.197],
    auroraB: [0.072, 0.157, 0.225],
    auroraC: [0.140, 0.112, 0.211],
    auroraBoost: 1.0,
    fogTint: [1, 1, 1],
    hemiSky: 0xb7cce2,
    hemiGround: 0x66564b,
    key: 0xe2ebff,
    rim: 0xb8cfe6,
    fill: 0xffdfc2,
    snowPool: 0xb3d3eb,
  },
  aurora: {
    label: '极光幻紫',
    bg: 0x070718,
    skyTint: [1.06, 0.92, 1.25],
    horizonGlow: [0.015, 0.008, 0.036],
    milkyWayTint: [0.96, 0.80, 1.28],
    auroraA: [0.072, 0.328, 0.280],
    auroraB: [0.175, 0.130, 0.365],
    auroraC: [0.315, 0.125, 0.335],
    auroraBoost: 1.48,
    fogTint: [0.95, 0.90, 1.20],
    hemiSky: 0xc5b8ee,
    hemiGround: 0x5c4d63,
    key: 0xe1d8ff,
    rim: 0xb49ff2,
    fill: 0xf4d4e8,
    snowPool: 0xa8a0eb,
  },
  hearth: {
    label: '暖金炉火',
    bg: 0x0d0907,
    skyTint: [1.14, 0.98, 0.83],
    horizonGlow: [0.036, 0.019, 0.007],
    milkyWayTint: [1.14, 0.96, 0.82],
    auroraA: [0.265, 0.192, 0.088],
    auroraB: [0.185, 0.135, 0.122],
    auroraC: [0.235, 0.132, 0.145],
    auroraBoost: 1.18,
    fogTint: [1.15, 1.01, 0.85],
    hemiSky: 0xe2ceb4,
    hemiGround: 0x7a5c44,
    key: 0xffead0,
    rim: 0xf2caa4,
    fill: 0xffcfa0,
    snowPool: 0xe5c09b,
  },
  dawn: {
    label: '粉雪黎明',
    bg: 0x110b18,
    skyTint: [1.22, 1.03, 1.14],
    horizonGlow: [0.052, 0.025, 0.038],
    milkyWayTint: [1.12, 0.88, 1.14],
    auroraA: [0.255, 0.172, 0.255],
    auroraB: [0.140, 0.190, 0.295],
    auroraC: [0.320, 0.170, 0.225],
    auroraBoost: 1.24,
    fogTint: [1.15, 1.02, 1.11],
    hemiSky: 0xe8cde2,
    hemiGround: 0x765c69,
    key: 0xffe8f2,
    rim: 0xdebee5,
    fill: 0xffdad5,
    snowPool: 0xddbee3,
  },
};

const toVec3 = arr => new THREE.Vector3(arr[0], arr[1], arr[2]);

/** Smoothly damped polar lighting theme controller across sky, aurora, forest, fog, and lights. */
export function createThemeController(initialId = 'polar') {
  const startId = initialId in THEMES ? initialId : 'polar';
  let mode = startId;

  const base = THEMES[startId];
  const state = {
    bg: new THREE.Color(base.bg),
    skyTint: toVec3(base.skyTint),
    horizonGlow: toVec3(base.horizonGlow),
    milkyWayTint: toVec3(base.milkyWayTint),
    auroraA: toVec3(base.auroraA),
    auroraB: toVec3(base.auroraB),
    auroraC: toVec3(base.auroraC),
    auroraBoost: base.auroraBoost,
    fogTint: toVec3(base.fogTint),
    hemiSky: new THREE.Color(base.hemiSky),
    hemiGround: new THREE.Color(base.hemiGround),
    key: new THREE.Color(base.key),
    rim: new THREE.Color(base.rim),
    fill: new THREE.Color(base.fill),
    snowPool: new THREE.Color(base.snowPool),
  };

  const target = {
    bg: state.bg.clone(),
    skyTint: state.skyTint.clone(),
    horizonGlow: state.horizonGlow.clone(),
    milkyWayTint: state.milkyWayTint.clone(),
    auroraA: state.auroraA.clone(),
    auroraB: state.auroraB.clone(),
    auroraC: state.auroraC.clone(),
    auroraBoost: base.auroraBoost,
    fogTint: state.fogTint.clone(),
    hemiSky: state.hemiSky.clone(),
    hemiGround: state.hemiGround.clone(),
    key: state.key.clone(),
    rim: state.rim.clone(),
    fill: state.fill.clone(),
    snowPool: state.snowPool.clone(),
  };

  function setTarget(id) {
    const t = THEMES[id];
    if (!t) return;
    mode = id;
    target.bg.setHex(t.bg);
    target.skyTint.set(...t.skyTint);
    target.horizonGlow.set(...t.horizonGlow);
    target.milkyWayTint.set(...t.milkyWayTint);
    target.auroraA.set(...t.auroraA);
    target.auroraB.set(...t.auroraB);
    target.auroraC.set(...t.auroraC);
    target.auroraBoost = t.auroraBoost;
    target.fogTint.set(...t.fogTint);
    target.hemiSky.setHex(t.hemiSky);
    target.hemiGround.setHex(t.hemiGround);
    target.key.setHex(t.key);
    target.rim.setHex(t.rim);
    target.fill.setHex(t.fill);
    target.snowPool.setHex(t.snowPool);
  }

  return {
    get mode() { return mode; },
    get current() { return state; },
    select(id) {
      if (id in THEMES) setTarget(id);
    },
    update(dt = 1 / 60) {
      if (!(dt > 0)) return state;
      const blend = 1 - Math.exp(-dt * 3.4);
      state.bg.lerp(target.bg, blend);
      state.skyTint.lerp(target.skyTint, blend);
      state.horizonGlow.lerp(target.horizonGlow, blend);
      state.milkyWayTint.lerp(target.milkyWayTint, blend);
      state.auroraA.lerp(target.auroraA, blend);
      state.auroraB.lerp(target.auroraB, blend);
      state.auroraC.lerp(target.auroraC, blend);
      state.auroraBoost = THREE.MathUtils.lerp(state.auroraBoost, target.auroraBoost, blend);
      state.fogTint.lerp(target.fogTint, blend);
      state.hemiSky.lerp(target.hemiSky, blend);
      state.hemiGround.lerp(target.hemiGround, blend);
      state.key.lerp(target.key, blend);
      state.rim.lerp(target.rim, blend);
      state.fill.lerp(target.fill, blend);
      state.snowPool.lerp(target.snowPool, blend);
      return state;
    },
  };
}
