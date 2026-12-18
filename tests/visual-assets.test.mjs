import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { weapons100 } from '../src/data/weapons100.ts'

const assets = new URL('../public/assets/', import.meta.url)
function png(path) {
  const bytes = readFileSync(new URL(path, assets))
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG', path)
  assert.equal(bytes.subarray(12, 16).toString(), 'IHDR', path)
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[25]]
}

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

test('A 208 tárgyablak egyforma méretű és átlátszóságot támogató PNG', () => {
  for (const folder of ['weapons', 'armors']) {
    const names = readdirSync(new URL(folder + '/', assets))
    assert.equal(names.filter((name) => /^\d+\.png$/.test(name)).length, 104)
    for (let i = 1; i <= 104; i++) {
      const path = folder + '/' + i + '.png'
      assert.deepEqual(png(path), [192, 192, 6], path)
    }
  }
})

test('A húsz külön főboss-sziluett a változatlan portré mellett elérhető', () => {
  for (let i = 1; i <= 20; i++) {
    assert.deepEqual(png('bosses/' + i + '_silhouette.png'), [320, 320, 6])
    png('bosses/' + i + '.png')
  }
})
