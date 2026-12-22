import { AnimationSystem } from '../graphics/AnimationSystem.ts'
import type { OrbitKey } from './SkillCombat'
import type { Ability } from './SkillSystem'
export type Source = Ability | ''
export type Shape = 'ring' | 'beam' | 'field' | 'fall'
export class ObjectPool<T> {
  readonly entries: T[]
  count = 0
  private serial = 0
  private readonly renderStamps: Uint32Array
  constructor(capacity: number, create: () => T) {
    this.entries = Array.from({ length: capacity }, create)
    this.renderStamps = new Uint32Array(capacity)
  }
  take(): T | undefined {
    if (this.count < this.entries.length) {
      // The dense-prefix pool and capacity are unchanged; this visual identity
      // stamp distinguishes a recycled entry from the prior rendered actor.
      this.renderStamps[this.count] = ++this.serial
      return this.entries[this.count++]
    }
  }
  generationAt(index: number) {
    return this.renderStamps[index]
  }
  // Iterate backwards when releasing. Active entries form a dense prefix.
  release(index: number) {
    const retired = this.entries[index]
    this.entries[index] = this.entries[--this.count]
    this.entries[this.count] = retired
    this.renderStamps[index] = this.renderStamps[this.count]
  }
}
function body() {
  return { x: 0, y: 0, vx: 0, vy: 0, ttl: 0 }
}
export type Shot = 'normal' | 'muffin' | 'bone' | 'bleed' | 'centipede'
function projectile() {
  return {
    ...body(),
    z: 0,
    vz: 0,
    phase: 1,
    damage: 0,
    crit: false,
    setBomb: false,
    kind: 'normal' as Shot,
    visited: new Set<number>(),
    pierce: 0,
    sourceKey: '' as Source,
    behavior: '' as Source,
    ricochets: 0,
    walls: 0,
    radius: 7,
    returning: false,
    owner: -1,
  }
}
export type Projectile = ReturnType<typeof projectile>
export type Flash =
  | 'fire'
  | 'chi'
  | 'palm'
  | 'wall'
  | 'dodge'
  | 'blood'
  | 'split'
  | 'bones'
  | 'bite'
  | 'quake'
  | 'claw'
  | 'acid'
  | 'summon'
  | 'axe'
export type FragmentKind = 'dust' | 'bone' | 'limb' | 'eye' | 'confetti' | 'spark' | 'tooth' | 'bubble'
export function createPools() {
  return {
    PlayerProjectiles: new ObjectPool(600, projectile),
    EnemyProjectiles: new ObjectPool(600, projectile),
    Fragments: new ObjectPool(512, () => ({
      ...body(),
      kind: 'dust' as FragmentKind,
      color: '',
      size: 0,
      z: 0,
      vz: 0,
      spin: 0,
      angle: 0,
      duration: 0,
      landed: false,
    })),
    Particles: new ObjectPool(1500, () => ({ ...body(), color: '', size: 0 })),
    FloatingTexts: new ObjectPool(200, () => ({ ...body(), text: '', color: '' })),
    Pickups: new ObjectPool(300, () => ({ ...body(), amount: 0, sausage: false })),
    Satellites: new ObjectPool(96, () => ({
      ...body(),
      anim: new AnimationSystem(),
      source: 'axes' as OrbitKey,
      angle: 0,
      timer: 0,
    })),
    SkillEffects: new ObjectPool(384, () => ({
      ...body(),
      source: '' as Source,
      z: 0,
      shape: 'ring' as Shape,
      radius: 0,
      duration: 0,
      pulse: 0,
      strength: 0,
    })),
    Effects: new ObjectPool(128, () => ({ ...body(), kind: 'fire' as Flash, radius: 0, duration: 0 })),
  }
}
export type Pools = ReturnType<typeof createPools>
export type Satellite = Pools['Satellites']['entries'][number]
export type SkillEffect = Pools['SkillEffects']['entries'][number]
