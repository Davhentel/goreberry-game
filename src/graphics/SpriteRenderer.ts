import { maskBoss } from './BossMasks'
import { enemyAsset } from '../data/enemies'
import { asset, heroImage } from '../catalog'
import { heroes, views } from '../data/characters'
import type { HeroPowers } from '../engine/HeroPowers'

const cache = new Map<string, HTMLImageElement>()
export function picture(src: string) {
  let image = cache.get(src)
  if (!image) {
    image = new Image()
    image.src = src
    cache.set(src, image)
  }
  return image
}
export function loadHero(id: number) {
  return views.map((view) => picture(heroImage(id, view)))
}
const skins = new Map<number, HTMLCanvasElement>()
export function foeImage(id: number) {
  const image = picture(asset(enemyAsset(id)))
  if (id < 32 || !image.naturalWidth) return image
  const saved = skins.get(id)
  if (saved) return saved
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const c = canvas.getContext('2d')!
  if (id < 52) maskBoss(c, image, id - 32)
  else {
    c.filter = 'hue-rotate(' + (65 + ((id * 47) % 242)) + 'deg) saturate(1.6)'
    c.drawImage(image, 0, 0)
  }
  skins.set(id, canvas)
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
export function sprite(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  size: number,
  t: number,
  flip = false,
) {
  const bob = Math.sin(t * 7)

  c.save()
  c.translate(x, y - bob * 2)
  c.scale((flip ? -1 : 1) * (1 - 0.035 * bob), 1 + 0.035 * bob)
  const iw = image instanceof HTMLCanvasElement ? image.width : image.naturalWidth
  const ih = image instanceof HTMLCanvasElement ? image.height : image.naturalHeight
  if (iw) {
    const k = size / Math.max(iw, ih)
    c.drawImage(image, (-iw * k) / 2, (-ih * k) / 2, iw * k, ih * k)
  } else if (image instanceof HTMLImageElement && image.complete) {
    c.scale(size / 68, size / 68)
    silhouette(c, '#e62c44', 0)
  }
  c.restore()
}

export function paintHero(
  c: CanvasRenderingContext2D,
  images: HTMLImageElement[],
  powers: HeroPowers,
  t: number,
  moving: boolean,
  dx: number,
  dy: number,
  aim: number,
  flash: number,
  defeat: number,
) {
  const { cast, recoil } = powers
  const { player: p, hero } = powers.arena
  const wolf = powers.beast > 0
  const attacking = recoil > 0.065 || cast > 0.1
  // Vilmos's action sprite depicts his transformed body.
  let view = 0
  if (!defeat) {
    if (wolf || (attacking && hero.power !== 'beast')) view = 3
    else if (moving) {
      if (Math.abs(dx) > 0.55) view = 1
      else if (dy < 0) view = 2
    }
  }
  if (!images[view].complete) view = 0
  const facesLeft = view === 3 && (wolf || hero.power === 'palm' || hero.power === 'totem')
  const flip = (attacking || !moving ? Math.cos(aim) < 0 : dx < 0) !== facesLeft
  const stride = Math.sin(t * (moving ? 19 : 4))
  const hop = moving ? Math.abs(stride) * 5 : 0
  const kick = Math.sin((Math.PI * recoil) / 0.2)
  const stretch =
    1 + stride * (moving ? 0.065 : 0.025) + kick * 0.12 + Math.sin((Math.PI * cast) / 0.32) * 0.09
  const size = 74 * powers.size
  const squeeze = 1 - Math.min(1, defeat * 1.6)
  const feet = p.y + 26

  c.save()
  c.translate(p.x - 5 * kick * Math.cos(aim), feet - hop - 42 * Math.sin(Math.PI * defeat))
  c.rotate((moving ? stride * 0.07 : 0) + defeat * Math.PI * 2 + (flash > 0 ? 0.11 : 0))
  c.scale(((flip ? -1 : 1) * squeeze) / stretch, stretch * squeeze)
  const image = images[view]
  if (flash > 0) c.filter = 'brightness(3) saturate(.35)'
  if (wolf) {
    c.shadowColor = hero.color
    c.shadowBlur = 15
  }
  if (image.naturalWidth) {
    const w = Math.min(size * 1.48, (size * image.naturalWidth) / image.naturalHeight)
    const h = (w * image.naturalHeight) / image.naturalWidth
    c.drawImage(image, -w / 2, -h, w, h)
  } else if (image.complete) {
    c.scale(size / 68, size / 68)
    c.translate(0, -32)
    silhouette(c, hero.color, view)
  }
  c.restore()
}
