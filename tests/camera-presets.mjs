import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { CAMERA_PRESETS, createInteraction } from '../src/systems/Interaction.js';

class Canvas extends EventTarget {
  clientWidth = 1280;
  clientHeight = 720;
  style = {};
  getBoundingClientRect() {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }
  focus() {}
  setPointerCapture() {}
  hasPointerCapture() { return false; }
  send(type, fields) {
    this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields));
  }
  pointer(type, x, y, id = 1, pointerType = 'mouse') {
    this.send(type, { clientX: x, clientY: y, pointerId: id, pointerType, button: 0 });
  }
}

const canvas = new Canvas();
const camera = new PerspectiveCamera(36, 16 / 9, .1, 90);
const pivot = new Group();
const targets = ['tree', 'house'].map(name => {
  const group = new Group();
  group.userData.interactive = name;
  return { group, activate() {} };
});
pivot.add(...targets.map(t => t.group));

let shakes = 0, lightCycles = 0, lastPreset = 'overview', lastAuto = false;
const interaction = createInteraction({
  canvas, camera, pivot, targets,
  onShake: () => shakes++,
  onPresetChange: id => { lastPreset = id; },
  onAutoOrbitChange: on => { lastAuto = on; },
  onLightModeCycle: () => lightCycles++,
});

const step = 1 / 60;
let time = 0;
function settle(frames = 220) {
  for (let i = 0; i < frames; i++) {
    time += step;
    interaction.update(time, step);
  }
  camera.updateMatrixWorld();
}

interaction.resize(new Vector3(0, 1, 9.55));
settle();
assert.equal(interaction.state.preset, 'overview');

for (const id of ['tree', 'cottage', 'pedestal', 'aurora', 'overview']) {
  interaction.setPreset(id);
  settle();
  const preset = CAMERA_PRESETS[id];
  const state = interaction.state;
  assert.equal(state.preset, id, `preset ${id} stays active`);
  assert.equal(lastPreset, id, `onPresetChange fired for ${id}`);
  assert.ok(Math.abs(state.zoom - preset.zoom) < 0.01, `zoom settles for ${id}`);
  assert.ok(Math.hypot(
    state.focus[0] - preset.focus[0],
    state.focus[1] - preset.focus[1],
    state.focus[2] - preset.focus[2],
  ) < 0.01, `focus settles for ${id}`);
}

// Keyboard shortcuts 1..5, L, R
canvas.send('keydown', { key: '3' });
settle();
assert.equal(interaction.state.preset, 'cottage', 'key 3 selects cottage preset');

canvas.send('keydown', { key: 'l' });
assert.equal(lightCycles, 1, 'key L cycles tree light mode');

canvas.send('keydown', { key: 'r' });
assert.equal(interaction.state.autoOrbit, true, 'key R enables autoOrbit');
assert.equal(lastAuto, true);
const azBefore = interaction.state.azimuth;
settle(90);
assert.ok(interaction.state.azimuth > azBefore + 0.1, 'autoOrbit rotates camera smoothly');

// Manual drag cancels autoOrbit and active preset
canvas.pointer('pointerdown', 40, 80);
canvas.pointer('pointermove', 120, 95);
canvas.pointer('pointerup', 120, 95);
settle();
assert.equal(interaction.state.autoOrbit, false, 'manual drag pauses autoOrbit');
assert.equal(interaction.state.preset, null, 'manual drag clears preset lock');

// Programmatic shake triggers callback and pivot wobble
interaction.shake();
assert.equal(shakes, 1, 'interaction.shake invokes onShake');
time += step;
interaction.update(time, step);
assert.ok(Math.abs(pivot.rotation.x) > 0 || Math.abs(pivot.rotation.y) > 0, 'shake adds subtle pivot motion');

// Home returns cleanly to overview
canvas.send('keydown', { key: 'Home' });
settle();
assert.equal(interaction.state.preset, 'overview', 'Home restores overview preset');
assert.ok(Math.abs(interaction.state.zoom - 1) < 0.01, 'Home restores default zoom');

interaction.dispose();
console.log('PASS: camera presets, keyboard shortcuts, autoOrbit, manual handoff, programmatic shake');
