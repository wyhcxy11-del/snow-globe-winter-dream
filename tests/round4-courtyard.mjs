import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { createExteriorChristmasTree } from '../src/components/ExteriorChristmasTree.js';
import { createWinterStag } from '../src/components/WinterStag.js';
import { createWinterStreetLamp } from '../src/components/WinterStreetLamp.js';
import { createPolarConstellations, CONSTELLATION_STARS } from '../src/systems/PolarConstellations.js';
import { createPolarStars } from '../src/systems/PolarStars.js';
import { createWinterBackdrop } from '../src/systems/WinterBackdrop.js';
import { createPolarFireworks } from '../src/systems/PolarFireworks.js';
import { createGlass } from '../src/components/Glass.js';
import { createChristmasTree } from '../src/components/ChristmasTree.js';
import { CAMERA_PRESETS, createInteraction } from '../src/systems/Interaction.js';

const contacts = [];

// 1. Monumental polar blue-spruce exterior Christmas tree (distinct design, plaza-scale height & interactive ceremony)
const extTree = createExteriorChristmasTree({ mobile: false, contacts });
assert.ok(extTree.height >= 6.6 && extTree.height <= 7.4, 'exterior blue-spruce towers monumentally above snow globe (~6.85)');
assert.ok(extTree.radius >= 2.4, 'exterior blue-spruce has sweeping plaza-scale skirt (~2.52)');
assert.equal(extTree.treeGroup.userData.interactive, 'exterior-tree', 'exterior tree exposes picking tag');
assert.equal(extTree.starGroup.userData.interactive, 'exterior-star', 'Moravian star exposes independent picking tag');
assert.equal(extTree.giftsGroup.userData.interactive, 'exterior-gifts', 'outdoor gifts expose independent picking tag');
const treeDist = Math.hypot(extTree.position.x, extTree.position.z);
assert.ok(treeDist - extTree.radius > 3.0, 'giant exterior tree still clears the 2.12 snow globe glass dome generously');
assert.ok(contacts.length >= 12, 'exterior tree and 6 outdoor gift parcels register snow contact shadows');
extTree.setLightMode('chase');
assert.equal(extTree.lightMode, 'chase', 'exterior tree syncs garland light modes');
const cycled = extTree.cycleLightMode();
assert.equal(cycled.mode, 'aurora', 'exterior tree cycles into bespoke aurora light mode');
assert.ok(extTree.activeSparkles > 0, 'cycling exterior tree launches ceremonial starfall sparkles');
const fortune = extTree.bounceGifts();
assert.ok(typeof fortune === 'string' && fortune.length > 4, 'bouncing outdoor gifts yields a poetic winter fortune');
assert.equal(extTree.giftBounceActive, true, 'bouncing gifts activates elastic hop');
extTree.triggerStarPulse();
for (let i = 0; i < 10; i++) extTree.update(1.5 + i / 60, 1 / 60);
assert.ok(extTree.light.intensity > 0.5, 'exterior tree emits outdoor snow glow');

// 2. Graceful winter stag standing beside tree gazing toward the snow globe + bow greeting
const beforeStagContacts = contacts.length;
const stag = createWinterStag({ contacts });
assert.equal(stag.group.userData.interactive, 'stag', 'winter stag exposes picking tag');
const stagDist = Math.hypot(stag.position.x, stag.position.z);
assert.ok(stagDist > 2.18 && stagDist < 3.0, 'winter stag stands cleanly between the grand tree and pedestal');
assert.ok(contacts.length >= beforeStagContacts + 5, 'winter stag registers 4 hoof + body snow contact shadows');
const headBefore = stag.headRig.rotation.y;
stag.greet();
assert.equal(stag.isGreeting, true, 'winter stag activates courtly bow greeting');
stag.update(2.4, 0.35);
assert.notEqual(stag.headRig.rotation.y, headBefore, 'winter stag animates serene head & greeting movement');

