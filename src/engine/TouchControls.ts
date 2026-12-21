function stick() {
  return { id: -1, x: 0, y: 0, dx: 0, dy: 0 }
}
export class TouchControls {
  readonly left = stick()
  readonly right = stick()
  readonly keys = new Set<string>()
  mouse = false
  mx = 0
  my = 0
  private events = new AbortController()
  private captured = new Set<number>()
  constructor(
    private el: HTMLCanvasElement,
    private twin: () => boolean,
    dash: () => void,
    pause: () => void,
    private blocked: () => boolean = () => false,
  ) {
    const options = { signal: this.events.signal }
    el.addEventListener('contextmenu', (e) => e.preventDefault(), options)
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (this.inputBlocked()) {
          this.reset()
          return
        }
        if (e.pointerType === 'mouse') {
          this.mouse = true
          this.mx = e.clientX
          this.my = e.clientY
        } else {
          this.mouse = false
          const s = e.clientX < el.clientWidth / 2 ? this.left : this.right
          if (s.id !== -1 || (s === this.right && !this.twin())) return
          s.x = e.clientX
          s.y = e.clientY
          s.id = e.pointerId
        }
        el.setPointerCapture(e.pointerId)
        this.captured.add(e.pointerId)
      },
      options,
    )
    el.addEventListener(
      'pointermove',
      (e) => {
        if (this.inputBlocked()) {
          this.reset()
          return
        }
        if (e.pointerType === 'mouse') {
          this.mouse = true
          this.mx = e.clientX
          this.my = e.clientY
          return
        }
        const s = e.pointerId === this.left.id ? this.left : this.right
        if (e.pointerId !== s.id) return
        const dx = e.clientX - s.x,
          dy = e.clientY - s.y,
          d = Math.hypot(dx, dy)
        const power = d < 7 ? 0 : Math.min(1, (d - 7) / 37) / d
        s.dx = dx * power
        s.dy = dy * power
      },
      options,
    )
    const release = (e: PointerEvent) => {
      this.captured.delete(e.pointerId)
      for (const s of [this.left, this.right]) if (s.id === e.pointerId) Object.assign(s, stick())
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      el.addEventListener(name, release, options)
    window.addEventListener(
      'keydown',
      (e) => {
        if (this.inputBlocked()) {
          this.reset()
          return
        }
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
        if (e.code === 'Escape' && !e.repeat) pause()
        if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault()
          dash()
        }
        this.keys.add(e.code)
      },
      options,
    )
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), options)
    window.addEventListener(
      'blur',
      () => {
        this.reset()
        if (!this.inputBlocked()) pause()
      },
      options,
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.reset()
          if (!this.inputBlocked()) pause()
        }
      },
      options,
    )
  }
  private inputBlocked() {
    return this.blocked() || !!document.querySelector?.('[aria-modal="true"]')
  }
  reset() {
    const captured = [...this.captured]
    this.captured.clear()
    for (const id of captured) {
      if (this.el.hasPointerCapture?.(id)) this.el.releasePointerCapture(id)
    }
    Object.assign(this.left, stick())
    Object.assign(this.right, stick())
    this.mouse = false
    this.keys.clear()
  }
  destroy() {
    this.reset()
    this.events.abort()
  }
  get x() {
    if (this.inputBlocked()) return 0
    return (
      this.left.dx +
      Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) -
      Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'))
    )
  }
  get y() {
    if (this.inputBlocked()) return 0
    return (
      this.left.dy +
      Number(this.keys.has('KeyS') || this.keys.has('ArrowDown')) -
      Number(this.keys.has('KeyW') || this.keys.has('ArrowUp'))
    )
  }
  draw(c: CanvasRenderingContext2D) {
    for (const s of [this.left, this.right]) {
      if (s.id < 0) continue
      c.beginPath()
      c.arc(s.x, s.y, 47, 0, Math.PI * 2)
      c.strokeStyle = '#fffb'
      c.lineWidth = 2
      c.fillStyle = '#160b2244'
      c.fill()
      c.stroke()
      c.beginPath()
      c.arc(s.x + s.dx * 39, s.y + s.dy * 39, 19, 0, Math.PI * 2)
      c.fillStyle = s === this.left ? '#fff9' : '#ffb647ce'
      c.fill()
    }
  }
}
