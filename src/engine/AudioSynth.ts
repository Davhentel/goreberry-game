export type AudioScene = 'menu' | 'battle' | 'boss' | 'silence'
export type ShotVoice =
  | 'blade'
  | 'blunt'
  | 'bow'
  | 'gun'
  | 'fire'
  | 'ice'
  | 'electric'
  | 'acid'
  | 'magic'
  | 'metal'
  | 'bomb'
  | 'beam'
export type AttackFamily =
  'fan' | 'ring' | 'beam' | 'cleave' | 'charge' | 'leap' | 'dig' | 'pull' | 'rain' | 'burst'
export type TrapSoundFamily = 'mechanical' | 'electric' | 'organic' | 'liquid' | 'thermal' | 'arcane'
export type AudioCue =
  | 'click'
  | 'shot'
  | 'hit'
  | 'crit'
  | 'kill'
  | 'boss'
  | 'loot'
  | 'ultimatum'
  | 'chest'
  | 'levelup'
  | 'forge'
  | 'dodge'
  | 'hurt'
  | 'death'
  | 'victory'
  | 'defeat'
  | 'coin'
  | 'ability'
  | 'explosion'
  | 'heal'
  | 'revive'
  | 'wave'
  | 'purchase'
  | 'salvage'
  | 'merge'
  | 'bone'
  | 'lightning'
  | 'guillotine'
  | 'legendary'
  | 'heartbeat'
  | 'telegraph'
  | 'activation'
  | 'trapWarn'
  | 'trapActivation'
  | 'shieldHit'
  | 'shieldBreak'
  | 'boneShield'
  | 'holyShield'
  | 'evade'
  | 'parry'
  | 'deflect'
  | 'acidBreak'
  | 'crateBreak'
  | 'grinderSwitch'
  | 'obstacleBounce'
  | 'denied'
  | 'lock'
  | 'reroll'
  | 'bloodReroll'
  | 'equip'
  | 'unequip'
  | 'exchange'
  | 'curse'
  | 'blackHole'
  | 'meteor'
  | 'timeFreeze'
  | 'glitch'
  | 'nuke'
  | 'rainbow'
  | 'miniBoss'
  | 'combo3'
  | 'combo10'
  | 'combo25'
  | 'combo50'
  | 'campaignFinale'
  | 'dailyFinale'
  | 'reviveOffer'
  | 'confetti'
export type Volumes = { master: number; music: number; effects: number }
type Osc = { wave: OscillatorType; from: number; to: number; time: number; amp: number; at?: number }
type Noise = {
  filter: BiquadFilterType
  from: number
  to: number
  time: number
  amp: number
  at?: number
}
type Recipe = readonly (Osc | Noise)[]
const part = (
  wave: OscillatorType,
  from: number,
  to: number,
  time: number,
  amp: number,
  at = 0,
): Osc => ({ wave, from, to, time, amp, at })
const air = (
  filter: BiquadFilterType,
  from: number,
  to: number,
  time: number,
  amp: number,
  at = 0,
): Noise => ({ filter, from, to, time, amp, at })
const melody = (notes: readonly number[], span: number, gain = 0.1): Recipe =>
  notes.flatMap((note, i) => [
    part('sine', note, note, span * 1.65, gain, i * span),
    part('triangle', note * 2, note * 2, span, gain / 3, i * span),
  ])
const shotSounds: Record<ShotVoice, Recipe> = {
  blade: [air('highpass', 3800, 670, 0.13, 0.14), part('sine', 650, 182, 0.09, 0.11)],
  blunt: [air('lowpass', 1250, 360, 0.09, 0.11), part('triangle', 144, 48, 0.17, 0.24)],
  bow: [part('triangle', 390, 125, 0.14, 0.14), air('bandpass', 3600, 540, 0.19, 0.1)],
  gun: [air('lowpass', 6100, 470, 0.15, 0.23), part('square', 126, 54, 0.12, 0.14)],
  fire: [air('bandpass', 680, 280, 0.25, 0.21), air('highpass', 1650, 800, 0.1, 0.09, 0.02)],
  ice: [
    part('sine', 1245, 550, 0.16, 0.15),
    part('triangle', 2110, 1080, 0.13, 0.08, 0.02),
    air('highpass', 6100, 2600, 0.09, 0.07),
  ],
  electric: [
    part('sawtooth', 830, 420, 0.09, 0.11),
    part('square', 1180, 147, 0.18, 0.07),
    air('bandpass', 3200, 2300, 0.13, 0.12),
  ],
  acid: [
    part('sine', 98, 550, 0.13, 0.14),
    part('sine', 173, 370, 0.13, 0.09, 0.07),
    air('bandpass', 590, 135, 0.23, 0.1),
  ],
  metal: [
    part('triangle', 1650, 340, 0.19, 0.13),
    air('highpass', 4800, 1400, 0.08, 0.13),
    part('sine', 690, 540, 0.24, 0.08),
  ],
  bomb: [part('sine', 180, 43, 0.25, 0.2), air('lowpass', 1950, 180, 0.32, 0.2)],
  beam: [
    part('sawtooth', 380, 1880, 0.17, 0.11),
    part('sine', 1240, 830, 0.23, 0.11),
    air('bandpass', 5100, 2400, 0.16, 0.06),
  ],
  magic: [
    part('sine', 525, 1047, 0.14, 0.13),
    part('triangle', 720, 1400, 0.18, 0.08, 0.04),
    part('sine', 315, 480, 0.2, 0.09),
  ],
}
const sounds: Record<
  Exclude<AudioCue, 'shot' | 'telegraph' | 'activation' | 'trapWarn' | 'trapActivation'>,
  Recipe
