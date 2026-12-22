import { heroView, type AnimationSystem } from './AnimationSystem'
import type { Foe } from '../engine/Enemies'
import { enemies } from '../data/enemies'
import { width, height, leadSide, articulated, heroRig, slash, joints, type Art } from './Rig'
import { foeDefeat } from './Defeat'
import { wings, warning, halo, aura, flying, rolling } from './ActorEffects'
import { star, ring } from './HeroEffects'
import { combatCrop, combatCutouts, maskBoss } from './BossMasks'
import { enemyAsset } from '../data/enemies'
import { asset, heroImage } from '../catalog'
import { heroes, views } from '../data/characters'
import type { HeroPowers } from '../engine/HeroPowers'
import { enemyVariant, miniCrestFrame } from './enemyVariants'

// Path2D caches are built only once per discovered miniboss, never per frame.
const crestPaths = new Map<number, Path2D>()
let crestFrame: Path2D | undefined
function paintMiniCrest(c: CanvasRenderingContext2D, id: number, crest: string, color: string) {
  let mark = crestPaths.get(id)
  if (!mark) {
    mark = new Path2D(crest)
    crestPaths.set(id, mark)
  }
  crestFrame ??= new Path2D(miniCrestFrame)
  c.save()
  c.translate(-13, -13)
  c.fillStyle = '#251329'
  c.strokeStyle = color
  c.lineWidth = 2
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.fill(crestFrame)
  c.stroke(crestFrame)
  c.lineWidth = 1.9
  c.stroke(mark)
  c.restore()
}

const cache = new Map<string, HTMLImageElement>()
export function picture(src: string, priority: 'auto' | 'low' = 'auto', fallback?: string) {
  let image = cache.get(src)
  if (!image) {
    image = new Image()
    image.fetchPriority = priority
    if (fallback && fallback !== src) {
      const loading = image
      loading.onerror = () => {
        loading.onerror = null
        loading.src = fallback
      }
    }
    image.src = src
    cache.set(src, image)
  } else if (priority === 'auto' && image.fetchPriority === 'low') image.fetchPriority = 'auto'
  return image
}
function heroPicture(id: number, view: string, priority: 'auto' | 'low' = 'auto') {
  return picture(heroImage(id, view), priority, heroImage(id, view, 'png'))
}
export function preloadHeroViews(id: number) {
  views.slice(1).forEach((view) => heroPicture(id, view, 'low'))
}
export function loadHero(id: number) {
  return views.map((view) =>
    heroPicture(id, view === 'action' && (id === 5 || id === 8) ? 'action-combat' : view),
  )
}
const skins = new Map<number, { art: HTMLCanvasElement; source: HTMLImageElement }>()
export function foeImage(id: number) {
  const cutout = combatCutouts.has(id - 32)
  const extended = combatCrop[id - 32] || cutout
    ? picture(asset('bosses/' + (id - 31) + '_combat.png'))
    : undefined
  const image = extended?.naturalWidth ? extended : picture(asset(enemyAsset(id)))
  if (id < 32 || !image.naturalWidth) return image
  const saved = skins.get(id)
  if (saved?.source === image) return saved.art
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const c = canvas.getContext('2d')!
  if (id < 52) {
    if (cutout && image === extended) c.drawImage(image, 0, 0)
    else maskBoss(c, image, id - 32, image === extended)
  }
  else {
    c.filter = enemyVariant(id)?.filter ?? 'none'
    c.drawImage(image, 0, 0)
  }
  skins.set(id, { art: canvas, source: image })
  return canvas
}

