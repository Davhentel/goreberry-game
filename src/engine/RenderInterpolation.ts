type Position = { x: number; y: number; z?: number }
type Sample = {
  point: Position
  generation: number
  x: number
  y: number
  z: number | undefined
  currentX: number
  currentY: number
  currentZ: number | undefined
  applied: boolean
}

/**
 * The simulation retains its exact 60 Hz state. Only the synchronous visual
 * presentation is given intermediate coordinates, then restored in finally.
 * Reuse records at the active-object high-water mark; no per-frame snapshots
 * in 60 FPS or unlimited mode. Pool stamps prevent interpolating new objects
 * from the previous occupants of the same pool entries.
 */
export class RenderInterpolation {
  private samples: Sample[] = []
  private byPoint = new Map<Position, Sample>()
  private count = 0

  begin() {
    this.restore()
    this.byPoint.clear()
    this.count = 0
  }

  capture(point: Position, generation = 0) {
    if (this.byPoint.has(point)) return
    let sample = this.samples[this.count]
    if (!sample) {
      sample = {
        point,
        generation,
        x: 0,
        y: 0,
        z: undefined,
        currentX: 0,
        currentY: 0,
        currentZ: undefined,
        applied: false,
      }
      this.samples.push(sample)
    }
    this.count++
    sample.point = point
    sample.generation = generation
    sample.x = point.x
    sample.y = point.y
    sample.z = point.z
    this.byPoint.set(point, sample)
  }

  apply(point: Position, alpha: number, generation = 0) {
    const sample = this.byPoint.get(point)
    if (!sample || sample.applied || sample.generation !== generation) return
    // Teleports and room transitions are discrete, not motion along a path.
    if (Math.abs(point.x - sample.x) > 160 || Math.abs(point.y - sample.y) > 160) return
    sample.currentX = point.x
    sample.currentY = point.y
    sample.currentZ = point.z
    sample.applied = true
    point.x = sample.x + (point.x - sample.x) * alpha
    point.y = sample.y + (point.y - sample.y) * alpha
    if (typeof sample.z === 'number' && typeof point.z === 'number')
      point.z = sample.z + (point.z - sample.z) * alpha
  }

  restore() {
    for (let i = 0; i < this.count; i++) {
      const sample = this.samples[i]
      if (!sample.applied) continue
      sample.point.x = sample.currentX
      sample.point.y = sample.currentY
      if (typeof sample.currentZ === 'number') sample.point.z = sample.currentZ
      sample.applied = false
    }
  }
}
