const midiToFreq = midi => 440 * Math.pow(2, (midi - 69) / 12);

// [melodyMidi (or null), durationBeats, optionalBassMidi]
const SONGS = {
  'silent-night': {
    label: '平安夜',
    bpm: 96,
    notes: [
      [79, 1.5, 60], [81, 0.5, null], [79, 1, 64], [76, 3, 67],
      [79, 1.5, 60], [81, 0.5, null], [79, 1, 64], [76, 3, 67],
      [86, 2, 62], [86, 1, 67], [83, 3, 62],
      [84, 2, 60], [84, 1, 64], [79, 3, 67],
      [81, 2, 65], [81, 1, 69], [84, 1.5, 65], [83, 0.5, null], [81, 1, 69],
      [79, 1.5, 60], [81, 0.5, null], [79, 1, 64], [76, 3, 67],
      [81, 2, 65], [81, 1, 69], [84, 1.5, 65], [83, 0.5, null], [81, 1, 69],
      [79, 1.5, 60], [81, 0.5, null], [79, 1, 64], [76, 3, 67],
      [86, 2, 62], [86, 1, 67], [89, 1.5, 62], [86, 0.5, null], [83, 1, 67],
      [84, 3, 60], [88, 3, 64],
      [84, 1.5, 60], [79, 0.5, null], [76, 1, 64], [79, 1.5, 62], [77, 0.5, null], [74, 1, 67],
      [72, 4.5, 60], [null, 1.5, null],
    ],
  },
  'jingle-bells': {
    label: '铃儿响叮当',
    bpm: 138,
    notes: [
      [76, 1, 60], [76, 1, 64], [76, 2, 67],
      [76, 1, 60], [76, 1, 64], [76, 2, 67],
      [76, 1, 60], [79, 1, 64], [72, 1.5, 67], [74, 0.5, null], [76, 4, 60],
      [77, 1, 65], [77, 1, 69], [77, 1.5, 65], [77, 0.5, null],
      [77, 1, 60], [76, 1, 64], [76, 1, 67], [76, 0.5, null], [76, 0.5, null],
      [76, 1, 62], [74, 1, 66], [74, 1, 69], [76, 1, 62], [74, 2, 67], [79, 2, 71],
      [76, 1, 60], [76, 1, 64], [76, 2, 67],
      [76, 1, 60], [76, 1, 64], [76, 2, 67],
      [76, 1, 60], [79, 1, 64], [72, 1.5, 67], [74, 0.5, null], [76, 4, 60],
      [77, 1, 65], [77, 1, 69], [77, 1.5, 65], [77, 0.5, null],
      [77, 1, 60], [76, 1, 64], [76, 1, 67], [76, 0.5, null], [76, 0.5, null],
      [79, 1, 67], [79, 1, 62], [77, 1, 65], [74, 1, 67], [72, 3.5, 60], [null, 1.5, null],
    ],
  },
  'wish-christmas': {
    label: '圣诞快乐',
    bpm: 130,
    notes: [
      [74, 1, 62],
      [79, 1, 67], [79, 0.5, null], [81, 0.5, null], [79, 0.5, null], [78, 0.5, null],
      [76, 1, 60], [76, 1, 64], [76, 1, 67],
      [81, 1, 69], [81, 0.5, null], [83, 0.5, null], [81, 0.5, null], [79, 0.5, null],
      [78, 1, 62], [74, 1, 66], [74, 1, 69],
      [83, 1, 71], [83, 0.5, null], [84, 0.5, null], [83, 0.5, null], [81, 0.5, null],
      [79, 1, 64], [76, 1, 67], [74, 0.5, null], [74, 0.5, null],
      [76, 1, 60], [81, 1, 66], [78, 1, 62], [79, 2.5, 67], [null, 0.5, null],
      [74, 1, 67],
      [79, 1, 67], [79, 1, 71], [79, 1, 67], [78, 2, 62], [78, 1, 66],
      [79, 1, 64], [78, 1, 66], [76, 1, 67], [74, 2, 62], [81, 1, 69],
      [83, 1, 67], [81, 1, 66], [79, 1, 64], [86, 1, 62], [74, 1, 67], [74, 0.5, null], [74, 0.5, null],
      [76, 1, 60], [81, 1, 66], [78, 1, 62], [79, 3, 67], [null, 1, null],
    ],
  },
};

