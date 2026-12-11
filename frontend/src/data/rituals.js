export const RITUALS = [
  {
    id: 'lantern',
    name: 'Banish to Lantern',
    shortLabel: 'Lantern',
    tagline: 'Drag their soul in chains & seal it inside the lantern.',
    verdict: 'SEALED IN THE LANTERN',
    calmQuote: 'Their soul is locked behind emerald glass. They cannot int your next lobby.',
    accent: '#2de2b3',
    durationMs: 2800,
  },
  {
    id: 'shatter',
    name: 'Soul Shatter',
    shortLabel: 'Shatter',
    tagline: 'Bisect their spectral form with a crimson scythe arc.',
    verdict: 'SOUL SHATTERED',
    calmQuote: 'Reduced to harmless mist. Take a breath — the grey screen is over.',
    accent: '#ef4444',
    durationMs: 2600,
  },
  {
    id: 'iron_curse',
    name: 'Iron IV Curse',
    shortLabel: 'Iron IV',
    tagline: 'Stamp rusted demotion runes and sink their aura to the abyss.',
    verdict: 'CURSED: ETERNAL IRON IV',
    calmQuote: 'The Shadow Isles have judged their macro. Queue with peace in your heart.',
    accent: '#c86d3b',
    durationMs: 2700,
  },
  {
    id: 'perma_mute',
    name: 'Perma-Mute Seal',
    shortLabel: 'Perma-Mute',
    tagline: 'Bind their ? pings in iron shackles and void silence.',
    verdict: 'SILENCED FOR ETERNITY',
    calmQuote: 'Not a single ? ping remains. Enjoy the quiet.',
    accent: '#38bdf8',
    durationMs: 2600,
  },
];

export const OFFENSE_TAGS = [
  '0/10 Powerspike',
  'Pings ? 20x',
  'Never Rotates',
  'Stole Cannon',
  'FF@15 Merchant',
  'Blames Jungler',
  'First-Time Ranked',
  'AFK Under Tower',
];

export function getTiltMeta(level) {
  if (level <= 2) {
    return {
      level,
      label: 'Simmering',
      hint: 'One missed cannon away from snapping.',
      tier: 'low',
    };
  }
  if (level <= 4) {
    return {
      level,
      label: 'Annoyed',
      hint: 'Support just auto-attacked the wave again.',
      tier: 'low',
    };
  }
  if (level <= 6) {
    return {
      level,
      label: 'Tilted',
      hint: 'Pinged ? twelve times while dead.',
      tier: 'mid',
    };
  }
  if (level <= 8) {
    return {
      level,
      label: 'Feral',
      hint: 'Staring at a 45-second grey screen.',
      tier: 'high',
    };
  }
  return {
    level,
    label: 'Chat Restricted',
    hint: 'Maximum Shadow Isles fury. Harvest now.',
    tier: 'max',
  };
}

export const SAMPLE_TARGETS = [
  'xXMidOrFeedXx #NA1',
  'Yasuo010Spike #EUW',
  'TaxingYourCannon #KR',
  'FfAt15Enjoyer #NA1',
  'PingMissingOnly #EUNE',
];

export const SANCTUM_COSMETICS = [
  {
    id: 'blood-moon',
    name: 'Blood Moon Lantern',
    tier: 'Mythic Skin Preview',
    price: '$2.99',
    description: 'Crimson mist, blood-ink chains, and a deep demonic gong on every reap.',
    swatch: '#fb7185',
  },
  {
    id: 'prestige-gold',
    name: 'Prestige Soul Sovereign',
    tier: 'Supporter Bundle',
    price: '$4.99',
    description: 'Gilded obsidian lantern, golden scythe trail, and Double-Reap combo finisher.',
    swatch: '#facc15',
  },
  {
    id: 'custom-packs',
    name: 'Announcer & Voice Pack',
    tier: 'Audio Add-on',
    price: '$1.99',
    description: 'Unlock custom voice lines and extra metallic chain / shatter variations.',
    swatch: '#2de2b3',
  },
];
