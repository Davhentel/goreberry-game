import type { Encounter } from '../data/biomes20'
import { ObjectPool } from '../engine/ObjectPool'
import { falling, moving, type Hazard, type Prop } from '../engine/Arena'
import type { Foe } from '../engine/Enemies'
import { sprite } from './SpriteRenderer'
type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2,
  ink = '#2e172e'
function box(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
  r = 4,
  edge = ink,
  weight = 2,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (weight) {
    c.lineWidth = weight
    c.strokeStyle = edge
    c.stroke()
  }
}
function disc(c: Pen, x: number, y: number, w: number, h: number, fill: string, edge = '', weight = 2) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (edge) {
    c.lineWidth = weight
    c.strokeStyle = edge
    c.stroke()
  }
}
function line(c: Pen, color: string, size: number, ...pts: number[]) {
  c.beginPath()
  c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.lineWidth = size
  c.strokeStyle = color
  c.stroke()
}
function label(c: Pen, text: string, x: number, y: number, color: string, size: number) {
  c.font = 'bold ' + size + 'px sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(text, x, y)
}
function gradient(c: Pen, x: number, w: number, dark: string, mid: string, light: string) {
  const g = c.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, dark)
  g.addColorStop(0.28, light)
  g.addColorStop(0.51, mid)
  g.addColorStop(1, dark)
  return g
}
function gear(c: Pen, r: number, t: number) {
  c.save()
  c.rotate(t)
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12)
    box(c, -r * 0.15, -r, r * 0.34, r * 0.34, '#c7c5d8', 1, ink, 1)
  }
  disc(c, 0, 0, r * 0.82, r * 0.82, '#80758c', ink)
  disc(c, 0, 0, r * 0.48, r * 0.48, '#ede3db', ink)
  disc(c, 0, 0, r * 0.21, r * 0.21, '#b62949', ink)
  c.restore()
}
const shadowCanvas = document.createElement('canvas')
shadowCanvas.width = 128
shadowCanvas.height = 128
const shadowPen = shadowCanvas.getContext('2d')!
const shade = shadowPen.createRadialGradient(64, 64, 0, 64, 64, 64)
shade.addColorStop(0, '#1b0a23bf')
shade.addColorStop(0.56, '#21092178')
shade.addColorStop(1, '#14052300')
shadowPen.fillStyle = shade
shadowPen.fillRect(0, 0, 128, 128)
export function shadow(c: Pen, x: number, y: number, r: number) {
  c.drawImage(shadowCanvas, x - r * 1.52, y - r * 0.56, r * 3.04, r * 1.12)
}
function tile(c: Pen, x: number, y: number, w: number, h: number, fill: string) {
  box(c, x, y, w - 1, h - 1, fill, 7, '#210b2133', 2)
  box(c, x + 3, y + 1, w - 7, h - 8, '#ffffff0d', 5, '#fff7ea33', 2)
  line(c, '#ffffff47', 2, x + 7, y + 3, x + w * 0.52, y + 3)
}
function polygon(c: Pen, pts: readonly (readonly [number, number])[], fill: string, edge: string, weight = 2) {
  c.beginPath()
  pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = edge
  c.lineWidth = weight
  c.stroke()
}
// A floor texture layer, not a collision or damage layer. All dangerous zones
// retain the same independent high-contrast telegraphs above these materials.
function worldTerrain(c: Pen, world: number, w: number, h: number, rand: () => number) {
  if (world === 11) {
    // Brickwork, inset stormwater lanes and the muted rainbow effluent in the preview.
    c.fillStyle = '#473b39'
    c.fillRect(0, 0, w, h)
    for (let y = -2, row = 0; y < h; y += 34, row++)
      for (let x = -67 + row % 2 * 33; x < w; x += 67) {
        const colors = ['#71594d', '#65514c', '#765d51', '#604d4b']
        box(c, x + 1, y + 1, 64, 31, colors[Math.floor(rand() * colors.length)], 4, '#362c32', 2)
        line(c, '#ba997751', 1.6, x + 5, y + 4, x + 53, y + 4)
      }
    const channel = (path: number[]) => {
      c.save()
      c.lineJoin = 'round'
      c.lineCap = 'round'
      line(c, '#201926', 64, ...path)
      line(c, '#897460', 57, ...path)
      line(c, '#323c48', 49, ...path)
      // Coloured flow within a clearly bordered ornamental channel.
      const palette = ['#a65b94', '#ba7d62', '#a8a364', '#5b9b81', '#5a829b']
      for (let band = 0; band < palette.length; band++) {
        const offset = (band - 2) * 7
        line(c, palette[band], 8, ...path.map((v, i) => i % 2 ? v + offset : v))
      }
      c.restore()
    }
    channel([18, h * 0.28, w * 0.22, h * 0.28, w * 0.28, h * 0.45, w * 0.43, h * 0.45,
      w * 0.53, h * 0.6, w * 0.72, h * 0.6, w * 0.79, h * 0.72, w - 18, h * 0.72])
    for (let i = 0; i < 10; i++) {
      const x = w * 0.06 + rand() * w * 0.12, y = h * 0.28 + (rand() - 0.5) * 26
      disc(c, x, y, 2 + rand() * 4, 2.5, '#d0fff155', '#d2f3e388', 1)
    }
  } else if (world === 17) {
    // Jagged basalt flags over dark magma. Ambient fissures are narrow and
    // dimmer than actual hazards, so gameplay rings stay immediately legible.
    c.fillStyle = '#512d39'
    c.fillRect(0, 0, w, h)
    const tw = 104, th = 75
    for (let y = -th, row = 0; y < h; y += th, row++)
      for (let x = -tw + row % 2 * tw * 0.5; x < w; x += tw) {
        const jig = () => rand() * 6
        const colors = ['#4f4850', '#57505a', '#62515a', '#51434d']
        const points: [number, number][] = [
          [x + 8 + jig(), y + 3 + jig()], [x + 70 + jig() * 2, y + 3 + jig()], [x + 98 + jig(), y + 16 + jig() * 2],
          [x + 85 + jig() * 2, y + 57 + jig()], [x + 34 + jig() * 3, y + 67 + jig()], [x + 3 + jig() * 2, y + 49 + jig() * 2]
        ]
        polygon(c, points.map(([a, b]) => [a, b + 5] as const), '#322333', '#2b192b', 3)
        polygon(c, points, colors[Math.floor(rand() * colors.length)], '#a65436', 1.6)
        line(c, '#ac8c8560', 2, x + 18, y + 10, x + 56, y + 7, x + 72, y + 10)
        if (rand() > 0.4) {
          line(c, '#a35b3c', 4, x + 9, y + 57, x + 26, y + 51, x + 31, y + 37, x + 52, y + 30)
          line(c, '#ef9d4c', 1.6, x + 9, y + 57, x + 26, y + 51, x + 31, y + 37, x + 52, y + 30)
        }
      }
    // Lava stream just within the edge, with sparse orange highlights.
    for (const y of [76, h - 53]) {
      for (let x = 30; x < w; x += 49) {
        disc(c, x, y + Math.sin(x * 0.029) * 10, 34, 13, '#763745', '#292032', 1.5)
        line(c, '#c76842', 2.2, x - 18, y, x + 12, y + 2, x + 25, y - 5)
      }
    }
  } else if (world === 18) {
    // Cool marble slabs with restrained blue-grey veining and gold joints.
    c.fillStyle = '#a4b9c9'
    c.fillRect(0, 0, w, h)
    for (let y = -2, row = 0; y < h; y += 73, row++)
      for (let x = -113 + row % 2 * 55; x < w; x += 113) {
        const colors = ['#c5d5da', '#bacdd6', '#d4dfe3', '#c4cbd0']
        box(c, x + 1, y + 1, 110, 70, colors[Math.floor(rand() * colors.length)], 3, '#808d9b', 1.7)
        line(c, '#fbf7dfb0', 2, x + 5, y + 5, x + 106, y + 5)
        const ox = x + rand() * 26
        line(c, '#7b99b05e', 2, ox, y + 16, ox + 22, y + 25, ox + 42, y + 22, ox + 79, y + 55)
        line(c, '#eef7fb94', 1.2, ox, y + 19, ox + 28, y + 28, ox + 46, y + 26, ox + 79, y + 58)
        if (rand() > 0.65) disc(c, x + 57, y + 37, 17, 7, '#0000', '#b09a6877', 1.8)
      }
  }
}
// Floor inlays sit below the decals. Keep the centre clear for warning circles.
function inlays(c: Pen, room: Encounter, w: number, h: number, rand: () => number) {
  const { biome: b, world } = room
  const gold = '#ffdc87',
    white = '#fffcde'
  c.save()
  c.globalAlpha = 0.6
  for (const sign of [-1, 1]) {
    c.save()
    if (sign < 0) {
      c.translate(w, h + 40)
      c.rotate(Math.PI)
    }
    for (let j = 40; j < w; j += 120) {
      c.save()
      c.translate(j, 75)
      switch (world) {
        case 0:
          // Striped confectioner's trim with dripping icing and sprinkles.
          box(c, -60, -12, 124, 22, '#ac3559', 2, b.wall)
          for (let x = -55; x < 66; x += 23) {
            line(c, '#fff2dc', 9, x, -10, x + 12, 8)
            const drip = rand() * 18
            box(c, x, 6, 12, drip + 6, '#ffd3e3', 7, '#ad4266', 1.5)
            disc(c, x + 3, 9 + drip, 2, 2, white)
          }
          break
        case 1:
          label(c, 'ABC123'[Math.floor(j / 120) % 6], 0, 18, white, 30)
          break
        case 2:
          line(c, b.wall, 9, -65, 9, 65, 9)
          for (let x = -60; x < 60; x += 15) line(c, white, 3, x, 1, x + 6, 17)
          break
        case 3:
        case 8:
          for (let q = 0; q < 7; q++) {
            const x = q * 17 - 50,
              y = rand() * 31 - 8
            disc(c, x, y, 17, 10, world === 3 ? '#1f6959' : '#48732a', '#235240')
            if (world === 3 && q % 3 === 0) {
              box(c, x - 4, y - 8, 8, 17, '#ffefdd')
              disc(c, x, y - 9, 15, 8, q ? '#5effed' : '#eb76ff', '#562962')
              disc(c, x - 6, y - 11, 4, 2, white)
            } else if (world === 8) disc(c, x, y, 6, 4, b.accent, '#d7f062')
          }
          break
        case 4:
          for (let x = -48; x <= 48; x += 32) {
            disc(c, x, 17, 10, 8, '#675766')
            line(c, b.wall, 12, x, 13, x, 0)
            disc(c, x, 0, 10, 9, white, b.wall)
          }
          break
        case 5:
          for (let x = -45; x < 55; x += 44) {
            box(c, x - 6, 1, 13, 22, white, 3, ink)
            disc(c, x, -5, 4, 8, b.accent)
            disc(c, x, -3, 2, 4, white)
          }
          break
        case 6:
          for (let x = -60; x < 60; x += 30) {
            c.beginPath()
            c.moveTo(x, -7)
            c.lineTo(x + 30, -7)
            c.lineTo(x + 15, 22)
            c.closePath()
            c.fillStyle = x % 60 ? b.wall : white
            c.fill()
            c.strokeStyle = gold
            c.lineWidth = 2
            c.stroke()
          }
          break
        case 7:
          for (let y = 0; y < 35; y += 9) line(c, '#794416', 1, -60, y, -35, y + 2, 42, y - 1, 60, y)
          for (const x of [-43, 41]) disc(c, x, 13, 4, 3, ink, gold)
          break
        case 9:
          for (let x = -60; x < 60; x += 24) {
            disc(c, x, -3, 18, 14, white)
            disc(c, x, 0, 6, 6, x % 48 ? '#e2454d' : '#3aa155', b.wall)
          }
          break
        case 10:
          for (let x = -45; x < 60; x += 54) {
            disc(c, x, 19, 14, 12, white, b.wall)
            for (const d of [-1, 1]) {
              disc(c, x + d * 5, 18, 2, 2, ink)
              line(c, b.wall, 2, x - 7 * d, 7, x + 7 * d, 30)
            }
          }
          break
        case 11:
          for (let q = 0; q < 5; q++)
            line(c, ['#fd6c62', '#edd654', '#81ff4d', '#7ed7ff', '#f98af2'][q], 6, -62, q * 6, 62, q * 6)
          break
        case 12:
          for (let x = -60; x < 60; x += 40) {
            line(c, b.accent, 4, x, 4, x + 20, 26, x + 40, 4)
            line(c, gold, 3, x, 25, x + 20, 3, x + 40, 25)
          }
          break
        case 13:
          for (let x = -59; x < 60; x += 11) line(c, '#ecffff', 9, x, -5, x + 4, rand() * 27)
          break
        case 14:
          for (let x = -60; x < 60; x += 20) box(c, x, -6, 9, 35, '#904148', 1, ink)
          for (const y of [0, 20]) {
            line(c, ink, 8, -61, y, 61, y)
            line(c, '#dbc2cb', 3, -61, y, 61, y)
          }
          break
        case 15:
          for (let y = 0; y < 65; y += 13) line(c, '#ffd998', 3, -60, y, -21, y + 6, 34, y - 4, 60, y)
          break
        case 16:
          line(c, b.accent, 3, -61, 14, -15, 14, -5, 4, 1, 28, 8, -6, 17, 14, 61, 14)
          break
        case 17:
          for (let x = -60; x < 60; x += 30) {
            const y = rand() * 32
            line(c, '#481921', 10, x, -9, x - 7, 5, x + 4, y, x - 5, y + 17)
            line(c, '#ff9434', 5, x, -9, x - 7, 5, x + 4, y, x - 5, y + 17)
          }
          break
        case 18:
          for (let x = -60; x < 60; x += 22) disc(c, x, -7, 31, 16 + rand() * 22, white)
          disc(c, 0, 16, 19, 7, '#0000', gold, 5)
          break
        case 19:
          box(c, -60, -6, 122, 28, '#4e172b', 0, gold)
          for (const x of [-41, 0, 41]) label(c, '♦', x, 9, gold, 26)
          break
      }
      c.restore()
    }
    c.restore()
  }
  c.restore()
}