> = {
  click: [part('triangle', 640, 380, 0.07, 0.13)],
  hit: [air('bandpass', 750, 122, 0.12, 0.12), part('triangle', 147, 66, 0.09, 0.16)],
  crit: [
    air('highpass', 4100, 1250, 0.13, 0.16),
    part('triangle', 1120, 660, 0.16, 0.16),
    part('sine', 285, 96, 0.14, 0.2),
  ],
  kill: [air('bandpass', 1230, 120, 0.25, 0.19), part('sine', 255, 47, 0.24, 0.2)],
  boss: [
    part('sawtooth', 58, 45, 0.55, 0.19),
    part('triangle', 77, 52, 0.66, 0.23),
    air('lowpass', 740, 128, 0.59, 0.15),
    part('sine', 430, 180, 0.31, 0.12, 0.32),
  ],
  loot: melody([392, 523, 784], 0.07),
  ultimatum: [
    part('triangle', 63, 38, 0.57, 0.2),
    ...[158, 178, 153, 126].flatMap((pitch, i) => [
      part('sawtooth', pitch, pitch * 0.53, 0.12 + i * 0.02, 0.1, i * 0.135),
      part('triangle', pitch * 2.8, pitch, 0.1 + i * 0.02, 0.09, i * 0.135 + 0.015),
      air('bandpass', 1150, 520, 0.12, 0.11, i * 0.135),
    ]),
  ],
  chest: [
    air('bandpass', 950, 570, 0.14, 0.17),
    part('triangle', 155, 95, 0.18, 0.16),
    ...melody([262, 330, 392, 523, 659], 0.08, 0.12),
  ],
  levelup: melody([330, 440, 554, 660, 880], 0.07, 0.14),
  forge: [
    air('highpass', 2200, 650, 0.12, 0.12),
    part('triangle', 1085, 716, 0.32, 0.16),
    part('sine', 1730, 1250, 0.26, 0.12),
    part('sine', 755, 430, 0.34, 0.1, 0.14),
  ],
  dodge: [air('bandpass', 1100, 3120, 0.18, 0.13), part('sine', 145, 490, 0.12, 0.15)],
  hurt: [part('triangle', 221, 88, 0.18, 0.16), part('sine', 168, 71, 0.21, 0.19)],
  death: [
    air('lowpass', 880, 180, 0.39, 0.16),
    part('triangle', 240, 46, 0.52, 0.21),
    part('sine', 127, 39, 0.69, 0.16),
  ],
  victory: melody([262, 330, 392, 523, 659, 784], 0.15, 0.16),
  defeat: [
    part('triangle', 330, 310, 0.31, 0.11),
    part('sine', 233, 221, 0.45, 0.16, 0.17),
    part('triangle', 146, 117, 0.67, 0.15, 0.36),
  ],
  coin: [part('sine', 1320, 1640, 0.11, 0.13), part('triangle', 2020, 1170, 0.11, 0.06, 0.027)],
  ability: [
    part('triangle', 293, 589, 0.18, 0.15),
    part('sine', 440, 1110, 0.25, 0.14, 0.04),
    air('bandpass', 380, 1100, 0.24, 0.075),
  ],
  explosion: [air('lowpass', 2400, 160, 0.42, 0.24), part('sine', 115, 37, 0.45, 0.25)],
  heal: melody([294, 392, 494, 587], 0.085, 0.12),
  revive: [part('sine', 82, 330, 0.45, 0.22), ...melody([262, 392, 523, 659, 784, 1047], 0.1, 0.12)],
  wave: [part('triangle', 132, 103, 0.32, 0.15), ...melody([330, 330, 587], 0.115)],
  purchase: melody([440, 660, 880], 0.07),
  salvage: [air('bandpass', 3350, 550, 0.28, 0.14), part('triangle', 1310, 188, 0.23, 0.14)],
  merge: [part('sine', 146, 480, 0.32, 0.15), ...melody([392, 493, 659, 988], 0.1, 0.13)],
  bone: [
    air('highpass', 4800, 1640, 0.068, 0.18),
    part('triangle', 874, 388, 0.08, 0.1),
    air('bandpass', 1950, 672, 0.09, 0.11, 0.047),
  ],
  lightning: [
    part('square', 415, 181, 0.12, 0.12),
    air('bandpass', 2900, 340, 0.25, 0.2),
    part('sawtooth', 233, 85, 0.27, 0.11, 0.08),
  ],
  guillotine: [
    air('highpass', 5300, 1600, 0.14, 0.16),
    part('triangle', 540, 130, 0.16, 0.1),
    air('lowpass', 900, 170, 0.17, 0.17, 0.13),
    part('sine', 117, 43, 0.22, 0.19, 0.13),
  ],
  legendary: [
    part('triangle', 196, 196, 0.61, 0.105),
    ...[392, 523, 659, 784].flatMap((pitch, i) => [
      part('sawtooth', pitch * 0.992, pitch, i === 3 ? 0.38 : 0.135, 0.075, i * 0.12),
      part('triangle', pitch, pitch, i === 3 ? 0.47 : 0.14, 0.12, i * 0.12 + 0.005),
    ]),
  ],
  heartbeat: [
    part('sine', 76, 43, 0.17, 0.29),
    part('sine', 152, 120, 0.15, 0.09),
    air('lowpass', 280, 100, 0.11, 0.12),
    part('sine', 70, 38, 0.13, 0.22, 0.18),
    part('sine', 140, 120, 0.12, 0.07, 0.18),
  ],
  shieldHit: [part('triangle', 840, 620, 0.12, 0.17), part('sine', 1440, 1000, 0.16, 0.11)],
  shieldBreak: [air('highpass', 6600, 1200, 0.21, 0.17), part('triangle', 1320, 175, 0.25, 0.15)],
  boneShield: [air('highpass', 4350, 1760, 0.08, 0.17), part('triangle', 710, 300, 0.13, 0.14)],
  holyShield: melody([784, 1047, 1319], 0.055, 0.12),
  evade: [air('highpass', 3100, 5300, 0.11, 0.13), part('sine', 440, 740, 0.13, 0.12)],
  parry: [part('triangle', 1800, 870, 0.18, 0.17), part('sine', 2490, 1800, 0.16, 0.11)],
  deflect: [part('triangle', 980, 1680, 0.12, 0.14), air('highpass', 3900, 5700, 0.07, 0.09)],
  acidBreak: [
    air('highpass', 6800, 2300, 0.065, 0.17),
    part('triangle', 1820, 1170, 0.09, 0.1),
    air('bandpass', 1250, 490, 0.35, 0.18, 0.045),
    part('sine', 300, 85, 0.28, 0.13, 0.045),
  ],
  crateBreak: [air('bandpass', 2500, 360, 0.21, 0.18), part('triangle', 250, 90, 0.17, 0.13)],
  grinderSwitch: [
    part('triangle', 570, 210, 0.05, 0.14),
    part('sawtooth', 85, 190, 0.31, 0.14, 0.055),
    air('bandpass', 720, 1530, 0.35, 0.12, 0.055),
  ],
  obstacleBounce: [part('triangle', 330, 210, 0.075, 0.11), part('sine', 680, 360, 0.055, 0.05)],
  denied: melody([245, 183], 0.1, 0.09),
  lock: [air('highpass', 3300, 1400, 0.055, 0.08), part('triangle', 460, 220, 0.1, 0.12)],
  reroll: [part('triangle', 480, 920, 0.15, 0.12), ...melody([392, 659, 523], 0.06, 0.07)],
  bloodReroll: [part('sawtooth', 145, 300, 0.28, 0.09), ...melody([293, 466, 740], 0.075, 0.09)],
  equip: melody([440, 622], 0.07, 0.11),
  unequip: melody([550, 392], 0.07, 0.1),
  exchange: melody([523, 784, 587, 880], 0.065, 0.1),
  curse: [
    part('sawtooth', 117, 89, 0.48, 0.13),
    part('triangle', 311, 277, 0.38, 0.12),
    air('bandpass', 1100, 330, 0.27, 0.08),
  ],
  blackHole: [
    part('sine', 230, 29, 0.66, 0.22),
    air('lowpass', 1900, 90, 0.65, 0.18),
    part('triangle', 690, 92, 0.55, 0.09),
  ],
  meteor: [
    air('bandpass', 7500, 340, 0.3, 0.15),
    air('lowpass', 2200, 150, 0.43, 0.22, 0.26),
    part('sine', 128, 33, 0.48, 0.21, 0.26),
  ],
  timeFreeze: [
    part('sine', 1760, 185, 0.72, 0.12),
    part('triangle', 880, 130, 0.55, 0.09),
    part('sine', 261, 261, 0.46, 0.06, 0.22),
  ],
  glitch: [
    part('square', 1630, 125, 0.08, 0.1),
    part('square', 205, 970, 0.09, 0.1, 0.1),
    air('highpass', 7300, 3700, 0.13, 0.12, 0.2),
  ],
  nuke: [
    part('triangle', 185, 32, 0.8, 0.21),
    air('lowpass', 5800, 110, 0.78, 0.21),
    part('sine', 78, 27, 0.8, 0.25, 0.09),
  ],
  rainbow: melody([392, 494, 587, 698, 880, 1175], 0.075, 0.1),
  miniBoss: [
    part('triangle', 110, 82, 0.48, 0.15),
    part('sawtooth', 202, 141, 0.32, 0.09),
    air('lowpass', 1300, 260, 0.32, 0.1),
  ],
  combo3: melody([392, 523], 0.08, 0.1),
  combo10: melody([440, 554, 660], 0.085, 0.12),
  combo25: melody([392, 494, 587, 784], 0.085, 0.12),
  combo50: [part('triangle', 110, 220, 0.31, 0.13), ...melody([330, 392, 494, 659, 988], 0.09, 0.13)],
  campaignFinale: [
    part('triangle', 130, 65, 0.9, 0.16),
    ...melody([262, 392, 523, 659, 784, 1047, 1319], 0.16, 0.16),
  ],
  dailyFinale: melody([392, 494, 587, 784, 988], 0.13, 0.13),
  reviveOffer: [part('sine', 148, 112, 0.42, 0.17), ...melody([220, 293, 330], 0.15, 0.09)],
  confetti: [air('highpass', 7400, 2300, 0.12, 0.13), ...melody([784, 1175, 987], 0.07, 0.09)],
}
const attackSounds: Record<AttackFamily, [Recipe, Recipe]> = {
  fan: [
    [part('triangle', 480, 640, 0.21, 0.12)],
    [air('bandpass', 2350, 540, 0.19, 0.15), part('triangle', 450, 180, 0.14, 0.12)],
  ],
  ring: [
    [part('sine', 350, 790, 0.27, 0.15)],
    [part('triangle', 980, 195, 0.23, 0.16), air('bandpass', 1100, 520, 0.24, 0.12)],
  ],
  beam: [[part('sawtooth', 190, 930, 0.3, 0.11), part('sine', 420, 1230, 0.3, 0.09)], shotSounds.beam],
  cleave: [[air('highpass', 950, 4900, 0.28, 0.12)], shotSounds.blade],
  charge: [
    [part('triangle', 105, 240, 0.28, 0.17)],
    [part('sine', 170, 45, 0.3, 0.2), air('lowpass', 1150, 230, 0.26, 0.13)],
  ],
  leap: [
    [part('sine', 205, 460, 0.24, 0.13)],
    [part('sine', 130, 38, 0.32, 0.22), air('lowpass', 2100, 250, 0.24, 0.14)],
  ],
  dig: [
    [air('bandpass', 540, 120, 0.25, 0.15)],
    [air('bandpass', 1650, 180, 0.25, 0.2), part('triangle', 130, 60, 0.23, 0.12)],
  ],
  pull: [
    [part('sine', 540, 205, 0.27, 0.13)],
    [part('sine', 330, 45, 0.38, 0.19), air('lowpass', 940, 80, 0.33, 0.13)],
  ],
  rain: [
    [part('triangle', 860, 1140, 0.16, 0.1), part('triangle', 480, 900, 0.17, 0.08, 0.1)],
    [air('highpass', 5100, 900, 0.31, 0.17), part('sine', 790, 180, 0.21, 0.11)],
  ],
  burst: [[part('square', 290, 420, 0.23, 0.11)], shotSounds.bomb],
}
const trapSounds: Record<TrapSoundFamily, [Recipe, Recipe]> = {
  mechanical: [
    [part('triangle', 560, 320, 0.12, 0.12), air('highpass', 3300, 1700, 0.055, 0.1)],
    sounds.grinderSwitch,
  ],
  electric: [[part('square', 670, 990, 0.14, 0.11)], sounds.lightning],
  organic: [
    [part('sine', 150, 320, 0.25, 0.12)],
    [air('bandpass', 720, 170, 0.27, 0.18), part('sine', 255, 75, 0.21, 0.16)],
  ],
  liquid: [[part('sine', 270, 460, 0.16, 0.12), air('bandpass', 470, 160, 0.18, 0.07)], shotSounds.acid],
  thermal: [[air('highpass', 1600, 4600, 0.17, 0.12)], shotSounds.fire],
  arcane: [
    melody([311, 466], 0.09, 0.11),
    [part('triangle', 1250, 330, 0.28, 0.15), part('sine', 290, 820, 0.24, 0.1)],
  ],
}
const tracks = {
  menu: {
    bpm: 112,
    subdivision: 2,
    lead: [
      69, 0, 72, 0, 76, 77, 76, 0, 67, 0, 71, 72, 74, 0, 71, 0, 65, 0, 69, 0, 74, 73, 72, 0, 64, 0, 68,
      0, 71, 76, 74, 0, 69, 72, 76, 0, 81, 79, 76, 72, 67, 71, 0, 74, 79, 76, 71, 0, 65, 69, 72, 77, 76,
      0, 74, 72, 68, 0, 71, 74, 76, 71, 68, 0,
    ],
    bass: [45, 43, 41, 40, 45, 43, 41, 40],
    chords: [
      [57, 60, 64],
      [55, 59, 62],
      [53, 57, 60],
      [52, 56, 59],
      [57, 60, 64],
      [55, 59, 62],
      [53, 57, 60],
      [52, 56, 59],
    ],
  },
  battle: {
    bpm: 148,
    subdivision: 2,
    lead: [
      64, 0, 67, 71, 70, 0, 67, 64, 62, 65, 0, 69, 67, 65, 62, 0, 60, 64, 67, 0, 72, 71, 67, 0, 63, 66,
      0, 71, 70, 66, 63, 0, 64, 67, 0, 76, 74, 71, 67, 64, 62, 65, 69, 0, 74, 69, 65, 62, 60, 64, 67, 72,
      76, 72, 67, 64, 63, 66, 69, 71, 70, 66, 63, 0,
    ],
    bass: [40, 38, 36, 39, 40, 38, 36, 39],
    chords: [
      [52, 55, 59],
      [50, 53, 57],
      [48, 52, 55],
      [51, 54, 59],
      [52, 55, 59],
      [50, 53, 57],
      [48, 52, 55],
      [51, 54, 59],
    ],
  },
  boss: {
    bpm: 174,
    subdivision: 2,
    lead: [
      72, 73, 72, 67, 66, 67, 0, 60, 71, 72, 71, 65, 66, 65, 0, 59, 73, 74, 73, 69, 68, 69, 0, 61, 71, 0,
      77, 76, 75, 74, 73, 71, 72, 75, 78, 75, 72, 67, 66, 60, 71, 74, 77, 74, 71, 65, 66, 59, 73, 76, 79,
      76, 73, 69, 68, 61, 71, 0, 77, 75, 74, 72, 71, 59,
    ],
    bass: [36, 35, 37, 35, 36, 35, 37, 35],
    chords: [
      [48, 51, 54],
      [47, 50, 53],
      [49, 52, 55],
      [47, 51, 54],
      [48, 51, 54],
      [47, 50, 53],
      [49, 52, 55],
      [47, 51, 54],
    ],
  },
} as const
const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const epsilon = 0.0001
const maxVoices = 64
const reservedVoices = 18
const releaseSeconds = 0.012
const transitionSeconds = 0.2
const protectedCue = new Set<AudioCue>([
  'hurt',
  'death',
  'defeat',
  'revive',
  'reviveOffer',
  'victory',
  'telegraph',
  'activation',
  'trapWarn',
  'trapActivation',
  'shieldHit',
  'shieldBreak',
  'boneShield',
  'holyShield',
  'evade',
  'parry',
  'deflect',
  'dodge',
  'heartbeat',
  'legendary',
  'ultimatum',
  'campaignFinale',
  'dailyFinale',
  'combo25',
  'combo50',
])
const lowCue = new Set<AudioCue>(['shot', 'hit', 'coin', 'kill', 'obstacleBounce', 'click', 'confetti'])
const criticalCue = new Set<AudioCue>([
  'hurt',
  'death',
  'revive',
  'reviveOffer',
  'telegraph',
  'trapWarn',
  'boss',
  'miniBoss',
])
const priorityOf = (cue: AudioCue) =>
  criticalCue.has(cue) ? 4 : protectedCue.has(cue) ? 3 : lowCue.has(cue) ? 1 : 2
