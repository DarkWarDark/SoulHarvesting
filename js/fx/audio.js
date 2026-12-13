(function (ns) {
  'use strict';

  var VOICE_VOLUME = 0.35;
  var VOICE_DELAY_SEC = 1.05;
  var MORDE_LANTERN_COOLDOWN_CLICKS = 35;
  var VIEGO_VOICE_DECK_KEY = 'soul_harvester_viego_deck_v1';

  var HIGH_TILT_VOICES = [
    { src: './audio/thresh/high-laugh-1.mp3', weight: 30 },
    { src: './audio/thresh/high-laugh-2.mp3', weight: 30 },
    { src: './audio/thresh/high-laugh-3.mp3', weight: 30 },
    { src: './audio/thresh/high-rare-me.mp3', weight: 10 },
  ];

  var CYCLE_TILT_VOICES = [
    './audio/thresh/voice-this-way.mp3',
    './audio/thresh/voice-screaming.mp3',
    './audio/thresh/voice-no-one.mp3',
    './audio/thresh/voice-seen-soul.mp3',
    './audio/thresh/voice-my-house.mp3',
  ];

  var LANTERN_POKE_VOICES = [
    { src: './audio/thresh/lantern-poke-18.mp3', quote: 'Come out and play.' },
    { src: './audio/thresh/lantern-poke-20.mp3', quote: 'I own you.' },
    { src: './audio/thresh/lantern-poke-23.mp3', quote: 'Flesh is a prison.' },
  ];

  var MORDE_Q_SFX = './audio/mordekaiser/morde-q-slam.ogg';
  var MORDE_LANTERN_VOICE = {
    src: './audio/mordekaiser/morde-click-once.mp3',
    quote: 'You only need to click once, fool.',
  };
  var MORDE_HIGH_TILT_VOICES = [
    { src: './audio/mordekaiser/morde-laugh-1.mp3', quote: 'Mmh-heh-heh-heh...' },
    { src: './audio/mordekaiser/morde-laugh-2.mp3', quote: 'Heh-ha-ha-ha!' },
  ];
  var MORDE_CYCLE_TILT_VOICES = [
    './audio/mordekaiser/morde-voice-shred.mp3',
    './audio/mordekaiser/morde-voice-affliction.mp3',
    './audio/mordekaiser/morde-voice-torment.mp3',
    './audio/mordekaiser/morde-voice-painful.mp3',
    './audio/mordekaiser/morde-voice-suffering.mp3',
    './audio/mordekaiser/morde-voice-roar.mp3',
  ];

  var KALISTA_VOICES = [
    './audio/kalista/kalista-voice-spears.mp3',
    './audio/kalista/kalista-voice-time.mp3',
    './audio/kalista/kalista-voice-turn.mp3',
    './audio/kalista/kalista-voice-return.mp3',
    './audio/kalista/kalista-voice-path.mp3',
    './audio/kalista/kalista-voice-bond.mp3',
    './audio/kalista/kalista-voice-pact.mp3',
    './audio/kalista/kalista-voice-trust.mp3',
  ];

  var KARTHUS_VOICES = [
    './audio/karthus/karthus-voice-certainty.mp3',
    './audio/karthus/karthus-voice-crossover.mp3',
    './audio/karthus/karthus-voice-crown.mp3',
    './audio/karthus/karthus-voice-death.mp3',
    './audio/karthus/karthus-voice-laugh.mp3',
    './audio/karthus/karthus-voice-song.mp3',
    './audio/karthus/karthus-voice-souls.mp3',
    './audio/karthus/karthus-voice-time.mp3',
  ];

  var VIEGO_ENCOUNTER_VOICE = './audio/viego/viego-encounter-laugh.ogg';
  var VIEGO_VOICES = [
    './audio/viego/viego-voice-brought-ruin.ogg',
    './audio/viego/viego-voice-carnage.ogg',
    './audio/viego/viego-voice-consume.ogg',
    './audio/viego/viego-voice-demand.ogg',
    './audio/viego/viego-voice-deny.ogg',
    './audio/viego/viego-voice-desire.ogg',
    './audio/viego/viego-voice-face-king.ogg',
    './audio/viego/viego-voice-forward-mist.ogg',
    './audio/viego/viego-voice-laugh-short.ogg',
    './audio/viego/viego-voice-not-hero.ogg',
    './audio/viego/viego-voice-pain.ogg',
    './audio/viego/viego-voice-ruin-all.ogg',
    './audio/viego/viego-voice-ruination.ogg',
    './audio/viego/viego-voice-stop-me.ogg',
  ];

  var KINDRED_CHAMPION_VOICES = {
    karthus: './audio/kindred/champions/kindred-voice-karthus.mp3',
  };
  var KINDRED_ENCOUNTER_VOICES = [
    './audio/kindred/encounters/kindred-voice-sharper-blade.mp3',
    './audio/kindred/encounters/kindred-voice-all-things.mp3',
    './audio/kindred/encounters/kindred-voice-closing-act.mp3',
    './audio/kindred/encounters/kindred-voice-fate-hunts.mp3',
    './audio/kindred/encounters/kindred-voice-life-ours.mp3',
    './audio/kindred/encounters/kindred-voice-denial.mp3',
  ];
  var KINDRED_GAZE_ARRIVAL_VOICES = [
    './audio/kindred/easteregg/kindred-gaze-shadow.mp3',
    './audio/kindred/easteregg/kindred-gaze-steal.mp3',
    './audio/kindred/easteregg/kindred-gaze-ends.mp3',
  ];
  var KINDRED_GAZE_LANTERN_VOICE = {
    src: './audio/kindred/easteregg/kindred-gaze-lantern.mp3',
    quote: 'Peacefully they go... Hungry we follow.',
  };

  var TILT_TRIGGER_CHANCES = [0, 0.08, 0.1, 0.12, 0.15, 0.18, 0.22, 0.27, 0.34];

  // Declarative procedural SFX recipes: { kind: 'tone'|'noise'|'chord'|'rattle', ... }
  var SFX_RECIPES = {
    shieldBlock: [
      { kind: 'tone', type: 'triangle', f0: 880, f1: 620, dur: 0.18, gain: 0.12, at: 0 },
      { kind: 'tone', type: 'sine', f0: 1320, f1: 990, dur: 0.32, gain: 0.06, at: 0.02 },
      { kind: 'tone', type: 'sine', f0: 196, f1: 140, dur: 0.5, gain: 0.1, at: 0.04 },
    ],
    selfReapBlock: [
      { kind: 'tone', type: 'sine', f0: 1046.5, f1: 987.77, dur: 0.34, gain: 0.08, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 783.99, f1: 698.46, dur: 0.48, gain: 0.065, at: 0.09 },
      { kind: 'tone', type: 'sine', f0: 220, f1: 196, dur: 0.65, gain: 0.075, at: 0.03 },
    ],
    kalistaBlock: [
      { kind: 'tone', type: 'triangle', f0: 1174.66, f1: 880, dur: 0.2, gain: 0.11, at: 0 },
      { kind: 'tone', type: 'sine', f0: 1760, f1: 1318.5, dur: 0.38, gain: 0.07, at: 0.03 },
      { kind: 'tone', type: 'sine', f0: 293.66, f1: 220, dur: 0.55, gain: 0.09, at: 0.05 },
    ],
    achievementBronze: [
      { kind: 'tone', type: 'triangle', f0: 329.63, f1: 329.63, dur: 0.48, gain: 0.09, at: 0 },
      { kind: 'tone', type: 'sine', f0: 659.25, f1: 659.25, dur: 0.42, gain: 0.11, at: 0.02 },
      { kind: 'tone', type: 'sine', f0: 987.77, f1: 987.77, dur: 0.65, gain: 0.12, at: 0.14 },
      { kind: 'tone', type: 'triangle', f0: 1318.51, f1: 1312, dur: 0.52, gain: 0.055, at: 0.18 },
    ],
    achievementSilver: [
      { kind: 'tone', type: 'sine', f0: 146.83, f1: 220, dur: 0.95, gain: 0.1, at: 0 },
      { kind: 'chord', freqs: [587.33, 739.99, 880, 1174.66], types: ['triangle', 'sine'], bend: 1.0, dur: 0.95, gains: [0.09, 0.095, 0.105, 0.11], at: 0.02, step: 0.085 },
      { kind: 'tone', type: 'sine', f0: 1760, f1: 1752, dur: 0.85, gain: 0.055, at: 0.32 },
    ],
    achievementGold: [
      { kind: 'tone', type: 'sine', f0: 130.81, f1: 65.41, dur: 1.25, gain: 0.16, at: 0 },
      { kind: 'noise', at: 0.04, dur: 0.5, f0: 1400, f1: 4200, q: 3.5, gain: 0.06 },
      { kind: 'chord', freqs: [523.25, 659.25, 783.99, 987.77, 1046.5], types: ['triangle', 'sine'], bend: 1.0, dur: 1.35, gains: [0.09, 0.095, 0.1, 0.105, 0.12], at: 0.05, step: 0.075 },
      { kind: 'tone', type: 'sine', f0: 2093, f1: 2085, dur: 1.1, gain: 0.065, at: 0.38 },
    ],
    achievementMythic: [
      { kind: 'tone', type: 'sine', f0: 98, f1: 49, dur: 1.65, gain: 0.2, at: 0 },
      { kind: 'noise', at: 0.02, dur: 0.72, f0: 900, f1: 5200, q: 3.2, gain: 0.08 },
      { kind: 'tone', type: 'triangle', f0: 196, f1: 392, dur: 0.85, gain: 0.09, at: 0.04 },
      { kind: 'chord', freqs: [392, 493.88, 587.33, 783.99, 987.77, 1174.66], types: ['triangle', 'sine'], bend: 1.0, dur: 1.65, gains: [0.085, 0.09, 0.095, 0.105, 0.115, 0.125], at: 0.08, step: 0.068 },
      { kind: 'tone', type: 'sine', f0: 2349.32, f1: 2340, dur: 1.35, gain: 0.07, at: 0.48 },
    ],
    lanternCapture: [
      { kind: 'rattle', at: 0, count: 5 },
      { kind: 'noise', at: 0.42, dur: 0.85, f0: 1800, f1: 240, q: 4.5, gain: 0.2 },
      { kind: 'tone', type: 'triangle', f0: 440, f1: 110, dur: 0.8, gain: 0.13, at: 0.45 },
      { kind: 'tone', type: 'sine', f0: 145, f1: 42, dur: 0.75, gain: 0.28, at: 1.25 },
      { kind: 'chord', freqs: [329.63, 493.88, 659.25], types: ['sine'], bend: 0.99, dur: 1.15, gain: 0.06, at: 1.28, step: 0.04 },
    ],
    shatter: [
      { kind: 'rattle', at: 0, count: 2 },
      { kind: 'noise', at: 0.22, dur: 0.34, f0: 4200, f1: 420, q: 2.2, gain: 0.26 },
      { kind: 'tone', type: 'sawtooth', f0: 620, f1: 78, dur: 0.32, gain: 0.14, at: 0.22 },
      { kind: 'tone', type: 'triangle', f0: 1380, f1: 480, dur: 0.2, gain: 0.09, at: 0.25 },
      { kind: 'tone', type: 'sine', f0: 130, f1: 34, dur: 0.65, gain: 0.28, at: 0.45 },
      { kind: 'chord', freqs: [1760, 2217, 2637, 3136, 1975, 2960], types: ['sine'], bend: 0.86, dur: 0.28, gain: 0.055, at: 0.48, step: 0.045 },
      { kind: 'noise', at: 0.47, dur: 0.55, f0: 5000, f1: 900, q: 1.6, gain: 0.16 },
    ],
    ironCurse: [
      { kind: 'rattle', at: 0, count: 3 },
      { kind: 'tone', type: 'triangle', f0: 246.94, f1: 244, dur: 0.7, gain: 0.13, at: 0.35 },
      { kind: 'tone', type: 'triangle', f0: 174.61, f1: 170, dur: 0.95, gain: 0.16, at: 0.7 },
      { kind: 'tone', type: 'sine', f0: 110, f1: 38, dur: 0.9, gain: 0.3, at: 1.05 },
    ],
    permaMute: [
      { kind: 'rattle', at: 0, count: 4 },
      { kind: 'tone', type: 'sawtooth', f0: 980, f1: 140, dur: 0.24, gain: 0.12, at: 0.45 },
      { kind: 'tone', type: 'sine', f0: 120, f1: 36, dur: 0.65, gain: 0.3, at: 0.62 },
      { kind: 'noise', at: 0.62, dur: 0.25, f0: 1200, f1: 160, q: 5, gain: 0.14 },
    ],
    kalistaFatesCall: [
      { kind: 'tone', type: 'sawtooth', f0: 1480, f1: 420, dur: 0.24, gain: 0.08, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 2240, f1: 1120, dur: 0.32, gain: 0.09, at: 0.02 },
      { kind: 'tone', type: 'sine', f0: 220, f1: 660, dur: 1.15, gain: 0.11, at: 0.28 },
      { kind: 'tone', type: 'triangle', f0: 330, f1: 988, dur: 1.05, gain: 0.075, at: 0.34 },
      { kind: 'tone', type: 'sine', f0: 445, f1: 1318, dur: 0.95, gain: 0.05, at: 0.42 },
      { kind: 'tone', type: 'sine', f0: 146.83, f1: 73.42, dur: 0.85, gain: 0.14, at: 1.32 },
      { kind: 'chord', freqs: [587.33, 739.99, 880, 1174.66, 1318.51], types: ['sine', 'triangle'], bend: 0.992, dur: 1.25, gains: [0.065, 0.065, 0.042, 0.042, 0.042], at: 1.35, step: 0.045 },
    ],
    karthusRequiem: [
      { kind: 'tone', type: 'sine', f0: 110, f1: 220, dur: 1.75, gain: 0.11, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 220, f1: 440, dur: 1.7, gain: 0.07, at: 0.06 },
      { kind: 'tone', type: 'sine', f0: 329.63, f1: 659.25, dur: 1.6, gain: 0.055, at: 0.16 },
      { kind: 'tone', type: 'sawtooth', f0: 164.81, f1: 329.63, dur: 1.45, gain: 0.032, at: 0.25 },
      { kind: 'tone', type: 'sine', f0: 130.81, f1: 41.2, dur: 1.1, gain: 0.18, at: 1.72 },
      { kind: 'tone', type: 'sawtooth', f0: 261.63, f1: 65.41, dur: 0.65, gain: 0.075, at: 1.72 },
      { kind: 'chord', freqs: [523.25, 622.25, 783.99, 1046.5], types: ['triangle', 'sine'], bend: 0.96, dur: 1.2, gains: [0.06, 0.06, 0.04, 0.04], at: 1.74, step: 0.035 },
    ],
    viegoDomination: [
      { kind: 'noise', at: 0.0, dur: 0.78, f0: 150, f1: 1100, q: 2.2, gain: 0.14 },
      { kind: 'noise', at: 0.36, dur: 0.78, f0: 240, f1: 1480, q: 2.2, gain: 0.165 },
      { kind: 'noise', at: 0.72, dur: 0.78, f0: 330, f1: 1860, q: 2.2, gain: 0.19 },
      { kind: 'noise', at: 1.08, dur: 0.78, f0: 420, f1: 2240, q: 2.2, gain: 0.215 },
      { kind: 'tone', type: 'sine', f0: 58.27, f1: 130.81, dur: 1.82, gain: 0.16, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 116.54, f1: 261.63, dur: 1.72, gain: 0.085, at: 0.1 },
      { kind: 'tone', type: 'sine', f0: 128, f1: 28, dur: 1.5, gain: 0.3, at: 1.85 },
      { kind: 'tone', type: 'sawtooth', f0: 196, f1: 44, dur: 0.72, gain: 0.12, at: 1.85 },
      { kind: 'noise', at: 1.85, dur: 0.95, f0: 4200, f1: 200, q: 1.25, gain: 0.26 },
      { kind: 'chord', freqs: [220, 261.63, 329.63, 440, 523.25], types: ['sine', 'triangle'], bend: 0.99, dur: 1.65, gains: [0.068, 0.068, 0.04, 0.04, 0.04], at: 1.89, step: 0.045 },
    ],
    calmExhale: [
      { kind: 'chord', freqs: [261.63, 392, 523.25], types: ['sine'], bend: 1, dur: 1.4, gain: 0.045, at: 0, step: 0.08 },
    ],
    kindredDraw: [
      { kind: 'noise', at: 0, dur: 0.32, f0: 850, f1: 2100, q: 3.4, gain: 0.055 },
      { kind: 'tone', type: 'sine', f0: 329.63, f1: 493.88, dur: 0.36, gain: 0.04, at: 0.02 },
    ],
    kindredRespite: [
      { kind: 'noise', at: 0, dur: 0.28, f0: 1800, f1: 4600, q: 2.6, gain: 0.13 },
      { kind: 'tone', type: 'triangle', f0: 1174.66, f1: 587.33, dur: 0.18, gain: 0.08, at: 0.01 },
      { kind: 'noise', at: 0.16, dur: 0.32, f0: 2800, f1: 420, q: 1.5, gain: 0.12 },
      { kind: 'tone', type: 'sine', f0: 130.81, f1: 55, dur: 0.52, gain: 0.14, at: 0.16 },
      { kind: 'chord', freqs: [523.25, 783.99, 1046.5], types: ['sine'], bend: 1.002, dur: 0.85, gains: [0.036, 0.028, 0.02], at: 0.18, step: 0.035 },
    ],
  };

  function SoulAudioEngine() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.volume = 0.85;
    this.decodedBuffers = {};
    this.audioElements = {};
    this.activeVoiceNode = null;
    this.activeVoiceGain = null;
    this.activeVoiceEl = null;
    this.voiceTimerId = null;
    this.kindredVoiceTimerId = null;
    this.voicePlayToken = 0;
    this.mordeLanternCooldown = 0;
    this.lastHighTiltQuote = null;
    this.lastLanternPokeSrc = null;

    this.decks = {
      thresh: ns.utils.createShuffledDeck(CYCLE_TILT_VOICES),
      mordekaiser: ns.utils.createShuffledDeck(MORDE_CYCLE_TILT_VOICES),
      kalista: ns.utils.createShuffledDeck(KALISTA_VOICES),
      karthus: ns.utils.createShuffledDeck(KARTHUS_VOICES),
      kindred: ns.utils.createShuffledDeck(KINDRED_ENCOUNTER_VOICES),
      kindredGaze: ns.utils.createShuffledDeck(KINDRED_GAZE_ARRIVAL_VOICES),
    };
    this.viegoDeckHour = -1;
    this.viegoDeck = null;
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
    return this.masterGain || (ctx ? ctx.destination : null);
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
    if (this.muted) this.stopVoiceLine();
  };

  SoulAudioEngine.prototype.stopVoiceLine = function () {
    this.voicePlayToken += 1;
    if (this.voiceTimerId) {
      clearTimeout(this.voiceTimerId);
      this.voiceTimerId = null;
    }
    if (this.kindredVoiceTimerId) {
      clearTimeout(this.kindredVoiceTimerId);
      this.kindredVoiceTimerId = null;
    }
    if (this.activeVoiceNode) {
      try { this.activeVoiceNode.stop(); } catch (_err) {}
      this.activeVoiceNode = null;
    }
    this.activeVoiceGain = null;
    if (this.activeVoiceEl) {
      try {
        this.activeVoiceEl.pause();
        this.activeVoiceEl.currentTime = 0;
      } catch (_err) {}
      this.activeVoiceEl = null;
    }
  };

  SoulAudioEngine.prototype.fadeOutVoiceLine = function (fadeSec) {
    var dur = Math.max(0.05, Number(fadeSec) || 0.22);
    if (this.voiceTimerId) {
      clearTimeout(this.voiceTimerId);
      this.voiceTimerId = null;
    }
    if (this.activeVoiceNode && this.activeVoiceGain && this.ctx) {
      var node = this.activeVoiceNode;
      var gain = this.activeVoiceGain;
      var now = this.ctx.currentTime;
      this.activeVoiceNode = null;
      this.activeVoiceGain = null;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        node.stop(now + dur + 0.03);
      } catch (_err) {
        try { node.stop(); } catch (_e) {}
      }
    }
    if (this.activeVoiceEl) {
      var el = this.activeVoiceEl;
      this.activeVoiceEl = null;
      var startVol = el.volume;
      var steps = 8;
      var stepMs = Math.max(16, Math.round((dur * 1000) / steps));
      var idx = 0;
      var tick = setInterval(function () {
        idx += 1;
        try {
          el.volume = Math.max(0, startVol * (1 - idx / steps));
          if (idx >= steps) {
            clearInterval(tick);
            el.pause();
            el.currentTime = 0;
          }
        } catch (_err) {
          clearInterval(tick);
        }
      }, stepMs);
    }
  };

  SoulAudioEngine.prototype.isVoicePlaying = function () {
    return Boolean(
      this.voiceTimerId ||
        this.activeVoiceNode ||
        (this.activeVoiceEl && !this.activeVoiceEl.paused && !this.activeVoiceEl.ended)
    );
  };

  SoulAudioEngine.prototype.pickViegoVoice = function () {
    var hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
    if (!this.viegoDeck || this.viegoDeckHour !== hourBucket) {
      var saved = ns.utils.storage.getJson(VIEGO_VOICE_DECK_KEY, null);
      if (saved && saved.hourBucket !== hourBucket) {
        ns.utils.storage.remove(VIEGO_VOICE_DECK_KEY);
      }
      this.viegoDeck = ns.utils.createShuffledDeck(VIEGO_VOICES, { storageKey: VIEGO_VOICE_DECK_KEY });
      this.viegoDeckHour = hourBucket;
    }
    var picked = this.viegoDeck.next(null);
    var st = ns.utils.storage.getJson(VIEGO_VOICE_DECK_KEY, null);
    if (st) {
      st.hourBucket = hourBucket;
      ns.utils.storage.setJson(VIEGO_VOICE_DECK_KEY, st);
    }
    return picked;
  };

  /* ---- Unified Audio Asset Player (WebAudio + HTMLAudio Fallback) ---- */

  SoulAudioEngine.prototype.playAudioAsset = function (opts) {
    var src = opts && opts.src;
    if (this.muted || this.volume <= 0 || !src) return;

    var self = this;
    var isVoice = Boolean(opts.isVoice);
    var gainScale = typeof opts.gain === 'number' ? opts.gain : VOICE_VOLUME;
    var delay = typeof opts.delaySec === 'number' ? opts.delaySec : 0;
    var fallbackFn = opts.fallbackFn;

    var token = this.voicePlayToken;
    if (isVoice) {
      this.stopVoiceLine();
      token = this.voicePlayToken;
    }

    var isCancelled = function () {
      return self.muted || self.volume <= 0 || (isVoice && token !== self.voicePlayToken);
    };

    var playViaElement = function (elDelay) {
      var trigger = function () {
        if (isCancelled()) return;
        try {
          var el = self.audioElements[src];
          if (!el) {
            el = new Audio(src);
            el.preload = 'auto';
            self.audioElements[src] = el;
          }
          el.currentTime = 0;
          el.volume = Math.max(0, Math.min(1, gainScale * self.volume));
          if (isVoice) {
            self.activeVoiceEl = el;
            el.onended = function () {
              if (self.activeVoiceEl === el) self.activeVoiceEl = null;
            };
          }
          var p = el.play();
          if (p && typeof p.catch === 'function') {
            p.catch(function () {
              if (!isCancelled() && fallbackFn) fallbackFn();
            });
          }
        } catch (_err) {
          if (!isCancelled() && fallbackFn) fallbackFn();
        }
      };

      if (elDelay > 0) {
        var tid = setTimeout(function () {
          if (isVoice) self.voiceTimerId = null;
          trigger();
        }, Math.round(elDelay * 1000));
        if (isVoice) self.voiceTimerId = tid;
      } else {
        trigger();
      }
    };

    var ctx = this.ensureContext();
    var startBuffer = function (buffer, startDelay) {
      if (isCancelled() || !ctx) return;
      var source = ctx.createBufferSource();
      source.buffer = buffer;
      var gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(gainScale, ctx.currentTime);
      source.connect(gainNode);
      gainNode.connect(self.getMasterOutput(ctx));
      if (isVoice) {
        source.onended = function () {
          if (self.activeVoiceNode === source) {
            self.activeVoiceNode = null;
            self.activeVoiceGain = null;
          }
        };
        self.activeVoiceNode = source;
        self.activeVoiceGain = gainNode;
      }
      source.start(ctx.currentTime + Math.max(0, startDelay));
    };

    if (ctx && this.decodedBuffers[src]) {
      startBuffer(this.decodedBuffers[src], delay);
      return;
    }

    if (ctx && ns.utils.canUseRemoteHttp()) {
      var requestedAt = ctx.currentTime;
      fetch(src)
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.arrayBuffer();
        })
        .then(function (arr) { return ctx.decodeAudioData(arr); })
        .then(function (buffer) {
          self.decodedBuffers[src] = buffer;
          startBuffer(buffer, delay - (ctx.currentTime - requestedAt));
        })
        .catch(function () {
          if (!isCancelled()) playViaElement(Math.max(0, delay - (ctx.currentTime - requestedAt)));
        });
      return;
    }

    playViaElement(delay);
  };

  SoulAudioEngine.prototype.playVoiceClip = function (src, delaySec, fallbackFn) {
    this.playAudioAsset({
      src: src,
      isVoice: true,
      gain: VOICE_VOLUME,
      delaySec: delaySec !== undefined ? delaySec : VOICE_DELAY_SEC,
      fallbackFn: fallbackFn,
    });
  };

  SoulAudioEngine.prototype.playSfxClip = function (src, gainMultiplier, fallbackFn) {
    this.playAudioAsset({
      src: src,
      isVoice: false,
      gain: typeof gainMultiplier === 'number' ? gainMultiplier : 0.72,
      delaySec: 0,
      fallbackFn: fallbackFn,
    });
  };

  /* ---- Procedural Web Audio Synth ---- */

  SoulAudioEngine.prototype.createNoiseBuffer = function (ctx, durationSec) {
    var sr = ctx.sampleRate;
    var len = Math.max(1, Math.floor(sr * (durationSec || 1.0)));
    var buf = ctx.createBuffer(1, len, sr);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    return buf;
  };

  SoulAudioEngine.prototype.playTone = function (ctx, opts) {
    var duration = Math.max(0.04, opts.duration || 0.4);
    var now = ctx.currentTime + (opts.startOffset || 0);
    var f0 = Math.max(20, opts.freqStart || 220);
    var osc = ctx.createOscillator();
    var amp = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(f0, now);
    if (opts.freqEnd && opts.freqEnd !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + duration);
    }
    var attack = Math.min(0.02, duration * 0.25);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(opts.gain !== undefined ? opts.gain : 0.15, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(this.getMasterOutput(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.03);
  };

  SoulAudioEngine.prototype.playNoiseSweep = function (opts) {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var duration = Math.max(0.05, opts.duration || 0.45);
    var now = ctx.currentTime + (opts.startOffset || 0);
    var noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, duration + 0.05);
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(opts.q || 3, now);
    filter.frequency.setValueAtTime(Math.max(40, opts.filterStart || 300), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEnd || 2400), now + duration);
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

  SoulAudioEngine.prototype.playChainRattle = function (startOffset, count) {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var base = startOffset || 0;
    var steps = count || 4;
    for (var i = 0; i < steps; i++) {
      var at = base + i * 0.075;
      var f = 950 + i * 160 + Math.random() * 140;
      this.playTone(ctx, { freqStart: f, freqEnd: f * 0.78, type: 'triangle', startOffset: at, duration: 0.14, gain: 0.08 });
      this.playTone(ctx, { freqStart: f * 1.47, freqEnd: f * 1.12, type: 'sine', startOffset: at, duration: 0.1, gain: 0.05 });
    }
  };

  SoulAudioEngine.prototype.playRecipe = function (recipeKey) {
    var steps = SFX_RECIPES[recipeKey];
    var ctx = steps ? this.ensureContext() : null;
    if (!ctx) return;
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if (s.kind === 'tone') {
        this.playTone(ctx, { type: s.type, freqStart: s.f0, freqEnd: s.f1, duration: s.dur, gain: s.gain, startOffset: s.at });
      } else if (s.kind === 'noise') {
        this.playNoiseSweep({ startOffset: s.at, duration: s.dur, filterStart: s.f0, filterEnd: s.f1, q: s.q, gain: s.gain });
      } else if (s.kind === 'rattle') {
        this.playChainRattle(s.at, s.count);
      } else if (s.kind === 'chord') {
        for (var j = 0; j < s.freqs.length; j++) {
          var freq = s.freqs[j];
          this.playTone(ctx, {
            type: s.types[j % s.types.length],
            freqStart: freq,
            freqEnd: freq * (s.bend || 1),
            duration: s.dur,
            gain: s.gains ? s.gains[j] : s.gain,
            startOffset: (s.at || 0) + j * (s.step || 0),
          });
        }
      }
    }
  };

  /* ---- Named SFX & Encounter Triggers ---- */

  SoulAudioEngine.prototype.playShieldBlock = function () { this.playRecipe('shieldBlock'); };
  SoulAudioEngine.prototype.playSelfReapBlock = function () { this.playRecipe('selfReapBlock'); };
  SoulAudioEngine.prototype.playKalistaBlock = function () { this.playRecipe('kalistaBlock'); };
  SoulAudioEngine.prototype.playCalmExhale = function () { this.playRecipe('calmExhale'); };

  SoulAudioEngine.prototype.playKalistaFatesCall = function () {
    this.playRecipe('kalistaFatesCall');
    var src = this.decks.kalista.next(null);
    if (src) this.playVoiceClip(src, 0.28);
  };

  SoulAudioEngine.prototype.playKarthusRequiem = function () {
    this.playRecipe('karthusRequiem');
    var src = this.decks.karthus.next(null);
    if (src) this.playVoiceClip(src, 0.24);
  };

  SoulAudioEngine.prototype.playViegoDomination = function () {
    this.playRecipe('viegoDomination');
    this.playVoiceClip(VIEGO_ENCOUNTER_VOICE, 1.96);
  };

  SoulAudioEngine.prototype.playViegoEchoChime = function (startOffset) {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var offset = startOffset !== undefined ? startOffset : 0.72;
    var freqs = [587.33, 880, 1174.66];
    for (var i = 0; i < freqs.length; i++) {
      this.playTone(ctx, {
        type: i === 1 ? 'triangle' : 'sine',
        freqStart: freqs[i],
        freqEnd: freqs[i] * 1.02,
        duration: 0.55,
        gain: 0.065 - i * 0.012,
        startOffset: offset + i * 0.07,
      });
    }
  };

  SoulAudioEngine.prototype.playViegoIdleVoice = function () {
    if (this.muted || this.volume <= 0 || this.isVoicePlaying()) return false;
    var src = this.pickViegoVoice();
    if (!src) return false;
    this.playVoiceClip(src, 0.05);
    return true;
  };

  SoulAudioEngine.prototype.playKindredDraw = function () {
    if (this.muted || this.volume <= 0) return;
    this.playRecipe('kindredDraw');
  };

  SoulAudioEngine.prototype.playKindredRespite = function (interrupted) {
    if (this.muted || this.volume <= 0) return;
    var self = this;
    if (this.kindredVoiceTimerId) {
      clearTimeout(this.kindredVoiceTimerId);
      this.kindredVoiceTimerId = null;
    }
    this.fadeOutVoiceLine(0.24);
    this.playRecipe('kindredRespite');
    var src = KINDRED_CHAMPION_VOICES[interrupted] || this.decks.kindred.next(null);
    if (src) {
      this.kindredVoiceTimerId = setTimeout(function () {
        self.kindredVoiceTimerId = null;
        if (!self.muted && self.volume > 0) self.playVoiceClip(src, 0);
      }, 360);
    }
  };

  SoulAudioEngine.prototype.playKindredGazeArrival = function () {
    if (this.muted || this.volume <= 0) return;
    var src = this.decks.kindredGaze.next(null);
    if (src) this.playVoiceClip(src, 0.35);
  };

  SoulAudioEngine.prototype.playKindredGazeLantern = function () {
    if (!this.muted && this.volume > 0) {
      this.playVoiceClip(KINDRED_GAZE_LANTERN_VOICE.src, 0.08);
    }
    return KINDRED_GAZE_LANTERN_VOICE.quote;
  };

  SoulAudioEngine.prototype.playLanternPoke = function () {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var j = 0.92 + Math.random() * 0.18;
    this.playTone(ctx, { type: 'triangle', freqStart: 1180 * j, freqEnd: 820 * j, duration: 0.11, gain: 0.09 });
    this.playTone(ctx, { type: 'sine', freqStart: 1860 * j, freqEnd: 1520 * j, duration: 0.22, gain: 0.045, startOffset: 0.015 });
    this.playTone(ctx, { type: 'triangle', freqStart: 960 * j, freqEnd: 740 * j, duration: 0.09, gain: 0.06, startOffset: 0.065 });
    this.playTone(ctx, { type: 'sine', freqStart: 220 * j, freqEnd: 165 * j, duration: 0.18, gain: 0.05, startOffset: 0.01 });
  };

  SoulAudioEngine.prototype.getLastHighTiltQuote = function () {
    return this.lastHighTiltQuote || null;
  };

  SoulAudioEngine.prototype.playMordeLanternClick = function () {
    if (this.mordeLanternCooldown > 0) {
      this.mordeLanternCooldown -= 1;
      return null;
    }
    this.mordeLanternCooldown = MORDE_LANTERN_COOLDOWN_CLICKS;
    if (!this.muted) this.playVoiceClip(MORDE_LANTERN_VOICE.src, 0.08);
    return MORDE_LANTERN_VOICE.quote;
  };

  SoulAudioEngine.prototype.playLanternMilestone = function (pokeCount) {
    var trigger = ns.LANTERN_POKE_TRIGGER || 23;
    if (pokeCount !== trigger || !LANTERN_POKE_VOICES.length) return null;
    var last = this.lastLanternPokeSrc;
    var pool = LANTERN_POKE_VOICES.filter(function (item) { return item.src !== last; });
    var list = pool.length ? pool : LANTERN_POKE_VOICES;
    var entry = list[Math.floor(Math.random() * list.length)];
    this.lastLanternPokeSrc = entry.src;
    if (!this.muted) this.playVoiceClip(entry.src, 0.12);
    return entry.quote;
  };

  SoulAudioEngine.prototype.playRealmOfDeath = function () {
    var self = this;
    this.playSfxClip(MORDE_Q_SFX, 0.78, function () {
      var ctx = self.ensureContext();
      if (ctx) self.playTone(ctx, { freqStart: 120, freqEnd: 28, type: 'sine', startOffset: 0.15, duration: 0.9, gain: 0.28 });
    });
  };

  SoulAudioEngine.prototype.playThreshLaugh = function (startOffset) {
    var ctx = this.ensureContext();
    if (!ctx) return;

    var master = this.getMasterOutput(ctx);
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
    echoOut.connect(master);

    var beats = [
      { offset: 0.0, pitch: 124, bendTo: 108, dur: 0.16, breathGain: 0.16, voiceGain: 0.12 },
      { offset: 0.34, pitch: 120, bendTo: 104, dur: 0.13, breathGain: 0.17, voiceGain: 0.13 },
      { offset: 0.5, pitch: 115, bendTo: 98, dur: 0.14, breathGain: 0.18, voiceGain: 0.14 },
      { offset: 0.72, pitch: 112, bendTo: 94, dur: 0.15, breathGain: 0.16, voiceGain: 0.13 },
      { offset: 0.91, pitch: 105, bendTo: 86, dur: 0.17, breathGain: 0.14, voiceGain: 0.11 },
      { offset: 1.12, pitch: 96, bendTo: 76, dur: 0.28, breathGain: 0.11, voiceGain: 0.09 },
    ];
    var noiseBuffer = this.createNoiseBuffer(ctx, 0.35);

    for (var i = 0; i < beats.length; i++) {
      var b = beats[i];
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
      raspAmp.connect(master);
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
      voiceAmp.connect(master);
      voiceAmp.connect(delay);
      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(t0 + b.dur + 0.03);
      oscB.stop(t0 + b.dur + 0.03);
    }

    this.playTone(ctx, { freqStart: 659.25, freqEnd: 652, type: 'sine', startOffset: baseOffset + 1.08, duration: 0.9, gain: 0.03 });

    // Disconnect feedback delay loop after tail decays so DSP nodes do not leak permanently
    setTimeout(function () {
      try {
        feedback.disconnect();
        delay.disconnect();
        echoTone.disconnect();
        echoOut.disconnect();
      } catch (_err) {
        // ignore
      }
    }, Math.round((baseOffset + 2.6) * 1000));
  };

  SoulAudioEngine.prototype.triggerTiltVoice = function (tiltLevel, ritualId) {
    if (this.muted || this.volume <= 0) return;
    var level = Math.max(1, Math.min(10, Math.round(Number(tiltLevel) || 5)));
    var self = this;

    if (ritualId === 'realm_of_death') {
      if (level >= 9) {
        var mordeHigh = MORDE_HIGH_TILT_VOICES[Math.random() < 0.5 ? 0 : 1] || MORDE_HIGH_TILT_VOICES[0];
        this.lastHighTiltQuote = mordeHigh.quote;
        this.playVoiceClip(mordeHigh.src, VOICE_DELAY_SEC);
        return;
      }
      this.lastHighTiltQuote = null;
      if (Math.random() < TILT_TRIGGER_CHANCES[level]) {
        this.playVoiceClip(this.decks.mordekaiser.next(null), VOICE_DELAY_SEC);
      }
      return;
    }

    this.lastHighTiltQuote = null;
    if (level >= 9) {
      var picked = ns.utils.pickWeighted(HIGH_TILT_VOICES);
      this.playVoiceClip(picked ? picked.src : HIGH_TILT_VOICES[0].src, VOICE_DELAY_SEC, function () {
        self.playThreshLaugh(0);
      });
      return;
    }
    if (Math.random() < TILT_TRIGGER_CHANCES[level]) {
      this.playVoiceClip(this.decks.thresh.next(null), VOICE_DELAY_SEC);
    }
  };

  var RITUAL_TO_RECIPE = {
    lantern: 'lanternCapture',
    shatter: 'shatter',
    iron_curse: 'ironCurse',
    perma_mute: 'permaMute',
  };

  SoulAudioEngine.prototype.playRitual = function (ritualId, tiltLevel, opts) {
    if (this.muted || this.volume <= 0) return;
    var options = opts || {};
    if (ritualId === 'realm_of_death') {
      this.playRealmOfDeath();
    } else {
      this.playRecipe(RITUAL_TO_RECIPE[ritualId] || 'lanternCapture');
    }

    if (options.viegoDouble) this.playViegoEchoChime(0.75);
    if (options.viegoActive) {
      var viegoVoice = this.pickViegoVoice();
      if (viegoVoice) this.playVoiceClip(viegoVoice, VOICE_DELAY_SEC);
      return;
    }
    this.triggerTiltVoice(tiltLevel, ritualId);
  };

  var ACHIEVEMENT_TIER_TO_RECIPE = {
    bronze: 'achievementBronze',
    silver: 'achievementSilver',
    gold: 'achievementGold',
    mythic: 'achievementMythic',
  };

  SoulAudioEngine.prototype.playAchievementUnlock = function (tier) {
    if (this.muted || this.volume <= 0) return;
    var key = ACHIEVEMENT_TIER_TO_RECIPE[String(tier || 'bronze').toLowerCase()] || 'achievementBronze';
    this.playRecipe(key);
  };

  ns.audio = new SoulAudioEngine();
})((window.SoulHarvester = window.SoulHarvester || {}));
