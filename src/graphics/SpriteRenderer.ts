import { asset, heroImage } from '../catalog'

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
export function sprite(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  t: number,
  flip = false,
  player = false,
) {
  const bob = Math.sin(t * 7)
  c.fillStyle = '#19091aa6'
  c.beginPath()
  c.ellipse(x, y + size * 0.39, size * 0.38, size * 0.105, 0, 0, Math.PI * 2)
  c.fill()
  c.save()
  c.translate(x, y - bob * 2)
  c.scale((flip ? -1 : 1) * (1 - 0.035 * bob), 1 + 0.035 * bob)
  if (image.naturalWidth) {
    const k = size / Math.max(image.naturalWidth, image.naturalHeight)
    const w = k * image.naturalWidth,
      h = k * image.naturalHeight
    c.drawImage(image, -w / 2, -h / 2, w, h)
  } else {
    c.fillStyle = player ? '#ffbf2f' : '#e62c44'
    c.beginPath()
    c.arc(0, 0, size * 0.35, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}
export function loadHero(id: number) {
  return ['front', 'side', 'back', 'action'].map((view) => picture(heroImage(id, view)))
}
export const foeImage = (id: number) =>
  picture(asset(id < 32 ? 'enemies/' + (id + 1) + '.png' : 'bosses/' + (id - 31) + '.png'))