// Pure decoration: these marks have no collision and stay beneath hazard telegraphs.
function worldInlays(c: Pen, world: number, w: number, h: number, rand: () => number) {
  if (world === 1) {
    const palette = ['#ef6c8a', '#76c6e4', '#ecc06b', '#88c99a']
    for (const x of [w * 0.22, w * 0.78]) {
      c.save()
      c.translate(x, h * 0.53)
      c.rotate(x < w / 2 ? -0.12 : 0.12)
      for (let j = 0; j < 5; j++) {
        const y = (j - 2) * 25
        box(c, -18, y, 36, 24, '#3e244f27', 3, '#fff7cc9e', 2)
        label(c, String(j + 1), 0, y + 12, '#fff7c8d9', 12)
      }
      c.restore()
    }
    for (let x = 28, i = 0; x < w - 20; x += 35, i++) {
      box(c, x, 44, 29, 17, '#351d51c9', 3, '#12132c', 1)
      box(c, x + 3, 47, 23, 10, palette[i % 4], 2, '#fff0b6', 1)
    }
  } else if (world === 8) {
    for (const flip of [false, true]) {
      c.save()
      if (flip) {
        c.translate(w, h)
        c.rotate(Math.PI)
      }
      for (let x = 55; x < w - 35; x += 105) {
        const y = 99 + rand() * 21
        disc(c, x, y, 40, 12, '#092e2e72', '#c0e77338')
        disc(c, x + 3, y + 1, 29, 8, '#2a6139b9', '#99d75d40', 1)
        for (let j = 0; j < 3; j++) {
          const k = x + j * 10 - 10
          line(c, '#283f2a', 2, k - 4, y + 2, k, y - 12 - rand() * 9, k + 6, y - 18)
        }
        line(c, '#caef7577', 1, x - 22, y + 5, x - 13, y + 7, x + 9, y + 7)
      }
      c.restore()
    }
    for (let x = 34; x < w - 26; x += 81) {
      box(c, x, 38, 53, 23, '#18352c', 4, '#121822', 2)
      for (let i = 0; i < 6; i++) line(c, '#8fa070', 2, x + 6 + i * 8, 42, x + 6 + i * 8, 56)
      line(c, '#7f9f39', 2, x + 1, 62, x + 24, 68, x + 44, 63)
    }
  } else if (world === 11) {
    // Dark iron drains and wall pipes (scenery only).
    for (let x = 51; x < w - 36; x += 152) {
      line(c, '#29232f', 20, x, 2, x, 39, x + 29, 53)
      line(c, '#879397', 12, x, 2, x, 39, x + 29, 53)
      line(c, '#ccd0c4', 2.5, x - 3, 10, x - 3, 36, x + 22, 53)
      disc(c, x + 31, 57, 14, 8, '#29303a', '#798687', 3)
      line(c, '#528d75', 5, x + 31, 61, x + 36, 77, x + 48, 86)
    }
    for (const x of [w * 0.15, w * 0.85]) for (const y of [h * 0.38, h * 0.78]) {
      disc(c, x, y, 28, 22, '#252b33', '#929995', 4)
      for (let k = -15; k <= 15; k += 7) line(c, '#879193', 3, x + k, y - 15, x + k, y + 15)
    }
  } else if (world === 17) {
    // Basalt ramparts and broken chunks silhouetted around the lava basin.
    for (let x = 15; x < w; x += 94) {
      const y = 52 + rand() * 12
      polygon(c, [[x - 11, y + 6], [x - 15, y - 26], [x + 6, y - 41],
        [x + 31, y - 19], [x + 27, y + 8]], '#47313c', '#2a1c2a', 3)
      line(c, '#a4523c', 3, x + 3, y - 31, x + 11, y - 13, x + 5, y + 1)
      line(c, '#f28d48', 1, x + 3, y - 31, x + 11, y - 13, x + 5, y + 1)
    }
  } else if (world === 18) {
    // Framing cloud banks: keep the clouds off the central combat surface.
    for (const y of [47, h - 18]) {
      for (let x = -17; x < w + 35; x += 43 + rand()*26) {
        const ox = x + rand()*17, oy = y + rand()*10
        disc(c, ox, oy + 9, 47, 19, '#92adbf')
        disc(c, ox, oy - 2, 45, 17, '#e1e9e9')
        disc(c, ox - 17, oy - 11, 25 + rand()*9, 18 + rand()*7, '#e1e9e9')
        disc(c, ox + 9, oy - 19, 26 + rand()*7, 20 + rand()*8, '#eef4ef')
      }
    }
    // Ornamental gold gate recessed in the cloud-side wall.
    const cx = w / 2
    box(c, cx - 88, -7, 176, 75, '#667e92', 15, '#a18c64', 4)
    for (let x = cx - 73; x <= cx + 73; x += 17) {
      const top = 12 - (1 - Math.abs(x-cx)/76) * 13
      line(c, '#9c7139', 7, x, top, x, 58)
      line(c, '#f7d98b', 3, x - 1, top, x - 1, 58)
      disc(c, x - 1, top, 4, 6, '#ffe4a0', '#9c7139', 1)
    }
    line(c, '#f6d990', 5, cx - 75, 35, cx + 75, 35)
    disc(c, cx, 35, 7, 8, '#fce5a4', '#956a3c', 2)
    for (const x of [cx - 84, cx + 84]) {
      box(c, x - 6, -8, 12, 72, '#e8e4d7', 2, '#ae986d', 2)
      disc(c, x, 0, 10, 6, '#e6c46f', '#9b7d46', 1)
    }
  } else if (world === 19) {
    for (const y of [102, h - 76]) {
      line(c, '#160d1f9b', 27, 14, y, w - 14, y)
      line(c, '#dc79574d', 1.5, 15, y - 11, w - 15, y - 11)
      line(c, '#dc79574d', 1.5, 15, y + 11, w - 15, y + 11)
      for (let x = 42; x < w - 25; x += 57) {
        line(c, '#ff977e7a', 2, x, y - 5, x + 8, y, x, y + 5, x - 8, y, x, y - 5)
        disc(c, x + 18, y, 2, 2, '#ffd06f8c')
      }
    }
    for (let x = 39; x < w - 28; x += 105) {
      box(c, x, 34, 46, 27, '#251523', 3, '#562832', 2)
      line(c, '#b28b63', 3, x + 8, 52, x + 14, 42, x + 23, 50, x + 32, 42, x + 38, 52)
      disc(c, x + 23, 47, 3, 5, '#ff965f', '#752947', 1)
    }
  }
}

