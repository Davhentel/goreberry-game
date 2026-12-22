import type { AnimationSystem } from '../graphics/AnimationSystem'
import { ObjectPool } from './ObjectPool.ts'
import { audioSynth, type AttackFamily, type TrapSoundFamily } from './AudioSynth.ts'
import { dist, type Point } from './HeroPowers.ts'
import type { Encounter } from '../data/biomes20.ts'

export type Prop = Point & {
  kind: 'column' | 'crate' | 'wall' | 'barrel' | 'acid' | 'switch'
  r: number
  hp: number
  height: number
  cooldown: number
}
export const traps = [
  'drain',
  'bricks',
  'defib',
  'spores',
  'drill',
  'hands',
  'balloon',
  'blades',
  'acid',
  'oven',
  'ball',
  'current',
  'laser',
  'ice',
  'cart',
  'sand',
  'grid',
  'lava',
  'light',
  'rune',
] as const
export type Danger =
  | (typeof traps)[number]
  | 'muffin'
  | 'guillotine'
  | 'explosion'
  | 'smash'
  | 'saw'
  | 'puddle'
  | 'ray'
  | 'hook'
// All 20 environmental hazards share six recognizable timbres.
export const trapSoundFamilies: Record<(typeof traps)[number], TrapSoundFamily> = {
  drain: 'liquid', bricks: 'mechanical', defib: 'electric', spores: 'organic',
  drill: 'mechanical', hands: 'organic', balloon: 'organic', blades: 'mechanical',
  acid: 'liquid', oven: 'thermal', ball: 'mechanical', current: 'liquid',
  laser: 'electric', ice: 'thermal', cart: 'mechanical', sand: 'liquid',
  grid: 'electric', lava: 'thermal', light: 'arcane', rune: 'arcane',
}
export type HazardAudioSink = (
  cue: 'telegraph' | 'activation' | 'trapWarn' | 'trapActivation',
  family: AttackFamily | TrapSoundFamily,
  gain: number,
) => void

function hazard() {
  return {
    owner: undefined as AnimationSystem | undefined,
    sequence: 0,
    attackSound: undefined as AttackFamily | undefined,
    trapSound: undefined as TrapSoundFamily | undefined,
    sounded: false,
    kind: 'drain' as Danger,
    x: 0,
    y: 0,
    z: 0,
    r: 0,
    vx: 0,
    vy: 0,
    age: 0,
    warn: 0,
    duration: 0,
    pulse: 0,
    length: 0,
    angle: 0,
  }
}
export type Hazard = ReturnType<typeof hazard>
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const falling = (k: Danger) =>
  k === 'ice' || k === 'light' || k === 'muffin' || k === 'guillotine'
