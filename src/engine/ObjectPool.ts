export class ObjectPool<T> {
  readonly entries: T[]
  count = 0
  constructor(capacity: number, create: () => T) {
    this.entries = Array.from({ length: capacity }, create)
  }
  take(): T | undefined {
    if (this.count < this.entries.length) return this.entries[this.count++]
  }
  // Iterate backwards when releasing. Active entries form a dense prefix.
  release(index: number) {
    const retired = this.entries[index]
    this.entries[index] = this.entries[--this.count]
    this.entries[this.count] = retired
  }
}
function body() {
  return { x: 0, y: 0, vx: 0, vy: 0, ttl: 0 }
}
export type Shot = 'normal' | 'muffin' | 'bone' | 'bleed' | 'centipede'
function projectile() {
  return {
    ...body(),
    damage: 0,
    crit: false,
    kind: 'normal' as Shot,
    visited: new Set<number>(),
    pierce: 0,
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
export function createPools() {
  return {
    PlayerProjectiles: new ObjectPool(600, projectile),
    EnemyProjectiles: new ObjectPool(600, projectile),
    Particles: new ObjectPool(1500, () => ({ ...body(), color: '', size: 0 })),
    FloatingTexts: new ObjectPool(200, () => ({ ...body(), text: '', color: '' })),
    Pickups: new ObjectPool(300, () => ({ ...body(), amount: 0 })),
    Effects: new ObjectPool(128, () => ({ ...body(), kind: 'fire' as Flash, radius: 0, duration: 0 })),
  }
}
export type Pools = ReturnType<typeof createPools>
