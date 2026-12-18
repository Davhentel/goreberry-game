export const milestones = [
  [50, 'POLGÁRPUKKASZTÓ MÉSZÁRLÁS!'],
  [25, 'Bűnügyi Helyszín!'],
  [10, 'Húsdaráló!'],
  [3, 'Fröccsen!'],
] as const
export type DamageCategory = 'weapon' | 'skill' | 'evolution' | 'other'

export class RunStats {
  combo = 0
  remaining = 0
  best = 0
  maxDps = 0
  kills = 0
  bosses = 0
  rewardGold = 0
  gems = 0
  shards = 0
  blood = 0
  seconds = 0
  total = 0
  sources = new Map<string, number>()
  categories = new Map<string, DamageCategory>()
  private frame = 0
  private elapsed = 0
  private damage = 0
  private hits = new Float64Array(60)
  get label() {
    return milestones.find(([n]) => this.combo >= n)?.[1] ?? ''
  }
  get haste() {
    return this.combo >= 3 ? 1.15 : 1
  }
  get gold() {
    return this.combo >= 3 ? 1.2 : 1
  }
  kill(boss = false) {
    this.kills++
    if (boss) this.bosses++
    this.remaining = 3
    this.combo++
    this.best = Math.max(this.combo, this.best)
  }
  reward(gold: number, gems: number, shards: number) {
    this.rewardGold += gold
    this.gems += gems
    this.shards += shards
  }
  hit(
    amount: number,
    source = 'Alaptámadás',
    bloodPerDamage = 0.001,
    category: DamageCategory = 'other',
  ) {
    if (!Number.isFinite(amount) || amount <= 0) return
    this.total += amount
    this.blood += amount * bloodPerDamage
    this.categories.set(source, category)
    this.sources.set(source, (this.sources.get(source) ?? 0) + amount)
    this.hits[this.frame] += amount
    this.damage += amount
    this.maxDps = Math.max(this.maxDps, this.damage)
  }
  // Keep the 60 samples aligned with simulation time during a transformation.
  tick(dt: number) {
    this.seconds += dt
    if ((this.remaining -= dt) <= 1e-8) this.combo = 0
    this.elapsed += dt
    while (this.elapsed + 1e-8 >= 1 / 60) {
      this.elapsed -= 1 / 60
      this.frame = (this.frame + 1) % 60
      this.damage = Math.max(0, this.damage - this.hits[this.frame])
      this.hits[this.frame] = 0
    }
  }
}
