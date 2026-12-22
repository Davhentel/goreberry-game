// The source sheets show painted cards. Trace each figure in 100 × 100 image
// coordinates so the arena, including its floor shadows, shows through.
const outlines = [
  'M1 22L17 21 25 52 33 55 42 48Q30 42 34 27Q25 16 39 15L44 18Q54 11 63 17Q72 4 77 17L72 25Q79 39 71 45Q91 48 90 74L86 85 81 72 76 72 80 90Q87 99 68 98L62 88 47 88Q43 101 29 95L35 84 32 67Q18 76 16 56L9 56Z',
  'M8 69L15 51 24 45 14 29 21 20 34 33 39 28Q29 7 47 8Q62 5 66 27L62 40 95 23 100 32 80 46 72 58 63 60 76 68 62 68 69 84 64 87 70 98 57 98 53 89 32 89 25 99 18 98 22 86 17 80 27 72 17 60Z',
  'M4 39L23 22 31 30Q28 13 43 15L54 17 63 7 71 8 74 20 65 15 62 25 68 34 74 33 77 20 95 36 88 39 84 47 94 65 92 85 77 84 75 58 68 62 74 88 82 99 58 99 56 82 44 82 40 99 20 99 26 90 34 73 29 59 20 79 4 86 4 67 18 40Z',
  'M5 57Q15 35 29 27L23 6 36 14 41 0 49 12 57 0 58 18Q84 36 79 50L62 55 70 64 78 55 84 31 92 26 91 37 84 71 76 80 93 95 64 93 51 99 42 92 17 99 24 88 4 94 21 77 35 81 40 63 24 71 9 67Z',
  'M6 22L14 28 14 19 24 26 24 38 36 43 26 10 39 20Q48 8 61 19L56 40Q70 15 85 10L78 37 66 41 85 48 66 52 74 65 66 67 79 73 76 78 61 77 77 95 72 97 54 80 46 76 39 65 38 78 29 44 22 44 39 85 32 81 13 42Z',
  'M3 83Q10 51 33 36L29 21 40 23 37 9 53 7 54 17 64 16 56 35 62 41 80 17 67 8Q87 5 99 33L88 26 69 47 86 78 81 92 64 84 70 95 59 96 55 80 42 82 32 99 26 99 33 73 16 91Z',
  'M6 96L14 79 7 60 19 39 10 15 26 23 23 10 35 9 36 20 47 15 43 40 54 41 60 29 65 40 61 50 84 43 83 63 66 79 72 95 43 99Z',
  'M5 86L15 59 12 40 17 18 29 22 44 9 45 21 52 20 55 8 61 14 63 27 69 16 78 24 78 30 88 38 95 27 94 47 88 48 93 93 81 94 76 63 71 98 52 99 55 79 42 77 35 92 28 88 34 76 31 68 25 68 19 89Z',
  'M16 39Q13 30 27 23L35 19 35 7 43 15 51 5 54 17 65 13 60 28Q70 39 59 53L81 45Q93 73 70 89L56 98 47 92 34 94Q12 82 21 61L33 51 21 53 30 43Z',
  'M1 36L23 51 35 52 28 35 19 25 36 22Q46 1 61 14L74 21 56 21 69 32 60 34 77 47 65 46 70 68 99 70 99 92 73 80 63 92 54 92 57 81 40 75 34 87 26 87 32 68 21 61 16 55 0 44Z',
  'M15 74Q21 61 28 48L31 43Q25 42 24 34Q27 21 37 17L43 13 50 12 55 14 58 16Q61 6 72 6Q83 4 88 13Q94 20 88 33L83 42 76 48 66 46 68 52 78 75 77 80 67 81 61 81 61 89 65 93 65 97 57 98 52 94 50 84 44 85 43 94 40 99 33 99 30 97 32 89 32 83 25 82 19 80 16 77Z',
  'M5 30L15 24 21 51 28 47 36 38 28 34 34 24 30 12 43 18 43 6 55 15 65 7 68 21 75 25 82 47 87 77 88 53 94 44 94 74 84 87 94 94 74 95 63 99 60 90 44 87 30 96 23 92 29 83 35 61 25 61 23 94 16 95 17 58Z',
  'M0 63Q4 48 11 37Q24 16 34 27L39 32Q42 20 46 16L36 11 33 6 32 2 33 -1 36 -2 40 1 42 -2 46 -2 49 0 51 -3 54 -3 57 -1 59 -2 62 -2 65 -1 67 2 66 10 64 15 60 18Q67 22 65 34L70 39 76 35 80 28 84 16Q89 8 94 12Q99 13 98 21L95 27 92 26 93 19 90 18 86 26 85 37 94 56 99 66 95 68 85 62 86 69 79 66 73 62 73 71 69 79 64 81 60 91 55 94 53 91 53 83 49 82 48 94 46 99 42 99 40 93 39 84 35 82 33 87 30 88 30 83 33 76 29 70 20 65 14 61 11 69 7 68 8 61 3 67Z',
  'M-7 70L-8 66 -4 62 0 60 7 58 12 56 10 43 14 39 22 39 26 34 32 21 39 16 40 6 43 0 48 -3 54 -4 60 -2 64 4 68 12 73 15 75 11 79 14 78 19 71 21 72 25 81 21 87 27 91 38 90 46 93 53 94 61 92 64 96 68 95 73 92 75 86 76 82 71 79 76 79 85 80 90 83 94 84 97 80 101 71 101 67 98 66 91 65 87 58 82 56 79 48 80 44 83 43 88 41 92 40 95 36 100 28 100 23 98 25 93 29 91 30 86 31 81 27 73 23 66 18 69 9 73 5 76 -2 78 -7 76Z',
  'M4 24L24 22 42 10 49 0 55 9 88 24 91 21 88 39 98 69 93 74 86 58 82 77 90 97 7 97 12 78 12 64 4 77 1 62 13 44 7 39Z',
  'M27 95L29 90 25 86 22 80 20 73 16 68 18 62 15 58 16 52 14 50 15 45 18 41 17 36 20 32 19 27 22 24 27 20 27 16 32 12 38 8 42 7 46 2 51 -1 57 -3 62 -4 68 -3 73 -2 79 1 81 4 86 5 89 10 88 14 85 11 83 16 82 10 79 12 77 7 74 12 73 20 71 14 69 18 72 15 73 22 77 17 77 23 75 28 72 33 72 39 75 42 78 37 79 42 82 39 83 35 85 36 87 29 89 28 87 42 82 46 80 50 78 55 76 61 73 62 71 58 67 60 65 57 61 57 59 62 61 68 60 73 63 78 65 84 70 89 70 93 65 95 56 94 48 95 37 93 30 91 29 94 27 93Z',
  'M6 91L8 72 18 63 24 71 24 40 17 37 16 16 24 6 34 9 45 7 47 0 61 0 65 8 77 7 87 12 86 37 76 43 76 68 82 64 95 72 94 91 82 76 79 99 70 98 68 83 30 83 26 99 18 97 18 77Z',
  'M5 33L17 38 12 22 20 13 29 15 45 5 58 17 63 28 58 44 72 43 86 56 91 50 88 69 92 94 79 96 74 77 59 93 53 91 57 72 48 80 43 98 32 98 38 73 29 87 22 83 24 63 16 58 17 46Z',
  'M0 2L38 23 41 11 51 5 61 15 61 25 83 9 99 1 90 31 75 35 99 49 99 63 71 49 84 73 95 95 77 81 64 59 71 90 60 81 53 99 46 99 39 81 27 91 35 62 18 87 2 96 14 72 29 48 1 62 0 46 24 34 8 25Z',
  'M15 82Q14 75 22 62L29 56 34 52 32 48 28 41Q24 32 28 26Q14 23 16 11L20 1 25 0 23 7 25 14 33 17 37 13 35 1 42 5 45 0 51 2 54 8 60 4 65 0 62 12 68 17 70 14 70 9 69 4 73 0 76 0 77 7 79 13 78 19 71 26Q76 36 71 48L68 53 75 56 83 62 87 72 88 81 93 87 92 94 87 96 82 92 78 87 77 91 80 95 76 99 67 100 58 97 56 94 53 93 48 94 42 92 40 96 37 99 27 99 20 96 21 91 25 87 21 88 16 93 10 91Z',
]
// Laser inclinations and half widths measured in the original portrait frame.
// Only the cached combat sprite is retouched. Portraits used elsewhere stay intact.
type Beam = readonly [fromX: number, fromY: number, toX: number, toY: number, half: number]
const beams: Partial<Record<number, Beam[]>> = {
  10: [[73.2, 33.6, 100, 47.9, 3.1]],
  19: [
    [32.5, 29.7, 0, 51.4, 3.65],
    [51.5, 28.5, 0, 74.9, 4.45],
  ],
}
function neutralPortrait(image: HTMLImageElement, rays: Beam[], index: number) {
  const source = document.createElement('canvas')
  source.width = image.naturalWidth
  source.height = image.naturalHeight
  const c = source.getContext('2d', { willReadFrequently: true })!
  c.drawImage(image, 0, 0)
  const w = source.width,
    h = source.height
  const pixels = c.getImageData(0, 0, w, h)
  const original = pixels.data.slice()
  const pixel = (x: number, y: number) =>
    (Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))) * 4
  for (const [ax, ay, bx, by, width] of rays) {
    const x = (ax * w) / 100,
      y = (ay * h) / 100
    const dx = ((bx - ax) * w) / 100,
      dy = ((by - ay) * h) / 100
    const length = Math.hypot(dx, dy)
    const tx = dx / length,
      ty = dy / length
    const nx = -ty,
      ny = tx
    const radius = (width * h) / 100
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        const longitudinal = (col - x) * tx + (row - y) * ty
        const cross = (col - x) * nx + (row - y) * ny
        if (
          longitudinal < -radius * 0.53 ||
          longitudinal > length + radius * 0.35 ||
          Math.abs(cross) >= radius
        )
          continue
        const i = (row * w + col) * 4
        // Retain low-chroma details outside the core and feather the outer glow.
        const violet = original[i] > 151 && original[i + 2] > original[i + 1] + 16
        const core = original[i] > 223 && original[i + 1] > 155 && original[i + 2] > 189
        if (!violet && !core) continue
        const left = pixel(col + (radius - cross) * nx, row + (radius - cross) * ny)
        const right = pixel(col - (radius + cross) * nx, row - (radius + cross) * ny)
        const mix = (cross + radius) / (2 * radius)
        const opacity = Math.min(1, (radius - Math.abs(cross)) / (radius * 0.24))
        for (let k = 0; k < 3; k++) {
          const repaired = original[left + k] * mix + original[right + k] * (1 - mix)
          pixels.data[i + k] = pixels.data[i + k] * (1 - opacity) + repaired * opacity
        }
      }
  }
  c.putImageData(pixels, 0, 0)
  if (index === 19) {
    // The original laser cores obscure the irises. Rebuild the two small
    // pupils, not the rays, so that the idle face retains its expression.
    c.save()
    c.scale(w / 100, h / 100)
    for (const [cx, cy, tilt] of [
      [32.2, 29.7, -0.3],
      [51.4, 28.7, 0.3],
    ]) {
      c.beginPath()
      c.ellipse(cx, cy, 2.12, 2.7, tilt, 0, Math.PI * 2)
      c.fillStyle = '#611d42'
      c.fill()
      c.beginPath()
      c.ellipse(cx + 0.17, cy + 0.15, 1.29, 1.73, tilt, 0, Math.PI * 2)
      c.fillStyle = '#ff86b0'
      c.fill()
      c.beginPath()
      c.arc(cx + 0.32, cy - 0.26, 0.47, 0, Math.PI * 2)
      c.fillStyle = '#ffe3dc'
      c.fill()
    }
    c.restore()
  }
  return source
}

