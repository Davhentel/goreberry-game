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
const origin = new Map()
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem: (key, value) => origin.set(key, String(value)),
  removeItem: (key) => origin.delete(key),
}
globalThis.window = new EventTarget()
const g = await import('../src/store/gameStore.ts')
const { itemData } = await import('../src/catalog.ts')
const { previewCurrency, creditCurrency } = await import('../src/engine/LootReward.ts')
const { MAX_CURRENCY: cap } = g
const fresh = () => g.parseSave(JSON.stringify({ version: 2, gold: 5000, gems: 100, shards: 0 }))
function fill(s, rank) {
  for (const item of itemData.filter((i) => i.rarity === rank)) {
    g.addItem(s, item.id)
    s.quantities[item.id] = 999
  }
}

test('Kezelőpult: a ténylegesen beférő tárgyak és valuta pontos nyugtája', () => {
  const s = fresh()
  const id = itemData[0].id,
    other = itemData[1].id
  g.addItem(s, id)
  s.quantities[id] = 998
  assert.equal(g.addItem(s, id).added, 1)
  const before = structuredClone(s)
  assert.deepEqual(g.addItem(s, id), { applied: false, reason: 'inventory_full', added: 0, rejected: 1 })
  assert.deepEqual(s, before)
  assert.deepEqual(g.grantItems(s, [id, other]), { applied: true, added: 1, rejected: 1 })
  s.gold = cap - 1
  assert.deepEqual(g.grantCurrency(s, 'gold', 25), {
    applied: true,
    added: 1,
    rejected: 24,
    credited: { gold: 1 },
  })
  assert.deepEqual(g.grantCurrency(s, 'gold', 25), {
    applied: false,
    reason: 'currency_cap',
    added: 0,
    rejected: 25,
  })
  assert.equal(s.gold, cap)
})

test('Láda: teli sorsolt ritkaság nem fogyaszt pénzt/pity-t, a garantált zsákmány körét is vizsgáljuk', () => {
  const s = fresh()
  fill(s, 4)
  assert.equal(g.chestInventoryFull(s, 2), false)
  const before = structuredClone(s)
  assert.equal(g.openChest(s, 2, () => 0.99).reason, 'inventory_full')
  assert.deepEqual(s, before)
  s.pity[2] = 9
  assert.equal(g.chestInventoryFull(s, 2), true)
  const guaranteed = structuredClone(s)
  assert.equal(g.openChest(s, 2, () => 0).reason, 'inventory_full')
  assert.deepEqual(s, guaranteed)
  s.pity[2] = 0
  const result = g.openChest(s, 2, () => 0)
  assert.equal(result.applied, true)
  assert.equal(itemData[result.itemId].rarity, 3)
  assert.deepEqual(result.charged, { gems: 20 })
  assert.equal(s.gems, 80)
  assert.equal(s.pity[2], 1)
  for (let rank = 0; rank < 4; rank++) fill(s, rank)
  for (let i = 0; i < 3; i++) assert.equal(g.chestInventoryFull(s, i), true)
})

test('Napi ajánlat: teli tárgyból nincs vásárlás, egyetlen szabad hely pontosan egyszer tölthető', () => {
  const s = fresh(),
    date = new Date(2026, 11, 21)
  const id = g.dailyOffers(date)[0]
  g.addItem(s, id)
  s.quantities[id] = 999
  const before = structuredClone(s)
  assert.equal(g.buyDailyItem(s, id, date).reason, 'inventory_full')
  assert.deepEqual(s, before)
  assert.equal(g.dailyBought(s, id, date), false)
  s.quantities[id] = 998
  const result = g.buyDailyItem(s, id, date)
  assert.equal(result.applied, true)
  assert.equal(result.added, 1)
  assert.equal(g.dailyBought(s, id, date), true)
  assert.equal(s.quantities[id], 999)
  assert.equal(s.gold, before.gold - g.dailyPrice(id))
  const after = structuredClone(s)
  assert.equal(g.buyDailyItem(s, id, date).applied, false)
  assert.deepEqual(s, after)
})

test('Jutalom-előnézet: névleges és aktuálisan beférő összeg nem keverhető össze', () => {
  const s = fresh()
  s.gold = cap
  s.gems = cap - 1
  s.shards = cap - 2
  const before = structuredClone(s)
  const nominal = { gold: 30, gems: 2, shards: 10 }
  assert.deepEqual(previewCurrency(s, nominal), { gold: 0, gems: 1, shards: 2 })
  assert.deepEqual(s, before)
  assert.deepEqual(creditCurrency(s, nominal), { gold: 0, gems: 1, shards: 2 })
  assert.deepEqual([s.gold, s.gems, s.shards], [cap, cap, cap])
})
