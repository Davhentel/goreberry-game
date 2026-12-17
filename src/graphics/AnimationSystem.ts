import type { Attack } from '../data/biomes20'
import type { Power } from '../data/characters'
import type { Point } from '../engine/HeroPowers'
import type { Pools, FragmentKind } from '../engine/ObjectPool'

export type AnimationState =
  'idle' | 'move' | 'windup' | 'attack' | 'special' | 'hit' | 'phase_shift' | 'dead'
export type Motion = Attack | 'dig' | 'burst' | 'shoot' | 'shift'
export const saturate = (n: number) => Math.max(0, Math.min(n, 1))
export function smooth(n: number) {
  const u = saturate(n)
  return u * u * (3 - 2 * u)
}
export const easeOut = (n: number) => 1 - (1 - saturate(n)) ** 3
const tau = Math.PI * 2
export const shadowFactor = (z: number) => 1.22 - Math.max(0, z) / 260
export const shiftDuration = 0.38
export const defeatDuration = 1.65

// A simulation clock per actor. Hits and ability procs layer over the current
// gesture without delaying its release frame. Only simulation ticks change poses.
export class AnimationSystem {
  time = 0
  gait = 0
  stride = 0
  roll = 0
  aim = 0
  facing = 1
  step = 0
  gesture: Motion = 'shoot'
  private elapsed = 0
  private prep = 0
  private follow = 0
  private impact = 0
  private cast = 0
  private dying = 0
  private life = 0
  private moving = false
  private walking = 0
  private from = 0
  sequence = 0
  held = false
  released = false
  get state(): AnimationState {
    if (this.life) return 'dead'
    if (this.shifting) return 'phase_shift'
    if (this.impact > 0) return 'hit'
    if (this.preparing) return 'windup'
    if (this.cast > 0) return 'special'
    if (this.active) return 'attack'
    return this.moving ? 'move' : 'idle'
  }
  get active() {
    return this.elapsed < this.prep + this.follow
  }
  get preparing() {
    return this.elapsed < this.prep
  }
  get shifting() {
    return this.gesture === 'shift' && this.preparing
  }
  get wind() {
    return this.preparing ? smooth(this.elapsed / this.prep) : 0
  }
  get swing() {
    return this.active && !this.preparing ? saturate((this.elapsed - this.prep) / this.follow) : 0
  }
  get kick() {
    return this.active && !this.preparing ? (1 - this.swing) ** 2 : 0
  }
  get flash() {
    return saturate((this.impact - 0.075) / 0.065)
  }
  get jolt() {
    return (Math.sin((Math.PI * this.impact) / 0.14) * this.impact) / 0.14
  }
  get knockX() {
    return Math.cos(this.from) * this.jolt
  }
  get knockY() {
    return Math.sin(this.from) * this.jolt
  }
  get magic() {
    return this.cast / 0.36
  }
  get death() {
    return this.life ? saturate(this.dying / this.life) : 0
  }
  get breath() {
    return Math.sin(this.time * 3.35) * 0.5 + 0.5
  }
  get walk() {
    return this.walking
  }
  begin(kind: Motion, prep: number, follow: number, aim: number) {
    if (this.life) return
    this.sequence++
    this.gesture = kind
    this.elapsed = 0
    this.prep = prep
    this.follow = follow
    this.released = false
    this.aim = aim
  }
  cancel() {
    this.sequence++
    this.prep = this.follow = this.elapsed = 0
    this.released = false
  }
  hit(from: number) {
    if (this.life || this.shifting) return
    this.from = from
    this.impact = 0.14
  }
  special() {
    if (!this.life) this.cast = 0.36
  }
  die(seconds: number) {
    if (this.life) return
    this.cancel()
    this.life = seconds
    this.impact = this.cast = 0
    this.step = 0
  }
  advance(dt: number) {
    this.released = false
    this.step = 0
    if (this.life) {
      this.dying += dt
      return
    }
    this.impact = Math.max(0, this.impact - dt)
    if (this.held) return
    this.time += dt
    this.cast = Math.max(0, this.cast - dt)
    if (this.active) {
      const waiting = this.preparing
      this.elapsed += dt
      if (waiting && this.elapsed + 1e-8 >= this.prep) {
        this.elapsed = Math.max(this.prep, this.elapsed)
        this.released = true
      }
    }
  }
  // Footfalls depend on distance travelled. Pushing against a wall makes no dust.
  travel(dx: number, dy: number, dt: number, radius: number) {
    const distance = Math.hypot(dx, dy)
    this.moving = distance > 0.01
    this.walking += ((this.moving ? 1 : 0) - this.walking) * Math.min(1, dt * 22)
    if (this.moving) {
      const previous = Math.floor(this.gait / Math.PI)
      this.gait += Math.min(0.62, (distance * 1.45) / radius)
      this.roll += (distance / radius) * (dx < 0 ? -1 : 1)
      if (Math.floor(this.gait / Math.PI) !== previous) this.step = previous % 2 ? -1 : 1
    }
    this.stride = this.walking * Math.sin(this.gait)
  }
}
export function heroView(m: AnimationSystem, power: Power, wolf: boolean, dx: number, dy: number) {
  if (m.state === 'dead') return 0
  if (wolf || (power !== 'beast' && (m.active || m.magic > 0.24))) return 3
  if (m.walk > 0.2) {
    if (Math.abs(dx) > 0.55) return 1
    if (dy < 0) return 2
  }
  return 0
}