// Crop extents in the 408px sheet, relative to the original 69 × 70 card.
export const combatCrop: Partial<Record<number, [left: number, top: number, w: number, h: number]>> = {
  12: [0, -3, 69, 73],
  13: [-6, -3, 75, 75],
}
// These numbered combat-only assets carry their own carefully traced alpha.
// The Bonc-Napló still loads the unchanged card and locked silhouette.
export const combatCutouts = new Set([2, 9, 15, 18, 19])
export function maskBoss(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement,
  index: number,
  extended = false,
) {
  const path = new Path2D(outlines[index])
  c.save()
  const [left, top, w, h] = extended ? combatCrop[index]! : [0, 0, 69, 70]
  c.scale((image.naturalWidth * 69) / w / 100, (image.naturalHeight * 70) / h / 100)
  c.translate((-left * 100) / 69, (-top * 100) / 70)
  c.lineJoin = 'round'
  c.strokeStyle = '#281328'
  c.lineWidth = 3
  c.stroke(path)
  c.clip(path)
  const rays = beams[index]
  c.drawImage(
    rays ? neutralPortrait(image, rays, index) : image,
    (left * 100) / 69,
    (top * 100) / 70,
    (w * 100) / 69,
    (h * 100) / 70,
  )
  c.restore()
}
