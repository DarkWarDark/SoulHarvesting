(function (ns) {
  'use strict';

  function SoulAudioEngine() {
    this.ctx = null;
    this.muted = false;
  }

  SoulAudioEngine.prototype.ensureContext = function () {
    if (this.muted || typeof window === 'undefined') return null;
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function () {});
    }
    return this.ctx;
  };

  SoulAudioEngine.prototype.setMuted = function (muted) {
    this.muted = Boolean(muted);
  };

  SoulAudioEngine.prototype.createNoiseBuffer = function (ctx, durationSec) {
    var sampleRate = ctx.sampleRate;
    var length = Math.floor(sampleRate * (durationSec || 1.0));
    var buffer = ctx.createBuffer(1, length, sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  };

  SoulAudioEngine.prototype.playTone = function (ctx, opts) {
    var startOffset = opts.startOffset || 0;
    var duration = opts.duration || 0.4;
    var gain = opts.gain !== undefined ? opts.gain : 0.15;
    var now = ctx.currentTime + startOffset;
    var osc = ctx.createOscillator();
    var amp = ctx.createGain();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freqStart, now);
    if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  };

  /** Dull spectral "clank" when a reap bounces off an active Soul Shield. */
  SoulAudioEngine.prototype.playShieldBlock = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, { type: 'triangle', freqStart: 880, freqEnd: 620, duration: 0.18, gain: 0.12 });
    this.playTone(ctx, { type: 'sine', freqStart: 1320, freqEnd: 990, duration: 0.32, gain: 0.06, startOffset: 0.02 });
    this.playTone(ctx, { type: 'sine', freqStart: 196, freqEnd: 140, duration: 0.5, gain: 0.1, startOffset: 0.04 });
  };

  SoulAudioEngine.prototype.playChainRattle = function (startOffset, count) {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var baseOffset = startOffset || 0;
    var steps = count || 4;
    for (var i = 0; i < steps; i++) {
      var offset = baseOffset + i * 0.075;
      var baseFreq = 950 + i * 160 + Math.random() * 140;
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
  };

  SoulAudioEngine.prototype.playNoiseSweep = function (opts) {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var startOffset = opts.startOffset || 0;
    var duration = opts.duration || 0.45;
    var now = ctx.currentTime + startOffset;
    var noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, duration + 0.05);

    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(opts.q || 3, now);
    filter.frequency.setValueAtTime(opts.filterStart || 300, now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.filterEnd || 2400),
      now + duration
    );

    var amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(opts.gain || 0.18, now + duration * 0.25);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.04);
  };

  SoulAudioEngine.prototype.playScytheSlash = function (startOffset) {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var offset = startOffset || 0;
    this.playNoiseSweep({
      startOffset: offset,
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
      startOffset: offset,
      duration: 0.32,
      gain: 0.14,
    });
    this.playTone(ctx, {
      freqStart: 1380,
      freqEnd: 480,
      type: 'triangle',
      startOffset: offset + 0.03,
      duration: 0.2,
      gain: 0.09,
    });
  };

  SoulAudioEngine.prototype.playSoulShatter = function (startOffset) {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var offset = startOffset !== undefined ? startOffset : 0.2;
    this.playTone(ctx, {
      freqStart: 130,
      freqEnd: 34,
      type: 'sine',
      startOffset: offset,
      duration: 0.65,
      gain: 0.28,
    });

    var shardFreqs = [1760, 2217, 2637, 3136, 1975, 2960];
    var self = this;
    shardFreqs.forEach(function (freq, idx) {
      self.playTone(ctx, {
        freqStart: freq,
        freqEnd: freq * 0.86,
        type: 'sine',
        startOffset: offset + 0.03 + idx * 0.045,
        duration: 0.28,
        gain: 0.055,
      });
    });

    this.playNoiseSweep({
      startOffset: offset + 0.02,
      duration: 0.55,
      filterStart: 5000,
      filterEnd: 900,
      q: 1.6,
      gain: 0.16,
    });
  };

  SoulAudioEngine.prototype.playLanternCapture = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;

    this.playChainRattle(0, 5);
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
    this.playTone(ctx, {
      freqStart: 145,
      freqEnd: 42,
      type: 'sine',
      startOffset: 1.25,
      duration: 0.75,
      gain: 0.28,
    });

    var self = this;
    [329.63, 493.88, 659.25].forEach(function (freq, i) {
      self.playTone(ctx, {
        freqStart: freq,
        freqEnd: freq * 0.99,
        type: 'sine',
        startOffset: 1.28 + i * 0.04,
        duration: 1.15,
        gain: 0.06,
      });
    });
  };

  SoulAudioEngine.prototype.playIronCurse = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;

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
  };

  SoulAudioEngine.prototype.playPermaMute = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;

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
    this.playNoiseSweep({
      startOffset: 0.62,
      duration: 0.25,
      filterStart: 1200,
      filterEnd: 160,
      q: 5,
      gain: 0.14,
    });
  };

  SoulAudioEngine.prototype.playRealmOfDeath = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;

    // Heavy iron chains + ominous purple arena lock
    this.playChainRattle(0, 3);

    // Deep metallic gong harmonics
    var gongFreqs = [73.42, 110.0, 155.56, 233.08, 369.99];
    var self = this;
    gongFreqs.forEach(function (freq, idx) {
      self.playTone(ctx, {
        freqStart: freq * 1.03,
        freqEnd: freq * 0.92,
        type: idx < 2 ? 'sawtooth' : 'triangle',
        startOffset: 0.28 + idx * 0.015,
        duration: 1.65 - idx * 0.14,
        gain: idx === 0 ? 0.2 : 0.085,
      });
    });

    // Nightfall mace slam sub-bass drop
    this.playTone(ctx, {
      freqStart: 120,
      freqEnd: 28,
      type: 'sine',
      startOffset: 0.52,
      duration: 1.1,
      gain: 0.34,
    });

    // Distorted iron-void sweep
    this.playNoiseSweep({
      startOffset: 0.48,
      duration: 0.95,
      filterStart: 2200,
      filterEnd: 110,
      q: 4.2,
      gain: 0.24,
    });
  };

  SoulAudioEngine.prototype.playThreshLaugh = function (startOffset) {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var baseOffset = startOffset !== undefined ? startOffset : 0.75;
    var delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.14, ctx.currentTime);
    var feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.36, ctx.currentTime);
    var echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.setValueAtTime(1400, ctx.currentTime);
    var echoOut = ctx.createGain();
    echoOut.gain.setValueAtTime(0.45, ctx.currentTime);

    delay.connect(echoTone);
    echoTone.connect(feedback);
    feedback.connect(delay);
    echoTone.connect(echoOut);
    echoOut.connect(ctx.destination);

    // Thresh-style wry spectral cadence: "Heh... heh-heh... ha-ha-ha..."
    var beats = [
      { offset: 0.0, pitch: 124, bendTo: 108, dur: 0.16, breathGain: 0.16, voiceGain: 0.12 },
      { offset: 0.34, pitch: 120, bendTo: 104, dur: 0.13, breathGain: 0.17, voiceGain: 0.13 },
      { offset: 0.5, pitch: 115, bendTo: 98, dur: 0.14, breathGain: 0.18, voiceGain: 0.14 },
      { offset: 0.72, pitch: 112, bendTo: 94, dur: 0.15, breathGain: 0.16, voiceGain: 0.13 },
      { offset: 0.91, pitch: 105, bendTo: 86, dur: 0.17, breathGain: 0.14, voiceGain: 0.11 },
      { offset: 1.12, pitch: 96, bendTo: 76, dur: 0.28, breathGain: 0.11, voiceGain: 0.09 },
    ];

    var noiseBuffer = this.createNoiseBuffer(ctx, 0.35);

    beats.forEach(function (b) {
      var t0 = ctx.currentTime + baseOffset + b.offset;

      var noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      var raspFilter = ctx.createBiquadFilter();
      raspFilter.type = 'bandpass';
      raspFilter.frequency.setValueAtTime(1050, t0);
      raspFilter.Q.setValueAtTime(2.2, t0);

      var raspAmp = ctx.createGain();
      raspAmp.gain.setValueAtTime(0.0001, t0);
      raspAmp.gain.linearRampToValueAtTime(b.breathGain, t0 + 0.025);
      raspAmp.gain.exponentialRampToValueAtTime(0.0001, t0 + b.dur);

      noise.connect(raspFilter);
      raspFilter.connect(raspAmp);
      raspAmp.connect(ctx.destination);
      raspAmp.connect(delay);
      noise.start(t0);
      noise.stop(t0 + b.dur + 0.03);

      var oscA = ctx.createOscillator();
      var oscB = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';

      oscA.frequency.setValueAtTime(b.pitch, t0);
      oscA.frequency.exponentialRampToValueAtTime(b.bendTo, t0 + b.dur);

      oscB.frequency.setValueAtTime(b.pitch * 1.018, t0);
      oscB.frequency.exponentialRampToValueAtTime(b.bendTo * 1.018, t0 + b.dur);

      var formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(560, t0);
      formant.Q.setValueAtTime(3.6, t0);

      var voiceAmp = ctx.createGain();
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

    this.playTone(ctx, {
      freqStart: 659.25,
      freqEnd: 652,
      type: 'sine',
      startOffset: baseOffset + 1.08,
      duration: 0.9,
      gain: 0.03,
    });
  };

  SoulAudioEngine.prototype.playCalmExhale = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var self = this;
    [261.63, 392.0, 523.25].forEach(function (freq, i) {
      self.playTone(ctx, {
        freqStart: freq,
        freqEnd: freq,
        type: 'sine',
        startOffset: i * 0.08,
        duration: 1.4,
        gain: 0.045,
      });
    });
  };

  SoulAudioEngine.prototype.playRitual = function (ritualId, tiltLevel) {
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
      case 'realm_of_death':
        this.playRealmOfDeath();
        break;
      default:
        this.playLanternCapture();
    }

    if ((tiltLevel || 5) >= 9) {
      this.playThreshLaugh(0.75);
    }
  };

  ns.audio = new SoulAudioEngine();
})((window.SoulHarvester = window.SoulHarvester || {}));
