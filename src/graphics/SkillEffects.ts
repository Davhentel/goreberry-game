import { articulated } from './Rig'
import type { Target } from '../engine/HeroPowers'
import type { SkillCombat } from '../engine/SkillCombat'
import type { Projectile, SkillEffect, Source } from '../engine/ObjectPool'
import { axe, bone, bun, dagger, muffin, oval, pupil, ring, shape, skull, star } from './HeroEffects'
type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2
const ink = '#200f25'
const palette: Partial<Record<Source, string>> = {
  spark: '#ff7b32',
  fireballs: '#ff703b',
  solar: '#ffbf31',
  feet: '#ff6b23',
  aura: '#ff6626',
  nova: '#ff8033',
  gas: '#91eb55',
  swamp: '#81ff38',
  puddle: '#aeff36',
  trap: '#aae241',
  acid: '#c3fe49',
  ghost: '#dfa2ff',
  cage: '#ffecb6',
  rain: '#ff7171',
  execute: '#ff7161',
  scaffold: '#ff3744',
  static: '#ffee53',
  lightning: '#90cbff',
  orbs: '#6bd4ff',
  zeus: '#ffd65c',
  tesla: '#85ffff',
  hole: '#ba80ff',
  vortex: '#fa5077',
  dracula: '#fd5284',
  grinder: '#ff5562',
  tornado: '#dcd8ff',
  frost: '#76cfff',
  shatter: '#a6e8ff',
  morgue: '#84e9ff',
  icicles: '#77eaff',
  freeze: '#89daff',
  bubble: '#8bf8eb',
  bunker: '#ffe1a3',
  hook: '#ffd692',
  thorns: '#fe7872',
  laser: '#fb5952',
  deathStar: '#e195ff',
  critBurst: '#ffbf56',
  immortal: '#ffc847',
  finale: '#ff2848',
  fountain: '#ff4075',
  supernova: '#ffba37',
  nuke: '#f7ff53',
  glitch: '#20fff2',
  rewind: '#8ffeff',
  bulletTime: '#adc5ff',
  sect: '#9fff7b',
  drones: '#ff78d1',
}
const color = (source: Source) => palette[source] ?? '#ffd371'

function saw(c: Pen, t: number) {
  c.save()
  c.rotate(t * 10)
  for (let i = 0; i < 10; i++) {
    c.rotate(tau / 10)
    shape(c, '#e1dae1', 8, -4, 18, 0, 9, 4)
  }
  oval(c, 0, 0, 11, 11, '#aaacd4')
  oval(c, 0, 0, 5, 5, '#ff815e')
  c.restore()
}
function plush(c: Pen) {
  for (const d of [-1, 1]) {
    oval(c, d * 10, -10, 6, 6, '#eb76aa')
    oval(c, d * 10, -10, 3, 3, '#ffce99', 0)
  }
  oval(c, 0, 0, 14, 13, '#f28cb0')
  for (const d of [-1, 1]) oval(c, 6 * d, -1, 2.4, 3.8, ink, 1)
  oval(c, 0, 5, 5, 3, '#ffcfad', 1)
}
function guillotine(c: Pen) {
  for (const d of [-1, 1]) {
    c.fillStyle = '#87432c'
    c.fillRect(15 * d - 3, -24, 6, 48)
  }
  shape(c, '#eee8df', -15, -22, 15, -22, 15, 2, -15, 14)
  shape(c, '#e83554', -15, 9, 15, -2, 15, 3, -15, 14)
}
export function paintSkillShot(c: Pen, b: Projectile, t: number) {
  c.save()
  c.translate(b.x, b.y)
  c.rotate(Math.atan2(b.vy, b.vx))
  const hue = b.behavior === 'prism' ? 'hsl(' + Math.floor(230 * t + b.vx) + ' 100% 65%)' : color(b.behavior)
  shape(c, hue, -19, -3, 6, 0, -19, 3)
  switch (b.behavior) {
    case 'boomerang':
    case 'saw':
    case 'mill':
      saw(c, t)
      break
    case 'cookie':
      c.rotate(t * 6)
      muffin(c)
      break
    case 'eyes':
      pupil(c)
      break
    case 'shards':
      c.rotate(t * 9)
      bone(c)
      break
    case 'spider':
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6)
        shape(c, ink, 6, 0, 17, 5, 21, -4, 17, 2)
      }
      plush(c)
      break
    case 'arsenal':
      dagger(c)
      break
    case 'tesla':
      ring(c, 12, hue, 2)
      star(c, hue)
      break
    case 'glitch':
      c.fillStyle = hue
      c.fillRect(-6, -6, 12, 12)
      break
    default:
      oval(c, 0, 0, 9, 5, b.behavior === 'lord' ? '#ff466e' : hue)
      oval(c, 1, -1, 5, 2, '#fff6bd', 0)
  }
  c.restore()
}

