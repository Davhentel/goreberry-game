import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context)
    } catch (error) {
      if (error.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('.')) throw error
      return next(specifier + '.ts', context)
    }
  },
})
const { parseSave, MAX_CURRENCY } = await import('../src/store/gameStore.ts')
const { commitRunReward } = await import('../src/engine/RunRewardCommit.ts')
test('Futamnyugta azonos azonosítóval csak egyszer ad jutalmat a plafonig', () => {
  const s = parseSave(JSON.stringify({ version: 2, gold: MAX_CURRENCY - 2, gems: 10, shards: 20 }))
  const receipt = {
    commitId: 'room-test-receipt',
    won: true,
    ended: false,
    cleared: 1,
    maxDps: 10,
    reward: { gold: 100, gems: 3, shards: 4 },
  }
  const credited = commitRunReward(s, receipt, () => {
    s.unlocked = 2
  })
  assert.deepEqual(credited, { gold: 2, gems: 3, shards: 4 })
  const reloaded = parseSave(JSON.stringify(s))
  reloaded.gold = 1000
  assert.deepEqual(
    commitRunReward(reloaded, receipt, () => assert.fail('ismételt könyvelés')),
    credited,
  )
  assert.deepEqual([reloaded.gold, reloaded.gems, reloaded.shards, reloaded.unlocked], [1000, 13, 24, 2])
  assert.equal(Object.keys(reloaded.runCommits).length, 1)
})
test('Sérült futamnyugta nem normalizálható néma dupla jóváírásra', () => {
  assert.throws(() =>
    parseSave(
      JSON.stringify({
        version: 2,
        gold: 100,
        runCommits: { 'room-test-receipt': { gold: 2, gems: 3 } },
      }),
    ),
  )
})
