import { smooth, type AnimationSystem } from './AnimationSystem'
import type { Power } from '../data/characters'
import { axe, oval, ring, star } from './HeroEffects'

type Pen = CanvasRenderingContext2D
export type Art = HTMLImageElement | HTMLCanvasElement
export function width(im: Art) {
  return im instanceof HTMLCanvasElement ? im.width : im.naturalWidth
}
export function height(im: Art) {
  return im instanceof HTMLCanvasElement ? im.height : im.naturalHeight
}

// Positions in the action drawings, in percent of the original width/height.
// The cut includes the fist so it stays attached to the handle through rotation.
type Joint = {
  wrist: [number, number]
  tip: [number, number]
  cut: string
  arc: number
  neck: number
  hip: number
}
export const joints: Record<Power, Joint> = {
  napalm: {
    wrist: [69, 58],
    tip: [90, 36],
    cut: 'M64 60L67 52 75 49 67 0H100V49L81 48 73 64 68 67Z',
    arc: 0.64,
    neck: 0.54,
    hip: 0.83,
  },
  palm: {
    wrist: [36, 44],
    tip: [17, 41],
    cut: 'M0 0H41L37 22 43 38 41 50 36 61 24 68H0Z',
    arc: 0.35,
    neck: 0.46,
    hip: 0.82,
  },
  totem: {
    wrist: [22, 57],
    tip: [13, 29],
    cut: 'M0 0H24L25 32 22 43 29 61 35 81 30 88 20 64 0 62Z',
    arc: 0.74,
    neck: 0.59,
    hip: 0.81,
  },
  rage: {
    wrist: [83, 33],
    tip: [75, 13],
    cut: 'M60 0H100V41L89 43 79 38 78 30 67 22Z',
    arc: 1.36,
    neck: 0.43,
    hip: 0.81,
  },
  dodge: {
    wrist: [69, 71],
    tip: [99, 65],
    cut: 'M61 69L68 62 77 62 100 48V82L73 82 66 78Z',
    arc: 1.04,
    neck: 0.58,
    hip: 0.81,
  },
  split: {
    wrist: [55, 55],
    tip: [99, 33],
    cut: 'M50 50L53 42 46 2 100 1V99H53L49 75 44 61Z',
    arc: 0.36,
    neck: 0.52,
    hip: 0.81,
  },
  rabbits: {
    wrist: [29, 30],
    tip: [15, 9],
    cut: 'M0 0H26L22 11 34 29 31 37 17 42 0 39Z',
    arc: 0.92,
    neck: 0.56,
    hip: 0.8,
  },
  beast: {
    wrist: [29, 64],
    tip: [8, 60],
    cut: 'M0 23L13 34 17 48 31 56 34 69 20 80H0Z',
    arc: 1.12,
    neck: 0.55,
    hip: 0.83,
  },
  plague: {
    wrist: [61, 58],
    tip: [99, 32],
    cut: 'M50 55L62 46 100 23V52L79 54 63 65 53 69Z',
    arc: 0.39,
    neck: 0.53,
    hip: 0.81,
  },
}
type Parts = { body: HTMLCanvasElement; hand: HTMLCanvasElement }
export function leadSide(joint: Joint) {
  return joint.wrist[0] < 50 ? -1 : 1
}
const pieces = new WeakMap<Art, Parts>()
function separate(image: Art, rig: Joint) {
  const saved = pieces.get(image)
  if (saved) return saved
  const w = width(image),
    h = height(image)
  const body = document.createElement('canvas'),
    hand = document.createElement('canvas')
  hand.width = body.width = w
  hand.height = body.height = h
  const path = new Path2D(rig.cut)
  const part = hand.getContext('2d')!
  part.scale(w / 100, h / 100)
  part.clip(path)
  part.drawImage(image, 0, 0, 100, 100)
  const base = body.getContext('2d')!
  base.drawImage(image, 0, 0)
  base.globalCompositeOperation = 'destination-out'
  base.scale(w / 100, h / 100)
  base.fill(path)
  const result = { body, hand }
  pieces.set(image, result)
  return result
}

