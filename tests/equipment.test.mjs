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
const catalog = await import('../src/catalog.ts')
const game = await import('../src/store/gameStore.ts')
const { sets6 } = await import('../src/data/sets6.ts')
const fresh = () =>
  game.parseSave(JSON.stringify({ version: 1, gold: 5000, gems: 100, shards: 100, equipped: [0] }))

test('104 fegyver és 100 felszerelés, teljes kiosztással és élő passzív adatokkal', () => {
  const { itemData, weapons, armors } = catalog
  assert.equal(weapons.length, 104)
  assert.equal(armors.length, 100)
  assert.equal(new Set(itemData.map((i) => i.name)).size, 204)
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((rank) => itemData.filter((i) => !i.slot && i.rarity === rank).length),
    [21, 26, 26, 20, 11],
  )
  assert.deepEqual(
    [1, 2, 3, 4].map((slot) => itemData.filter((i) => i.slot === slot).length),
    [25, 25, 25, 25],
  )
  assert.ok(
    itemData.every(
      (i, index) => i.id === index && Object.keys(i.stats).length > 0 && i.passive.power > 0,
    ),
  )
  assert.ok(sets6.every((set) => new Set(set.pieces.map((id) => itemData[id].slot)).size === 4))
})

test('a mentés migrációja megőrzi a régi javakat, a többszörös zsákmány pedig megmarad', () => {
  const s = game.parseSave(
    JSON.stringify({
      version: 1,
      gold: 1234,
      bag: [0, 25],
      equipped: [25],
      upgrades: { 25: 17 },
      talents: [1],
      journal: [19],
    }),
  )
  assert.equal(s.version, 2)
  assert.equal(s.gold, 1234)
  assert.equal(s.equipped[0], 25)
  assert.equal(s.upgrades[25], 17)
  assert.equal(s.journal[0], 19)
  game.addItem(s, 25)
  assert.equal(s.upgrades[25], 17)
  assert.equal(game.parseSave(JSON.stringify(s)).quantities[25], 2)
})

test('három azonos típusú és ritkaságú másolat fúziója, a viselt darab védelmével', () => {
  const s = fresh()
  game.addItem(s, 0)
  game.addItem(s, 1)
  assert.equal(game.mergeItems(s, [0, 0, 1]).applied, false)
  game.addItem(s, 2)
  const merged = game.mergeItems(s, [0, 1, 2], () => 0)
  assert.equal(merged.applied, true)
  const newId = merged.itemId
  assert.equal(catalog.rarity(newId), 1)
  assert.equal(s.quantities[0], 1)
  assert.equal(s.quantities[1], 0)
  assert.equal(game.salvageItems(s, [0]).applied, false)
  assert.equal(game.salvageItems(s, [newId]).applied, true)
  assert.ok(s.gold > 5000)
  assert.ok(s.shards > 100)
})

test('kovácsolás, zárolt mellékstat, 4/4 szett és egyszer igényelhető naplójogosultság', () => {
  const s = fresh()
  const id = 100
  game.addItem(s, id)
  assert.equal(game.applyCurse(s, id, 2, s.upgrades[id], game.curseCost, s.curses[id]).applied, true)
  assert.equal(game.upgradeItem(s, id, s.upgrades[id], game.upgradeCost(s, id)).applied, true)
  s.gems += 100
  const epic = 45
  game.addItem(s, epic)
  const first = s.affixes[epic][0]
  assert.equal(game.lockAffix(s, epic, 0, first, game.lockCost).applied, true)
  assert.equal(
    game.rerollAffixes(
      s,
      epic,
      s.upgrades[epic],
      game.rerollCost,
      [...s.affixes[epic]],
      s.locks[epic],
      () => 0,
    ).applied,
    true,
  )
  assert.equal(s.affixes[epic][0], first)
  for (const p of sets6[0].pieces) {
    game.addItem(s, p)
    assert.equal(game.equipItem(s, catalog.slot(p), p).applied, true)
  }
  assert.equal(game.stats(s).gear.sets[0], 4)
  s.journal[0] = 500
  assert.equal(game.claimJournal(s, 0, 1).applied, true)
  assert.equal(game.speciesBonus(s, 0), 0.02)
  assert.equal(game.claimJournal(s, 0, 1).applied, false)
  assert.equal(game.claimJournal(s, 0, 2).applied, true)
  assert.equal(game.speciesBonus(s, 0), 0.05)
})

test('láda garantált ritkasága, napi rotáció és csak egyszeri napi vásárlás', () => {
  const s = fresh()
  s.pity[2] = game.chests[2].limit - 1
  const opened = game.openChest(s, 2, () => 0)
  assert.equal(opened.applied, true)
  const id = opened.itemId
  assert.equal(catalog.rarity(id), 4)
  assert.equal(s.pity[2], 0)
  const day = new Date(2026, 11, 17)
  const tomorrow = new Date(2026, 11, 18)
  const offers = game.dailyOffers(day)
  assert.equal(new Set(offers).size, 6)
  assert.notDeepEqual(game.dailyOffers(tomorrow), offers)
  assert.equal(game.buyDailyItem(s, offers[0], day).applied, true)
  assert.equal(game.buyDailyItem(s, offers[0], day).applied, false)
})
