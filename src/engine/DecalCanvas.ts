import type { FragmentKind } from './ObjectPool'
export class DecalCanvas {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  constructor(w: number, h: number) {
    this.canvas.width = w
    this.canvas.height = h
  }
  resize(width: number, height: number) {
    const previous = this.canvas
    this.canvas = document.createElement('canvas')
    this.canvas.width = width
    this.canvas.height = height
    this.ctx = this.canvas.getContext('2d')!
    this.ctx.drawImage(previous, 0, 0, width, height)
  }
  splat(x: number, y: number, gore: number) {
    if (!gore) return
    const c = this.ctx
    c.fillStyle = '#800827cd'
    for (let i = 0; i < gore * 10; i++) {
      const a = Math.random() * Math.PI * 2,
        d = Math.random() * 28 * gore,
        r = 1 + Math.random() * 5
      c.beginPath()
      c.ellipse(x + d * Math.cos(a), y + d * Math.sin(a), r * 1.6, r, a, 0, Math.PI * 2)
      c.fill()
    }
  }
  settle = (x: number, y: number, angle: number, kind: FragmentKind) => {
    const c = this.ctx
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.fillStyle = '#750725b0'
    c.beginPath()
    c.ellipse(0, 1, 11, 5, 0, 0, Math.PI * 2)
    c.fill()
    if (kind === 'bone') {
      c.fillStyle = '#efd4aa'
      c.fillRect(-6, -1.4, 12, 2.8)
      for (const d of [-6, 6]) {
        c.beginPath()
        c.arc(d, 0, 2.4, 0, Math.PI * 2)
        c.fill()
      }
    }
    if (kind === 'eye') {
      c.fillStyle = '#ffecc9'
      c.beginPath()
      c.arc(0, 0, 5, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#321528'
      c.beginPath()
      c.arc(1, 0, 2, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
  }
  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }
  draw(c: CanvasRenderingContext2D) {
    c.drawImage(this.canvas, 0, 0)
  }
}
