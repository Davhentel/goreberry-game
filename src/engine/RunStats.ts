export const milestones = [
  [50, 'POLGÁRPUKKASZTÓ MÉSZÁRLÁS!'],
  [25, 'Bűnügyi Helyszín!'],
  [10, 'Húsdaráló!'],
  [3, 'Fröccsen!'],
] as const
export class RunStats {
  combo = 0
  remaining = 0
  best = 0
  maxDps = 0
  kills = 0
  blood = 0
  seconds = 0
  total = 0
  sources = new Map<string, number>()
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
  kill() {
    this.kills++
    this.remaining = 3
    this.combo++
    this.best = Math.max(this.combo, this.best)
  }
  hit(amount: number, source = 'Hős és fegyver', gore = 0) {
    this.total += amount
    this.blood += (amount * gore) / 100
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
    if (this.elapsed + 1e-8 < 1 / 60) return
    this.elapsed -= 1 / 60
    this.frame = (this.frame + 1) % 60
    this.damage -= this.hits[this.frame]
    this.hits[this.frame] = 0
  }
}
