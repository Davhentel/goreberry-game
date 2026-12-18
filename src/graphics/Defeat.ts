import type { Power } from '../data/characters'
import type { Point } from '../engine/HeroPowers'
import type { Foe } from '../engine/Enemies'
import { enemies } from '../data/enemies'
import { easeOut, smooth, saturate } from './AnimationSystem'
import { width, height, type Art } from './Rig'
import { axe, bone, bun, oval, ring, shape, skull, star } from './HeroEffects'
type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2

function puppy(c: Pen, u: number) {
  c.save()
  c.translate(0, -12 * Math.abs(Math.sin(u * 11)))
  c.save()
  c.translate(-13, 10)
  c.rotate(Math.sin(34 * u) * 0.85)
  oval(c, -6, -4, 9, 4, '#c68646')
  c.restore()
  oval(c, 0, 9, 15, 12, '#ca8347')
  for (const d of [-1, 1]) oval(c, 10 * d, 18, 6, 4, '#ffe0a2')
  c.rotate(0.28 * Math.sin(u * 9))
  oval(c, 0, -6, 20, 17, '#e29a50')
  for (const d of [-1, 1]) {
    oval(c, 18 * d, -7, 7, 14, '#713938')
    oval(c, 8 * d, -7, 4, 5, '#221423')
    oval(c, 8 * d + 1, -9, 1.5, 2, 'white', 0)
  }
  oval(c, 0, 3, 10, 7, '#ffe2ab', 1)
  oval(c, 0, 8, 4, 5, '#ff7783', 1)
  oval(c, 0, -1, 5, 3, '#25151b')
  c.restore()
}
function cloud(c: Pen, t: number) {
  const rise = easeOut(t * 1.6)
  c.save()
  c.scale(rise, rise)
  c.globalAlpha = 1 - smooth((t - 0.68) * 3.1)
  c.fillStyle = '#ff9d18'
  c.fillRect(-18, -87, 36, 82)
  for (let i = 0; i < 5; i++) {
    const y = -15 * i - 12
    oval(c, 0, y, 20 - i, 19, '#ff7b32', 0)
    oval(c, 0, y, 12 - i, 16, '#ffe75a', 0)
  }
  oval(c, 0, -5, 59, 12, '#f7702c')
  oval(c, 0, -8, 45, 7, '#ffdb4d', 0)
  for (let i = -2; i <= 2; i++) {
    const x = i * 25,
      y = -90 + 6 * i * i
    oval(c, x, y, 32, 31 + 3 * Math.sin(i + t * 17), '#ee4c23')
    oval(c, x, y + 4, 24, 21, '#ffb129', 0)
    oval(c, x, y + 6, 15, 15, '#ffef7e', 0)
  }
  c.translate(0, -86)
  c.scale(1.7, 1.7)
  skull(c, '#801632')
  c.restore()
}
function drawSlice(
  c: Pen,
  im: Art,
  w: number,
  h: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
) {
  const iw = width(im),
    ih = height(im)
  if (!iw) return
  c.drawImage(
    im,
    left * iw,
    top * ih,
    (right - left) * iw,
    (bottom - top) * ih,
    w * (left - 0.5),
    h * (top - 1),
    (right - left) * w,
    (bottom - top) * h,
  )
}

