(function (ns) {
  'use strict';

  var VOICE_VOLUME = 0.35;
  var VOICE_DELAY_SEC = 0.68;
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

  var SENNA_BUY_VOICE = './audio/senna/senna-buy-unlock.mp3';
  var SENNA_VOICES = [
    './audio/senna/senna-voice-dying-easy.mp3',
    './audio/senna/senna-voice-mist-name.mp3',
    './audio/senna/senna-voice-together.mp3',
    './audio/senna/senna-voice-terror-night.mp3',
    './audio/senna/senna-voice-laugh.mp3',
    './audio/senna/senna-voice-kill-twice.mp3',
    './audio/senna/senna-voice-in-range.mp3',
    './audio/senna/senna-voice-guns-length.mp3',
    './audio/senna/senna-voice-every-shot.mp3',
  ];

  var VIEGO_ENCOUNTER_VOICE = './audio/viego/viego-encounter-laugh.mp3';
  var VIEGO_VOICES = [
    './audio/viego/viego-voice-brought-ruin.mp3',
    './audio/viego/viego-voice-carnage.mp3',
    './audio/viego/viego-voice-consume.mp3',
    './audio/viego/viego-voice-demand.mp3',
    './audio/viego/viego-voice-deny.mp3',
    './audio/viego/viego-voice-desire.mp3',
    './audio/viego/viego-voice-face-king.mp3',
    './audio/viego/viego-voice-forward-mist.mp3',
    './audio/viego/viego-voice-laugh-short.mp3',
    './audio/viego/viego-voice-not-hero.mp3',
    './audio/viego/viego-voice-pain.mp3',
    './audio/viego/viego-voice-ruin-all.mp3',
    './audio/viego/viego-voice-ruination.mp3',
    './audio/viego/viego-voice-stop-me.mp3',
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

  var FIDDLESTICKS_VOICES = [
    './audio/fiddlesticks/fiddle-voice-screech.mp3',
    './audio/fiddlesticks/fiddle-voice-cant-see.mp3',
    './audio/fiddlesticks/fiddle-voice-scarecrow.mp3',
    './audio/fiddlesticks/fiddle-voice-growl.mp3',
    './audio/fiddlesticks/fiddle-voice-monster.mp3',
    './audio/fiddlesticks/fiddle-voice-cant-get-out.mp3',
    './audio/fiddlesticks/fiddle-voice-its-alive.mp3',
    './audio/fiddlesticks/fiddle-voice-demon.mp3',
    './audio/fiddlesticks/fiddle-voice-help-me.mp3',
  ];
  var FIDDLESTICKS_MUSIC_SRC = './audio/fiddlesticks/fiddle-ambush-music.mp3';
  var FIDDLESTICKS_SCYTHE_SFX = './audio/fiddlesticks/fiddle-scythe-swing.mp3';
  var FIDDLESTICKS_SCYTHE_OFFSET_SEC = 0.74;
  var FIDDLE_MUSIC_VOLUME = 0.48;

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
    demonKingPowerFail: [
      { kind: 'tone', type: 'sawtooth', f0: 55, f1: 38, dur: 0.9, gain: 0.16, at: 0 },
      { kind: 'tone', type: 'sawtooth', f0: 58.27, f1: 41, dur: 0.85, gain: 0.12, at: 0.04 },
      { kind: 'noise', at: 0.02, dur: 0.2, f0: 2600, f1: 340, q: 2.2, gain: 0.15 },
      { kind: 'tone', type: 'sawtooth', f0: 112, f1: 40, dur: 0.34, gain: 0.15, at: 0.38 },
      { kind: 'noise', at: 0.4, dur: 0.18, f0: 1900, f1: 260, q: 2.4, gain: 0.14 },
      { kind: 'noise', at: 0.82, dur: 0.26, f0: 3400, f1: 220, q: 1.9, gain: 0.16 },
      { kind: 'tone', type: 'sine', f0: 77.78, f1: 26, dur: 1.15, gain: 0.28, at: 0.88 },
      { kind: 'noise', at: 1.32, dur: 0.42, f0: 1100, f1: 140, q: 1.8, gain: 0.17 },
    ],
    demonKingLanternFlicker: [
      { kind: 'tone', type: 'sine', f0: 55, f1: 58.27, dur: 2.9, gain: 0.14, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 77.78, f1: 73.42, dur: 2.6, gain: 0.075, at: 0.06 },
      { kind: 'noise', at: 0.14, dur: 0.11, f0: 2800, f1: 780, q: 4.0, gain: 0.12 },
      { kind: 'tone', type: 'sawtooth', f0: 164, f1: 110, dur: 0.12, gain: 0.075, at: 0.14 },
      { kind: 'noise', at: 0.52, dur: 0.09, f0: 3200, f1: 920, q: 4.5, gain: 0.1 },
      { kind: 'noise', at: 1.08, dur: 0.15, f0: 2300, f1: 620, q: 3.4, gain: 0.14 },
      { kind: 'tone', type: 'sawtooth', f0: 155.56, f1: 98, dur: 0.16, gain: 0.08, at: 1.08 },
      { kind: 'noise', at: 1.68, dur: 0.11, f0: 2900, f1: 760, q: 4.2, gain: 0.12 },
      { kind: 'noise', at: 2.18, dur: 0.2, f0: 2500, f1: 520, q: 3.0, gain: 0.15 },
      { kind: 'tone', type: 'triangle', f0: 196, f1: 138, dur: 0.52, gain: 0.09, at: 2.2 },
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
      { kind: 'tone', type: 'triangle', f0: 1950, f1: 1280, dur: 0.08, gain: 0.12, at: 0.20 },
      { kind: 'tone', type: 'sawtooth', f0: 210, f1: 385, dur: 0.28, gain: 0.09, at: 0.24 },
      { kind: 'noise', at: 0.24, dur: 0.28, f0: 900, f1: 2400, q: 6.5, gain: 0.14 },
      { kind: 'noise', at: 0.34, dur: 0.62, f0: 280, f1: 1850, q: 3.8, gain: 0.2 },
      { kind: 'tone', type: 'triangle', f0: 360, f1: 92, dur: 0.56, gain: 0.15, at: 0.38 },
      { kind: 'tone', type: 'sine', f0: 175, f1: 34, dur: 0.62, gain: 0.36, at: 1.05 },
      { kind: 'noise', at: 1.05, dur: 0.3, f0: 2600, f1: 420, q: 2.5, gain: 0.22 },
      { kind: 'chord', freqs: [329.63, 466.16, 659.25], types: ['sine', 'triangle'], bend: 0.985, dur: 0.72, gains: [0.075, 0.06, 0.055], at: 1.08, step: 0.03 },
    ],
    shatter: [
      { kind: 'noise', at: 0, dur: 0.18, f0: 1200, f1: 5800, q: 2.4, gain: 0.14 },
      { kind: 'tone', type: 'triangle', f0: 1680, f1: 640, dur: 0.14, gain: 0.09, at: 0.08 },
      { kind: 'noise', at: 0.20, dur: 0.24, f0: 4800, f1: 380, q: 2.0, gain: 0.28 },
      { kind: 'tone', type: 'sawtooth', f0: 780, f1: 68, dur: 0.24, gain: 0.18, at: 0.20 },
      { kind: 'noise', at: 0.34, dur: 0.3, f0: 5400, f1: 280, q: 1.8, gain: 0.3 },
      { kind: 'tone', type: 'sawtooth', f0: 640, f1: 54, dur: 0.3, gain: 0.16, at: 0.34 },
      { kind: 'tone', type: 'sine', f0: 150, f1: 30, dur: 0.62, gain: 0.36, at: 0.34 },
      { kind: 'chord', freqs: [1975, 2489, 2960, 3520, 4186, 2217], types: ['sine'], bend: 0.84, dur: 0.28, gain: 0.065, at: 0.38, step: 0.03 },
      { kind: 'noise', at: 0.38, dur: 0.56, f0: 1800, f1: 260, q: 1.4, gain: 0.22 },
    ],
    ironCurse: [
      { kind: 'rattle', at: 0, count: 2 },
      { kind: 'tone', type: 'triangle', f0: 1680, f1: 920, dur: 0.12, gain: 0.12, at: 0.08 },
      { kind: 'tone', type: 'sine', f0: 580, f1: 140, dur: 0.34, gain: 0.16, at: 0.14 },
      { kind: 'tone', type: 'triangle', f0: 420, f1: 110, dur: 0.32, gain: 0.1, at: 0.16 },
      { kind: 'tone', type: 'sine', f0: 140, f1: 28, dur: 0.68, gain: 0.38, at: 0.50 },
      { kind: 'noise', at: 0.50, dur: 0.38, f0: 2400, f1: 180, q: 1.6, gain: 0.28 },
      { kind: 'chord', freqs: [164.81, 233.08, 311.13], types: ['triangle', 'sawtooth'], bend: 0.94, dur: 0.62, gains: [0.1, 0.08, 0.06], at: 0.52, step: 0.015 },
      { kind: 'tone', type: 'sine', f0: 110, f1: 34, dur: 0.58, gain: 0.32, at: 0.74 },
      { kind: 'tone', type: 'sawtooth', f0: 82, f1: 55, dur: 0.58, gain: 0.1, at: 0.74 },
    ],
    permaMute: [
      { kind: 'tone', type: 'sine', f0: 1046.5, f1: 1046.5, dur: 0.07, gain: 0.09, at: 0.04 },
      { kind: 'tone', type: 'sine', f0: 1318.5, f1: 1318.5, dur: 0.07, gain: 0.09, at: 0.12 },
      { kind: 'tone', type: 'sine', f0: 1046.5, f1: 1046.5, dur: 0.07, gain: 0.09, at: 0.20 },
      { kind: 'tone', type: 'sine', f0: 1318.5, f1: 1318.5, dur: 0.07, gain: 0.09, at: 0.28 },
      { kind: 'tone', type: 'sine', f0: 1174.66, f1: 1174.66, dur: 0.07, gain: 0.085, at: 0.35 },
      { kind: 'rattle', at: 0.40, count: 4 },
      { kind: 'noise', at: 0.44, dur: 0.2, f0: 2200, f1: 680, q: 3.5, gain: 0.18 },
      { kind: 'tone', type: 'sawtooth', f0: 980, f1: 110, dur: 0.22, gain: 0.16, at: 0.50 },
      { kind: 'tone', type: 'sine', f0: 150, f1: 32, dur: 0.56, gain: 0.36, at: 0.60 },
      { kind: 'noise', at: 0.60, dur: 0.24, f0: 1600, f1: 180, q: 4.5, gain: 0.22 },
      { kind: 'tone', type: 'triangle', f0: 2200, f1: 1400, dur: 0.09, gain: 0.14, at: 0.62 },
      { kind: 'tone', type: 'sine', f0: 98, f1: 49, dur: 0.68, gain: 0.18, at: 0.68 },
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
    wispCatch: [
      { kind: 'tone', type: 'sine', f0: 1046.5, f1: 1318.5, dur: 0.24, gain: 0.075, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 1567.98, f1: 1760, dur: 0.34, gain: 0.055, at: 0.04 },
      { kind: 'tone', type: 'sine', f0: 2093, f1: 2093, dur: 0.28, gain: 0.035, at: 0.08 },
    ],
    wispComplete: [
      { kind: 'tone', type: 'sine', f0: 523.25, f1: 659.25, dur: 0.48, gain: 0.08, at: 0 },
      { kind: 'chord', freqs: [783.99, 1046.5, 1318.51, 1567.98], types: ['sine', 'triangle'], bend: 1.0, dur: 0.85, gains: [0.065, 0.075, 0.085, 0.09], at: 0.04, step: 0.065 },
      { kind: 'tone', type: 'sine', f0: 2093, f1: 2093, dur: 0.72, gain: 0.045, at: 0.24 },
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
    fiddleCrowstorm: [
      { kind: 'noise', at: 0, dur: 0.65, f0: 420, f1: 2400, q: 2.2, gain: 0.14 },
      { kind: 'tone', type: 'sawtooth', f0: 98, f1: 52, dur: 1.15, gain: 0.11, at: 0.02 },
      { kind: 'tone', type: 'sawtooth', f0: 840, f1: 480, dur: 0.22, gain: 0.065, at: 0.08 },
      { kind: 'tone', type: 'sawtooth', f0: 760, f1: 410, dur: 0.2, gain: 0.055, at: 0.36 },
      { kind: 'noise', at: 0.45, dur: 0.55, f0: 1600, f1: 380, q: 1.8, gain: 0.1 },
    ],
    fiddleCrowScatter: [
      { kind: 'noise', at: 0, dur: 0.18, f0: 1100, f1: 340, q: 2.0, gain: 0.09 },
      { kind: 'tone', type: 'sawtooth', f0: 920, f1: 520, dur: 0.14, gain: 0.05, at: 0.01 },
    ],
    fiddleBanish: [
      { kind: 'noise', at: 0, dur: 0.55, f0: 2100, f1: 260, q: 1.7, gain: 0.13 },
      { kind: 'tone', type: 'triangle', f0: 260, f1: 72, dur: 0.65, gain: 0.11, at: 0.04 },
    ],
    karthusSkip: [
      { kind: 'tone', type: 'sine', f0: 130.81, f1: 41.2, dur: 0.95, gain: 0.2, at: 0 },
      { kind: 'tone', type: 'sawtooth', f0: 261.63, f1: 65.41, dur: 0.56, gain: 0.085, at: 0 },
      { kind: 'chord', freqs: [523.25, 622.25, 783.99, 1046.5], types: ['triangle', 'sine'], bend: 0.96, dur: 1.05, gains: [0.065, 0.065, 0.045, 0.045], at: 0.02, step: 0.03 },
    ],
    kalistaSkip: [
      { kind: 'tone', type: 'sawtooth', f0: 1480, f1: 420, dur: 0.2, gain: 0.085, at: 0 },
      { kind: 'tone', type: 'triangle', f0: 2240, f1: 1120, dur: 0.26, gain: 0.095, at: 0.01 },
      { kind: 'tone', type: 'sine', f0: 146.83, f1: 73.42, dur: 0.72, gain: 0.15, at: 0.08 },
      { kind: 'chord', freqs: [587.33, 739.99, 880, 1174.66], types: ['sine', 'triangle'], bend: 0.992, dur: 1.0, gains: [0.07, 0.07, 0.048, 0.048], at: 0.09, step: 0.035 },
    ],
    viegoSkip: [
      { kind: 'tone', type: 'sine', f0: 128, f1: 28, dur: 1.15, gain: 0.3, at: 0 },
      { kind: 'tone', type: 'sawtooth', f0: 196, f1: 44, dur: 0.62, gain: 0.12, at: 0 },
      { kind: 'noise', at: 0, dur: 0.72, f0: 4200, f1: 200, q: 1.25, gain: 0.22 },
      { kind: 'chord', freqs: [220, 261.63, 329.63, 440, 523.25], types: ['sine', 'triangle'], bend: 0.99, dur: 1.25, gains: [0.07, 0.07, 0.042, 0.042, 0.042], at: 0.04, step: 0.04 },
    ],
  };

  function SoulAudioEngine() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.volume = 0.88;
    this.decodedBuffers = {};
    this.audioElements = {};
    this.preloadPromises = {};
    this.failedAudioSrcs = {};
    this.preloadedGroups = {};
    this.activeVoiceNode = null;
    this.activeVoiceGain = null;
    this.activeVoiceEl = null;
    this.activeVoiceSpeaker = null;
    this.activeVoiceStartAt = 0;
    this.pendingVoiceOpts = null;
    this.activeSequenceNodes = [];
    this.activeSfxEls = [];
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
      senna: ns.utils.createShuffledDeck(SENNA_VOICES),
      kindred: ns.utils.createShuffledDeck(KINDRED_ENCOUNTER_VOICES),
      kindredGaze: ns.utils.createShuffledDeck(KINDRED_GAZE_ARRIVAL_VOICES),
      fiddlesticks: ns.utils.createShuffledDeck(FIDDLESTICKS_VOICES),
    };
    this.lastFiddleVoiceSrc = null;
    this.fiddleMusicEl = null;
    this.fiddleMusicFadeId = null;
    this.fiddleMusicFadeLevel = 0;
    this.viegoDeckHour = -1;
    this.viegoDeck = null;
    this._goldenWarnNodes = [];
    this._goldenShatterNodes = [];
    this._goldenCrackBuf = null;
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
    if (this.fiddleMusicEl) {
      try {
        this.fiddleMusicEl.volume = Math.max(
          0,
          Math.min(1, FIDDLE_MUSIC_VOLUME * this.fiddleMusicFadeLevel * effective)
        );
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
    this.activeVoiceSpeaker = null;
    this.activeVoiceStartAt = 0;
    this.pendingVoiceOpts = null;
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
    this.activeVoiceSpeaker = null;
    this.activeVoiceStartAt = 0;
    this.pendingVoiceOpts = null;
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

  SoulAudioEngine.prototype.trackSequenceNode = function (node) {
    if (!node) return;
    var list = this.activeSequenceNodes || (this.activeSequenceNodes = []);
    list.push(node);
    var prevOnEnded = node.onended;
    node.onended = function (ev) {
      var idx = list.indexOf(node);
      if (idx !== -1) list.splice(idx, 1);
      if (typeof prevOnEnded === 'function') prevOnEnded.call(node, ev);
    };
  };

  SoulAudioEngine.prototype.stopSequenceSfxOnly = function () {
    if (this.kindredVoiceTimerId) {
      clearTimeout(this.kindredVoiceTimerId);
      this.kindredVoiceTimerId = null;
    }
    var nodes = this.activeSequenceNodes || [];
    this.activeSequenceNodes = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      try { if (typeof n.stop === 'function') n.stop(); } catch (_err) {}
      try { if (typeof n.disconnect === 'function') n.disconnect(); } catch (_err) {}
    }
    var els = this.activeSfxEls || [];
    this.activeSfxEls = [];
    for (var j = 0; j < els.length; j++) {
      var el = els[j];
      try {
        el.pause();
        el.currentTime = 0;
      } catch (_err) {}
    }
    if (this.fiddleMusicFadeId) {
      clearInterval(this.fiddleMusicFadeId);
      this.fiddleMusicFadeId = null;
    }
    this.fiddleMusicFadeLevel = 0;
    if (this.fiddleMusicEl) {
      try {
        this.fiddleMusicEl.pause();
        this.fiddleMusicEl.currentTime = 0;
        this.fiddleMusicEl.volume = 0;
      } catch (_err) {}
    }
  };

  SoulAudioEngine.prototype.stopAllSequenceAudio = function () {
    this.stopVoiceLine();
    this.stopSequenceSfxOnly();
  };

  SoulAudioEngine.prototype.isVoiceActivelyPlaying = function () {
    var nodePlaying = Boolean(
      this.activeVoiceNode && (!this.ctx || this.ctx.currentTime >= (this.activeVoiceStartAt || 0))
    );
    return Boolean(
      nodePlaying ||
        (this.activeVoiceEl && !this.activeVoiceEl.paused && !this.activeVoiceEl.ended)
    );
  };

  SoulAudioEngine.prototype.flushPendingVoice = function (expectedSpeaker) {
    if (!this.pendingVoiceOpts) return false;
    if (expectedSpeaker && this.pendingVoiceOpts.speaker !== expectedSpeaker) return false;
    var hasTimer = Boolean(this.voiceTimerId);
    var hasFutureNode = Boolean(
      this.activeVoiceNode && this.ctx && this.ctx.currentTime < (this.activeVoiceStartAt || 0)
    );
    if (!hasTimer && !hasFutureNode) return false;
    var opts = this.pendingVoiceOpts;
    if (this.voiceTimerId) {
      clearTimeout(this.voiceTimerId);
      this.voiceTimerId = null;
    }
    if (hasFutureNode && this.activeVoiceNode) {
      try { this.activeVoiceNode.stop(); } catch (_err) {}
      this.activeVoiceNode = null;
      this.activeVoiceGain = null;
      this.activeVoiceStartAt = 0;
    }
    this.pendingVoiceOpts = null;
    this.playAudioAsset(opts);
    return true;
  };

  SoulAudioEngine.prototype.isVoicePlaying = function () {
    return Boolean(this.voiceTimerId || this.isVoiceActivelyPlaying());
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
    var speaker = isVoice ? (opts.speaker || null) : null;
    var gainScale = typeof opts.gain === 'number' ? opts.gain : VOICE_VOLUME;
    var delay = typeof opts.delaySec === 'number' ? opts.delaySec : 0;
    var offsetSec = typeof opts.offsetSec === 'number' && opts.offsetSec > 0 ? opts.offsetSec : 0;
    var fallbackFn = opts.fallbackFn;
    var onEnded = typeof opts.onEnded === 'function' ? opts.onEnded : null;

    var token = this.voicePlayToken;
    if (isVoice) {
      // Never overlap Thresh with himself; any other champion overrides Thresh cleanly
      if (speaker === 'thresh' && this.activeVoiceSpeaker === 'thresh' && this.isVoiceActivelyPlaying()) {
        return;
      }
      this.stopVoiceLine();
      token = this.voicePlayToken;
      this.activeVoiceSpeaker = speaker;
      this.pendingVoiceOpts = delay > 0 ? Object.assign({}, opts, { delaySec: 0.03 }) : null;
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
          el.volume = Math.max(0, Math.min(1, gainScale * self.volume));
          if (isVoice) {
            self.pendingVoiceOpts = null;
            self.activeVoiceEl = el;
            self.activeVoiceSpeaker = speaker;
            el.onended = function () {
              if (self.activeVoiceEl === el) {
                self.activeVoiceEl = null;
                self.activeVoiceSpeaker = null;
              }
              if (onEnded && !isCancelled()) onEnded();
            };
          } else {
            if (self.activeSfxEls.indexOf(el) === -1) self.activeSfxEls.push(el);
            el.onended = function () {
              var sIdx = self.activeSfxEls.indexOf(el);
              if (sIdx !== -1) self.activeSfxEls.splice(sIdx, 1);
            };
          }
          var startElPlay = function () {
            try { el.currentTime = offsetSec; } catch (_e) {}
            var p = el.play();
            if (p && typeof p.catch === 'function') {
              p.catch(function () {
                if (!isCancelled() && fallbackFn) fallbackFn();
              });
            }
          };
          if (offsetSec > 0 && el.readyState < 1) {
            el.addEventListener('loadedmetadata', function onMeta() {
              el.removeEventListener('loadedmetadata', onMeta);
              if (!isCancelled()) startElPlay();
            });
            el.load();
          } else {
            startElPlay();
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
      var startAt = ctx.currentTime + Math.max(0, startDelay);
      if (offsetSec > 0) {
        gainNode.gain.setValueAtTime(0.0001, startAt);
        gainNode.gain.linearRampToValueAtTime(gainScale, startAt + 0.015);
      } else {
        gainNode.gain.setValueAtTime(gainScale, startAt);
      }
      source.connect(gainNode);
      gainNode.connect(self.getMasterOutput(ctx));
      if (isVoice) {
        self.activeVoiceStartAt = startAt;
        if (startDelay <= 0.05) self.pendingVoiceOpts = null;
        source.onended = function () {
          if (self.activeVoiceNode === source) {
            self.activeVoiceNode = null;
            self.activeVoiceGain = null;
            self.activeVoiceSpeaker = null;
            self.activeVoiceStartAt = 0;
            self.pendingVoiceOpts = null;
          }
          if (onEnded && !isCancelled()) onEnded();
        };
        self.activeVoiceNode = source;
        self.activeVoiceGain = gainNode;
        self.activeVoiceSpeaker = speaker;
      }
      var safeOffset = offsetSec > 0 ? Math.min(offsetSec, Math.max(0, buffer.duration - 0.1)) : 0;
      if (!isVoice) self.trackSequenceNode(source);
      source.start(startAt, safeOffset);
    };

    var isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    var failedAt = this.failedAudioSrcs && this.failedAudioSrcs[src];
    var recentlyFailed = Boolean(failedAt && Date.now() - failedAt < 60000);

    if (ctx && this.decodedBuffers[src]) {
      startBuffer(this.decodedBuffers[src], delay);
      return;
    }

    if ((isOffline || recentlyFailed) && ns.utils.canUseRemoteHttp()) {
      if (!isCancelled() && fallbackFn) fallbackFn();
      return;
    }

    if (ctx && ns.utils.canUseRemoteHttp()) {
      var requestedAt = ctx.currentTime;
      var loader =
        this.preloadPromises[src] ||
        fetch(src)
          .then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.arrayBuffer();
          })
          .then(function (arr) { return ctx.decodeAudioData(arr); })
          .then(function (buffer) {
            self.decodedBuffers[src] = buffer;
            delete self.preloadPromises[src];
            delete self.failedAudioSrcs[src];
            return buffer;
          });
      loader
        .then(function (buffer) {
          if (buffer) startBuffer(buffer, delay - (ctx.currentTime - requestedAt));
        })
        .catch(function () {
          delete self.preloadPromises[src];
          self.failedAudioSrcs[src] = Date.now();
          if (!isCancelled()) {
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
              if (fallbackFn) fallbackFn();
            } else {
              playViaElement(Math.max(0, delay - (ctx.currentTime - requestedAt)));
            }
          }
        });
      return;
    }

    playViaElement(delay);
  };

  /** Safely preloads a single audio asset on demand (hover/focus), never blocking first paint or failing offline. */
  SoulAudioEngine.prototype.preloadAsset = function (src) {
    if (!src || this.muted || this.volume <= 0) return;
    if (this.decodedBuffers[src] || this.preloadPromises[src]) return;
    if (!ns.utils || !ns.utils.canUseRemoteHttp || !ns.utils.canUseRemoteHttp()) return;
    if (typeof navigator !== 'undefined') {
      if (navigator.onLine === false) return;
      if (navigator.connection && navigator.connection.saveData) return;
    }
    var failedAt = this.failedAudioSrcs[src];
    if (failedAt && Date.now() - failedAt < 60000) return;

    var ctx = this.ensureContext();
    if (!ctx) return;
    var self = this;
    this.preloadPromises[src] = fetch(src)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then(function (arr) { return ctx.decodeAudioData(arr); })
      .then(function (buffer) {
        self.decodedBuffers[src] = buffer;
        delete self.preloadPromises[src];
        delete self.failedAudioSrcs[src];
        return buffer;
      })
      .catch(function () {
        delete self.preloadPromises[src];
        self.failedAudioSrcs[src] = Date.now();
        return null;
      });
  };

  /** Lazily warms 1–2 relevant champion clips when hovering/focusing a ritual card or the Reap button. */
  SoulAudioEngine.prototype.preloadForRitual = function (ritualId, opts) {
    if (this.muted || this.volume <= 0) return;
    var o = opts || {};
    var groupKey = o.viegoActive ? 'viego' : ritualId === 'realm_of_death' ? 'mordekaiser' : 'thresh';
    if (this.preloadedGroups[groupKey]) return;
    this.preloadedGroups[groupKey] = true;

    if (groupKey === 'viego') {
      this.preloadAsset(VIEGO_VOICES[0]);
    } else if (groupKey === 'mordekaiser') {
      this.preloadAsset(MORDE_Q_SFX);
      this.preloadAsset(MORDE_CYCLE_TILT_VOICES[0]);
    } else {
      this.preloadAsset(CYCLE_TILT_VOICES[0]);
      if (HIGH_TILT_VOICES[0]) this.preloadAsset(HIGH_TILT_VOICES[0].src);
    }
  };

  SoulAudioEngine.prototype.playVoiceClip = function (src, delaySec, fallbackFn, onEnded, speaker) {
    this.playAudioAsset({
      src: src,
      isVoice: true,
      speaker: speaker || null,
      gain: VOICE_VOLUME,
      delaySec: delaySec !== undefined ? delaySec : VOICE_DELAY_SEC,
      fallbackFn: fallbackFn,
      onEnded: onEnded,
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
    if (!opts.untracked) this.trackSequenceNode(osc);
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
    this.trackSequenceNode(noise);
    noise.start(now);
    noise.stop(now + duration + 0.04);
  };

  SoulAudioEngine.prototype.playChainRattle = function (startOffset, count) {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var base = startOffset || 0;
    var steps = count || 4;
    for (var i = 0; i < steps; i++) {
      var at = base + i * 0.068;
      var f = 820 + i * 145 + Math.random() * 180;
      this.playTone(ctx, { freqStart: f, freqEnd: f * 0.72, type: 'triangle', startOffset: at, duration: 0.15, gain: 0.11 });
      this.playTone(ctx, { freqStart: f * 1.63, freqEnd: f * 1.24, type: 'sawtooth', startOffset: at, duration: 0.09, gain: 0.045 });
      this.playNoiseSweep({ startOffset: at, duration: 0.075, filterStart: 2400, filterEnd: 900, q: 4.2, gain: 0.09 });
    }
  };

  SoulAudioEngine.prototype.playRecipe = function (recipeKey, gainScale) {
    var steps = SFX_RECIPES[recipeKey];
    var ctx = steps ? this.ensureContext() : null;
    if (!ctx) return;
    var scale = typeof gainScale === 'number' && gainScale > 0 ? gainScale : 1;
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if (s.kind === 'tone') {
        this.playTone(ctx, { type: s.type, freqStart: s.f0, freqEnd: s.f1, duration: s.dur, gain: s.gain * scale, startOffset: s.at });
      } else if (s.kind === 'noise') {
        this.playNoiseSweep({ startOffset: s.at, duration: s.dur, filterStart: s.f0, filterEnd: s.f1, q: s.q, gain: s.gain * scale });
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
            gain: (s.gains ? s.gains[j] : s.gain) * scale,
            startOffset: (s.at || 0) + j * (s.step || 0),
          });
        }
      }
    }
  };

  /* ---- Named SFX & Encounter Triggers ---- */

  SoulAudioEngine.prototype.playShieldBlock = function () { this.playRecipe('shieldBlock'); };
  SoulAudioEngine.prototype.playSelfReapBlock = function () { this.playRecipe('selfReapBlock'); };
  SoulAudioEngine.prototype.playDemonKingPowerFail = function () { this.playRecipe('demonKingPowerFail'); };
  SoulAudioEngine.prototype.playDemonKingFlicker = function () { this.playRecipe('demonKingLanternFlicker'); };
  SoulAudioEngine.prototype.playKalistaBlock = function () { this.playRecipe('kalistaBlock'); };
  SoulAudioEngine.prototype.playCalmExhale = function () { this.playRecipe('calmExhale'); };
  SoulAudioEngine.prototype.playStandardSkipAudio = function () {
    if (this.muted || this.volume <= 0) return;
    this.stopSequenceSfxOnly();
    this.playCalmExhale();
    // Keep Thresh's (or Viego's) active voiceline playing; fire immediately if still queued
    if (!this.isVoiceActivelyPlaying() && this.pendingVoiceOpts) {
      var sp = this.pendingVoiceOpts.speaker;
      if (sp === 'thresh' || sp === 'viego' || sp === 'mordekaiser') {
        this.flushPendingVoice(sp);
      }
    }
  };
  SoulAudioEngine.prototype.playChampionSkipSting = function (championId, opts) {
    if (this.muted || this.volume <= 0) return;
    var o = opts || {};
    var id = String(championId || '').trim().toLowerCase();
    this.stopSequenceSfxOnly();

    if (id === 'karthus') {
      this.playRecipe('karthusSkip');
    } else if (id === 'kalista') {
      this.playRecipe('kalistaSkip');
    } else if (id === 'senna') {
      this.playSennaBlastSfx();
    } else if (id === 'viego') {
      this.playRecipe('viegoSkip');
    } else if (id === 'kindred') {
      this.playRecipe('kindredRespite');
    } else if (id === 'mordekaiser') {
      this.playRealmOfDeath();
    } else if (id === 'fiddlesticks') {
      this.playRecipe('fiddleBanish');
      this.playCrowCaw({ startOffset: 0.03, pitch: 560, duration: 0.24, gain: 0.11 });
    } else {
      this.playCalmExhale();
      return;
    }

    // Ensure the encountered champion's voiceline is heard (and overrides Thresh if Thresh was talking)
    if (this.activeVoiceSpeaker === id && this.isVoiceActivelyPlaying()) return;
    if (this.flushPendingVoice(id)) return;

    var src = null;
    if (id === 'karthus') {
      src = this.decks.karthus.next(null);
    } else if (id === 'kalista') {
      src = this.decks.kalista.next(null);
    } else if (id === 'senna') {
      src = this.decks.senna.next(null);
    } else if (id === 'viego') {
      src = VIEGO_ENCOUNTER_VOICE;
    } else if (id === 'kindred') {
      src = (o.interrupted && KINDRED_CHAMPION_VOICES[o.interrupted]) || this.decks.kindred.next(null);
    } else if (id === 'mordekaiser') {
      src = this.decks.mordekaiser.next(null);
    } else if (id === 'fiddlesticks') {
      src = this.pickFiddleVoice(this.lastFiddleVoiceSrc);
    }
    if (src) this.playVoiceClip(src, 0.04, null, null, id);
  };
  SoulAudioEngine.prototype.playWispCatch = function () { this.playRecipe('wispCatch'); };
  SoulAudioEngine.prototype.playWispComplete = function () { this.playRecipe('wispComplete'); };

  SoulAudioEngine.prototype.playKalistaFatesCall = function () {
    this.playRecipe('kalistaFatesCall');
    var src = this.decks.kalista.next(null);
    if (src) this.playVoiceClip(src, 0.28, null, null, 'kalista');
  };

  SoulAudioEngine.prototype.playKarthusRequiem = function () {
    this.playRecipe('karthusRequiem');
    var src = this.decks.karthus.next(null);
    if (src) this.playVoiceClip(src, 0.24, null, null, 'karthus');
  };

  SoulAudioEngine.prototype.playSennaUnlock = function () {
    if (this.muted || this.volume <= 0) return;
    if (typeof this.playShopPurchase === 'function') this.playShopPurchase();
    this.playVoiceClip(SENNA_BUY_VOICE, 0.12, null, null, 'senna');
  };

  SoulAudioEngine.prototype.playSennaCharge = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    // Rising dark-mist resonance + crystalline white-gold charge hum (~0.75s)
    this.playTone(ctx, { type: 'sawtooth', freqStart: 92, freqEnd: 290, duration: 0.72, gain: 0.08, startOffset: 0 });
    this.playTone(ctx, { type: 'triangle', freqStart: 220, freqEnd: 880, duration: 0.72, gain: 0.065, startOffset: 0.04 });
    this.playNoiseSweep({ startOffset: 0, duration: 0.74, filterStart: 280, filterEnd: 2800, q: 3.4, gain: 0.095 });
  };

  SoulAudioEngine.prototype.playSennaBlastSfx = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    // Punchy Relic Cannon boom + piercing white-gold beam sweep + harmonic shimmer
    this.playTone(ctx, { type: 'sawtooth', freqStart: 185, freqEnd: 38, duration: 0.62, gain: 0.19, startOffset: 0 });
    this.playTone(ctx, { type: 'sine', freqStart: 120, freqEnd: 32, duration: 0.7, gain: 0.18, startOffset: 0 });
    this.playNoiseSweep({ startOffset: 0, duration: 0.55, filterStart: 4200, filterEnd: 480, q: 1.4, gain: 0.17 });
    this.playNoiseSweep({ startOffset: 0.04, duration: 0.42, filterStart: 800, filterEnd: 5200, q: 2.0, gain: 0.11 });
    var freqs = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < freqs.length; i++) {
      this.playTone(ctx, {
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freqStart: freqs[i],
        freqEnd: freqs[i] * 1.015,
        duration: 0.92,
        gain: 0.078 - i * 0.011,
        startOffset: 0.08 + i * 0.048,
      });
    }
  };

  SoulAudioEngine.prototype.playSennaAbsolution = function () {
    if (this.muted || this.volume <= 0) return;
    this.playSennaBlastSfx();
    var src = this.decks.senna.next(null);
    if (src) this.playVoiceClip(src, 0.18, null, null, 'senna');
  };

  SoulAudioEngine.prototype.playViegoDomination = function () {
    this.playRecipe('viegoDomination');
    this.playVoiceClip(VIEGO_ENCOUNTER_VOICE, 1.96, null, null, 'viego');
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
    this.playVoiceClip(src, 0.05, null, null, 'viego');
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
        if (!self.muted && self.volume > 0) self.playVoiceClip(src, 0, null, null, 'kindred');
      }, 360);
    }
  };

  SoulAudioEngine.prototype.playKindredGazeArrival = function () {
    if (this.muted || this.volume <= 0) return;
    var src = this.decks.kindredGaze.next(null);
    if (src) this.playVoiceClip(src, 0.35, null, null, 'kindred');
  };

  SoulAudioEngine.prototype.playKindredGazeLantern = function () {
    if (!this.muted && this.volume > 0) {
      this.playVoiceClip(KINDRED_GAZE_LANTERN_VOICE.src, 0.08, null, null, 'kindred');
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
    if (!this.muted) this.playVoiceClip(MORDE_LANTERN_VOICE.src, 0.08, null, null, 'mordekaiser');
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
    if (!this.muted) this.playVoiceClip(entry.src, 0.12, null, null, 'thresh');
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
      this.trackSequenceNode(noise);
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
      this.trackSequenceNode(oscA);
      this.trackSequenceNode(oscB);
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
        this.playVoiceClip(mordeHigh.src, VOICE_DELAY_SEC, null, null, 'mordekaiser');
        return;
      }
      this.lastHighTiltQuote = null;
      if (Math.random() < TILT_TRIGGER_CHANCES[level]) {
        this.playVoiceClip(this.decks.mordekaiser.next(null), VOICE_DELAY_SEC, null, null, 'mordekaiser');
      }
      return;
    }

    this.lastHighTiltQuote = null;
    if (level >= 9) {
      var picked = ns.utils.pickWeighted(HIGH_TILT_VOICES);
      this.playVoiceClip(picked ? picked.src : HIGH_TILT_VOICES[0].src, VOICE_DELAY_SEC, function () {
        self.playThreshLaugh(0);
      }, null, 'thresh');
      return;
    }
    if (Math.random() < TILT_TRIGGER_CHANCES[level]) {
      this.playVoiceClip(this.decks.thresh.next(null), VOICE_DELAY_SEC, null, null, 'thresh');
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
      this.playRecipe(RITUAL_TO_RECIPE[ritualId] || 'lanternCapture', 1.03);
    }

    if (options.viegoDouble) this.playViegoEchoChime(0.75);
    if (options.viegoActive) {
      var viegoVoice = this.pickViegoVoice();
      if (viegoVoice) this.playVoiceClip(viegoVoice, VOICE_DELAY_SEC, null, null, 'viego');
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

  SoulAudioEngine.prototype.stopGoldenLanternWarning = function () {
    var lists = [this._goldenWarnNodes, this._goldenShatterNodes];
    this._goldenWarnNodes = [];
    this._goldenShatterNodes = [];
    for (var l = 0; l < lists.length; l++) {
      var nodes = lists[l];
      if (!nodes || !nodes.length) continue;
      for (var i = 0; i < nodes.length; i++) {
        try {
          nodes[i].stop();
        } catch (_e) {}
        try {
          nodes[i].disconnect();
        } catch (_e2) {}
      }
    }
  };

  SoulAudioEngine.prototype.playGoldenLanternWarning = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    // Never queue timer-triggered audio onto a suspended AudioContext (would dump late on next click)
    if (!ctx || ctx.state !== 'running') return;
    this.stopGoldenLanternWarning();
    var nodes = [];
    this._goldenWarnNodes = nodes;
    var t = ctx.currentTime + 0.01;
    // Low eerie resonant swell + rising metallic sputter across ~3.2s
    var hum = ctx.createOscillator();
    var humGain = ctx.createGain();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(110, t);
    hum.frequency.exponentialRampToValueAtTime(220, t + 3.2);
    humGain.gain.setValueAtTime(0.0001, t);
    humGain.gain.exponentialRampToValueAtTime(0.065 * this.volume, t + 0.35);
    humGain.gain.exponentialRampToValueAtTime(0.095 * this.volume, t + 2.9);
    humGain.gain.exponentialRampToValueAtTime(0.0001, t + 3.35);
    hum.connect(humGain);
    humGain.connect(ctx.destination);
    hum.start(t);
    hum.stop(t + 3.4);
    nodes.push(hum);

    var tickTimes = [0.15, 0.55, 0.9, 1.35, 1.65, 1.95, 2.25, 2.5, 2.72, 2.92, 3.1, 3.22];
    for (var i = 0; i < tickTimes.length; i++) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      var baseFreq = 320 + i * 38;
      osc.frequency.setValueAtTime(baseFreq, t + tickTimes[i]);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, t + tickTimes[i] + 0.14);
      g.gain.setValueAtTime(0.0001, t + tickTimes[i]);
      g.gain.exponentialRampToValueAtTime((0.032 + i * 0.003) * this.volume, t + tickTimes[i] + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + tickTimes[i] + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + tickTimes[i]);
      osc.stop(t + tickTimes[i] + 0.2);
      nodes.push(osc);
    }
  };

  SoulAudioEngine.prototype.playGoldenLanternShatter = function () {
    if (this.muted || this.volume <= 0) return;
    this.stopGoldenLanternWarning();
    var ctx = this.ensureContext();
    // Never queue timer-triggered shatter audio onto a suspended AudioContext
    if (!ctx || ctx.state !== 'running') return;
    var sNodes = [];
    this._goldenShatterNodes = sNodes;
    var t = ctx.currentTime + 0.002;
    // Reuse pre-cached glass crack noise buffer to avoid synchronous CPU hitch on shatter
    if (!this._goldenCrackBuf || this._goldenCrackBuf.sampleRate !== ctx.sampleRate) {
      var len = Math.floor(ctx.sampleRate * 0.35);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var n = 0; n < len; n++) {
        data[n] = (Math.random() * 2 - 1) * Math.pow(1 - n / len, 2.2);
      }
      this._goldenCrackBuf = buf;
    }
    var noise = ctx.createBufferSource();
    noise.buffer = this._goldenCrackBuf;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(620, t + 0.32);
    filter.Q.value = 1.4;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18 * this.volume, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(ctx.destination);
    noise.start(t);
    sNodes.push(noise);

    // Punchy shimmering golden release bell (0.65s tail)
    var chord = [293.66, 440, 587.33, 880, 1174.66];
    for (var i = 0; i < chord.length; i++) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(chord[i], t + i * 0.025);
      g.gain.setValueAtTime(0.0001, t + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.075 * this.volume, t + i * 0.025 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.025 + 0.62);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t + i * 0.025);
      o.stop(t + i * 0.025 + 0.65);
      sNodes.push(o);
    }
  };

  SoulAudioEngine.prototype.playGoldenSoulClaim = function () {
    if (this.muted || this.volume <= 0) return;
    this.stopGoldenLanternWarning();
    var ctx = this.ensureContext();
    if (!ctx) return;
    var t = ctx.currentTime + 0.01;
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < notes.length; i++) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t + i * 0.055);
      g.gain.setValueAtTime(0.0001, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.095 * this.volume, t + i * 0.055 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.7);
    }
  };

  SoulAudioEngine.prototype.pickFiddleVoice = function (excludeSrc) {
    var pick = this.decks.fiddlesticks.next(FIDDLESTICKS_VOICES[0]);
    if (excludeSrc && pick === excludeSrc && FIDDLESTICKS_VOICES.length > 1) {
      pick = this.decks.fiddlesticks.next(FIDDLESTICKS_VOICES[1]);
    }
    this.lastFiddleVoiceSrc = pick;
    return pick;
  };

  SoulAudioEngine.prototype.playCrowCaw = function (opts) {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var o = opts || {};
    var startOffset = Math.max(0, Number(o.startOffset) || 0);
    var t0 = ctx.currentTime + startOffset;
    var dur = o.duration || (0.24 + Math.random() * 0.16);
    var pitch = o.pitch || (440 + Math.random() * 190);
    var gainScale = typeof o.gain === 'number' ? o.gain : 0.13;
    var master = this.getMasterOutput(ctx);

    // Sawtooth + slightly detuned square give the harsh nasal crow vocal cords
    var oscA = ctx.createOscillator();
    var oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'square';
    oscA.frequency.setValueAtTime(pitch * 0.92, t0);
    oscA.frequency.linearRampToValueAtTime(pitch * 1.14, t0 + dur * 0.22);
    oscA.frequency.exponentialRampToValueAtTime(pitch * 0.72, t0 + dur);
    oscB.frequency.setValueAtTime(pitch * 1.49, t0);
    oscB.frequency.exponentialRampToValueAtTime(pitch * 1.05, t0 + dur);

    // Fast AM rasp LFO (~32Hz) produces the unmistakable gravelly "krrraaaaw" croak
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28 + Math.random() * 12, t0);
    lfoGain.gain.setValueAtTime(gainScale * 0.42, t0);

    // Dual vocal-tract formant filters (crow beak/throat resonance)
    var f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(1180 + Math.random() * 220, t0);
    f1.frequency.exponentialRampToValueAtTime(840, t0 + dur);
    f1.Q.setValueAtTime(3.2, t0);

    var f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(2350 + Math.random() * 350, t0);
    f2.frequency.exponentialRampToValueAtTime(1750, t0 + dur);
    f2.Q.setValueAtTime(4.0, t0);

    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gainScale, t0 + 0.025);
    env.gain.setValueAtTime(gainScale * 0.88, t0 + dur * 0.58);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(env.gain);

    var mixB = ctx.createGain();
    mixB.gain.setValueAtTime(0.28, t0);
    oscA.connect(f1);
    oscA.connect(f2);
    oscB.connect(mixB);
    mixB.connect(f1);
    f1.connect(env);
    f2.connect(env);

    // Breathy scratchy crow air noise
    var noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, dur + 0.05);
    var nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(1550, t0);
    nFilter.Q.setValueAtTime(2.4, t0);
    var nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, t0);
    nEnv.gain.linearRampToValueAtTime(gainScale * 0.45, t0 + 0.02);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    noise.connect(nFilter);
    nFilter.connect(nEnv);
    nEnv.connect(master);

    env.connect(master);
    this.trackSequenceNode(oscA);
    this.trackSequenceNode(oscB);
    this.trackSequenceNode(lfo);
    this.trackSequenceNode(noise);
    oscA.start(t0);
    oscB.start(t0);
    lfo.start(t0);
    noise.start(t0);
    oscA.stop(t0 + dur + 0.03);
    oscB.stop(t0 + dur + 0.03);
    lfo.stop(t0 + dur + 0.03);
    noise.stop(t0 + dur + 0.03);
  };

  SoulAudioEngine.prototype.playCrowWingFlaps = function (count, startOffset, gain) {
    var ctx = this.ensureContext();
    if (!ctx) return;
    var beats = Math.max(1, count || 3);
    var base = startOffset || 0;
    var g = typeof gain === 'number' ? gain : 0.11;
    for (var i = 0; i < beats; i++) {
      this.playNoiseSweep({
        startOffset: base + i * 0.115,
        duration: 0.1,
        freqStart: 480 + Math.random() * 140,
        freqEnd: 140,
        q: 1.4,
        gain: g * (1 - i * 0.12),
      });
    }
  };

  SoulAudioEngine.prototype.playCrowMurderChorus = function () {
    if (this.muted || this.volume <= 0) return;
    this.playRecipe('fiddleCrowstorm');
    this.playCrowWingFlaps(6, 0.04, 0.13);
    this.playCrowCaw({ startOffset: 0.06, pitch: 540, duration: 0.34, gain: 0.13 });
    this.playCrowCaw({ startOffset: 0.24, pitch: 470, duration: 0.28, gain: 0.11 });
    this.playCrowCaw({ startOffset: 0.46, pitch: 610, duration: 0.32, gain: 0.12 });
    this.playCrowCaw({ startOffset: 0.72, pitch: 510, duration: 0.36, gain: 0.11 });
    this.playCrowCaw({ startOffset: 1.05, pitch: 455, duration: 0.3, gain: 0.1 });
  };

  SoulAudioEngine.prototype.playFiddlesticksAppear = function (onEnded) {
    if (this.muted || this.volume <= 0) return null;
    this.playCrowMurderChorus();
    var src = this.pickFiddleVoice(null);
    if (src) this.playVoiceClip(src, 0.95, null, onEnded, 'fiddlesticks');
    return src;
  };

  SoulAudioEngine.prototype.playFiddlesticksLeave = function (excludeSrc) {
    if (this.muted || this.volume <= 0) return null;
    this.playRecipe('fiddleBanish');
    this.playCrowWingFlaps(4, 0.02, 0.12);
    this.playCrowCaw({ startOffset: 0.05, pitch: 580, duration: 0.26, gain: 0.11 });
    this.playCrowCaw({ startOffset: 0.28, pitch: 480, duration: 0.3, gain: 0.09 });
    var src = this.pickFiddleVoice(excludeSrc || this.lastFiddleVoiceSrc);
    if (src) this.playVoiceClip(src, 0.14, null, null, 'fiddlesticks');
    return src;
  };

  SoulAudioEngine.prototype.playFiddlesticksSpeak = function (onEnded) {
    if (this.muted || this.volume <= 0) return null;
    var src = this.pickFiddleVoice(this.lastFiddleVoiceSrc);
    if (src) this.playVoiceClip(src, 0.1, null, onEnded, 'fiddlesticks');
    return src;
  };

  SoulAudioEngine.prototype.playCrowScatter = function () {
    if (this.muted || this.volume <= 0) return;
    this.playCrowCaw({ startOffset: 0, pitch: 560 + Math.random() * 140, duration: 0.2, gain: 0.11 });
    this.playCrowWingFlaps(3, 0.03, 0.1);
  };

  SoulAudioEngine.prototype.playFiddlesticksSlash = function () {
    if (this.muted || this.volume <= 0) return;
    var self = this;
    this.playAudioAsset({
      src: FIDDLESTICKS_SCYTHE_SFX,
      isVoice: false,
      gain: 0.78,
      delaySec: 0,
      offsetSec: FIDDLESTICKS_SCYTHE_OFFSET_SEC,
      fallbackFn: function () {
        self.playNoiseSweep({ startOffset: 0, duration: 0.36, freqStart: 320, freqEnd: 2900, q: 1.8, gain: 0.22 });
      },
    });
    var ctx = this.ensureContext();
    if (ctx) {
      // Subtle low dread sub-thump layered beneath the real scythe swing
      this.playTone(ctx, { freqStart: 95, freqEnd: 32, type: 'sine', startOffset: 0.06, duration: 0.45, gain: 0.18 });
    }
  };

  SoulAudioEngine.prototype.startFiddlesticksMusic = function (fadeInMs) {
    if (typeof Audio === 'undefined') return;
    var self = this;
    var dur = typeof fadeInMs === 'number' && fadeInMs > 0 ? fadeInMs : 2200;
    if (this.fiddleMusicFadeId) {
      clearInterval(this.fiddleMusicFadeId);
      this.fiddleMusicFadeId = null;
    }
    if (!this.fiddleMusicEl) {
      this.fiddleMusicEl = new Audio(FIDDLESTICKS_MUSIC_SRC);
      this.fiddleMusicEl.preload = 'auto';
      this.fiddleMusicEl.loop = true;
    }
    var el = this.fiddleMusicEl;
    el.loop = true;
    try { el.currentTime = 0; } catch (_err) {}
    this.fiddleMusicFadeLevel = 0;
    el.volume = 0;
    var playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(function () {});
    }

    var startedAt = Date.now();
    this.fiddleMusicFadeId = setInterval(function () {
      var progress = Math.min(1, (Date.now() - startedAt) / dur);
      self.fiddleMusicFadeLevel = progress;
      var effective = self.muted ? 0 : self.volume;
      try {
        el.volume = Math.max(0, Math.min(1, FIDDLE_MUSIC_VOLUME * progress * effective));
      } catch (_err) {}
      if (progress >= 1) {
        clearInterval(self.fiddleMusicFadeId);
        self.fiddleMusicFadeId = null;
      }
    }, 45);
  };

  SoulAudioEngine.prototype.stopFiddlesticksMusic = function (fadeOutMs) {
    var self = this;
    var el = this.fiddleMusicEl;
    if (!el) return;
    var dur = typeof fadeOutMs === 'number' && fadeOutMs > 0 ? fadeOutMs : 1600;
    if (this.fiddleMusicFadeId) {
      clearInterval(this.fiddleMusicFadeId);
      this.fiddleMusicFadeId = null;
    }
    var startLevel = this.fiddleMusicFadeLevel || 1;
    var startedAt = Date.now();
    this.fiddleMusicFadeId = setInterval(function () {
      var progress = Math.min(1, (Date.now() - startedAt) / dur);
      var level = startLevel * (1 - progress);
      self.fiddleMusicFadeLevel = Math.max(0, level);
      var effective = self.muted ? 0 : self.volume;
      try {
        el.volume = Math.max(0, Math.min(1, FIDDLE_MUSIC_VOLUME * self.fiddleMusicFadeLevel * effective));
      } catch (_err) {}
      if (progress >= 1) {
        clearInterval(self.fiddleMusicFadeId);
        self.fiddleMusicFadeId = null;
        try {
          el.pause();
          el.currentTime = 0;
        } catch (_err) {}
      }
    }, 45);
  };

  SoulAudioEngine.prototype.playShopPurchase = function () {
    if (this.muted) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, { type: 'triangle', freqStart: 587.33, freqEnd: 880, duration: 0.16, gain: 0.16, startOffset: 0, untracked: true });
    this.playTone(ctx, { type: 'sine', freqStart: 1174.66, freqEnd: 1318.51, duration: 0.22, gain: 0.14, startOffset: 0.06, untracked: true });
    this.playTone(ctx, { type: 'sine', freqStart: 1567.98, freqEnd: 1760, duration: 0.28, gain: 0.12, startOffset: 0.12, untracked: true });
  };

  SoulAudioEngine.prototype.playShopSell = function () {
    if (this.muted) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, { type: 'triangle', freqStart: 783.99, freqEnd: 523.25, duration: 0.18, gain: 0.13, startOffset: 0, untracked: true });
    this.playTone(ctx, { type: 'sine', freqStart: 587.33, freqEnd: 440, duration: 0.22, gain: 0.11, startOffset: 0.08, untracked: true });
  };

  SoulAudioEngine.prototype.playMuramanaTransform = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(function () {});
      }
    } catch (_err) {}
    // Crystalline ascending azure-to-gold forge arpeggio + airy shimmer sweep
    this.playNoiseSweep({ startOffset: 0, duration: 0.45, freqStart: 900, freqEnd: 3400, q: 2.2, gain: 0.05 });
    this.playTone(ctx, { type: 'triangle', freqStart: 523.25, freqEnd: 523.25, duration: 0.22, gain: 0.13, startOffset: 0, untracked: true });
    this.playTone(ctx, { type: 'triangle', freqStart: 659.25, freqEnd: 659.25, duration: 0.24, gain: 0.13, startOffset: 0.08, untracked: true });
    this.playTone(ctx, { type: 'triangle', freqStart: 783.99, freqEnd: 783.99, duration: 0.28, gain: 0.14, startOffset: 0.16, untracked: true });
    this.playTone(ctx, { type: 'sine', freqStart: 1046.5, freqEnd: 1046.5, duration: 0.56, gain: 0.18, startOffset: 0.24, untracked: true });
    this.playTone(ctx, { type: 'sine', freqStart: 1567.98, freqEnd: 2093, duration: 0.52, gain: 0.11, startOffset: 0.28, untracked: true });
  };

  SoulAudioEngine.prototype.playChangelogPop = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(function () {});
      }
    } catch (_err) {}
    // Tactile glassy Shadow Isles pop transient + soft ghostly lantern shimmer
    this.playTone(ctx, { type: 'sine', freqStart: 280, freqEnd: 720, duration: 0.055, gain: 0.16, startOffset: 0, untracked: true });
    this.playTone(ctx, { type: 'triangle', freqStart: 540, freqEnd: 980, duration: 0.045, gain: 0.075, startOffset: 0.004, untracked: true });
    this.playNoiseSweep({ startOffset: 0.008, duration: 0.16, freqStart: 1400, freqEnd: 2600, q: 2.8, gain: 0.035 });
    this.playTone(ctx, { type: 'sine', freqStart: 1174.66, freqEnd: 1318.51, duration: 0.22, gain: 0.05, startOffset: 0.025, untracked: true });
  };

  SoulAudioEngine.prototype.playContractComplete = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(function () {});
      }
    } catch (_err) {}
    // Punchier, louder Shadow Isles pop + crisp completion harmonic
    this.playTone(ctx, { type: 'sine', freqStart: 300, freqEnd: 820, duration: 0.065, gain: 0.24, startOffset: 0, untracked: true });
    this.playTone(ctx, { type: 'triangle', freqStart: 580, freqEnd: 1120, duration: 0.055, gain: 0.12, startOffset: 0.004, untracked: true });
    this.playNoiseSweep({ startOffset: 0.008, duration: 0.18, freqStart: 1500, freqEnd: 3000, q: 2.6, gain: 0.055 });
    this.playTone(ctx, { type: 'sine', freqStart: 1174.66, freqEnd: 1567.98, duration: 0.26, gain: 0.10, startOffset: 0.024, untracked: true });
  };

  SoulAudioEngine.prototype.playFiddlesticksSelfCurse = function () {
    if (this.muted || this.volume <= 0) return;
    var ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(function () {});
      }
    } catch (_e) {}
    this.playTone(ctx, { type: 'sawtooth', freqStart: 58, freqEnd: 41, duration: 1.9, gain: 0.14, startOffset: 0 });
    this.playTone(ctx, { type: 'triangle', freqStart: 92, freqEnd: 64, duration: 1.7, gain: 0.11, startOffset: 0.05 });
    this.playNoiseSweep({ startOffset: 0.08, duration: 1.35, freqStart: 420, freqEnd: 1650, q: 2.2, gain: 0.1 });
    this.playCrowCaw({ startOffset: 0.18, pitch: 420, duration: 0.42, gain: 0.16 });
  };

  SoulAudioEngine.prototype.playFiddlesticksDemonicLaugh = function () {
    if (this.muted || this.volume <= 0) return;
    var src = this.pickFiddleVoice(null);
    if (src) this.playVoiceClip(src, 0.92, null, null, 'fiddlesticks');
    var ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(function () {});
      }
    } catch (_e) {}
    // Chaotic descending raspy demonic cackle bursts
    var laughOffsets = [0.08, 0.34, 0.58, 0.84, 1.12, 1.44, 1.82];
    var laughPitches = [390, 355, 328, 292, 260, 224, 180];
    for (var i = 0; i < laughOffsets.length; i++) {
      var off = laughOffsets[i];
      var p = laughPitches[i];
      this.playTone(ctx, { type: 'sawtooth', freqStart: p * 1.15, freqEnd: p * 0.62, duration: 0.21, gain: 0.11 + i * 0.008, startOffset: off });
      this.playCrowCaw({ startOffset: off + 0.02, pitch: p * 1.42, duration: 0.18, gain: 0.095 });
    }
    // Signal-tear static crash right before blackout
    this.playNoiseSweep({ startOffset: 2.6, duration: 0.58, freqStart: 3200, freqEnd: 180, q: 0.9, gain: 0.24 });
    this.playTone(ctx, { type: 'square', freqStart: 120, freqEnd: 38, duration: 0.62, gain: 0.16, startOffset: 2.62 });
  };

  ns.audio = new SoulAudioEngine();
})((window.SoulHarvester = window.SoulHarvester || {}));
