import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { applied, rejected } from '../src/store/economyResult.ts'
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
let serial = Promise.resolve()
let failing = ''
const lock = {
  request(_name, fn) {
    const task = serial.then(fn)
    serial = task.catch(() => {})
    return task
  },
}
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem(key, value) {
    if (key === failing || (failing === 'probe' && key.startsWith('verbogyo_save_probe_')))
      throw Error('quota')
    origin.set(key, String(value))
  },
  removeItem(key) {
    origin.delete(key)
  },
}
globalThis.window = new EventTarget()
Object.defineProperty(navigator, 'locks', { configurable: true, value: lock })
let n = 0
const tab = () => import('../src/store/gameStore.ts?economy=' + ++n)
function seed() {
  origin.clear()
  failing = ''
  origin.set(
    'verbogyo',
    JSON.stringify({ version: 2, gold: 5000, gems: 50, shards: 100, profile: 'e2' }),
  )
  Object.defineProperty(navigator, 'locks', { configurable: true, value: lock })
}
test('Az alkalmazott és a ténylegesen mentett művelet eredménye különbözik; elutasítás nem ír', async () => {
  seed()
  const a = await tab()
  const original = origin.get('verbogyo')
  const rejectedResult = await a.economy((s) => {
    s.gold -= 100
    return rejected('stale_price')
  })
  assert.deepEqual(rejectedResult, { saved: true, applied: false, reason: 'stale_price' })
  assert.equal(origin.get('verbogyo'), original)
  assert.equal(origin.has('verbogyo_save_guard'), false)
  const result = await a.economy((s) => {
    s.gold -= 200
    s.shards += 3
    return applied()
  })
  assert.equal(result.saved && result.applied, true)
  assert.deepEqual(result.charged, { gold: 200 })
  assert.deepEqual(result.credited, { shards: 3 })
  assert.equal(a.getState().gold, 4800)
  assert.equal(a.getState().shards, 103)
  assert.equal(a.getState().rev, 1)
  const noop = await a.economy(() => applied())
  assert.deepEqual(noop, { saved: true, applied: false, reason: 'no_change' })
  assert.equal(a.getState().rev, 1)
})
test('Tükörírás hibájánál nem jelenhet meg sikeres terhelés/jóváírás eredmény', async () => {
  seed()
  const a = await tab()
  const original = origin.get('verbogyo')
  failing = 'verbogyo'
  const result = await a.economy((s) => a.exchange(s, 0))
  assert.equal(result.saved, false)
  assert.equal(result.applied, false)
  assert.equal(result.reason, 'save_failed')
  assert.equal(result.charged, undefined)
  assert.equal(result.credited, undefined)
  assert.equal(origin.get('verbogyo'), original)
  assert.equal(origin.has('verbogyo_save_guard'), false)
  assert.equal(a.getState().gems, 50)
  assert.equal(a.getState().gold, 5000)
})
test('Két egyidejű hősfeloldásból egy valós vásárlás és egy idempotens no-op', async () => {
  seed()
  const a = await tab(),
    b = await tab()
  const results = await Promise.all([a.chooseHero(1, 'gold', 'e2'), b.chooseHero(1, 'gold', 'e2')])
  assert.equal(results.filter((r) => r.saved && r.applied).length, 1)
  assert.deepEqual(results[0].charged, { gold: 1000 })
  assert.equal(results[1].reason, 'already_applied')
  const stored = JSON.parse(origin.get('verbogyo'))
  assert.equal(stored.gold, 4000)
  assert.deepEqual(stored.characters, [0, 1])
  assert.equal(stored.hero, 1)
})
test('Közös indítási előellenőrzés: nincs Web Lock vagy írható tároló — nincs játékindítási engedély', async () => {
  seed()
  const a = await tab()
  const before = origin.get('verbogyo')
  assert.equal(await a.preflightSave('e2'), true)
  assert.equal(origin.get('verbogyo'), before)
  assert.equal(origin.has('verbogyo_save_guard'), false)
  failing = 'probe'
  assert.equal(await a.preflightSave('e2'), false)
  assert.match(a.getSaveStatus().message, /nem indítható/)
  assert.equal(origin.get('verbogyo'), before)
  failing = ''
  Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined })
  try {
    assert.equal(await a.preflightSave('e2'), false)
    assert.match(a.getSaveStatus().message, /biztonságos mentést/)
    assert.equal(origin.get('verbogyo'), before)
  } finally {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: lock })
  }
})

test('Azonos futamnyugta két böngészőlap Web Lock sorában csak egyszer könyvelhető', async () => {
  seed()
  const a = await tab(),
    b = await tab()
  const { commitRunReward } = await import('../src/engine/RunRewardCommit.ts')
  const intent = {
    commitId: 'room-shared-receipt',
    won: true,
    ended: false,
    cleared: 1,
    maxDps: 10,
    reward: { gold: 123, gems: 1, shards: 2 },
  }
  const seen = []
  const save = (t) =>
    t.update((s) => {
      seen.push(
        commitRunReward(s, intent, () => {
          s.unlocked = 2
        }),
      )
    }, 'e2')
  assert.deepEqual(await Promise.all([save(a), save(b)]), [true, true])
  assert.deepEqual(seen, [intent.reward, intent.reward])
  for (const key of ['verbogyo', 'verbogyo_save_guard']) {
    const persisted = JSON.parse(origin.get(key))
    assert.deepEqual(
      [persisted.gold, persisted.gems, persisted.shards, persisted.unlocked, persisted.rev],
      [5123, 51, 102, 2, 1],
    )
    assert.deepEqual(persisted.runCommits[intent.commitId], intent.reward)
  }
})