export class ArenaRenderer {
  private ground = document.createElement('canvas')
  private light = document.createElement('canvas')
  private weather = new ObjectPool(72, () => ({ x: 0, y: 0, s: 0, a: 0 }))
  build(room: Encounter, w: number, h: number) {
    const { biome: b, world } = room
    const g = this.ground,
      c = g.getContext('2d')!
    g.width = this.light.width = Math.ceil(w + 64)
    g.height = this.light.height = Math.ceil(h + 64)
    c.translate(32, 32)
    c.fillStyle = ink
    c.fillRect(-32, -32, g.width, g.height)
    let seed = 911 * (world + 1)
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const tw = world === 7 || world === 8 || world === 9 ? 108 : world === 19 ? 86 : 72,
      th = world === 7 ? 30 : world === 8 ? 42 : 49
    c.fillStyle = b.floor
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < h / th && world !== 11 && world !== 17 && world !== 18; i++) {
      for (let j = -1; j < w / tw; j++) {
        const x = (j + (i % 2) * (world % 3) * 0.25) * tw,
          y = i * th
        tile(c, x, y, tw, th, (i + j) % 2 ? '#210a2117' : '#fff3d212')
        if (world === 8) {
          box(c, x + 8, y + 5, tw - 17, th - 13, '#143a2b59', 10, '#cee38225', 1)
          line(c, '#d5e49b57', 1, x + 13, y + 29, x + 29, y + 33, x + 62, y + 31)
        } else if (world === 19) {
          box(c, x + 5, y + 4, tw - 10, th - 10, '#23132272', 3, '#df79573b', 1)
          line(c, '#f88c6664', 1, x + 21, y + 43, x + 31, y + 29, x + 25, y + 21)
        }
        if (world === 1) {
          box(
            c,
            x + 6,
            y + 5,
            tw - 13,
            th - 14,
            ['#f86695', '#59c4ff', '#ffdc4c', '#80cc64'][(i + j + 4) % 4] + 'aa',
            4,
            '#ffffff46',
          )
        }
        if (rand() > 0.74) label(c, b.motif, x + tw / 2, y + th * 0.46, '#30122926', 22)
        if (rand() > 0.78)
          line(
            c,
            '#36122638',
            1.6,
            x,
            y + th * 0.55,
            x + 12,
            y + th * 0.5,
            x + 15,
            y + th * 0.35,
            x + 22,
            y + th * 0.31,
          )
        for (let q = 0; q < 7; q++)
          disc(
            c,
            x + 5 + rand() * (tw - 10),
            y + rand() * th,
            rand() * 3,
            rand() * 1.5,
            q % 2 ? '#ffebd529' : '#2f16201e',
          )
      }
    }
    worldTerrain(c, world, w, h, rand)
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(1, 0.72)
    disc(c, 0, 0, 127, 127, '#26062413', '#27082246', 6)
    disc(c, 0, 0, 120, 120, '#ffffff0b', b.accent + '80', 3)
    disc(c, 0, 0, 97, 97, '#ffffff0a', '#2e09232e', 3)
    label(c, b.motif, 0, 2, b.wall + '66', 120)
    for (let j = 0; j < 20; j++) {
      c.rotate(tau / 20)
      box(c, -4, -112, 8, 8, b.accent + 'a8', 2, '#32162a66', 1)
    }
    c.restore()
    inlays(c, room, w, h, rand)
    // Footlights and a raised stone lip surround the playable floor.
    for (let x = -32; x < w + 65; x += 81) {
      box(c, x, 6, 82, 61, b.wall, 5, ink, 3)
      box(c, x, -4, 82, 36, b.floor, 4, ink, 3)
      box(c, x + 4, 0, 74, 25, '#ffffff38', 4, '#fff7df73')
      line(c, '#260c2a52', 7, x + 2, 37, x + 80, 37)
      box(c, x, h - 18, 82, 50, b.wall, 5, ink, 3)
      box(c, x, h - 19, 82, 21, b.floor, 5, ink, 3)
      if ((x + 32) % 243 === 0) {
        disc(c, x + 40, 48, 17, 17, b.wall, ink)
        disc(c, x + 40, 48, 13, 13, b.accent, ink)
        label(c, b.motif, x + 40, 48, b.wall, 17)
      }
    }
    for (const x of [-27, w - 22])
      for (let y = -27; y < h + 35; y += 61) {
        box(c, x, y, 49, 75, b.wall, 5, ink, 3)
        box(c, x, y, 49, 54, b.floor, 6, ink, 3)
        box(c, x + 4, y + 3, 41, 43, '#fff9e42b', 6, '#ffe5d959')
        if ((y + 27) % 183 === 0) {
          disc(c, x + 25, y + 27, 15, 16, b.wall, ink)
          c.save()
          c.shadowColor = b.accent
          c.shadowBlur = 15
          disc(c, x + 25, y + 25, 8, 11, b.accent, '#fff1c4')
          c.restore()
        }
      }
    worldInlays(c, world, w, h, rand)
    const l = this.light.getContext('2d')!
    l.translate(32, 32)
    l.scale(w, h)
    const v = l.createRadialGradient(0.5, 0.49, 0.22, 0.5, 0.5, 0.69)
    v.addColorStop(0, '#19082a00')
    v.addColorStop(0.67, '#17082432')
    v.addColorStop(1, '#16041cc7')
    l.fillStyle = v
    l.fillRect(-0.1, -0.1, 1.2, 1.2)
    const glow = l.createLinearGradient(0, 0, 0.4, 0.7)
    glow.addColorStop(0, b.accent + '55')
    glow.addColorStop(1, b.accent + '00')
    l.fillStyle = glow
    for (let i = 0; i < 4; i++) {
      l.beginPath()
      l.moveTo(i * 0.33, -0.1)
      l.lineTo(i * 0.33 + 0.17, -0.1)
      l.lineTo(i * 0.33 - 0.18, 0.83)
      l.lineTo(i * 0.33 - 0.41, 0.83)
      l.fill()
    }
    this.weather.count = 0
    while (this.weather.count < 64) {
      const flake = this.weather.take()!
      flake.x = rand()
      flake.y = rand()
      flake.a = rand() * tau
      flake.s = 1.1 + rand() * 2.2
    }
  }
  floor(c: Pen) {
    c.drawImage(this.ground, -32, -32)
  }
  atmosphere(c: Pen, room: Encounter, t: number, w: number, h: number) {
    const { world, biome: b } = room
    c.drawImage(this.light, -32, -32)
    if (room.hell || room.nightmare) {
      c.fillStyle = room.hell ? '#c500173b' : '#13093260'
      c.fillRect(-32, -32, w + 64, h + 64)
      if (room.nightmare)
        for (let y = 0; y < h; y += 12)
          line(c, '#29105e30', 2, 0, y, w * 0.5, y + Math.sin(y * 0.12 + t * 4) * 12, w, y)
    }
    for (let i = 0; i < this.weather.count; i++) {
      const f = this.weather.entries[i],
        s = f.s,
        theta = f.a + t
      const rise = [2, 3, 5, 8, 11, 12, 16, 17, 19].includes(world)
      const x = (f.x * w + t * (world === 15 ? 103 : 6) + Math.sin(theta) * 16) % (w + 8)
      const y = ((f.y * h + t * (s * 8 + (world % 5) * 5)) % (h + 20)) - 10
      c.save()
      c.translate(x, rise ? h - y : y)
      c.rotate(theta)
      c.globalAlpha = 0.38 + 0.25 * Math.sin(theta)
      const color = room.hell && i % 2 ? '#ff4029' : b.accent
      switch (world) {
        case 1:
        case 6:
        case 14:
          c.fillStyle = ['#7bfff5', '#ff4b78', '#fef19e'][i % 3]
          c.fillRect(0, 0, s * 1.6, s * 3)
          break
        case 2:
        case 16:
          line(c, color, 1.5, 0, 0, s * 4, 0, s * 2, s, s * 5, s)
          break
        case 3:
        case 11:
          disc(c, 0, 0, s * 1.5, s * 1.5, color + '4c', color, 1)
          disc(c, -1, -1, 1, 1, 'white')
          break
        case 5:
        case 8:
        case 12:
          c.globalAlpha = 0.055
          disc(c, 0, 0, s * 11, s * 8, color)
          break
        case 7:
        case 15:
        case 18:
          line(c, color, s, 0, 0, s * 3, 0)
          break
        case 13:
        case 10:
          disc(c, 0, 0, s, s, 'white')
          break
        case 17:
        case 19:
          disc(c, 0, 0, s * 0.7, s * 2.2, i % 2 ? color : '#ffdc59')
          break
        default:
          disc(c, 0, 0, s * 0.77, s * 0.77, color)
      }
      c.restore()
    }
  }
}
export function paintProp(c: Pen, o: Prop, room: Encounter, t: number) {
  const b = room.biome,
    r = o.r,
    h = o.height
  c.save()
  c.translate(o.x, o.y + 20)
  if (o.kind === 'switch') {
    c.scale(1, 0.58)
    disc(c, 0, 0, 29, 29, ink, '#ffd85b')
    gear(c, 24, o.cooldown > 0 ? t * 7 : 0)
    disc(c, 0, 0, 10, 10, o.cooldown > 0 ? '#62ef88' : '#ff343c', ink)
  } else if (o.kind === 'barrel' || o.kind === 'acid') {
    const acid = o.kind === 'acid',
      lit = acid ? '#cdff36' : '#ff6c48',
      mid = acid ? '#80c722' : '#e22040'
    const grad = gradient(c, -r, r * 2, acid ? '#13553c' : '#68122a', mid, lit)
    disc(c, 0, -5, r, 8, ink, ink)
    box(c, -r, -h, r * 2, h - 4, grad, 4, ink, 3)
    for (const y of [-h + 5, -11])
      box(
        c,
        -r - 1,
        y,
        2 * r + 2,
        6,
        gradient(c, -r, 2 * r, '#393143', '#736777', '#fff2c2'),
        3,
        ink,
        1.6,
      )
    disc(c, 0, -h, r, 7, '#766172', ink, 3)
    disc(c, 0, -h, 12, 4, mid, ink, 1)
    disc(c, 0, -23, 10, 10, acid ? lit : '#ffedbb', ink)
    label(c, acid ? '!' : '☠', 0, -22, ink, 16)
    if (!acid) {
      line(c, ink, 4, 0, -h, -3, -h - 9, 3, -h - 13)
      disc(c, 3, -h - 13, 4 + Math.sin(t * 21), 4, '#fffa8a', '#ff6b22')
    } else {
      for (let i = 0; i < 3; i++)
        disc(c, i * 6 - 7, -h - ((t * 19 + i * 7) % 18), 3, 3, lit, '#397b2b', 1)
    }
  } else if (o.kind === 'crate') {
    box(c, -r, -h, 2 * r, h, '#994d32', 3, ink, 3)
    box(c, -r, -h - 9, 2 * r, 13, '#eda356', 3, ink, 3)
    for (const d of [-1, 1]) {
      line(c, ink, 10, -16 * d, -32, 16 * d, -6)
      line(c, '#f1b162', 6, -16 * d, -32, 16 * d, -6)
    }
    for (const d of [-16, 16]) for (const y of [-32, -6]) disc(c, d, y, 1.8, 1.8, ink)
  } else {
    const col = o.kind === 'column'
    box(c, -r, -13, 2 * r, 17, b.wall, 4, ink, 3)
    box(c, -r + 3, -h, 2 * r - 6, h - 6, gradient(c, -r, 2 * r, b.wall, b.floor, b.accent), 5, ink, 3)
    for (let j = 1; j < 3; j++) line(c, '#260d2855', 3, -r + 5, (-j * h) / 3, r - 5, (-j * h) / 3)
    box(c, -r - 2, -h, 2 * r + 4, 16, b.wall, 4, ink, 3)
    box(c, -r - 2, -h - 12, 2 * r + 4, 19, b.floor, 5, ink, 3)
    box(c, -r + 2, -h - 10, 2 * r - 4, 12, '#fff1d446', 4, '#ffefda82')
    if (col) {
      disc(c, 0, -h * 0.5, 15, 16, b.wall, ink)
      label(c, b.motif, 0, -h * 0.5, b.accent, 20)
    } else for (const x of [-17, 0, 17]) disc(c, x, -h + 12, 3, 3, b.accent, ink, 1)
    if (o.hp < 4) line(c, ink, 2, 7, -h, 4, -h + 13, 11, -h + 21, 5, -h + 34)
  }
  if (o.kind === 'wall' || o.kind === 'column' || o.kind === 'crate') {
    if (room.world === 1) {
      box(c, -r + 5, -h + 4, 2 * r - 10, 11, '#6bd2e8', 2, '#31324e', 1.4)
      for (let x = -r + 9; x < r - 6; x += 9) disc(c, x, -h + 9, 2.5, 2.5, '#ffdd7b', '#562645', 0.8)
    } else if (room.world === 8) {
      for (let x = -r + 7; x < r - 3; x += 9)
        line(c, '#8cbd56dc', 2, x, -h + 1, x - 2, -h + 6, x + 1, -h + 13)
    } else if (room.world === 11) {
      // Sewer ironwork: a riveted hatch on the existing collidable prop.
      box(c, -r + 6, -h + 3, 2 * r - 12, 14, '#3e4a4b', 3, '#202730', 1.8)
      for (let x = -r + 10; x < r - 5; x += 7) line(c, '#97a5a0', 2, x, -h + 6, x, -h + 14)
    } else if (room.world === 17) {
      // Heat-fissured stone casing on the lava arena's unchanged prop geometry.
      box(c, -r + 3, -h + 2, 2 * r - 6, 14, '#49404a', 2, '#291e30', 1.5)
      line(c, '#db7543', 3, -r + 6, -h + 7, -r * 0.3, -h + 11, 0, -h + 5, r - 6, -h + 10)
      line(c, '#ffb65f', 1, -r + 6, -h + 7, -r * 0.3, -h + 11, 0, -h + 5, r - 6, -h + 10)
    } else if (room.world === 18) {
      // Golden marble capital matching the heaven gate.
      box(c, -r + 3, -h + 2, 2 * r - 6, 12, '#e8d5a5', 2, '#a98b58', 1.5)
      line(c, '#ad8d55', 2, -r + 7, -h + 8, 0, -h + 11, r - 7, -h + 8)
      disc(c, 0, -h + 6, 5, 5, '#fff0af', '#a98b58', 1)
    } else if (room.world === 19) {
      line(c, '#ffd888', 2, -r + 5, -h + 8, 0, -h + 13, r - 5, -h + 8)
      disc(c, 0, -h + 13, 3.5, 4, '#f05268', '#412033', 1)
    }
  }
  c.restore()
}
export function paintFoe(c: Pen, e: Foe, gore: number) {
  const { x, y, z, r } = e
  c.save()
  c.translate(x, y - z)
  if (z < -12) {
    c.translate(0, z + 17)
    disc(c, 0, 0, r, 9, ink, '#a87a51', 4)
    c.restore()
    return
  }
  if (e.anim.state === 'dead') {
    sprite(c, e, gore)
    c.restore()
    return
  }
  if (e.shield > 0) disc(c, 0, 0, r * 1.53, r * 1.53, '#79dfff42', '#baf7ff', 3)
  sprite(c, e, gore)
  if (e.elite || e.id >= 84) {
    const top = -r * 1.3
    line(c, ink, 7, -16, top - 12, -11, top + 2, 11, top + 2, 16, top - 12)
    line(c, '#ffdc38', 4, -16, top - 12, -11, top + 2, 11, top + 2, 16, top - 12)
    disc(c, 0, top - 5, 6, 6, '#ed2054', '#ffdc38')
  }
  const top = -r * 1.65 - (e.elite ? 10 : 0)
  box(c, -r, top, r * 2, 6, ink, 2, ink, 1)
  c.fillStyle = e.shield ? '#6cd9ff' : e.elite ? '#ffb938' : '#ff394b'
  c.fillRect(
    -r + 1,
    top + 1,
    (2 * r - 2) * (e.shield ? e.shield / Math.ceil(e.max * 0.35) : e.hp / e.max),
    4,
  )
  if (e.affix >= 0) label(c, ['💥', '❄', '🛡'][e.affix], r + 10, top + 4, '#fff', 18)
  c.restore()
}
export function paintZone(c: Pen, h: Hazard, t: number) {
  const { kind: k, r, length: len } = h,
    warning = h.age < h.warn
  const progress = warning ? h.age / h.warn : 1
  c.save()
  c.translate(h.x, h.y)
  if (len) {
    c.rotate(h.angle)
    c.lineCap = 'round'
    line(c, warning ? '#e9003766' : k === 'current' ? '#43eff9ad' : '#ff2468bb', r * 2, 0, 0, len, 0)
    if (warning) {
      c.beginPath()
      c.moveTo(0, -r)
      c.lineTo(len, -r)
      c.arc(len, 0, r, -Math.PI / 2, Math.PI / 2)
      c.lineTo(0, r)
      c.arc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2)
      c.closePath()
      c.strokeStyle = '#1a1024'
      c.lineWidth = 7
      c.stroke()
      c.strokeStyle = '#fff3a6'
      c.lineWidth = 2.6
      c.stroke()
    } else for (const side of [-1, 1]) line(c, '#ffe289', 3, 0, r * side, len, r * side)
    if (!warning) {
      line(c, k === 'hook' ? '#746275' : '#fffad7', 5, 0, 0, len, 0)
      for (let x = (t * 140) % 36; x < len; x += 36) {
        if (k === 'grid') line(c, '#7dfaff', 3, x, -r, x + 19, -5, x + 6, 3, x + 25, r)
        if (k === 'hook') disc(c, x, 0, 9, 6, '#0000', '#e3dee1')
        if (k === 'current') line(c, 'white', 3, x, -10, x + 12, 0, x, 10)
      }
    }
  } else if (warning) {
    // The warning always keeps a dark outer ring and a pale inner ring, even at gore=0.
    disc(c, 0, 0, r, r, '#d1003342')
    disc(c, 0, 0, r * progress, r * progress, '#ff002c5e')
    disc(c, 0, 0, r, r, '#0000', '#1a1024', 7)
    const inner = Math.max(1, r - 1.25)
    disc(c, 0, 0, inner, inner, '#0000', '#fff3a6', 2.6)
    shadow(c, 0, 0, r * progress)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      line(c, '#ffefcc', 3, r - 8, 0, r + 4, 0)
    }
    if (k === 'balloon') {
      line(c, ink, 2, 0, 0, 0, -39)
      disc(c, 0, -48, r * 0.25, r * 0.31, '#ff3253', ink)
      label(c, '!', 0, -48, 'white', 24)
    }
  } else if (!moving(k)) {
    const fill =
      k === 'puddle' || k === 'acid' || k === 'spores'
        ? '#abf330b3'
        : k === 'sand'
          ? '#dca460d0'
          : k === 'ice'
            ? '#84f6ffba'
            : '#f22e48aa'
    disc(c, 0, 0, r, r, fill, '#ffdb98')
    c.save()
    c.rotate(t * 2)
    switch (k) {
      case 'drain':
        gear(c, 32, t * 7)
        break
      case 'drill':
        for (let i = 0; i < 4; i++) gear(c, 38 - i * 9, t * 8 + i)
        break
      case 'bricks':
        for (let j = 0; j < 4; j++) {
          c.rotate(tau / 4)
          box(c, 3, 3, 19, 19, ['#fb4744', '#64be50', '#feda34', '#3dadff'][j])
          disc(c, 13, 13, 5, 5, '#fff5', ink, 1)
        }
        break
      case 'defib':
        line(c, '#fff', 4, -r, 0, -14, 0, -5, -26, 5, 23, 11, 0, r, 0)
        break
      case 'acid':
      case 'puddle':
      case 'lava':
      case 'spores':
      case 'oven':
        for (let j = 0; j < 11; j++) {
          c.rotate(2.4)
          disc(
            c,
            (r * (j + 1)) / 13,
            0,
            7 + Math.sin(j + t * 8) * 3,
            8,
            k === 'spores' ? '#ca7cff' : k === 'oven' || k === 'lava' ? '#ff9b0a' : '#42bb21',
            '#fffa87',
          )
        }
        break
      case 'rune':
        disc(c, 0, 0, r * 0.73, r * 0.73, '#35172872', '#ff935b', 2)
        for (let j = 0; j < 5; j++) {
          c.rotate(tau / 5)
          line(c, '#ffbfac', 3, r * 0.95, 0, -r * 0.78, r * 0.56)
        }
        break
      case 'sand':
        for (let j = 1; j <= 6; j++) disc(c, j * 1.6, 0, (r * j) / 7, (r * j) / 7, '#0000', '#874328a6')
        break
      case 'hands':
        for (let j = 0; j < 4; j++) {
          c.rotate(tau / 4)
          label(c, '✋', 0, 24 + Math.sin(t * 9) * 7, '#fff', 30)
        }
        break
      default:
        disc(c, 0, 0, r * 0.78, r * 0.78, '#ffde6e93', '#fff5a9', 5)
    }
    c.restore()
  }
  c.restore()
}
export function paintHazard(c: Pen, h: Hazard, t: number) {
  const { kind: k, r } = h
  if (!falling(k) && (!moving(k) || h.age < h.warn)) return
  c.save()
  c.translate(h.x, h.y + 16 - h.z)
  switch (k) {
    case 'ice':
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-16, -78)
      c.lineTo(17, -68)
      c.closePath()
      c.fillStyle = '#87dcff'
      c.fill()
      c.strokeStyle = '#e7ffff'
      c.stroke()
      line(c, 'white', 3, -7, -65, 0, -18)
      break
    case 'muffin':
      c.rotate(t * 8)
      box(c, -20, -16, 40, 28, '#ed794a')
      disc(c, 0, -17, 27, 19, '#ff92ab', ink)
      disc(c, 4, -35, 7, 7, '#ff2148', ink)
      break
    case 'light':
      line(c, '#fff59b88', r * 1.6, 0, -1700, 0, 0)
      line(c, '#fffbe4', 16 + 5 * Math.sin(20 * t), 0, -1700, 0, 0)
      break
    case 'guillotine':
      box(c, -36, -53, 72, 48, '#dce4ef')
      line(c, '#fc2049', 9, -36, 3, 36, -11)
      box(c, -38, -61, 76, 15, '#803231')
      break
    case 'ball':
      disc(c, 0, -r, r, r, '#ffefe9', ink)
      c.translate(0, -r)
      c.rotate(t * 6)
      label(c, '✿', 0, 0, '#4261b4', 28)
      break
    case 'cart':
      box(c, -32, -44, 64, 37, '#e62949')
      for (const x of [-19, 19]) disc(c, x, -6, 9, 9, '#888', ink)
      label(c, '★', 0, -24, '#ffcf22', 22)
      break
    default:
      gear(c, r, t * 10)
  }
  c.restore()
}
