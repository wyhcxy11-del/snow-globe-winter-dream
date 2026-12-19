const WEATHER_TEMPS = {
  light: '-6°C · 轻雪静夜',
  heavy: '-12°C · 漫天飞雪',
  blizzard: '-19°C · 极地暴雪',
};

const STORAGE_KEY = 'snowglobe_ambient_hud';

/** Computes days remaining until the next Christmas Day (Dec 25) in local time. */
export function computeChristmasCountdown(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  if (month === 11 && day === 25) {
    return { isChristmas: true, days: 0, label: 'Merry Christmas · 今日圣诞' };
  }
  const targetYear = (month === 11 && day > 25) ? year + 1 : year;
  const startOfToday = new Date(year, month, day);
  const nextChristmas = new Date(targetYear, 11, 25);
  const days = Math.max(1, Math.round((nextChristmas - startOfToday) / 86400000));
  return { isChristmas: false, days, label: `距圣诞节 ${days} 天` };
}

/** Optional minimal winter clock/countdown corner badge + Zen pure-display mode manager. */
export function createAmbientHUD({
  hudElement,
  zenExitButton,
  onHudChange,
  onZenChange,
} = {}) {
  const timeEl = hudElement?.querySelector('.hud-time');
  const countdownEl = hudElement?.querySelector('.hud-countdown');
  const tempEl = hudElement?.querySelector('.hud-temp');

  let hudEnabled = false;
  try {
    if (typeof localStorage !== 'undefined') {
      hudEnabled = localStorage.getItem(STORAGE_KEY) === '1';
    }
  } catch {}

  let sceneRevealed = false;
  let zenMode = false;
  let currentWeather = 'light';
  let clockTimer = 0;

  function renderClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const cd = computeChristmasCountdown(now);
    if (timeEl) timeEl.textContent = `${hh}:${mm}`;
    if (countdownEl) countdownEl.textContent = cd.label;
    if (tempEl) tempEl.textContent = WEATHER_TEMPS[currentWeather] || WEATHER_TEMPS.light;
  }

  function applyVisibility() {
    if (hudElement) hudElement.hidden = !(sceneRevealed && hudEnabled);
    if (zenExitButton) zenExitButton.hidden = !(sceneRevealed && zenMode);
  }

  function setHudEnabled(on) {
    hudEnabled = Boolean(on);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, hudEnabled ? '1' : '0');
      }
    } catch {}
    renderClock();
    applyVisibility();
    onHudChange?.(hudEnabled);
  }

  function setZenMode(on) {
    zenMode = Boolean(on);
    applyVisibility();
    onZenChange?.(zenMode);
  }

  function handleZenExit() {
    setZenMode(false);
  }

  zenExitButton?.addEventListener('click', handleZenExit);
  renderClock();
  applyVisibility();
  if (typeof setInterval === 'function') {
    clockTimer = setInterval(renderClock, 20000);
  }

  return {
    get hudEnabled() { return hudEnabled; },
    get zenMode() { return zenMode; },
    setSceneRevealed(revealed) {
      sceneRevealed = Boolean(revealed);
      applyVisibility();
    },
    setWeather(mode) {
      currentWeather = mode in WEATHER_TEMPS ? mode : 'light';
      renderClock();
    },
    setHudEnabled,
    toggleHud() { setHudEnabled(!hudEnabled); return hudEnabled; },
    setZenMode,
    toggleZen() { setZenMode(!zenMode); return zenMode; },
    dispose() {
      clearInterval(clockTimer);
      zenExitButton?.removeEventListener('click', handleZenExit);
      if (hudElement) hudElement.hidden = true;
      if (zenExitButton) zenExitButton.hidden = true;
    },
  };
}
