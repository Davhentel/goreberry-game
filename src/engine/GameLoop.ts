export type FrameRate = 60 | 120 | 0

const STEP = 1 / 60
const EPSILON = 1e-10

export class GameLoop {
  private frame: number | undefined
  private running = false
  private dirty = true
  private initial = true
  private freeze = 0
  private interpolate = false

  hitStop(milliseconds = 45) {
    this.freeze = Math.max(this.freeze, Math.max(30, Math.min(60, milliseconds)) / 1000)
    this.interpolate = false
  }

  private previous = 0
  private remainder = 0
  private renderRemainder = 0
  private previousRate: FrameRate = 60
  private frames = 0
  private lastCount = 0
  fps = 0
  private readonly update: (dt: number) => void
  private readonly draw: (alpha: number) => void
  private readonly speed: () => number
  private readonly frameRate: () => FrameRate
  constructor(
    update: (dt: number) => void,
    draw: (alpha: number) => void,
    speed: () => number,
    frameRate: () => FrameRate = () => 60,
  ) {
    this.update = update
    this.draw = draw
    this.speed = speed
    this.frameRate = frameRate
  }
  private schedule() {
    if (this.running && this.frame === undefined) this.frame = requestAnimationFrame(this.tick)
  }
  // A resize clears the backing canvas; a visual settings change must also
  // refresh it even when the simulation has stopped. Coalesce invalidations.
  invalidate() {
    this.dirty = true
    if (this.running) this.initial = false
    this.interpolate = false
    this.schedule()
  }
  wake() {
    this.previous = this.lastCount = performance.now()
    this.remainder = this.renderRemainder = this.frames = 0
    this.interpolate = false
    this.dirty = true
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
        this.dirty = this.initial = false
        this.draw(1)
      }
      return // Keep the last canvas frame, without a recurring RAF.
    }
    const rate = this.frameRate()
    if (rate !== this.previousRate) {
      this.previousRate = rate
      this.renderRemainder = 0
      this.interpolate = false
    }
    this.remainder += Math.max(0, dt - this.freeze) * speed
    this.freeze = Math.max(0, this.freeze - dt)
    let stepped = false
    while (this.remainder + EPSILON >= STEP) {
      this.update(STEP)
      this.remainder = Math.max(0, this.remainder - STEP)
      stepped = true
      // Don't carry accelerated time into the defeat animation or a menu.
      if (this.freeze > 0 || this.speed() !== speed) {
        this.remainder = 0
        this.interpolate = false
        break
      }
      this.interpolate = true
    }
    const stillActive = this.speed() > 0
    if (rate === 120) this.renderRemainder += dt
    const interpolatedDue = rate === 120 && this.renderRemainder + EPSILON >= STEP / 2
    if (interpolatedDue)
      this.renderRemainder = Math.max(
        0,
        this.renderRemainder - Math.floor((this.renderRemainder + EPSILON) / (STEP / 2)) * (STEP / 2),
      )

    // In the default mode, the active first frame waits for the first physics
    // step. Resizes, visual invalidations and resume are immediate exceptions.
    // Always paint the last simulation state before entering a modal.
    const forced = (this.dirty && !this.initial) || (stepped && (!stillActive || this.freeze > 0))
    const shouldDraw = forced || rate === 0 || (rate === 60 ? stepped : interpolatedDue)
    if (shouldDraw) {
      const alpha =
        rate === 120 && this.interpolate && !forced && this.freeze === 0
          ? Math.min(1, this.remainder / STEP)
          : 1
      this.dirty = this.initial = false
      this.frames++
      this.draw(alpha)
    }
    if (now - this.lastCount >= 500) {
      this.fps = Math.round((this.frames * 1000) / (now - this.lastCount))
      this.frames = 0
      this.lastCount = now
    }
    if (stillActive) this.schedule()
  }
  start() {
    if (this.running) return
    this.running = this.initial = true
    this.dirty = true
    this.wake()
  }
  stop() {
    this.running = false
    if (this.frame !== undefined) cancelAnimationFrame(this.frame)
    this.frame = undefined
  }
}
