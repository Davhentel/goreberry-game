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

const game = await import('../src/store/gameStore.ts')
const { itemData, slot, rarity } = await import('../src/catalog.ts')
const CAP = game.MAX_CURRENCY
const fresh = (options = {}) =>
  game.parseSave(
    JSON.stringify({
      version: 1,
      gold: 500,
      gems: 100,
      shards: 100,
      bag: [0, 1, 2],
      equipped: [0, -1, -1, -1, -1],
      ...options,
    }),
  )

test('a levétel és felszerelés explicit szándékot követ; a duplikált levétel nem kapcsol vissza', () => {
  const s = fresh()
  assert.equal(game.unequipItem(s, 0, 0).applied, true)
  const after = structuredClone(s)
  assert.equal(game.unequipItem(s, 0, 0).applied, false)
  assert.deepEqual(s, after)
  assert.equal(game.equipItem(s, 0, 0).applied, true)
  assert.equal(game.equipItem(s, 0, 0).applied, false)
  assert.equal(s.equipped[0], 0)
  assert.equal(game.equipItem(s, 0, 1).applied, true)
  assert.equal(game.unequipItem(s, 0, 0).reason, 'stale_item')
  assert.equal(s.equipped[0], 1)
  assert.equal(game.equipItem(s, 1, 0).applied, false)
})
test('szétszedés teljes vagy részleges tárcaplafonnál nem fogyaszt tárgyat; pontosan beférő jutalom jóváíródik', () => {
  for (const [gold, shards] of [
    [CAP, CAP],
    [CAP - 1, CAP - 1],
    [CAP - 1, 0],
    [0, CAP - 1],
  ]) {
    const s = fresh({ gold, shards })
    const before = structuredClone(s)
    assert.equal(game.salvageItems(s, [1]).reason, 'wallet_cap')
    assert.deepEqual(s, before)
  }
  const s = fresh({ gold: CAP - 12, shards: CAP - 3 })
  assert.deepEqual(game.salvageItems(s, [1]), { applied: true, credited: { gold: 12, shards: 3 } })
  assert.equal(s.gold, CAP)
  assert.equal(s.shards, CAP)
  assert.equal(s.quantities[1], 0)
  assert.equal(s.bag.includes(1), false)
  const worn = fresh()
  assert.equal(game.salvageItems(worn, [0]).applied, false)
  assert.equal(worn.quantities[0], 1)
  assert.equal(game.salvageItems(worn, [1, 1]).applied, false)
  assert.equal(worn.quantities[1], 1)
})
test('Bonc-napló tárcaplafonnál sem a kifizetést, sem a fajbónuszt nem jelöli átvettnek', () => {
  for (const gems of [CAP, CAP - 1]) {
    for (const milestone of [0, 1, 2]) {
      const s = fresh({ gems, journal: [500] })
      const before = structuredClone(s)
      const reject = game.claimJournalMilestone(s, 0, milestone)
      assert.equal(reject.reason, 'wallet_cap')
      assert.deepEqual(s, before)
      assert.equal(game.speciesBonus(s, 0), 0)
      s.gems = CAP - game.journalRewards[milestone]
      const expected = game.journalRewards[milestone]
      assert.deepEqual(game.claimJournalMilestone(s, 0, milestone), {
        applied: true,
        credited: { gems: expected },
      })
      assert.equal(s.gems, CAP)
      assert.equal(s.journalClaims[0], 1 << milestone)
      assert.equal(game.speciesBonus(s, 0), [0, 0.02, 0.05][milestone])
      assert.equal(game.claimJournalMilestone(s, 0, milestone).reason, 'already_claimed')
    }
  }
})
test('összeolvasztás egységes eredménnyel, a viselt példányt és a teli célkészletet védi', () => {
  const s = fresh()
  const before = structuredClone(s)
  assert.equal(game.mergeItems(s, [0, 1, 2]).applied, false)
  assert.deepEqual(s, before)
  game.addItem(s, 0)
  const result = game.mergeItems(s, [0, 1, 2], () => 0)
  assert.equal(result.applied, true)
  assert.equal(rarity(result.itemId), 1)
  assert.equal(slot(result.itemId), 0)
  assert.equal(s.quantities[0], 1)
  assert.equal(s.equipped[0], 0)
  assert.equal(s.quantities[1], 0)
  assert.equal(s.quantities[2], 0)
  assert.equal(s.quantities[result.itemId], 1)
  const full = fresh()
  game.addItem(full, 0)
  for (const { id } of itemData.filter((i) => i.rarity === 1 && i.slot === 0)) {
    game.addItem(full, id)
    full.quantities[id] = 999
  }
  const beforeFull = structuredClone(full)
  assert.equal(game.mergeItems(full, [0, 1, 2]).reason, 'inventory_full')
  assert.deepEqual(full, beforeFull)
})
