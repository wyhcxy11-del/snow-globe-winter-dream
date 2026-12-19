import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSantaSleigh } from '../src/components/SantaSleigh.js';
import { createSnowman } from '../src/components/Snowman.js';
import { createWindupKey } from '../src/components/WindupKey.js';
import { createWishOrbs } from '../src/systems/WishOrbs.js';
import { computeChristmasCountdown } from '../src/systems/AmbientHUD.js';

// 1. Santa sleigh stays strictly inside the 2.12 glass sphere across its entire 360° orbit
const sleigh = createSantaSleigh({ mobile: false });
const sample = new Vector3();
for (let i = 0; i < 120; i++) {
  const a = (i / 120) * Math.PI * 2;
  sleigh.getOrbitPosition(a, sample);
  const distToGlassCenter = Math.hypot(sample.x, sample.y - 2.15, sample.z);
  assert.ok(distToGlassCenter < 1.96, `sleigh orbit point (${distToGlassCenter.toFixed(3)}) stays comfortably inside 2.12 glass`);
}
const startSleigh = sleigh.rig.position.clone();
for (let i = 0; i < 60; i++) sleigh.update(i / 60, 1 / 60);
assert.ok(sleigh.rig.position.distanceTo(startSleigh) > 0.15, 'sleigh flies smoothly along upper dome orbit');

// 2. Cottage doorstep snowman placement & joyful cheer animation
const snowman = createSnowman();
assert.ok(Math.hypot(snowman.group.position.x, snowman.group.position.z) < 1.15, 'snowman sits safely inside train corridor');
assert.equal(snowman.cheering, false);
snowman.activate();
assert.equal(snowman.cheering, true, 'snowman cheers on click');
for (let i = 0; i < 240; i++) snowman.update(i / 60, 1 / 60);
assert.equal(snowman.cheering, false, 'snowman cheer settles smoothly back to idle');

// 3. Rear brass windup key rotates with music box & responds to manual wind boost
const key = createWindupKey();
const angle0 = key.angle;
key.update(0.1, false);
assert.equal(key.angle, angle0, 'windup key rests when music is paused');
key.update(0.5, true);
assert.ok(key.angle > angle0 + 0.2, 'windup key rotates continuously when music plays');
const angle1 = key.angle;
key.windBoost();
key.update(0.2, false);
assert.ok(key.angle > angle1 + 0.4, 'windBoost gives crisp mechanical spin');

// 4. Wish orbs spawn, ascend, and expire cleanly
const wishOrbs = createWishOrbs();
assert.equal(wishOrbs.activeCount, 0);
wishOrbs.release('愿今年顺遂安暖');
wishOrbs.release('');
assert.equal(wishOrbs.activeCount, 2, 'two concurrent wish orbs active');
for (let i = 0; i < 1000; i++) wishOrbs.update(i * 0.02, 0.02);
assert.equal(wishOrbs.activeCount, 0, 'wish orbs fade out cleanly after ascending');
wishOrbs.dispose();

// 5. Christmas countdown calculation accuracy
const dec20 = computeChristmasCountdown(new Date(2026, 11, 20, 12, 0));
assert.equal(dec20.isChristmas, false);
assert.equal(dec20.days, 5);
const dec25 = computeChristmasCountdown(new Date(2026, 11, 25, 9, 0));
assert.equal(dec25.isChristmas, true);
assert.equal(dec25.days, 0);
const dec26 = computeChristmasCountdown(new Date(2026, 11, 26, 9, 0));
assert.equal(dec26.isChristmas, false);
assert.equal(dec26.days, 364);

console.log('PASS: Santa sleigh dome bounds, snowman animation, windup key rotation, wish orbs lifecycle, Christmas countdown');
