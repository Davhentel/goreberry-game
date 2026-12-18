import type { FragmentKind } from './ObjectPool'
const bloodPalettes = [[], ['#730e2b9c', '#9d22448c'], ['#650019dd', '#a40a2bd9', '#d3193bc4']]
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
  private brutality = 1
  setBrutality(value: number) {
    if (this.brutality === value) return
    this.brutality = value
    // Existing extreme details must not remain after choosing a gentler mode.
    this.clear()
  }
  splat(x: number, y: number, gore: number) {
    this.setBrutality(gore)
    const colors = bloodPalettes[gore]
    if (!colors?.length) return
    const c = this.ctx
    const max = gore === 2
    for (let i = 0; i < (max ? 24 : 9); i++) {
      c.fillStyle = colors[i % colors.length]
      const a = Math.random() * Math.PI * 2,
        d = Math.random() * (max ? 54 : 26),
        r = 1 + Math.random() * (max ? 7 : 4)
      c.beginPath()
      c.ellipse(x + d * Math.cos(a), y + d * Math.sin(a), r * 1.6, r, a, 0, Math.PI * 2)
      c.fill()
    }
  }
  settle = (x: number, y: number, angle: number, kind: FragmentKind) => {
    if (!this.brutality || (kind === 'eye' && this.brutality < 2)) return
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
    if (this.brutality) c.drawImage(this.canvas, 0, 0)
  }
}
