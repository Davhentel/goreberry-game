import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

const assets = new URL('../public/assets/', import.meta.url)
const load = name => readFileSync(new URL(name, assets))
const ids = n => Array.from({ length: n }, (_, i) => i + 1)
const heroes = ids(9).flatMap(i => ['front', 'side', 'back', 'action'].map(view => `characters/${i}-${view}`))
const gear = ['weapons', 'armors'].flatMap(folder => ids(104).map(i => `${folder}/${i}`))
const biomes = ids(20).map(i => `biomes/${i}`)
const thumbs = ids(9).map(i => `characters/thumbs/${i}`)

function webp(name) {
  const b = load(name)
  assert.equal(b.toString('ascii', 0, 4), 'RIFF', name)
  assert.equal(b.toString('ascii', 8, 12), 'WEBP', name)
  assert.equal(b.readUInt32LE(4) + 8, b.length, name)
  let width, height, format
  for (let p = 12; p + 8 <= b.length;) {
    const kind = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4), pos = p + 8
    assert.ok(pos + size <= b.length, name)
    if (kind === 'VP8L') {
      assert.equal(b[pos], 0x2f, name)
      const flags = b.readUInt32LE(pos + 1)
      width = (flags & 0x3fff) + 1
      height = ((flags >>> 14) & 0x3fff) + 1
      format = 'lossless'
    } else if (kind === 'VP8 ') {
      assert.deepEqual([...b.subarray(pos + 3, pos + 6)], [0x9d, 0x01, 0x2a], name)
      width = b.readUInt16LE(pos + 6) & 0x3fff
      height = b.readUInt16LE(pos + 8) & 0x3fff
      format = 'lossy'
    }
    p = pos + size + size % 2
  }
  assert.ok(format, name)
  return { width, height, format, bytes: b.length }
}
function png(name) {
  const b = load(name)
  assert.equal(b.toString('ascii', 1, 4), 'PNG', name)
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bytes: b.length }
}

test('Az E6 WebP készlet teljes, az eredeti PNG-k és méretek megmaradtak', () => {
  for (const [folder, count] of [['characters', 36], ['weapons', 104], ['armors', 104], ['biomes', 20], ['characters/thumbs', 9]])
    assert.equal(readdirSync(new URL(folder + '/', assets)).filter(n => n.endsWith('.webp')).length, count, folder)
  for (const stem of [...heroes, ...gear, ...biomes, ...thumbs]) {
    const old = png(stem + '.png'), next = webp(stem + '.webp')
    assert.deepEqual([next.width, next.height], [old.width, old.height], stem)
    assert.equal(next.format, heroes.includes(stem) || gear.includes(stem) ? 'lossless' : 'lossy', stem)
    if (thumbs.includes(stem)) assert.ok(Math.max(next.width, next.height) >= 128 && Math.max(next.width, next.height) <= 160, stem)
  }
  for (const g of [heroes, gear, biomes])
    assert.ok(g.reduce((n, stem) => n + webp(stem + '.webp').bytes, 0) < g.reduce((n, stem) => n + png(stem + '.png').bytes, 0))
  const thumbBytes = thumbs.reduce((n, stem) => n + webp(stem + '.webp').bytes, 0)
  const frontBytes = ids(9).reduce((n, i) => n + png(`characters/${i}-front.png`).bytes, 0)
  assert.ok(thumbBytes < frontBytes * .12, { thumbBytes, frontBytes })
  for (const i of ids(20)) png(`bosses/${i}.png`)
  for (const i of [6, 9]) png(`characters/${i}-action-combat.png`)
})

test('A képtartalom-verzió az optimalizált képekhez és PNG visszaesésekhez tartozik', () => {
  const sha = createHash('sha256')
  for (const stem of [...heroes, ...gear, ...biomes, ...thumbs]) for (const suffix of ['.png','.webp']) {
    const path = stem + suffix
    sha.update(path).update(load(path))
  }
  const mod = readFileSync(new URL('../src/data/assetVersion.ts', import.meta.url), 'utf8')
  assert.match(mod, new RegExp(`ART_VERSION = '${sha.digest('hex').slice(0,12)}'`))
})
