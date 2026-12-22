import { dist, type HeroPowers, type Point, type Target } from './HeroPowers.ts'
import { totalDamageParts, type DamagePart } from './ElementalDamage.ts'
import { applySlow, applyStun } from './StatusEffects.ts'
import { ObjectPool } from './ObjectPool.ts'
import type { Projectile, Shape, SkillEffect, Satellite } from './ObjectPool'
import type { Ability, SkillSystem } from './SkillSystem'

const tau = Math.PI * 2
const angle = (from: Point, to: Point) => Math.atan2(to.y - from.y, to.x - from.x)
const factor = (percent: number) => 1 + percent / 100
// Orbital radius and angular speed. Negative speeds turn the other way.
const paths = {
  axes: [84, 3],
  fireballs: [108, -3],
  icicles: [135, 2.6],
  orbs: [160, -2.6],
  guard: [68, 3.5],
  mirror: [65, 0.75],
  wing: [94, -1],
  arsenal: [182, 1.75],
  clones: [130, 2],
  undead: [64, 1],
  crown: [120, -5],
  solar: [172, 3],
  deathStar: [86, 1],
  drones: [110, -2],
  sect: [78, 1],
} as const
export type OrbitKey = keyof typeof paths
const orbitTypes = Object.keys(paths) as OrbitKey[]
const homing = new Set(['eyes', 'cookie', 'spider'])
const bouncing = new Set(['boomerang', 'mill'])
type Health = { hp: number; max: number }
type Arena = HeroPowers['arena']

// Combat works in simulation seconds. Only the Room owns kills, rewards and the journal.
export class SkillCombat {
  readonly skills: SkillSystem
  readonly v: SkillSystem['power']
  readonly powers: HeroPowers
  readonly arena: Arena
  readonly p: Point
  readonly hud: Health
  readonly base: Arena['hero']
  readonly timers: Partial<Record<Ability, number>> = {}
  private history = Array.from({ length: 120 }, () => ({ x: 0, y: 0, hp: 0 }))
  private historyIndex = 0
  private visited = new Set<number>()
  private leech = 0
  private army = 0
  private running = 0
  private time = 0
  // At most one base volley per simulation step. Three follow-ups take
  // 225 ms; even the room's 0.45× slow-motion step needs only 30 slots.
  // Keep the volley angle and its own deadline in preallocated storage.
  private readonly bursts = new ObjectPool(32, () => ({ angle: 0, left: 0, due: 0 }))
  private bulletTime = 0
  private rainbowActive = false
  private width = 1
  private height = 1
  shields = 0
  freeze = 0
  glitch = 0
  invincible = 0
  divine = 0

