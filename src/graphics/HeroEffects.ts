import type { Power } from '../data/characters'
import type { HeroPowers, Point, Target } from '../engine/HeroPowers'
import type { Projectile } from '../engine/ObjectPool'

type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2
const ink = '#28112b'
export function oval(c: Pen, x: number, y: number, w: number, h: number, fill: string, border = 2) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (border) {
    c.strokeStyle = ink
    c.lineWidth = border
    c.stroke()
  }
}
export function shape(c: Pen, fill: string, ...points: number[]) {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.lineWidth = 2
  c.strokeStyle = ink
  c.lineJoin = 'round'
  c.stroke()
}
export function ring(c: Pen, r: number, color: string, width = 2, fraction = 1) {
  c.beginPath()
  c.arc(0, 0, r, 0, tau * fraction)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
export function skull(c: Pen, eyes = '#471936') {
  oval(c, 0, 0, 12, 10, '#fff2c8')
  for (const d of [-1, 1]) {
    oval(c, d * 5, 0, 3.8, 4, eyes, 1)
    oval(c, d * 2, 9, 2, 3, '#fff2c8', 1)
  }
}
export function bun(c: Pen) {
  for (const d of [-1, 1]) {
    c.save()
    c.rotate(d * 0.32)
    oval(c, 0, -13, 4, 12, '#fff2fa')
    oval(c, 0, -15, 2, 7, '#cf76f8', 0)
    c.restore()
  }
  skull(c, '#ad58ff')
}
export function bone(c: Pen) {
  shape(c, '#fff5cf', -11, -3, 11, -3, 11, 3, -11, 3)
  for (const x of [-11, 11]) {
    oval(c, x, -3, 4, 4, '#fff5cf', 1)
    oval(c, x, 3, 4, 4, '#fff5cf', 1)
  }
}
export function muffin(c: Pen) {
  shape(c, '#e5912c', -12, -2, 12, -2, 8, 12, -8, 12)
  for (let i = -1; i <= 1; i++) oval(c, 7 * i, -5, 6, 6, '#ffb8cd', 1)
  oval(c, 0, -10, 8, 6, '#ffcee0')
  oval(c, 1, -17, 4, 4, '#ff2146', 1)
}
export function axe(c: Pen) {
  shape(c, '#b16c40', -3, -20, 3, -20, 3, 19, -3, 19)
  shape(c, '#d7e8f4', -16, -20, -7, -13, 7, -13, 16, -20, 18, -1, 8, -6, -8, -6, -18, -1)
  oval(c, 0, -10, 3, 3, '#ffcf68')
}
function moon(c: Pen) {
  c.beginPath()
  c.arc(0, 0, 16, 0.3, 5.25)
  c.bezierCurveTo(-6, -8, 1, 7, 16, 5)
  c.fillStyle = '#ffde71'
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 2
  c.stroke()
}
function chi(c: Pen) {
  oval(c, 0, 0, 13, 13, '#fff3b1')
  c.beginPath()
  c.arc(0, 0, 12, 0, Math.PI)
  c.arc(-6, 0, 6, Math.PI, 0)
  c.arc(6, 0, 6, Math.PI, 0, true)
  c.fillStyle = ink
  c.fill()
  oval(c, -6, 0, 2, 2, '#fff2ae', 0)
  oval(c, 6, 0, 2, 2, ink, 0)
}
export function dagger(c: Pen) {
  shape(c, '#dfa453', -14, -2, -1, -2, -1, 2, -14, 2)
  shape(c, '#f2dbff', -3, -6, 16, 0, -3, 6)
  oval(c, -4, 0, 2, 8, '#ff7bde', 1)
}
export function star(c: Pen, color: string) {
  shape(c, color, 0, -14, 4, -4, 12, 0, 4, 4, 0, 14, -4, 4, -12, 0, -4, -4)
}
function centipede(c: Pen, t: number) {
  for (let i = 9; i >= 0; i--) {
    const x = -i * 9,
      y = Math.sin(18 * t - i * 0.7) * 5
    c.strokeStyle = '#bcff95'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(x - 6, y - 10)
    c.lineTo(x, y)
    c.lineTo(x - 6, y + 10)
    c.stroke()
    oval(c, x, y, 6, 6, '#52d85e')
  }
  skull(c, '#53ed74')
}
export function pupil(c: Pen) {
  oval(c, 0, 0, 9, 9, '#fff2dc')
  oval(c, 2, 0, 5, 5, '#57d5a5', 1)
  oval(c, 3, 0, 3, 3, ink, 0)
}

export function paintShot(c: Pen, b: Projectile, power: Power, color: string, t: number) {
  c.save()
  c.translate(b.x, b.y)
  c.scale(b.radius / 7, b.radius / 7)
  c.rotate(Math.atan2(b.vy, b.vx))
  c.fillStyle = color + 'ad'
  c.beginPath()
  c.moveTo(-35, 0)
  c.lineTo(0, -6)
  c.lineTo(0, 6)
  c.fill()
  if (b.kind === 'muffin') {
    c.rotate(t * 10)
    muffin(c)
  } else if (b.kind === 'centipede') {
    centipede(c, t)
  } else {
    c.scale(0.72, 0.72)
    switch (power) {
      case 'palm':
        c.rotate(t * 9)
        chi(c)
        break
      case 'totem':
      case 'rabbits':
        skull(c, color)
        break
      case 'rage':
        c.rotate(t * 13)
        axe(c)
        break
      case 'dodge':
        if (b.kind === 'bleed') {
          c.scale(1.6, 1.6)
          ring(c, 14, color)
        }
        dagger(c)
        break
      case 'split':
        if (b.kind === 'bone') {
          ring(c, 16, '#ffef9a')
          bone(c)
        } else shape(c, '#fff2c2', -13, -4, 12, 0, -13, 4, -9, 0)
        break
      case 'beast':
        moon(c)
        break
      case 'plague':
        oval(c, 0, 0, 9, 9, '#8de346')
        oval(c, 2, -3, 3, 3, '#fff', 0)
        break
      case 'napalm':
        oval(c, 0, 0, 10, 9, '#ff5325')
        oval(c, 2, 0, 6, 5, '#fff3a1', 0)
    }
  }
  c.restore()
}

export function paintGround(c: Pen, powers: HeroPowers, t: number) {
  const pole = powers.totem
  if (pole.ttl > 0) {
    c.save()
    c.translate(pole.x, pole.y)
    c.globalAlpha = Math.min(1, pole.ttl * 3)
    oval(c, 0, 0, pole.radius, pole.radius, '#65d41950', 0)
    c.setLineDash([12, 8])
    c.lineDashOffset = -t * 30
    ring(c, pole.radius, '#c7fc50', 3)
    c.setLineDash([])
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4,
        r = Math.sqrt(i) * 33
      oval(c, Math.cos(angle) * r, Math.sin(angle) * r, 8 + 4 * Math.sin(i + 3 * t), 5, '#bcff7199', 0)
    }
    shape(c, '#8e552b', -7, 4, 7, 4, 12, -57, -12, -57)
    c.translate(0, -52 + Math.sin(5 * t) * 3)
    c.scale(1.6, 1.6)
    shape(c, '#ffe9b8', -7, 0, -17, -14, -13, -2, 13, -2, 17, -14, 7, 0)
    skull(c, '#84ef35')
    c.restore()
  }
  const p = powers.arena.player
  if (powers.rage || powers.beast || powers.evaded || powers.cast) {
    c.save()
    c.translate(p.x, p.y + 22)
    c.scale(1, 0.38)
    c.rotate(t * 3)
    c.setLineDash([12, 6])
    ring(c, 46 * powers.size, powers.arena.hero.color, 5)
    c.restore()
  }
}

