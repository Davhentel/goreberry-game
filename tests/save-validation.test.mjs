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
Object.defineProperty(globalThis.navigator, 'locks', {
  configurable: true,
  value: {
    request(_name, options, handler) {
      return Promise.resolve().then(typeof options === 'function' ? options : handler)
    },
  },
})
let index = 0
const tab = () => import('../src/store/gameStore.ts?validation=' + ++index)
const { parseSave, MAX_CURRENCY } = await tab()

test('A valóban hiányzó régi opcionális v1/v2 mezők és a ritka számozott tárolók migrálhatók', () => {
  const oldV1 = parseSave(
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
  assert.equal(oldV1.version, 2)
  assert.equal(oldV1.gold, 1234)
  assert.equal(oldV1.upgrades[25], 17)
  assert.equal(oldV1.journal[0], 19)
  assert.equal(oldV1.quantities[25], 1)
  assert.equal(oldV1.equipped[0], 25)
  const oldV2 = parseSave(
    JSON.stringify({
      version: 2,
      currencies: { gold: 123456, gems: 8 },
      bag: [0, 25],
      equipped: [25],
      quantities: { 25: 2 },
      upgrades: { 25: 17 },
      talents: [1],
      journal: [19],
      settings: { numbers: false },
      records: { waves: 99, maxDps: 58.235 },
    }),
  )
  assert.equal(oldV2.gold, 123456)
  assert.equal(oldV2.gems, 8)
  assert.equal(oldV2.quantities[0], 1)
  assert.equal(oldV2.quantities[25], 2)
  assert.equal(oldV2.upgrades[25], 17)
  assert.equal(oldV2.settings.numbers, false)
  assert.equal(oldV1.settings.muted, false)
  assert.equal(oldV2.settings.muted, false)
  assert.equal(oldV2.settings.shakeStrength, 100)
  assert.deepEqual([oldV1.settings.frameRate, oldV1.settings.renderScale], [60, 1])
  assert.deepEqual([oldV2.settings.frameRate, oldV2.settings.renderScale], [60, 1])
  for (const [frameRate, renderScale] of [[60, 1], [120, 0.8], [0, 0.6]]) {
    const saved = parseSave(JSON.stringify({version: 2, gold: 500, settings: {frameRate, renderScale}}))
    assert.deepEqual([saved.settings.frameRate, saved.settings.renderScale], [frameRate, renderScale])
    assert.deepEqual(parseSave(JSON.stringify(saved)), saved)
  }

  assert.equal(oldV2.records.maxDps, 58)
  assert.equal(oldV2.journal[0], 19)
  assert.deepEqual(parseSave(JSON.stringify(oldV2)), oldV2)
  assert.equal(parseSave(JSON.stringify({ version: 2, gold: MAX_CURRENCY })).gold, MAX_CURRENCY)
  assert.equal(parseSave(JSON.stringify({ version: 2, gold: 0 })).gold, 0)
  const muted = parseSave(JSON.stringify({ version: 2, gold: 500, settings: { muted: true, music: 73, sound: 19 } }))
  assert.deepEqual([muted.settings.muted, muted.settings.music, muted.settings.sound], [true, 73, 19])
  assert.deepEqual(parseSave(JSON.stringify(muted)), muted)
})

test('A jelenlevő hibás v2 értékek és struktúrák nem alakulnak némán alapértelmezett értékké', () => {
  const invalid = [
    [{ gold: '500000' }, 'gold'],
    [{ gold: -1 }, 'gold'],
    [{ gold: null }, 'gold'],
    [{ gold: 1.5 }, 'gold'],
    [{ gems: -1 }, 'gems'],
    [{ shards: MAX_CURRENCY + 1 }, 'shards'],
    [{ currencies: [] }, 'currencies'],
    [{ currencies: { gold: '5000' } }, 'currencies.gold'],
    [{ bag: '[0,120,150]' }, 'bag'],
    [{ bag: [0, '120'] }, 'bag[1]'],
    [{ bag: [0, 999] }, 'bag[1]'],
    [{ bag: [0, 0] }, 'bag'],
    [{ quantities: '999' }, 'quantities'],
    [{ quantities: { bad: 1 } }, 'quantities[bad]'],
    [{ quantities: { 204: 1 } }, 'quantities[204]'],
    [{ quantities: { 0: '999' } }, 'quantities[0]'],
    [{ quantities: { 0: null } }, 'quantities[0]'],
    [{ quantities: { 0: -1 } }, 'quantities[0]'],
    [{ bag: [0], quantities: { 0: 0 } }, 'quantities[0]'],
    [{ upgrades: [null] }, 'upgrades[0]'],
    [{ equipped: [0, '104'] }, 'equipped[1]'],
    [{ characters: [0, 9] }, 'characters[1]'],
    [{ hero: 4, characters: [0] }, 'hero'],
    [{ level: 5, unlocked: 4 }, 'level'],
    [{ curses: [-2] }, 'curses[0]'],
    [{ affixes: { 25: ['0'] } }, 'affixes[25][0]'],
    [{ locks: { 25: '0' } }, 'locks[25]'],
    [{ pity: [0, 0, '1'] }, 'pity[2]'],
    [{ talents: '[]' }, 'talents'],
    [{ journal: [-1] }, 'journal[0]'],
    [{ journalClaims: [8] }, 'journalClaims[0]'],
    [{ records: { daily: [] } }, 'records.daily'],
    [{ shop: { bought: '[]' } }, 'shop.bought'],
    [{ settings: { numbers: 'true' } }, 'settings.numbers'],
    [{ settings: { muted: 'true' } }, 'settings.muted'],
    [{ settings: { frameRate: 250 } }, 'settings.frameRate'],
    [{ settings: { frameRate: '60' } }, 'settings.frameRate'],
    [{ settings: { renderScale: 0.7 } }, 'settings.renderScale'],
    [{ settings: { renderScale: '0.6' } }, 'settings.renderScale'],
    [{ settings: '[]' }, 'settings'],
    [{ writer: 42 }, 'writer'],
    [{ profile: {} }, 'profile'],
  ]
  for (const [partial, field] of invalid) {
    assert.throws(
      () => parseSave(JSON.stringify({ version: 2, gold: 5000, ...partial })),
      (error) => error.message.includes(field),
      'A hibás mező nem lett elutasítva: ' + JSON.stringify(partial),
    )
  }
  assert.throws(() => parseSave('{"version":2,"gold":1e309}'), /gold/)
  assert.throws(
    () => parseSave('{"version":2,"gold":500,"bag":"[0]","quantities":{"0":"2"}}'),
    (error) => error.message.includes('bag') && error.message.includes('quantities[0]'),
  )
})

test('A hibás v2 profil zárolt, és a beállításváltás az eredeti nyers példányt nem írja felül', async () => {
  for (const field of [{ gold: '500000' }, { bag: '[0,120,150]' }]) {
    origin.clear()
    origin.set('other-app', 'megtartandó')
    const raw = JSON.stringify({ version: 2, gold: 123456, ...field })
    origin.set('verbogyo', raw)
    const store = await tab()
    assert.equal(store.getSaveStatus().blocked, true)
    const fieldName = Object.keys(field)[0]
    assert.match(store.getSaveStatus().reason, new RegExp(fieldName))
    assert.equal(await store.updateSettings({ numbers: false }), false)
    await store.flushSaves()
    const bundle = JSON.parse(store.exportRecoveryPackage())
    assert.equal(bundle.current.raw, raw)
    assert.equal(bundle.current.guard, null)
    assert.ok(bundle.snapshots.some((snapshot) => snapshot.raw === raw && snapshot.guard === null))
    assert.equal(origin.get('verbogyo'), raw)
    assert.equal(origin.has('verbogyo_save_guard'), false)
    assert.equal(origin.get('other-app'), 'megtartandó')
    assert.equal(store.exportSave(), null)
  }
})
