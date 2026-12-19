import * as THREE from 'three';

export const CAMERA_PRESETS = {
  overview: { label: '全景', orbit: 0, elevationDeg: null, yaw: 0, zoom: 1, focus: [0, 2.10, 0] },
  tree: { label: '圣诞树', orbit: -0.24, elevationDeg: 11, yaw: 0.14, zoom: 0.58, focus: [-0.26, 2.74, -0.14] },
  cottage: { label: '小屋', orbit: 0.44, elevationDeg: 10, yaw: -0.14, zoom: 0.56, focus: [0.66, 2.08, 0.24] },
  train: { label: '小火车', orbit: -0.32, elevationDeg: 17, yaw: 0.04, zoom: 0.60, focus: [-0.18, 1.56, 1.18] },
  pedestal: { label: '底座', orbit: 0, elevationDeg: 3, yaw: 0, zoom: 0.64, focus: [0, 0.96, 0.35] },
  aurora: { label: '极光', orbit: 0.24, elevationDeg: -3.5, yaw: 0, zoom: 1.08, focus: [0, 2.86, 0] },
  courtyard: { label: '冬夜庭院', orbit: 0.04, elevationDeg: 8, yaw: 0, zoom: 1.38, focus: [-0.32, 2.52, -0.55] },
};

const PRESET_ORDER = ['overview', 'tree', 'cottage', 'train', 'pedestal', 'aurora', 'courtyard'];

