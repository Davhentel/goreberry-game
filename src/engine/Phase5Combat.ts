import { shardMultiplier } from './VictoryReward.ts'
import { dist, type Point, type Target } from './HeroPowers.ts'
import { applySlow, applyStun } from './StatusEffects.ts'
import type { Danger } from './Arena.ts'

export type Phase5Effect =
  'bleed' | 'burn' | 'shock' | 'poison' | 'freeze' | 'burst' | 'guard' | 'heal' | 'pierce' | 'rapid'

export type Phase5Loadout = {
  effects: Partial<Record<Phase5Effect, number>>
  sets: number[]
  curses: number[]
  journalBonus: number[]
  glow?: boolean
}

export type DamageKind = 'bleed' | 'fire' | 'burn' | 'shock' | 'poison' | 'blast' | 'summon' | 'hazard'
type Dot = 'loadoutBleed' | 'loadoutBurn' | 'loadoutPoison'
type Source = { label: string; kind: DamageKind }
type Host = {
  player: Point
  foes: readonly Target[]
  attack: () => number
  damage: (target: Target, amount: number, critical: boolean, source: string, kind: DamageKind) => void
  heal: (amount: number, pickup?: boolean) => void
  drawEffect: (target: Point, label: string, color: string) => void
  sausage: (target: Point) => boolean
  bomb: (angle: number) => void
  barrel: (target: Point) => void
}
const fireAttacks = new Set([
  'spark',
  'fireballs',
  'feet',
  'meteor',
  'nova',
  'solar',
  'aura',
  'cookie',
  'supernova',
])
const poisonAttacks = new Set(['gas', 'swamp', 'puddle', 'acid', 'trap'])
const blastAttacks = new Set([
  'critBurst',
  'splash',
  'spider',
  'drones',
  'fountain',
  'shatter',
  'nuke',
  'revenge',
  'morgue',
  'finale',
])
const summons = new Set(['spider', 'wing', 'mirror', 'salvo', 'undead', 'drones', 'sect', 'clones'])
const hentes = { label: 'Hentes Szett', kind: 'bleed' } as const
const pluss = { label: 'Démoni Plüssmaci', kind: 'summon' } as const
const plague = { label: 'Pestisdoktor Szett', kind: 'poison' } as const
const shockCurse = { label: 'Elektro-Sokk', kind: 'shock' } as const
const shockGear = { label: 'Felszerelés · Sokk', kind: 'shock' } as const
const burstGear = { label: 'Felszerelés · Robbanás', kind: 'blast' } as const
const frostCurse = { label: 'Fagy-Hullaház', kind: 'blast' } as const
export const dotState = () => ({
  loadoutBleed: { time: 0, power: 0, label: '' },
  loadoutBurn: { time: 0, power: 0, label: '' },
  loadoutPoison: { time: 0, power: 0, label: '' },
  loadoutTick: 0.5,
  loadoutStacks: 0,
})
const dots = [
  ['loadoutBleed', 'bleed'],
  ['loadoutBurn', 'burn'],
  ['loadoutPoison', 'poison'],
] as const

export class Phase5Combat {
  shields = 0
  private speedFor = 0
  private shotCount = 0
  private plushCooldown = 0
  private burstCooldown = 0
  private shockCooldown = 0
  private dodgeCooldown = 0

  readonly loadout: Phase5Loadout
  private host: Host

  constructor(loadout: Phase5Loadout, host: Host) {
    this.loadout = loadout
    this.host = host
    this.newRoom()
  }

  private gear(id: Phase5Effect) {
    return this.loadout.effects[id] ?? 0
  }
  private pieces(id: number, atLeast: 2 | 4) {
    return (this.loadout.sets[id] ?? 0) >= atLeast
  }
  private curse(id: number) {
    return this.loadout.curses[id] ?? 0
  }
  private apply(e: Target, key: Dot, seconds: number, power: number, label: string) {
    const t = e[key]
    if (t.time <= 0 || power >= t.power) {
      t.power = power
      t.label = label
    }
    t.time = Math.max(t.time, seconds)
  }
  private strike(e: Target, percent: number, source: Source, critical = false) {
    if (percent > 0 && e.hp > 0)
      this.host.damage(e, (this.host.attack() * percent) / 100, critical, source.label, source.kind)
  }
  private splash(from: Point, radius: number, percent: number, source: Source) {
    for (const e of this.host.foes) if (dist(from, e) <= radius + e.r) this.strike(e, percent, source)
  }
  private closest(from: Point, except?: Target, radius = Infinity) {
    let candidate: Target | undefined
    for (const e of this.host.foes) {
      if (e.hp <= 0 || e === except) continue
      const d = dist(from, e)
      if (d >= radius) continue
      candidate = e
      radius = d
    }
    return candidate
  }

