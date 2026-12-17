import { enemies } from '../data/enemies'
import type { Foe } from '../engine/Enemies'
import type { Pools, FragmentKind } from '../engine/ObjectPool'
import { bone, oval, axe, ring, shape, star, pupil } from './HeroEffects'
import { easeOut, smooth } from './AnimationSystem'
import { slash } from './Rig'

type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2
export const halo = ['', '#ffbb49', '#ff4488', '#ad74ff']
export function flying(e: Foe) {
  const s = enemies[e.id]
  return s.rank === 'boss' ? s.skin === 4 || s.skin === 18 : [9, 29, 30, 31].includes(s.skin)
}
export function rolling(e: Foe) {
  const s = enemies[e.id]
  return s.rank !== 'boss' && (s.skin === 2 || s.skin === 25)
}
export function wings(c: Pen, e: Foe) {
  const { r, anim: m } = e
  const beat = Math.sin(m.time * 19 + e.slot)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.translate(r * 0.56, -r * 0.25)
    c.rotate(beat * 0.68 - 0.2)
    c.scale(r / 23, (r / 23) * (0.8 + beat * 0.21))
    shape(c, '#fff2e4', -4, 2, 14, -11, 34, -26, 32, -13, 25, -5, 31, -7, 26, 2, 18, 6, 21, 10, 9, 12)
    shape(c, '#ffb8cb', 1, 5, 21, -8, 12, 4, 16, 5, 7, 9)
    c.restore()
  }
}
export function aura(c: Pen, e: Foe) {
  const m = e.anim,
    r = e.r
  if (e.phase < 2) return
  const hue = halo[e.phase]
  const strength = m.shifting ? m.wind : 0
  c.save()
  c.rotate(m.time * 1.72)
  const radius = r * (1.4 + strength * 0.5 + 0.075 * Math.sin(m.time * 7))
  oval(c, 0, 0, radius, radius, hue + '44', 0)
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    ring(c, radius, hue, 3, 0.086)
    c.save()
    c.translate(radius, 0)
    c.rotate(-m.time * 3)
    const scale = 0.43 + 0.53 * strength
    c.scale(scale, scale)
    star(c, i % 2 ? hue : '#ffefb6')
    c.restore()
  }
  if (m.shifting) {
    ring(c, r * (2.9 - 1.6 * strength), '#fff4c2', 3)
    ring(c, r * (2.1 - 1.16 * strength), hue, 5)
  } else if (m.gesture === 'shift' && m.active) {
    c.globalAlpha = 1 - m.swing
    ring(c, r * (1.3 + 2.6 * easeOut(m.swing)), hue, 8)
  }
  c.restore()
}
export function warning(c: Pen, e: Foe) {
  const { anim: m, r } = e
  if (!m.active || m.gesture === 'shift') return
  const k = m.gesture,
    wind = m.wind,
    force = m.kick
  const hue = halo[e.phase] || '#ffcb48'
  c.save()
  c.rotate(m.aim)
  c.scale(r / 32, r / 32)
  if (k === 'cleave' || k === 'charge') {
    const fraction = m.preparing ? wind : 1 - smooth(m.swing * 2)
    c.save()
    c.rotate(-1.28 * fraction + 0.37 * (1 - fraction))
    c.translate(33 + 8 * force, 0)
    c.rotate(Math.PI * 0.5)
    axe(c)
    c.restore()
    if (!m.preparing) slash(c, 55, hue, m.swing)
  } else if (k === 'beam' || k === 'pull') {
    const light = wind + force
    c.translate(16, 0)
    if (k === 'pull') {
      c.save()
      c.rotate(wind * 4)
      c.translate(26, 0)
      ring(c, 9, '#301425', 10, 0.76)
      ring(c, 9, '#ffead2', 5, 0.76)
      c.restore()
    }
    for (const dy of [-9, 9]) {
      oval(c, 0, dy, 4 + 10 * light, 4 + 10 * light, '#ff004c66', 0)
      oval(c, 0, dy, 2 + 5 * light, 2 + 5 * light, '#fff3aa', 1)
    }
    if (m.preparing) {
      c.globalAlpha = light
      c.fillStyle = hue
      c.fillRect(6, -1, 35 + 50 * light, 2)
      c.translate(22, 0)
      ring(c, 23 - 15 * light, '#ffddac', 2)
    }
  } else if (k === 'fan' || k === 'ring') {
    c.translate(27 + wind * 5 - force * 9, 0)
    c.scale(1 + wind * 0.14, 1 + wind * 0.44)
    shape(c, '#74677b', -9, -6, 9, -10, 9, 10, -9, 6)
    oval(c, 10, 0, 5, 11, '#21152f')
    oval(c, 11, 0, 3 + wind * 4, 5 + wind * 4, hue, 1)
    if (force > 0) {
      c.translate(19, 0)
      c.scale(1.7 * force, 1.7 * force)
      star(c, '#ffef87')
    }
  } else if (k === 'rain' || k === 'flood') {
    c.rotate(-m.aim)
    c.translate(0, -29 - 19 * wind)
    c.rotate(m.time * 6)
    const size = wind + force
    c.scale(0.35 + size, 0.35 + size)
    ring(c, 18, hue, 3, 0.8)
    star(c, k === 'flood' ? '#adff36' : hue)
  } else if (k === 'burst') {
    c.rotate(-m.aim)
    ring(c, 44 + Math.sin(m.time * 42) * 3, '#ff433b', 4)
    c.fillStyle = '#fff9b5'
    c.strokeStyle = '#430e30'
    c.lineWidth = 5
    c.font = '32px "Lilita One",sans-serif'
    c.textAlign = 'center'
    c.strokeText('!', 0, -38)
    c.fillText('!', 0, -38)
  } else if (k === 'leap' || k === 'dig') {
    c.rotate(-m.aim)
    c.translate(0, 30)
    c.scale(1, 0.34)
    ring(c, 39 + wind * 8, '#fff4c5', 3, 0.88)
  }
  c.restore()
}
// Cache the outlined pieces at 2x resolution. Updating a fragment only
// requires one transformed blit, even when hundreds are active at once.
const stamps = new Map<string, HTMLCanvasElement>()
function stamp(kind: FragmentKind, color: string) {
  const key = kind === 'spark' || kind === 'limb' ? kind + color : kind
  const saved = stamps.get(key)
  if (saved) return saved
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!
  c.translate(32, 32)
  c.scale(2, 2)
  switch (kind) {
    case 'dust':
      oval(c, 0, 0, 12, 9, '#fff1c8', 0)
      break
    case 'bone':
      c.scale(0.65, 0.65)
      bone(c)
      break
    case 'limb':
      oval(c, -4, 0, 8, 5, color)
      oval(c, 4, 0, 5, 6, '#d81642')
      oval(c, 7, 0, 4, 2, '#ffefc3', 1)
      break
    case 'eye':
      c.scale(0.72, 0.72)
      pupil(c)
      break
    case 'tooth':
      shape(c, '#ffefdb', -5, -4, 4, -4, 3, 7, -4, 4)
      break
    case 'bubble':
      oval(c, 0, 0, 7, 7, '#adff4b80', 1)
      oval(c, 1, -3, 3, 2, '#edffbc', 0)
      break
    case 'spark':
      c.scale(0.62, 0.62)
      star(c, color)
  }
  stamps.set(key, canvas)
  return canvas
}
export function drawFragments(c: Pen, pool: Pools['Fragments'], gore: number) {
  for (let i = 0; i < pool.count; i++) {
    const q = pool.entries[i],
      kind = q.kind
    if ((!gore && (kind === 'limb' || kind === 'bone')) || (gore < 2 && kind === 'eye')) continue
    const age = 1 - q.ttl / q.duration
    c.save()
    c.translate(q.x, q.y - q.z)
    c.rotate(q.angle)
    c.globalAlpha = kind === 'dust' ? 0.54 * (1 - age) : Math.min(1, q.ttl * 6)
    const size = q.size * (kind === 'dust' ? 0.33 + age : 1)
    if (kind === 'confetti') {
      c.fillStyle = q.color
      c.fillRect(-3 * size, -6 * size, 6 * size, 11 * size * Math.cos(q.angle))
    } else c.drawImage(stamp(kind, q.color), -16 * size, -16 * size, 32 * size, 32 * size)
    c.restore()
  }
}
