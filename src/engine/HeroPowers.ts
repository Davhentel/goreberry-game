import type { AudioCue } from './AudioSynth.ts'
import { dotState, type DamageKind } from './Phase5Combat.ts'
import type { DamagePart } from './ElementalDamage.ts'
import { AnimationSystem } from '../graphics/AnimationSystem.ts'
import type { stats } from '../store/gameStore'
import type { Flash, Pools, Projectile, Shot } from './ObjectPool'

export type Point = { x: number; y: number }
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function ailments() {
  return {
    ...dotState(),
    burn: 0,
    poison: 0,
    bleeding: 0,
    slow: 0,
    slowFactor: 0,
    stun: 0,
    root: 0,
    fragile: 0,
    curse: 0,
    curseTick: 0,
    damageTick: 0.5,
    stacks: 0,
    remaining: 0,
    tick: 0,
    knockX: 0,
    knockY: 0,
  }
}
export type Target = Point &
  ReturnType<typeof ailments> & {
    hp: number
    max: number
    r: number
    slot: number
    id: number
  }
type Arena = {
  hero: ReturnType<typeof stats>
  player: Point
  foes: readonly Target[]
  pools: Pools
  damage: (
    target: Target,
    amount: number,
    critical: boolean,
    source?: string,
    kind?: DamageKind,
    direct?: boolean,
    parts?: readonly DamagePart[],
  ) => void
  extraPierce?: () => number
  announce: (title: string, cue: AudioCue) => void
  sound?: (cue: AudioCue) => void
  wall: (p: Point) => void
}
const bladeRadius = 132
// Rounding at 60 Hz must not add a frame to an effect or a second to its display.
const epsilon = 1e-8
const countdown = (remaining: number, dt: number) => (remaining <= dt + epsilon ? 0 : remaining - dt)