export function paintDefeat(c: Pen, p: Point, im: Art, power: Power, u: number, gore: number) {
  const h = 76,
    w = width(im) ? (h * width(im)) / height(im) : 66
  const t = saturate((u - 0.17) / 0.83),
    out = easeOut(t),
    fall = smooth(t)
  c.save()
  c.translate(p.x, p.y + 26)
  if (gore === 0) {
    // In Cuki mode the intact character squashes out in a candy-coloured puff.
    const size = 1 - fall * 0.82
    c.save()
    c.globalAlpha = 1 - fall
    c.translate(0, -30 * Math.sin(t * Math.PI))
    c.scale(size * (1 + 0.42 * Math.sin(u * 15)), size)
    drawSlice(c, im, w, h, 0, 0, 1, 1)
    c.restore()
    for (let i = 0; i < 7; i++) {
      const angle = (tau * i) / 7
      c.save()
      c.globalAlpha = 1 - fall
      c.translate(Math.cos(angle) * out * 56, -38 + Math.sin(angle) * out * 43)
      c.scale(0.35 + t * 0.28, 0.35 + t * 0.28)
      if (t > 0) star(c, ['#ffd974', '#ff96d9', '#7cebdc'][i % 3])
      c.restore()
    }
    c.restore()
    return
  }
  if (u < 0.17) {
    const stress = Math.sin((u / 0.17) * Math.PI)
    c.save()
    c.scale(1 + stress * 0.19, 1 - stress * 0.15)
    c.rotate(0.06 * Math.sin(u * 150))
    drawSlice(c, im, w, h, 0, 0, 1, 1)
    c.restore()
  }
  switch (power) {
    case 'napalm':
      if (u <= 0.17) {
        c.rotate(-0.25)
        for (let i = -1; i <= 1; i++)
          shape(c, '#f52a37', i * 9 - 5, -44, i * 9 + 4, -44, i * 9 + 4, -12, i * 9 - 5, -12)
        c.fillStyle = '#452034'
        c.fillRect(-15, -33, 30, 7)
        c.translate(0, -52)
        c.rotate(23 * u)
        star(c, '#ffdb49')
      } else cloud(c, t)
      break
    case 'palm': {
      if (!t) break
      c.save()
      c.scale(1, 0.97 - 0.79 * fall)
      drawSlice(c, im, w, h, 0, 0.46, 1, 1)
      c.restore()
      // Two diminishing bounces, with a squash at each landing.
      const lift =
        t < 0.51
          ? Math.sin((t / 0.51) * Math.PI) * 93
          : t < 0.82
            ? Math.sin(((t - 0.51) / 0.31) * Math.PI) * 36
            : Math.sin(((t - 0.82) / 0.18) * Math.PI) * 10
      c.translate((p.x > 150 ? -1 : 1) * 94 * t, -18 - lift - 41 * (1 - out))
      c.rotate(t * tau * 2.15)
      c.scale(lift < 6 ? 1.13 : 1, lift < 6 ? 0.82 : 1)
      c.translate(0, h * 0.77)
      drawSlice(c, im, w, h, 0.25, 0, 0.75, 0.46)
      break
    }
    case 'totem':
      if (t) {
        c.save()
        c.rotate(fall * 1.46)
        c.scale(1, 1 - fall * 0.55)
        drawSlice(c, im, w, h, 0, 0.6, 1, 1)
        c.restore()
        c.translate(0, -39 - 36 * out)
        c.rotate(Math.sin(t * 9) * 0.35)
        c.globalAlpha = 1 - smooth((t - 0.76) * 4)
        c.scale(1 + out * 0.25, 1 + out * 0.25)
        c.translate(0, h * 0.71)
        drawSlice(c, im, w, h, 0.06, 0, 0.85, 0.58)
        c.translate(0, -h * 0.71)
        ring(c, 35 + out * 9, '#a4ff91', 3)
      }
      break
    case 'rage':
      if (t) {
        for (const d of [-1, 1]) {
          c.save()
          c.translate(d * 52 * fall, 9 * fall)
          c.rotate(d * 0.68 * fall)
          drawSlice(c, im, w, h, d === 1 ? 0.5 : 0, 0, d === 1 ? 1 : 0.5, 1)
          if (gore) {
            c.fillStyle = '#bd0c36'
            c.fillRect(-1, -55, gore === 2 ? 7 : 3, 44)
            if (gore === 2) oval(c, 5, -12, 6, 9, '#e02848', 0)
          }
          c.restore()
        }
      }
      c.translate(0, -139 + 110 * easeOut(u * 5) + 23 * fall)
      c.rotate(Math.PI * 0.5)
      axe(c)
      break
    case 'dodge':
      if (t) {
        c.globalAlpha = 1 - smooth((t - 0.68) * 3)
        c.translate(0, -37 - 38 * out)
        c.rotate(Math.sin(15 * t) * 0.22)
        ring(c, 55 * out, '#ffbaeb', 4)
        c.font = '34px "Lilita One",sans-serif'
        c.textAlign = 'center'
        c.lineWidth = 7
        c.strokeStyle = '#33102f'
        c.fillStyle = '#ff91cc'
        c.strokeText('Ha-ha!', 0, 9)
        c.fillText('Ha-ha!', 0, 9)
      }
      break
    case 'split':
      if (t) {
        c.save()
        c.scale(1 + 0.26 * fall, 1 - 0.84 * fall)
        drawSlice(c, im, w, h, 0, 0, 1, 1)
        c.restore()
      }
      for (let i = -2; i <= 2; i++) {
        c.save()
        c.translate(i * 10, -35 + 26 * fall)
        c.rotate(i * 0.42 - Math.PI / 2)
        c.translate(17 + 116 * (1 - easeOut(u * 4 + i * 0.06)), 0)
        bone(c)
        shape(c, '#ffdc96', -9, 6, -23, 0, -9, -6)
        c.restore()
      }
      break
    case 'rabbits':
      if (t) {
        c.save()
        c.globalAlpha = 0.83 * (1 - fall)
        c.translate(0, -104 * out)
        drawSlice(c, im, w, h, 0, 0, 1, 1)
        c.restore()
        for (const d of [-1, 0, 1]) {
          c.save()
          c.translate(35 * d * out, -11 - 31 * Math.abs(Math.sin(10 * t + d)))
          c.rotate(d * 0.31)
          bun(c)
          c.restore()
        }
        c.translate(0, -56 + 20 * fall)
        c.rotate(Math.sin(t * 21))
        bone(c)
      }
      break
    case 'beast':
      if (t) {
        const morph = smooth(t * 2.75)
        if (morph < 1) {
          c.save()
          c.scale(1 - morph, 1 - morph)
          drawSlice(c, im, w, h, 0, 0, 1, 1)
          c.restore()
        }
        c.translate(0, -18 * morph)
        c.scale(morph, morph)
        puppy(c, t)
      }
      break
    case 'plague':
      if (t) {
        oval(c, 0, -3, w * 0.7 * out, 16 * out, '#7cda36', 2)
        c.save()
        c.scale(1 + out * 0.28, 1 - smooth(t * 1.6))
        drawSlice(c, im, w, h, 0, 0.24, 1, 1)
        c.restore()
        c.translate(0, 53 * out - 38 * Math.sin(t * Math.PI))
        c.rotate(0.23 * Math.sin(10 * t))
        drawSlice(c, im, w, h, 0, 0, 1, 0.25)
      }
  }
  c.restore()
}

