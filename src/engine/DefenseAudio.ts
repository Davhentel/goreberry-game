// A single budget for successful healing, regardless of which damage/skill path
// supplied it. Simulation timestamps keep pause and hitstop from refilling it.
export class DefenseAudio {
  private recovered = 0
  private nextHeal = -Infinity
  private nextBounce = -Infinity

  heal(amount: number, max: number, time: number, pickup = false) {
    if (!pickup && amount <= 0) return false
    this.recovered += Math.max(0, amount)
    if (!pickup && (time < this.nextHeal || this.recovered < Math.max(3, Math.ceil(max * 0.04))))
      return false
    this.recovered = 0
    this.nextHeal = time + 0.6
    return true
  }

  bounce(time: number) {
    if (time < this.nextBounce) return false
    this.nextBounce = time + 0.12
    return true
  }
}