export function paintFields(c: Pen, m: SkillCombat, t: number) {
  const pool = m.arena.pools.SkillEffects
  for (let i = 0; i < pool.count; i++) {
    const f = pool.entries[i]
    if (f.shape !== 'field' && f.shape !== 'fall') continue
    const hue = color(f.source)
    const r =
      f.source === 'swamp'
        ? f.radius * Math.min(1, 0.3 + f.duration - f.ttl)
        : f.source === 'nuke'
          ? 155
          : f.radius
    c.save()
    c.translate(f.x, f.y)
    c.globalAlpha = f.shape === 'fall' ? 1 : Math.min(1, f.ttl * 4)
    c.rotate(t)
    oval(c, 0, 0, r, r, hue + '36', 0)
    c.setLineDash([12, 6])
    ring(c, r, hue, 2)
    c.setLineDash([])
    if (f.shape === 'fall') {
      ring(c, r * (1 - f.ttl / f.duration), hue, 4)
      for (let n = 0; n < 4; n++) {
        c.rotate(tau / 4)
        shape(c, hue, r, 0, r + 11, -7, r + 11, 7)
      }
    } else if (['hole', 'vortex', 'tornado', 'grinder'].includes(f.source)) {
      oval(c, 0, 0, r * 0.48, r * 0.48, '#150c24be', 0)
      c.rotate(t * 4)
      for (let n = 0; n < 4; n++) {
        c.rotate(tau / 4)
        ring(c, r * (0.37 + n * 0.13), hue, 5, 0.31)
      }
      if (f.source === 'grinder' || f.source === 'tornado') {
        c.scale(2.6, 2.6)
        saw(c, t)
      } else if (f.source === 'hole') oval(c, 0, 0, 29, 29, '#080318')
    } else {
      for (let n = 0; n < 7; n++) {
        c.rotate(2.4)
        oval(c, r * Math.sqrt(n / 8), 0, 5, 3 + Math.sin(t * 5 + n) * 2, hue, 1)
      }
    }
    c.restore()
  }
}

export function paintAilments(c: Pen, e: Target, t: number) {
  c.save()
  c.translate(e.x, e.y)
  if (e.root > 0) {
    for (let i = -1; i <= 1; i++) {
      c.save()
      c.translate(i * 17, 0)
      c.rotate(Math.PI / 2)
      c.scale(2, 1)
      bone(c)
      c.restore()
    }
    ring(c, e.r + 8, '#ffe9b6', 3)
  }
  if (e.slow > 0) ring(c, e.r + 3, '#82dfff', 3)
  if (e.fragile > 0) {
    c.save()
    c.translate(e.r, -e.r)
    c.scale(0.65, 0.65)
    skull(c)
    c.restore()
  }
  if (e.stun > 0) {
    c.save()
    c.translate(0, -e.r - 11)
    c.rotate(t * 3)
    c.scale(0.64, 0.64)
    star(c, '#ffed59')
    c.restore()
  }
  for (let i = -1; i <= 1; i++) {
    const dy = 14 * Math.sin(t * 6 + i)
    if (e.burn > 0) shape(c, '#ff923f', i * 9 - 6, 16, i * 9, -4 + dy, i * 9 + 5, 16)
    if (e.poison > 0) oval(c, i * 13, dy, 4, 4, '#a8ff63', 1)
    if (e.bleeding > 0) oval(c, i * 10, 8 + dy, 2.8, 6, '#ff2155', 1)
  }
  c.restore()
}