const capFor = (priority: number) =>
  priority >= 4 ? maxVoices : priority === 3 ? maxVoices - 6 : maxVoices - reservedVoices
type QueuedNote = { voice: Osc | Noise; time: number; priority: number; gain: number }
const nowScene = 0.03
const defaultScheduler = {
  start: (fn: () => void) => globalThis.setInterval(fn, 30),
  stop: (id: number) => globalThis.clearInterval(id),
}
type Scheduler = typeof defaultScheduler
type Note = {
  source: AudioScheduledSourceNode
  gain: GainNode
  filter?: BiquadFilterNode
  end: number
  music: boolean
  start: number
  priority: number
  releasing?: boolean
}
const createContext = () => {
  if (typeof window === 'undefined') return undefined
  const Constructor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  return Constructor ? new Constructor() : undefined
}
const limit = (v: number) => Math.min(100, Math.max(0, v))

export class AudioSynth {
  private context?: AudioContext
  private master?: GainNode
  private music?: GainNode
  private effects?: GainNode
  private noise?: AudioBuffer
  private scene: AudioScene = 'silence'
  private volumes: Volumes = { master: 100, music: 20, effects: 40 }
  private muted = false
  private hidden = false
  private active = new Set<Note>()
  private lastCue = new Map<string, number>()
  private pending: QueuedNote[] = []
  private musicPaused = false
  private ducked = false
  private resumePromise?: Promise<void>
  private resumeFromGesture = false
  private listeners = new Set<() => void>()
  private status = false
  private phases: Partial<Record<Exclude<AudioScene, 'silence'>, { phase: number; offset: number }>> = {}
  private fadeInUntil = 0
  private shotSerial = 0
  private timer?: number
  private phase = 0
  private nextBeat = 0
  private factory: typeof createContext
  private scheduler: Scheduler

