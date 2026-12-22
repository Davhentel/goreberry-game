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
let fail = false, writes = 0, locks = 0, serial = Promise.resolve()
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem(key, value) {
    if (fail && key === 'verbogyo') throw Error('quota')
    if (key === 'verbogyo' || key === 'verbogyo_save_guard') writes++
    origin.set(key, String(value))
  },
  removeItem: (key) => origin.delete(key),
}
globalThis.window = new EventTarget()
Object.defineProperty(navigator, 'locks', {
  configurable: true,
  value: {
    request(_name, options, callback) {
      locks++
      const task = serial.then(typeof options === 'function' ? options : callback)
      serial = task.catch(() => {})
      return task
    },
  },
})

const game = await import('../src/store/gameStore.ts')
const { itemData } = await import('../src/catalog.ts')
const { CombatLootBatch } = await import('../src/engine/CombatLootBatch.ts')
const total = (s) => s.quantities.reduce((n, count) => n + count, 0)
const saved = () => JSON.parse(origin.get('verbogyo'))
function seed(profile = 'e6-batch', modify = () => {}) {
  const state = game.parseSave(JSON.stringify({ version: 2, profile, gold: 5000 }))
  modify(state)
  const raw = JSON.stringify(state)
  origin.clear()
  origin.set('verbogyo', raw)
  origin.set('verbogyo_save_guard', raw)
  fail = false
  locks = writes = 0
  assert.equal(game.checkProfile(profile), true)
  return state
}
const kill = (tier = 0) => ({ id: 0, tier, x: 10, y: 20 })

test('Száz egy frame-ben történt ölés: 100 naplóbejegyzés, 100 tárgy, egy revízió, két tartós írás', async () => {
  const start = seed()
  const drops = []
  const batch = new CombatLootBatch(start.profile, (_, reward) => drops.push(reward))
  for (let n = 0; n < 100; n++) batch.enqueue(kill())
  // flushSaves must see the queued microtask even before the lock is requested.
  const globalFlush = game.flushSaves()
  await Promise.resolve()
  assert.equal(locks, 1)
  await globalFlush
  assert.deepEqual(await Promise.all([batch.flush(), batch.flush()]), [true, true])
  assert.equal(batch.pending, false)
  assert.equal(saved().journal[0], 100)
  assert.equal(total(saved()) - total(start), 100)
  assert.equal(drops.length, 100)
  assert.ok(drops.every((r) => r.kind === 'item'))
  assert.equal(saved().rev, 1)
  assert.equal(writes, 2)
  assert.equal(origin.get('verbogyo'), origin.get('verbogyo_save_guard'))
})

test('A batch minden tárgyat a legfrissebb készleten sorsol és mindkét valuta/napló plafont tiszteletben tartja', async () => {
  const ultimate = itemData.filter((item) => item.rarity === 4).map((item) => item.id)
  const start = seed('e6-cap', (s) => {
    for (const id of ultimate) {
      game.addItem(s, id)
      s.quantities[id] = 999
    }
    s.quantities[ultimate[0]] = 998
    s.journal[0] = game.MAX_CURRENCY - 1
    s.gold = game.MAX_CURRENCY - 7
    s.shards = game.MAX_CURRENCY - 1
  })
  const drops = []
  const batch = new CombatLootBatch(start.profile, (_, reward) => drops.push(reward))
  for (let n = 0; n < 3; n++) batch.enqueue(kill(4))
  assert.equal(await batch.flush(), true)
  assert.deepEqual(drops, [
    { kind: 'item', id: ultimate[0] },
    { kind: 'converted', credit: { gold: 7, gems: 0, shards: 1 } },
    { kind: 'converted', credit: { gold: 0, gems: 0, shards: 0 } },
  ])
  assert.equal(saved().quantities[ultimate[0]], 999)
  assert.equal(saved().journal[0], game.MAX_CURRENCY)
  assert.equal(saved().gold, game.MAX_CURRENCY)
  assert.equal(saved().shards, game.MAX_CURRENCY)
  assert.equal(writes, 2)
})