// 3. Victorian wrought-iron winter street lamp balancing the right-rear snowbank + 4-mode gas flame
const beforeLampContacts = contacts.length;
const lamp = createWinterStreetLamp({ contacts });
assert.equal(lamp.group.userData.interactive, 'street-lamp', 'street lamp exposes picking tag');
assert.ok(lamp.position.x > 3.0 && lamp.position.z < -1.0, 'street lamp balances the right-rear snowbank');
assert.ok(contacts.length > beforeLampContacts, 'street lamp registers base snow contact shadow');
assert.equal(lamp.mode, 'warm');
assert.equal(lamp.isBright, false);
lamp.activate();
assert.equal(lamp.mode, 'hearth', 'activate toggles hearth bright glow');
assert.equal(lamp.isBright, true, 'street lamp toggles bright warm glow');
const baseIntensity = lamp.light.intensity;
for (let i = 0; i < 60; i++) lamp.update(i / 60, 1 / 60, { wind: 1.4, gust: 0.6 });
assert.ok(lamp.light.intensity > baseIntensity + 1.0, 'hearth mode boosts warm amber street lamp pool');
assert.ok(Math.abs(lamp.wreathRig.rotation.z) > 0.001, 'holly wreath swings under clicks and winter wind');
const moon = lamp.cycleMode();
assert.equal(moon.mode, 'moonlit', 'street lamp cycles to gothic moonlit gas flame');
for (let i = 0; i < 80; i++) lamp.update(1 + i / 60, 1 / 60);
assert.ok(lamp.light.color.b > lamp.light.color.r, 'moonlit mode shifts gas-lamp light tint to cool ice-blue');
const dark = lamp.cycleMode();
assert.equal(dark.mode, 'off', 'street lamp cycles cleanly to extinguished quiet night mode');
assert.equal(dark.isLit, false);
for (let i = 0; i < 120; i++) lamp.update(3 + i / 60, 1 / 60);
assert.ok(lamp.light.intensity < 0.08, 'extinguished street lamp smoothly dims light pool to near zero');

// 4. Wide courtyard camera preset, Layer 1 raycasting & K/G shortcuts
assert.ok('courtyard' in CAMERA_PRESETS, 'courtyard wide camera preset registered');
class MiniCanvas extends EventTarget {
  clientWidth = 1280; clientHeight = 720; style = {};
  getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; }
  focus() {} setPointerCapture() {} hasPointerCapture() { return false; }
  send(type, fields) { this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields)); }
}
const canvas = new MiniCanvas();
const camera = new PerspectiveCamera(36, 16 / 9, 0.1, 90);
let lampHotkeyCount = 0, giftHotkeyCount = 0, starHotkeyCount = 0, fwHotkeyCount = 0, lampClickCount = 0;
const streetLampTarget = { group: lamp.group, activate() { lampClickCount++; } };
const interaction = createInteraction({
  canvas, camera, pivot: new Group(), targets: [streetLampTarget],
  onShake() {},
  onStreetLampCycle() { lampHotkeyCount++; },
  onGiftSurprise() { giftHotkeyCount++; },
  onStarModeCycle() { starHotkeyCount++; },
  onFireworks() { fwHotkeyCount++; },
});
// Simulate VolumetricSnowPass moving exterior courtyard props (and their picking proxies) to Layer 1
lamp.group.traverse(o => o.layers.set(1));
interaction.resize(new Vector3(0, 0.9, 12.85));
lamp.group.updateMatrixWorld(true);
// Project lamp lantern center to screen coordinates and click it on Layer 1
const lampScreen = lamp.position.clone().add(new Vector3(0, 2.2, 0)).project(camera);
const clickX = (lampScreen.x * 0.5 + 0.5) * 1280;
const clickY = (-lampScreen.y * 0.5 + 0.5) * 720;
canvas.send('pointermove', { pointerId: 1, clientX: clickX, clientY: clickY, pointerType: 'mouse' });
assert.equal(canvas.style.cursor, 'pointer', 'hovering Layer 1 exterior street lamp sets pointer cursor');
canvas.send('pointerdown', { pointerId: 1, button: 0, clientX: clickX, clientY: clickY, pointerType: 'mouse' });
canvas.send('pointerup', { pointerId: 1, button: 0, clientX: clickX, clientY: clickY, pointerType: 'mouse' });
assert.equal(lampClickCount, 1, 'clicking Layer 1 exterior street lamp triggers activate()');
canvas.send('keydown', { key: '7' });
assert.equal(interaction.state.preset, 'courtyard', 'key 7 selects wide courtyard panorama');
canvas.send('keydown', { key: 'k' });
canvas.send('keydown', { key: 'g' });
canvas.send('keydown', { key: 's' });
canvas.send('keydown', { key: 'f' });
assert.equal(lampHotkeyCount, 1, 'key K triggers street lamp cycle');
assert.equal(giftHotkeyCount, 1, 'key G triggers outdoor gift surprise');
assert.equal(starHotkeyCount, 1, 'key S triggers starry sky mode cycle');
assert.equal(fwHotkeyCount, 1, 'key F triggers Christmas fireworks salvo');
interaction.dispose();

