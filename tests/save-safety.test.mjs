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
// Model a shared origin and the asynchronous exclusive Web Locks queue.
// Real two-document storage events/locks are covered by the browser regression.
let serial = Promise.resolve()
const origin = new Map()
let failKey = ''
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem(key, value) {
    if (key === failKey) throw Error('quota')
    origin.set(key, String(value))
  },
  removeItem: (key) => origin.delete(key),
}
globalThis.window = new EventTarget()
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
let index = 0
const tab = () => import('../src/store/gameStore.ts?tab=' + ++index)
const get = () => JSON.parse(origin.get('verbogyo'))
const seed = (raw) => {
  origin.clear()
  origin.set('verbogyo', raw)
  failKey = ''
}

test('Két tab friss mutációja megőrzi a hőst, a beállítást és a közel egyidejű jutalmakat', async () => {
  seed(JSON.stringify({ version: 2, gold: 5000 }))
  const a = await tab(),
    b = await tab()
  a.chooseHero(1, 'gold')
  await Promise.all([a.flushSaves(), b.updateSettings({ numbers: false })])
  assert.equal(get().characters.includes(1), true)
  assert.equal(get().settings.numbers, false)
  const prior = get().gold
  await Promise.all([
    a.update((s) => {
      s.gold += 123
      s.unlocked = Math.max(s.unlocked, 2)
    }),
    b.update((s) => {
      s.gold += 456
      s.unlocked = Math.max(s.unlocked, 3)
    }),
  ])
  assert.equal(get().gold, prior + 579)
  assert.equal(get().unlocked, 3)
  assert.equal(get().rev, 4)
  assert.ok(get().writer)
  const legacy = { ...get(), characters: [0], hero: 0, gold: 500 }
  delete legacy.rev
  delete legacy.writer
  delete legacy.profile
  origin.set('verbogyo', JSON.stringify(legacy))
  const c = await tab()
  assert.equal(c.getState().characters.includes(1), true)
  assert.equal(c.getState().gold, prior + 579)
  assert.equal(await c.updateSettings({ shake: false }), true)
  assert.equal(get().characters.includes(1), true)
})

test('Sérült és ismeretlen mentés karanténja, exportja és jóváhagyott helyreállítása', async () => {
  for (const raw of ['{"version":99,"gold":123456}', '{not-json']) {
    seed(raw)
    const a = await tab()
    assert.equal(a.getSaveStatus().blocked, true)
    assert.equal(a.getSaveStatus().raw, raw)
    await a.flushSaves()
    assert.ok(JSON.parse(origin.get('verbogyo_save_quarantine')).snapshots.some((s) => s.raw === raw))
    assert.equal(await a.updateSettings({ numbers: false }), false)
    assert.equal(origin.get('verbogyo'), raw)
    assert.equal(await a.recoverFresh(raw), true)
    assert.equal(get().gold, 500)
    await a.flushSaves()
    assert.ok(JSON.parse(origin.get('verbogyo_save_quarantine')).snapshots.some((s) => s.raw === raw))
  }
  const validPrimary = JSON.stringify({ version: 2, gold: 1976 })
  seed(validPrimary)
  origin.set('verbogyo_save_guard', '{broken-guard')
  const b = await tab()
  assert.equal(b.getSaveStatus().raw, '{broken-guard')
  await b.flushSaves()
  assert.ok(
    JSON.parse(origin.get('verbogyo_save_quarantine')).snapshots.some(
      (s) => s.raw === validPrimary && s.guard === '{broken-guard',
    ),
  )
  assert.equal(await b.updateSettings({ numbers: false }), false)
  assert.equal(origin.get('verbogyo'), validPrimary)
})

test('Tárolóhiba nem módosít memóriát; régi jóváhagyás és régi profil futama nem írhat felül', async () => {
  seed(JSON.stringify({ version: 2, gold: 5000 }))
  const a = await tab(),
    b = await tab()
  failKey = 'verbogyo_save_guard'
  assert.equal(await a.update((s) => (s.gold += 500)), false)
  assert.equal(a.getState().gold, 5000)
  assert.equal(get().gold, 5000)
  failKey = ''
  const before = a.getSaveToken()
  assert.ok(await b.update((s) => (s.gold += 100)))
  assert.equal(await a.clearSave(before), false)
  assert.equal(await a.write(a.parseSave(JSON.stringify({ gold: 1 })), before), false)
  const oldProfile = a.getState().profile
  origin.set('other-app', 'kept')
  assert.equal(await a.clearSave(a.getSaveToken()), true)
  assert.equal(origin.has('verbogyo'), false)
  assert.equal(origin.get('other-app'), 'kept')
  assert.equal(await b.update((s) => (s.gold += 999), oldProfile), false)
  origin.set('verbogyo', JSON.stringify({ version: 2, gold: 9999 }))
  const c = await tab()
  assert.equal(c.getState().gold, 500)
})
