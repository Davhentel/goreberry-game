import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const ui = new URL('../public/assets/ui/', import.meta.url)
const read = (file) => readFileSync(new URL(file, ui))
function webp(file) {
  const bytes = read(file)
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  let width,
    height,
    alpha = false
  for (let pos = 12; pos + 8 <= bytes.length;) {
    const kind = bytes.toString('ascii', pos, pos + 4)
    const size = bytes.readUInt32LE(pos + 4),
      data = pos + 8
    assert.ok(data + size <= bytes.length, file)
    if (kind === 'VP8X') {
      alpha = Boolean(bytes[data] & 0x10)
      width = bytes.readUIntLE(data + 4, 3) + 1
      height = bytes.readUIntLE(data + 7, 3) + 1
    } else if (kind === 'VP8 ' && width === undefined) {
      assert.deepEqual([...bytes.subarray(data + 3, data + 6)], [0x9d, 0x01, 0x2a])
      width = bytes.readUInt16LE(data + 6) & 0x3fff
      height = bytes.readUInt16LE(data + 8) & 0x3fff
    }
    pos = data + size + (size % 2)
  }
  return { width, height, alpha, bytes: bytes.length }
}

test('A menü WebP változatai megfelelő méretűek, a cím áttetsző és az eredeti fájlok megmaradtak', () => {
  const cases = [
    ['camp-1360.webp', 1360, 664, false, 'camp.jpg'],
    ['camp-2048.webp', 2048, 1000, false, 'camp.jpg'],
    ['title-480.webp', 480, 221, true, 'title.png'],
    ['title-760.webp', 760, 350, true, 'title.png'],
  ]
  for (const [file, width, height, alpha, original] of cases) {
    const actual = webp(file)
    assert.deepEqual([actual.width, actual.height, actual.alpha], [width, height, alpha], file)
    assert.ok(actual.bytes < read(original).length * 0.45, file)
  }
  assert.ok(webp('camp-1360.webp').bytes < webp('camp-2048.webp').bytes)
  assert.ok(webp('title-480.webp').bytes < webp('title-760.webp').bytes)
})

function png(file) {
  const buffer = read(file)
  const width = buffer.readUInt32BE(16), height = buffer.readUInt32BE(20)
  assert.equal(buffer[24], 8)
  assert.equal(buffer[25], 6)
  assert.equal(buffer[28], 0)
  const chunks = []
  for (let p = 8; p < buffer.length;) {
    const n = buffer.readUInt32BE(p)
    if (buffer.toString('ascii', p + 4, p + 8) === 'IDAT') chunks.push(buffer.subarray(p + 8, p + 8 + n))
    p += n + 12
  }
  const raw = inflateSync(Buffer.concat(chunks))
  const stride = width * 4, bytes = Buffer.alloc(stride * height)
  const predict = (a, b, c) => {
    const p = a + b - c
    const da = Math.abs(p-a), db = Math.abs(p-b), dc = Math.abs(p-c)
    return da <= db && da <= dc ? a : db <= dc ? b : c
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < stride; x++) {
    const i = y * stride + x
    const a = x >= 4 ? bytes[i-4] : 0
    const b = y > 0 ? bytes[i-stride] : 0
    const c = x >= 4 && y > 0 ? bytes[i-stride-4] : 0
    const f = raw[y*(stride+1)]
    bytes[i] = (raw[y*(stride+1)+x+1] + [0,a,b,Math.floor((a+b)/2),predict(a,b,c)][f]) & 255
  }
  return { width, height, alpha: (x,y) => bytes[4*(y*width+x)+3] }
}

test('A cím lila falmaradványai átlátszóak, a betűk és a csontok megmaradnak', () => {
  const title = png('title.png')
  assert.deepEqual([title.width,title.height], [909,419])
  for (const [x,y] of [[440,45],[750,10],[831,314],[896,322]]) assert.ok(title.alpha(x,y) < 70, [x,y])
  for (const [x,y] of [[110,150],[405,140],[35,285],[873,280],[123,35]]) assert.ok(title.alpha(x,y) > 200, [x,y])
})
test('A keretmentes profilkép és mindhárom favicon átlátszó négyzetes PNG', () => {
  const files = [['berry.png',192],['favicon-32.png',32],['favicon-48.png',48],['favicon-192.png',192]]
  for (const [file,size] of files) {
    const image = png(file)
    assert.deepEqual([image.width,image.height], [size,size], file)
    for (const [x,y] of [[0,0],[size-1,0],[0,size-1],[size-1,size-1]]) assert.equal(image.alpha(x,y),0,file)
    assert.ok(image.alpha(size/2|0,size/2|0)>230,file)
  }
})