test('Két lap egymás mellett: mindkét mikro-batch és a közben módosított egyenleg megmarad', async () => {
  const start = seed('e6-two-tab')
  const other = await import('../src/store/gameStore.ts?e6batchOther')
  const a = new CombatLootBatch(start.profile, () => {})
  const b = new CombatLootBatch(start.profile, () => {}, () => {}, other.update, () => other.getState().profile)
  for (let n = 0; n < 50; n++) {
    a.enqueue(kill())
    b.enqueue(kill())
  }
  const currency = other.update((s) => { s.gold += 80 }, start.profile)
  assert.deepEqual(await Promise.all([a.flush(), b.flush(), currency]), [true, true, true])
  assert.equal(saved().journal[0], 100)
  assert.equal(saved().gold, start.gold + 80)
  assert.equal(total(saved()) - total(start), 100)
  assert.equal(saved().rev, 3)
})

test('Zárolásra váró batch közben következő frame-ben érkező ölések is a teljes flush részei', async () => {
  const start = seed('e6-next-frame')
  let release
  serial = new Promise((resolve) => { release = resolve })
  const drops = []
  const batch = new CombatLootBatch(start.profile, (_, reward) => drops.push(reward))
  for (let n = 0; n < 60; n++) batch.enqueue(kill())
  await Promise.resolve()
  assert.equal(locks, 1)
  for (let n = 0; n < 40; n++) batch.enqueue(kill())
  const flush = game.flushSaves()
  release()
  await flush
  assert.equal(saved().journal[0], 100)
  assert.equal(drops.length, 100)
  assert.equal(total(saved()) - total(start), 100)
  assert.equal(saved().rev, 2)
  assert.equal(writes, 4)
})

test('Íráshibánál a batch újrapróbálható; nincs spekulatív tárgyjelzés és nincs dupla jóváírás', async () => {
  const start = seed('e6-retry')
  const rewards = []
  let errors = 0
  const batch = new CombatLootBatch(start.profile, (_, reward) => rewards.push(reward), () => errors++)
  fail = true
  for (let n = 0; n < 100; n++) batch.enqueue(kill())
  assert.equal(await batch.flush(), false)
  assert.equal(saved().rev, 0)
  assert.equal(saved().journal[0], 0)
  assert.equal(total(saved()), total(start))
  assert.equal(batch.pending, true)
  assert.equal(rewards.length, 0)
  assert.equal(errors, 1)
  fail = false
  assert.equal(await batch.flush(), true)
  assert.equal(saved().journal[0], 100)
  assert.equal(total(saved()) - total(start), 100)
  assert.equal(rewards.length, 100)
  assert.equal(await batch.flush(), true)
  assert.equal(saved().rev, 1)
})

test('Zárolásra váró régi ölésbatch profilcsere után nem érintheti az új profilt', async () => {
  const start = seed('e6-old-profile')
  let resumeLock
  serial = new Promise((resolve) => { resumeLock = resolve })
  const batch = new CombatLootBatch(start.profile, () => assert.fail('régi profil tárgyjelzése'))
  for (let n = 0; n < 100; n++) batch.enqueue(kill())
  const attempt = batch.flush()
  const replacement = game.parseSave(JSON.stringify({ version: 2, profile: 'e6-new-profile', gold: 7, rev: 9 }))
  const raw = JSON.stringify(replacement)
  origin.set('verbogyo', raw)
  origin.set('verbogyo_save_guard', raw)
  resumeLock()
  assert.equal(await attempt, false)
  assert.equal(batch.pending, false)
  assert.equal(origin.get('verbogyo'), raw)
  assert.equal(origin.get('verbogyo_save_guard'), raw)
  assert.equal(writes, 0)
})
