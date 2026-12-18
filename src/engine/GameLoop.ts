export class GameLoop {
  private frame = 0
  private freeze = 0
  hitStop(milliseconds = 45) {
    this.freeze = Math.max(this.freeze, Math.max(30, Math.min(60, milliseconds)) / 1000)
  }
  private previous = 0
  private remainder = 0
  private frames = 0
  private lastCount = 0
  fps = 0
  constructor(
    private update: (dt: number) => void,
    private draw: () => void,
    private speed: () => number,
  ) {}
  private tick = (now: number) => {
    const dt = Math.max(0, Math.min((now - this.previous) / 1000, 0.1))
    this.previous = now
    const speed = this.speed()
    if (speed > 0) {
      this.remainder += Math.max(0, dt - this.freeze) * speed
      this.freeze = Math.max(0, this.freeze - dt)
    }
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
    this.draw()
    this.frame = requestAnimationFrame(this.tick)
  }
  start() {
    this.previous = this.lastCount = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }
  stop() {
    cancelAnimationFrame(this.frame)
  }
}