export function createInteraction({
  canvas, camera, pivot, targets,
  onShake, onPresetChange, onAutoOrbitChange, onLightModeCycle,
  onGlassTap, onMeteorShower, onFireworks, onAudioToggle, onPostcard, onZenToggle,
  onStreetLampCycle, onGiftSurprise, onStarModeCycle,
}) {
  const pointers = new Map();
  const raycaster = new THREE.Raycaster();
  raycaster.layers.enable(1);
  const ndc = new THREE.Vector2();
  const globeBounds = new THREE.Sphere(new THREE.Vector3(0, 2.62, 0), 2.14);
  const defaultFocus = new THREE.Vector3(0, 2.10, 0);
  const cameraTarget = defaultFocus.clone();
  const desiredFocus = defaultFocus.clone();
  const minElevation = THREE.MathUtils.degToRad(1);
  const maxElevation = THREE.MathUtils.degToRad(54);
  const closestZoom = .54, farthestZoom = 1.44;
  let radius = 1, frontElevation = 0;
  let orbit = 0, lift = 0, viewOrbit = 0, viewLift = 0;
  const listeners = [];
  let yaw = 0, spinGlobe = false;
  let targetYaw = null, twoFingerTap = false, tapStarted = 0;
  let activePreset = 'overview', autoOrbit = false;
  const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  // Angular velocity is radians per second, independent of pointer polling rate.
  let vy = 0, vx = 0;
  let pinching = false, lastDistance = 0;
  let zoom = 1, targetZoom = 1, shake = 0;
  let lastTap = -Infinity, lastTouchTime = -Infinity;
  let lastTapPoint = { x: 0, y: 0 };

  // Picking must not traverse tens of thousands of needle instances on hover.
  // These hidden meshes inherit each model's position, scale and rotation.
  const pickMaterial = new THREE.MeshBasicMaterial();
  const pickProxies = targets.map(target => {
    const kind = target.group.userData.interactive;
    const geometry = kind === 'tree'
      ? new THREE.ConeGeometry(1.02, 3, 16)
      : kind === 'exterior-tree'
        ? new THREE.ConeGeometry(2.35, 5.65, 12)
        : kind === 'exterior-star'
          ? new THREE.SphereGeometry(0.62, 10, 8)
          : kind === 'exterior-gifts'
            ? new THREE.BoxGeometry(3.6, 1.05, 2.0)
            : kind === 'street-lamp'
              ? new THREE.CylinderGeometry(0.42, 0.34, 4.05, 8)
              : kind === 'stag'
                ? new THREE.BoxGeometry(0.68, 1.55, 1.15)
                : kind === 'train'
                  ? new THREE.BoxGeometry(0.26, 0.24, 0.34)
                  : kind === 'snowman'
                    ? new THREE.BoxGeometry(0.20, 0.32, 0.20)
                    : kind === 'windup'
                      ? new THREE.BoxGeometry(0.46, 0.26, 0.36)
                      : new THREE.BoxGeometry(1.45, 1.5, 1.5);
    const proxy = new THREE.Mesh(geometry, pickMaterial);
    proxy.name = `${kind || 'cottage'} picking volume`;
    if (kind === 'tree') proxy.position.y = 1.5;
    else if (kind === 'exterior-tree') proxy.position.y = 3.15;
    else if (kind === 'exterior-star') proxy.position.y = 0;
    else if (kind === 'exterior-gifts') proxy.position.y = 0.50;
    else if (kind === 'street-lamp') proxy.position.y = 2.05;
    else if (kind === 'stag') proxy.position.y = 0.78;
    else if (kind === 'train') proxy.position.y = 0.10;
    else if (kind === 'snowman') proxy.position.y = 0.15;
    else if (kind === 'windup') proxy.position.z = -0.14;
    else proxy.position.y = 0.75;
    proxy.visible = false;
    target.group.add(proxy);
    return proxy;
  });
  const glassHitPoint = new THREE.Vector3();

  function listen(name, fn, options) {
    canvas.addEventListener(name, fn, options);
    listeners.push([name, fn, options]);
  }

  function setRay(x, y) {
    const bounds = canvas.getBoundingClientRect();
    ndc.set((x - bounds.left) / bounds.width * 2 - 1, -(y - bounds.top) / bounds.height * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }

  function hit(x, y) {
    setRay(x, y);
    for (const proxy of pickProxies) proxy.updateWorldMatrix(true, false);
    const first = raycaster.intersectObjects(pickProxies, false)[0];
    if (!first) return null;
    return targets.find(target => target.group === first.object.parent);
  }

  function inGlobe(x, y) {
    setRay(x, y);
    return raycaster.ray.intersectsSphere(globeBounds);
  }

  function triggerShake() { shake = 1; onShake(); }

  function setActivePreset(name) {
    if (activePreset === name) return;
    activePreset = name;
    onPresetChange?.(activePreset);
  }

  function setAutoOrbit(enabled) {
    const next = Boolean(enabled);
    if (autoOrbit === next) return;
    autoOrbit = next;
    onAutoOrbitChange?.(autoOrbit);
  }

  function applyPreset(name) {
    const preset = CAMERA_PRESETS[name];
    if (!preset) return;
    // Wrap smoothly via the shortest angular arc.
    viewOrbit = Math.atan2(Math.sin(viewOrbit), Math.cos(viewOrbit));
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    orbit = preset.orbit;
    lift = preset.elevationDeg === null
      ? 0
      : THREE.MathUtils.degToRad(preset.elevationDeg) - frontElevation;
    targetYaw = preset.yaw;
    targetZoom = THREE.MathUtils.clamp(preset.zoom, closestZoom, farthestZoom);
    desiredFocus.set(...preset.focus);
    vy = vx = 0;
    lastTap = -Infinity;
    setActivePreset(name);
  }

  function turn(horizontal, vertical, onGlobe) {
    // Dragging the scenery moves only the camera. Grabbing the glass shares
    // the same apparent turn between the camera and the miniature. Keep the
    // angles continuous across the back so damping can cross ±π naturally.
    orbit -= horizontal * (onGlobe ? .48 : 1);
    if (onGlobe) yaw += horizontal * .52;
    lift = THREE.MathUtils.clamp(lift + vertical, minElevation - frontElevation, maxElevation - frontElevation);
  }

  function placeCamera() {
    camera.position.setFromSphericalCoords(radius * zoom, Math.PI / 2 - frontElevation - viewLift, viewOrbit);
    camera.position.add(cameraTarget);
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
  }

  function restoreFront() {
    applyPreset('overview');
  }

  listen('pointerdown', e => {
    if (e.button !== 0) return;
    const now = performance.now();
    targetYaw = null;
    if (e.pointerType === 'touch') lastTouchTime = now;
    canvas.focus({ preventScroll: true });
    const bounds = canvas.getBoundingClientRect();
    const active = inGlobe(e.clientX, e.clientY);
    pointers.set(e.pointerId, {
      x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY,
      moved: false, time: now, lastMove: now, lastMotion: now,
      active, touch: e.pointerType === 'touch',
      sensitivity: 4.7 / THREE.MathUtils.clamp(Math.min(bounds.width, bounds.height), 520, 900),
    });
    spinGlobe = active;
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size > 1) {
      pinching = true;
      const [a, b] = pointers.values();
      twoFingerTap = pointers.size === 2 && a.touch && b.touch && !a.moved && now - a.time < 220;
      tapStarted = a.time;
      for (const pointer of pointers.values()) pointer.moved = true;
      lastDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
    vy = vx = 0;
  });

  listen('pointermove', e => {
    const pointer = pointers.get(e.pointerId);
    if (!pointer) {
      canvas.style.cursor = hit(e.clientX, e.clientY) ? 'pointer' : 'grab';
      return;
    }
    const now = performance.now();
    const elapsed = Math.max((now - pointer.lastMove) / 1000, 0.001);
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.lastMove = now;
    if (dx || dy) pointer.lastMotion = now;
    const wasMoving = pointer.moved;
    if (Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > 5) {
      pointer.moved = true;
      twoFingerTap = false;
    }
    if (pointers.size === 2) {
      const [a, b] = pointers.values();
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDistance > 1 && distance > 1) {
        targetZoom = THREE.MathUtils.clamp(targetZoom * lastDistance / distance, closestZoom, farthestZoom);
      }
      lastDistance = distance;
    } else if (pointer.moved && !pinching) {
      if (autoOrbit) setAutoOrbit(false);
      if (activePreset) setActivePreset(null);
      const horizontal = (wasMoving ? dx : pointer.x - pointer.startX) * pointer.sensitivity;
      const vertical = (wasMoving ? dy : pointer.y - pointer.startY) * pointer.sensitivity * .58;
      turn(horizontal, vertical, pointer.active);
      const blend = 1 - Math.exp(-elapsed * 28);
      vy = THREE.MathUtils.lerp(vy, THREE.MathUtils.clamp(horizontal / elapsed, -6, 6), blend);
      vx = THREE.MathUtils.lerp(vx, THREE.MathUtils.clamp(vertical / elapsed, -1.5, 1.5), blend);
    }
  });

  listen('pointerup', e => {
    const pointer = pointers.get(e.pointerId);
    if (!pointer) return;
    const now = performance.now();
    if (e.pointerType === 'touch') lastTouchTime = now;
    if (now - pointer.lastMotion > 160) vy = vx = 0;
    if (!pinching && !pointer.moved && now - pointer.time < 500) {
      const isTouch = e.pointerType === 'touch';
      if (pointer.active && isTouch && now - lastTap < 330 && Math.hypot(pointer.x - lastTapPoint.x, pointer.y - lastTapPoint.y) < 32) {
        triggerShake();
        lastTap = -Infinity;
      } else {
        const picked = hit(e.clientX, e.clientY);
        if (picked) {
          picked.activate();
        } else if (pointer.active && onGlassTap && raycaster.ray.intersectSphere(globeBounds, glassHitPoint)) {
          onGlassTap(glassHitPoint);
        }
        if (pointer.active && isTouch) {
          lastTap = now;
          lastTapPoint = { x: pointer.x, y: pointer.y };
        }
      }
    }
    pointers.delete(e.pointerId);
    // Keep the pinch lock until all fingers lift, including cancelled fingers.
    if (!pointers.size) {
      if (twoFingerTap && now - tapStarted < 380) restoreFront();
      pinching = twoFingerTap = false;
    }
  });

  function cancelPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    twoFingerTap = false;
    pointers.delete(e.pointerId);
    for (const pointer of pointers.values()) pointer.moved = true;
    if (!pointers.size) pinching = false;
    vy = vx = 0;
  }
  listen('pointercancel', cancelPointer);
  listen('lostpointercapture', cancelPointer);

  listen('dblclick', e => {
    // Touch already has a double-tap handler; mute its compatibility dblclick.
    if (performance.now() - lastTouchTime < 700 || e.sourceCapabilities?.firesTouchEvents) {
      e.preventDefault();
      return;
    }
    if (inGlobe(e.clientX, e.clientY)) {
      e.preventDefault();
      triggerShake();
    }
  });

  listen('wheel', e => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
    targetZoom = THREE.MathUtils.clamp(targetZoom * Math.exp(e.deltaY * unit * 0.00055), closestZoom, farthestZoom);
  }, { passive: false });

  listen('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', '+', '=', '-', 't', 'T', 'h', 'H', 'l', 'L', 'k', 'K', 'g', 'G', 's', 'S', 'f', 'F', 'r', 'R', 'm', 'M', 'b', 'B', 'p', 'P', 'z', 'Z', '1', '2', '3', '4', '5', '6', '7', 'Home'].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      targetYaw = null;
      if (autoOrbit) setAutoOrbit(false);
      if (activePreset) setActivePreset(null);
      spinGlobe = true;
      vy = e.key === 'ArrowLeft' ? -2.1 : 2.1;
    }
    if (e.key === 'ArrowUp') { if (activePreset) setActivePreset(null); turn(0, .055, false); }
    if (e.key === 'ArrowDown') { if (activePreset) setActivePreset(null); turn(0, -.055, false); }
    if (e.key === ' ') triggerShake();
    if (e.key === '+' || e.key === '=') targetZoom = Math.max(closestZoom, targetZoom - 0.06);
    if (e.key === '-') targetZoom = Math.min(farthestZoom, targetZoom + 0.06);
    if (e.key.toLowerCase() === 't') targets[0]?.activate();
    if (e.key.toLowerCase() === 'h') targets[1]?.activate();
    if (e.key.toLowerCase() === 'l') onLightModeCycle?.();
    if (e.key.toLowerCase() === 'k') onStreetLampCycle?.();
    if (e.key.toLowerCase() === 'g') onGiftSurprise?.();
    if (e.key.toLowerCase() === 's') onStarModeCycle?.();
    if (e.key.toLowerCase() === 'f') onFireworks?.();
    if (e.key.toLowerCase() === 'r') setAutoOrbit(!autoOrbit);
    if (e.key.toLowerCase() === 'm') onMeteorShower?.();
    if (e.key.toLowerCase() === 'b') onAudioToggle?.();
    if (e.key.toLowerCase() === 'p') onPostcard?.();
    if (e.key.toLowerCase() === 'z') onZenToggle?.();
    if (e.key >= '1' && e.key <= '7') applyPreset(PRESET_ORDER[Number(e.key) - 1]);
    if (e.key === 'Home') restoreFront();
  });

  return {
    update(time, dt) {
      if (!pointers.size) {
        if (Math.abs(vy) > 1e-6 || Math.abs(vx) > 1e-6) {
          const yawDamping = Math.exp(-dt * 4.8), pitchDamping = Math.exp(-dt * 7);
          turn(vy * (1 - yawDamping) / 4.8, vx * (1 - pitchDamping) / 7, spinGlobe);
          vy *= yawDamping;
          vx *= pitchDamping;
        } else if (autoOrbit && !reducedMotion.matches) {
          orbit += dt * 0.14;
        }
      }
      shake *= Math.exp(-dt * 3.2);
      if (targetYaw !== null) {
        yaw = THREE.MathUtils.damp(yaw, targetYaw, 11, dt);
        if (Math.abs(yaw - targetYaw) < .0001) { yaw = targetYaw; targetYaw = null; }
      }
      pivot.rotation.y = yaw + Math.sin(time * 42) * shake * 0.019;
      pivot.rotation.x = Math.sin(time * 36) * shake * 0.012;
      zoom = THREE.MathUtils.damp(zoom, targetZoom, 9, dt);
      viewOrbit = THREE.MathUtils.damp(viewOrbit, orbit, 17, dt);
      viewLift = THREE.MathUtils.damp(viewLift, lift, 17, dt);
      cameraTarget.x = THREE.MathUtils.damp(cameraTarget.x, desiredFocus.x, 9, dt);
      cameraTarget.y = THREE.MathUtils.damp(cameraTarget.y, desiredFocus.y, 9, dt);
      cameraTarget.z = THREE.MathUtils.damp(cameraTarget.z, desiredFocus.z, 9, dt);
      placeCamera();
    },
    resize(offset) {
      radius = offset.length();
      frontElevation = Math.asin(offset.y / radius);
      if (activePreset && CAMERA_PRESETS[activePreset]?.elevationDeg !== null) {
        lift = THREE.MathUtils.degToRad(CAMERA_PRESETS[activePreset].elevationDeg) - frontElevation;
        viewLift = lift;
      } else {
        lift = THREE.MathUtils.clamp(lift, minElevation - frontElevation, maxElevation - frontElevation);
        viewLift = THREE.MathUtils.clamp(viewLift, minElevation - frontElevation, maxElevation - frontElevation);
      }
      placeCamera();
    },
    resetView() {
      for (const id of pointers.keys()) {
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      }
      pointers.clear();
      setAutoOrbit(false);
      restoreFront();
      viewOrbit = viewLift = yaw = shake = 0;
      targetYaw = null;
      cameraTarget.copy(defaultFocus);
      desiredFocus.copy(defaultFocus);
      pinching = twoFingerTap = spinGlobe = false;
      zoom = targetZoom;
      pivot.rotation.x = pivot.rotation.y = 0;
      placeCamera();
    },
    setPreset: applyPreset,
    setAutoOrbit,
    shake: triggerShake,
    dispose() {
      for (const [name, fn, options] of listeners) canvas.removeEventListener(name, fn, options);
      pointers.clear();
      // Proxies stay attached for main.js's shared scene resource disposal.
    },
    get state() {
      return {
        yaw, pitch: viewLift, azimuth: viewOrbit, elevation: frontElevation + viewLift,
        zoom, targetZoom, preset: activePreset, autoOrbit,
        focus: [cameraTarget.x, cameraTarget.y, cameraTarget.z],
      };
    },
  };
}