/** Zero-dependency WebAudio Swiss cylinder music box & soft winter wind synthesizer. */
export function createMusicBoxAudio({ onStateChange } = {}) {
  let ctx = null;
  let masterGain = null;
  let musicBus = null;
  let windGain = null;
  let windFilter = null;
  let windSource = null;

  let playing = false;
  let ambience = true;
  let songId = 'silent-night';
  let noteIndex = 0;
  let nextNoteTime = 0;
  let timerId = 0;
  let windLevel = 0.25;

  function notify() {
    onStateChange?.({ playing, song: songId, ambience });
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);

      // Warm walnut music-box bus with stereo feedback shimmer delay
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.72;
      const toneFilter = ctx.createBiquadFilter();
      toneFilter.type = 'lowpass';
      toneFilter.frequency.value = 4400;
      toneFilter.Q.value = 0.6;

      const delayL = ctx.createDelay(0.6);
      const delayR = ctx.createDelay(0.6);
      delayL.delayTime.value = 0.23;
      delayR.delayTime.value = 0.34;
      const fbL = ctx.createGain();
      const fbR = ctx.createGain();
      fbL.gain.value = 0.24;
      fbR.gain.value = 0.22;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.30;

      musicBus.connect(toneFilter);
      toneFilter.connect(masterGain);
      toneFilter.connect(delayL);
      toneFilter.connect(delayR);
      delayL.connect(fbL); fbL.connect(delayR);
      delayR.connect(fbR); fbR.connect(delayL);
      delayL.connect(wetGain);
      delayR.connect(wetGain);
      wetGain.connect(masterGain);

      // Soft looped pink-noise winter breeze
      const sampleRate = ctx.sampleRate;
      const bufferLen = sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferLen, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.032;
        b6 = white * 0.115926;
      }
      windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.25;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      windSource.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function updateWindTarget() {
    if (!ctx || !windGain || !windFilter) return;
    const now = ctx.currentTime;
    const targetGain = playing && ambience ? 0.05 + windLevel * 0.14 : 0.0001;
    const targetFreq = 290 + windLevel * 340;
    windGain.gain.setTargetAtTime(targetGain, now, 0.35);
    windFilter.frequency.setTargetAtTime(targetFreq, now, 0.4);
  }

  /** Plucks a single steel music-box comb tine with authentic metallic overtone shimmer. */
  function pluckTine(midi, time, volume = 0.14, decay = 1.75) {
    if (!ctx || !musicBus || midi === null || midi === undefined) return;
    const freq = midiToFreq(midi);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.connect(env);
    osc1.start(time);
    osc1.stop(time + decay + 0.04);

    // Subtle harmonic warmth (2x)
    const h2Gain = ctx.createGain();
    h2Gain.gain.setValueAtTime(volume * 0.28, time);
    h2Gain.gain.exponentialRampToValueAtTime(0.0001, time + decay * 0.55);
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);
    osc2.connect(h2Gain);
    h2Gain.connect(musicBus);
    osc2.start(time);
    osc2.stop(time + decay * 0.58 + 0.03);

    // Metallic steel tine chime overtone (2.76x, quick decay)
    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(volume * 0.16, time);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 2.756, time);
    osc3.connect(tineGain);
    tineGain.connect(musicBus);
    osc3.start(time);
    osc3.stop(time + 0.26);

    env.connect(musicBus);
  }

  function scheduleLoop() {
    if (!playing || !ctx) return;
    const song = SONGS[songId] || SONGS['silent-night'];
    const beatSec = 60 / song.bpm;
    const lookahead = 0.18;

    while (nextNoteTime < ctx.currentTime + lookahead) {
      const [melody, beats, bass] = song.notes[noteIndex];
      if (melody !== null) pluckTine(melody, nextNoteTime, 0.135, Math.min(2.2, beats * beatSec * 2.4));
      if (bass !== null) pluckTine(bass, nextNoteTime + 0.012, 0.065, Math.min(2.6, beats * beatSec * 2.8));
      nextNoteTime += beats * beatSec;
      noteIndex = (noteIndex + 1) % song.notes.length;
    }
    timerId = setTimeout(scheduleLoop, 60);
  }

  function start() {
    if (!ensureContext()) return false;
    playing = true;
    nextNoteTime = ctx.currentTime + 0.06;
    clearTimeout(timerId);
    scheduleLoop();
    updateWindTarget();
    notify();
    return true;
  }

  function stop() {
    playing = false;
    clearTimeout(timerId);
    timerId = 0;
    updateWindTarget();
    notify();
  }

  function handleVisibilityChange() {
    if (!ctx) return;
    if (document.hidden) {
      clearTimeout(timerId);
      timerId = 0;
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else if (playing) {
      ctx.resume().then(() => {
        if (!playing || !ctx) return;
        nextNoteTime = ctx.currentTime + 0.06;
        clearTimeout(timerId);
        scheduleLoop();
      }).catch(() => {});
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return {
    get playing() { return playing; },
    get song() { return songId; },
    get ambience() { return ambience; },
    toggle() {
      return playing ? (stop(), false) : start();
    },
    setSong(id) {
      if (!(id in SONGS)) return;
      songId = id;
      noteIndex = 0;
      if (playing && ctx) {
        nextNoteTime = ctx.currentTime + 0.06;
      } else {
        start();
        return;
      }
      notify();
    },
    setAmbience(on) {
      ambience = Boolean(on);
      updateWindTarget();
      notify();
    },
    setWind(windStrength = 0) {
      windLevel = Math.max(0, Math.min(1, windStrength / 1.8));
      updateWindTarget();
    },
    playChime(kind = 'tap') {
      if (!playing || !ctx) return;
      const t = ctx.currentTime + 0.01;
      if (kind === 'shake') {
        [84, 88, 91, 95].forEach((m, i) => pluckTine(m, t + i * 0.055, 0.075, 1.35));
      } else if (kind === 'wish') {
        [88, 91, 95, 100, 96].forEach((m, i) => pluckTine(m, t + i * 0.085, 0.085, 2.1));
      } else if (kind === 'train') {
        pluckTine(79, t, 0.08, 0.9);
        pluckTine(84, t + 0.14, 0.08, 1.1);
      } else if (kind === 'snowman') {
        pluckTine(88, t, 0.07, 0.85);
        pluckTine(91, t + 0.09, 0.075, 1.0);
      } else if (kind === 'windup') {
        [72, 76, 79].forEach((m, i) => pluckTine(m, t + i * 0.06, 0.07, 0.75));
      } else if (kind === 'grand-tree') {
        [72, 76, 79, 84, 88, 91].forEach((m, i) => pluckTine(m, t + i * 0.062, 0.085, 2.0));
      } else if (kind === 'lamp-on') {
        pluckTine(81, t, 0.075, 0.85);
        pluckTine(88, t + 0.07, 0.085, 1.35);
      } else if (kind === 'lamp-off') {
        pluckTine(81, t, 0.065, 0.75);
        pluckTine(74, t + 0.09, 0.06, 0.95);
      } else if (kind === 'gift') {
        [86, 91, 95].forEach((m, i) => pluckTine(m, t + i * 0.07, 0.08, 1.25));
      } else if (kind === 'stag') {
        pluckTine(93, t, 0.07, 1.15);
        pluckTine(96, t + 0.11, 0.075, 1.3);
      } else if (kind === 'firework-launch') {
        // Soft rising whistling sweep
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(1120, t + 0.38);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(g);
        g.connect(musicBus);
        osc.start(t);
        osc.stop(t + 0.46);
      } else if (kind === 'firework-burst') {
        // Distant muted low bloom + crystalline starlight sparkle tones
        const boom = ctx.createOscillator();
        const boomGain = ctx.createGain();
        boom.type = 'triangle';
        boom.frequency.setValueAtTime(128, t);
        boom.frequency.exponentialRampToValueAtTime(42, t + 0.28);
        boomGain.gain.setValueAtTime(0.0001, t);
        boomGain.gain.linearRampToValueAtTime(0.11, t + 0.015);
        boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        boom.connect(boomGain);
        boomGain.connect(musicBus);
        boom.start(t);
        boom.stop(t + 0.38);
        [88, 93, 96, 100].forEach((m, i) => pluckTine(m, t + 0.04 + i * 0.055, 0.058, 1.45));
      } else {
        pluckTine(86, t, 0.055, 0.85);
      }
    },
    dispose() {
      stop();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (windSource) {
        try { windSource.stop(); } catch {}
        windSource = null;
      }
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
