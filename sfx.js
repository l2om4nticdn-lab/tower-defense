/**
 * WebSoundManager — Web Audio API Procedural Sound Effects Engine (21 SFX)
 * Zero external files needed; unlocks automatically on first user gesture.
 */
class WebSoundManager {
  constructor(enabled = true, volume = 0.7) {
    this.enabled = Boolean(enabled);
    this.volume = Math.max(0, Math.min(1, Number(volume) || 0.7));
    this.ctx = null;
    this.noiseBuffer = null;
    this.lastPlayed = new Map();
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

  unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        const len = this.ctx.sampleRate * 0.5;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch (_) {
      // Ignore if audio is blocked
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
    if (!this.ctx || this.ctx.state !== 'running') return;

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
