(function () {
  window.TofuGame = window.TofuGame || {};

  const FALLBACK_MUTE_KEY = 'tofu_vs_chef_muted_v1';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.muted = this._loadMuted();
      this.onMuteChange = null;
      this._unlocked = false;
    }

    _loadMuted() {
      try {
        const storage = window.TofuGame && window.TofuGame.Storage;
        if (storage) {
          if (typeof storage.isMuted === 'function') return Boolean(storage.isMuted());
          if (typeof storage.getMuted === 'function') return Boolean(storage.getMuted());
        }
        const saved = localStorage.getItem(FALLBACK_MUTE_KEY);
        return saved === '1' || saved === 'true';
      } catch (e) {
        return false;
      }
    }

    _persistMuted(muted) {
      try {
        const storage = window.TofuGame && window.TofuGame.Storage;
        if (storage && typeof storage.setMuted === 'function') {
          storage.setMuted(Boolean(muted));
        } else {
          localStorage.setItem(FALLBACK_MUTE_KEY, muted ? '1' : '0');
        }
      } catch (e) {
        // Ignore storage errors
      }
      if (typeof this.onMuteChange === 'function') {
        try {
          this.onMuteChange(Boolean(muted));
        } catch (e) {
          // Ignore callback errors
        }
      }
    }

    setMuteCallback(fn) {
      this.onMuteChange = typeof fn === 'function' ? fn : null;
    }

    _ensureContext() {
      if (this.ctx) return this.ctx;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer(1.2);
      } catch (e) {
        this.ctx = null;
      }
      return this.ctx;
    }

    _createNoiseBuffer(durationSec) {
      if (!this.ctx) return null;
      const sampleRate = this.ctx.sampleRate || 44100;
      const length = Math.max(1, Math.floor(sampleRate * durationSec));
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    unlock() {
      const ctx = this._ensureContext();
      if (!ctx) return false;
      try {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(function () {});
        }
        if (!this._unlocked && ctx.state === 'running') {
          // Play an inaudible buffer to unlock iOS/Safari audio
          const buffer = ctx.createBuffer(1, 1, 22050);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(0);
          this._unlocked = true;
        }
      } catch (e) {
        // Ignore unlock errors
      }
      return true;
    }

    isMuted() {
      return Boolean(this.muted);
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.72, now);
      }
      this._persistMuted(this.muted);
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    _ready() {
      if (this.muted) return null;
      const ctx = this._ensureContext();
      if (!ctx) return null;
      if (ctx.state === 'suspended') {
        try {
          ctx.resume().catch(function () {});
        } catch (e) {
          // Ignore resume errors
        }
      }
      return ctx;
    }

    _playTone(opts) {
      const ctx = this._ready();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime + (opts.delay || 0);
      const dur = opts.duration || 0.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq || 440, now);
      if (opts.endFreq !== undefined) {
        if (opts.exp === false) {
          osc.frequency.linearRampToValueAtTime(Math.max(10, opts.endFreq), now + dur);
        } else {
          osc.frequency.exponentialRampToValueAtTime(Math.max(10, opts.endFreq), now + dur);
        }
      }

      const vol = opts.volume !== undefined ? opts.volume : 0.2;
      const attack = opts.attack !== undefined ? opts.attack : 0.008;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(attack, dur * 0.4));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      if (opts.filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filterType || 'lowpass';
        filter.frequency.setValueAtTime(opts.filterFreq, now);
        if (opts.filterEndFreq) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), now + dur);
        }
        if (opts.q) filter.Q.value = opts.q;
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    _playNoise(opts) {
      const ctx = this._ready();
      if (!ctx || !this.masterGain || !this.noiseBuffer) return;
      const now = ctx.currentTime + (opts.delay || 0);
      const dur = opts.duration || 0.12;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || 'bandpass';
      filter.frequency.setValueAtTime(opts.freq || 1200, now);
      if (opts.endFreq !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endFreq), now + dur);
      }
      filter.Q.value = opts.q !== undefined ? opts.q : 1.5;

      const gain = ctx.createGain();
      const vol = opts.volume !== undefined ? opts.volume : 0.18;
      const attack = opts.attack !== undefined ? opts.attack : 0.006;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(attack, dur * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    playClick() {
      // Soft bamboo/wood UI tap
      this._playTone({
        type: 'triangle',
        freq: 620,
        endFreq: 260,
        duration: 0.055,
        volume: 0.16,
        attack: 0.003
      });
      this._playNoise({
        filterType: 'bandpass',
        freq: 2200,
        duration: 0.028,
        q: 2.2,
        volume: 0.05
      });
    }

    playWhoosh() {
      this._playNoise({
        filterType: 'bandpass',
        freq: 360,
        endFreq: 1900,
        q: 1.4,
        duration: 0.22,
        volume: 0.16,
        attack: 0.03
      });
      this._playTone({
        type: 'sine',
        freq: 180,
        endFreq: 420,
        duration: 0.16,
        volume: 0.06,
        attack: 0.02
      });
    }

    playSlash() {
      // Crisp steel knife slice
      this._playNoise({
        filterType: 'highpass',
        freq: 2400,
        endFreq: 5200,
        q: 0.9,
        duration: 0.13,
        volume: 0.22,
        attack: 0.004
      });
      this._playNoise({
        filterType: 'bandpass',
        freq: 1600,
        endFreq: 480,
        q: 2.1,
        duration: 0.16,
        volume: 0.18,
        attack: 0.005
      });
      this._playTone({
        type: 'sawtooth',
        freq: 1650,
        endFreq: 380,
        duration: 0.1,
        volume: 0.075,
        attack: 0.002,
        filterType: 'bandpass',
        filterFreq: 2400,
        filterEndFreq: 900,
        q: 1.8
      });
    }

    playSliceHit() {
      // Punchy tofu chop + board thud
      this._playTone({
        type: 'triangle',
        freq: 190,
        endFreq: 58,
        duration: 0.14,
        volume: 0.34,
        attack: 0.002
      });
      this._playTone({
        type: 'sine',
        freq: 320,
        endFreq: 110,
        duration: 0.09,
        volume: 0.22,
        attack: 0.003
      });
      this._playNoise({
        filterType: 'bandpass',
        freq: 1100,
        endFreq: 340,
        q: 1.0,
        duration: 0.11,
        volume: 0.24,
        attack: 0.002
      });
    }

    playShieldBlock() {
      // Metallic parry clang with harmonic shimmer
      this._playTone({
        type: 'triangle',
        freq: 820,
        endFreq: 760,
        duration: 0.28,
        volume: 0.22,
        attack: 0.002
      });
      this._playTone({
        type: 'sine',
        freq: 1290,
        endFreq: 1180,
        duration: 0.34,
        volume: 0.16,
        attack: 0.002
      });
      this._playTone({
        type: 'square',
        freq: 2040,
        endFreq: 1620,
        duration: 0.16,
        volume: 0.06,
        attack: 0.002,
        filterType: 'bandpass',
        filterFreq: 2100,
        q: 3.0
      });
      this._playNoise({
        filterType: 'highpass',
        freq: 3200,
        duration: 0.08,
        volume: 0.14,
        attack: 0.002
      });
    }

    playTimeSlow() {
      // Deep warping drop + crystalline chime
      this._playTone({
        type: 'sine',
        freq: 520,
        endFreq: 92,
        duration: 0.55,
        volume: 0.26,
        attack: 0.015
      });
      this._playTone({
        type: 'triangle',
        freq: 1040,
        endFreq: 390,
        duration: 0.45,
        volume: 0.12,
        attack: 0.01
      });
      this._playTone({
        type: 'sine',
        freq: 784,
        endFreq: 523,
        delay: 0.08,
        duration: 0.35,
        volume: 0.09,
        attack: 0.01
      });
      this._playNoise({
        filterType: 'lowpass',
        freq: 1400,
        endFreq: 260,
        duration: 0.45,
        volume: 0.12,
        attack: 0.02
      });
    }

    playTeleport() {
      // Snappy upward arcane zip
      this._playTone({
        type: 'sine',
        freq: 340,
        endFreq: 1480,
        duration: 0.16,
        volume: 0.2,
        attack: 0.006
      });
      this._playTone({
        type: 'triangle',
        freq: 680,
        endFreq: 1960,
        delay: 0.04,
        duration: 0.14,
        volume: 0.12,
        attack: 0.005
      });
      this._playNoise({
        filterType: 'bandpass',
        freq: 1200,
        endFreq: 4200,
        q: 2.2,
        duration: 0.18,
        volume: 0.15,
        attack: 0.01
      });
    }

    playRegen() {
      // Warm ascending Japanese pentatonic chime
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        this._playTone({
          type: 'sine',
          freq: freq,
          delay: i * 0.065,
          duration: 0.36,
          volume: 0.14,
          attack: 0.01
        });
        this._playTone({
          type: 'triangle',
          freq: freq * 2,
          delay: i * 0.065,
          duration: 0.2,
          volume: 0.04,
          attack: 0.01
        });
      });
    }

    playJump() {
      // Playful bouncy upward hop
      this._playTone({
        type: 'triangle',
        freq: 210,
        endFreq: 520,
        duration: 0.12,
        volume: 0.18,
        attack: 0.005
      });
      this._playTone({
        type: 'sine',
        freq: 310,
        endFreq: 660,
        delay: 0.015,
        duration: 0.1,
        volume: 0.08,
        attack: 0.005
      });
    }

    playPhaseBanner() {
      // Crisp taiko drum + soft metallic gong accent
      this._playTone({
        type: 'sine',
        freq: 145,
        endFreq: 56,
        duration: 0.34,
        volume: 0.32,
        attack: 0.004
      });
      this._playTone({
        type: 'triangle',
        freq: 523.25,
        endFreq: 520,
        delay: 0.05,
        duration: 0.42,
        volume: 0.12,
        attack: 0.008
      });
      this._playTone({
        type: 'sine',
        freq: 783.99,
        endFreq: 778,
        delay: 0.09,
        duration: 0.48,
        volume: 0.09,
        attack: 0.008
      });
      this._playNoise({
        filterType: 'bandpass',
        freq: 420,
        endFreq: 180,
        q: 1.5,
        duration: 0.12,
        volume: 0.14,
        attack: 0.003
      });
    }

    playGachaSpin() {
      // Rhythmic rising anticipation clicks + shimmer
      const count = 6;
      for (let i = 0; i < count; i++) {
        this._playTone({
          type: 'triangle',
          freq: 420 + i * 75,
          endFreq: 320 + i * 65,
          delay: i * 0.07,
          duration: 0.05,
          volume: 0.12,
          attack: 0.003
        });
      }
      this._playNoise({
        filterType: 'bandpass',
        freq: 900,
        endFreq: 3000,
        q: 2.0,
        delay: 0.12,
        duration: 0.38,
        volume: 0.08,
        attack: 0.08
      });
    }

    playGachaReveal(rarity) {
      const r = rarity || 'common';
      if (r === 'legendary') {
        const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        this._playTone({
          type: 'sine',
          freq: 130.81,
          endFreq: 130.81,
          duration: 0.9,
          volume: 0.24,
          attack: 0.02
        });
        chord.forEach((f, idx) => {
          this._playTone({
            type: idx % 2 === 0 ? 'triangle' : 'sine',
            freq: f,
            delay: idx * 0.055,
            duration: 0.72,
            volume: 0.16,
            attack: 0.01
          });
        });
        this._playNoise({
          filterType: 'highpass',
          freq: 4200,
          delay: 0.15,
          duration: 0.5,
          volume: 0.1,
          attack: 0.08
        });
      } else if (r === 'epic') {
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((f, idx) => {
          this._playTone({
            type: 'triangle',
            freq: f,
            delay: idx * 0.06,
            duration: 0.5,
            volume: 0.15,
            attack: 0.01
          });
        });
        this._playTone({
          type: 'sine',
          freq: 1108.73,
          delay: 0.26,
          duration: 0.45,
          volume: 0.11,
          attack: 0.01
        });
      } else if (r === 'rare') {
        const notes = [392, 493.88, 587.33];
        notes.forEach((f, idx) => {
          this._playTone({
            type: 'triangle',
            freq: f,
            delay: idx * 0.065,
            duration: 0.36,
            volume: 0.14,
            attack: 0.008
          });
        });
      } else {
        this._playTone({
          type: 'sine',
          freq: 440,
          duration: 0.2,
          volume: 0.12,
          attack: 0.008
        });
        this._playTone({
          type: 'sine',
          freq: 554.37,
          delay: 0.06,
          duration: 0.24,
          volume: 0.1,
          attack: 0.008
        });
      }
    }

    playVictory() {
      // Bright celebratory fanfare
      const melody = [
        { f: 523.25, d: 0.0, len: 0.18 },
        { f: 659.25, d: 0.12, len: 0.18 },
        { f: 783.99, d: 0.24, len: 0.2 },
        { f: 1046.5, d: 0.38, len: 0.65 },
        { f: 783.99, d: 0.38, len: 0.6 },
        { f: 659.25, d: 0.38, len: 0.58 }
      ];
      melody.forEach(n => {
        this._playTone({
          type: 'triangle',
          freq: n.f,
          delay: n.d,
          duration: n.len,
          volume: 0.16,
          attack: 0.01
        });
      });
      this._playTone({
        type: 'sine',
        freq: 261.63,
        delay: 0.38,
        duration: 0.65,
        volume: 0.18,
        attack: 0.02
      });
    }

    playGameOver() {
      // Soft descending defeat cadence
      const notes = [
        { f: 392.0, d: 0.0, len: 0.24 },
        { f: 349.23, d: 0.19, len: 0.24 },
        { f: 311.13, d: 0.38, len: 0.28 },
        { f: 261.63, d: 0.58, len: 0.52 }
      ];
      notes.forEach(n => {
        this._playTone({
          type: 'triangle',
          freq: n.f,
          endFreq: n.f * 0.96,
          delay: n.d,
          duration: n.len,
          volume: 0.16,
          attack: 0.015
        });
      });
      this._playTone({
        type: 'sine',
        freq: 130.81,
        endFreq: 98,
        delay: 0.58,
        duration: 0.45,
        volume: 0.2,
        attack: 0.02
      });
    }
  }

  window.TofuGame.Audio = new SoundManager();
})();