function beam(c: Pen, f: SkillEffect, t: number) {
  const len = Math.hypot(f.vx, f.vy)
  c.rotate(Math.atan2(f.vy, f.vx))
  if (f.source === 'rainbow') {
    const stripes = ['#ff2b65', '#ff8823', '#ffee38', '#52ffaf', '#60bcff', '#af77ff']
    c.globalAlpha *= 0.73
    for (let i = 0; i < 6; i++) {
      c.fillStyle = stripes[i]
      c.fillRect(0, (i - 3) * 13, len, 14)
    }
    return
  }
  c.beginPath()
  c.moveTo(0, 0)
  if (['lightning', 'tesla', 'orbs', 'zeus', 'static'].includes(f.source))
    for (let i = 1; i < 10; i++)
      c.lineTo((len * i) / 10, Math.sin(i * 12.3 + t * 18) * 13 * (i % 2 ? 1 : -1))
  c.lineTo(len, 0)
  c.lineWidth = f.radius * 1.6
  c.strokeStyle = color(f.source)
  c.stroke()
  c.lineWidth = 2
  c.strokeStyle = '#fffeed'
  c.stroke()
  if (f.source === 'hook') {
    c.translate(len, 0)
    ring(c, 14, ink, 5, 0.8)
  }
}
function flash(c: Pen, f: SkillEffect, t: number, gore: number) {
  const u = 1 - f.ttl / f.duration
  const hue = color(f.source)
  if (f.shape === 'fall') {
    c.translate(0, -f.z)
    c.scale(1.35, 1.35)
    if (f.source === 'nuke') {
      c.scale(2, 2)
      plush(c)
      ring(c, 18, '#eeff00', 2)
    } else if (f.source === 'rain') guillotine(c)
    else if (f.source === 'acid') oval(c, 0, 0, 7, 18, hue)
    else muffin(c)
    return
  }
  c.globalAlpha = Math.min(1, 2 * (1 - u))
  if (f.shape === 'beam') {
    beam(c, f, t)
    return
  }
  const r = Math.sqrt(u) * f.radius
  ring(c, r, hue, 4)
  if (f.source === 'execute' || f.source === 'rain') {
    c.scale(1.6, 1.6)
    guillotine(c)
  }
  if (f.source === 'curse') {
    c.font = '22px "Lilita One",sans-serif'
    c.fillStyle = '#fc98e6'
    c.fillText('Ha!', 0, -r)
  }
  if (f.source === 'glitch') {
    for (let j = 0; j < 12; j++) {
      c.fillStyle = j % 2 ? '#ff469766' : '#42fffc66'
      c.fillRect((-r / 2) * Math.sin(j + t * 29), r * Math.sin(j), r, 5)
    }
  }
  if (f.source === 'nuke' || f.source === 'supernova') {
    oval(c, 0, 0, r, r, hue + '3a', 0)
    ring(c, r * 0.66, '#ff8b38', 8)
  }
  if (f.source === 'freeze' || f.source === 'rewind') {
    c.rotate(-u * tau)
    ring(c, 42, hue, 4)
    shape(c, '#fff8d5', -3, 0, 0, -40, 4, -3, 29, 3, 1, 6)
  }
  if (
    [
      'finale',
      'fountain',
      'morgue',
      'shatter',
      'solar',
      'nova',
      'revenge',
      'critBurst',
      'nuke',
      'supernova',
    ].includes(f.source)
  ) {
    c.rotate(t * 2)
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12)
      c.save()
      c.translate(r, 0)
      if (gore === 2 && f.source === 'finale' && i % 3 === 0) pupil(c)
      else shape(c, hue, -12, -6, 14, 0, -12, 6)
      c.restore()
    }
  }
}
export function paintSkills(c: Pen, m: SkillCombat, t: number, hero: HTMLImageElement, gore: number) {
  const {
    p,
    arena: { pools },
  } = m
  if (m.freeze > 0) {
    c.save()
    c.fillStyle = '#539bff35'
    c.fillRect(0, 0, c.canvas.width * 4, c.canvas.height * 4)
    c.restore()
  }
  c.save()
  c.translate(p.x, p.y)
  if (m.shields || m.protected) {
    const hue = m.protected ? '#ffe479' : '#76f7f1'
    oval(c, 0, 0, 51, 51, hue + '28', 0)
    ring(c, 51, hue, 3)
    for (let i = 0; i < m.shields; i++) oval(c, 16 * i - 8 * (m.shields - 1), 40, 6, 6, hue)
  }
  if (m.v.bunker)
    for (let i = 0; i < 10; i++) {
      c.save()
      c.rotate((i * tau) / 10 + t)
      c.translate(80, 0)
      skull(c)
      c.restore()
    }
  c.restore()
  for (let i = 0; i < pools.Satellites.count; i++) {
    const s = pools.Satellites.entries[i],
      hue = color(s.source)
    c.save()
    c.translate(s.x, s.y)
    switch (s.source) {
      case 'mirror':
      case 'clones':
        c.globalAlpha = 0.66
        c.translate(-6 * s.anim.kick * Math.cos(s.anim.aim), 20 - 3 * Math.abs(s.anim.stride))
        c.scale(s.anim.facing, 1 - s.anim.wind * 0.16)
        if (hero.naturalWidth) articulated(c, hero, 44, 55, s.anim, 0.51, 0.81)
        else skull(c, '#c964fc')
        break
      case 'axes':
      case 'crown':
      case 'arsenal':
        c.rotate(t * 9)
        if (s.source === 'crown') saw(c, t)
        else if (s.source === 'axes') axe(c)
        else dagger(c)
        break
      case 'drones':
      case 'wing':
        c.scale(1 + 0.21 * s.anim.wind, 1 + s.anim.kick * 0.27)
        for (const d of [-1, 1]) {
          c.save()
          c.rotate(d * Math.sin(16 * t))
          oval(c, d * 15, -4, 12, 6, '#efffff')
          c.restore()
        }
        if (s.source === 'wing') bun(c)
        else plush(c)
        break
      case 'undead':
      case 'sect':
        c.translate(
          s.anim.kick * 8 * Math.cos(s.anim.aim),
          -7 * Math.abs(s.anim.stride) + s.anim.wind * 5,
        )
        skull(c, s.source === 'sect' ? '#89ff43' : '#c976ff')
        c.translate(0, 17)
        bone(c)
        break
      case 'deathStar':
        pupil(c)
        ring(c, 16, hue)
        break
      case 'icicles':
        c.rotate(t * 5)
        shape(c, hue, 0, -20, 9, 6, 0, 18, -9, 6)
        break
      case 'guard':
        shape(c, '#91eaff', 0, -16, 16, -11, 11, 7, 0, 19, -11, 7, -16, -11)
        star(c, '#ffee64')
        break
      default:
        oval(c, 0, 0, 13, 13, hue)
        c.rotate(t * 4)
        star(c, '#fffde8')
    }
    c.restore()
  }
  for (let i = 0; i < pools.SkillEffects.count; i++) {
    const f = pools.SkillEffects.entries[i]
    if (f.shape === 'field') continue
    c.save()
    c.translate(f.x, f.y)
    flash(c, f, t, gore)
    c.restore()
  }
}
