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
const { itemData, items } = await import('../src/catalog.ts')
const { parseSave, addItem, MAX_CURRENCY } = await import('../src/store/gameStore.ts')
const { grantCombatLoot, creditCurrency } = await import('../src/engine/LootReward.ts')
const { RunStats } = await import('../src/engine/RunStats.ts')

const ultimate = itemData.filter(({ rarity }) => rarity === 4).map(({ id }) => id)
function filled() {
  const s = parseSave(JSON.stringify({ version: 2, gold: 5000, gems: 10, shards: 20 }))
  for (const id of ultimate) {
    addItem(s, id)
    s.quantities[id] = 999
  }
  return s
}

test('A teljes Ultimátum készlet sorsolás helyett valódi átváltást kap, fantom-VÉR-KASZA nélkül', () => {
  const s = filled()
  const before = s.quantities.slice()
  const result = grantCombatLoot(s, 4, () => assert.fail('Teli készletben nem sorsolhat'))
  assert.deepEqual(result, { kind: 'converted', credit: { gold: 60, gems: 0, shards: 15 } })
  assert.deepEqual(s.quantities, before)
  assert.deepEqual([s.gold, s.gems, s.shards], [5060, 10, 35])
  const run = new RunStats()
  run.convertLoot(result.credit.gold, result.credit.shards)
  assert.equal(run.drops.includes('VÉR-KASZA'), false)
  assert.deepEqual([run.convertedDrops, run.rewardGold, run.shards], [1, 60, 15])
  assert.deepEqual(grantCombatLoot(s, -1), { kind: 'none' })
})

test('Csak az átadható ritkaságból sorsol: az utolsó szabad darab után kárpótlás jár', () => {
  const s = filled()
  const id = ultimate.find((id) => items[id] === 'VÉR-KASZA')
  assert.ok(ultimate.includes(id))
  s.quantities[id] = 998
  assert.deepEqual(grantCombatLoot(s, 4, () => 0.99), { kind: 'item', id })
  assert.equal(s.quantities[id], 999)
  assert.equal(grantCombatLoot(s, 4, () => assert.fail()).kind, 'converted')
  assert.equal(s.quantities[id], 999)
})

test('A kárpótlás és a szobajutalom is csak a plafonig jóváírt valutát könyveli', () => {
  const s = filled()
  s.gold = MAX_CURRENCY - 7
  s.gems = MAX_CURRENCY
  s.shards = MAX_CURRENCY - 1
  const result = grantCombatLoot(s, 4, () => assert.fail())
  assert.deepEqual(result, { kind: 'converted', credit: { gold: 7, gems: 0, shards: 1 } })
  assert.deepEqual(creditCurrency(s, { gold: 200, gems: 2, shards: 3 }), { gold: 0, gems: 0, shards: 0 })
  const run = new RunStats()
  run.convertLoot(result.credit.gold, result.credit.shards)
  const capped = grantCombatLoot(s, 4)
  run.convertLoot(capped.credit.gold, capped.credit.shards)
  assert.deepEqual(
    [run.rewardGold, run.gems, run.shards, run.convertedDrops, run.cappedDrops, run.drops.length],
    [7, 0, 1, 1, 1, 0],
  )
  assert.deepEqual([s.gold, s.gems, s.shards], [MAX_CURRENCY, MAX_CURRENCY, MAX_CURRENCY])
})