// The hip anchors two independent feet. The neck inherits chest rotation.
// A small overlap at each pivot keeps the painted joints closed at full stride.
export function articulated(
  c: Pen,
  image: Art,
  w: number,
  h: number,
  m: AnimationSystem,
  neck: number,
  hip: number,
  walk = true,
) {
  const iw = width(image),
    ih = height(image)
  const stride = walk ? m.stride : 0
  const hips = h * hip
  // Only the central boot region swings. Weapons and capes outside it stay attached.
  const margin = walk ? 0.21 : 0
  c.save()
  c.translate(-w / 2, -h)
  if (margin && Math.abs(stride) > 0.015)
    for (const d of [0, 1 - margin]) {
      c.drawImage(
        image,
        iw * d,
        ih * hip,
        iw * margin,
        ih * (1 - hip),
        w * d,
        hips - 0.5,
        w * margin,
        h - hips + 0.5,
      )
    }
  if (!margin || Math.abs(stride) <= 0.015) {
    c.drawImage(image, 0, ih * hip, iw, ih * (1 - hip), 0, hips - 0.5, w, h - hips + 0.5)
  } else
    for (let i = 0; i < 2; i++) {
      const swing = (i ? 1 : -1) * stride
      const x = w * (0.36 + 0.28 * i),
        start = i ? 0.5 : margin,
        span = 0.5 - margin
      c.save()
      c.translate(x, hips)
      c.rotate(swing * 0.32)
      c.scale(1, 1 - Math.max(0, swing) * 0.24)
      c.drawImage(
        image,
        start * iw,
        ih * hip,
        span * iw,
        ih * (1 - hip),
        start * w - x,
        -1.2,
        w * span,
        h - hips + 1.2,
      )
      c.restore()
    }
  c.translate(w * 0.5, hips)
  c.rotate(stride * 0.072 + Math.sin(m.time * 2.7) * 0.016 + m.jolt * 0.13)
  c.scale(1 + 0.023 * m.breath, 1 + 0.042 * m.breath)
  c.drawImage(
    image,
    0,
    ih * neck,
    iw,
    ih * (hip - neck),
    -w * 0.5,
    h * neck - hips - 1,
    w,
    hips - h * neck + 2,
  )
  c.translate(0, h * neck - hips)
  c.rotate(0.047 * Math.sin(m.time * 3.35 - 0.8) - stride * 0.083 - m.jolt * 0.21)
  c.drawImage(image, 0, 0, iw, ih * neck, -w * 0.5, -h * neck, w, h * neck + 1.6)
  c.restore()
}
export function slash(c: Pen, r: number, color: string, p: number) {
  const u = smooth(p * 1.65)
  c.save()
  c.globalAlpha *= 1 - smooth((p - 0.45) * 2)
  c.rotate(-0.27 + u * 2.68)
  c.beginPath()
  c.arc(0, 0, r, -2.35, 0)
  c.quadraticCurveTo(r * 0.68, -r * 0.76, -r * 0.7, -r * 0.71)
  c.fillStyle = color
  c.fill()
  c.lineWidth = 2
  c.strokeStyle = '#fff9d1'
  c.stroke()
  c.restore()
}
function tip(c: Pen, m: AnimationSystem, color: string, power: Power) {
  const scale = m.wind * 0.8 + m.kick * 1.2 + m.magic * 0.42
  if (scale < 0.01) return
  c.save()
  c.scale(scale, scale)
  c.rotate(m.time * 7)
  if (power === 'plague' || power === 'split') {
    star(c, '#fff37c')
    c.scale(0.54, 0.54)
    star(c, 'white')
  } else {
    oval(c, 0, 0, 16, 16, color + '55', 0)
    ring(c, 12, color, 3, 0.75)
    ring(c, 8, '#fff6b0', 1.8, 0.82)
    c.scale(0.55, 0.55)
    star(c, 'white')
  }
  c.restore()
}
export function heroRig(
  c: Pen,
  image: Art,
  w: number,
  h: number,
  m: AnimationSystem,
  power: Power,
  color: string,
  action: boolean,
) {
  const joint = joints[power],
    orient = leadSide(joint)
  const parts = action ? separate(image, joint) : undefined
  const attack = m.active && !m.preparing
  const thrust = attack ? Math.sin(Math.PI * m.swing) : 0
  const throwAngle = attack
    ? (-1 + 1.68 * smooth(m.swing * 4)) * (1 - smooth((m.swing - 0.37) * 1.6))
    : -m.wind
  const lean = (throwAngle * 0.12 + thrust * 0.08) * orient
  c.save()
  c.rotate(lean)
  articulated(c, parts?.body ?? image, w, h, m, joint.neck, joint.hip, !action)
  if (parts) {
    const x = (joint.wrist[0] / 100 - 0.5) * w,
      y = (joint.wrist[1] / 100 - 1) * h
    const tx = ((joint.tip[0] - joint.wrist[0]) * w) / 100,
      ty = ((joint.tip[1] - joint.wrist[1]) * h) / 100
    const elevation = Math.asin(Math.sin(m.aim))
    const shift = orient * (thrust * 6 - 3 * m.wind)
    c.save()
    c.translate(x, y)
    c.strokeStyle = '#311a29'
    c.lineWidth = 5
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(shift, -2 * thrust)
    c.stroke()
    c.translate(shift, -2 * thrust)
    c.rotate(orient * (joint.arc * throwAngle + elevation * 0.24))
    c.drawImage(parts.hand, -w * 0.5 - x, -h - y, w, h)
    c.translate(tx, ty)
    tip(c, m, color, power)
    c.restore()
  } else if (power === 'beast' && m.active) {
    c.save()
    c.translate(w * 0.26, -h * 0.35)
    c.rotate(throwAngle * 1.35 + 0.91)
    c.translate(0, -12)
    axe(c)
    c.restore()
  }
  c.restore()
}