// Timers use simulation seconds. No clocks advance in a menu or during a draft.
export class HeroPowers {
  shots = 0
  palms = 0
  cast = 0
  evaded = false
  rage = 0
  beast = 0
  whirlwind = 0
  readonly totem = { x: 0, y: 0, ttl: 0, radius: 142 }
  readonly bunnies = Array.from({ length: 3 }, () => ({
    x: 0,
    y: 0,
    cooldown: 0,
    anim: new AnimationSystem(),
  }))
  bunnyCount = 0
  private timer = 0
  private pulse = 0
  private width = 0
  private height = 0
  readonly arena: Arena
  constructor(arena: Arena) {
    this.arena = arena
  }
  resize(w: number, h: number) {
    if (this.width && this.height) {
      for (const p of [this.totem, ...this.bunnies]) {
        p.x *= w / this.width
        p.y *= h / this.height
      }
    }
    this.width = w
    this.height = h
  }
  get armor() {
    return this.arena.hero.armor * (this.beast > 0 ? 1.5 : 1)
  }
  get size() {
    return this.beast > 0 ? 1.4 : 1
  }
  get pace() {
    return 1 + this.rage
  }
  get info() {
    switch (this.arena.hero.power) {
      case 'napalm':
        return (this.shots % 4) + '/4'
      case 'palm':
        return (this.palms % 5) + '/5'
      case 'totem':
        return Math.ceil(8 - this.timer - epsilon) + ' mp'
      case 'rage':
        return '+' + Math.round(this.rage * 100) + '%'
      case 'dodge':
        return this.evaded ? 'Kész · 300%' : 'Kitérés · ' + this.arena.hero.evasion + '%'
      case 'split':
        return (this.shots % 3) + '/3'
      case 'rabbits':
        return this.bunnyCount + '/3'
      case 'beast':
        return this.beast > 0
          ? 'Aktív · ' + Math.ceil(this.beast - epsilon) + ' mp'
          : Math.ceil(10 - this.timer - epsilon) + ' mp'
      case 'plague':
        return '×' + this.arena.foes.reduce((sum, e) => sum + e.stacks, 0)
    }
  }
  private flash(kind: Flash, p: Point, radius: number, duration = 0.42) {
    const f = this.arena.pools.Effects.take()
    if (!f) return
    f.kind = kind
    f.x = p.x
    f.y = p.y
    f.radius = radius
    f.ttl = f.duration = duration
  }
  private activate(cue: AudioCue, title: string = this.arena.hero.skill) {
    // Chain kills can set off several explosions on the same frame.
    if (this.cast === 0) this.arena.announce(title, cue)
    this.cast = 0.32
  }
  private closest(from: Point, exclude?: Target) {
    let best = Infinity,
      chosen: Target | undefined
    for (const e of this.arena.foes) {
      if (e === exclude || e.hp <= 0) continue
      const d = dist(e, from)
      if (d < best) {
        best = d
        chosen = e
      }
    }
    return chosen
  }
  private strike(e: Target, multiplier: number, kind?: DamageKind) {
    this.arena.damage(
      e,
      Math.max(1, Math.round(this.arena.hero.attack * multiplier)),
      false,
      undefined,
      kind,
    )
  }
  private area(p: Point, r: number, multiplier: number, kind?: DamageKind) {
    for (const e of this.arena.foes)
      if (e.hp > 0 && dist(e, p) <= r + e.r) this.strike(e, multiplier, kind)
  }
  private mark(e: Target, count = 1) {
    if (!e.stacks) e.tick = 0.5
    e.stacks = this.arena.hero.power === 'plague' ? e.stacks + count : 1
    e.remaining = this.arena.hero.power === 'plague' ? Infinity : 2.1
  }
  dodge(dashing: boolean) {
    if (
      this.arena.hero.power !== 'dodge' ||
      (!dashing && Math.random() * 100 >= this.arena.hero.evasion)
    )
      return false
    if (!this.evaded) {
      this.flash('dodge', this.arena.player, 67)
      this.activate('ability', 'Kitérés!')
    }
    this.evaded = true
    return true
  }
  launch(p: Point, angle: number, kind: Shot, critical = false) {
    const b = this.arena.pools.PlayerProjectiles.take()
    if (!b) return
    const speed = kind === 'centipede' ? 720 : 580
    b.x = p.x
    b.y = p.y
    b.vx = Math.cos(angle) * speed
    b.vy = Math.sin(angle) * speed
    b.z = 18
    b.vz = kind === 'muffin' ? 95 : 0
    b.ttl = 2.7
    b.crit = critical
    b.kind = kind
    b.sourceKey = b.behavior = ''
    b.setBomb = false
    b.walls = b.ricochets = 0
    b.owner = -1
    b.radius = 7
    b.returning = false
    if (b.visited.size) b.visited.clear()
    b.pierce = kind === 'bone' ? 1 : 0
    b.damage = Math.round(
      this.arena.hero.attack *
        this.pace *
        (kind === 'bleed' ? 3 : critical ? this.arena.hero.critDamage / 100 : 1),
    )
    return b
  }
  fire(angle: number, volley: number, target?: Target) {
    this.shots++
    const power = this.arena.hero.power,
      p = this.arena.player
    let kind: Shot = 'normal'
    if (power === 'napalm' && this.shots % 4 === 0) kind = 'muffin'
    if (power === 'dodge' && this.evaded) {
      kind = 'bleed'
      this.evaded = false
    }
    if (power === 'split' && this.shots % 3 === 0) kind = 'bone'
    if (kind !== 'normal')
      this.activate(kind === 'muffin' ? 'explosion' : kind === 'bone' ? 'bone' : 'ability')
    for (let i = 0; i < volley; i++) {
      const a = angle + (i - (volley - 1) / 2) * 0.095
      const crit = kind === 'bleed' || Math.random() * 100 < this.arena.hero.crit
      this.launch(p, a, kind, crit)
      if (kind === 'bone') {
        const second = this.closest(p, target)
        const side = second ? Math.atan2(second.y - p.y, second.x - p.x) : a + 0.065
        this.launch(p, side, kind, crit)
      }
    }
    if (kind === 'bone') this.flash('split', p, 46)
  }
  impact(b: Projectile, e: Target) {
    // A piercing projectile can overlap one enemy for several frames.
    if (b.ttl <= 0 || e.hp <= 0) return
    if (b.visited.has(e.slot)) return
    b.visited.add(e.slot)
    if (b.kind === 'centipede') {
      this.arena.damage(e, b.damage, false, this.arena.hero.skill, 'poison')
      return
    }
    if (b.pierce > 0) b.pierce--
    else b.ttl = 0
    if (this.arena.hero.power === 'plague') this.mark(e)
    if (b.kind === 'muffin') {
      this.flash('fire', e, 135, 0.62)
      for (const other of this.arena.foes) {
        if (other.hp <= 0 || dist(other, e) > 135 + other.r) continue
        this.mark(other)
        this.arena.damage(other, b.damage, b.crit, this.arena.hero.skill, 'burn', true)
      }
      return
    }
    if (b.kind === 'bleed') {
      this.mark(e)
      this.flash('blood', e, 64)
    }
    if (this.arena.hero.power === 'palm') {
      this.palms++
      if (this.palms % 5 === 0) {
        this.activate('ability')
        this.flash('palm', e, 162, 0.55)
        for (const other of this.arena.foes) {
          if (other.hp <= 0 || dist(other, e) > 162 + other.r) continue
          const a = other === e ? Math.atan2(b.vy, b.vx) : Math.atan2(other.y - e.y, other.x - e.x)
          other.knockX = Math.cos(a) * 1100
          other.knockY = Math.sin(a) * 1100
          this.strike(other, 0.8)
        }
      } else this.flash('chi', e, 34, 0.2)
    }
    if (e.hp > 0) this.arena.damage(e, b.damage, b.crit, undefined, undefined, true)
  }
  // Called once after a lethal hit. Mark all neighbors before applying any
  // splash damage so a chain kill propagates the inherited infection.
  death(e: Target) {
    if (this.arena.hero.power === 'rabbits') {
      this.flash('bones', e, 128, 0.6)
      if (this.bunnyCount < 3) {
        const bunny = this.bunnies[this.bunnyCount++]
        bunny.x = e.x
        bunny.y = e.y
        bunny.cooldown = 0.25
        this.activate('ability', 'Csontváznyúl!')
      }
      this.area(e, 128, 0.85, 'summon')
    } else if (this.arena.hero.power === 'plague' && e.stacks) {
      this.flash('acid', e, 152, 0.6)
      this.activate('ability')
      const next = this.closest(e)
      this.launch(e, next ? Math.atan2(next.y - e.y, next.x - e.x) : 0, 'centipede')
      for (const other of this.arena.foes) {
        if (other.hp > 0 && dist(e, other) <= 152 + other.r) this.mark(other, e.stacks)
      }
      this.area(e, 152, 0.65 * e.stacks, 'poison')
    }
  }
  private knock(e: Target, dt: number) {
    if (!e.knockX && !e.knockY) return
    e.x += e.knockX * dt
    e.y += e.knockY * dt
    const x = Math.max(e.r, Math.min(this.width - e.r, e.x))
    const y = Math.max(e.r, Math.min(this.height - e.r, e.y))
    if (x !== e.x || y !== e.y) {
      e.x = x
      e.y = y
      this.arena.wall(e)
      this.flash('wall', e, 72)
      this.strike(e, 1.5)
      e.knockX = e.knockY = 0
    } else {
      const drag = Math.exp(-4 * dt)
      e.knockX *= drag
      e.knockY *= drag
      if (Math.hypot(e.knockX, e.knockY) < 12) e.knockX = e.knockY = 0
    }
  }
  slowed(e: Point) {
    return this.totem.ttl > 0 && dist(e, this.totem) <= this.totem.radius
  }
  private tickTargets(dt: number) {
    for (const e of this.arena.foes) {
      if (e.hp <= 0) continue
      this.knock(e, dt)
      if (this.slowed(e)) this.mark(e)
      if (!e.stacks || e.hp <= 0) continue
      e.remaining -= dt
      e.tick -= dt
      if (e.remaining <= epsilon) {
        e.stacks = 0
        continue
      }
      if (e.tick <= epsilon) {
        e.tick += 0.5
        const power = this.arena.hero.power
        this.strike(
          e,
          0.25 * e.stacks,
          power === 'plague' || power === 'totem'
            ? 'poison'
            : power === 'napalm'
              ? 'fire'
              : undefined,
        )
      }
    }
  }
  private follow(dt: number) {
    for (let i = 0; i < this.bunnyCount; i++) {
      const bunny = this.bunnies[i],
        target = this.closest(bunny),
        to = target ?? this.arena.player
      const d = dist(to, bunny)
      const x = bunny.x,
        y = bunny.y
      bunny.anim.advance(dt)
      if (target && bunny.cooldown > 0 && bunny.cooldown <= 0.12 && !bunny.anim.active)
        bunny.anim.begin('leap', bunny.cooldown, 0.22, Math.atan2(to.y - y, to.x - x))
      bunny.cooldown = countdown(bunny.cooldown, dt)
      if (d > (target ? target.r + 12 : 40)) {
        const k = Math.min(1, (dt * 275) / d)
        bunny.x += (to.x - bunny.x) * k
        bunny.y += (to.y - bunny.y) * k
      } else if (target && bunny.cooldown <= 0) {
        bunny.cooldown = 0.7
        bunny.anim.special()
        this.flash('bite', target, 32, 0.24)
        this.strike(target, 0.52, 'summon')
      }
      bunny.anim.travel(bunny.x - x, bunny.y - y, dt, 16)
    }
  }
  advance(dt: number, hp: number, max: number) {
    this.cast = countdown(this.cast, dt)
    this.totem.ttl = countdown(this.totem.ttl, dt)
    this.whirlwind = countdown(this.whirlwind, dt)
    this.beast = countdown(this.beast, dt)
    this.timer += dt
    this.pulse = countdown(this.pulse, dt)
    const effects = this.arena.pools.Effects
    for (let i = effects.count - 1; i >= 0; i--)
      if ((effects.entries[i].ttl -= dt) <= 0) effects.release(i)
    switch (this.arena.hero.power) {
      case 'totem': {
        if (this.timer >= 8 - epsilon) {
          const e = this.closest(this.arena.player) ?? this.arena.player
          this.timer = countdown(this.timer, 8)
          this.totem.x = e.x
          this.totem.y = e.y
          this.totem.ttl = 5
          this.flash('summon', e, this.totem.radius)
          this.activate('ability')
        }
        break
      }
      case 'rage':
        this.rage = Math.min(0.8, 1 - hp / max)
        if (this.timer >= 4 - epsilon) {
          this.timer = countdown(this.timer, 4)
          this.whirlwind = 1.5
          this.pulse = 0
          this.activate('guillotine', 'Bárdforgószél!')
        }
        if (this.whirlwind > 0 && this.pulse <= 0) {
          this.pulse = 0.4
          this.flash('axe', this.arena.player, bladeRadius)
          this.area(this.arena.player, bladeRadius, 0.65 * this.pace)
        }
        break
      case 'rabbits':
        this.follow(dt)
        break
      case 'beast':
        if (this.timer >= 10 - epsilon) {
          this.timer = countdown(this.timer, 10)
          this.beast = 4
          this.pulse = 0
          this.flash('quake', this.arena.player, 220, 0.75)
          this.area(this.arena.player, 220, 1.5)
          this.activate('ability', 'Bestia!')
        }
        if (this.beast > 0 && this.pulse <= 0) {
          this.pulse = 0.6
          this.flash('claw', this.arena.player, 130)
          this.area(this.arena.player, 130, 1)
        }
        break
    }
    this.tickTargets(dt)
  }
}
