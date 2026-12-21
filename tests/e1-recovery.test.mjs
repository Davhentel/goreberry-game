import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { setMaxListeners } from 'node:events'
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
const KEY = 'verbogyo',
  GUARD = 'verbogyo_save_guard',
  ARCHIVE = 'verbogyo_save_quarantine',
  JOURNAL = 'verbogyo_save_repair_txn'
const origin = new Map()
let serial = Promise.resolve(),
  fault = () => false
const writes = []
globalThis.localStorage = {
  getItem: (key) => origin.get(key) ?? null,
  setItem(key, value) {
    writes.push(['set', key])
    if (fault('set', key, value)) throw Error('injected set ' + key)
    origin.set(key, String(value))
  },
  removeItem(key) {
    writes.push(['remove', key])
    if (fault('remove', key)) throw Error('injected remove ' + key)
    origin.delete(key)
  },
}
globalThis.window = new EventTarget()
setMaxListeners(0, globalThis.window)
Object.defineProperty(navigator, 'locks', {
  configurable: true,
  value: {
    request(_name, options, cb) {
      const fn = typeof options === 'function' ? options : cb
      const task = serial.then(() => {
        if (options?.signal?.aborted) throw new DOMException('aborted', 'AbortError')
        return fn()
      })
      serial = task.catch(() => {})
      return task
    },
  },
})
let index = 0
const tab = () => import('../src/store/gameStore.ts?e1=' + ++index)
const valid = (gold = 123456, rev = 17, profile = 'prior') =>
  JSON.stringify({ version: 2, gold, rev, profile, settings: { numbers: true } })
const pair = () => [origin.get(KEY) ?? null, origin.get(GUARD) ?? null]
const archive = () => JSON.parse(origin.get(ARCHIVE))
const pairCovered = (primary, guard) =>
  archive().snapshots.some((x) => x.raw === primary && x.guard === guard)