// 5. 360° Polar Starry Sky, Milky Way & Winter Constellations
const constellations = createPolarConstellations();
assert.equal(constellations.count, 4, '4 iconic winter constellations built');
assert.ok(CONSTELLATION_STARS.length >= 24, 'all winter constellation anchor stars exported');
const desktopStars = createPolarStars({ mobile: false });
const mobileStars = createPolarStars({ mobile: true });
assert.ok(desktopStars.count >= 5200, 'desktop starry sky renders >= 5200 stars');
assert.ok(mobileStars.count < desktopStars.count && mobileStars.count >= 3200, 'mobile starry sky adapts star budget');
const backdrop = createWinterBackdrop({ mobile: false });
assert.equal(backdrop.starMode, 'constellations', 'backdrop defaults to constellations + Milky Way mode');
assert.equal(backdrop.cycleStarMode().mode, 'milkyway', 'star mode cycles cleanly to pure milkyway');
assert.equal(backdrop.cycleStarMode().mode, 'subtle', 'star mode cycles cleanly to subtle night sky');
for (let i = 0; i < 90; i++) backdrop.update(i / 60, 0, i / 60, 1 / 60);
assert.ok(backdrop.constellations.opacity < 0.05, 'constellation lines smoothly fade out in subtle mode');

// 6. 3D Polar Fireworks lifecycle, Glass Rim Frost & Lossless Mobile LOD
let launches = 0, bursts = 0;
const fw = createPolarFireworks({
  mobile: false,
  onLaunch() { launches++; },
  onBurst() { bursts++; },
});
fw.launchSalvo(3);
assert.equal(fw.activeCount, 3, 'fireworks salvo queues 3 concurrent shells');
for (let i = 0; i < 120; i++) fw.update(i / 60, 1 / 60);
assert.equal(launches, 3, 'all 3 fireworks launch cleanly');
assert.ok(bursts >= 2, 'ascending fireworks ignite spherical bursts');
for (let i = 0; i < 260; i++) fw.update(2 + i / 60, 1 / 60);
assert.equal(fw.activeCount, 0, 'finished fireworks clean up to idle');

const desktopGlass = createGlass({ mobile: false });
const mobileGlass = createGlass({ mobile: true });
assert.ok(
  mobileGlass.children[0].geometry.index.count < desktopGlass.children[0].geometry.index.count * 0.55,
  'mobile glass dome cuts redundant high-density subdivisions',
);
mobileGlass.setFrost(0.86);
for (let i = 0; i < 90; i++) mobileGlass.update(1 / 60);
assert.ok(mobileGlass.frost > 0.65, 'blizzard glass frost ramps smoothly');

const desktopTree = createChristmasTree({ height: 2.9, radius: 0.99, seed: 73, detailScale: 1 });
const mobileTree = createChristmasTree({ height: 2.9, radius: 0.99, seed: 73, detailScale: 0.62 });
const countTris = root => {
  let tris = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const base = o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
    tris += base * (o.isInstancedMesh ? o.count : 1);
  });
  return tris;
};
assert.ok(countTris(mobileTree.group) < countTris(desktopTree.group) * 0.60, 'mobile detailScale cuts interior tree triangles by >40%');

console.log('PASS: courtyard interactions, starry sky, crescent moon, 3D fireworks, glass frost & mobile LOD');