export const detonationTimes = [0.08, 0.27, 0.46, 0.62]
export function foeDefeat(c: Pen, e: Foe, im: Art, gore: number) {
  const boss = enemies[e.id].rank !== 'normal',
    u = e.anim.death
  const h = (e.r * 2.7 * height(im)) / Math.max(1, width(im), height(im)),
    w = (e.r * 2.7 * width(im)) / Math.max(1, width(im), height(im))
  const split = boss ? 0.62 : 0.14
  c.save()
  c.translate(0, h * 0.5)
  if (u < split) {
    c.rotate(Math.sin(47 * u) * 0.13)
    const pulse = 1 + 0.1 * Math.sin(31 * u)
    c.scale(pulse, 1 / pulse)
    drawSlice(c, im, w, h, 0, 0, 1, 1)
  } else {
    const t = (u - split) / (1 - split)
    c.globalAlpha = 1 - smooth(t)
    for (let i = 0; i < 4; i++) {
      const x = i % 2,
        y = i >> 1,
        d = x * 2 - 1
      c.save()
      c.translate(
        d * w * (gore === 2 ? 0.76 : 0.52) * easeOut(t),
        t * h * 0.52 - (1.2 - y * 0.66) * h * Math.sin(t * Math.PI),
      )
      c.rotate(d * t * (y ? 1.4 : 2.1))
      if (gore) {
        drawSlice(c, im, w, h, x * 0.5, y * 0.5, (x + 1) * 0.5, (y + 1) * 0.5)
        if (gore === 2) oval(c, -d * w * 0.12, -h * 0.44, 5 + t * 7, 2.7, '#c7193f', 0)
      } else {
        c.translate(0, -h * 0.5)
        star(c, i % 2 ? '#ff8bc5' : '#ffd35b')
      }
      c.restore()
    }
  }
  if (boss) {
    for (let i = 0; i < detonationTimes.length; i++) {
      const age = (u - detonationTimes[i]) / 0.33
      if (age < 0 || age >= 1) continue
      c.save()
      c.globalAlpha = 1 - smooth(age)
      c.translate(Math.sin(4 * i) * w * 0.31, -h * (0.28 + i * 0.15))
      const size = (i === 3 ? 4 : 2.3) * easeOut(age)
      c.scale(size, size)
      c.rotate(age * 1.32)
      ring(c, 17, '#ffde70', 2)
      star(c, '#ff6921')
      c.scale(0.65, 0.65)
      star(c, '#fff093')
      c.restore()
    }
  }
  c.restore()
}