  newRoom() {
    this.shields = this.pieces(5, 4) ? 3 : 0
    this.shotCount = 0
  }

  tick(dt: number) {
    this.speedFor -= dt
    this.plushCooldown -= dt
    this.burstCooldown -= dt
    this.shockCooldown -= dt
    this.dodgeCooldown -= dt
  }

  tickEnemy(e: Target, dt: number) {
    let active = false
    for (const [key] of dots) {
      const t = e[key]
      if (t.time <= 0) continue
      t.time -= dt
      if (t.time > 0) active = true
    }
    if (e.loadoutPoison.time <= 0) e.loadoutStacks = 0
    if (!active) {
      e.loadoutTick = 0.5
      return
    }
    e.loadoutTick -= dt
    if (e.loadoutTick > 0) return
    e.loadoutTick += 0.5
    for (const [key, kind] of dots) {
      if (e.hp <= 0) return
      const dot = e[key]
      if (dot.time > 0)
        this.strike(e, dot.power * (kind === 'poison' ? Math.max(1, e.loadoutStacks) : 1), {
          label: dot.label,
          kind,
        })
    }
  }

  multiplier(e: Target, boss: boolean, source?: string, kind?: DamageKind) {
    let total = 1 + (this.loadout.journalBonus[e.id] ?? 0)
    if (boss && this.pieces(5, 2)) total *= 1.2
    if (
      this.pieces(1, 2) &&
      (kind === 'poison' ||
        (kind === 'hazard' && source === 'Savtartály') ||
        (source && poisonAttacks.has(source)))
    )
      total *= 1.35
    if (this.pieces(2, 2) && (kind === 'summon' || (source && summons.has(source)))) total *= 1.15
    if (
      this.pieces(3, 2) &&
      (kind === 'fire' ||
        kind === 'burn' ||
        kind === 'blast' ||
        (source && (fireAttacks.has(source) || blastAttacks.has(source))))
    )
      total *= 1.3
    return total
  }

  get movement() {
    return this.speedFor > 0 ? 1.3 : 1
  }
  get fireRate() {
    return 1 + this.gear('rapid') / 100
  }
  get shardMultiplier() {
    return shardMultiplier(this.loadout.sets[5])
  }
  fire(target: Point) {
    if (this.pieces(3, 4) && ++this.shotCount % 8 === 0) this.host.barrel(target)
  }
  penetration() {
    const power = this.gear('pierce')
    return power > 0 ? Math.min(7, Math.floor(power) + Number(Math.random() < power % 1)) : 0
  }
  collectSausage(hp: number) {
    this.host.heal(hp, true)
    this.speedFor = 4
    this.host.drawEffect(this.host.player, 'Véres kolbász', '#ffa1a0')
  }
  block(at: Point) {
    if (this.shields <= 0) return false
    this.shields--
    this.host.drawEffect(at, 'Csontpajzs', '#e7dcbe')
    return true
  }
  guard() {
    const chance = this.gear('guard')
    if (!chance || Math.random() * 100 >= Math.min(60, chance)) return false
    this.host.drawEffect(this.host.player, 'Felszerelés · Hárítás', '#d2f3ff')
    return true
  }
  dodge(angle: number) {
    if (!this.pieces(4, 4) || this.dodgeCooldown > 0) return
    this.dodgeCooldown = 0.5
    this.host.drawEffect(this.host.player, 'Kritikus lufi-bombák', '#ff92ee')
    for (const spread of [-0.28, 0, 0.28]) this.host.bomb(angle + spread)
  }
  fireproof(kind: Danger) {
    return this.pieces(3, 2) && (kind === 'lava' || kind === 'oven' || kind === 'muffin')
  }

