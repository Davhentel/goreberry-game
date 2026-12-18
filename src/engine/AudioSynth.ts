export type AudioScene = 'menu' | 'battle' | 'boss' | 'silence'
export type ShotVoice =
  'blade' | 'blunt' | 'bow' | 'gun' | 'fire' | 'ice' | 'electric' | 'acid' | 'magic'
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
  magic: [
    part('sine', 525, 1047, 0.14, 0.13),
    part('triangle', 720, 1400, 0.18, 0.08, 0.04),
    part('sine', 315, 480, 0.2, 0.09),
  ],
}
const sounds: Record<Exclude<AudioCue, 'shot'>, Recipe> = {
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
    air('lowpass', 280, 100, 0.11, 0.12),
    part('sine', 70, 38, 0.13, 0.22, 0.18),
  ],
}
const tracks = {
  menu: {
    bpm: 112,
    subdivision: 2,
    lead: [
      69, 0, 72, 0, 76, 77, 76, 0, 67, 0, 71, 72, 74, 0, 71, 0, 65, 0, 69, 0, 74, 73, 72, 0, 64, 0, 68,
      0, 71, 76, 74, 0,
    ],
    bass: [45, 43, 41, 40],
    chords: [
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
      0, 71, 70, 66, 63, 0,
    ],
    bass: [40, 38, 36, 39],
    chords: [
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
      77, 76, 75, 74, 73, 71,
    ],
    bass: [36, 35, 37, 35],
    chords: [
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
  private lastCue = new Map<AudioCue, number>()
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
  async unlock() {
    try {
      if (!this.context) {
        const c = this.factory()
        if (!c) return
        const master = c.createGain()
        const music = c.createGain()
        const effects = c.createGain()
        const limiter = c.createDynamicsCompressor()
        limiter.threshold.value = -13
        limiter.knee.value = 18
        limiter.ratio.value = 6
        limiter.attack.value = 0.003
        limiter.release.value = 0.16
        master.connect(limiter).connect(c.destination)
        music.connect(master)
        effects.connect(master)
        this.context = c
        this.master = master
        this.music = music
        this.effects = effects
        c.onstatechange = () => this.updateMusic()
        this.updateMix(true)
      }
      if (this.context.state !== 'running' && this.context.state !== 'closed')
        await this.context.resume()
      this.updateMusic()
    } catch {
      /* Restricted guests and autoplay policy must not interrupt the game. */
    }
  }
  private updateMix(immediate = false) {
    const c = this.context
    if (!c || !this.master || !this.music || !this.effects) return
    const fade = (bus: GainNode, value: number) => {
      const p = bus.gain
      p.cancelScheduledValues(c.currentTime)
      if (immediate) p.setValueAtTime(value, c.currentTime)
      else p.setTargetAtTime(value, c.currentTime, 0.02)
    }
    fade(this.master, this.muted || this.hidden ? 0 : this.volumes.master / 100)
    fade(this.music, (this.volumes.music / 100) ** 1.3)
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
  }
  setMuted(muted: boolean) {
    if (muted === this.muted) return
    this.muted = muted
    this.updateMix(muted)
    if (muted) this.stopVoices()
    this.updateMusic()
  }
  setHidden(hidden: boolean) {
    if (hidden === this.hidden) return
    this.hidden = hidden
    this.updateMix(hidden)
    if (hidden) this.stopVoices()
    this.updateMusic()
  }
  setScene(scene: AudioScene) {
    if (this.scene === scene) return
    this.scene = scene
    this.stopTrack()
    this.phase = 0
    this.updateMusic()
  }
  private dispose(note: Note) {
    if (!this.active.delete(note)) return
    note.source.disconnect()
    note.gain.disconnect()
    note.filter?.disconnect()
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
    for (const note of this.active) if (music === undefined || music === note.music) this.cut(note)
  }
  private stopTrack() {
    if (this.timer !== undefined) this.scheduler.stop(this.timer)
    this.timer = undefined
    this.stopVoices(true)
  }
  private updateMusic() {
    if (!this.ready() || !this.volumes.music || this.scene === 'silence') {
      this.stopTrack()
      return
    }
    if (this.timer !== undefined) return
    this.nextBeat = this.context!.currentTime + nowScene
    this.schedule()
    this.timer = this.scheduler.start(this.schedule)
  }
  private schedule = () => {
    const context = this.context
    if (!context || !this.ready() || this.scene === 'silence') return
    const track = tracks[this.scene]
    const span = 60 / track.bpm / track.subdivision
    if (this.nextBeat < context.currentTime - 0.15) this.nextBeat = context.currentTime + nowScene
    while (this.nextBeat < context.currentTime + 0.12) {
      const step = this.phase++ % 32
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
  private voice(voice: Osc | Noise, at: number, music: boolean) {
    const c = this.context!
    const destination = music ? this.music! : this.effects!
    if (this.active.size >= maxVoices) {
      if (music) return
      const oldest = [...this.active].find((item) => !item.music) ?? this.active.values().next().value
      if (oldest) this.cut(oldest)
    }
    const time = at + (voice.at ?? 0)
    const end = time + voice.time
    const gain = c.createGain()
    gain.gain.setValueAtTime(epsilon, time)
    gain.gain.exponentialRampToValueAtTime(voice.amp, time + Math.min(0.008, voice.time / 3))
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
    const note: Note = { source, gain, filter, end, music }
    this.active.add(note)
    source.onended = () => this.dispose(note)
    source.start(time)
    source.stop(end)
  }
  play(cue: AudioCue, variant: ShotVoice = 'magic') {
    if (!this.ready() || !this.volumes.effects) return false
    const t = this.context!.currentTime
    const minimum =
      cue === 'shot' || cue === 'hit' ? 0.045 : cue === 'kill' || cue === 'coin' ? 0.09 : 0.025
    if (t - (this.lastCue.get(cue) ?? -Infinity) < minimum) return false
    this.lastCue.set(cue, t)
    const recipe = cue === 'shot' ? (shotSounds[variant] ?? shotSounds.magic) : sounds[cue]
    for (const voice of recipe) this.voice(voice, t, false)
    return true
  }
}

export const audioSynth = new AudioSynth()