function seed(primary, guard, legacyArchive = null) {
  origin.clear()
  writes.length = 0
  fault = () => false
  if (primary !== null) origin.set(KEY, primary)
  if (guard !== null) origin.set(GUARD, guard)
  if (legacyArchive !== null) origin.set(ARCHIVE, legacyArchive)
  origin.set('other-app', 'untouched')
}
function failOnce(match) {
  let fired = false
  fault = (...args) => {
    if (!fired && match(...args)) {
      fired = true
      return true
    }
    return false
  }
  return () => fired
}
test('Két sérült példány külön, bájtpontosan exportálható; újabb hiba nem törli a karantént', async () => {
  const p1 = '{broken primary',
    g1 = '{"version":99,"gold":4567}',
    legacy = 'old raw corruption'
  seed(p1, g1, legacy)
  const a = await tab()
  await a.flushSaves()
  assert.equal(a.getSaveStatus().blocked, true)
  assert.deepEqual(
    a.getSaveStatus().copies.map((x) => [x.source, x.raw, x.valid]),
    [
      ['primary', p1, false],
      ['guard', g1, false],
    ],
  )
  assert.equal(archive().legacyRaw, legacy)
  assert.ok(pairCovered(p1, g1))
  const p2 = '{"version":2,"gold":"500000"}',
    g2 = '{second corruption'
  origin.set(KEY, p2)
  origin.set(GUARD, g2)
  assert.equal(a.checkProfile('prior'), false)
  await a.flushSaves()
  assert.ok(pairCovered(p1, g1))
  assert.ok(pairCovered(p2, g2))
  const exported = JSON.parse(a.exportRecoveryPackage())
  assert.equal(exported.current.raw, p2)
  assert.equal(exported.current.guard, g2)
  assert.ok(exported.snapshots.some((x) => x.raw === p1 && x.guard === g1))
  assert.equal(await a.updateSettings({ numbers: false }), false)
  assert.deepEqual(pair(), [p2, g2])
  assert.equal(origin.get('other-app'), 'untouched')
})
test('Ép 123456 Aranyfogas védett mentés helyreállítása új profilba', async () => {
  const p = '{broken',
    g = valid()
  seed(p, g)
  const a = await tab()
  await a.flushSaves()
  assert.equal(a.getSaveStatus().copies[1].valid, true)
  assert.equal(a.getSaveStatus().copies[1].rev, 17)
  assert.equal(await a.recoverCopy('guard', g), true)
  assert.equal(a.getState().gold, 123456)
  assert.equal(a.getState().rev, 18)
  assert.notEqual(a.getState().profile, 'prior')
  assert.ok(pairCovered(p, g))
  assert.equal(origin.get('other-app'), 'untouched')
  assert.equal(origin.get(KEY), origin.get(GUARD))
  assert.equal(origin.has(JOURNAL), false)
})
test('Zárra váró törlés mindkét megszakítási ponton megőrzi a mentést', async () => {
  seed(valid(), valid())
  const a = await tab()
  let unlock
  const held = navigator.locks.request('verbogyo-save-write', () => new Promise((r) => (unlock = r)))
  await new Promise((r) => setImmediate(r))
  const abort = new AbortController()
  let committed = 0
  const deletion = a.clearSave(a.getSaveToken(), { signal: abort.signal, onCommit: () => committed++ })
  abort.abort()
  unlock()
  await held
  assert.equal(await deletion, false)
  assert.equal(committed, 0)
  assert.deepEqual(pair(), [valid(), valid()])
  assert.equal(await a.clearSave(a.getSaveToken()), true)
  assert.equal(origin.has(KEY), false)
  assert.equal(JSON.parse(origin.get(GUARD)).rev, 18)
  assert.equal(origin.get('other-app'), 'untouched')
})
// Every ordinary synchronous storage mutation in a destructive workflow can
// independently fail. Test both primary write and primary removal, and archived
// prior good guard. No real profile or browser data is involved.
const points = [
  ['set', (k) => k === ARCHIVE, 'karantén'],
  ['set', (k) => k.startsWith('verbogyo_save_probe_'), 'kvótapróba írása'],
  ['remove', (k) => k.startsWith('verbogyo_save_probe_'), 'kvótapróba törlése'],
  ['set', (k) => k === JOURNAL, 'tranzakciójelző írása'],
  ['set', (k) => k === GUARD, 'guard írása'],
  ['set', (k) => k === KEY, 'aktív tükör írása'],
  ['remove', (k) => k === JOURNAL, 'tranzakciójelző törlése'],
]
for (const [op, match, name] of points) {
  test('Helyreállítási hiba – ' + name, async () => {
    const p = '{broken',
      g = valid()
    seed(p, g)
    const a = await tab()
    await a.flushSaves()
    // Ensure archive write is required again, modelling a previous failed initial archival.
    if (name === 'karantén') origin.delete(ARCHIVE)
    const fired = failOnce((o, k) => op === o && match(k))
    assert.equal(await a.recoverFresh(p), false)
    assert.equal(fired(), true)
    assert.deepEqual(pair(), [p, g])
    assert.equal(origin.get('other-app'), 'untouched')
    assert.equal(a.getSaveStatus().blocked, true)
    const exported = JSON.parse(a.exportRecoveryPackage())
    assert.equal(exported.current.raw, p)
    assert.equal(exported.current.guard, g)
    if (name !== 'karantén') assert.ok(pairCovered(p, g))
  })
}
for (const action of ['import', 'reset']) {
  for (const [op, match, name] of [
    ...points.filter((x) => action !== 'reset' || x[2] !== 'aktív tükör írása'),
    ...(action === 'reset' ? [['remove', (k) => k === KEY, 'aktív mentés törlése']] : []),
  ]) {
    test(action + ' – ' + name, async () => {
      const p = valid(7654, 5),
        g = valid(7654, 5)
      seed(p, g)
      const a = await tab()
      const fired = failOnce((o, k) => op === o && match(k))
      const success =
        action === 'reset'
          ? await a.clearSave(a.getSaveToken())
          : await a.write(a.parseSave(valid(22, 0, 'import')))
      assert.equal(success, false)
      assert.equal(fired(), true)
      assert.deepEqual(pair(), [p, g])
      assert.equal(a.getState().gold, 7654)
      assert.equal(origin.get('other-app'), 'untouched')
      if (name !== 'karantén') assert.ok(pairCovered(p, g))
    })
  }
}
test('Visszagörgetés újabb hibájánál a tartós tranzakciójelző megállítja az új lapot', async () => {
  const p = '{broken',
    g = valid()
  seed(p, g)
  const a = await tab()
  await a.flushSaves()
  fault = (op, key, value) => op === 'set' && (key === KEY || (key === GUARD && value === g))
  assert.equal(await a.recoverFresh(p), false)
  assert.ok(origin.has(JOURNAL))
  assert.ok(pairCovered(p, g))
  assert.match(a.getSaveStatus().message, /Ne írj új mentést/)
  fault = () => false
  const b = await tab()
  await b.flushSaves()
  assert.equal(b.getSaveStatus().blocked, true)
  const pack = JSON.parse(b.exportRecoveryPackage())
  assert.ok(pack.snapshots.some((x) => x.raw === p && x.guard === g))
  assert.equal(await b.updateSettings({ numbers: false }), false)
  assert.equal(await b.recoverCopy('guard', g), true)
  assert.equal(b.getState().gold, 123456)
  assert.equal(origin.has(JOURNAL), false)
})
test('Normál tükörírás hibája is visszagörgeti a két kulcsot', async () => {
  const p = valid(),
    g = valid()
  seed(p, g)
  const a = await tab()
  failOnce((op, k) => op === 'set' && k === KEY)
  assert.equal(await a.updateSettings({ numbers: false }), false)
  assert.deepEqual(pair(), [p, g])
  assert.equal(a.getState().settings.numbers, true)
})

test('Egymásba ágyazott félbeszakadt helyreállításoknál az eredeti guard marad kiválasztható', async () => {
  const original = { raw: '{eredeti hiba', guard: valid(), marker: null }
  const marker1 = JSON.stringify({ kind: 'verbogyo-repair', before: original })
  const intermediate = { raw: '{eredeti hiba', guard: valid(500, 18, 'failed-reset'), marker: marker1 }
  const marker2 = JSON.stringify({ kind: 'verbogyo-repair', before: intermediate })
  seed(valid(500, 19, 'failed-reset2'), valid(500, 19, 'failed-reset2'))
  origin.set(JOURNAL, marker2)
  const a = await tab()
  await a.flushSaves()
  assert.equal(a.getSaveStatus().blocked, true)
  assert.equal(a.getSaveStatus().copies.find((c) => c.source === 'guard').raw, original.guard)
  assert.equal(await a.recoverCopy('guard', original.guard), true)
  assert.equal(a.getState().gold, 123456)
  assert.equal(a.getState().rev, 20)
  assert.equal(origin.has(JOURNAL), false)
})
test('Két sérült példányt a tükörírási hiba után is pontosan megőriz', async () => {
  const p = '{"version":2,"bag":"[0,120,150]"}',
    g = '{invalid guard'
  seed(p, g)
  const a = await tab()
  await a.flushSaves()
  failOnce((op, k) => op === 'set' && k === KEY)
  assert.equal(await a.recoverFresh(p), false)
  assert.deepEqual(pair(), [p, g])
  assert.ok(pairCovered(p, g))
  const result = JSON.parse(a.exportRecoveryPackage())
  assert.deepEqual([result.current.raw, result.current.guard], [p, g])
})
