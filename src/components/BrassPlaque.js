import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PLAQUE_RADIUS = 1.648;
const PLAQUE_Y = 0.642;
const ARC_SPAN = 0.50; // radians (~28.6 deg) on the front (+Z) of the walnut pedestal
const PLATE_HEIGHT = 0.225;

/** Builds a curved rectangular cylindrical-patch geometry facing +Z with outward normals and clean UVs. */
function makeCurvedPatch(radius, height, arcSpan, segX = 32, segY = 6) {
  const positions = [], normals = [], uvs = [], indices = [];
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = (v - 0.5) * height;
    // Slight vertical belly curve matching the lathe frieze contour
    const r = radius + Math.cos((v - 0.5) * Math.PI) * 0.008;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const theta = (u - 0.5) * arcSpan;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      positions.push(sinT * r, y, cosT * r);
      normals.push(sinT, 0, cosT);
      uvs.push(u, v);
    }
  }
  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Builds a thick curved shell (front + back + 4 beveled walls) so the plaque has real physical depth from every angle. */
function makeCurvedBox(outerR, innerR, height, arcSpan, segX = 28) {
  const geo = new THREE.CylinderGeometry(outerR, outerR, height, segX, 1, true, -arcSpan / 2, arcSpan);
  // Add a subtle curved rim strip on top/bottom/sides via a thicker backing shell
  const back = new THREE.CylinderGeometry(innerR, innerR, height * 1.04, segX, 1, false, -arcSpan / 2, arcSpan);
  back.dispose();
  return geo;
}

