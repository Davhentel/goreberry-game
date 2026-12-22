import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const assets = new URL('../public/assets/', import.meta.url)
const paths = (dir, filter = () => true) =>
  readdirSync(new URL(dir + '/', assets)).filter(filter).map(file => dir + '/' + file)
const digest = files => {
  const hash = createHash('sha256')
  for (const file of files.sort()) {
    hash.update(file + '\0')
    hash.update(createHash('sha256').update(readFileSync(new URL(file, assets))).digest())
  }
  return hash.digest('hex')
}

test('E4 csak a két célzott tárgyrajzot módosítja: a többi 206 változatlan', () => {
  const files = [...paths('weapons', f => /^\d+\.png$/.test(f) && !['30.png','73.png'].includes(f)),
    ...paths('armors', f => /^\d+\.png$/.test(f))]
  assert.equal(files.length, 206)
  assert.equal(digest(files), '0d8c44cffc30fa5f4dd2d3a37c484dc67e9d3de3be6c7d43b81d752b296c2138')
})

test('E4 megőrzi a 20 főellenfél-portrét, 20 sziluettet és 36 menüs hősrajzot', () => {
  const bosses = paths('bosses', f => /^\d+(_silhouette)?\.png$/.test(f))
  const actors = paths('characters', f => /^\d+-(front|side|back|action)\.png$/.test(f))
  assert.equal(bosses.length, 40)
  assert.equal(actors.length, 36)
  assert.equal(digest(bosses), '9b9dfd180daa3af0c0f8adb74486fc51e0b960cacc596ae03578f621a3c404bd')
  assert.equal(digest(actors), '688213d2edb08601e694e45523a3548004d9655b41f66bd3c12b0e440b9c4925')
})

test('A nem kijelölt alapellenség- és harci főellenfél-kivágások bájtpontosan változatlanok', () => {
  const foes = paths('enemies', f => /^\d+\.png$/.test(f) && !['18.png','20.png','21.png','31.png'].includes(f))
  assert.equal(foes.length, 28)
  assert.equal(digest(foes), '5c0c18626c2903dd3055e843162c0dd11c907bccb31aed8f243b2547be1b013e')
  assert.equal(digest(['bosses/13_combat.png','bosses/14_combat.png']),
    'be965d387e35878c27d0e1655723c3306f1912179b9368e3d37d6bd494b9a293')
})
