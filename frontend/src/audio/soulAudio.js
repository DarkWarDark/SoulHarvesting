class SoulAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  createNoiseBuffer(ctx, durationSec = 1.0) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playTone(ctx, { freqStart, freqEnd, type = 'sine', startOffset = 0, duration = 0.4, gain = 0.15 }) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playChainRattle(startOffset = 0, count = 4) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    for (let i = 0; i < count; i++) {
      const offset = startOffset + i * 0.075;
      const baseFreq = 950 + i * 160 + Math.random() * 140;
      // Metallic dual-oscillator clink
      this.playTone(ctx, {
        freqStart: baseFreq,
        freqEnd: baseFreq * 0.78,
        type: 'triangle',
        startOffset: offset,
        duration: 0.14,
        gain: 0.08,
      });
      this.playTone(ctx, {
        freqStart: baseFreq * 1.47,
        freqEnd: baseFreq * 1.12,
        type: 'sine',
        startOffset: offset,
        duration: 0.1,
        gain: 0.05,
      });
    }
  }

  playNoiseSweep({ startOffset = 0, duration = 0.45, filterStart = 300, filterEnd = 2400, q = 3, gain = 0.18 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, duration + 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(filterStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), now + duration);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + duration * 0.25);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.04);
  }

  playScytheSlash(startOffset = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Sharp metallic slice + deep air cleave
    this.playNoiseSweep({
      startOffset,
      duration: 0.34,
      filterStart: 4200,
      filterEnd: 420,
      q: 2.2,
      gain: 0.26,
    });
    this.playTone(ctx, {
      freqStart: 620,
      freqEnd: 78,
      type: 'sawtooth',
      startOffset,
      duration: 0.32,
      gain: 0.14,
    });
    this.playTone(ctx, {
      freqStart: 1380,
      freqEnd: 480,
      type: 'triangle',
      startOffset: startOffset + 0.03,
      duration: 0.2,
      gain: 0.09,
    });
  }

  playSoulShatter(startOffset = 0.2) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Sub-bass impact
    this.playTone(ctx, {
      freqStart: 130,
      freqEnd: 34,
      type: 'sine',
      startOffset,
      duration: 0.65,
      gain: 0.28,
    });

    // Crystalline spectral shards scattering
    const shardFreqs = [1760, 2217, 2637, 3136, 1975, 2960];
    shardFreqs.forEach((freq, idx) => {
      this.playTone(ctx, {
        freqStart: freq,
        freqEnd: freq * 0.86,
        type: 'sine',
        startOffset: startOffset + 0.03 + idx * 0.045,
        duration: 0.28,
        gain: 0.055,
      });
    });

    this.playNoiseSweep({
      startOffset: startOffset + 0.02,
      duration: 0.55,
      filterStart: 5000,
      filterEnd: 900,
      q: 1.6,
      gain: 0.16,
    });
  }

  playLanternCapture() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Stage 1: Chains shoot out & hook
    this.playChainRattle(0, 5);
    // Stage 2: Soul dragged inward
    this.playNoiseSweep({
      startOffset: 0.42,
      duration: 0.85,
      filterStart: 1800,
      filterEnd: 240,
      q: 4.5,
      gain: 0.2,
    });
    this.playTone(ctx, {
      freqStart: 440,
      freqEnd: 110,
      type: 'triangle',
      startOffset: 0.45,
      duration: 0.8,
      gain: 0.13,
    });
    // Stage 3: Lantern slam & eerie emerald chime seal
    this.playTone(ctx, {
      freqStart: 145,
      freqEnd: 42,
      type: 'sine',
      startOffset: 1.25,
      duration: 0.75,
      gain: 0.28,
    });
    [329.63, 493.88, 659.25].forEach((freq, i) => {
      this.playTone(ctx, {
        freqStart: freq,
        freqEnd: freq * 0.99,
        type: 'sine',
        startOffset: 1.28 + i * 0.04,
        duration: 1.15,
        gain: 0.06,
      });
    });
  }

  playIronCurse() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Heavy iron gate drop + ominous descending tritone bells
    this.playChainRattle(0, 3);
    this.playTone(ctx, {
      freqStart: 246.94,
      freqEnd: 244,
      type: 'triangle',
      startOffset: 0.35,
      duration: 0.7,
      gain: 0.13,
    });
    this.playTone(ctx, {
      freqStart: 174.61,
      freqEnd: 170,
      type: 'triangle',
      startOffset: 0.7,
      duration: 0.95,
      gain: 0.16,
    });
    this.playTone(ctx, {
      freqStart: 110,
      freqEnd: 38,
      type: 'sine',
      startOffset: 1.05,
      duration: 0.9,
      gain: 0.3,
    });
  }

  playPermaMute() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Clamping shackles + sharp void vacuum silence
    this.playChainRattle(0, 4);
    this.playTone(ctx, {
      freqStart: 980,
      freqEnd: 140,
      type: 'sawtooth',
      startOffset: 0.45,
      duration: 0.24,
      gain: 0.12,
    });
    this.playTone(ctx, {
      freqStart: 120,
      freqEnd: 36,
      type: 'sine',
      startOffset: 0.62,
      duration: 0.65,
      gain: 0.3,
    });
    // Faint muted static blip
    this.playNoiseSweep({
      startOffset: 0.62,
      duration: 0.25,
      filterStart: 1200,
      filterEnd: 160,
      q: 5,
      gain: 0.14,
    });
  }

  playThreshLaugh(startOffset = 0.85) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Ghostly lantern-chamber echo bus
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.14, ctx.currentTime);
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.36, ctx.currentTime);
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.setValueAtTime(1400, ctx.currentTime);
    const echoOut = ctx.createGain();
    echoOut.gain.setValueAtTime(0.45, ctx.currentTime);

    delay.connect(echoTone);
    echoTone.connect(feedback);
    feedback.connect(delay);
    echoTone.connect(echoOut);
    echoOut.connect(ctx.destination);

    // Thresh-style wry spectral cadence: "Heh... heh-heh... ha-ha-ha..."
    const beats = [
      { offset: 0.0, pitch: 124, bendTo: 108, dur: 0.16, breathGain: 0.16, voiceGain: 0.12 },
      { offset: 0.34, pitch: 120, bendTo: 104, dur: 0.13, breathGain: 0.17, voiceGain: 0.13 },
      { offset: 0.5, pitch: 115, bendTo: 98, dur: 0.14, breathGain: 0.18, voiceGain: 0.14 },
      { offset: 0.72, pitch: 112, bendTo: 94, dur: 0.15, breathGain: 0.16, voiceGain: 0.13 },
      { offset: 0.91, pitch: 105, bendTo: 86, dur: 0.17, breathGain: 0.14, voiceGain: 0.11 },
      { offset: 1.12, pitch: 96, bendTo: 76, dur: 0.28, breathGain: 0.11, voiceGain: 0.09 },
    ];

    const noiseBuffer = this.createNoiseBuffer(ctx, 0.35);

    beats.forEach((b) => {
      const t0 = ctx.currentTime + startOffset + b.offset;

      // 1) Breathy spectral "h-" rasp
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const raspFilter = ctx.createBiquadFilter();
      raspFilter.type = 'bandpass';
      raspFilter.frequency.setValueAtTime(1050, t0);
      raspFilter.Q.setValueAtTime(2.2, t0);

      const raspAmp = ctx.createGain();
      raspAmp.gain.setValueAtTime(0.0001, t0);
      raspAmp.gain.linearRampToValueAtTime(b.breathGain, t0 + 0.025);
      raspAmp.gain.exponentialRampToValueAtTime(0.0001, t0 + b.dur);

      noise.connect(raspFilter);
      raspFilter.connect(raspAmp);
      raspAmp.connect(ctx.destination);
      raspAmp.connect(delay);
      noise.start(t0);
      noise.stop(t0 + b.dur + 0.03);

      // 2) Hollow double-voiced spectral formant
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';

      oscA.frequency.setValueAtTime(b.pitch, t0);
      oscA.frequency.exponentialRampToValueAtTime(b.bendTo, t0 + b.dur);

      oscB.frequency.setValueAtTime(b.pitch * 1.018, t0);
      oscB.frequency.exponentialRampToValueAtTime(b.bendTo * 1.018, t0 + b.dur);

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(560, t0);
      formant.Q.setValueAtTime(3.6, t0);

      const voiceAmp = ctx.createGain();
      voiceAmp.gain.setValueAtTime(0.0001, t0);
      voiceAmp.gain.linearRampToValueAtTime(b.voiceGain, t0 + 0.03);
      voiceAmp.gain.exponentialRampToValueAtTime(0.0001, t0 + b.dur);

      oscA.connect(formant);
      oscB.connect(formant);
      formant.connect(voiceAmp);
      voiceAmp.connect(ctx.destination);
      voiceAmp.connect(delay);

      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(t0 + b.dur + 0.03);
      oscB.stop(t0 + b.dur + 0.03);
    });

    // Subtle ghostly lantern chime tail
    this.playTone(ctx, {
      freqStart: 659.25,
      freqEnd: 652,
      type: 'sine',
      startOffset: startOffset + 1.08,
      duration: 0.9,
      gain: 0.03,
    });
  }

  playCalmExhale() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    [261.63, 392.0, 523.25].forEach((freq, i) => {
      this.playTone(ctx, {
        freqStart: freq,
        freqEnd: freq,
        type: 'sine',
        startOffset: i * 0.08,
        duration: 1.4,
        gain: 0.045,
      });
    });
  }

  playRitual(ritualId, tiltLevel = 5) {
    if (this.muted) return;
    switch (ritualId) {
      case 'lantern':
        this.playLanternCapture();
        break;
      case 'shatter':
        this.playChainRattle(0, 2);
        this.playScytheSlash(0.22);
        this.playSoulShatter(0.45);
        break;
      case 'iron_curse':
        this.playIronCurse();
        break;
      case 'perma_mute':
        this.playPermaMute();
        break;
      default:
        this.playLanternCapture();
    }

    if (tiltLevel >= 9) {
      this.playThreshLaugh(0.75);
    }
  }
}

export const soulAudio = new SoulAudioEngine();
