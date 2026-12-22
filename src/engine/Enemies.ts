import { AnimationSystem, shiftDuration, type Motion } from '../graphics/AnimationSystem.ts'
import { enemies } from '../data/enemies.ts'
import type { Encounter } from '../data/biomes20.ts'
import { ailments, dist, type Point } from './HeroPowers.ts'
import { Arena } from './Arena.ts'
import type { Pools } from './ObjectPool.ts'
import type { AttackFamily } from './AudioSynth.ts'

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
    anim: new AnimationSystem(),
    x: p.x,
    y: p.y,
    z: 0,
    id,
    slot,
    hp,
    max: hp,
    hitByPlayer: false,
    affix,
    shield: affix === 2 ? Math.ceil(hp * 0.35) : 0,
    elite,
    r: room.boss ? 49 : room.mini ? 38 : elite ? 30 : 21,
    phase: 1,
    turn: 0,
    shot: 0.9 + slot * 0.38,
    muzzleFlashRemaining: 0,
    origin: { x: p.x, y: p.y },
    goal: { x: p.x, y: p.y },
    acid: 0,
  }
}
export type Foe = ReturnType<typeof createFoe>
// A large non-admin hit cannot skip a transformation.
export function phaseFloor(e: Foe, room: Encounter) {
  if (e.anim.shifting) return e.hp
  if (room.phases === 3 && e.phase < 3) return Math.floor(e.max * (e.phase === 1 ? 0.66 : 0.33))
  return room.phases === 2 && e.phase === 1 ? Math.floor(e.max * 0.5) : 0
}
export function phaseAt(e: Foe, room: Encounter) {
  if (room.phases === 3) return e.hp <= e.max * 0.33 ? 3 : e.hp <= e.max * 0.66 ? 2 : 1
  return room.phases === 2 && e.hp <= e.max * 0.5 ? 2 : 1
}
const tau = 2 * Math.PI
// The additional flood pattern is a staggered ground-zone attack, like rain.
const attackSound = (action: Motion): AttackFamily =>
  action === 'flood' ? 'rain' : action === 'shoot' ? 'fan' : action === 'shift' ? 'ring' : action
