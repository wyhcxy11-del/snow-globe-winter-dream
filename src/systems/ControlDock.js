/** Minimal collapsible frosted-glass control dock for desktop and mobile WeChat. */
export function createControlDock({
  element,
  onShake,
  onAudioToggle,
  onPostcard,
  onSongSelect,
  onAmbienceToggle,
  onTheme,
  onStarModeCycle,
  onPreset,
  onAutoOrbit,
  onLightMode,
  onHouseToggle,
  onTrainToggle,
  onMeteorShower,
  onFireworks,
  onExteriorTreeCycle,
  onStreetLampCycle,
  onWeather,
  onWishRelease,
  onGreetingChange,
  onShareCopy,
  onHudToggle,
  onZenToggle,
  onMotionToggle,
}) {
  const doc = element.ownerDocument;
  const shakeBtn = element.querySelector('#winter-shake');
  const audioBtn = element.querySelector('#winter-audio-toggle');
  const postcardBtn = element.querySelector('#winter-postcard-btn');
  const menuToggle = element.querySelector('#winter-menu-toggle');
  const drawer = element.querySelector('#winter-drawer');

  const themeBtns = Array.from(element.querySelectorAll('button[data-theme]'));
  const presetBtns = Array.from(element.querySelectorAll('button[data-preset]'));
  const lightBtns = Array.from(element.querySelectorAll('button[data-light]'));
  const weatherBtns = Array.from(element.querySelectorAll('button[data-weather]'));
  const songBtns = Array.from(element.querySelectorAll('button[data-song]'));

  const autoOrbitBtn = element.querySelector('#winter-auto-orbit');
  const starModeBtn = element.querySelector('#winter-star-mode');
  const houseBtn = element.querySelector('#winter-house-light');
  const trainBtn = element.querySelector('#winter-train-toggle');
  const showerBtn = element.querySelector('#winter-meteor-shower');
  const fireworksBtn = element.querySelector('#winter-fireworks-btn');
  const grandTreeBtn = element.querySelector('#winter-grand-tree-btn');
  const streetLampBtn = element.querySelector('#winter-street-lamp-btn');
  const ambienceBtn = element.querySelector('#winter-ambience-toggle');

  const wishToggle = element.querySelector('#winter-wish-toggle');
  const wishPanel = element.querySelector('#winter-wish-panel');
  const wishInput = element.querySelector('#winter-wish-input');
  const wishSendBtn = element.querySelector('#winter-wish-send');

  const blessingToggle = element.querySelector('#winter-blessing-toggle');
  const blessingPanel = element.querySelector('#winter-blessing-panel');
  const msgInput = element.querySelector('#winter-msg-input');
  const sigInput = element.querySelector('#winter-sig-input');
  const copyShareBtn = element.querySelector('#winter-share-copy');
  const shareStatus = element.querySelector('#winter-share-status');

  const hudBtn = element.querySelector('#winter-hud-toggle');
  const zenBtn = element.querySelector('#winter-zen-toggle');
  const motionBtn = element.querySelector('#winter-motion-toggle');
  const motionHint = element.querySelector('#winter-motion-hint');
  const replayBtn = element.querySelector('#winter-replay');

  let open = false;
  let shakeTimer = 0;
  let showerTimer = 0;
  let fireworksTimer = 0;
  let shareTimer = 0;

  function setOpen(next) {
    open = Boolean(next);
    drawer.hidden = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    element.dataset.open = open ? 'true' : 'false';
  }

  function pulseShakeButton() {
    shakeBtn.classList.remove('is-shaking');
    void shakeBtn.offsetWidth;
    shakeBtn.classList.add('is-shaking');
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(() => shakeBtn.classList.remove('is-shaking'), 560);
  }

  function handleShake() { pulseShakeButton(); onShake?.(); }
  function handleAudioToggle() { onAudioToggle?.(); }
  function handlePostcard() { setOpen(false); onPostcard?.(); }
  function handleToggle() { setOpen(!open); }

  function handleDrawerClick(event) {
    const themeBtn = event.target.closest('button[data-theme]');
    if (themeBtn) { onTheme?.(themeBtn.dataset.theme); return; }

    const presetBtn = event.target.closest('button[data-preset]');
    if (presetBtn) { onPreset?.(presetBtn.dataset.preset); return; }

    const lightBtn = event.target.closest('button[data-light]');
    if (lightBtn) { onLightMode?.(lightBtn.dataset.light); return; }

    const weatherBtn = event.target.closest('button[data-weather]');
    if (weatherBtn) { onWeather?.(weatherBtn.dataset.weather); return; }

    const songBtn = event.target.closest('button[data-song]');
    if (songBtn) { onSongSelect?.(songBtn.dataset.song); return; }
  }

  function handleAutoOrbit() { onAutoOrbit?.(autoOrbitBtn.getAttribute('aria-pressed') !== 'true'); }
  function handleStarMode() { onStarModeCycle?.(); }
  function handleHouse() { onHouseToggle?.(); }
  function handleTrain() { onTrainToggle?.(); }
  function handleGrandTree() { onExteriorTreeCycle?.(); }
  function handleStreetLamp() { onStreetLampCycle?.(); }
  function handleAmbience() { onAmbienceToggle?.(ambienceBtn.getAttribute('aria-pressed') !== 'true'); }
  function handleShower() {
    showerBtn.classList.remove('is-pulsing');
    void showerBtn.offsetWidth;
    showerBtn.classList.add('is-pulsing');
    clearTimeout(showerTimer);
    showerTimer = setTimeout(() => showerBtn.classList.remove('is-pulsing'), 800);
    onMeteorShower?.();
  }
  function handleFireworks() {
    if (fireworksBtn) {
      fireworksBtn.classList.remove('is-pulsing');
      void fireworksBtn.offsetWidth;
      fireworksBtn.classList.add('is-pulsing');
      clearTimeout(fireworksTimer);
      fireworksTimer = setTimeout(() => fireworksBtn.classList.remove('is-pulsing'), 800);
    }
    onFireworks?.();
  }

  function handleWishToggle() {
    const nextOpen = wishPanel.hidden;
    wishPanel.hidden = !nextOpen;
    wishToggle.setAttribute('aria-expanded', String(nextOpen));
    if (nextOpen) wishInput?.focus();
  }

  function sendWish() {
    const text = (wishInput?.value || '').trim();
    onWishRelease?.(text);
    if (wishInput) wishInput.value = '';
    setOpen(false);
  }

  function handleWishKeydown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      sendWish();
    }
  }

  function handleBlessingToggle() {
    const nextOpen = blessingPanel.hidden;
    blessingPanel.hidden = !nextOpen;
    blessingToggle.setAttribute('aria-expanded', String(nextOpen));
  }

  function handleGreetingInput() {
    onGreetingChange?.(msgInput.value, sigInput.value);
  }

  async function handleCopyShare() {
    const ok = await onShareCopy?.();
    if (shareStatus) {
      shareStatus.textContent = ok ? '已复制专属祝福链接，发给好友即可打开' : '链接已生成，可手动复制地址栏分享';
      shareStatus.hidden = false;
      clearTimeout(shareTimer);
      shareTimer = setTimeout(() => { shareStatus.hidden = true; }, 3400);
    }
  }

  function handleHud() { onHudToggle?.(); }
  function handleZen() { setOpen(false); onZenToggle?.(); }
  function handleMotion() { onMotionToggle?.(); }
  function handleReplayClick() { setOpen(false); }

  function handleKeydown(event) {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      menuToggle.focus({ preventScroll: true });
    }
  }

  function handleOutsidePointer(event) {
    if (open && !element.contains(event.target)) {
      setOpen(false);
    }
  }

  shakeBtn.addEventListener('click', handleShake);
  audioBtn.addEventListener('click', handleAudioToggle);
  postcardBtn?.addEventListener('click', handlePostcard);
  menuToggle.addEventListener('click', handleToggle);
  drawer.addEventListener('click', handleDrawerClick);
  autoOrbitBtn.addEventListener('click', handleAutoOrbit);
  starModeBtn?.addEventListener('click', handleStarMode);
  houseBtn.addEventListener('click', handleHouse);
  trainBtn.addEventListener('click', handleTrain);
  showerBtn.addEventListener('click', handleShower);
  fireworksBtn?.addEventListener('click', handleFireworks);
  grandTreeBtn?.addEventListener('click', handleGrandTree);
  streetLampBtn?.addEventListener('click', handleStreetLamp);
  ambienceBtn.addEventListener('click', handleAmbience);
  wishToggle?.addEventListener('click', handleWishToggle);
  wishSendBtn?.addEventListener('click', sendWish);
  wishInput?.addEventListener('keydown', handleWishKeydown);
  blessingToggle.addEventListener('click', handleBlessingToggle);
  msgInput.addEventListener('input', handleGreetingInput);
  sigInput.addEventListener('input', handleGreetingInput);
  copyShareBtn.addEventListener('click', handleCopyShare);
  hudBtn?.addEventListener('click', handleHud);
  zenBtn?.addEventListener('click', handleZen);
  motionBtn.addEventListener('click', handleMotion);
  replayBtn?.addEventListener('click', handleReplayClick);
  element.addEventListener('keydown', handleKeydown);
  doc.addEventListener('pointerdown', handleOutsidePointer);

  return {
    setVisible(visible) {
      if (element.hidden === !visible) return;
      element.hidden = !visible;
      if (!visible) setOpen(false);
    },
    setOpen,
    pulseShake: pulseShakeButton,
    syncTheme(id) {
      for (const btn of themeBtns) btn.setAttribute('aria-pressed', String(btn.dataset.theme === id));
    },
    syncStarMode(mode, label) {
      if (!starModeBtn) return;
      starModeBtn.setAttribute('aria-pressed', String(mode !== 'subtle'));
      if (label) starModeBtn.textContent = `星空·${label}`;
    },
    syncPreset(id) {
      for (const btn of presetBtns) btn.setAttribute('aria-pressed', String(btn.dataset.preset === id));
    },
    syncAutoOrbit(enabled) {
      autoOrbitBtn.setAttribute('aria-pressed', String(Boolean(enabled)));
    },
    syncLightMode(mode) {
      for (const btn of lightBtns) btn.setAttribute('aria-pressed', String(btn.dataset.light === mode));
    },
    syncHouseWarm(warm) {
      houseBtn.setAttribute('aria-pressed', String(Boolean(warm)));
    },
    syncTrainRunning(running) {
      trainBtn.setAttribute('aria-pressed', String(Boolean(running)));
      const text = trainBtn.querySelector('.train-label');
      if (text) text.textContent = running ? '小火车行驶中' : '小火车已暂停';
    },
    syncExteriorTreeMode(mode, label) {
      if (!grandTreeBtn) return;
      grandTreeBtn.setAttribute('aria-pressed', String(mode !== 'steady'));
      const text = grandTreeBtn.querySelector('.grand-tree-label');
      if (text && label) text.textContent = `蓝杉·${label}`;
    },
    syncStreetLampMode(mode, label, isLit) {
      if (!streetLampBtn) return;
      streetLampBtn.setAttribute('aria-pressed', String(Boolean(isLit)));
      const text = streetLampBtn.querySelector('.street-lamp-label');
      if (text && label) text.textContent = `街灯·${label}`;
    },
    syncWeather(mode) {
      for (const btn of weatherBtns) btn.setAttribute('aria-pressed', String(btn.dataset.weather === mode));
    },
    syncAudio({ playing, song, ambience }) {
      audioBtn.setAttribute('aria-pressed', String(Boolean(playing)));
      audioBtn.setAttribute('aria-label', playing ? '暂停八音盒音乐' : '播放圣诞八音盒');
      for (const btn of songBtns) {
        btn.setAttribute('aria-pressed', String(Boolean(playing) && btn.dataset.song === song));
      }
      ambienceBtn.setAttribute('aria-pressed', String(Boolean(ambience)));
    },
    syncHud(enabled) {
      hudBtn?.setAttribute('aria-pressed', String(Boolean(enabled)));
    },
    syncGreeting(message, signature) {
      if (msgInput.value !== message) msgInput.value = message;
      if (sigInput.value !== signature) sigInput.value = signature;
    },
    syncMotionState({ enabled, status, message }) {
      motionBtn.setAttribute('aria-pressed', String(Boolean(enabled)));
      if (motionHint) {
        motionHint.textContent = message || '';
        motionHint.hidden = !message;
        motionHint.dataset.status = status || '';
      }
    },
    dispose() {
      clearTimeout(shakeTimer);
      clearTimeout(showerTimer);
      clearTimeout(fireworksTimer);
      clearTimeout(shareTimer);
      shakeBtn.removeEventListener('click', handleShake);
      audioBtn.removeEventListener('click', handleAudioToggle);
      postcardBtn?.removeEventListener('click', handlePostcard);
      menuToggle.removeEventListener('click', handleToggle);
      drawer.removeEventListener('click', handleDrawerClick);
      autoOrbitBtn.removeEventListener('click', handleAutoOrbit);
      starModeBtn?.removeEventListener('click', handleStarMode);
      houseBtn.removeEventListener('click', handleHouse);
      trainBtn.removeEventListener('click', handleTrain);
      showerBtn.removeEventListener('click', handleShower);
      fireworksBtn?.removeEventListener('click', handleFireworks);
      grandTreeBtn?.removeEventListener('click', handleGrandTree);
      streetLampBtn?.removeEventListener('click', handleStreetLamp);
      ambienceBtn.removeEventListener('click', handleAmbience);
      wishToggle?.removeEventListener('click', handleWishToggle);
      wishSendBtn?.removeEventListener('click', sendWish);
      wishInput?.removeEventListener('keydown', handleWishKeydown);
      blessingToggle.removeEventListener('click', handleBlessingToggle);
      msgInput.removeEventListener('input', handleGreetingInput);
      sigInput.removeEventListener('input', handleGreetingInput);
      copyShareBtn.removeEventListener('click', handleCopyShare);
      hudBtn?.removeEventListener('click', handleHud);
      zenBtn?.removeEventListener('click', handleZen);
      motionBtn.removeEventListener('click', handleMotion);
      replayBtn?.removeEventListener('click', handleReplayClick);
      element.removeEventListener('keydown', handleKeydown);
      doc.removeEventListener('pointerdown', handleOutsidePointer);
      setOpen(false);
      element.hidden = true;
    },
  };
}
