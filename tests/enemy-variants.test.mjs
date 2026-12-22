import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enemies } from '../src/data/enemies.ts'
import { enemyVariant } from '../src/graphics/enemyVariants.ts'

test('a másodlagos ellenfelek saját palettával és jelvénnyel jelennek meg', () => {
  for (let id = 0; id < 52; id++) assert.equal(enemyVariant(id), undefined)
  const alternates = enemies.map((actor, id) => ({ actor, variant: enemyVariant(id) })).slice(52, 84)
  assert.equal(alternates.length, 32)
  assert.equal(new Set(alternates.map(({ variant }) => variant.badge)).size, 32)
  assert.equal(new Set(alternates.map(({ variant }) => variant.filter)).size, 32)
  assert.ok(alternates.every(({ actor, variant }) => actor.rank === 'normal' && variant.badge))
  for (let id = 84; id < 104; id++) {
    assert.equal(enemies[id].rank, 'mini')
    assert.match(enemyVariant(id).filter, /^hue-rotate/)
    assert.ok(enemyVariant(id).badge)
    assert.ok(enemyVariant(id).crest)
  }
  const minis = Array.from({ length: 20 }, (_, n) => enemyVariant(n + 84))
  assert.equal(new Set(minis.map(({ crest }) => crest)).size, 20)
  assert.equal(new Set(minis.map(({ badge }) => badge)).size, 20)
})