function silhouette(c: CanvasRenderingContext2D, color: string, view: number) {
  function ellipse(x: number, y: number, rx: number, ry: number, fill: string) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#1a0f14'
    c.stroke()
  }
  for (const d of [-1, 1]) {
    ellipse(9 * d, 23, 6, 9, '#43273b')
    ellipse(15 * d, view === 3 && d === 1 ? -6 : 11, 5, 8, color)
  }
  ellipse(0, 10, 14, 15, color)
  ellipse(0, -12, 21, 19, color)
  if (view === 2) return
  const x = view === 1 ? 10 : 0
  ellipse(x, -9, 16, 12, '#ffc595')
  for (const d of [-1, 1]) {
    if (view === 1 && d < 0) continue
    ellipse(x + 7 * d, -10, 3.8, 5, '#251422')
    ellipse(x + 7 * d + 1, -12, 1.8, 2, 'white')
  }
  c.beginPath()
  c.arc(x, -5, 4, 0, Math.PI)
  c.stroke()
}
export function fallbackImage(id: number, view: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')!
  c.translate(128, 128)
  c.scale(3.8, 3.8)
  silhouette(c, heroes[id].color, view)
  return canvas.toDataURL()
}
const masks = new WeakMap<Art, Map<string, HTMLCanvasElement>>()
function light(image: Art, color: string) {
  let variants = masks.get(image)
  if (!variants) {
    variants = new Map()
    masks.set(image, variants)
  }
  const saved = variants.get(color)
  if (saved) return saved
  const canvas = document.createElement('canvas')
  canvas.width = width(image)
  canvas.height = height(image)
  const c = canvas.getContext('2d')!
  c.drawImage(image, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = color
  c.fillRect(0, 0, canvas.width, canvas.height)
  variants.set(color, canvas)
  return canvas
}
function overlay(
  c: CanvasRenderingContext2D,
  image: Art,
  w: number,
  h: number,
  color: string,
  strength: number,
) {
  if (strength <= 0) return
  c.save()
  c.globalAlpha *= Math.min(1, strength)
  c.drawImage(light(image, color), -w / 2, -h, w, h)
  c.restore()
}
export function sprite(c: CanvasRenderingContext2D, e: Foe, gore: number) {
  const m = e.anim,
    image = foeImage(e.id),
    type = enemies[e.id],
    size = e.r * 2.7
  const iw = width(image),
    ih = height(image)
  if (!iw) {
    c.save()
    c.scale(size / 68, size / 68)
    silhouette(c, '#e62c44', 0)
    c.restore()
    return
  }
  const k = size / Math.max(iw, ih),
    w = iw * k,
    h = ih * k
  if (m.state === 'dead') {
    foeDefeat(c, e, image, gore)
    return
  }
  const fly = flying(e),
    roll = rolling(e)
  const charge = m.wind,
    force = m.kick
  const leap = m.gesture === 'leap' || m.gesture === 'dig'
  const inflate = m.gesture === 'fan' || m.gesture === 'ring' || m.gesture === 'burst'
  const scaleX = 1 + charge * (inflate ? 0.24 : 0.12) - force * 0.12
  const scaleY = 1 + charge * (leap ? -0.4 : inflate ? 0.16 : -0.12) + force * 0.14
  const hop = fly ? 6 + Math.sin(m.time * 7.5) * 4 : Math.abs(m.stride) * 3
  const lean = charge * 0.17 - force * 0.21
  c.save()
  c.translate(
    m.knockX * 11 - force * 8 * Math.cos(m.aim),
    m.knockY * 9 - hop - force * 8 * Math.sin(m.aim),
  )
  aura(c, e)
  if (fly) wings(c, e)
  c.save()
  // Several of the atlas drawings already face left.
  const defaultLeft =
    type.rank === 'boss'
      ? [7, 8, 9, 15, 17, 19].includes(type.skin)
      : [5, 11, 13, 14, 18, 24, 27, 28, 30].includes(type.skin)
  c.scale(m.facing * (defaultLeft ? -1 : 1), 1)
  if (roll) c.rotate(m.roll * m.facing)
  c.translate(0, h * 0.5)
  c.rotate(-lean + m.jolt * 0.2)
  c.scale(scaleX, scaleY)
  if (roll) c.drawImage(image, -w * 0.5, -h, w, h)
  else articulated(c, image, w, h, m, type.rank === 'boss' ? 0.43 : 0.51, 0.81, !fly)
  if (type.ai === 'burst' && type.rank === 'normal')
    overlay(
      c,
      image,
      w,
      h,
      '#ff0f17',
      (0.22 + 0.58 * charge) * (0.55 + 0.45 * Math.sin(m.time * (charge ? 39 : 12))),
    )
  if (e.phase > 1)
    overlay(c, image, w, h, halo[e.phase], m.shifting ? 0.48 + 0.32 * Math.sin(m.time * 47) : 0.15)
  overlay(c, image, w, h, '#fff', m.flash)
  // The cutout's muzzle is neutral while idle. Start this short flash only
  // when EnemyAI actually obtained a projectile from its bounded pool.
  if (type.skin === 30 && e.muzzleFlashRemaining > 0) {
    c.save()
    c.translate(-w * .245, -h * .285)
    const strength = Math.min(1, e.muzzleFlashRemaining / .1)
    c.globalAlpha *= strength
    c.scale(.75 + .35 * strength, .7 + .25 * strength)
    star(c, '#ff873b')
    c.scale(.48, .48)
    star(c, '#fff2a1')
    c.restore()
  }
  c.restore()
  warning(c, e)
  const variant = enemyVariant(e.id)
  if (variant?.crest) {
    c.translate(w * 0.42, -h * 0.43)
    paintMiniCrest(c, e.id, variant.crest, variant.badge)
  } else if (variant?.badge) {
    c.translate(w * 0.38, -h * 0.41)
    c.beginPath()
    c.moveTo(0, -5)
    c.lineTo(5, 0)
    c.lineTo(0, 5)
    c.lineTo(-5, 0)
    c.closePath()
    c.fillStyle = variant.badge
    c.fill()
    c.strokeStyle = '#211229'
    c.lineWidth = 1.6
    c.stroke()
  }
  c.restore()
}
// The bow/arrow and syringe extend well beyond these heroes' stance.
export function heroBodyAnchor(power: HeroPowers['arena']['hero']['power'], view: number) {
  if (power === 'split' && view === 3) return 0.38
  if (power === 'plague' && view === 1) return 0.43
  return 0.5
}
export function paintHero(
  c: CanvasRenderingContext2D,
  images: HTMLImageElement[],
  powers: HeroPowers,
  m: AnimationSystem,
  dx: number,
  dy: number,
) {
  const { player: p, hero } = powers.arena
  const wolf = powers.beast > 0
  const view = heroView(m, hero.power, wolf, dx, dy)
  const image = images[view].naturalWidth ? images[view] : images[0]
  const action = image === images[3]
  const orient = action ? leadSide(joints[hero.power]) : 1
  const face = m.active || action ? m.facing : dx < 0 ? -1 : 1
  const size = 74 * powers.size
  const tilt = m.wind * 0.08 - m.kick * 0.14
  const squash = 1 - 0.073 * m.wind + 0.088 * m.kick
  c.save()
  c.translate(
    p.x + 12 * m.knockX - 9 * m.kick * Math.cos(m.aim),
    p.y + 26 + 10 * m.knockY - Math.abs(m.stride) * 4 - 9 * m.kick * Math.sin(m.aim),
  )
  c.save()
  c.rotate(-tilt * face)
  c.scale((face * orient) / squash, squash)
  if (image.naturalWidth) {
    const w = Math.min(size * 1.48, (size * image.naturalWidth) / image.naturalHeight),
      h = (w * image.naturalHeight) / image.naturalWidth
    c.translate((0.5 - heroBodyAnchor(hero.power, image === images[view] ? view : 0)) * w, 0)
    heroRig(c, image, w, h, m, hero.power, hero.color, action)
    overlay(c, image, w, h, 'white', m.flash)
  } else if (image.complete) {
    c.scale(size / 68, size / 68)
    c.translate(0, -32)
    silhouette(c, hero.color, view)
  }
  c.restore()
  c.translate(0, -29)
  c.rotate(m.aim)
  if (m.active && !m.preparing) {
    if (hero.power === 'rage' || hero.power === 'dodge' || hero.power === 'beast') {
      slash(c, 56 * powers.size, hero.color, m.swing)
      if (wolf) {
        c.translate(-8, 0)
        slash(c, 53, hero.color, m.swing)
      }
    } else if (hero.power === 'split' || hero.power === 'plague') {
      c.translate(42, 0)
      c.scale(1.7 * m.kick, m.kick)
      star(c, '#fff99a')
    } else {
      c.globalAlpha = 1 - m.swing
      c.translate(28 + m.swing * 29, 0)
      c.scale(0.54, 1)
      ring(c, 13 + 22 * m.swing, hero.color, 4)
    }
  }
  c.restore()
}