  private readonly onHeal?: (before: number) => void
  private readonly onDeflect?: () => void
  constructor(skills: SkillSystem, powers: HeroPowers, hud: Health, onHeal?: (before: number) => void, onDeflect?: () => void) {
    this.skills = skills
    this.v = skills.power
    this.powers = powers
    this.arena = powers.arena
    this.p = this.arena.player
    this.hud = hud
    this.onHeal = onHeal
    this.onDeflect = onDeflect
    this.base = { ...this.arena.hero }
    this.sync()
  }
  resize(w: number, h: number) {
    for (const sample of this.history) {
      sample.x *= w / this.width
      sample.y *= h / this.height
    }
    this.width = w
    this.height = h
  }
  sync() {
    const {
      v,
      base,
      hud,
      arena: { hero },
    } = this
    hero.attack = base.attack + v.edge + v.student * this.skills.total
    hero.speed = base.speed * factor(v.coffee)
    hero.rate = base.rate * factor(v.haste)
    hero.crit = base.crit + v.aim
    hero.critDamage = base.critDamage + v.crit
    const max = Math.max(1, Math.round((base.hp + v.heart) * (1 - v.deal / 300) * this.skills.hpFactor))
    hud.hp = Math.min(max, hud.hp + Math.max(0, max - hud.max))
    hud.max = max
    this.refreshSatellites()
  }
  startWave() {
    this.cancelBurst()
    this.rainbowActive = false
    this.shields = this.shieldCap
    this.arena.pools.SkillEffects.count = 0
  }
  cancelBurst() {
    this.bursts.count = 0
  }
  get shieldCap() {
    return this.v.bubble + this.v.bunker * 3
  }
  get size() {
    return this.powers.size * (1 - this.v.tiny / 100)
  }
  get berserk() {
    return this.hud.hp < this.hud.max / 2 ? this.v.pulse : 0
  }
  get cooldown() {
    return 0.48 / (this.arena.hero.rate * this.powers.pace * factor(this.berserk))
  }
  get enemySpeed() {
    return this.freeze > 0 ? 0 : 1
  }
  get projectileSpeed() {
    return this.enemySpeed * (this.bulletTime > 0 ? 1 - this.v.bulletTime / 100 : 1)
  }
  get lootMultiplier() {
    return factor(this.v.hunger + this.v.deal)
  }
  get protected() {
    return this.invincible > 0 || this.divine > 0
  }
  private heal(hp: number) {
    const before = this.hud.hp
    this.leech += hp
    const n = Math.floor(this.leech)
    this.leech -= n
    this.hud.hp = Math.min(this.hud.max, this.hud.hp + n)
    if (this.hud.hp > before) this.onHeal?.(before)
  }
  amplify(e: Target, amount: number) {
    const v = this.v
    const bonus =
      v.deal +
      this.berserk +
      (this.running > 0 ? v.runner : 0) +
      ((e.id >= 32 && e.id < 52) || e.id >= 84 ? v.boss : 0) +
      (e.hp === e.max ? v.firstBlood : 0) +
      (e.hp > e.max / 2 ? v.breaker : 0) +
      (e.fragile > 0 ? v.fracture : 0)
    return Math.max(1, Math.round(amount * factor(bonus) * (this.divine > 0 ? 2 : 1)))
  }
  drain(damage: number, crit: boolean) {
    this.heal((damage * (this.v.bite + (crit ? this.v.lord : 0))) / 100)
  }
  private closest(from: Point, except?: Target, excluded?: Set<number>, range = Infinity) {
    let target: Target | undefined
    for (const e of this.arena.foes) {
      if (e.hp <= 0 || e === except || excluded?.has(e.slot)) continue
      const d = dist(e, from)
      if (d < range) {
        range = d
        target = e
      }
    }
    return target
  }
  private strike(e: Target, percent: number, source: Ability) {
    if (e.hp > 0 && percent > 0)
      this.arena.damage(
        e,
        Math.max(1, Math.round((this.arena.hero.attack * percent) / 100)),
        false,
        source,
      )
  }
  private area(p: Point, r: number, percent: number, source: Ability) {
    for (const e of this.arena.foes)
      if (e.hp > 0 && dist(e, p) <= r + e.r) this.strike(e, percent, source)
  }
  private fx(
    source: Ability,
    p: Point,
    radius: number,
    shape: Shape = 'ring',
    duration = 0.38,
    strength = 0,
    to?: Point,
  ) {
    const f = this.arena.pools.SkillEffects.take()
    if (!f) return
    f.x = p.x
    f.y = p.y
    f.radius = radius
    f.source = source
    f.shape = shape
    f.z = shape === 'fall' ? 190 : 0
    f.vx = to ? to.x - p.x : 0
    f.vy = to ? to.y - p.y : 0
    f.ttl = f.duration = duration
    f.strength = strength
    f.pulse = 0
    return f
  }
  private blast(source: Ability, p: Point, radius: number, percent: number) {
    this.fx(source, p, radius)
    this.area(p, radius, percent, source)
  }
  private link(source: Ability, from: Point, to: Target, percent: number) {
    this.fx(source, from, 6, 'beam', 0.22, 0, to)
    this.strike(to, percent, source)
  }
  private chain(from: Target, count: number, percent: number, source: Ability) {
    this.visited.clear()
    this.visited.add(from.slot)
    for (let i = 0; i < count; i++) {
      const to = this.closest(from, from, this.visited, source === 'static' ? 200 : 500)
      if (!to) break
      this.visited.add(to.slot)
      if (i === 0) this.arena.sound?.('lightning')
      this.link(source, from, to, percent)
      from = to
    }
  }
  private ray(source: Ability, a: number, percent: number, radius: number) {
    const len = Math.hypot(this.width, this.height)
    const x = Math.cos(a),
      y = Math.sin(a)
    const f = this.fx(source, this.p, radius, 'beam', source === 'rainbow' ? 0.15 : 0.32)
    if (f) {
      f.vx = len * x
      f.vy = len * y
    }
    for (const e of this.arena.foes) {
      const dx = e.x - this.p.x,
        dy = e.y - this.p.y
      if (dx * x + dy * y >= 0 && Math.abs(dx * y - dy * x) < e.r + radius)
        this.strike(e, percent, source)
    }
  }
  private shot(source: Ability, p: Point, a: number, percent: number, speed = 480, behavior = source) {
    const b = this.powers.launch(p, a, 'normal')
    if (!b) return
    // The effect's movement/impact may be inherited, but its damage belongs to its own card.
    b.sourceKey = source
    b.behavior = behavior
    b.damage = Math.round((b.damage * percent) / 100)
    b.vx = speed * Math.cos(a)
    b.vy = speed * Math.sin(a)
    if (behavior === 'saw' || behavior === 'arsenal' || bouncing.has(behavior)) {
      b.pierce = Infinity
      b.radius = 16
    }
    if (behavior === 'tesla') b.ricochets = 5
    return b
  }
  private circle(source: Ability, p: Point, n: number, percent: number, offset = this.time) {
    for (let i = 0; i < n; i++) this.shot(source, p, offset + (tau * i) / n, percent)
  }
  private moveToward(b: Projectile, to: Point, speed: number) {
    const a = angle(b, to)
    b.vx = Math.cos(a) * speed
    b.vy = Math.sin(a) * speed
  }
  private configure(b: Projectile, forward: boolean) {
    const v = this.v
    b.vx *= factor(v.range)
    b.vy *= factor(v.range)
    b.radius *= factor(v.caliber)
    b.pierce += v.pierce + (this.arena.extraPierce?.() ?? 0)
    b.walls = v.pinball ? Infinity : v.wall
    b.ricochets = v.pinball ? Infinity : v.bounce
    if (forward && v.sniper) b.pierce = Infinity
    b.damage = Math.round(
      b.damage * factor((forward ? v.sniper : 0) + (this.powers.shots % 6 === 0 ? v.reload : 0)),
    )
  }
  fire(a: number, nearest: Target) {
    const {
      p,
      v,
      arena: { pools, hero },
    } = this
    const shots = pools.PlayerProjectiles
    const start = shots.count
    this.powers.fire(a, 1 + v.double, nearest)
    const baseFired = shots.count > start
    for (let i = start; i < shots.count; i++) this.configure(shots.entries[i], true)
    const extra = (direction: number) => {
      const b = this.powers.launch(p, direction, 'normal', Math.random() * 100 < hero.crit)
      if (b) this.configure(b, false)
    }
    for (let i = 0; i < v.diagonal; i++) {
      extra(a + 0.52 + i * 0.13)
      extra(a - 0.52 - i * 0.13)
    }
    for (let i = 0; i < v.side; i++) {
      extra(a + Math.PI / 2 + i * 0.12)
      extra(a - Math.PI / 2 - i * 0.12)
    }
    for (let i = 0; i < v.back; i++) extra(a + Math.PI + (i - (v.back - 1) / 2) * 0.16)
    for (let i = 0; i < v.eyes; i++) this.shot('eyes', p, a + (i - (v.eyes - 1) / 2) * 0.5, 55, 365)
    if (this.powers.shots % 3 === 0)
      for (let i = 0; i < v.saw; i++) this.shot('saw', p, a + (i - (v.saw - 1) / 2) * 0.2, 110)
    if (v.tesla) for (const d of [-0.12, 0.12]) this.shot('tesla', p, a + d, 90)
    if (v.burst && baseFired) {
      const burst = this.bursts.take()
      if (burst) {
        burst.angle = a
        burst.left = v.burst
        burst.due = this.time + 0.075
      }
    }
    const sats = pools.Satellites
    for (let i = 0; i < sats.count; i++) {
      const s = sats.entries[i]
      if (s.source !== 'mirror') continue
      s.anim.begin('shoot', 0, 0.23, a)
      if (v.mirror) this.shot('mirror', s, angle(s, nearest), 65)
      if (v.salvo) for (let j = -1; j <= 1; j++) this.shot('salvo', s, angle(s, nearest) + j * 0.16, 95)
    }
  }
  beforeMove(b: Projectile) {
    if (homing.has(b.behavior)) {
      const target = this.closest(b)
      if (target) this.moveToward(b, target, Math.hypot(b.vx, b.vy))
    }
    if (bouncing.has(b.behavior)) {
      if (
        !b.returning &&
        (b.ttl < 2.1 || b.x < 10 || b.x > this.width - 10 || b.y < 10 || b.y > this.height - 10)
      ) {
        b.returning = true
        b.visited.clear()
      }
      if (b.returning) {
        if (dist(this.p, b) < 16) {
          b.ttl = 0
          return
        }
        this.moveToward(b, this.p, 660)
      }
    }
  }
  wall(b: Projectile) {
    const x = b.x < 0 || b.x > this.width,
      y = b.y < 0 || b.y > this.height
    if (!x && !y) return
    if (b.walls <= 0) {
      b.ttl = 0
      return
    }
    if (x) b.vx *= -1
    if (y) b.vy *= -1
    b.x = Math.min(this.width, Math.max(0, b.x))
    b.y = Math.min(this.height, Math.max(0, b.y))
    b.walls--
    b.visited.clear()
    this.fx(this.v.pinball ? 'pinball' : 'wall', b, 25)
    return true
  }
  impact(b: Projectile, e: Target) {
    if (b.ttl <= 0 || e.hp <= 0 || b.visited.has(e.slot)) return
    const v = this.v
    if (b.kind === 'centipede') {
      this.powers.impact(b, e)
      return
    }
    const ttl = b.ttl
    if (!b.sourceKey) {
      const damage = b.damage
      b.damage += Math.round((v.giant * e.max) / 100)
      this.powers.impact(b, e)
      b.damage = damage
      this.onShotHit(b, e)
    } else {
      b.visited.add(e.slot)
      if (b.pierce > 0) b.pierce--
      else b.ttl = 0
      this.arena.damage(e, b.damage, false, b.sourceKey)
      if (b.behavior === 'cookie' || b.behavior === 'spider') this.blast(b.sourceKey, e, 110, 125)
      if (b.behavior === 'tesla') this.chain(e, 3, 80, b.sourceKey)
    }
    if (b.ricochets > 0) {
      const next = this.closest(e, e, b.visited) ?? (v.pinball ? this.closest(e, e) : undefined)
      if (next) {
        if (b.visited.has(next.slot)) {
          b.visited.clear()
          b.visited.add(e.slot)
        }
        b.ricochets--
        this.moveToward(b, next, Math.hypot(b.vx, b.vy))
        b.ttl = ttl
        this.fx(v.pinball ? 'pinball' : 'bounce', e, 28)
      } else if (v.pinball && !b.sourceKey) b.ttl = ttl
    }
  }
  private onShotHit(b: Projectile, e: Target) {
    const v = this.v
    if (e.hp > 0) {
      if (v.spark || v.fusion) e.burn = 2.05
      if (v.gas) e.poison = 3.05
      if (v.bleed) e.bleeding = 3.05
      if (v.ice || v.fusion) applySlow(e, Math.max(v.ice, v.fusion ? 20 : 0), 2)
      if (v.shock && Math.random() * 100 < v.shock) {
        applyStun(e, 0.5)
        this.fx('shock', e, 40)
      }
      if (v.push) {
        const a = Math.atan2(b.vy, b.vx)
        e.knockX += Math.cos(a) * v.push
        e.knockY += Math.sin(a) * v.push
      }
      if (v.fracture) e.fragile = 3
      if (v.curse) e.curse = 4
      if (v.swamp) e.poison = 3.05
      if (v.shatter) {
        if (e.slow > 0 || e.stun > 0 || this.freeze > 0) this.blast('shatter', e, 94, v.shatter)
        else applySlow(e, 25, 1.5)
      }
      if (e.hp > 0 && e.hp / e.max < Math.max(v.execute / 100, v.scaffold / 3)) {
        this.fx('execute', e, 54)
        this.arena.damage(e, e.hp, false, v.scaffold ? 'scaffold' : 'execute')
      }
    }
    if (v.swamp) this.fx('swamp', e, 165, 'field', 3, 65)
    if (v.static) this.chain(e, 1, v.static * factor(v.fusion), 'static')
    if (v.lightning) this.chain(e, v.lightning, 60 * factor(v.fusion), 'lightning')
    if (v.splash) this.blast('splash', e, 70, v.splash)
    if (b.crit && v.critBurst) this.blast('critBurst', e, 115, v.critBurst)
    if (b.crit && v.lord) this.circle('lord', e, 5, 50)
    if (v.prism) this.circle('prism', e, v.prism, 55)
  }
  death(e: Target, healOnKill = true) {
    const v = this.v
    if (healOnKill && v.snack) this.heal(v.snack)
    if (v.shards) this.circle('shards', e, v.shards, 50)
    if (v.puddle) this.fx('puddle', e, 105, 'field', 3, v.puddle)
    if (v.fountain || v.dracula) {
      this.blast('fountain', e, 130, 80)
      if (healOnKill) this.heal(v.fountain)
      if (v.dracula)
        for (const other of this.arena.foes)
          if (other.hp > 0 && dist(other, e) < 260) {
            const previousHP = other.hp
            this.link('dracula', e, other, 125)
            if (healOnKill || other.hp < previousHP) this.heal(7)
          }
    }
    if (this.army < v.undead) {
      this.army++
      this.refreshSatellites()
    }
    if (v.finale) this.blast('finale', e, 205, v.finale)
  }
  dash(dx: number, dy: number) {
    const {
      v,
      p,
      arena: { pools },
    } = this
    if (v.ghost) {
      let left = v.ghost
      const bad = pools.EnemyProjectiles
      for (let i = bad.count - 1; i >= 0 && left > 0; i--) {
        const b = bad.entries[i]
        if (dist(p, b) > 225) continue
        this.fx('ghost', b, 32)
        bad.release(i)
        left--
      }
      if (left < v.ghost) this.onDeflect?.()
    }
    if (v.trap)
      for (let i = 0; i < 5; i++) {
        const f = this.fx('trap', p, 32, 'field', 4, v.trap)
        if (f) {
          f.x += i * dx * 32
          f.y += i * dy * 32
        }
      }
    if (v.bulletTime) {
      this.bulletTime = 2
      this.fx('bulletTime', p, 145)
    }
  }
  intercept(b: Projectile) {
    const sats = this.arena.pools.Satellites
    if (this.glitch > 0) {
      const enemy = this.closest(b)
      this.shot('glitch', b, enemy ? angle(b, enemy) : Math.atan2(-b.vy, -b.vx), 130)
      return true
    }
    if (this.v.bunker && dist(b, this.p) < 82) {
      this.fx('bunker', b, 26)
      return true
    }
    if (this.v.guard)
      for (let i = 0; i < sats.count; i++) {
        const s = sats.entries[i]
        if (s.source === 'guard' && dist(b, s) < 29) {
          this.fx('guard', s, 40)
          return true
        }
      }
    return false
  }
  block() {
    if (this.protected) return true
    if (!this.shields) return false
    this.shields--
    this.fx('bubble', this.p, 75)
    return true
  }
  retaliate(attacker?: Target) {
    const v = this.v
    if (v.thorns && attacker) this.link('thorns', this.p, attacker, v.thorns)
    if (v.revenge) this.blast('revenge', this.p, 174, v.revenge)
  }
  revive() {
    const { v, p, hud, skills } = this
    if (skills.rewindsUsed < v.rewind) {
      skills.rewindsUsed++
      const past = this.history[this.historyIndex]
      if (past.hp > 0) {
        p.x = past.x
        p.y = past.y
      }
      hud.hp = Math.min(hud.max, past.hp || hud.max)
      this.fx('rewind', p, 230, 'ring', 0.8)
      this.arena.announce('Idő visszapörgetve!', 'revive')
    } else if (v.immortal && !skills.immortalUsed) {
      skills.immortalUsed = true
      hud.hp = Math.ceil((hud.max * v.immortal) / 100)
      this.fx('immortal', p, 175, 'ring', 0.8)
      this.arena.announce('Halhatatlan düh!', 'revive')
    } else return false
    this.invincible = 2
    return true
  }
  private status(e: Target, dt: number) {
    e.fragile -= dt
    e.root -= dt
    e.stun -= dt
    e.slow -= dt
    e.burn -= dt
    e.bleeding -= dt
    e.poison -= dt
    e.curse -= dt
    e.curseTick -= dt
    if (e.curse > 0 && e.curseTick <= 0) {
      e.curseTick = 1
      applyStun(e, this.v.sect ? 0.5 : this.v.curse / 10)
      this.fx('curse', e, 32)
    }
    e.damageTick -= dt
    if (e.damageTick > 0) return
    e.damageTick += 0.5
    const v = this.v
    const burn = e.burn > 0 ? Math.max(v.spark, v.fusion ? 20 : 0, v.fireballs ? 24 : 0) : 0
    const poison = e.poison > 0 ? Math.max(v.gas, v.swamp ? 40 : 0) : 0
    const bleed = e.bleeding > 0 ? Math.max(v.bleed, v.crown ? 60 : 0) : 0
    if (!burn && !poison && !bleed) return
    const parts: DamagePart[] = []
    const attack = this.arena.hero.attack / 100
    if (burn)
      parts.push({
        source: v.spark === burn ? 'spark' : v.fireballs && burn === 24 ? 'fireballs' : 'fusion',
        kind: 'fire',
        amount: burn * factor(v.fusion) * attack,
      })
    if (poison)
      parts.push({
        source: v.gas === poison ? 'gas' : 'swamp',
        kind: 'poison',
        amount: poison * factor(v.fusion) * attack,
      })
    if (bleed)
      parts.push({
        source: v.bleed === bleed ? 'bleed' : 'crown',
        kind: 'bleed',
        amount: bleed * attack,
      })
    // Keep this a single health transaction even when all three effects tick.
    // The individual kinds, weights and accounting keys travel with the hit.
    this.arena.damage(e, Math.max(1, Math.round(totalDamageParts(parts))), false, undefined, undefined, false, parts)
  }
  private refreshSatellites() {
    const {
      v,
      arena: { pools },
    } = this
    const sats = pools.Satellites
    sats.count = 0
    const special: Partial<Record<Ability, number>> = {
      mirror: v.mirror || (v.salvo ? 3 : 0),
      crown: v.crown * 8,
      solar: v.solar * 6,
      deathStar: v.deathStar * 3,
      drones: v.drones * 3,
      undead: this.army,
      sect: v.sect * 4,
    }
    for (const key of orbitTypes) {
      const count = special[key] ?? v[key]
      for (let i = 0; i < count; i++) {
        const s = sats.take()
        if (!s) return
        s.anim.cancel()
        s.source = key
        s.angle = (tau * i) / count
        s.timer = 0.04 * i
        s.x = this.p.x
        s.y = this.p.y
      }
    }
  }
  private satellite(s: Satellite, dt: number) {
    const { p, v } = this
    const key = s.source,
      x = s.x,
      y = s.y
    const target = this.closest(s)
    const melee = key === 'undead' || key === 'sect'
    if (melee && target) {
      const d = dist(s, target)
      if (d > target.r + 14) {
        const k = Math.min(1, (dt * 285) / d)
        s.x += (target.x - s.x) * k
        s.y += (target.y - s.y) * k
      }
    } else {
      const center = key === 'clones' && target ? target : p
      const [r, speed] = paths[key]
      const a = s.angle + this.time * speed
      s.x = center.x + r * Math.cos(a)
      s.y = center.y + r * Math.sin(a)
    }
    if (melee || key === 'clones' || key === 'mirror' || key === 'wing' || key === 'drones') {
      s.anim.advance(dt)
      s.anim.travel(s.x - x, s.y - y, dt, 18)
      if (target) {
        s.anim.facing = target.x < x ? -1 : 1
        if (key !== 'mirror' && s.timer > 0 && s.timer <= 0.11 && !s.anim.active)
          s.anim.begin('shoot', s.timer, 0.21, angle(s, target))
      }
    }
    s.timer -= dt
    if (s.timer > 0 || !target) return
    if (key === 'guard' || key === 'mirror') return
    if (key === 'deathStar') {
      this.link(key, s, target, 70)
      s.timer = 0.26
      return
    }
    if (key === 'solar') {
      this.blast(key, s, 98, 140)
      s.timer = 0.85
      return
    }
    if (key === 'wing' || key === 'clones' || key === 'arsenal' || key === 'drones') {
      this.shot(key, s, angle(s, target), key === 'wing' ? 55 : 85, 480, key === 'drones' ? 'spider' : key)
      s.timer = key === 'drones' ? 1.45 : key === 'wing' ? 0.7 : 0.45
      return
    }
    if (dist(target, s) > target.r + 22) return
    s.timer = melee ? 0.6 : 0.24
    if (key === 'orbs') this.chain(target, 2, 55, 'orbs')
    if (key === 'fireballs') target.burn = 2.05
    if (key === 'icicles') applyStun(target, 0.65)
    if (key === 'crown') target.bleeding = 3.05
    if (key === 'sect') {
      s.anim.special()
      for (const e of this.arena.foes) if (dist(s, e) < 120) e.curse = 4
      this.blast(key, s, 110, 105)
    } else {
      this.fx(key, s, 40)
      this.strike(
        target,
        key === 'axes' ? 110 : melee ? 75 : key === 'crown' ? 145 : 80 * factor(v.fusion),
        key,
      )
    }
  }
  private fall(source: Ability, count: number, radius: number, percent: number) {
    const foes = this.arena.foes
    for (let i = 0; i < count && foes.length; i++) {
      const e = foes[(i + Math.floor(this.time)) % foes.length]
      const target = e.hp > 0 ? e : this.closest(this.p)
      if (target) this.fx(source, target, radius, 'fall', 0.32 + i * 0.08, percent)
    }
  }
  private field(f: SkillEffect, dt: number) {
    const { v } = this
    f.pulse -= dt
    const hit = f.pulse <= 0
    if (hit) f.pulse += 0.5
    if (f.source === 'tornado') {
      f.x += f.vx * dt
      f.y += f.vy * dt
      if (f.x < 0 || f.x > this.width) f.vx *= -1
      if (f.y < 0 || f.y > this.height) f.vy *= -1
    }
    if (f.source === 'vortex') {
      f.x = this.p.x
      f.y = this.p.y
    }
    const pulls =
      f.source === 'hole' || f.source === 'grinder' || f.source === 'tornado' || f.source === 'vortex'
    const r = f.source === 'swamp' ? f.radius * Math.min(1, 0.3 + f.duration - f.ttl) : f.radius
    for (const e of this.arena.foes) {
      const d = dist(f, e)
      if (e.hp <= 0 || d > r + e.r) continue
      if (pulls) {
        const n = Math.min(1, (dt * 225) / Math.max(1, d))
        e.x += (f.x - e.x) * n
        e.y += (f.y - e.y) * n
      }
      if (f.source === 'frost') applySlow(e, v.frost, 0.5)
      if (f.source === 'swamp') e.poison = 3.05
      if (hit) {
        if (f.source === 'vortex') this.heal(2)
        if (f.source) this.strike(e, f.strength, f.source)
      }
    }
  }
  private effects(dt: number) {
    const pool = this.arena.pools.SkillEffects
    for (let i = pool.count - 1; i >= 0; i--) {
      const f = pool.entries[i]
      f.ttl -= dt
      if (f.shape === 'fall') f.z = 190 * Math.max(0, Math.min(1, f.ttl / f.duration))
      if (f.shape === 'field') this.field(f, dt)
      if (f.ttl > 0) continue
      if (f.shape === 'fall' && f.source) {
        if (f.source === 'meteor' || f.source === 'supernova') this.arena.sound?.('meteor')
        else if (f.source === 'nuke') this.arena.sound?.('nuke')
        if (f.source === 'rain')
          for (const e of this.arena.foes) {
            if (e.hp > 0 && dist(e, f) < f.radius + e.r && e.hp <= e.max / 4)
              this.arena.damage(e, e.hp, false, 'rain')
          }
        this.blast(f.source, f, f.radius, f.strength)
      }
      pool.release(i)
    }
  }
  private ready(key: Ability, period: number, dt: number) {
    if (!this.v[key]) return false
    const remaining = (this.timers[key] ?? 0) - dt
    this.timers[key] = remaining <= 0 ? remaining + period : remaining
    return remaining <= 0
  }
  private periodic(dt: number, target: Target, moving: boolean, firing: boolean) {
    const {
      v,
      p,
      arena: { foes },
    } = this
    if (this.ready('freeze', 6, dt)) {
      this.freeze = v.freeze
      this.arena.sound?.('timeFreeze')
      this.fx('freeze', p, 410, 'ring', 0.85)
    }
    if (this.ready('god', 6, dt)) this.divine = v.god
    if (this.ready('glitch', 4, dt)) {
      this.glitch = v.glitch
      this.arena.sound?.('glitch')
      for (const e of foes) applyStun(e, v.glitch)
      this.fx('glitch', p, 500, 'ring', 0.7)
    }
    if (this.ready('morgue', 2, dt))
      for (const e of foes) {
        if (e.hp <= 0) continue
        applyStun(e, 1)
        this.blast('morgue', e, 85, 155)
      }
    if (this.ready('spider', 3, dt)) this.circle('spider', p, v.spider, 55)
    if (moving && this.ready('feet', 0.25, dt)) this.fx('feet', p, 42, 'field', 1.8, v.feet)
    if (this.ready('frost', 0.85, dt)) this.fx('frost', p, 100, 'field', 1.8)
    if (this.ready('meteor', 3, dt)) this.fall('meteor', v.meteor, 104, 180)
    if (this.ready('hole', 4, dt) && this.fx('hole', target, 186, 'field', 2.8, v.hole))
      this.arena.sound?.('blackHole')
    if (this.ready('supernova', 4, dt)) {
      if (!v.hole && this.fx('hole', target, 186, 'field', 2.8, 100))
        this.arena.sound?.('blackHole')
      for (let i = 0; i < 3; i++) this.fx('supernova', target, 172, 'fall', 0.7 + i * 0.48, 245)
    }
    if (this.ready('boomerang', 2, dt))
      for (let i = 0; i < v.boomerang; i++)
        this.shot('boomerang', p, angle(p, target) + 0.24 * (i - (v.boomerang - 1) / 2), 120, 380)
    if (this.ready('nova', 2, dt)) this.blast('nova', p, 205, v.nova)
    if (this.ready('hook', 3, dt)) {
      this.visited.clear()
      for (let i = 0; i < v.hook; i++) {
        const e = this.closest(p, undefined, this.visited)
        if (!e) break
        this.visited.add(e.slot)
        this.link('hook', p, e, 120)
        const a = angle(e, p)
        e.knockX = 700 * Math.cos(a)
        e.knockY = 700 * Math.sin(a)
      }
    }
    if (this.ready('acid', 3, dt)) this.fall('acid', v.acid, 88, 85)
    if (this.ready('laser', 2, dt)) this.ray('laser', angle(p, target), v.laser, 12)
    if (this.ready('cage', 4, dt)) {
      target.root = v.cage
      this.strike(target, 60, 'cage')
    }
    if (this.ready('storm', 2, dt)) this.circle('storm', p, v.storm, 95)
    if (this.ready('zeus', 3, dt)) {
      this.arena.sound?.('lightning')
      for (const e of foes) {
        if (e.hp <= 0) continue
        applyStun(e, 0.75)
        this.link('zeus', { x: e.x, y: 0 }, e, v.zeus)
      }
    }
    if (this.ready('vortex', 3, dt)) this.fx('vortex', p, 156, 'field', 2.8, v.vortex)
    if (this.ready('aura', 0.5, dt)) this.blast('aura', p, 145, v.aura)
    if (this.ready('nuke', 5, dt))
      this.fx('nuke', target, Math.hypot(this.width, this.height), 'fall', 0.8, v.nuke)
    if (this.ready('tornado', 4, dt))
      for (let i = 0; i < v.tornado; i++) {
        const f = this.fx('tornado', p, 115, 'field', 4, 135)
        const a = angle(p, target) + (tau * i) / v.tornado
        if (f) {
          f.vx = 165 * Math.cos(a)
          f.vy = 165 * Math.sin(a)
        }
      }
    if (firing && this.ready('minigun', 1 / v.minigun, dt))
      this.shot('minigun', p, angle(p, target), 110, 800)
    if (this.ready('rainbow', 0.12, dt)) {
      if (!this.rainbowActive) this.arena.sound?.('rainbow')
      this.rainbowActive = true
      this.ray('rainbow', this.time * 2.35, v.rainbow, 40)
    }
    if (this.ready('grinder', 4, dt))
      this.fx('grinder', { x: this.width / 2, y: this.height / 2 }, 285, 'field', 4, v.grinder)
    if (this.ready('rain', 2, dt)) this.fall('rain', v.rain, 95, 160)
    if (this.ready('cookie', 3, dt)) this.circle('cookie', p, v.cookie, 160)
    if (this.ready('mill', 1.6, dt)) this.circle('mill', p, 8, 165)
    if (this.ready('bunker', 1, dt)) this.shields = Math.min(this.shieldCap, this.shields + 1)
  }
  advance(dt: number, moving: boolean, firing: boolean) {
    this.time += dt
    this.bulletTime -= dt
    this.invincible -= dt
    this.freeze -= dt
    this.divine -= dt
    this.glitch -= dt
    this.running = moving ? 1 : this.running - dt
    const frame = this.history[this.historyIndex]
    frame.x = this.p.x
    frame.y = this.p.y
    frame.hp = this.hud.hp
    this.historyIndex = (this.historyIndex + 1) % this.history.length
    for (const e of this.arena.foes) if (e.hp > 0) this.status(e, dt)
    if (this.hud.hp <= 0) this.cancelBurst()
    // Absolute simulation deadlines retain sub-frame remainder and pause
    // naturally with the rest of the combat clock. A later volley never
    // replaces an earlier one. At pool saturation, keep the pending shot
    // for a later step instead of allocating or exceeding capacity.
    for (let i = this.bursts.count - 1; i >= 0; i--) {
      const burst = this.bursts.entries[i]
      while (burst.left > 0 && burst.due <= this.time + 1e-9) {
        if (!this.shot('burst', this.p, burst.angle, 90, 620)) break
        burst.left--
        burst.due += 0.075
      }
      if (!burst.left) this.bursts.release(i)
    }
    const target = this.closest(this.p)
    if (target) this.periodic(dt, target, moving, firing)
    else this.rainbowActive = false
    const sats = this.arena.pools.Satellites
    for (let i = 0; i < sats.count; i++) this.satellite(sats.entries[i], dt)
    this.effects(dt)
  }
}