/** Curved antique-brass engraved nameplate mounted flush on the front of the carved walnut pedestal. */
export function createBrassPlaque({ message = 'Merry Christmas', signature = '' } = {}) {
  const group = new THREE.Group();
  group.name = 'Engraved antique brass pedestal plaque';
  group.position.y = PLAQUE_Y;

  const hasCanvas = typeof document !== 'undefined';
  const colorCanvas = hasCanvas ? document.createElement('canvas') : null;
  const bumpCanvas = hasCanvas ? document.createElement('canvas') : null;
  if (colorCanvas && bumpCanvas) {
    colorCanvas.width = bumpCanvas.width = 1024;
    colorCanvas.height = bumpCanvas.height = 300;
  }

  const colorTex = colorCanvas ? new THREE.CanvasTexture(colorCanvas) : null;
  const bumpTex = bumpCanvas ? new THREE.CanvasTexture(bumpCanvas) : null;
  if (colorTex) {
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = 4;
  }
  if (bumpTex) {
    bumpTex.anisotropy = 4;
  }

  function renderEngraving(msgText, sigText) {
    if (!colorCanvas || !bumpCanvas) return;
    const cleanMsg = (msgText || 'Merry Christmas').trim() || 'Merry Christmas';
    const cleanSig = (sigText || '').trim();

    const ctx = colorCanvas.getContext('2d');
    const bctx = bumpCanvas.getContext('2d');
    const w = colorCanvas.width, h = colorCanvas.height;

    // 1. Brushed antique brass gradient & fine horizontal lathe grain
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#96723e');
    grad.addColorStop(0.24, '#cfa866');
    grad.addColorStop(0.50, '#dfbd7c');
    grad.addColorStop(0.76, '#bc9251');
    grad.addColorStop(1, '#8b6634');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle dark vignette at edges for hand-rubbed patina
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, w * 0.55);
    vig.addColorStop(0, 'rgba(255,244,210,0.12)');
    vig.addColorStop(1, 'rgba(34,20,8,0.40)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Fine brushed metal streaks
    for (let y = 0; y < h; y += 2) {
      const v = Math.sin(y * 1.73) * 0.5 + 0.5;
      ctx.fillStyle = v > 0.5 ? 'rgba(255,238,196,0.035)' : 'rgba(38,24,10,0.04)';
      ctx.fillRect(0, y, w, 1);
    }

    // Bump base (mid-high raised brass surface)
    bctx.fillStyle = '#cfcfcf';
    bctx.fillRect(0, 0, w, h);

    // 2. Engraved double hairline ornamental border
    ctx.strokeStyle = '#3b2511';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 22, w - 52, h - 44);
    ctx.strokeStyle = 'rgba(255,236,192,0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 28, w - 64, h - 56);

    bctx.strokeStyle = '#404040';
    bctx.lineWidth = 5;
    bctx.strokeRect(26, 22, w - 52, h - 44);

    // Corner filigree diamonds
    for (const [cx, cy] of [[52, 46], [w - 52, 46], [52, h - 46], [w - 52, h - 46]]) {
      ctx.fillStyle = '#472d14';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Adaptive serif typography for English & Chinese characters
    const isCJK = /[\u4e00-\u9fff]/.test(cleanMsg);
    let mainSize = cleanSig ? (isCJK ? 74 : 78) : (isCJK ? 86 : 92);
    const fontStack = isCJK
      ? '"Songti SC", "STSong", SimSun, "Noto Serif CJK SC", Georgia, serif'
      : 'Baskerville, "Palatino Linotype", Georgia, "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';

    // Shrink gracefully if the user enters a longer greeting
    while (mainSize > 34) {
      ctx.font = `600 ${mainSize}px ${fontStack}`;
      if (ctx.measureText(cleanMsg).width <= w - 150) break;
      mainSize -= 4;
    }

    const msgY = cleanSig ? h * 0.41 : h * 0.51;
    // Etched highlight rim (bottom-right bevel) + dark oxidized engraved groove
    ctx.font = `600 ${mainSize}px ${fontStack}`;
    ctx.fillStyle = 'rgba(255, 240, 198, 0.45)';
    ctx.fillText(cleanMsg, w * 0.5 + 1.5, msgY + 2.5);
    ctx.fillStyle = '#2d1a0b';
    ctx.fillText(cleanMsg, w * 0.5, msgY);

    bctx.font = `600 ${mainSize}px ${fontStack}`;
    bctx.fillStyle = '#181818';
    bctx.fillText(cleanMsg, w * 0.5, msgY);

    if (cleanSig) {
      const sigDisplay = cleanSig.startsWith('—') || cleanSig.startsWith('-') ? cleanSig : `— ${cleanSig} —`;
      let sigSize = 46;
      const sigFont = '"Songti SC", "STSong", Baskerville, Georgia, serif';
      while (sigSize > 26) {
        ctx.font = `600 ${sigSize}px ${sigFont}`;
        if (ctx.measureText(sigDisplay).width <= w - 170) break;
        sigSize -= 2;
      }
      const sigY = h * 0.74;
      ctx.font = `600 ${sigSize}px ${sigFont}`;
      ctx.fillStyle = 'rgba(255, 240, 198, 0.52)';
      ctx.fillText(sigDisplay, w * 0.5 + 1.2, sigY + 1.8);
      ctx.fillStyle = '#241407';
      ctx.fillText(sigDisplay, w * 0.5, sigY);

      bctx.font = `600 ${sigSize}px ${sigFont}`;
      bctx.fillStyle = '#1d1d1d';
      bctx.fillText(sigDisplay, w * 0.5, sigY);
    }

    colorTex.needsUpdate = true;
    bumpTex.needsUpdate = true;
  }

  const backingMat = new THREE.MeshStandardMaterial({
    color: '#2c1c12', roughness: 0.72, metalness: 0.18, side: THREE.DoubleSide,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#b48a4a', roughness: 0.32, metalness: 0.84, envMapIntensity: 0.95, side: THREE.DoubleSide,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: 0.0085,
    roughness: 0.36,
    metalness: 0.78,
    envMapIntensity: 0.95,
  });

  // Recessed walnut cushion backing bridges cleanly over the pedestal relief
  const backing = new THREE.Mesh(makeCurvedPatch(PLAQUE_RADIUS - 0.014, PLATE_HEIGHT + 0.032, ARC_SPAN + 0.038, 28, 4), backingMat);
  backing.name = 'Plaque walnut backing';
  backing.castShadow = backing.receiveShadow = true;
  group.add(backing);

  // Batch outer brass frame, curved top/bottom trim bars & 4 corner rivets into 1 draw call
  const brassGeos = [
    makeCurvedPatch(PLAQUE_RADIUS - 0.006, PLATE_HEIGHT + 0.020, ARC_SPAN + 0.024, 28, 4).toNonIndexed(),
  ];
  for (const sy of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20 - 0.5) * (ARC_SPAN + 0.022);
      pts.push(new THREE.Vector3(Math.sin(a) * (PLAQUE_RADIUS + 0.004), sy * (PLATE_HEIGHT * 0.5 + 0.008), Math.cos(a) * (PLAQUE_RADIUS + 0.004)));
    }
    const barGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0065, 6, false);
    brassGeos.push(barGeo.toNonIndexed());
    barGeo.dispose();
  }
  const rivetProto = new THREE.SphereGeometry(0.009, 10, 6).toNonIndexed();
  for (const sa of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const a = sa * (ARC_SPAN * 0.44);
      const r = PLAQUE_RADIUS + 0.008;
      const g = rivetProto.clone().translate(Math.sin(a) * r, sy * (PLATE_HEIGHT * 0.36), Math.cos(a) * r);
      brassGeos.push(g);
    }
  }
  rivetProto.dispose();
  const mergedFrame = new THREE.Mesh(mergeGeometries(brassGeos, false), frameMat);
  mergedFrame.name = 'Plaque antique brass frame and rivets';
  group.add(mergedFrame);
  brassGeos.forEach(g => g.dispose());

  // Engraved curved front nameplate
  const frontPlate = new THREE.Mesh(makeCurvedPatch(PLAQUE_RADIUS, PLATE_HEIGHT, ARC_SPAN, 32, 6), plateMat);
  frontPlate.name = 'Engraved brass nameplate';
  group.add(frontPlate);

  let currentMessage = message;
  let currentSignature = signature;
  renderEngraving(currentMessage, currentSignature);

  return {
    group,
    get message() { return currentMessage; },
    get signature() { return currentSignature; },
    setText(nextMessage, nextSignature = '') {
      currentMessage = (nextMessage || 'Merry Christmas').trim() || 'Merry Christmas';
      currentSignature = (nextSignature || '').trim();
      renderEngraving(currentMessage, currentSignature);
    },
  };
}
