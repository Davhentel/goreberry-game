import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { inflateSync } from 'node:zlib'
import { weapons100 } from '../src/data/weapons100.ts'
import { armors100 } from '../src/data/armors100.ts'

const assets = new URL('../public/assets/', import.meta.url)
function png(path) {
  const bytes = readFileSync(new URL(path, assets))
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG', path)
  assert.equal(bytes.subarray(12, 16).toString(), 'IHDR', path)
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[25]]
}

// Decode the 8-bit, non-interlaced RGBA PNGs independently of Pillow. The
// five PNG row filters are reversed before inspecting the actual alpha plane.
function pixels(path) {
  const bytes = readFileSync(new URL(path, assets))
  const [width, height, color] = png(path)
  assert.equal(color, 6, path)
  assert.equal(bytes[24], 8, path)
  assert.equal(bytes[28], 0, path)
  const data = []
  for (let offset = 8; offset < bytes.length;) {
    const length = bytes.readUInt32BE(offset)
    if (bytes.subarray(offset + 4, offset + 8).toString() === 'IDAT')
      data.push(bytes.subarray(offset + 8, offset + 8 + length))
    offset += length + 12
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * 4
  const rgba = Buffer.alloc(stride * height)
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
  }
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    assert.ok(filter >= 0 && filter <= 4, path)
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x
      const a = x >= 4 ? rgba[i - 4] : 0
      const b = y > 0 ? rgba[i - stride] : 0
      const c = y > 0 && x >= 4 ? rgba[i - stride - 4] : 0
      const predictor = [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][filter]
      rgba[i] = (raw[y * (stride + 1) + x + 1] + predictor) & 255
    }
  }
  let left = width, right = -1, top = height, bottom = -1, count = 0
  let edgeAlpha = 0, soft = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4
    const alpha = rgba[i + 3]
    if (alpha === 0) rgba.fill(0, i, i + 3)
    if (alpha > 0 && alpha < 255) soft++
    if (x < 8 || x >= width - 8 || y < 8 || y >= height - 8)
      edgeAlpha = Math.max(edgeAlpha, alpha)
    if (alpha < 128) continue
    left = Math.min(left, x); right = Math.max(right, x)
    top = Math.min(top, y); bottom = Math.max(bottom, y); count++
  }
  return {left, right, top, bottom, count, edgeAlpha, soft, rgba,
    width: right - left + 1, height: bottom - top + 1,
    hash: createHash('sha256').update(rgba).digest('hex')}
}

test('A kaszapenge teljes íve és a jeges számszeríj valódi keresztága megjelent', () => {
  const count = (rgba, x0, y0, x1, y1, test) => {
    let result = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * 192 + x) * 4
      if (rgba[i + 3] >= 128 && test(rgba[i], rgba[i + 1], rgba[i + 2])) result++
    }
    return result
  }
  const blade = pixels('weapons/73.png').rgba
  // The missing crescent was the lower-right, not the existing shaft or
  // riveted mounting plate. Verify metal, blood-red edge, and upper hook.
  assert.ok(count(blade, 148, 100, 174, 134, (r,g,b) => r > 1.3*g && r > 1.3*b) > 250)
  assert.ok(count(blade, 146, 78, 171, 102, (r,g,b) =>
    Math.max(r,g,b) - Math.min(r,g,b) < 35 && Math.max(r,g,b) > 80) > 300)
  assert.ok(count(blade, 128, 50, 151, 66, () => true) > 100)
  const crossbow = pixels('weapons/30.png').rgba
  // Regions unique to the new crossbow: long diagonal stock, icy bolt
  // and both transverse limbs (none occupied by the former flat bow).
  assert.ok(count(crossbow, 24, 115, 72, 170, () => true) > 1300)
  assert.ok(count(crossbow, 102, 32, 130, 71, (r,g,b) => b > 1.25*r) > 220)
  assert.ok(count(crossbow, 20, 18, 48, 62, () => true) > 50)
  assert.ok(count(crossbow, 138, 94, 169, 119, () => true) > 190)
  // Item IDs still refer to the same filenames.
  const source = readFileSync(new URL('../src/graphics/IconRegistry.tsx', import.meta.url), 'utf8')
  const lookup = [...source.match(/const weapons = \[([^\]]+)\]/)[1].matchAll(/\d+/g)].map(([n]) => Number(n))
  assert.equal(lookup.indexOf(55 + 1) + 1, 73)
  assert.equal(lookup.indexOf(26 + 1) + 1, 30)
  assert.ok(source.includes("['weapons/30', 'weapons/77', 'weapons/85']"))
})

