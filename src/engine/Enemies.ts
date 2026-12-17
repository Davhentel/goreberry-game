import { enemies } from '../data/enemies.ts'
import type { Attack, Encounter } from '../data/biomes20.ts'
import { ailments, dist, type Point } from './HeroPowers.ts'
import { Arena } from './Arena.ts'
import type { Pools } from './ObjectPool.ts'

export const affixes = ['Robbanó halál', 'Fagyasztó aura', 'Pajzsos']
export function createFoe(
  id: number,
  slot: number,
  p: Point,
  room: Encounter,
  wave: number,
  armored: boolean,
) {
  const type = enemies[id],
    large = type.rank !== 'normal',
    elite = room.elite && slot === 0
  const affix = room.nightmare ? Math.floor(Math.random() * affixes.length) : -1
  const hp = Math.round(
    (large ? 46 : 40 + Math.min(10, wave) * 5) *
      type.health *
      room.scale *
      (elite ? 2.45 : 1) *
      (armored ? 1.5 : 1),
  )
  return {
    ...ailments(),
    x: p.x,
    y: p.y,
    z: 0,
    id,
    slot,
    flash: 0,
    hp,
    max: hp,
    affix,
    shield: affix === 2 ? Math.ceil(hp * 0.35) : 0,
    elite,
    r: room.boss ? 49 : room.mini ? 38 : elite ? 30 : 21,
    phase: 1,
    turn: 0,
    shot: 0.9 + slot * 0.38,
    action: '' as Attack | 'dig' | 'burst' | '',
    timer: 0,
    duration: 0,
    origin: { x: p.x, y: p.y },
    goal: { x: p.x, y: p.y },
    acid: 0,
  }
}
export type Foe = ReturnType<typeof createFoe>
export function phaseAt(e: Foe, room: Encounter) {
  return Math.min(room.phases, 1 + Math.floor((1 - e.hp / e.max) * room.phases))
}
const tau = 2 * Math.PI
export class EnemyAI {
  arena: Arena
  shots: Pools['EnemyProjectiles']
  constructor(arena: Arena, shots: Pools['EnemyProjectiles']) {
    this.arena = arena
    this.shots = shots
  }
  private volley(e: Foe, a: number, ring: boolean, large: boolean) {
    const n = ring ? 7 + e.phase * 3 : large ? 3 + e.phase * 2 : e.elite ? 3 : 1
    for (let i = 0; i < n; i++) {
      const b = this.shots.take()
      if (!b) return
      const dir = a + (ring ? (i * tau) / n : (i - (n - 1) / 2) * 0.23),
        speed = 132 + e.phase * 22
      b.x = e.x
      b.y = e.y
      b.z = 18
      b.vz = ring ? 38 : 0
      b.vx = Math.cos(dir) * speed
      b.vy = Math.sin(dir) * speed
      b.ttl = 8
      b.owner = e.slot
    }
  }
  private start(e: Foe, p: Point, action: Foe['action'], duration: number) {
    e.action = action
    e.duration = e.timer = duration
    e.origin.x = e.x
    e.origin.y = e.y
    e.goal.x = p.x
    e.goal.y = p.y
  }
  private attack(e: Foe, p: Point, action: Attack, large: boolean) {
    const a = Math.atan2(p.y - e.y, p.x - e.x),
      len = Math.hypot(this.arena.w, this.arena.h)
    const warn = 1.1 - 0.1 * e.phase
    switch (action) {
      case 'fan':
      case 'ring':
        this.start(e, p, action, 0.57)
        if (large) this.arena.add('smash', e, e.r + 32, 0.57, 0.17)
        break
      case 'leap':
        this.start(e, p, action, warn)
        this.arena.add('smash', p, large ? 84 : 48, warn, 0.21)
        break
      case 'charge':
        this.start(e, p, action, warn + 0.36)
        this.arena.add('ray', e, e.r * 0.83, warn, 0.36, a, dist(e, p))
        break
      case 'beam':
      case 'pull':
        this.arena.add(action === 'pull' ? 'hook' : 'ray', e, large ? 19 : 11, warn, 0.35, a, len)
        if (e.phase >= 2)
          for (const d of [-0.47, 0.47]) this.arena.add('ray', e, 13, warn + 0.26, 0.33, a + d, len)
        break
      case 'rain':
      case 'cleave':
      case 'flood':
        for (let j = 0; j <= e.phase + 1; j++) {
          const d = j ? 100 : 0
          this.arena.add(
            action === 'rain' ? 'muffin' : action === 'cleave' ? 'guillotine' : 'acid',
            { x: p.x + d * Math.cos(a + j * 2.4), y: p.y + d * Math.sin(a + j * 2.4) },
            action === 'flood' ? 60 : 49,
            warn + j * 0.16,
            action === 'flood' ? 3 : 0.34,
          )
        }
    }
  }
  advance(
    e: Foe,
    p: Point,
    room: Encounter,
    dt: number,
    t: number,
    pace: number,
    hurt: (e: Foe) => void,
    detonate: (e: Foe) => void,
  ) {
    const species = enemies[e.id],
      large = species.rank !== 'normal',
      arena = this.arena
    const phase = phaseAt(e, room)
    if (phase > e.phase) {
      e.phase = phase
      e.shot = 0
      this.volley(e, t, true, true)
    }
    const d = dist(e, p),
      a = Math.atan2(p.y - e.y, p.x - e.x)
    const step =
      dt * pace * (e.root > 0 ? 0 : 1) * (e.slow > 0 ? 1 - e.slowFactor / 100 : 1) * (e.elite ? 1.25 : 1)
    if (e.action) {
      e.timer = Math.max(0, e.timer - dt)
      const k = 1 - e.timer / e.duration
      if (e.action === 'leap' || e.action === 'dig' || e.action === 'charge') {
        const progress = e.action === 'charge' ? Math.max(0, 1 - e.timer / 0.36) : k
        e.x = e.origin.x + (e.goal.x - e.origin.x) * progress
        e.y = e.origin.y + (e.goal.y - e.origin.y) * progress
        if (e.action === 'leap') e.z = Math.sin(k * Math.PI) * 128
        if (e.action === 'dig') e.z = -Math.sin(k * Math.PI) * 67
      }
      if (!e.timer) {
        if (e.action === 'fan' || e.action === 'ring')
          this.volley(e, Math.atan2(e.goal.y - e.y, e.goal.x - e.x), e.action === 'ring', large)
        if (e.action === 'burst') detonate(e)
        e.z = 0
        e.action = ''
      }
    } else {
      const ranged = large || species.ai === 'shoot' || species.ai === 'sniper' || species.ai === 'pull'
      const speed = step * species.speed * (1 + (e.phase - 1) * 0.25)
      const reach = species.ai === 'sniper' ? 340 : large ? 170 : 220
      const drift = ranged && d < reach ? Math.sin(t * 1.6 + e.slot) * 0.8 : 0
      const forward = ranged && d < reach ? (d < reach * 0.65 ? -0.52 : 0) : 1
      e.x += speed * (Math.cos(a) * forward - Math.sin(a) * drift)
      e.y += speed * (Math.sin(a) * forward + Math.cos(a) * drift)
      e.shot -= dt
      if (e.shot <= 0) {
        const attacks = room.boss ? room.biome.bossPattern : room.biome.miniPattern
        if (large) {
          const action = attacks[e.turn++ % attacks.length]
          this.attack(e, p, action, true)
          if (e.phase >= 2 && action !== 'ring') this.volley(e, a + t, true, true)
          if (e.phase >= 3) arena.environment(room, p)
          e.shot = (room.mini ? 2.05 : 1.55) / e.phase
        } else {
          switch (species.ai) {
            case 'burst':
              if (d < 95) {
                this.start(e, p, 'burst', 0.7)
                arena.add('explosion', e, 110, 0.7, 0.25)
              }
              break
            case 'jump':
              this.attack(e, p, 'leap', false)
              break
            case 'dig':
              this.start(e, p, 'dig', 1.25)
              arena.add('hands', p, 54, 1.25, 0.44)
              break
            case 'melee':
              if (d < 115) this.attack(e, p, 'charge', false)
              break
            case 'shoot':
              this.attack(e, p, 'fan', false)
              break
            case 'sniper':
              this.attack(e, p, 'beam', false)
              break
            case 'pull':
              this.attack(e, p, 'pull', false)
              break
          }
          e.shot = species.ai === 'burst' ? 0 : 2.7
        }
      }
    }
    arena.resolve(e, e.r * 0.75, Math.abs(e.z) > 20)
    if (e.hp > 0 && Math.abs(e.z) < 24 && dist(e, p) < e.r + 15 && e.action !== 'burst') hurt(e)
  }
}