export const moving = (k: Danger) => k === 'cart' || k === 'blades' || k === 'ball' || k === 'saw'
export function contains(h: Hazard, p: Point) {
  const x = p.x - h.x,
    y = p.y - h.y
  if (!h.length) return x * x + y * y <= h.r * h.r
  const a = Math.cos(h.angle),
    b = Math.sin(h.angle)
  return (
    Math.hypot(x - a * clamp(x * a + y * b, 0, h.length), y - b * clamp(x * a + y * b, 0, h.length)) <=
    h.r
  )
}
// Layouts use slots along two banks, leaving the central spawn and boss approaches open.
const banks = [
  [22, 30, 78, 70],
  [25, 71, 75, 29],
  [32, 27, 68, 27],
  [19, 47, 81, 47],
  [31, 74, 69, 74],
  [17, 31, 83, 31],
  [17, 70, 83, 70],
  [29, 40, 71, 60],
  [31, 62, 69, 38],
  [15, 50, 85, 50],
]
export class Arena {
  props: Prop[] = []
  hazards = new ObjectPool(128, hazard)
  private clock = 0
  private cycle = 0
  private audioClock = 0
  private warningWindow = -Infinity
  private activationWindow = -Infinity
  private warningCount = 0
  private activationCount = 0
  private listenerX = 0
  private listenerY = 0
  private readonly hazardAudio: HazardAudioSink
  private readonly propAudio: (cue: 'acidBreak' | 'crateBreak' | 'grinderSwitch') => void
  constructor(hazardAudio: HazardAudioSink = (cue, family, gain) => {
    audioSynth.play(cue, family, gain)
  }, propAudio: (cue: 'acidBreak' | 'crateBreak' | 'grinderSwitch') => void = (cue) => { audioSynth.play(cue) }) {
    this.hazardAudio = hazardAudio
    this.propAudio = propAudio
  }
  attackAudio(cue: 'telegraph' | 'activation', family: AttackFamily) {
    this.hazardAudio(cue, family, 1)
  }
  private trapAudio(cue: 'trapWarn' | 'trapActivation', a: Hazard) {
    if (!a.trapSound) return
    const dx = this.listenerX - a.x, dy = this.listenerY - a.y
    const cos = Math.cos(a.angle), sin = Math.sin(a.angle)
    const along = clamp(dx * cos + dy * sin, 0, a.length)
    const distance = Math.max(0, Math.hypot(dx - along * cos, dy - along * sin) - a.r)
    const gain = Math.max(0, 1 - distance / 430) ** 2
    if (gain < 0.035) return
    // Separate bounded budgets: overlapping multi-zone patterns cannot drown out
    // the actual attack telegraphs, and warning never consumes activation budget.
    if (cue === 'trapWarn') {
      if (this.audioClock - this.warningWindow >= 0.12) {
        this.warningWindow = this.audioClock
        this.warningCount = 0
      }
      if (this.warningCount >= 3) return
      this.warningCount++
    } else {
      if (this.audioClock - this.activationWindow >= 0.12) {
        this.activationWindow = this.audioClock
        this.activationCount = 0
      }
      if (this.activationCount >= 3) return
      this.activationCount++
    }
    this.hazardAudio(cue, a.trapSound, gain)
  }
  w = 0
  h = 0
  reset(room: Encounter, w: number, h: number) {
    this.hazards.count = 0
    this.w = w
    this.h = h
    this.props.length = 0
    this.cycle = 0
    this.audioClock = 0
    this.warningWindow = this.activationWindow = -Infinity
    this.warningCount = this.activationCount = 0
    this.listenerX = w / 2
    this.listenerY = h / 2
    this.clock = 1.6
    const k = room.layout
    const put = (kind: Prop['kind'], x: number, y: number, r: number, height: number, hp = 1) => {
      this.props.push({ x: (w * x) / 100, y: (h * y) / 100, kind, r, hp, height, cooldown: 0 })
    }
    const [ax, ay, bx, by] = banks[k]
    put('column', ax, ay, 23, 82, 6)
    put('wall', bx, by, 32, 55, 5)
    const high = ay > 50
    put('crate', Math.max(ax, 24), high ? 31 : 72, 21, 41, 2)
    const rightHigh = by > 50
    put('barrel', 86, rightHigh ? 27 : 74, 17, 45)
    put('barrel', 78, rightHigh ? 27 : 74, 17, 45)
    if (k % 3 > 0) put('barrel', 12, high ? 48 : 52, 17, 45)
    if (k % 3 === 2) put('barrel', 12, high ? 35 : 65, 17, 45)
    put('acid', 59, k % 2 ? 78 : 26, 18, 45)
    put('switch', 44, k % 2 ? 26 : 78, 23, 0)
  }
  resize(w: number, h: number) {
    for (const prop of this.props) {
      prop.x *= w / this.w
      prop.y *= h / this.h
    }
    for (let i = 0; i < this.hazards.count; i++) {
      const a = this.hazards.entries[i]
      const dx = (Math.cos(a.angle) * w) / this.w,
        dy = (Math.sin(a.angle) * h) / this.h
      a.x *= w / this.w
      a.y *= h / this.h
      a.vx *= w / this.w
      a.vy *= h / this.h
      a.angle = Math.atan2(dy, dx)
      a.length *= Math.hypot(dx, dy)
    }
    this.w = w
    this.h = h
  }
  resolve(p: Point, r: number, air = false) {
    if (!air)
      for (const obj of this.props) {
        if (!obj.hp || obj.kind === 'switch') continue
        const dx = p.x - obj.x,
          dy = (p.y - obj.y) * 1.45,
          d = Math.hypot(dx, dy)
        if (d >= r + obj.r) continue
        p.x = obj.x + (d ? dx / d : 1) * (r + obj.r)
        p.y = obj.y + ((d ? dy / d : 0) * (r + obj.r)) / 1.45
      }
    p.x = clamp(p.x, 28 + r, this.w - 28 - r)
    p.y = clamp(p.y, 69 + r, this.h - 33 - r)
  }
  obstacle(p: Point, z: number) {
    for (const o of this.props)
      if (o.hp && o.height > z && (o.x - p.x) ** 2 + ((o.y - p.y) * 1.4) ** 2 < (o.r + 4) ** 2) return o
  }
  add(
    kind: Danger,
    p: Point,
    r: number,
    warn: number,
    duration: number,
    angle = 0,
    length = 0,
    owner?: AnimationSystem,
    attackSound?: AttackFamily,
  ) {
    const h = this.hazards.take()
    if (!h) return
    h.owner = owner
    h.attackSound = attackSound
    h.trapSound = !owner ? trapSoundFamilies[kind as (typeof traps)[number]] : undefined
    h.sounded = false
    h.sequence = owner?.sequence ?? 0
    h.x = p.x
    h.y = p.y
    h.kind = kind
    h.r = r
    h.warn = warn
    h.age = 0
    h.duration = duration
    h.pulse = 0
    h.vx = h.vy = 0
    h.z = falling(kind) ? 240 : 0
    h.angle = angle
    h.length = length
    if (h.trapSound && warn > 0) this.trapAudio('trapWarn', h)
    return h
  }
  break(prop: Prop, blast: (p: Point) => void) {
    if (!prop.hp || --prop.hp) return
    if (prop.kind === 'acid') {
      this.propAudio('acidBreak')
      this.add('puddle', prop, 85, 0, 6)
    } else if (prop.kind === 'crate') this.propAudio('crateBreak')
    if (prop.kind !== 'barrel') return
    this.add('explosion', prop, 139, 0, 0.32)
    blast(prop)
    for (const other of this.props)
      if (other.kind === 'barrel' && other.hp && dist(other, prop) < 139) this.break(other, blast)
  }
  private cross(kind: Danger, p: Point, r: number, warn: number, duration: number, vertical: boolean) {
    const origin = vertical ? { x: p.x, y: 30 } : { x: 20, y: p.y }
    const length = vertical ? this.h - 60 : this.w - 40
    const a = this.add(kind, origin, r, warn, duration, vertical ? Math.PI / 2 : 0, length)
    if (!a || !moving(kind)) return
    a.vx = vertical ? 0 : length / duration
    a.vy = vertical ? length / duration : 0
  }
  environment(room: Encounter, p: Point) {
    this.listenerX = p.x
    this.listenerY = p.y
    const kind = traps[room.world],
      vertical = ++this.cycle % 2 === 0
    switch (kind) {
      case 'cart':
      case 'blades':
      case 'ball':
        this.cross(kind, p, kind === 'cart' ? 34 : 25, 1.05, kind === 'cart' ? 1.25 : 2.6, vertical)
        break
      case 'grid':
      case 'laser':
      case 'current':
        this.cross(kind, p, kind === 'current' ? 47 : 17, 1, 1.35, vertical)
        if (kind === 'grid') this.cross(kind, p, 15, 1, 1.35, !vertical)
        break
      case 'bricks':
      case 'defib':
        for (let i = -1; i <= 1; i++)
          this.add(
            kind,
            { x: p.x + i * 73, y: p.y + (kind === 'defib' ? i * 49 : 0) },
            37,
            1 + Math.abs(i) * 0.2,
            kind === 'bricks' ? 4 : 0.8,
          )
        break
      case 'drain':
      case 'sand':
      case 'spores':
        this.add(kind, p, kind === 'spores' ? 77 : 97, 1, 3)
        break
      case 'ice':
      case 'light':
      case 'drill':
      case 'hands':
        this.add(kind, p, 48, 0.94, kind === 'hands' ? 1.4 : 0.4)
        break
      case 'balloon':
        this.add(kind, p, 78, 1.7, 0.3)
        break
      case 'rune':
        for (let i = 0; i < 5; i++)
          this.add(
            kind,
            {
              x: p.x + 92 * Math.sin((i * Math.PI) / 2) * (i ? 1 : 0),
              y: p.y + 92 * Math.cos((i * Math.PI) / 2) * (i ? 1 : 0),
            },
            42,
            1 + i * 0.13,
            0.5,
          )
        break
      case 'acid':
      case 'lava':
      case 'oven':
        this.add(kind, p, kind === 'oven' ? 85 : 58, 1.2, kind === 'acid' ? 3.5 : 1.55)
        break
    }
  }
  advance(
    dt: number,
    room: Encounter,
    p: Point,
    rapid: boolean,
    hurt: (kind: Danger) => void | boolean,
    friendly: (a: Hazard) => void,
  ) {
    let pace = 1
    this.audioClock += dt
    this.listenerX = p.x
    this.listenerY = p.y
    this.clock -= dt
    if (this.clock <= 0) {
      this.environment(room, p)
      this.clock = (room.chaos ? 2.45 : room.elite ? 2.8 : 4.2) * (rapid ? 0.5 : 1)
    }
    for (const o of this.props)
      if (o.kind === 'switch') {
        o.cooldown -= dt
        if (o.cooldown <= 0 && dist(o, p) < o.r + 9) {
          o.cooldown = 5
          this.propAudio('grinderSwitch')
          for (let j = 1; j <= 5; j++)
            this.cross('saw', { x: 0, y: (j * this.h) / 6 }, 42, 0.18, 1.1, false)
        }
      }
    for (let i = this.hazards.count - 1; i >= 0; i--) {
      const a = this.hazards.entries[i],
        k = a.kind
      // A stunned attacker keeps the warning on the floor. Interrupting
      // the gesture cancels only warnings that have not yet fired.
      if (a.owner) {
        if (a.owner.sequence !== a.sequence) {
          this.hazards.release(i)
          continue
        }
        if (a.owner.held) continue
        // A landing is still tied to the attacker after takeoff.
        if (!a.owner.preparing && a.owner.gesture !== 'leap' && a.owner.gesture !== 'dig')
          a.owner = undefined
      }
      a.age += dt
      if (a.age + 1e-8 >= a.warn) {
        a.owner = undefined
        a.age = Math.max(a.age, a.warn)
      }
      if (falling(k)) a.z = 240 * (1 - Math.min(1, a.age / a.warn) ** 3)
      if (a.age < a.warn) continue
      if (a.age >= a.warn + a.duration) {
        this.hazards.release(i)
        continue
      }
      if (!a.sounded) {
        a.sounded = true
        if (a.attackSound) this.attackAudio('activation', a.attackSound)
        else if (a.trapSound) this.trapAudio('trapActivation', a)
      }
      if (moving(k)) {
        a.length = 0
        a.x += dt * a.vx
        a.y += dt * a.vy
      }
      if (k === 'puddle' || k === 'saw') {
        if ((a.pulse -= dt) <= 0) {
          friendly(a)
          a.pulse = k === 'saw' ? 0.13 : 0.5
        }
        continue
      }
      if (k === 'explosion' && !a.warn) continue // detonated by the player
      if (!contains(a, p)) continue
      if (k === 'drain' || k === 'sand' || k === 'hook') {
        const f = dt * (k === 'hook' ? 6 : 1.5)
        p.x += (a.x - p.x) * f
        p.y += (a.y - p.y) * f
        if (k === 'sand') pace = 0.45
        if (k !== 'hook' && dist(a, p) > 32) continue
      }
      if (k === 'current') {
        p.x += Math.cos(a.angle) * 240 * dt
        p.y += Math.sin(a.angle) * 240 * dt
      }
      if (k === 'hands' || k === 'bricks' || k === 'spores') pace = 0.53
      // A lethal hit can open a modal or end the run. Skip the remaining hazards.
      if (hurt(k) === false) return pace
    }
    return pace
  }
}
