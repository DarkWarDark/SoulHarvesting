(function (ns) {
  'use strict';

  // Guaranteed on Tilt 9-10 (weighted random; 4th clip is rare at 10%)
  var HIGH_TILT_VOICES = [
    { src: './audio/high-laugh-1.mp3', weight: 30 },
    { src: './audio/high-laugh-2.mp3', weight: 30 },
    { src: './audio/high-laugh-3.mp3', weight: 30 },
    { src: './audio/high-rare-me.mp3', weight: 10 },
  ];

  // Cycled on Tilt 1-8 (shuffled deck so all 5 play before repeating)
  var CYCLE_TILT_VOICES = [
    './audio/voice-this-way.mp3',
    './audio/voice-screaming.mp3',
    './audio/voice-no-one.mp3',
    './audio/voice-seen-soul.mp3',
    './audio/voice-my-house.mp3',
  ];

  // Voice playback tuning (balanced with procedural SFX, 1s after ritual impact)
  var VOICE_VOLUME = 0.35;
  var VOICE_DELAY_SEC = 1.05;

  // Interactive lantern poke Easter Egg (triggers at 23 pokes, random clip from 3)
  var LANTERN_POKE_VOICES = [
    { src: './audio/lantern-poke-18.mp3', quote: 'Come out and play.' },
    { src: './audio/lantern-poke-20.mp3', quote: 'I own you.' },
    { src: './audio/lantern-poke-23.mp3', quote: 'Flesh is a prison.' },
  ];
  var LANTERN_POKE_TRIGGER = 23;

  // Mordekaiser event & Realm of Death voice pools
  var MORDE_LANTERN_VOICE = {
    src: './audio/morde-click-once.mp3',
    quote: 'You only need to click once, fool.',
  };
  var MORDE_LANTERN_COOLDOWN_CLICKS = 35;
  var MORDE_HIGH_TILT_VOICES = [
    { src: './audio/morde-laugh-1.mp3', quote: 'Mmh-heh-heh-heh...' },
    { src: './audio/morde-laugh-2.mp3', quote: 'Heh-ha-ha-ha!' },
  ];
  var MORDE_CYCLE_TILT_VOICES = [
    './audio/morde-voice-shred.mp3',
    './audio/morde-voice-affliction.mp3',
    './audio/morde-voice-torment.mp3',
    './audio/morde-voice-painful.mp3',
    './audio/morde-voice-suffering.mp3',
    './audio/morde-voice-roar.mp3',
  ];

  // Kalista Fate's Call intervention voice pool (cycled through shuffled deck)
  var KALISTA_VOICES = [
    './audio/kalista-voice-spears.mp3',
    './audio/kalista-voice-time.mp3',
    './audio/kalista-voice-turn.mp3',
    './audio/kalista-voice-return.mp3',
    './audio/kalista-voice-path.mp3',
    './audio/kalista-voice-bond.mp3',
    './audio/kalista-voice-pact.mp3',
    './audio/kalista-voice-trust.mp3',
  ];

  // Karthus Requiem intervention voice pool (cycled through shuffled deck)
  var KARTHUS_VOICES = [
    './audio/karthus-voice-certainty.mp3',
    './audio/karthus-voice-crossover.mp3',
    './audio/karthus-voice-crown.mp3',
    './audio/karthus-voice-death.mp3',
    './audio/karthus-voice-laugh.mp3',
    './audio/karthus-voice-song.mp3',
    './audio/karthus-voice-souls.mp3',
    './audio/karthus-voice-time.mp3',
  ];

  // Trigger probability by tilt score (1-8 scales up; 9-10 is guaranteed 100%)
  var TILT_TRIGGER_CHANCES = {
    1: 0.08,
    2: 0.1,
    3: 0.12,
    4: 0.15,
    5: 0.18,
    6: 0.22,
    7: 0.27,
    8: 0.34,
  };

  function SoulAudioEngine() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.volume = 0.85;
    this.decodedBuffers = {};
    this.audioElements = {};
    this.activeVoiceNode = null;
    this.activeVoiceEl = null;
    this.voiceTimerId = null;
    this.voicePlayToken = 0;
    this.cycleDeck = [];
    this.lastCycleClip = null;
    this.mordeCycleDeck = [];
    this.lastMordeCycleClip = null;
    this.kalistaCycleDeck = [];
    this.lastKalistaClip = null;
    this.karthusCycleDeck = [];
    this.lastKarthusClip = null;
    this.mordeLanternCooldown = 0;
    this.lastHighTiltQuote = null;
  }

  SoulAudioEngine.prototype.ensureContext = function () {
    if (this.muted || this.volume <= 0 || typeof window === 'undefined') return null;
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function () {});
    }
    return this.ctx;
  };

  SoulAudioEngine.prototype.getMasterOutput = function (ctx) {
    if (this.masterGain) return this.masterGain;
    return ctx ? ctx.destination : null;
  };

  SoulAudioEngine.prototype.syncMasterGain = function () {
    var effective = this.muted ? 0 : this.volume;
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.015);
      } catch (_err) {
        this.masterGain.gain.value = effective;
      }
    }
    if (this.activeVoiceEl) {
      try {
        this.activeVoiceEl.volume = Math.max(0, Math.min(1, VOICE_VOLUME * effective));
      } catch (_err) {
        // ignore
      }
    }
  };

  SoulAudioEngine.prototype.setVolume = function (vol) {
    var num = Number(vol);
    if (isNaN(num)) return;
    this.volume = Math.max(0, Math.min(1, num));
    this.syncMasterGain();
  };

  SoulAudioEngine.prototype.getVolume = function () {
    return this.volume;
  };

  SoulAudioEngine.prototype.setMuted = function (muted) {
    this.muted = Boolean(muted);
    this.syncMasterGain();
    if (this.muted) {
      this.stopVoiceLine();
    }
  };

  SoulAudioEngine.prototype.stopVoiceLine = function () {
    this.voicePlayToken += 1;
    if (this.voiceTimerId) {
      clearTimeout(this.voiceTimerId);
      this.voiceTimerId = null;
    }
    if (this.activeVoiceNode) {
      try {
        this.activeVoiceNode.stop();
      } catch (_err) {
        // already stopped
      }
      this.activeVoiceNode = null;
    }
    if (this.activeVoiceEl) {
      try {
        this.activeVoiceEl.pause();
        this.activeVoiceEl.currentTime = 0;
      } catch (_err) {
        // ignore
      }
      this.activeVoiceEl = null;
    }
  };

  SoulAudioEngine.prototype.pickHighTiltVoice = function () {
    var totalWeight = 0;
    for (var i = 0; i < HIGH_TILT_VOICES.length; i++) {
      totalWeight += HIGH_TILT_VOICES[i].weight;
    }
    var roll = Math.random() * totalWeight;
    for (var j = 0; j < HIGH_TILT_VOICES.length; j++) {
      roll -= HIGH_TILT_VOICES[j].weight;
      if (roll < 0) {
        return HIGH_TILT_VOICES[j].src;
      }
    }
    return HIGH_TILT_VOICES[0].src;
  };

  SoulAudioEngine.prototype.pickCycleVoice = function () {
    if (!this.cycleDeck.length) {
      var deck = CYCLE_TILT_VOICES.slice();
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      // Avoid repeating the exact same clip across deck boundaries
      if (deck.length > 1 && deck[deck.length - 1] === this.lastCycleClip) {
        var swap = deck[0];
        deck[0] = deck[deck.length - 1];
        deck[deck.length - 1] = swap;
      }
      this.cycleDeck = deck;
    }
    var next = this.cycleDeck.pop();
    this.lastCycleClip = next;
    return next;
  };

  SoulAudioEngine.prototype.playVoiceWithElement = function (src, delaySec, token, fallbackFn) {
    var self = this;
    var triggerEl = function () {
      if (self.muted || token !== self.voicePlayToken) return;
      try {
        var el = self.audioElements[src];
        if (!el) {
          el = new Audio(src);
          el.preload = 'auto';
          self.audioElements[src] = el;
        }
        el.currentTime = 0;
        el.volume = Math.max(0, Math.min(1, VOICE_VOLUME * (self.muted ? 0 : self.volume)));
        self.activeVoiceEl = el;
        var p = el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            if (token === self.voicePlayToken && fallbackFn) fallbackFn();
          });
        }
      } catch (_err) {
        if (token === self.voicePlayToken && fallbackFn) fallbackFn();
      }
    };

    if (delaySec > 0) {
      this.voiceTimerId = setTimeout(function () {
        self.voiceTimerId = null;
        triggerEl();
      }, Math.round(delaySec * 1000));
    } else {
      triggerEl();
    }
  };

  SoulAudioEngine.prototype.playVoiceClip = function (src, delaySec, fallbackFn) {
    if (this.muted || !src) return;
    this.stopVoiceLine();
    var token = this.voicePlayToken;
    var self = this;
    var delay = delaySec !== undefined ? delaySec : VOICE_DELAY_SEC;

    var ctx = this.ensureContext();
    var playBuffer = function (buffer) {
      if (self.muted || token !== self.voicePlayToken || !ctx) return;
      var source = ctx.createBufferSource();
      source.buffer = buffer;
      var gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(VOICE_VOLUME, ctx.currentTime);
      source.connect(gainNode);
      gainNode.connect(self.getMasterOutput(ctx));
      source.onended = function () {
        if (self.activeVoiceNode === source) {
          self.activeVoiceNode = null;
        }
      };
      self.activeVoiceNode = source;
      source.start(ctx.currentTime + delay);
    };

    if (ctx && this.decodedBuffers[src]) {
      playBuffer(this.decodedBuffers[src]);
      return;
    }

    if (ctx && typeof fetch === 'function' && window.location && window.location.protocol !== 'file:') {
      var requestedAt = ctx.currentTime;
      fetch(src)
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.arrayBuffer();
        })
        .then(function (arr) {
          return ctx.decodeAudioData(arr);
        })
        .then(function (buffer) {
          self.decodedBuffers[src] = buffer;
          if (self.muted || token !== self.voicePlayToken) return;
          var elapsed = ctx.currentTime - requestedAt;
          var remaining = Math.max(0, delay - elapsed);
          var source = ctx.createBufferSource();
          source.buffer = buffer;
          var gainNode = ctx.createGain();
          gainNode.gain.setValueAtTime(VOICE_VOLUME, ctx.currentTime);
          source.connect(gainNode);
          gainNode.connect(self.getMasterOutput(ctx));
          source.onended = function () {
            if (self.activeVoiceNode === source) {
              self.activeVoiceNode = null;
            }
          };
          self.activeVoiceNode = source;
          source.start(ctx.currentTime + remaining);
        })
        .catch(function () {
          if (self.muted || token !== self.voicePlayToken) return;
          self.playVoiceWithElement(src, delay, token, fallbackFn);
        });
      return;
    }

    this.playVoiceWithElement(src, delay, token, fallbackFn);
  };

  SoulAudioEngine.prototype.pickMordeCycleVoice = function () {
    if (!this.mordeCycleDeck.length) {
      var deck = MORDE_CYCLE_TILT_VOICES.slice();
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      if (deck.length > 1 && deck[deck.length - 1] === this.lastMordeCycleClip) {
        var swap = deck[0];
        deck[0] = deck[deck.length - 1];
        deck[deck.length - 1] = swap;
      }
      this.mordeCycleDeck = deck;
    }
    var next = this.mordeCycleDeck.pop();
    this.lastMordeCycleClip = next;
    return next;
  };

  SoulAudioEngine.prototype.pickKalistaVoice = function () {
    if (!this.kalistaCycleDeck.length) {
      var deck = KALISTA_VOICES.slice();
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      if (deck.length > 1 && deck[deck.length - 1] === this.lastKalistaClip) {
        var swap = deck[0];
        deck[0] = deck[deck.length - 1];
        deck[deck.length - 1] = swap;
      }
      this.kalistaCycleDeck = deck;
    }
    var next = this.kalistaCycleDeck.pop();
    this.lastKalistaClip = next;
    return next;
  };

  SoulAudioEngine.prototype.pickKarthusVoice = function () {
    if (!this.karthusCycleDeck.length) {
      var deck = KARTHUS_VOICES.slice();
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      if (deck.length > 1 && deck[deck.length - 1] === this.lastKarthusClip) {
        var swap = deck[0];
        deck[0] = deck[deck.length - 1];
        deck[deck.length - 1] = swap;
      }
      this.karthusCycleDeck = deck;
    }
    var next = this.karthusCycleDeck.pop();
    this.lastKarthusClip = next;
    return next;
  };

  SoulAudioEngine.prototype.triggerTiltVoice = function (tiltLevel, ritualId) {
    if (this.muted) return;
    var level = Math.max(1, Math.min(10, Math.round(Number(tiltLevel) || 5)));
    var self = this;

    // Mordekaiser Realm of Death uses Mordekaiser's own voice lines (ignoring Thresh)
    if (ritualId === 'realm_of_death') {
      if (level >= 9) {
        var mordeHigh =
          MORDE_HIGH_TILT_VOICES[Math.random() < 0.5 ? 0 : 1] || MORDE_HIGH_TILT_VOICES[0];
        this.lastHighTiltQuote = mordeHigh.quote;
        this.playVoiceClip(mordeHigh.src, VOICE_DELAY_SEC);
        return;
      }
      this.lastHighTiltQuote = null;
      var mordeChance = TILT_TRIGGER_CHANCES[level] || 0.08;
      if (Math.random() < mordeChance) {
        this.playVoiceClip(this.pickMordeCycleVoice(), VOICE_DELAY_SEC);
      }
      return;
    }

    this.lastHighTiltQuote = null;

    if (level >= 9) {
      var highSrc = this.pickHighTiltVoice();
      this.playVoiceClip(highSrc, VOICE_DELAY_SEC, function () {
        self.playThreshLaugh(0);
      });
      return;
    }

    var chance = TILT_TRIGGER_CHANCES[level] || 0.1;
    if (Math.random() < chance) {
      var cycleSrc = this.pickCycleVoice();
      this.playVoiceClip(cycleSrc, VOICE_DELAY_SEC);
    }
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
    amp.connect(this.getMasterOutput(ctx));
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

  /** Hollow monochrome mirror chime when a signed-in user tries to reap themselves. */
  SoulAudioEngine.prototype.playSelfReapBlock = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, { type: 'sine', freqStart: 1046.5, freqEnd: 987.77, duration: 0.34, gain: 0.08 });
    this.playTone(ctx, { type: 'triangle', freqStart: 783.99, freqEnd: 698.46, duration: 0.48, gain: 0.065, startOffset: 0.09 });
    this.playTone(ctx, { type: 'sine', freqStart: 220, freqEnd: 196, duration: 0.65, gain: 0.075, startOffset: 0.03 });
  };

  /** Kalista's Fate's Call (1% rare intervention): Black Spear pierce + spectral tether pull + Oathsworn ward chime. */
  SoulAudioEngine.prototype.playKalistaFatesCall = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var self = this;

    // 1. Black Spear pierce (0.0s - 0.35s)
    this.playTone(ctx, { type: 'sawtooth', freqStart: 1480, freqEnd: 420, duration: 0.24, gain: 0.08, startOffset: 0.0 });
    this.playTone(ctx, { type: 'triangle', freqStart: 2240, freqEnd: 1120, duration: 0.32, gain: 0.09, startOffset: 0.02 });

    // 2. Spectral Oathsworn tether pull (rising vortex sweep, 0.28s - 1.55s)
    this.playTone(ctx, { type: 'sine', freqStart: 220, freqEnd: 660, duration: 1.15, gain: 0.11, startOffset: 0.28 });
    this.playTone(ctx, { type: 'triangle', freqStart: 330, freqEnd: 988, duration: 1.05, gain: 0.075, startOffset: 0.34 });
    this.playTone(ctx, { type: 'sine', freqStart: 445, freqEnd: 1318, duration: 0.95, gain: 0.05, startOffset: 0.42 });

    // 3. Fate's Call invulnerability vortex slam + ethereal Shadow Isles chord (1.35s - 2.65s)
    this.playTone(ctx, { type: 'sine', freqStart: 146.83, freqEnd: 73.42, duration: 0.85, gain: 0.14, startOffset: 1.32 });
    [587.33, 739.99, 880.0, 1174.66, 1318.51].forEach(function (freq, idx) {
      self.playTone(ctx, {
        type: idx % 2 === 0 ? 'sine' : 'triangle',
        freqStart: freq,
        freqEnd: freq * 0.992,
        duration: 1.25,
        gain: idx < 2 ? 0.065 : 0.042,
        startOffset: 1.35 + idx * 0.045,
      });
    });

    // 4. Play next cycled Kalista voiceline right as she appears
    var voiceSrc = this.pickKalistaVoice();
    if (voiceSrc) {
      this.playVoiceClip(voiceSrc, 0.28);
    }
  };

  /** Karthus's Requiem (1% rare encounter): Rising eerie choir channel + sky-beam lock + thunderous +3 Souls detonation. */
  SoulAudioEngine.prototype.playKarthusRequiem = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var self = this;

    // 1. Rising Requiem channel hum (0.0s - 1.75s)
    this.playTone(ctx, { type: 'sine', freqStart: 110, freqEnd: 220, duration: 1.75, gain: 0.11, startOffset: 0.0 });
    this.playTone(ctx, { type: 'triangle', freqStart: 220, freqEnd: 440, duration: 1.7, gain: 0.07, startOffset: 0.06 });
    this.playTone(ctx, { type: 'sine', freqStart: 329.63, freqEnd: 659.25, duration: 1.6, gain: 0.055, startOffset: 0.16 });
    this.playTone(ctx, { type: 'sawtooth', freqStart: 164.81, freqEnd: 329.63, duration: 1.45, gain: 0.032, startOffset: 0.25 });

    // 2. Sky-beam detonation slam (1.72s - 2.95s)
    this.playTone(ctx, { type: 'sine', freqStart: 130.81, freqEnd: 41.2, duration: 1.1, gain: 0.18, startOffset: 1.72 });
    this.playTone(ctx, { type: 'sawtooth', freqStart: 261.63, freqEnd: 65.41, duration: 0.65, gain: 0.075, startOffset: 1.72 });
    [523.25, 622.25, 783.99, 1046.5].forEach(function (freq, idx) {
      self.playTone(ctx, {
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        freqStart: freq,
        freqEnd: freq * 0.96,
        duration: 1.2,
        gain: idx < 2 ? 0.06 : 0.04,
        startOffset: 1.74 + idx * 0.035,
      });
    });

    // 3. Play next cycled Karthus voiceline right as he emerges
    var voiceSrc = this.pickKarthusVoice();
    if (voiceSrc) {
      this.playVoiceClip(voiceSrc, 0.24);
    }
  };

  /** Crystalline Black Spear deflect chime when trying to reap a Kalista-protected soul. */
  SoulAudioEngine.prototype.playKalistaBlock = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, { type: 'triangle', freqStart: 1174.66, freqEnd: 880, duration: 0.2, gain: 0.11 });
    this.playTone(ctx, { type: 'sine', freqStart: 1760, freqEnd: 1318.5, duration: 0.38, gain: 0.07, startOffset: 0.03 });
    this.playTone(ctx, { type: 'sine', freqStart: 293.66, freqEnd: 220, duration: 0.55, gain: 0.09, startOffset: 0.05 });
  };

  /** Metallic iron-lantern clink & light chain jingle when poking the lantern. */
  SoulAudioEngine.prototype.playLanternPoke = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var jitter = 0.92 + Math.random() * 0.18;
    // Iron cage tap + glass harmonic
    this.playTone(ctx, {
      type: 'triangle',
      freqStart: 1180 * jitter,
      freqEnd: 820 * jitter,
      duration: 0.11,
      gain: 0.09,
    });
    this.playTone(ctx, {
      type: 'sine',
      freqStart: 1860 * jitter,
      freqEnd: 1520 * jitter,
      duration: 0.22,
      gain: 0.045,
      startOffset: 0.015,
    });
    // Subtle chain link clink
    this.playTone(ctx, {
      type: 'triangle',
      freqStart: 960 * jitter,
      freqEnd: 740 * jitter,
      duration: 0.09,
      gain: 0.06,
      startOffset: 0.065,
    });
    this.playTone(ctx, {
      type: 'sine',
      freqStart: 220 * jitter,
      freqEnd: 165 * jitter,
      duration: 0.18,
      gain: 0.05,
      startOffset: 0.01,
    });
  };

  SoulAudioEngine.prototype.getLastHighTiltQuote = function () {
    return this.lastHighTiltQuote || null;
  };

  /** Plays Mordekaiser's iconic line on 1st lantern click during his event, then a 35-click cooldown. */
  SoulAudioEngine.prototype.playMordeLanternClick = function () {
    if (this.mordeLanternCooldown > 0) {
      this.mordeLanternCooldown -= 1;
      return null;
    }
    this.mordeLanternCooldown = MORDE_LANTERN_COOLDOWN_CLICKS;
    if (!this.muted) {
      this.playVoiceClip(MORDE_LANTERN_VOICE.src, 0.08);
    }
    return MORDE_LANTERN_VOICE.quote;
  };

  /** Plays a random Thresh whisper from the 3 clips when lantern pokes reach 23. */
  SoulAudioEngine.prototype.playLanternMilestone = function (pokeCount) {
    if (pokeCount !== LANTERN_POKE_TRIGGER || !LANTERN_POKE_VOICES.length) return null;
    var pool = LANTERN_POKE_VOICES.filter(function (item) {
      return item.src !== this.lastLanternPokeSrc;
    }, this);
    var candidates = pool.length ? pool : LANTERN_POKE_VOICES;
    var entry = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastLanternPokeSrc = entry.src;
    if (!this.muted) {
      this.playVoiceClip(entry.src, 0.12);
    }
    return entry.quote;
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
    amp.connect(this.getMasterOutput(ctx));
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
    echoOut.connect(this.getMasterOutput(ctx));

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
      raspAmp.connect(this.getMasterOutput(ctx));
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
      voiceAmp.connect(this.getMasterOutput(ctx));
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

    this.triggerTiltVoice(tiltLevel, ritualId);
  };

  ns.audio = new SoulAudioEngine();
})((window.SoulHarvester = window.SoulHarvester || {}));
