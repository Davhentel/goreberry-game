import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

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
