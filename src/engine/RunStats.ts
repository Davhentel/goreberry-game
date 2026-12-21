import type { enemies } from '../data/enemies'

export const milestones = [
  [50, 'POLGÁRPUKKASZTÓ MÉSZÁRLÁS!'],
  [25, 'Bűnügyi Helyszín!'],
  [10, 'Húsdaráló!'],
  [3, 'Fröccsen!'],
] as const
export type DamageCategory = 'weapon' | 'skill' | 'evolution' | 'other'

export class RunStats {
  readonly profileId: string
  constructor(profileId = '') {
    this.profileId = profileId
  }
  combo = 0
  remaining = 0
  best = 0
  maxDps = 0
  kills = 0
  bosses = 0
  minis = 0
  rewardGold = 0
  gems = 0
  shards = 0
  drops: string[] = []
  convertedDrops = 0
  cappedDrops = 0
  conversionGold = 0
  conversionShards = 0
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
  kill(rank: (typeof enemies)[number]['rank'] = 'normal') {
    this.kills++
    if (rank === 'boss') this.bosses++
    if (rank === 'mini') this.minis++
    this.remaining = 3
    this.combo++
    this.best = Math.max(this.combo, this.best)
  }
  reward(gold: number, gems: number, shards: number) {
    this.rewardGold += gold
    this.gems += gems
    this.shards += shards
  }
  convertLoot(gold: number, shards: number) {
    if (gold || shards) {
      this.convertedDrops++
      this.conversionGold += gold
      this.conversionShards += shards
      this.reward(gold, 0, shards)
    } else this.cappedDrops++
  }
  recordBlood(amount: number, brutality: number) {
    if (!Number.isFinite(amount) || amount <= 0) return
    const scale = brutality === 0 ? 0.25 : brutality === 2 ? 2.2 : 1
    this.blood += amount * 0.001 * scale
  }
  hit(amount: number, source = 'Alaptámadás', brutality = 1, category: DamageCategory = 'other') {
    if (!Number.isFinite(amount) || amount <= 0) return
    this.total += amount
    this.recordBlood(amount, brutality)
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
