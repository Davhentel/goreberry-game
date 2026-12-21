export class GameLoop {
  private frame: number | undefined
  private running = false
  private dirty = true
  private freeze = 0
  hitStop(milliseconds = 45) {
    this.freeze = Math.max(this.freeze, Math.max(30, Math.min(60, milliseconds)) / 1000)
  }
  private previous = 0
  private remainder = 0
  private frames = 0
  private lastCount = 0
  fps = 0
  private readonly update: (dt: number) => void
  private readonly draw: () => void
  private readonly speed: () => number
  constructor(update: (dt: number) => void, draw: () => void, speed: () => number) {
    this.update = update
    this.draw = draw
    this.speed = speed
  }
  private schedule() {
    if (this.running && this.frame === undefined) this.frame = requestAnimationFrame(this.tick)
  }
  // A resize clears the backing canvas; a visual settings change must also
  // refresh it even when the simulation has stopped. Coalesce invalidations.
  invalidate() {
    this.dirty = true
    this.schedule()
  }
  wake() {
    this.previous = this.lastCount = performance.now()
    this.remainder = this.frames = 0
    this.schedule()
  }
  private tick = (now: number) => {
    this.frame = undefined
    if (!this.running) return
    const dt = Math.max(0, Math.min((now - this.previous) / 1000, 0.1))
    this.previous = now
    const speed = this.speed()
    if (speed <= 0) {
      this.remainder = 0
      if (this.dirty) {
        this.dirty = false
        this.draw()
      }
      return // Keep the last canvas frame, without a recurring RAF.
    }
    this.remainder += Math.max(0, dt - this.freeze) * speed
    this.freeze = Math.max(0, this.freeze - dt)
    while (this.remainder >= 1 / 60) {
      this.update(1 / 60)
      this.remainder -= 1 / 60
      // Don't carry accelerated time into the defeat animation or a menu.
      if (this.freeze > 0 || this.speed() !== speed) {
        this.remainder = 0
        break
      }
    }
    this.frames++
    if (now - this.lastCount >= 500) {
      this.fps = Math.round((this.frames * 1000) / (now - this.lastCount))
      this.frames = 0
      this.lastCount = now
    }
    // Even if step() just entered a modal, paint that final simulation frame.
    this.dirty = false
    this.draw()
    if (this.speed() > 0) this.schedule()
  }
  start() {
    if (this.running) return
    this.running = true
    this.dirty = true
    this.wake()
  }
  stop() {
    this.running = false
    if (this.frame !== undefined) cancelAnimationFrame(this.frame)
    this.frame = undefined
  }
}