test('A hét javított fegyverkép a megfelelő, változatlan tárgyazonosítóra mutat', () => {
  const source = readFileSync(new URL('../src/graphics/IconRegistry.tsx', import.meta.url), 'utf8')
  const lookup = [...source.match(/const weapons = \[([^\]]+)\]/)[1].matchAll(/\d+/g)].map(([n]) =>
    Number(n),
  )
  const pairs = new Map([
    ['Horgászbot Horoggal', 46],
    ['Élezett Vonalzó', 47],
    ['Krumplinyomó Pöröly', 27],
    ['Bordakosár Számszeríj', 17],
    ['Koponya-Bot', 18],
    ['Szegecsbelövő Géppuska', 33],
    ['Vér-Láncos Sarló', 70],
  ])
  for (const [name, tile] of pairs) {
    const item = weapons100.find((weapon) => weapon.name === name)
    assert.ok(item, name)
    assert.equal(lookup.indexOf(item.id + 1) + 1, tile, name)
  }
})

test('A 208 egyedi tárgykép valódi, élsimított, margózott átlátszó kivágás', () => {
  const hashes = new Set()
  for (const folder of ['weapons', 'armors']) {
    const names = readdirSync(new URL(folder + '/', assets))
    assert.equal(names.filter((name) => /^\d+\.png$/.test(name)).length, 104)
    for (let i = 1; i <= 104; i++) {
      const path = folder + '/' + i + '.png'
      assert.deepEqual(png(path), [192, 192, 6], path)
      const p = pixels(path)
      assert.ok(!hashes.has(p.hash), 'Ismétlődő kép: ' + path)
      hashes.add(p.hash)
      assert.ok(p.edgeAlpha < 16, 'A kivágás eléri a vászon szélét: ' + path)
      assert.ok(p.soft > 30, 'Hiányzó élsimítás: ' + path)
      assert.ok(Math.max(p.width, p.height) >= 140 && Math.max(p.width, p.height) <= 166,
        'Nem megfelelő kontúrméret: ' + path)
      assert.ok(p.count > 250 && p.count < p.width * p.height * .98,
        'Üres kép vagy téglalapban bennmaradt háttér: ' + path)
    }
  }
  assert.equal(hashes.size, 208)
})

test('A 204 felszerelés azonosítója és az ikonok teljes hozzárendelése változatlan', () => {
  const defs = [...weapons100, ...armors100]
  assert.deepEqual(defs.map(d => d.id), Array.from({length: 204}, (_, i) => i))
  const source = readFileSync(new URL('../src/graphics/IconRegistry.tsx', import.meta.url), 'utf8')
  for (const [name, length] of [['weapons', 104], ['armors', 100]]) {
    const lookup = [...source.match(new RegExp('const ' + name + ' = \\[([^\\]]+)\\]'))[1].matchAll(/\d+/g)]
      .map(([n]) => Number(n)).filter(n => n !== 0)
    assert.deepEqual(lookup.slice().sort((a, b) => a - b), Array.from({length}, (_, i) => i + 1))
  }
})

test('A húsz külön főboss-sziluett a változatlan portré mellett elérhető', () => {
  for (let i = 1; i <= 20; i++) {
    assert.deepEqual(png('bosses/' + i + '_silhouette.png'), [320, 320, 6])
    const p = pixels('bosses/' + i + '_silhouette.png')
    assert.ok(p.count > 500 && p.count < p.width * p.height * .97, 'Valódi sziluett: ' + i)
    png('bosses/' + i + '.png')
  }
})