  constructor(factory = createContext, scheduler = defaultScheduler) {
    this.factory = factory
    this.scheduler = scheduler
  }

  private ready() {
    return this.context?.state === 'running' && !this.muted && !this.hidden && this.volumes.master > 0
  }
  get needsResume() {
    return Boolean(this.context && this.context.state !== 'running' && this.context.state !== 'closed'
      && !this.muted && !this.hidden && this.volumes.master > 0
      && (this.volumes.music > 0 || this.volumes.effects > 0))
  }
  subscribeStatus(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  private publishStatus() {
    const next = this.needsResume
    if (next !== this.status) {
      this.status = next
      for (const listener of this.listeners) listener()
    }
  }
  async unlock(retryGesture = false) {
    try {
      if (!this.context) {
        const c = this.factory()
        if (!c) return
        const master = c.createGain()
        const music = c.createGain()
        const effects = c.createGain()
        const headroom = c.createGain()
        // The compressor has a finite attack. Keep another 6 dB of true
        // output margin even on simultaneous, phase-aligned loud transients.
        headroom.gain.setValueAtTime(0.5, c.currentTime)
        const limiter = c.createDynamicsCompressor()
        limiter.threshold.value = -13
        limiter.knee.value = 18
        limiter.ratio.value = 6
        limiter.attack.value = 0.003
        limiter.release.value = 0.16
        master.connect(limiter).connect(headroom).connect(c.destination)
        music.connect(master)
        effects.connect(master)
        this.context = c
        this.master = master
        this.music = music
        this.effects = effects
        c.onstatechange = () => {
          this.publishStatus()
          this.updateMusic()
        }
        this.updateMix(true)
      }
      await this.resumeIfCreated(true, retryGesture)
    } catch {
      /* Restricted guests and autoplay policy must not interrupt the game. */
    }
  }
  async resumeIfCreated(gesture = false, retryGesture = false) {
    const context = this.context
    if (!context || context.state === 'closed' || this.muted || this.hidden || !this.volumes.master
      || (!this.volumes.music && !this.volumes.effects)) {
      this.publishStatus()
      return
    }
    if (context.state !== 'running') {
      // Some mobile browsers leave a non-gesture resume promise pending until
      // an explicit tap. Publish the prompt before waiting & let a new trusted
      // gesture retry the native resume rather than awaiting that old promise.
      this.publishStatus()
      try {
        if (!this.resumePromise || (gesture && (!this.resumeFromGesture || retryGesture))) {
          this.resumeFromGesture = gesture
          const request = context.resume()
          this.resumePromise = request
          void request.then(() => {
            if (this.resumePromise === request) this.resumePromise = undefined
          }, () => {
            if (this.resumePromise === request) this.resumePromise = undefined
          })
        }
        await this.resumePromise
      } catch {
        // Playback remains locked until the next permitted gesture.
      }
    }
    this.publishStatus()
    this.updateMusic()
  }
  setMusicPaused(paused: boolean) {
    if (this.musicPaused === paused) return
    this.musicPaused = paused
    this.updateMusic()
  }
  setDucked(ducked: boolean) {
    if (this.ducked === ducked) return
    this.ducked = ducked
    this.updateMix()
  }
  private updateMix(immediate = false) {
    const c = this.context
    if (!c || !this.master || !this.music || !this.effects) return
    const fade = (bus: GainNode, value: number) => {
      const p = bus.gain
      p.cancelScheduledValues(c.currentTime)
      if (immediate) p.setValueAtTime(value, c.currentTime)
      else p.setTargetAtTime(value, c.currentTime, bus === this.music ? 0.06 : 0.02)
    }
    fade(this.master, this.muted || this.hidden ? 0 : this.volumes.master / 100)
    fade(this.music, (this.volumes.music / 100) ** 1.3 * (this.ducked ? 0.32 : 1))
    fade(this.effects, (this.volumes.effects / 100) ** 1.3)
  }
  setVolumes(input: Partial<Volumes>) {
    for (const key of ['master', 'music', 'effects'] as const) {
      const next = input[key]
      if (next !== undefined && Number.isFinite(next)) this.volumes[key] = limit(next)
    }
    this.updateMix()
    if (!this.volumes.master) this.stopVoices()
    else if (!this.volumes.effects) this.stopVoices(false)
    this.updateMusic()
    this.publishStatus()
  }
  setMuted(muted: boolean) {
    if (muted === this.muted) return
    this.muted = muted
    this.updateMix(muted)
    if (muted) this.stopVoices()
    this.updateMusic()
    this.publishStatus()
  }
  setHidden(hidden: boolean) {
    if (hidden === this.hidden) return
    this.hidden = hidden
    this.updateMix(hidden)
    if (hidden) this.stopVoices()
    this.updateMusic()
    this.publishStatus()
  }
  setScene(scene: AudioScene) {
    if (this.scene === scene) return
    this.stopTrack(true)
    this.scene = scene
    this.updateMusic()
  }
  private dispose(note: Note) {
    if (!this.active.delete(note)) return
    note.source.disconnect()
    note.gain.disconnect()
    note.filter?.disconnect()
    this.drainPending()
  }
  private cut(note: Note) {
    try {
      note.source.stop()
    } catch {
      /* A completed note may already have stopped. */
    }
    this.dispose(note)
  }
  private stopVoices(music?: boolean) {
    if (music !== true) this.pending.length = 0
    for (const note of this.active) if (music === undefined || music === note.music) this.cut(note)
  }
  private release(note: Note, duration: number) {
    if (note.releasing) return
    const t = this.context!.currentTime
    if (note.start > t || note.end <= t) {
      this.cut(note)
      return
    }
    note.releasing = true
    const param = note.gain.gain
    const end = Math.min(note.end, t + duration)
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(t)
    else {
      const current = Math.max(epsilon, param.value)
      param.cancelScheduledValues(t)
      param.setValueAtTime(current, t)
    }
    param.exponentialRampToValueAtTime(epsilon, end)
    note.end = end
    note.source.stop(end)
  }
  private stopTrack(fade = false) {
    const context = this.context
    if (this.timer !== undefined) {
      this.scheduler.stop(this.timer)
      if (context && this.scene !== 'silence') {
        const track = tracks[this.scene]
        const span = 60 / track.bpm / track.subdivision
        // Roll back a prefetched beat that has not yet sounded; retain elapsed beat position.
        const future = this.nextBeat - span > context.currentTime ? 1 : 0
        this.phases[this.scene] = {
          phase: Math.max(0, this.phase - future),
          offset: Math.max(nowScene, this.nextBeat - future * span - context.currentTime),
        }
      }
    }
    this.timer = undefined
    for (const note of this.active)
      if (note.music) {
        if (fade && this.ready()) this.release(note, transitionSeconds)
        else this.cut(note)
      }
  }
  private updateMusic() {
    if (!this.ready() || !this.volumes.music || this.scene === 'silence' || this.musicPaused) {
      this.stopTrack(this.ready())
      return
    }
    if (this.timer !== undefined) return
    const state = this.phases[this.scene]
    this.phase = state?.phase ?? 0
    this.nextBeat = this.context!.currentTime + (state?.offset ?? nowScene)
    this.fadeInUntil = this.context!.currentTime + transitionSeconds
    this.schedule()
    this.timer = this.scheduler.start(this.schedule)
  }
  private schedule = () => {
    const context = this.context
    if (!context || !this.ready() || this.scene === 'silence' || this.musicPaused) return
    const track = tracks[this.scene]
    const span = 60 / track.bpm / track.subdivision
    if (this.nextBeat < context.currentTime - 0.15) this.nextBeat = context.currentTime + nowScene
    while (this.nextBeat < context.currentTime + 0.12) {
      const step = this.phase++ % track.lead.length
      const bar = Math.floor(step / 8)
      const isMenu = this.scene === 'menu'
      const isBoss = this.scene === 'boss'
      const n = track.lead[step]
      if (n) {
        this.voice(
          part(
            isBoss ? 'square' : 'triangle',
            freq(n),
            freq(n) * (isMenu ? 0.995 : 1),
            span * 1.45,
            isBoss ? 0.1 : 0.16,
          ),
          this.nextBeat,
          true,
        )
        if (isMenu)
          this.voice(part('sine', freq(n + 12), freq(n + 12), span * 0.9, 0.06), this.nextBeat, true)
      }
      if (step % (isMenu ? 4 : 2) === 0) {
        const low = freq(track.bass[bar] + (!isMenu && step % 8 === 6 ? 7 : 0))
        this.voice(
          part(
            isMenu ? 'sine' : 'triangle',
            low,
            low,
            span * (isBoss ? 1.5 : 2.8),
            isMenu ? 0.19 : 0.25,
          ),
          this.nextBeat,
          true,
        )
        if (!isMenu) this.voice(part('sine', 113, 42, 0.13, 0.22), this.nextBeat, true)
      }
      if (step % 8 === 0) {
        for (const tone of track.chords[bar])
          this.voice(
            part(
              'triangle',
              freq(tone),
              freq(tone),
              span * (isMenu ? 7.6 : 5.2),
              isMenu ? 0.075 : 0.048,
            ),
            this.nextBeat,
            true,
          )
        if (isBoss)
          this.voice(
            part('sawtooth', freq(track.bass[bar] - 12), 26, span * 7.0, 0.09),
            this.nextBeat,
            true,
          )
      }
      if (!isMenu && (step % 2 === 1 || isBoss)) {
        this.voice(
          air('highpass', 5200, 2600, step % 4 === 3 ? 0.13 : 0.055, 0.065),
          this.nextBeat,
          true,
        )
        if (step % 8 === 4) this.voice(air('bandpass', 1850, 400, 0.17, 0.11), this.nextBeat, true)
      }
      this.nextBeat += span
    }
  }
  private noiseBuffer(c: AudioContext) {
    if (!this.noise) {
      const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * 1.2), c.sampleRate)
      const d = buffer.getChannelData(0)
      let seed = 0x92be3451
      for (let i = 0; i < d.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        d[i] = seed / 0x80000000 - 1
      }
      this.noise = buffer
    }
    return this.noise
  }
  private drainPending() {
    if (!this.ready() || !this.volumes.effects) {
      this.pending.length = 0
      return
    }
    const now = this.context!.currentTime
    while (this.pending.length && this.active.size < maxVoices) {
      this.pending.sort((a, b) => b.priority - a.priority)
      if (this.active.size >= capFor(this.pending[0].priority)) break
      const next = this.pending.shift()!
      // No stale SFX can be emitted after a browser stall.
      if (now - next.time > 0.12) continue
      this.startVoice(next.voice, Math.max(now, next.time), false, next.priority, next.gain)
    }
  }
  private voice(voice: Osc | Noise, at: number, music: boolean, priority = 0, scale = 1) {
    const time = at + (voice.at ?? 0)
    const cap = capFor(priority)
    if (this.active.size < cap) {
      this.startVoice(voice, time, music, priority, scale)
      return true
    }
    if (priority < 3) return false
    const victim = [...this.active]
      .filter((n) => n.priority < priority && !n.releasing)
      .sort((a, b) => a.priority - b.priority || a.start - b.start)[0]
    if (!victim) return false
    if (this.pending.length >= reservedVoices) {
      const lower = this.pending.findIndex((q) => q.priority < priority)
      if (lower === -1) return false
      this.pending.splice(lower, 1)
    }
    // Keep a fading node in active until onended: this limits actual sources, not bookkeeping.
    this.pending.push({ voice, time, priority, gain: scale })
    this.release(victim, releaseSeconds)
    return true
  }
  private startVoice(voice: Osc | Noise, time: number, music: boolean, priority: number, scale: number) {
    const c = this.context!
    const destination = music ? this.music! : this.effects!
    const end = time + voice.time
    const gain = c.createGain()
    gain.gain.setValueAtTime(epsilon, time)
    gain.gain.exponentialRampToValueAtTime(
      Math.max(epsilon, voice.amp * scale),
      time + Math.min(music && time < this.fadeInUntil ? 0.16 : 0.008, voice.time / 3),
    )
    gain.gain.exponentialRampToValueAtTime(epsilon, end)
    gain.connect(destination)
    let source: AudioScheduledSourceNode
    let filter: BiquadFilterNode | undefined
    if ('wave' in voice) {
      const osc = c.createOscillator()
      osc.type = voice.wave
      osc.frequency.setValueAtTime(voice.from, time)
      osc.frequency.exponentialRampToValueAtTime(voice.to, end)
      osc.connect(gain)
      source = osc
    } else {
      const noise = c.createBufferSource()
      noise.buffer = this.noiseBuffer(c)
      filter = c.createBiquadFilter()
      filter.type = voice.filter
      filter.Q.value = 0.85
      filter.frequency.setValueAtTime(voice.from, time)
      filter.frequency.exponentialRampToValueAtTime(voice.to, end)
      noise.connect(filter).connect(gain)
      source = noise
    }
    const note: Note = { source, gain, filter, end, music, start: time, priority }
    this.active.add(note)
    source.onended = () => this.dispose(note)
    source.start(time)
    source.stop(end)
  }
  play(cue: AudioCue, variant: ShotVoice | AttackFamily | TrapSoundFamily = 'magic', gain = 1) {
    if (!this.ready() || !this.volumes.effects || !Number.isFinite(gain) || gain <= 0) return false
    const t = this.context!.currentTime
    const family =
      cue === 'telegraph' || cue === 'activation' || cue === 'trapWarn' || cue === 'trapActivation'
    const key = family ? cue + ':' + variant : cue
    const minimum =
      cue === 'shot' || cue === 'hit'
        ? 0.045
        : cue === 'kill' || cue === 'coin'
          ? 0.09
          : cue === 'trapWarn' || cue === 'trapActivation'
            ? 0.09
            : cue === 'telegraph' || cue === 'activation'
              ? 0 // individual enemy events must be admitted independently
              : 0.025
    if (t - (this.lastCue.get(key) ?? -Infinity) < minimum) return false
    const recipe =
      cue === 'shot'
        ? (shotSounds[variant as ShotVoice] ?? shotSounds.magic)
        : cue === 'telegraph' || cue === 'activation'
          ? (attackSounds[variant as AttackFamily] ?? attackSounds.burst)[cue === 'telegraph' ? 0 : 1]
          : cue === 'trapWarn' || cue === 'trapActivation'
            ? (trapSounds[variant as TrapSoundFamily] ?? trapSounds.mechanical)[
                cue === 'trapWarn' ? 0 : 1
              ]
            : sounds[cue]
    let admitted = false
    // Vary repeated shots without advancing combat RNG.
    const pitch = cue === 'shot' ? 1 + (((++this.shotSerial * 7) % 17) - 8) * 0.005 : 1
    for (const voice of recipe) {
      const pitched = pitch === 1 ? voice : { ...voice, from: voice.from * pitch, to: voice.to * pitch }
      admitted = this.voice(pitched, t, false, priorityOf(cue), Math.min(1, gain)) || admitted
    }
    if (admitted) this.lastCue.set(key, t)
    return admitted
  }
}

export const audioSynth = new AudioSynth()