  onHit(e: Target, dealt: number, critical: boolean, direct: boolean) {
    if (critical && this.pieces(0, 4) && Math.random() < 0.25) this.host.sausage(e)
    if (direct) {
      const heal = this.gear('heal') + this.curse(0)
      if (heal > 0) this.host.heal((dealt * heal) / 100)
    }
    if (e.hp > 0) {
      const bleed = Math.max(
        critical && this.pieces(0, 2) ? 18 : 0,
        direct ? this.gear('bleed') + this.curse(0) : 0,
      )
      if (bleed) {
        this.apply(
          e,
          'loadoutBleed',
          3.05,
          bleed,
          direct && this.curse(0)
            ? 'Vér-Szomj'
            : critical && this.pieces(0, 2)
              ? hentes.label
              : 'Felszerelés · Vérzés',
        )
        e.bleeding = Math.max(e.bleeding, 3.05)
      }
      if (direct) {
        const burn = this.gear('burn') + this.curse(1)
        if (burn) {
          this.apply(
            e,
            'loadoutBurn',
            2.55,
            burn,
            this.curse(1) ? 'Tűz-Krematórium' : 'Felszerelés · Égés',
          )
          e.burn = Math.max(e.burn, 2.55)
        }
        const poison = this.gear('poison') + this.curse(3)
        if (poison) {
          if (this.curse(3)) e.loadoutStacks = Math.min(5, e.loadoutStacks + 1)
          this.apply(
            e,
            'loadoutPoison',
            3.55,
            poison,
            this.curse(3) ? 'Sav-Hányás' : 'Felszerelés · Méreg',
          )
          e.poison = Math.max(e.poison, 3.55)
        }
        const freeze = this.gear('freeze') + this.curse(4)
        if (freeze) {
          const shatter = this.curse(4) && e.slow > 0 && e.slowFactor >= 35 && e.stun <= 0
          applySlow(e, Math.min(80, freeze + (this.curse(4) ? 25 : 0)), 2)
          if (shatter) {
            applyStun(e, 0.55)
            this.strike(e, this.curse(4), frostCurse)
          }
        }
      }
    }
    if (!direct) return
    const shock = this.gear('shock') + this.curse(2)
    if (shock && this.shockCooldown <= 0 && Math.random() * 100 < Math.min(100, shock)) {
      this.shockCooldown = 0.35
      applyStun(e, 0.65)
      const next = this.closest(e, e, 220)
      this.host.drawEffect(e, this.curse(2) ? shockCurse.label : shockGear.label, '#94ecff')
      if (next) this.strike(next, 30 + shock, this.curse(2) ? shockCurse : shockGear)
    }
    if (this.pieces(2, 4) && this.plushCooldown <= 0) {
      this.plushCooldown = 5
      this.host.drawEffect(e, pluss.label, '#ffb2dc')
      this.splash(e, 152, 400, pluss)
    }
    if (this.gear('burst') && this.burstCooldown <= 0) {
      this.burstCooldown = 0.8
      this.host.drawEffect(e, burstGear.label, '#ffd07d')
      this.splash(e, 105, this.gear('burst'), burstGear)
    }
  }

  onKill(e: Target) {
    if (!this.pieces(1, 4)) return
    const inherited = Math.min(5, Math.max(e.loadoutStacks, e.stacks, e.poison > 0 ? 1 : 0))
    if (!inherited) return
    for (const other of this.host.foes) {
      if (other.hp <= 0) continue
      other.loadoutStacks = Math.min(5, other.loadoutStacks + inherited)
      this.apply(other, 'loadoutPoison', 3.55, Math.max(10, e.loadoutPoison.power), plague.label)
      other.poison = Math.max(other.poison, 3.55)
    }
    this.host.drawEffect(e, plague.label, '#b7ea83')
    this.splash(e, 152, 30 + inherited * 8, plague)
  }
}

// Roll order is stable, rarity is independent from item type, and high-tier pools include armor.
export function lootTier(
  luck: number,
  ultimate: number,
  rank: 'normal' | 'mini' | 'boss',
  roll = Math.random(),
) {
  const scale = rank === 'boss' ? 5 : rank === 'mini' ? 2.5 : 1
  const bonus = 1 + 0.12 * luck
  const weights = [
    ultimate * scale * bonus,
    0.035 * scale * bonus,
    0.07 * scale * bonus,
    0.1 * scale * bonus,
    0.16 * scale,
  ]
  let cumulative = 0
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i]
    if (roll < cumulative) return 4 - i
  }
  return -1
}