export function paintStatus(c: Pen, e: Target, power: Power, t: number) {
  if (!e.stacks) return
  c.save()
  c.translate(e.x, e.y)
  if (power === 'plague') {
    c.font = 'bold 15px "Nunito",sans-serif'
    c.textAlign = 'center'
    c.lineWidth = 4
    c.strokeStyle = ink
    c.fillStyle = '#acff60'
    c.strokeText('×' + e.stacks, 0, -e.r * 1.6 - 4)
    c.fillText('×' + e.stacks, 0, -e.r * 1.6 - 4)
  }
  for (let i = 0; i < 5; i++) {
    const phase = (i * 0.39 + t * 1.7) % 1
    const x = Math.sin(2 * t + i * 5) * e.r
    if (power === 'napalm') {
      const y = e.r * (1 - phase)
      shape(c, '#ff6926', x - 6, y, x, y - 18 - phase * 10, x + 6, y)
      oval(c, x, y - 4, 4, 6, '#ffec56', 0)
    } else if (power === 'dodge') oval(c, x, e.r * phase, 2, 5, '#ff5081', 1)
    else oval(c, x, -e.r * phase, 4, 4, '#abff52', 1)
  }
  c.restore()
}

export function paintPowers(c: Pen, powers: HeroPowers, t: number, gore: number) {
  const { player: p, hero, pools } = powers.arena
  for (let i = 0; i < powers.bunnyCount; i++) {
    const b = powers.bunnies[i]
    c.save()
    c.translate(b.x, b.y)
    oval(c, 0, 9, 12, 5, '#21112399', 0)
    c.translate(0, -Math.abs(Math.sin(t * 7 + i)) * 10)
    c.rotate(Math.sin(t * 8 + i) * 0.15)
    bun(c)
    c.restore()
  }
  if (powers.whirlwind > 0) {
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(p.x, p.y)
      c.rotate((i * tau) / 3 + 9 * t)
      ring(c, 111, '#ffbd7099', 6, 0.22)
      c.translate(111, 0)
      c.rotate(3 * t)
      axe(c)
      c.restore()
    }
  }
  for (let i = 0; i < pools.Effects.count; i++) {
    const f = pools.Effects.entries[i],
      u = 1 - f.ttl / f.duration,
      r = f.radius * Math.sqrt(u)
    c.save()
    c.translate(f.x, f.y)
    c.globalAlpha = Math.min(1, (1 - u) * 2)
    c.rotate(0.4 * u)
    switch (f.kind) {
      case 'fire':
      case 'acid':
      case 'summon': {
        const fire = f.kind === 'fire'
        oval(c, 0, 0, r, r, fire ? '#ff500458' : '#66ec4050', 0)
        ring(c, r, fire ? '#ffda48' : '#bcff77', 6)
        for (let n = 0; n < 12; n++) {
          c.rotate(tau / 12)
          oval(c, r, 0, 6 + u * 5, 5, fire ? '#ff752e' : '#baff50', 1)
        }
        break
      }
      case 'palm': {
        ring(c, r, hero.color, 7)
        ring(c, r * 0.66, '#fff6dc', 3)
        const scale = 1 + u * 1.5
        c.scale(scale, scale)
        c.rotate(-0.27)
        for (let i = 0; i < 4; i++) oval(c, 8 * i - 12, -19 + Math.abs(i - 1) * 3, 3.8, 11, '#ffb432')
        oval(c, -19, -1, 6, 9, '#ffb432')
        oval(c, 0, 6, 17, 16, '#ffe45f')
        c.translate(0, 6)
        c.rotate(u * 5)
        chi(c)
        break
      }
      case 'wall':
      case 'chi':
      case 'split':
      case 'axe':
        ring(c, r, hero.color, 5)
        ring(c, r * 0.68, '#fff6dc', 2)
        if (f.kind === 'chi') {
          c.rotate(u * 5)
          chi(c)
        } else if (f.kind === 'wall') star(c, '#ffff94')
        break
      case 'quake':
        ring(c, r, '#ffd56d', 5)
        for (let n = 0; n < 11; n++) {
          c.rotate(tau / 11)
          c.beginPath()
          c.moveTo(20, 0)
          c.lineTo(0.5 * r, 15)
          c.lineTo(0.64 * r, 2)
          c.lineTo(r, 12)
          c.lineWidth = 6
          c.strokeStyle = ink
          c.stroke()
          c.lineWidth = 2
          c.strokeStyle = '#ffb632'
          c.stroke()
        }
        break
      case 'claw':
      case 'bite':
      case 'blood':
      case 'dodge':
        c.rotate(u * 4)
        for (let n = 0; n < 3; n++) {
          ring(c, r - n * r * 0.11, n === 1 ? '#fff' : hero.color, 5, 0.25)
          c.rotate(tau / 3)
        }
        break
      case 'bones':
        for (let n = 0; n < 8; n++) {
          c.rotate(tau / 8)
          c.save()
          c.translate(r, 0)
          c.rotate(u * 6)
          if (n % 2 && gore === 2) pupil(c)
          else bone(c)
          c.restore()
        }
    }
    c.restore()
  }
}

