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
let failWrite = false
let serial = Promise.resolve()
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem(key, value) {
    if (failWrite && key === 'verbogyo_save_guard') throw new Error('injected storage failure')
    origin.set(key, String(value))
  },
  removeItem: (key) => origin.delete(key),
}
globalThis.window = new EventTarget()
Object.defineProperty(globalThis.navigator, 'locks', {
  configurable: true,
  value: {
    request(_name, options, callback) {
      const fn = typeof options === 'function' ? options : callback
      const task = serial.then(fn)
      serial = task.catch(() => {})
      return task
    },
  },
})
const game = await import('../src/store/gameStore.ts')
let n = 0
async function twoTabs(overrides = {}) {
  origin.clear()
  const s = game.parseSave(
    JSON.stringify({
      version: 2,
      gold: 5000,
      gems: 100,
      shards: 100,
      bag: [45],
      equipped: [45],
      ...overrides,
    }),
  )
  const raw = JSON.stringify(s)
  for (const key of ['verbogyo', 'verbogyo_save_guard']) origin.set(key, raw)
  const nonce = ++n
  return Promise.all([
    import('../src/store/gameStore.ts?forgeA=' + nonce),
    import('../src/store/gameStore.ts?forgeB=' + nonce),
  ])
}
const saved = () => {
  assert.equal(origin.get('verbogyo'), origin.get('verbogyo_save_guard'))
  return game.parseSave(origin.get('verbogyo'))
}

test('Két lap azonos 200 Aranyfogas fejlesztését a zár pontosan egyszer alkalmazza', async () => {
  const [a, b] = await twoTabs()
  const click = (tab) => {
    const old = tab.getState()
    return tab.economy((s) => tab.trainTalent(s, 0, old.talents[0], tab.talentCost(old, 0)))
  }
  const [first, second] = await Promise.all([click(a), click(b)])
  assert.equal(first.saved && first.applied, true)
  assert.deepEqual(first.charged, { gold: 200 })
  assert.equal(second.applied, false)
  assert.equal(second.reason, 'stale_price')
  const s = saved()
  assert.deepEqual([s.gold, s.talents[0], s.rev], [4800, 1, 1])
  assert.equal(b.getState().talents[0], 1)
  assert.equal(b.talentCost(b.getState(), 0), 400)
})

test('Két lap azonos kovácserősítése nem drágul; hibás írás nem eredményez levonást', async () => {
  const [a, b] = await twoTabs()
  const click = (tab) => {
    const old = tab.getState()
    return tab.economy((s) => tab.upgradeItem(s, 45, old.upgrades[45], tab.upgradeCost(old, 45)))
  }
  const price = a.upgradeCost(a.getState(), 45)
  const [first, second] = await Promise.all([click(a), click(b)])
  assert.equal(first.saved && first.applied, true)
  assert.deepEqual(first.charged, { gold: price })
  assert.equal(second.applied, false)
  assert.equal(second.reason, 'stale_price')
  assert.deepEqual([saved().gold, saved().upgrades[45], saved().rev], [5000 - price, 1, 1])
  failWrite = true
  try {
    const failed = await click(b)
    assert.equal(failed.saved, false)
    assert.equal(failed.applied, false)
    assert.deepEqual([saved().gold, saved().upgrades[45], saved().rev], [5000 - price, 1, 1])
  } finally {
    failWrite = false
  }
})

test('Átok és újrasorsolás stale szintet, állapotot és árat levonás nélkül elutasít', () => {
  const s = game.parseSave(JSON.stringify({ version: 2, gold: 5000, gems: 100, shards: 100, bag: [45] }))
  const old = structuredClone(s)
  assert.equal(game.applyCurse(s, 45, 0, 99, game.curseCost, -1).reason, 'stale_price')
  assert.equal(game.applyCurse(s, 45, 0, 0, game.curseCost + 1, -1).reason, 'stale_price')
  assert.deepEqual(s, old)
  assert.equal(game.applyCurse(s, 45, 0, 0, game.curseCost, -1).applied, true)
  assert.equal(game.applyCurse(s, 45, 1, 0, game.curseCost, -1).reason, 'stale_price')
  assert.equal(game.applyCurse(s, 45, 0, 0, game.curseCost, -1).reason, 'already_applied')
  const affixes = [...s.affixes[45]]
  const first = game.rerollAffixes(s, 45, 0, game.rerollCost, affixes, -1, () => 0)
  assert.equal(first.applied, true)
  assert.deepEqual(first.charged, { shards: game.rerollCost })
  assert.equal(game.rerollAffixes(s, 45, 0, game.rerollCost, affixes, -1, () => 0).reason, 'stale_price')
  assert.equal(s.shards, 100 - game.curseCost - game.rerollCost)
})

test('Affix feloldása explicit és ingyenes; régi statkulcsot nem lehet másik statra alkalmazni', async () => {
  const [a, b] = await twoTabs({ locks: { 45: 0 } })
  const firstKey = a.getState().affixes[45][0]
  const [first, second] = await Promise.all([
    a.economy((s) => a.unlockAffix(s, 45, 0, firstKey)),
    b.economy((s) => b.unlockAffix(s, 45, 0, firstKey)),
  ])
  assert.equal(first.saved && first.applied, true)
  assert.equal(second.applied, false)
  assert.equal(second.reason, 'already_applied')
  const result = saved()
  assert.deepEqual([result.gems, result.locks[45], result.rev], [100, -1, 1])
  const before = structuredClone(result)
  const wrong = game.lockAffix(result, 45, 0, (firstKey + 1) % 9, game.lockCost)
  assert.equal(wrong.reason, 'stale_price')
  assert.deepEqual(result, before)
  assert.equal(game.lockAffix(result, 45, 0, firstKey, game.lockCost).applied, true)
  assert.equal(game.lockAffix(result, 45, 0, firstKey, game.lockCost).reason, 'already_applied')
  assert.equal(result.gems, 97)
})
