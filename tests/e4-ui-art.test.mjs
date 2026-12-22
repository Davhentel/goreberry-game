import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { createHash } from 'node:crypto'

const read = (file) => readFileSync(new URL('../' + file, import.meta.url))

// Verify pixels, not just filenames or PNG headers. No image library needed
// on CI: the source sprites are standard non-interlaced RGBA PNGs.
function icon(name) {
  const png = read('public/assets/ui/' + name + '.png')
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20)
  assert.deepEqual([w, h, png[24], png[25], png[28]], [192, 192, 8, 6, 0], name)
  const chunks = []
  for (let p = 8; p < png.length;) {
    const n = png.readUInt32BE(p)
    if (png.toString('ascii', p + 4, p + 8) === 'IDAT') chunks.push(png.subarray(p + 8, p + 8 + n))
    p += n + 12
  }
  const stride = 4 * w, raw = inflateSync(Buffer.concat(chunks)), decoded = Buffer.alloc(stride * h)
  const paeth = (a, b, c) => {
    const p = a + b - c, d = Math.abs(p-a), e = Math.abs(p-b), f = Math.abs(p-c)
    return d <= e && d <= f ? a : e <= f ? b : c
  }
  let left = w, right = -1, top = h, bottom = -1, count = 0, soft = 0, edge = 0
  for (let y = 0; y < h; y++) {
    const start = y * (stride+1), filter = raw[start]
    assert.ok(filter <= 4, name)
    for (let x = 0; x < stride; x++) {
      const p = y * stride + x
      const a = x >= 4 ? decoded[p-4] : 0, b = y ? decoded[p-stride] : 0
      const c = y && x >= 4 ? decoded[p-stride-4] : 0
      decoded[p] = (raw[start+x+1] + [0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter]) & 255
      if (x % 4 !== 3) continue
      const alpha = decoded[p], col = Math.floor(x/4)
      if (col < 12 || col >= w-12 || y < 12 || y >= h-12) edge = Math.max(edge, alpha)
      if (alpha > 0 && alpha < 255) soft++
      if (alpha >= 128) {
        left = Math.min(left, col); right = Math.max(right, col)
        top = Math.min(top,y); bottom=Math.max(bottom,y); count++
      }
    }
  }
  return { left,right,top,bottom,count,soft,edge,hash:createHash('sha256').update(decoded).digest('hex') }
}

test('Az E4 menü- és valutaikonok élsimított, egyedi négyzetes alfavásznak, levágott szélek nélkül', () => {
  const names = [...Array.from({ length: 8 },(_,i)=>'tab-'+i), 'tooth', 'gem', 'shard']
  const hashes = new Set()
  for (const name of names) {
    const p = icon(name)
    const margin = Math.min(p.left,p.top,191-p.right,191-p.bottom)
    assert.ok(margin >= 15 && margin <= 24, `${name}: 8–12%-os névleges margó`)
    assert.ok(p.edge < 16 && p.soft > 100, `${name}: áttetsző, sima él`)
    assert.ok(p.count > 9000 && p.count < (p.right-p.left+1)*(p.bottom-p.top+1)*0.86, `${name}: valódi körvonal, nem kártyaháttér`)
    hashes.add(p.hash)
  }
  assert.equal(hashes.size,names.length)
})

test('A HUD, a gear-panelek és a harci Aranyfog-pickup egyező valutafájlokat használnak', () => {
  const panels = read('src/Panels.tsx').toString()
  const gear = read('src/components/phase5Ui.tsx').toString()
  const room = read('src/engine/Room.ts').toString()
  assert.match(panels, /\['tooth', 'gem', 'shard'\]/)
  for (const [type, asset] of [['gold','tooth'],['gems','gem'],['shards','shard']]) {
    assert.match(gear, new RegExp(type + ": \\['" + asset + "',"))
  }
  assert.match(room, /picture\(asset\('ui\/tooth\.png'\)\)/)
})