const candy = ['#ffde49', '#f752ae', '#66fad4', '#b188ff', '#ff774f']
type Bits = Pools['Fragments']
export function scatter(
  pool: Bits,
  p: Point,
  kind: FragmentKind,
  count: number,
  color: string,
  size = 1,
  z = 16,
) {
  for (let i = 0; i < count; i++) {
    const q = pool.take()
    if (!q) break
    const dir = (tau * (i + Math.random())) / count,
      speed = (65 + Math.random() * 124) * size
    const dust = kind === 'dust'
    q.x = p.x
    q.y = p.y + (dust ? 25 : 16)
    q.z = dust ? 0 : z
    q.kind = kind
    q.color = kind === 'confetti' ? candy[i % candy.length] : color
    q.vx = dust ? Math.cos(dir) * 30 : speed * Math.cos(dir)
    q.vy = dust ? 8 : Math.sin(dir) * speed * 0.57
    q.vz = dust ? 35 : kind === 'confetti' ? 180 + Math.random() * 155 : 125 + Math.random() * 125
    q.spin = (Math.random() - 0.5) * 18
    q.angle = dir
    q.size = (0.55 + Math.random() * 0.55) * size
    q.ttl = q.duration = dust ? 0.33 : kind === 'confetti' ? 1.14 : 0.82
    q.landed = false
  }
}
export function advanceFragments(
  pool: Bits,
  dt: number,
  gore: number,
  land: (x: number, y: number, angle: number, kind: FragmentKind) => void,
) {
  for (let i = pool.count - 1; i >= 0; i--) {
    const q = pool.entries[i]
    const organic = q.kind === 'bone' || q.kind === 'limb' || q.kind === 'eye'
    if ((q.ttl -= dt) <= 0 || (organic && (!gore || (q.kind === 'eye' && gore < 2)))) {
      pool.release(i)
      continue
    }
    q.x += q.vx * dt
    q.y += q.vy * dt
    q.angle += q.spin * dt
    q.vz -= (q.kind === 'dust' ? 28 : q.kind === 'confetti' ? 500 : 820) * dt
    q.z += q.vz * dt
    if (q.z <= 0 && q.vz < 0) {
      if (q.landed) {
        if (organic) land(q.x, q.y, q.angle, q.kind)
        pool.release(i)
        continue
      }
      q.landed = true
      q.z = 0
      q.vz *= -0.29
      q.vx *= 0.47
      q.vy *= 0.47
      q.spin *= 0.6
    }
  }
}