// A different final gag for each character. Drawn for a finite duration even at 10× speed.
export function paintDefeat(c: Pen, p: Point, power: Power, u: number, gore: number) {
  c.save()
  c.translate(p.x, p.y)
  const lift = Math.sin(u * Math.PI)
  for (let i = 0; i < 8; i++) {
    c.save()
    const a = (i * tau) / 8
    c.globalAlpha = Math.min(1, 4 - 4 * u)
    switch (power) {
      case 'napalm':
        c.translate((i - 3.5) * 22 * u, 130 * u * u - (115 + 25 * (i % 3)) * lift)
        c.rotate(i + 9 * u)
        muffin(c)
        break
      case 'palm':
        c.rotate(a + 5 * u)
        c.translate(lift * 94, 0)
        chi(c)
        break
      case 'totem':
        c.translate(Math.cos(a) * u * 112, -lift * (60 + 11 * i) + u * 65)
        c.rotate(a + u * 6)
        if (!i) skull(c, '#94ec64')
        else bone(c)
        break
      case 'rage':
        c.rotate(a)
        c.translate(130 * Math.abs(1 - 2 * u), 0)
        c.rotate(9 * u)
        axe(c)
        break
      case 'dodge':
        c.translate(Math.cos(a) * 115 * u, Math.sin(a) * 58 * u - 70 * u)
        c.rotate(0.3 * Math.sin(i + u * 10))
        c.fillStyle = '#ff8ae0'
        c.font = '24px "Lilita One",sans-serif'
        c.lineWidth = 4
        c.strokeStyle = ink
        c.strokeText('Ha!', 0, 0)
        c.fillText('Ha!', 0, 0)
        break
      case 'split':
        c.rotate(a)
        c.translate(25 + 130 * Math.max(0, 1 - u * 3), 0)
        bone(c)
        shape(c, '#ffcc7b', -12, 7, -24, 0, -12, -7)
        break
      case 'rabbits':
        c.translate(Math.cos(a) * 95 * u, -90 * Math.abs(Math.sin(u * 6 + i)) + 22)
        c.rotate(Math.sin(i + u * 6) * 0.5)
        bun(c)
        break
      case 'beast':
        c.translate(Math.cos(a) * 90 * lift, -110 * u + 38 * Math.sin(a) * lift)
        c.rotate(-u * 4)
        moon(c)
        break
      case 'plague':
        c.rotate(a)
        c.translate(145 * u, 0)
        if (i % 2 === 0) centipede(c, u)
        else oval(c, 0, 0, 9, 9, '#9bfb54')
    }
    c.restore()
  }
  if (gore === 2) {
    for (const d of [-1, 1]) {
      c.save()
      c.translate(d * 66 * u, 38 * u - 88 * lift)
      c.rotate(12 * u)
      pupil(c)
      c.restore()
    }
  }
  c.restore()
}
