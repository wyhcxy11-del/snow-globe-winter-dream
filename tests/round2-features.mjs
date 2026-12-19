import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { createMiniatureTrain } from '../src/components/MiniatureTrain.js';
import { createBrassPlaque } from '../src/components/BrassPlaque.js';
import { createThemeController, THEMES } from '../src/systems/Themes.js';
import { parseGreetingParams, buildShareUrl, DEFAULT_GREETING } from '../src/systems/GreetingShare.js';
import { CAMERA_PRESETS, createInteraction } from '../src/systems/Interaction.js';

// 1. Themes controller smooth transition across all 4 polar themes
const themeCtrl = createThemeController('polar');
assert.equal(themeCtrl.mode, 'polar');
for (const id of Object.keys(THEMES)) {
  themeCtrl.select(id);
  assert.equal(themeCtrl.mode, id);
  for (let i = 0; i < 180; i++) themeCtrl.update(1 / 60);
  const expected = THEMES[id];
  assert.ok(Math.abs(themeCtrl.current.auroraBoost - expected.auroraBoost) < 0.02, `theme ${id} auroraBoost settles`);
  assert.ok(Math.abs(themeCtrl.current.skyTint.x - expected.skyTint[0]) < 0.02, `theme ${id} skyTint settles`);
}

// 2. Greeting URL parsing, sanitization, and clean share URL generation (never leaking ?k=)
const parsed = parseGreetingParams('?msg=%E5%B9%B3%E5%AE%89%E5%96%9C%E4%B9%90&from=Alice&theme=dawn&light=chase&weather=heavy');
assert.equal(parsed.message, '平安喜乐');
assert.equal(parsed.signature, 'Alice');
assert.equal(parsed.theme, 'dawn');
assert.equal(parsed.light, 'chase');
assert.equal(parsed.weather, 'heavy');

const fallback = parseGreetingParams('?theme=invalid&light=unknown');
assert.equal(fallback.message, DEFAULT_GREETING);
assert.equal(fallback.theme, null);
assert.equal(fallback.light, null);

const share = buildShareUrl({
  baseHref: 'https://html.cafe/x12345678?k=secret_private_key&fogDebug=1',
  message: '冬夜安暖',
  signature: 'Bob',
  theme: 'aurora',
  light: 'breathe',
  weather: 'heavy',
});
assert.ok(!share.includes('secret_private_key'), 'private ?k= token is stripped from share URL');
assert.ok(!share.includes('fogDebug'), 'dev debug params are stripped from share URL');
const reparsed = parseGreetingParams(new URL(share).search);
assert.deepEqual(reparsed, { message: '冬夜安暖', signature: 'Bob', theme: 'aurora', light: 'breathe', weather: 'heavy' });

// 3. Miniature train track bounds (strictly inside glass dome) & movement toggle
const train = createMiniatureTrain({ mobile: false });
assert.ok(train.trackLength > 8 && train.trackLength < 12, 'track circumference is physically realistic');
assert.ok(train.maxRadius <= 1.62, `track maxRadius ${train.maxRadius.toFixed(3)} stays safely inside glass sphere`);
for (let i = 0; i < 120; i++) {
  const p = train.trackCurve.getPointAt(i / 120);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z), 'track coordinates are finite');
  // Verify inside glass sphere (center y=2.15, R=2.12) with comfortable wall clearance
  const glassDist = Math.hypot(p.x, p.y - 2.15, p.z);
  assert.ok(glassDist < 2.06, `track point distance ${glassDist.toFixed(3)} to glass center stays inside 2.12 dome`);
}
const startPos = train.getLocoPosition(new Vector3());
for (let i = 0; i < 60; i++) train.update(i / 60, 1 / 60);
const movedPos = train.getLocoPosition(new Vector3());
assert.ok(movedPos.distanceTo(startPos) > 0.12, 'locomotive advances smoothly along track');
assert.equal(train.toggleRunning(), false, 'train pauses cleanly');
for (let i = 0; i < 180; i++) train.update(1 + i / 60, 1 / 60);
const stoppedA = train.getLocoPosition(new Vector3());
for (let i = 0; i < 30; i++) train.update(4 + i / 60, 1 / 60);
const stoppedB = train.getLocoPosition(new Vector3());
assert.ok(stoppedB.distanceTo(stoppedA) < 0.002, 'paused locomotive decelerates to rest');

// 4. Curved brass plaque initializes and updates cleanly in headless Node
const plaque = createBrassPlaque({ message: '圣诞快乐', signature: 'Antigravity' });
assert.equal(plaque.message, '圣诞快乐');
assert.equal(plaque.signature, 'Antigravity');
plaque.setText('冬夜顺遂', '友人');
assert.equal(plaque.message, '冬夜顺遂');
assert.equal(plaque.signature, '友人');

// 5. Train camera preset + M/B keyboard shortcuts
assert.ok('train' in CAMERA_PRESETS, 'train camera preset registered');
class MiniCanvas extends EventTarget {
  clientWidth = 1280; clientHeight = 720; style = {};
  getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; }
  focus() {} setPointerCapture() {} hasPointerCapture() { return false; }
  send(type, fields) { this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields)); }
}
const canvas = new MiniCanvas();
let showers = 0, audioToggles = 0;
const interaction = createInteraction({
  canvas, camera: new PerspectiveCamera(36, 16 / 9, 0.1, 90), pivot: new Group(), targets: [],
  onShake() {}, onMeteorShower: () => showers++, onAudioToggle: () => audioToggles++,
});
interaction.resize(new Vector3(0, 1, 9.55));
canvas.send('keydown', { key: '4' });
canvas.send('keydown', { key: 'm' });
canvas.send('keydown', { key: 'b' });
assert.equal(interaction.state.preset, 'train', 'key 4 selects train preset');
assert.equal(showers, 1, 'key M triggers meteor shower');
assert.equal(audioToggles, 1, 'key B toggles music box');
interaction.dispose();

console.log('PASS: themes, greeting share URLs, miniature train bounds/motion, brass plaque, train preset & hotkeys');