export class EnemyAI {
  arena: Arena
  shots: Pools['EnemyProjectiles']
  constructor(arena: Arena, shots: Pools['EnemyProjectiles']) {
    this.arena = arena
    this.shots = shots
  }
  private volley(e: Foe, a: number, ring: boolean, large: boolean) {
    const n = ring ? 7 + e.phase * 3 : large ? 3 + e.phase * 2 : e.elite ? 3 : 1
    let fired = false
    for (let i = 0; i < n; i++) {
      const b = this.shots.take()
      if (!b) break
      fired = true
      if (enemies[e.id].skin === 30) e.muzzleFlashRemaining = .1
      const dir = a + (ring ? (i * tau) / n : (i - (n - 1) / 2) * 0.23),
        speed = 132 + e.phase * 22
      b.x = e.x
      b.y = e.y
      b.z = 18
      b.vz = ring ? 38 : 0
      b.vx = Math.cos(dir) * speed
      b.vy = Math.sin(dir) * speed
      b.ttl = 8
      b.phase = e.phase
      b.owner = e.slot
    }
    return fired
  }
  private attack(e: Foe, p: Point, action: Motion, large: boolean) {
    const a = Math.atan2(p.y - e.y, p.x - e.x),
      len = Math.hypot(this.arena.w, this.arena.h)
    const wind =
      action === 'fan' || action === 'ring'
        ? 0.57
        : action === 'burst'
          ? 0.7
          : action === 'leap'
            ? 0.3
            : action === 'dig'
              ? 0.23
              : 1.1 - 0.1 * e.phase
    const follow = action === 'leap' ? 0.68 : action === 'dig' ? 1.02 : action === 'charge' ? 0.36 : 0.29
    const m = e.anim
    m.begin(action, wind, follow, a)
    this.arena.attackAudio('telegraph', attackSound(action))
    e.origin.x = e.x
    e.origin.y = e.y
    e.goal.x = p.x
    e.goal.y = p.y
    switch (action) {
      case 'fan':
      case 'ring':
        if (large) this.arena.add('smash', e, e.r + 32, wind, 0.17, 0, 0, m)
        break
      case 'leap':
      case 'dig':
        this.arena.add(
          action === 'dig' ? 'hands' : 'smash',
          p,
          large ? 84 : 48,
          wind + follow,
          0.24,
          0,
          0,
          m,
          attackSound(action),
        )
        break
      case 'charge':
        this.arena.add('ray', e, e.r * 0.83, wind, follow, a, dist(e, p), m, attackSound(action))
        break
      case 'beam':
      case 'pull':
        this.arena.add(action === 'pull' ? 'hook' : 'ray', e, large ? 19 : 11, wind, 0.35, a, len, m, attackSound(action))
        if (e.phase >= 2)
          for (const d of [-0.47, 0.47]) this.arena.add('ray', e, 13, wind + 0.26, 0.33, a + d, len, m)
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
            wind + j * 0.16,
            action === 'flood' ? 3 : 0.34,
            0,
            0,
            m,
            j === 0 ? attackSound(action) : undefined,
          )
        }
        break
      case 'burst':
        this.arena.add('explosion', e, 110, wind, 0.25, 0, 0, m)
    }
  }
  private release(
    e: Foe,
    p: Point,
    room: Encounter,
    t: number,
    large: boolean,
    detonate: (e: Foe) => void,
  ) {
    const { gesture, aim } = e.anim
    if (gesture === 'leap' || gesture === 'dig' || gesture === 'flood') e.anim.special()
    if (gesture === 'burst') {
      this.arena.attackAudio('activation', 'burst')
      detonate(e)
      return
    }
    if (gesture === 'fan' || gesture === 'ring' || gesture === 'shift') {
      const fired = this.volley(e, gesture === 'shift' ? t : aim, gesture !== 'fan', large)
      if (fired && gesture !== 'shift') this.arena.attackAudio('activation', attackSound(gesture))
    }
    if (large && e.phase >= 2 && gesture !== 'ring' && gesture !== 'shift')
      this.volley(e, aim + t, true, true)
    if (e.phase >= 3) this.arena.environment(room, p)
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
    // The effect follows simulation time even when a stun holds the pose.
    e.muzzleFlashRemaining = Math.max(0, e.muzzleFlashRemaining - dt)
    const species = enemies[e.id],
      large = species.rank !== 'normal',
      arena = this.arena
    const m = e.anim,
      previousX = e.x,
      previousY = e.y
    const phase = phaseAt(e, room)
    if (phase > e.phase && !m.shifting) {
      e.phase++
      e.shot = 0.24
      e.z = 0
      m.begin('shift', shiftDuration, 0.23, Math.atan2(p.y - e.y, p.x - e.x))
    }
    const wasActive = m.active
    if (m.shifting) m.held = false
    m.advance(dt)
    if (m.held) return
    if (m.released) this.release(e, p, room, t, large, detonate)
    if (e.hp <= 0) return
    const d = dist(e, p),
      a = Math.atan2(p.y - e.y, p.x - e.x)
    const step =
      dt * pace * (e.root > 0 ? 0 : 1) * (e.slow > 0 ? 1 - e.slowFactor / 100 : 1) * (e.elite ? 1.25 : 1)
    if (wasActive) {
      const action = m.gesture
      if (!m.preparing && (action === 'leap' || action === 'dig' || action === 'charge')) {
        const k = m.active ? m.swing : 1
        e.x = e.origin.x + (e.goal.x - e.origin.x) * k
        e.y = e.origin.y + (e.goal.y - e.origin.y) * k
        if (action === 'leap') e.z = 4 * k * (1 - k) * 128
        if (action === 'dig') e.z = -Math.sin(k * Math.PI) * 67
      }
    } else {
      m.aim = a
      if (Math.abs(Math.cos(a)) > 0.05) m.facing = p.x < e.x ? -1 : 1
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
          e.shot = (room.mini ? 2.05 : 1.55) / e.phase
        } else {
          switch (species.ai) {
            case 'burst':
              if (d < 95) {
                this.attack(e, p, 'burst', false)
              }
              break
            case 'jump':
              this.attack(e, p, 'leap', false)
              break
            case 'dig':
              this.attack(e, p, 'dig', false)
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
    m.travel(e.x - previousX, e.y - previousY, dt, e.r)
    if (Math.abs(e.z) < 24 && dist(e, p) < e.r + 15 && !m.preparing && species.ai !== 'burst') hurt(e)
  }
}
