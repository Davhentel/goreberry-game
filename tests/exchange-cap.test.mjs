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
let serial = Promise.resolve()
Object.defineProperty(globalThis.navigator, 'locks', {
  configurable: true,
  value: {
    request(_name, fn) {
      const task = serial.then(fn)
      serial = task.catch(() => {})
      return task
    },
  },
})
const game = await import('../src/store/gameStore.ts')
const { MAX_CURRENCY: cap } = game
const fresh = (gold, gems, shards) => game.parseSave(JSON.stringify({ version: 2, gold, gems, shards }))

test('A valutaváltás csak teljes jóváírás esetén von le, mindkét irányban', () => {
  assert.equal(cap, 1_000_000_000)
  for (const gold of [cap, cap - 1, cap - 499]) {
    const s = fresh(gold, 10, 20),
      before = structuredClone(s)
    assert.equal(game.exchangeBlocker(s, 0), 'A célvaluta elérte a plafont')
    assert.equal(game.exchange(s, 0).applied, false)
    assert.deepEqual(s, before)
  }
  const s = fresh(cap - 500, 10, 20)
  assert.equal(game.exchangeBlocker(s, 0), null)
  assert.equal(game.exchange(s, 0).applied, true)
  assert.deepEqual([s.gold, s.gems], [cap, 5])
  assert.equal(game.exchange(s, 0).applied, false)
  assert.equal(s.gems, 5)
  const g = fresh(500, cap - 1, 20)
  assert.equal(game.exchange(g, 1).applied, true)
  assert.deepEqual([g.gems, g.shards], [cap, 10])
  const before = structuredClone(g)
  assert.equal(game.exchangeBlocker(g, 1), 'A célvaluta elérte a plafont')
  assert.equal(game.exchange(g, 1).applied, false)
  assert.deepEqual(g, before)
  const poor = fresh(0, 4, 9)
  const poorBefore = structuredClone(poor)
  for (const kind of [0, 1, -1, 2]) assert.equal(game.exchange(poor, kind).applied, false)
  assert.deepEqual(poor, poorBefore)
})

test('Két elavult böngészőfül sem vált ugyanarra a szabad helyre kétszer', async () => {
  const scenarios = [
    { kind: 0, gold: cap - 500, gems: 10, shards: 20, expected: [cap, 5, 20] },
    { kind: 1, gold: 500, gems: cap - 1, shards: 20, expected: [500, cap, 10] },
  ]
  for (const { kind, gold, gems, shards, expected } of scenarios) {
    origin.clear()
    origin.set('verbogyo', JSON.stringify({ version: 2, gold, gems, shards }))
    const a = await import('../src/store/gameStore.ts?exchange=a' + kind)
    const b = await import('../src/store/gameStore.ts?exchange=b' + kind)
    assert.equal(a.exchangeBlocker(a.getState(), kind), null)
    assert.equal(b.exchangeBlocker(b.getState(), kind), null)
    const results = []
    const convert = async (tab) =>
      results.push(await tab.economy((latest) => tab.exchange(latest, kind)))
    await Promise.all([convert(a), convert(b)])
    assert.deepEqual(
      results.map((r) => [r.saved, r.applied]),
      [
        [true, true],
        [true, false],
      ],
    )
    assert.equal(results[1].reason, 'currency_cap')
    for (const key of ['verbogyo', 'verbogyo_save_guard']) {
      const saved = JSON.parse(origin.get(key))
      assert.deepEqual([saved.gold, saved.gems, saved.shards], expected)
      assert.equal(saved.rev, 1)
    }
  }
})
