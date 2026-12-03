/**
 * WebSoundManager — Web Audio API Procedural Sound Effects Engine (21 SFX)
 * Zero external files needed; unlocks automatically on first user gesture.
 */
class WebSoundManager {
  constructor(enabled = true, volume = 0.7, bgmEnabled = true, bgmVolume = 0.45) {
    this.enabled = Boolean(enabled);
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0.7));
    this.bgmEnabled = Boolean(bgmEnabled);
    this.bgmVolume = Math.max(0, Math.min(1, Number(bgmVolume) || 0.45));
    this.ctx = null;
    this.bgmMaster = null;
    this.noiseBuffer = null;
    this.lastPlayed = new Map();
    this.currentTheme = 'title';
    this._bgmTimer = null;
    this._bgmStep = 0;
    this._bgmNextTime = 0;
    this._iosWarmedUp = false;
    this._initBgmThemes();
    this._installMobileUnlockHooks();
    this.cooldownMs = {
      shoot_basic: 55,
      shoot_sniper: 90,
      shoot_cannon: 95,
      shoot_magic: 65,
      shoot_tesla: 70,
      hit: 45,
      explosion: 70,
      enemy_death: 45,
      ui_click: 25
    };

    this._specs = {
      shoot_basic: [{ f1: 720, f2: 420, d: 0.065, t: 'triangle', g: 0.35, n: 0.06 }],
      shoot_sniper: [{ f1: 1400, f2: 260, d: 0.16, t: 'sawtooth', g: 0.45, n: 0.22 }],
      shoot_cannon: [{ f1: 195, f2: 52, d: 0.22, t: 'sine', g: 0.60, n: 0.48 }],
      shoot_magic: [
        { f1: 580, f2: 920, d: 0.07, t: 'sine', g: 0.32, n: 0 },
        { f1: 920, f2: 1320, d: 0.08, t: 'triangle', g: 0.28, n: 0 }
      ],
      shoot_tesla: [{ f1: 1020, f2: 560, d: 0.09, t: 'square', g: 0.26, n: 0.35 }],
      hit: [{ f1: 350, f2: 170, d: 0.04, t: 'triangle', g: 0.24, n: 0.18 }],
      explosion: [{ f1: 155, f2: 36, d: 0.30, t: 'sine', g: 0.65, n: 0.68 }],
      enemy_death: [
        { f1: 500, f2: 720, d: 0.055, t: 'triangle', g: 0.32, n: 0 },
        { f1: 720, f2: 1020, d: 0.075, t: 'sine', g: 0.32, n: 0 }
      ],
      boss_spawn: [
        { f1: 185, f2: 130, d: 0.22, t: 'sawtooth', g: 0.48, n: 0.12 },
        { f1: 130, f2: 240, d: 0.34, t: 'sawtooth', g: 0.52, n: 0.14 }
      ],
      boss_death: [
        { f1: 440, f2: 440, d: 0.10, t: 'triangle', g: 0.45, n: 0 },
        { f1: 554, f2: 554, d: 0.10, t: 'triangle', g: 0.45, n: 0 },
        { f1: 659, f2: 659, d: 0.12, t: 'triangle', g: 0.50, n: 0 },
        { f1: 880, f2: 940, d: 0.32, t: 'sine', g: 0.55, n: 0.08 }
      ],
      build: [
        { f1: 320, f2: 480, d: 0.06, t: 'triangle', g: 0.38, n: 0.05 },
        { f1: 540, f2: 660, d: 0.07, t: 'sine', g: 0.38, n: 0 }
      ],
      upgrade: [
        { f1: 440, f2: 460, d: 0.06, t: 'sine', g: 0.38, n: 0 },
        { f1: 587, f2: 610, d: 0.06, t: 'sine', g: 0.42, n: 0 },
        { f1: 880, f2: 940, d: 0.13, t: 'triangle', g: 0.46, n: 0 }
      ],
      sell: [
        { f1: 780, f2: 780, d: 0.05, t: 'sine', g: 0.38, n: 0 },
        { f1: 1046, f2: 1090, d: 0.12, t: 'sine', g: 0.42, n: 0 }
      ],
      combine: [
        { f1: 392, f2: 523, d: 0.09, t: 'triangle', g: 0.46, n: 0 },
        { f1: 523, f2: 659, d: 0.09, t: 'triangle', g: 0.48, n: 0 },
        { f1: 659, f2: 1046, d: 0.26, t: 'sine', g: 0.55, n: 0.08 }
      ],
      wave_start: [
        { f1: 293, f2: 293, d: 0.11, t: 'sawtooth', g: 0.38, n: 0 },
        { f1: 440, f2: 440, d: 0.20, t: 'sawtooth', g: 0.42, n: 0 }
      ],
      wave_clear: [
        { f1: 523, f2: 523, d: 0.09, t: 'sine', g: 0.40, n: 0 },
        { f1: 659, f2: 659, d: 0.09, t: 'sine', g: 0.42, n: 0 },
        { f1: 784, f2: 784, d: 0.19, t: 'triangle', g: 0.46, n: 0 }
      ],
      base_hit: [{ f1: 210, f2: 88, d: 0.26, t: 'sawtooth', g: 0.54, n: 0.28 }],
      victory: [
        { f1: 523, f2: 523, d: 0.11, t: 'triangle', g: 0.46, n: 0 },
        { f1: 659, f2: 659, d: 0.11, t: 'triangle', g: 0.46, n: 0 },
        { f1: 784, f2: 784, d: 0.11, t: 'triangle', g: 0.48, n: 0 },
        { f1: 1046, f2: 1046, d: 0.34, t: 'sine', g: 0.54, n: 0 }
      ],
      game_over: [
        { f1: 392, f2: 370, d: 0.17, t: 'sawtooth', g: 0.44, n: 0 },
        { f1: 349, f2: 330, d: 0.17, t: 'sawtooth', g: 0.44, n: 0 },
        { f1: 311, f2: 255, d: 0.36, t: 'sawtooth', g: 0.48, n: 0.08 }
      ],
      ui_click: [{ f1: 680, f2: 900, d: 0.032, t: 'sine', g: 0.25, n: 0 }],
      error: [{ f1: 210, f2: 135, d: 0.12, t: 'square', g: 0.26, n: 0 }]
    };
  }

  _installMobileUnlockHooks() {
    if (typeof window === 'undefined') return;
    const onGesture = () => {
      this.unlock();
    };
    // iOS Safari requires touchend/touchstart/click (not just pointerdown once!)
    for (const evt of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown']) {
      window.addEventListener(evt, onGesture, { passive: true, capture: true });
    }
    window.addEventListener('pageshow', () => {
      if (this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().then(() => this._ensureBgmScheduler()).catch(() => {});
      }
    });
  }

  unlock() {
    try {
      // iOS 17+ Safari: allow game audio even when hardware silent switch is toggled
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        try { navigator.audioSession.type = 'playback'; } catch (_) {}
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx({ latencyHint: 'interactive' });
        } catch (_) {
          this.ctx = new AudioCtx();
        }
        this.bgmMaster = this.ctx.createGain();
        this.bgmMaster.gain.value = this.bgmEnabled ? this.bgmVolume * 0.42 : 0;
        this.bgmMaster.connect(this.ctx.destination);
        const len = Math.max(2048, Math.floor(this.ctx.sampleRate * 0.5));
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.ctx.onstatechange = () => {
          if (this.ctx && this.ctx.state === 'running' && this.bgmEnabled) {
            this._ensureBgmScheduler();
          }
        };
      }
      // Synchronous 1-sample silent warm-up buffer (required by iOS WebKit to unlock hardware output)
      if (!this._iosWarmedUp || this.ctx.state !== 'running') {
        try {
          const buf = this.ctx.createBuffer(1, 1, 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.ctx.destination);
          if (src.start) src.start(0);
          else if (src.noteOn) src.noteOn(0);
          this._iosWarmedUp = true;
        } catch (_) {}
      }
      // Resume both 'suspended' AND iOS 'interrupted' states
      if (this.ctx.state !== 'running') {
        const p = this.ctx.resume();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (this.bgmMaster && this.ctx) {
              this.bgmMaster.gain.setValueAtTime(this.bgmEnabled ? this.bgmVolume * 0.42 : 0, this.ctx.currentTime);
            }
            this._ensureBgmScheduler();
          }).catch(() => {});
        }
      } else {
        this._ensureBgmScheduler();
      }
    } catch (_) {
      // Ignore if audio is blocked
    }
  }

  _midiHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _initBgmThemes() {
    // 7 distinct Warcraft III / Fantasy orchestral-synth themes (16-step bar patterns, 4-bar chord loops)
    this._bgmThemes = {
      title: {
        name: 'Heroic Overture',
        bpm: 94,
        chords: [[50, 57, 62], [48, 55, 60], [46, 53, 58], [48, 55, 64]], // Dm - C - Bb - C(add9)
        melody: [62, 0, 65, 69, 67, 0, 64, 62, 60, 0, 62, 65, 64, 0, 67, 69],
        arp: [0, 1, 2, 1, 0, 2, 1, 2],
        leadWave: 'triangle',
        padCutoff: 780,
        drums: [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 0]
      },
      grassland: {
        name: 'Lordaeron March',
        bpm: 108,
        chords: [[52, 59, 64], [48, 55, 60], [55, 62, 67], [50, 57, 62]], // Em - C - G - D
        melody: [64, 0, 67, 71, 69, 67, 64, 0, 67, 0, 71, 74, 71, 69, 67, 0],
        arp: [0, 1, 2, 1, 2, 1, 0, 1],
        leadWave: 'triangle',
        padCutoff: 920,
        drums: [1, 0, 0, 2, 1, 0, 2, 0, 1, 0, 0, 2, 1, 2, 0, 2]
      },
      desert: {
        name: 'Barrens Caravan',
        bpm: 102,
        chords: [[50, 57, 62], [51, 58, 63], [50, 57, 66], [48, 55, 62]], // D - Eb - D(F#) - Cm
        melody: [62, 63, 66, 0, 67, 66, 63, 62, 69, 0, 67, 66, 63, 62, 60, 0],
        arp: [0, 2, 1, 2, 0, 1, 2, 0],
        leadWave: 'sawtooth',
        padCutoff: 680,
        drums: [1, 0, 2, 0, 1, 2, 0, 2, 1, 0, 2, 1, 0, 2, 1, 0]
      },
      snow: {
        name: 'Northrend Frost',
        bpm: 84,
        chords: [[48, 55, 63], [44, 51, 60], [41, 48, 56], [43, 50, 59]], // Cm - Ab - Fm - G
        melody: [72, 0, 75, 0, 79, 75, 72, 0, 74, 0, 72, 70, 67, 0, 71, 0],
        arp: [0, 1, 2, 0, 2, 1, 2, 0],
        leadWave: 'sine',
        padCutoff: 1150,
        drums: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0]
      },
      lava: {
        name: 'Blackrock Forge',
        bpm: 116,
        chords: [[40, 47, 52], [41, 48, 53], [40, 47, 55], [38, 45, 50]], // Em - F - Em7 - Dm
        melody: [52, 52, 53, 0, 55, 53, 52, 0, 59, 0, 57, 55, 53, 52, 50, 0],
        arp: [0, 0, 1, 2, 0, 1, 0, 2],
        leadWave: 'sawtooth',
        padCutoff: 580,
        drums: [1, 0, 1, 2, 1, 0, 2, 1, 1, 0, 1, 2, 1, 2, 1, 2]
      },
      void: {
        name: 'Twisting Nether',
        bpm: 90,
        chords: [[42, 49, 57], [45, 51, 57], [44, 51, 56], [41, 48, 56]], // F#m - Adim - G#m - Fm
        melody: [66, 0, 69, 72, 0, 69, 68, 0, 73, 0, 72, 69, 66, 0, 63, 0],
        arp: [0, 2, 1, 0, 2, 0, 1, 2],
        leadWave: 'sine',
        padCutoff: 860,
        drums: [1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 2, 0]
      },
      boss: {
        name: 'Elemental Boss Battle',
        bpm: 136,
        chords: [[45, 52, 57], [41, 48, 53], [43, 50, 55], [40, 47, 56]], // Am - F - G - E
        melody: [69, 69, 72, 69, 74, 0, 72, 71, 69, 67, 69, 71, 76, 0, 74, 71],
        arp: [0, 1, 2, 1, 0, 2, 1, 2],
        leadWave: 'sawtooth',
        padCutoff: 1050,
        drums: [1, 2, 1, 2, 1, 0, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2]
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this._stopBgmScheduler();
        } else if (this.bgmEnabled && this.ctx) {
          if (this.ctx.state !== 'running') {
            this.ctx.resume().then(() => {
              this._bgmNextTime = this.ctx.currentTime + 0.05;
              this._ensureBgmScheduler();
            }).catch(() => {});
          } else {
            this._bgmNextTime = this.ctx.currentTime + 0.05;
            this._ensureBgmScheduler();
          }
        }
      });
    }
  }

  setBgmTheme(theme) {
    const key = this._bgmThemes[theme] ? theme : 'grassland';
    if (this.currentTheme === key) return;
    this.currentTheme = key;
    this._bgmStep = 0;
    if (this.ctx && this.ctx.state === 'running' && this.bgmEnabled) {
      this._bgmNextTime = Math.max(this._bgmNextTime, this.ctx.currentTime + 0.04);
      this._ensureBgmScheduler();
    }
  }

  setBgmVolume(vol) {
    this.bgmVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.bgmMaster && this.ctx) {
      const target = this.bgmEnabled ? this.bgmVolume * 0.42 : 0;
      this.bgmMaster.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled) this.unlock();
    if (this.bgmMaster && this.ctx) {
      const target = this.bgmEnabled ? this.bgmVolume * 0.42 : 0;
      this.bgmMaster.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
    if (this.bgmEnabled) this._ensureBgmScheduler();
    else this._stopBgmScheduler();
    return this.bgmEnabled;
  }

  _ensureBgmScheduler() {
    if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (this._bgmTimer) return;
    this._bgmNextTime = this.ctx.currentTime + 0.05;
    this._bgmTimer = setInterval(() => this._scheduleBgmChunk(), 110);
  }

  _stopBgmScheduler() {
    if (this._bgmTimer) {
      clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _scheduleBgmChunk() {
    if (!this.bgmEnabled || !this.ctx || !this.bgmMaster || this.ctx.state !== 'running') return;
    const spec = this._bgmThemes[this.currentTheme] || this._bgmThemes.grassland;
    const stepDur = (60 / spec.bpm) / 2; // 8th-note steps
    const lookAhead = this.ctx.currentTime + 0.28;
    if (this._bgmNextTime < this.ctx.currentTime - 0.1) {
      this._bgmNextTime = this.ctx.currentTime + 0.02;
    }

    while (this._bgmNextTime < lookAhead) {
      const t = this._bgmNextTime;
      const step = this._bgmStep % 64; // 4 bars x 16 eighth-steps
      const bar = Math.floor(step / 16) % spec.chords.length;
      const stepInBar = step % 16;
      const chord = spec.chords[bar];

      // 1) Warm Low-Pass Filtered String/Brass Pad on beat 1 of each bar
      if (stepInBar === 0) {
        const padDur = stepDur * 15.6;
        for (const note of chord) {
          this._playBgmVoice(this._midiHz(note), t, padDur, 'sawtooth', 0.12, spec.padCutoff, 0.22, 0.35);
        }
        // Deep sub bass root
        this._playBgmVoice(this._midiHz(chord[0] - 12), t, padDur, 'sine', 0.24, 240, 0.08, 0.28);
      }

      // 2) Plucked Harp / Lute / Celesta Arpeggio every 2 steps
      if (stepInBar % 2 === 0) {
        const arpIdx = spec.arp[(stepInBar / 2) % spec.arp.length] % chord.length;
        const octaveShift = (this.currentTheme === 'snow' || this.currentTheme === 'void') ? 12 : 0;
        this._playBgmVoice(this._midiHz(chord[arpIdx] + 12 + octaveShift), t, stepDur * 1.9, 'triangle', 0.14, 1800, 0.012, 0.16);
      }

      // 3) Fantasy Lead Melody (French Horn / Flute / Synth)
      const melNote = spec.melody[stepInBar];
      if (melNote && (bar % 2 === 0 || this.currentTheme === 'boss' || stepInBar < 8)) {
        const transpose = (bar === 2 && this.currentTheme !== 'boss') ? 2 : 0;
        this._playBgmVoice(
          this._midiHz(melNote + transpose), t, stepDur * 1.85,
          spec.leadWave, spec.leadWave === 'sawtooth' ? 0.11 : 0.19,
          spec.leadWave === 'sawtooth' ? 1150 : 2200, 0.025, 0.14
        );
      }

      // 4) War Drum / Frame Drum Percussion
      const drum = spec.drums[stepInBar];
      if (drum === 1) {
        this._playBgmDrum(t, true);
      } else if (drum === 2) {
        this._playBgmDrum(t, false);
      }

      this._bgmNextTime += stepDur;
      this._bgmStep = (this._bgmStep + 1) % 64;
    }
  }

  _playBgmVoice(freq, start, dur, type, peak, cutoff, attack = 0.02, release = 0.15) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);

    const end = start + Math.max(0.05, dur);
    const atkEnd = Math.min(start + attack, end - 0.01);
    const relStart = Math.max(atkEnd, end - release);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, atkEnd);
    gain.gain.setValueAtTime(peak * 0.85, relStart);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmMaster);
    osc.start(start);
    osc.stop(end + 0.02);
  }

  _playBgmDrum(start, isKick) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isKick ? 118 : 195, start);
    osc.frequency.exponentialRampToValueAtTime(isKick ? 38 : 95, start + (isKick ? 0.16 : 0.08));
    gain.gain.setValueAtTime(isKick ? 0.34 : 0.13, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (isKick ? 0.18 : 0.09));
    osc.connect(gain);
    gain.connect(this.bgmMaster);
    osc.start(start);
    osc.stop(start + 0.2);

    if (!isKick && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1400, start);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.08, start);
      ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.bgmMaster);
      src.start(start);
      src.stop(start + 0.08);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
  }

  toggleMute() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  play(name) {
    if (!this.enabled || this.volume <= 0.001) return;
    this.unlock();
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') {
      // On mobile first-tap, resume() finishes a few ms later — schedule UI/action SFX once running
      if (name === 'ui_click' || name === 'build' || name === 'upgrade' || name === 'combine' || name === 'wave_start') {
        const p = this.ctx.resume();
        if (p && typeof p.then === 'function') {
          p.then(() => this._playImmediate(name)).catch(() => {});
        }
      }
      return;
    }
    this._playImmediate(name);
  }

  _playImmediate(name) {
    if (!this.enabled || this.volume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;

    const spec = this._specs[name];
    if (!spec) return;

    const nowMs = performance.now();
    const cd = this.cooldownMs[name] ?? 20;
    if (nowMs - (this.lastPlayed.get(name) ?? -9999) < cd) return;
    this.lastPlayed.set(name, nowMs);

    let startTime = this.ctx.currentTime + 0.002;
    for (const seg of spec) {
      const dur = seg.d;
      const gainPeak = Math.min(0.85, seg.g * this.volume);

      // Tone oscillator
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = seg.t || 'sine';
      osc.frequency.setValueAtTime(Math.max(30, seg.f1), startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, seg.f2), startTime + dur);

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.008, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.01);

      // Optional filtered noise burst for punchy explosions / lightning / cannons
      if (seg.n > 0 && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = name === 'shoot_tesla' ? 'bandpass' : 'lowpass';
        filter.frequency.setValueAtTime(name === 'shoot_tesla' ? 2400 : 850, startTime);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(Math.max(0.0001, gainPeak * seg.n), startTime);
        ng.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.ctx.destination);
        src.start(startTime);
        src.stop(startTime + dur + 0.01);
      }

      startTime += dur * 0.92;
    }
  }

  playTowerShoot(towerData) {
    const bstyle = String(towerData.barrel_style || 'single').toLowerCase();
    const ttype = String(towerData.type || 'basic').toLowerCase();
    const effects = (towerData.effects || []).map(e => String(e).toLowerCase());
    if (bstyle === 'cannon' || bstyle === 'mortar' || Number(towerData.splash_radius || 0) > 0) {
      this.play('shoot_cannon');
    } else if (bstyle === 'tesla' || effects.includes('shock') || effects.includes('stun')) {
      this.play('shoot_tesla');
    } else if (['prism', 'frost', 'cauldron'].includes(bstyle) || ttype === 'magic' || effects.includes('freeze')) {
      this.play('shoot_magic');
    } else if (bstyle === 'sniper' || Number(towerData.range || 150) >= 240) {
      this.play('shoot_sniper');
    } else {
      this.play('shoot_basic');
    }
  }
}

window.WebSoundManager = WebSoundManager;
