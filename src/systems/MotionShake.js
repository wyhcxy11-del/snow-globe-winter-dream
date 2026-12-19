/** Mobile DeviceMotion shake detector with iOS permission flow and debounce cooldown. */
export function createMotionShake({ onShake, onStateChange } = {}) {
  let enabled = false;
  let listening = false;
  let lastTrigger = -Infinity;
  let lastSample = 0;
  let gx = 0, gy = 0, gz = 0;
  let initialized = false;
  let energy = 0;

  const supported = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  const needsPermission = supported && typeof DeviceMotionEvent.requestPermission === 'function';

  function notify(status, message = '') {
    onStateChange?.({ enabled, supported, status, message });
  }

  function handleMotion(event) {
    if (!enabled) return;
    const now = performance.now();
    const dt = lastSample ? Math.min(0.1, Math.max(0.005, (now - lastSample) / 1000)) : 0.02;
    lastSample = now;

    // Prefer linear acceleration without gravity when available; otherwise high-pass filter.
    let ax = event.acceleration?.x;
    let ay = event.acceleration?.y;
    let az = event.acceleration?.z;

    if (typeof ax !== 'number' || typeof ay !== 'number' || typeof az !== 'number'
      || (ax === 0 && ay === 0 && az === 0)) {
      const ag = event.accelerationIncludingGravity;
      if (!ag || typeof ag.x !== 'number') return;
      if (!initialized) {
        gx = ag.x; gy = ag.y; gz = ag.z;
        initialized = true;
        return;
      }
      const alpha = Math.exp(-dt * 4.5);
      gx = alpha * gx + (1 - alpha) * ag.x;
      gy = alpha * gy + (1 - alpha) * ag.y;
      gz = alpha * gz + (1 - alpha) * ag.z;
      ax = ag.x - gx;
      ay = ag.y - gy;
      az = ag.z - gz;
    }

    const magnitude = Math.hypot(ax, ay, az);
    energy = energy * Math.exp(-dt * 5.2) + Math.max(0, magnitude - 6.5) * dt * 3.4;

    if ((magnitude > 15.5 || energy > 3.6) && now - lastTrigger > 1400) {
      lastTrigger = now;
      energy = 0;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(18); } catch {}
      }
      onShake?.();
    }
  }

  async function enable() {
    if (!supported) {
      enabled = false;
      notify('unsupported', '当前设备不支持体感，可点「摇雪」按钮');
      return false;
    }
    if (needsPermission) {
      try {
        const result = await DeviceMotionEvent.requestPermission();
        if (result !== 'granted') {
          enabled = false;
          notify('denied', '未授予体感权限，可点「摇雪」按钮');
          return false;
        }
      } catch {
        enabled = false;
        notify('denied', '体感授权不可用，可点「摇雪」按钮');
        return false;
      }
    }
    enabled = true;
    initialized = false;
    energy = 0;
    if (!listening) {
      window.addEventListener('devicemotion', handleMotion, { passive: true });
      listening = true;
    }
    notify('active', '摇晃手机即可扬雪');
    return true;
  }

  function disable() {
    enabled = false;
    energy = 0;
    if (listening) {
      window.removeEventListener('devicemotion', handleMotion);
      listening = false;
    }
    notify('idle', '');
  }

  return {
    get enabled() { return enabled; },
    get supported() { return supported; },
    enable,
    disable,
    async toggle() {
      return enabled ? (disable(), false) : enable();
    },
    dispose() {
      disable();
    },
  };
}
