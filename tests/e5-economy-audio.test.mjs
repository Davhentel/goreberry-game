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
let fail = false,
  serial = Promise.resolve()
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem(key, value) {
    if (fail && key === 'verbogyo') throw Error('quota')
    origin.set(key, String(value))
  },
  removeItem: (key) => origin.delete(key),
}
globalThis.window = new EventTarget()
Object.defineProperty(navigator, 'locks', {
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
const { economyAudio } = await import('../src/engine/EconomyAudio.ts')
const game = await import('../src/store/gameStore.ts')
const { applied } = await import('../src/store/economyResult.ts')
let nonce = 0
async function seed(extra = {}) {
  origin.clear()
  fail = false
  const raw = JSON.stringify(
    game.parseSave(
      JSON.stringify({
        version: 2,
        profile: 'e5-audio',
        gold: 5000,
        gems: 100,
        shards: 100,
        bag: [0, 1],
        ...extra,
      }),
    ),
  )
  origin.set('verbogyo', raw)
  origin.set('verbogyo_save_guard', raw)
  return [
    await import('../src/store/gameStore.ts?audioA=' + ++nonce),
    await import('../src/store/gameStore.ts?audioB=' + nonce),
  ]
}

test('Csak valós mentett művelet hallható: kétlapos felszerelés, elavult ár, plafon, no-op és íráshiba', async () => {
  const [a, b] = await seed()
  const heard = []
  const record = (cue) => heard.push([cue, JSON.parse(origin.get('verbogyo')).rev])
  const reply = async (result, cue) => economyAudio(await result, cue, record)
  await Promise.all([
    reply(a.chooseHero(1, 'gold', 'e5-audio'), 'purchase'),
    reply(b.chooseHero(1, 'gold', 'e5-audio'), 'purchase'),
  ])
  assert.deepEqual(heard, [['purchase', 1]])
  const price = a.upgradeCost(a.getState(), 0)
  await reply(
    a.economy((s) => a.upgradeItem(s, 0, 0, price)),
    'forge',
  )
  assert.deepEqual(heard.at(-1), ['forge', 2])
  await reply(
    b.economy((s) => b.upgradeItem(s, 0, 0, price)),
    'forge',
  )
  assert.deepEqual(heard.at(-1), ['denied', 2])
  await reply(
    b.economy(() => applied()),
    'loot',
  )
  assert.equal(heard.length, 3)
  await a.update((s) => {
    s.gold = a.MAX_CURRENCY
  })
  const before = origin.get('verbogyo')
  await reply(
    a.economy((s) => a.exchange(s, 0)),
    'exchange',
  )
  assert.deepEqual(heard.at(-1), ['denied', 3])
  assert.equal(origin.get('verbogyo'), before)
  fail = true
  await reply(
    a.economy((s) => a.equipItem(s, 0, 1)),
    'equip',
  )
  assert.deepEqual(heard.at(-1), ['denied', 3])
  assert.equal(origin.get('verbogyo'), before)
})
