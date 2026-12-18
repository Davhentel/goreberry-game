import assert from 'node:assert/strict'
import { test } from 'node:test'
import { roomVictoryReward, shardMultiplier } from '../src/engine/VictoryReward.ts'

test('A pályaválasztó első győzelmi előnézete a hiteles szobajutalmat mutatja', () => {
  const ordinary = { gems: 1, shards: 2, carriedFifths: 0 }
  assert.deepEqual(roomVictoryReward('campaign'), ordinary)
  assert.deepEqual(roomVictoryReward('campaign', 1), ordinary)
  assert.deepEqual(roomVictoryReward('daily', 0), { ...ordinary, gems: 2 })
  assert.deepEqual(roomVictoryReward('endless', 4), { gems: 0, shards: 0, carriedFifths: 0 })
})

test('Csak a kétdarabos Csont-Király bónusz görgeti az ötödöket a következő szoba tényleges jóváírásába', () => {
  assert.equal(shardMultiplier(1), 1)
  assert.equal(shardMultiplier(2), 1.2)
  let fifths = 0
  const paid = Array.from({ length: 5 }, (_, i) => {
    const preview = roomVictoryReward(i > 1 ? 'daily' : 'campaign', 2, fifths)
    const actual = roomVictoryReward(i > 1 ? 'daily' : 'campaign', 4, fifths)
    assert.deepEqual(preview, actual)
    fifths = actual.carriedFifths
    return actual.shards
  })
  assert.deepEqual(paid, [2, 2, 3, 2, 3])
  assert.equal(fifths, 0)
})
