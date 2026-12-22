import { useSyncExternalStore } from 'react'
import { heroes, unlockPrice } from '../data/characters'
import { items, slot, rarity, itemData } from '../catalog'
import { sets6 } from '../data/sets6'
import { talents12 } from '../data/talents12'
import type { GearPassiveKind, GearStat } from '../data/equipmentTypes'
import { enemies } from '../data/enemies'
import { validateV2Save } from './saveValidation'
import { applied, rejected, type MutationResult, type EconomyResult } from './economyResult'

const KEY = 'verbogyo'
const QUARANTINE = 'verbogyo_save_quarantine'
const GUARD = 'verbogyo_save_guard'
const LOCK = 'verbogyo-save-write'
const writer =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)
export const CURRENT_VERSION = 2
export const MAX_CURRENCY = 1_000_000_000
const initial = () => ({
  version: CURRENT_VERSION,
  rev: 0,
  writer: '',
  profile: '',
  gold: 500,
  gems: 10,
  shards: 20,
  hero: 0,
  characters: [0],
  level: 1,
  unlocked: 1,
  bag: [0, 104, 129, 154, 179],
  equipped: [0, -1, -1, -1, -1],
  upgrades: Array<number>(items.length).fill(0),
  quantities: Array.from({ length: items.length }, (_, i): number =>
    [0, 104, 129, 154, 179].includes(i) ? 1 : 0,
  ),
  curses: Array<number>(items.length).fill(-1),
  affixes: Array.from({ length: items.length }, () => [] as number[]),
  locks: Array<number>(items.length).fill(-1),
  pity: [0, 0, 0],
  shop: { day: 0, bought: [] as number[] },
  talents: Array<number>(talents12.length).fill(0),
  runCommits: {} as Record<string, { gold: number; gems: number; shards: number }>,
  records: { waves: 0, maxDps: 0, day: 0, daily: 0, dailyDps: 0 },
  journal: Array<number>(enemies.length).fill(0),
  journalClaims: Array<number>(enemies.length).fill(0),
  settings: {
    gore: 1,
    shake: true,
    shakeStrength: 100,
    twin: false,
    fps: false,
    numbers: true,
    music: 20,
    sound: 40,
    muted: false,
    frameRate: 60 as 60 | 120 | 0,
    renderScale: 1 as 1 | 0.8 | 0.6,
  },
})
export type Save = ReturnType<typeof initial>
export type Settings = Save['settings']
export type Cheats = { god: boolean; kill: boolean; speed: number }
const clamp = (v: unknown, base: number, max = MAX_CURRENCY, min = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : base
function list(value: unknown, length: number, fallback: number[]) {
  return Array.isArray(value)
    ? [...new Set<number>(value.filter((i) => Number.isInteger(i) && i >= 0 && i < length))]
    : fallback
}
export function parseSave(json: string): Save {
  const raw = JSON.parse(json)
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    ![undefined, 0, 1, 2].includes(raw.version) ||
    !('gold' in raw || 'currencies' in raw || 'settings' in raw)
  )
    throw Error('Érvénytelen vagy ismeretlen mentés.')
  validateV2Save(raw, MAX_CURRENCY)
  const s = initial()
  if ('rev' in raw && (!Number.isSafeInteger(raw.rev) || raw.rev < 0))
    throw Error('Érvénytelen mentési revízió.')
  s.rev = raw.rev ?? 0
  s.writer = typeof raw.writer === 'string' ? raw.writer : ''
  s.profile = typeof raw.profile === 'string' ? raw.profile : ''
  if (raw.version === 2 && raw.runCommits) s.runCommits = structuredClone(raw.runCommits)
  for (const k of ['gold', 'gems', 'shards'] as const) s[k] = clamp(raw[k] ?? raw.currencies?.[k], s[k])
  s.characters = list(raw.characters, heroes.length, [0])
  if (!s.characters.includes(0)) s.characters.unshift(0)
  s.hero = s.characters.includes(raw.hero) ? raw.hero : 0
  s.unlocked = clamp(raw.unlocked ?? raw.unlockedLevel, 1, 500, 1)
  s.level = clamp(raw.level, 1, s.unlocked, 1)
  s.bag = list(raw.bag, items.length, s.bag)
  s.equipped = s.equipped.map((_, i) => {
    const id = raw.equipped?.[i]
    return s.bag.includes(id) && slot(id) === i ? id : -1
  })
  s.upgrades = s.upgrades.map((_, i) => clamp(raw.upgrades?.[i], 0, 20))
  s.quantities = s.quantities.map((_, i) =>
    s.bag.includes(i) ? clamp(raw.quantities?.[i], 1, 999, 1) : 0,
  )
  s.curses = s.curses.map((_, i) => (s.quantities[i] ? clamp(raw.curses?.[i], -1, 4, -1) : -1))
  s.affixes = s.affixes.map((_, i) => {
    if (!s.quantities[i]) return []
    const a = list(raw.affixes?.[i], affixStats.length, [])
    return [...a, ...defaultAffixes(i).filter((k) => !a.includes(k))].slice(0, rarity(i))
  })
  s.locks = s.locks.map((_, i) =>
    s.affixes[i].length ? clamp(raw.locks?.[i], -1, s.affixes[i].length - 1, -1) : -1,
  )
  s.pity = s.pity.map((_, i) => clamp(raw.pity?.[i], 0, chests[i].limit - 1))
  s.shop = { day: clamp(raw.shop?.day, 0), bought: list(raw.shop?.bought, items.length, []).slice(0, 6) }
  s.talents = s.talents.map((_, i) => clamp(raw.talents?.[i], 0, talents12[i].max))
  s.journal = s.journal.map((_, i) => clamp(raw.journal?.[i], 0))
  s.journalClaims = s.journalClaims.map(
    (_, i) =>
      clamp(raw.journalClaims?.[i], 0, 7) &
      milestones(i).reduce((mask, n, k) => mask | (s.journal[i] >= n ? 1 << k : 0), 0),
  )
  for (const key of Object.keys(s.records) as (keyof Save['records'])[])
    s.records[key] = clamp(raw.records?.[key], 0, key === 'daily' ? 10 : 1_000_000_000)
  const p = raw.settings ?? {}
  for (const k of ['shake', 'twin', 'fps', 'numbers', 'muted'] as const)
    if (typeof p[k] === 'boolean') s.settings[k] = p[k]
  s.settings.gore = clamp(p.gore, 1, 2)
  s.settings.shakeStrength = clamp(p.shakeStrength, s.settings.shakeStrength, 100)
  s.settings.music = clamp(p.music, s.settings.music, 100)
  s.settings.sound = clamp(p.sound, s.settings.sound, 100)
  if (p.frameRate === 60 || p.frameRate === 120 || p.frameRate === 0)
    s.settings.frameRate = p.frameRate
  if (p.renderScale === 1 || p.renderScale === 0.8 || p.renderScale === 0.6)
    s.settings.renderScale = p.renderScale
  return s
}
export type CopySource = 'primary' | 'guard'
export type RecoveryCopy = {
  source: CopySource
  raw: string | null
  valid: boolean
  rev: number | null
  reason: string
}
type SaveStatus = {
  blocked: boolean
  reason: string
  raw: string | null
  message: string
  copies: RecoveryCopy[]
}
const emptyStatus: SaveStatus = { blocked: false, reason: '', raw: null, message: '', copies: [] }
let status = emptyStatus
let state: Save
let currentRaw: string | null = null
const watchers = new Set<() => void>()
export function watch(fn: () => void) {
  watchers.add(fn)
  return () => {
    watchers.delete(fn)
  }
}
function publish(next: Save, raw: string | null, nextStatus = status) {
  state = next
  currentRaw = raw
  status = nextStatus
  watchers.forEach((fn) => fn())
}
function message(text: string) {
  if (status.message === text) return
  status = { ...status, message: text }
  watchers.forEach((fn) => fn())
}
export const notifySaveMessage = message
const synced = 'A mentés egy másik böngészőlapon frissült — állapot szinkronizálva.'
const JOURNAL = 'verbogyo_save_repair_txn'
const PROBE = 'verbogyo_save_probe_' + writer
type Pair = { raw: string | null; guard: string | null; marker: string | null }
type Snapshot = Pair & { reason: string }
type Archive = {
  kind: 'verbogyo-save-quarantine'
  version: 1
  snapshots: Snapshot[]
  legacyRaw?: string
}
function readPair(): Pair {
  return {
    raw: localStorage.getItem(KEY),
    guard: localStorage.getItem(GUARD),
    marker: localStorage.getItem(JOURNAL),
  }
}
const pairToken = (p: Pair) => JSON.stringify([p.raw, p.guard, p.marker])
function decodeArchive(raw: string | null): Archive {
  if (raw !== null) {
    try {
      const a = JSON.parse(raw)
      if (
        a?.kind === 'verbogyo-save-quarantine' &&
        a.version === 1 &&
        Array.isArray(a.snapshots) &&
        a.snapshots.every(
          (s: Snapshot) =>
            s &&
            ['raw', 'guard', 'marker'].every((k) => {
              const v = s[k as keyof Pair]
              return v === null || typeof v === 'string'
            }) &&
            typeof s.reason === 'string',
        )
      )
        return a
    } catch {
      // Old versions stored the exact corrupt byte string, not an archive.
    }
  }
  return {
    kind: 'verbogyo-save-quarantine',
    version: 1,
    snapshots: [],
    ...(raw === null ? {} : { legacyRaw: raw }),
  }
}
function withSnapshot(archive: Archive, pair: Pair, reason: string): Archive {
  if (!archive.snapshots.some((s) => pairToken(s) === pairToken(pair)))
    archive.snapshots.push({ raw: pair.raw, guard: pair.guard, marker: pair.marker, reason })
  return archive
}
// Called only under the same cross-tab lock as the save writes.
function archivePair(pair: Pair, reason: string) {
  const previous = localStorage.getItem(QUARANTINE)
  const next = JSON.stringify(withSnapshot(decodeArchive(previous), pair, reason))
  if (next !== previous) localStorage.setItem(QUARANTINE, next)
  if (localStorage.getItem(QUARANTINE) !== next)
    throw Error('A helyreállítási csomag nem ellenőrizhető.')
}
function decodeCopy(source: CopySource, raw: string | null): { info: RecoveryCopy; save?: Save } {
  if (raw === null) return { info: { source, raw, valid: false, rev: null, reason: 'Nincs példány.' } }
  try {
    const save = parseSave(raw)
    return { info: { source, raw, valid: true, rev: save.rev, reason: 'Érvényes mentés.' }, save }
  } catch (error) {
    let rev: number | null = null
    try {
      const r = JSON.parse(raw)?.rev
      if (Number.isSafeInteger(r) && r >= 0) rev = r
    } catch {
      /* malformed JSON */
    }
    return {
      info: {
        source,
        raw,
        valid: false,
        rev,
        reason:
          error instanceof Error && !(error instanceof SyntaxError) ? error.message : 'Sérült JSON.',
      },
    }
  }
}
const inspect = (source: CopySource, raw: string | null) => decodeCopy(source, raw).info
function markerPair(marker: string | null): Pair | null {
  try {
    const p = marker && JSON.parse(marker)
    if (
      p &&
      p.kind === 'verbogyo-repair' &&
      [p.before.raw, p.before.guard, p.before.marker].every((v) => v === null || typeof v === 'string')
    )
      return p.before
  } catch {
    /* raw journal is retained too */
  }
  return null
}
function historicalPairs(pair: Pair): Pair[] {
  const result = [pair]
  // Nested failures during a repair must not hide the oldest good copy.
  let previous = markerPair(pair.marker)
  while (previous && result.length < 100) {
    result.push(previous)
    previous = markerPair(previous.marker)
  }
  return result
}
let unresolved: { token: string; before: Pair } | null = null
function recoveryCopies(pair: Pair): RecoveryCopy[] {
  // A failed destructive transaction can leave a valid-looking *new* save.
  // Prefer the durable pre-transaction snapshots until the player chooses recovery.
  const p = unresolved?.token === pairToken(pair) ? unresolved.before : historicalPairs(pair).at(-1)!
  return [inspect('primary', p.raw), inspect('guard', p.guard)]
}
let insideLock = false
function block(pair: Pair | null, reason: string, notice = '') {
  const token = pair ? pairToken(pair) : null
  if (status.blocked && currentRaw === token && status.reason === reason) {
    if (notice) message(notice)
    return
  }
  const copies = pair ? recoveryCopies(pair) : []
  const raw =
    copies.find((c) => c.raw !== null && !c.valid)?.raw ??
    copies.find((c) => c.raw !== null)?.raw ??
    null
  publish(state ?? initial(), token, { blocked: true, reason, raw, copies, message: notice })
  if (pair) {
    const preserve = () => {
      try {
        archivePair(pair, reason)
        for (const previous of historicalPairs(pair).slice(1))
          archivePair(previous, 'Félbeszakadt művelet előtti állapot')
      } catch {
        // When quota/storage denies archival, the actual raw keys and in-memory
        // copies remain exportable; recovery is refused until archival succeeds.
      }
      return true
    }
    if (insideLock) preserve()
    else void locked(preserve)
  }
}
type Latest = Pair & { save: Save; token: string }
function readLatest(): Latest | null {
  let pair: Pair
  try {
    pair = readPair()
  } catch {
    block(null, 'A böngésző nem engedi a mentés olvasását. Az írás zárolva van.')
    return null
  }
  const primaryCopy = decodeCopy('primary', pair.raw)
  const guardCopy =
    pair.guard !== null && pair.guard === pair.raw
      ? { info: { ...primaryCopy.info, source: 'guard' as const }, save: primaryCopy.save }
      : decodeCopy('guard', pair.guard)
  const invalid = [primaryCopy.info, guardCopy.info].filter((c) => c.raw !== null && !c.valid)
  if (pair.marker !== null || unresolved?.token === pairToken(pair) || invalid.length) {
    block(
      pair,
      pair.marker !== null || unresolved?.token === pairToken(pair)
        ? 'Egy korábbi mentési művelet nem zárult le biztonságosan. Az írás zárolva van.'
        : 'A mentés sérült vagy ismeretlen verziójú. Az írás zárolva van. ' +
            invalid.map((c) => (c.source === 'primary' ? 'Aktív: ' : 'Védett: ') + c.reason).join(' '),
    )
    return null
  }
  unresolved = null
  const primary = primaryCopy.save ?? initial()
  const protectedSave = guardCopy.save
  const save = protectedSave && protectedSave.rev >= primary.rev ? protectedSave : primary
  return { ...pair, save, token: pairToken(pair) }
}
function refresh() {
  const latest = readLatest()
  if (latest && (latest.token !== currentRaw || status.blocked))
    publish(latest.save, latest.token, { ...emptyStatus, message: synced })
}
export function checkProfile(profileId: string): boolean {
  refresh()
  return !status.blocked && state.profile === profileId
}
export const getState = () => state
export const getSaveToken = () => currentRaw
export const useGame = () => useSyncExternalStore(watch, getState)
export const getSaveStatus = () => status
export const useSaveStatus = () => useSyncExternalStore(watch, getSaveStatus)
export function dismissSaveMessage() {
  message('')
}
const pending = new Set<Promise<boolean>>()
export async function flushSaves() {
  while (pending.size) await Promise.all(pending)
}
// A queued micro-batch is already pending even before the lock is requested.
// Track its whole drain so callers cannot observe a gap between transactions.
export function trackPendingSave(task: Promise<boolean>) {
  pending.add(task)
  void task.finally(() => pending.delete(task))
  return task
}
type Cancellation = { signal?: AbortSignal; onCommit?: () => void }
function locked(fn: () => boolean, signal?: AbortSignal): Promise<boolean> {
  return trackPendingSave(transact(fn, signal))
}
async function transact(fn: () => boolean, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return false
  try {
    if (typeof navigator === 'undefined' || !navigator.locks) {
      message('A böngésző nem támogatja a biztonságos mentést. Válts korszerű böngészőre.')
      return false
    }
    const execute = () => {
      if (signal?.aborted) return false
      insideLock = true
      try {
        return fn()
      } finally {
        insideLock = false
      }
    }
    return await (signal
      ? navigator.locks.request(LOCK, { signal }, execute)
      : navigator.locks.request(LOCK, execute))
  } catch {
    if (!signal?.aborted) message('A mentés nem sikerült. Ellenőrizd a mentés állapotát.')
    return false
  }
}
function restoreKey(key: string, original: string | null) {
  if (localStorage.getItem(key) === original) return
  if (original === null) localStorage.removeItem(key)
  else localStorage.setItem(key, original)
}
function unchanged(before: Pair): boolean {
  try {
    return pairToken(readPair()) === pairToken(before)
  } catch {
    return false
  }
}
function rollback(before: Pair): boolean {
  // Always attempt both copies even if the first restoration fails.
  for (const [key, value] of [
    [KEY, before.raw],
    [GUARD, before.guard],
  ] as const) {
    try {
      restoreKey(key, value)
    } catch {
      /* verify each byte below */
    }
  }
  try {
    const pair = readPair()
    if (pair.raw !== before.raw || pair.guard !== before.guard) return false
    restoreKey(JOURNAL, before.marker)
  } catch {
    /* verification below */
  }
  return unchanged(before)
}
function failedWrite(before: Pair, reason: string) {
  if (rollback(before)) {
    message(reason + ' Az eredeti mentési példányok bájtpontosan megmaradtak.')
  } else {
    let pair: Pair | null = null
    try {
      pair = readPair()
      if (pair.marker === null) {
        localStorage.setItem(
          JOURNAL,
          JSON.stringify({
            kind: 'verbogyo-repair',
            before: { raw: before.raw, guard: before.guard, marker: before.marker },
          }),
        )
        pair = readPair()
      }
    } catch {
      /* export from prior archive if readable */
    }
    try {
      archivePair(before, 'Sikertelen visszagörgetés előtti állapot')
    } catch {
      /* journal remains */
    }
    if (pair && pair.marker === null) unresolved = { token: pairToken(pair), before }
    block(
      pair,
      'A visszagörgetés nem ellenőrizhető. Az írás zárolva van.',
      reason + ' Ne írj új mentést; exportáld a helyreállítási csomagot.',
    )
  }
  return false
}
function persist(next: Save, latest: Latest, notice: string) {
  if (latest.save.rev >= Number.MAX_SAFE_INTEGER) {
    message('A mentési revízió számlálója betelt. A mentés változatlan maradt.')
    return false
  }
  next.rev = latest.save.rev + 1
  next.writer = writer
  const raw = JSON.stringify(next)
  if (!unchanged(latest)) {
    refresh()
    message('A mentés közben megváltozott. Próbáld újra a műveletet.')
    return false
  }
  try {
    localStorage.setItem(GUARD, raw)
    localStorage.setItem(KEY, raw)
    if (!unchanged({ raw, guard: raw, marker: null })) throw Error('A mentés nem ellenőrizhető.')
  } catch {
    return failedWrite(latest, 'A böngésző nem engedi a mentést.')
  }
  publish(next, pairToken({ raw, guard: raw, marker: null }), { ...emptyStatus, message: notice })
  return true
}
export async function update(fn: (s: Save) => void, profile = state.profile): Promise<boolean> {
  const before = currentRaw
  return locked(() => {
    const latest = readLatest()
    if (!latest) return false
    const conflict = latest.token !== before
    if (latest.save.profile !== profile) {
      publish(latest.save, latest.token, {
        ...emptyStatus,
        message:
          'A profilt időközben lecserélték vagy törölték. A régi művelet nem került át az új profilba.',
      })
      return false
    }
    const copy = structuredClone(latest.save)
    fn(copy)
    if (JSON.stringify(copy) === JSON.stringify(latest.save)) {
      if (latest.token !== currentRaw || status.blocked)
        publish(latest.save, latest.token, { ...emptyStatus, message: synced })
      return true
    }
    return persist(copy, latest, conflict ? synced : status.message)
  })
}
// UI economy operations run against the latest state inside E1's Web Lock.
// A rejected intent never mutates the actual draft, even if its implementation
// made changes before validating; only a committed outcome may be advertised.
export async function economy(
  fn: (s: Save) => MutationResult,
  profile = state.profile,
): Promise<EconomyResult> {
  let result: MutationResult | undefined
  const saved = await update((s) => {
    const tentative = structuredClone(s)
    const proposed = fn(tentative)
    if (!proposed.applied) {
      result = proposed
      return
    }
    if (JSON.stringify(s) === JSON.stringify(tentative)) {
      result = rejected('no_change')
      return
    }
    const charged: Record<string, number> = {}
    const credited: Record<string, number> = {}
    for (const key of ['gold', 'gems', 'shards'] as const) {
      const change = tentative[key] - s[key]
      if (change < 0) charged[key] = -change
      else if (change > 0) credited[key] = change
    }
    Object.assign(s, tentative)
    result = { ...proposed, charged, credited }
  }, profile)
  if (!saved)
    return {
      saved: false,
      applied: false,
      reason: state.profile !== profile ? 'stale_profile' : 'save_failed',
    }
  return { saved: true, ...(result ?? rejected('no_change')) }
}
export type CurrencyKey = 'gold' | 'gems' | 'shards'
export function fitsCredit(s: Save, credit: Partial<Record<CurrencyKey, number>>): boolean {
  return (['gold', 'gems', 'shards'] as const).every((key) => {
    const amount = credit[key] ?? 0
    return Number.isSafeInteger(amount) && amount >= 0 && s[key] + amount <= MAX_CURRENCY
  })
}
// All modes use this preflight, not just the campaign's level-selection save.
// Validate actual readable state under the lock and test a disposable own key.
export async function preflightSave(profile: string): Promise<boolean> {
  return locked(() => {
    const latest = readLatest()
    if (!latest) return false
    if (latest.save.profile !== profile) {
      publish(latest.save, latest.token, { ...emptyStatus, message: synced })
      return false
    }
    try {
      const sample = JSON.stringify(latest.save)
      localStorage.setItem(PROBE, sample)
      if (localStorage.getItem(PROBE) !== sample) throw Error('probe')
      localStorage.removeItem(PROBE)
      if (localStorage.getItem(PROBE) !== null) throw Error('probe')
    } catch {
      message(
        'A játék nem indítható: a böngésző nem engedi a biztonságos mentést. Ellenőrizd a tárolót.',
      )
      return false
    }
    if (!unchanged(latest)) {
      refresh()
      message('A mentés közben megváltozott. Indítsd újra a futamot.')
      return false
    }
    if (latest.token !== currentRaw || status.blocked)
      publish(latest.save, latest.token, { ...emptyStatus, message: synced })
    return true
  })
}
export const updateSettings = (patch: Partial<Settings>) =>
  update((s) => Object.assign(s.settings, patch))
function replaceProfile(
  next: Save,
  before: Pair,
  revision: number,
  reset: boolean,
  reason: string,
  cancellation: Cancellation = {},
) {
  if (revision >= Number.MAX_SAFE_INTEGER || cancellation.signal?.aborted) return false
  next.rev = revision + 1
  next.writer = writer
  next.profile = writer + ':' + next.rev
  next.runCommits = {}
  const encoded = JSON.stringify(next)
  const target: Pair = { raw: reset ? null : encoded, guard: encoded, marker: null }
  // Preserve both originals *before* a destructive transaction starts. The
  // probe verifies storage can accept the new bytes; originals are never used
  // as the write target for the quota test. Archive failures abort safely.
  try {
    archivePair(before, reason)
    localStorage.setItem(PROBE, encoded + (reset ? '' : encoded))
    localStorage.removeItem(PROBE)
  } catch {
    message(
      'A biztonsági mentési csomag vagy az írási próba sikertelen. Az eredeti mentéshez nem nyúltunk.',
    )
    return false
  }
  if (cancellation.signal?.aborted) return false
  if (!unchanged(before)) {
    refresh()
    message('A mentés közben megváltozott. Erősítsd meg újra a műveletet.')
    return false
  }
  cancellation.onCommit?.()
  if (cancellation.signal?.aborted) return false
  // A durable transaction marker blocks other tabs/reload if rollback itself
  // fails/crashes. It retains the exact pre-transaction copies independently
  // from the append-only archive.
  const marker = JSON.stringify({
    kind: 'verbogyo-repair',
    before: { raw: before.raw, guard: before.guard, marker: before.marker },
  })
  try {
    localStorage.setItem(JOURNAL, marker)
    localStorage.setItem(GUARD, encoded)
    if (reset) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, encoded)
    if (!unchanged({ ...target, marker })) throw Error('A helyreállított mentés nem ellenőrizhető.')
    localStorage.removeItem(JOURNAL)
    if (!unchanged(target)) throw Error('A mentési művelet nem ellenőrizhető.')
  } catch {
    return failedWrite(before, 'A profilcsere nem sikerült.')
  }
  unresolved = null
  publish(next, pairToken(target), emptyStatus)
  return true
}
// Import is an explicit replacement, not a replayable mutation.
export async function write(next: Save, before = currentRaw): Promise<boolean> {
  return locked(() => {
    const latest = readLatest()
    if (!latest) return false
    if (latest.token !== before) {
      publish(latest.save, latest.token, {
        ...emptyStatus,
        message: synced + ' A betöltést erősítsd meg újra.',
      })
      return false
    }
    return replaceProfile(structuredClone(next), latest, latest.save.rev, false, 'Import előtti mentés')
  })
}
export function exportSave(): string | null {
  const latest = readLatest()
  if (!latest) return null
  return JSON.stringify(latest.save, null, 2)
}
export async function clearSave(before = currentRaw, cancellation: Cancellation = {}): Promise<boolean> {
  return locked(() => {
    if (cancellation.signal?.aborted) return false
    const latest = readLatest()
    if (!latest) return false
    if (latest.token !== before) {
      publish(latest.save, latest.token, {
        ...emptyStatus,
        message: synced + ' A törlést erősítsd meg újra.',
      })
      return false
    }
    return replaceProfile(initial(), latest, latest.save.rev, true, 'Törlés előtti mentés', cancellation)
  }, cancellation.signal)
}
export function exportRecoveryPackage(): string {
  let stored: string | null = null
  let pair: Pair | null = null
  try {
    stored = localStorage.getItem(QUARANTINE)
    pair = readPair()
  } catch {
    /* in-memory copies below */
  }
  const archive = decodeArchive(stored)
  const current = pair ?? {
    raw: status.copies.find((c) => c.source === 'primary')?.raw ?? null,
    guard: status.copies.find((c) => c.source === 'guard')?.raw ?? null,
    marker: null,
  }
  withSnapshot(archive, current, 'Exportáláskori mentés')
  for (const previous of historicalPairs(current).slice(1))
    withSnapshot(archive, previous, 'Félbeszakadt művelet előtti mentés')
  if (unresolved)
    withSnapshot(archive, unresolved.before, 'Nem ellenőrizhető visszagörgetés előtti mentés')
  return JSON.stringify({ ...archive, current, copies: status.copies }, null, 2)
}
function recover(expected: string | null, source?: CopySource): Promise<boolean> {
  const before = currentRaw
  return locked(() => {
    let pair: Pair
    try {
      pair = readPair()
    } catch {
      return false
    }
    if (
      !status.blocked ||
      before !== pairToken(pair) ||
      (expected !== null && !status.copies.some((c) => c.raw === expected))
    ) {
      refresh()
      return false
    }
    const copies = recoveryCopies(pair)
    const selected =
      source === undefined ? undefined : copies.find((c) => c.source === source && c.valid)
    if (source !== undefined && (!selected || selected.raw === null)) return false
    const next = selected?.raw ? parseSave(selected.raw) : initial()
    const rev = Math.max(
      0,
      ...[
        ...copies,
        ...historicalPairs(pair).flatMap((p) => [inspect('primary', p.raw), inspect('guard', p.guard)]),
      ].map((c) => (c.valid ? (c.rev ?? 0) : 0)),
    )
    return replaceProfile(
      next,
      pair,
      rev,
      false,
      source ? 'Ép példány helyreállítása előtti mentés' : 'Tiszta profil indítása előtti mentés',
    )
  })
}
export const recoverFresh = (expectedRaw: string | null) => recover(expectedRaw)
export const recoverCopy = (source: CopySource, expectedRaw: string) => recover(expectedRaw, source)
export const curseNames = ['Vér-Szomj', 'Tűz-Krematórium', 'Elektro-Sokk', 'Sav-Hányás', 'Fagy-Hullaház']
export const curseCost = 25
export const rerollCost = 12
export const lockCost = 3
const affixStats: GearStat[] = [
  'hp',
  'attack',
  'crit',
  'critDamage',
  'rate',
  'speed',
  'armor',
  'dodge',
  'leech',
]
export const affixNames = [
  'Életerő',
  'Támadás',
  'Kritikus esély',
  'Kritikus sebzés',
  'Támadási sebesség',
  'Mozgási sebesség',
  'Páncél',
  'Kitérés',
  'Életelszívás',
]
const affixAmounts = [3, 1, 0.6, 3, 1.5, 1.5, 0.6, 0.7, 0.5]
const powerScale = [1, 1.35, 1.85, 2.6, 4]
const owned = (s: Save, id: number) => Number.isInteger(id) && !!itemData[id] && s.quantities[id] > 0
const defaultAffixes = (id: number) =>
  Array.from({ length: rarity(id) }, (_, i) => (id * 5 + i * 2) % affixStats.length)
export const upgradeCost = (s: Save, id: number) => (s.upgrades[id] + 1) * (20 + 10 * rarity(id))
/** Grants report what really fit; callers must use economy() for saved status. */
export function addItem(s: Save, id: number): MutationResult {
  if (!Number.isInteger(id) || !itemData[id])
    return { applied: false, reason: 'invalid', added: 0, rejected: 1 }
  if (s.quantities[id] >= 999) return { applied: false, reason: 'inventory_full', added: 0, rejected: 1 }
  if (!owned(s, id)) {
    s.bag.push(id)
    s.affixes[id] = defaultAffixes(id)
  }
  s.quantities[id]++
  return applied({ itemId: id, added: 1, rejected: 0 })
}
export function grantItems(s: Save, ids: readonly number[]): MutationResult {
  let added = 0,
    refused = 0
  for (const id of ids) {
    const result = addItem(s, id)
    added += result.added ?? 0
    refused += result.rejected ?? 0
  }
  return added
    ? applied({ added, rejected: refused })
    : { applied: false, added: 0, rejected: refused, reason: refused ? 'inventory_full' : 'invalid' }
}
export function grantCurrency(s: Save, key: 'gold' | 'gems' | 'shards', amount: number): MutationResult {
  if (!Number.isSafeInteger(amount) || amount <= 0) return rejected('invalid')
  const added = Math.min(amount, Math.max(0, MAX_CURRENCY - s[key]))
  if (!added) return { applied: false, reason: 'currency_cap', added: 0, rejected: amount }
  s[key] += added
  return applied({ added, rejected: amount - added, credited: { [key]: added } })
}
export function equipItem(s: Save, slotIndex: number, itemId: number): MutationResult {
  if (
    !Number.isInteger(slotIndex) ||
    slotIndex < 0 ||
    slotIndex >= s.equipped.length ||
    !owned(s, itemId) ||
    slot(itemId) !== slotIndex
  )
    return rejected('invalid_item')
  if (s.equipped[slotIndex] === itemId) return rejected('already_equipped')
  s.equipped[slotIndex] = itemId
  return applied({ itemId })
}
export function unequipItem(s: Save, slotIndex: number, expectedItemId: number): MutationResult {
  if (
    !Number.isInteger(slotIndex) ||
    slotIndex < 0 ||
    slotIndex >= s.equipped.length ||
    !Number.isInteger(expectedItemId) ||
    !itemData[expectedItemId] ||
    slot(expectedItemId) !== slotIndex
  )
    return rejected('invalid_item')
  if (s.equipped[slotIndex] === -1) return rejected('already_unequipped')
  if (s.equipped[slotIndex] !== expectedItemId) return rejected('stale_item')
  s.equipped[slotIndex] = -1
  return applied({ itemId: expectedItemId })
}
// Validate the full request before touching a stack, including repeated IDs.
function consumable(s: Save, ids: number[]) {
  const count = new Map<number, number>()
  for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1)
  if (
    !ids.length ||
    [...count].some(([id, n]) => !owned(s, id) || s.quantities[id] - Number(s.equipped.includes(id)) < n)
  )
    return null
  return count
}
function consume(s: Save, count: Map<number, number>) {
  for (const [id, n] of count) {
    s.quantities[id] -= n
    if (!s.quantities[id]) {
      s.bag = s.bag.filter((v) => v !== id)
      s.upgrades[id] = 0
      s.affixes[id] = []
      s.curses[id] = -1
      s.locks[id] = -1
    }
  }
}
export function salvageItems(s: Save, ids: number[]): MutationResult {
  const count = consumable(s, ids)
  if (!count) return rejected('invalid_selection')
  const credited = { gold: 0, shards: 0 }
  for (const id of ids) {
    credited.gold += 12 * (rarity(id) + 1)
    credited.shards += 3 * (rarity(id) + 1)
  }
  if (!fitsCredit(s, credited)) return rejected('wallet_cap')
  consume(s, count)
  s.gold += credited.gold
  s.shards += credited.shards
  return applied({ credited })
}
export function mergeItems(s: Save, ids: number[], rng = Math.random): MutationResult {
  if (ids.length !== 3 || ids.some((id) => !owned(s, id))) return rejected('invalid_selection')
  const first = ids[0],
    tier = rarity(first),
    type = slot(first)
  if (tier === 4 || ids.some((id) => rarity(id) !== tier || slot(id) !== type))
    return rejected('invalid_selection')
  const pool = itemData.filter(
    (i) => i.slot === type && i.rarity === tier + 1 && s.quantities[i.id] < 999,
  )
  if (!pool.length) return rejected('inventory_full')
  const count = consumable(s, ids)
  const item = pool[Math.floor(rng() * pool.length)]
  if (!count || !item) return rejected('invalid_selection')
  const result = addItem(s, item.id)
  if (!result.applied) return result
  consume(s, count)
  return applied({ itemId: item.id, added: 1 })
}
export function upgradeItem(s: Save, id: number, expectedLevel: number, expectedPrice: number) {
  if (!owned(s, id)) return rejected('not_owned')
  if (s.upgrades[id] !== expectedLevel || upgradeCost(s, id) !== expectedPrice)
    return rejected('stale_price')
  if (s.upgrades[id] >= 20) return rejected('max_level')
  if (s.gold < expectedPrice) return rejected('insufficient_funds')
  s.gold -= expectedPrice
  s.upgrades[id]++
  return applied({ charged: { gold: expectedPrice } })
}
export function applyCurse(
  s: Save,
  id: number,
  curse: number,
  expectedLevel: number,
  expectedPrice: number,
  expectedCurse: number,
) {
  if (!owned(s, id)) return rejected('not_owned')
  if (!Number.isInteger(curse) || !curseNames[curse]) return rejected('invalid')
  if (s.upgrades[id] !== expectedLevel || expectedPrice !== curseCost) return rejected('stale_price')
  if (s.curses[id] === curse) return rejected('already_applied')
  if (s.curses[id] !== expectedCurse) return rejected('stale_price')
  if (s.shards < expectedPrice) return rejected('insufficient_funds')
  s.shards -= expectedPrice
  s.curses[id] = curse
  return applied({ charged: { shards: expectedPrice } })
}
export function rerollAffixes(
  s: Save,
  id: number,
  expectedLevel: number,
  expectedPrice: number,
  expectedAffixes: readonly number[],
  expectedLock: number,
  rng = Math.random,
) {
  if (!owned(s, id)) return rejected('not_owned')
  const before = s.affixes[id],
    lock = s.locks[id]
  if (
    s.upgrades[id] !== expectedLevel ||
    expectedPrice !== rerollCost ||
    lock !== expectedLock ||
    before.length !== expectedAffixes.length ||
    before.some((key, i) => key !== expectedAffixes[i])
  )
    return rejected('stale_price')
  if (!before.length || (before.length === 1 && lock >= 0)) return rejected('no_change')
  if (s.shards < expectedPrice) return rejected('insufficient_funds')
  const available = affixStats.map((_, i) => i).filter((i) => i !== before[lock])
  const rolled = before.map((old, i) => {
    if (i === lock) return old
    const alternatives = available.filter((x) => x !== old)
    const next = alternatives[Math.floor(rng() * alternatives.length)]
    available.splice(available.indexOf(next), 1)
    return next
  })
  if (rolled.every((v, i) => v === before[i])) return rejected('no_change')
  s.shards -= expectedPrice
  s.affixes[id] = rolled
  return applied({ charged: { shards: expectedPrice } })
}
export function lockAffix(
  s: Save,
  id: number,
  index: number,
  expectedAffixKey: number,
  expectedPrice: number,
) {
  if (!owned(s, id)) return rejected('not_owned')
  if (!Number.isInteger(index) || s.affixes[id][index] === undefined) return rejected('invalid')
  if (s.affixes[id][index] !== expectedAffixKey || expectedPrice !== lockCost)
    return rejected('stale_price')
  if (s.locks[id] === index) return rejected('already_applied')
  if (s.gems < expectedPrice) return rejected('insufficient_funds')
  s.gems -= expectedPrice
  s.locks[id] = index
  return applied({ charged: { gems: expectedPrice } })
}
export function unlockAffix(s: Save, id: number, index: number, expectedAffixKey: number) {
  if (!owned(s, id)) return rejected('not_owned')
  if (!Number.isInteger(index) || s.affixes[id][index] === undefined) return rejected('invalid')
  if (s.affixes[id][index] !== expectedAffixKey) return rejected('stale_price')
  if (s.locks[id] === -1) return rejected('already_applied')
  if (s.locks[id] !== index) return rejected('stale_price')
  s.locks[id] = -1
  return applied()
}
export const talentCost = (s: Save, id: number) => talents12[id].cost * (s.talents[id] + 1)
export function trainTalent(s: Save, id: number, expectedLevel: number, expectedPrice: number) {
  if (!Number.isInteger(id) || !talents12[id]) return rejected('invalid')
  if (s.talents[id] !== expectedLevel || talentCost(s, id) !== expectedPrice)
    return rejected('stale_price')
  if (s.talents[id] >= talents12[id].max) return rejected('max_level')
  if (s.gold < expectedPrice) return rejected('insufficient_funds')
  s.gold -= expectedPrice
  s.talents[id]++
  return applied({ charged: { gold: expectedPrice } })
}
export const milestones = (id: number) => (enemies[id]?.rank === 'normal' ? [10, 100, 500] : [1, 5, 15])
export const journalRewards = [2, 5, 12]
export const speciesBonus = (s: Save, id: number) =>
  s.journalClaims[id] & 4 ? 0.05 : s.journalClaims[id] & 2 ? 0.02 : 0
export function claimJournal(s: Save, id: number, milestone: number): MutationResult {
  if (!enemies[id] || !Number.isInteger(milestone) || journalRewards[milestone] === undefined)
    return rejected('invalid_item')
  if (s.journal[id] < milestones(id)[milestone]) return rejected('not_unlocked')
  if (s.journalClaims[id] & (1 << milestone)) return rejected('already_claimed')
  const credited = { gems: journalRewards[milestone] }
  if (!fitsCredit(s, credited)) return rejected('wallet_cap')
  s.journalClaims[id] |= 1 << milestone
  s.gems += credited.gems
  return applied({ credited })
}
export const claimJournalMilestone = claimJournal
export const chests = [
  { name: 'Gyakori Vér-Láda', currency: 'gold', cost: 150, limit: 5 },
  { name: 'Epikus Vér-Láda', currency: 'gems', cost: 8, limit: 8 },
  { name: 'Ultimátum Vér-Láda', currency: 'gems', cost: 20, limit: 10 },
] as const
const chestOdds = [
  [78, 20, 2, 0, 0],
  [0, 0, 78, 19, 3],
  [0, 0, 0, 83, 17],
]
const guarantees = [1, 3, 4]
const chestRank = (s: Save, tier: number, rollRank: number) =>
  s.pity[tier] + 1 >= chests[tier].limit ? Math.max(rollRank, guarantees[tier]) : rollRank
/** Include the exact guaranteed rarity transformation, without consuming a roll. */
export function chestInventoryFull(s: Save, tier: number): boolean {
  if (!chests[tier]) return false
  const ranks = new Set(
    chestOdds[tier].flatMap((weight, rank) => (weight > 0 ? [chestRank(s, tier, rank)] : [])),
  )
  return !itemData.some((item) => ranks.has(item.rarity) && s.quantities[item.id] < 999)
}
export function openChest(s: Save, tier: number, rng = Math.random): MutationResult {
  const config = chests[tier]
  if (!config) return rejected('invalid')
  if (chestInventoryFull(s, tier)) return rejected('inventory_full')
  if (s[config.currency] < config.cost) return rejected('insufficient_funds')
  let roll = rng() * 100
  const selected = chestOdds[tier].findIndex((weight) => (roll -= weight) < 0)
  if (selected < 0) return rejected('invalid')
  const rank = chestRank(s, tier, selected)
  // Preserve rarity odds and pity; a full rolled rarity doesn't reroll or charge.
  const pool = itemData.filter((i) => i.rarity === rank && s.quantities[i.id] < 999)
  if (!pool.length) return rejected('inventory_full')
  const item = pool[Math.floor(rng() * pool.length)]
  if (!item) return rejected('invalid')
  const result = addItem(s, item.id)
  if (!result.applied) return result
  s[config.currency] -= config.cost
  s.pity[tier] = rank >= guarantees[tier] ? 0 : s.pity[tier] + 1
  return { ...result, charged: { [config.currency]: config.cost } }
}
const shopDay = (date = new Date()) =>
  date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
export const dailyOffers = (date = new Date()) =>
  Array.from({ length: 6 }, (_, i) => (shopDay(date) * 71 + i * 37) % items.length)
export const dailyPrice = (id: number) => (rarity(id) + 1) * 95
export const dailyBought = (s: Save, id: number, date = new Date()) =>
  s.shop.day === shopDay(date) && s.shop.bought.includes(id)
export function buyDailyItem(s: Save, id: number, date = new Date()): MutationResult {
  if (!dailyOffers(date).includes(id)) return rejected('stale_price')
  if (dailyBought(s, id, date)) return rejected('already_applied')
  if (s.quantities[id] >= 999) return rejected('inventory_full')
  if (s.gold < dailyPrice(id)) return rejected('insufficient_funds')
  const result = addItem(s, id)
  if (!result.applied) return result
  if (s.shop.day !== shopDay(date)) s.shop = { day: shopDay(date), bought: [] }
  s.gold -= dailyPrice(id)
  s.shop.bought.push(id)
  return { ...result, charged: { gold: dailyPrice(id) } }
}
const exchangeRules = [
  { source: 'gems', cost: 5, target: 'gold', gain: 500 },
  { source: 'shards', cost: 10, target: 'gems', gain: 1 },
] as const
export function exchangeBlocker(s: Save, kind: number): string | null {
  const rule = exchangeRules[kind]
  if (!rule) return 'Érvénytelen valutaváltás.'
  if (!fitsCredit(s, { [rule.target]: rule.gain })) return 'A célvaluta elérte a plafont'
  if (s[rule.source] < rule.cost) return 'Nincs elegendő forrásvaluta.'
  return null
}
export function exchange(s: Save, kind: number): MutationResult {
  const rule = exchangeRules[kind]
  if (!rule) return rejected('invalid')
  if (!fitsCredit(s, { [rule.target]: rule.gain })) return rejected('currency_cap')
  if (s[rule.source] < rule.cost) return rejected('insufficient_funds')
  s[rule.source] -= rule.cost
  s[rule.target] += rule.gain
  return applied({ charged: { [rule.source]: rule.cost }, credited: { [rule.target]: rule.gain } })
}
export function chooseHero(
  id: number,
  payment?: keyof typeof unlockPrice,
  profile = state.profile,
): Promise<EconomyResult> {
  return economy((s) => {
    if (!Number.isInteger(id) || !heroes[id]) return rejected('invalid')
    if (!s.characters.includes(id)) {
      if (!payment || s[payment] < unlockPrice[payment]) return rejected('insufficient_funds')
      s[payment] -= unlockPrice[payment]
      s.characters.push(id)
      s.hero = id
      return applied({ charged: { [payment]: unlockPrice[payment] } })
    }
    if (s.hero === id) return rejected('already_applied')
    s.hero = id
    return applied()
  }, profile)
}
export function stats(s: Save, id = s.hero) {
  const h = heroes[id],
    t = s.talents
  const values: Record<GearStat, number> = {
    hp: 0,
    attack: 0,
    crit: 0,
    critDamage: 0,
    rate: 0,
    speed: 0,
    armor: 0,
    dodge: 0,
    leech: 0,
  }
  const effects: Partial<Record<GearPassiveKind, number>> = {}
  const curses: number[] = [0, 0, 0, 0, 0]
  const sets = sets6.map((set) => set.pieces.filter((piece) => s.equipped.includes(piece)).length)
  for (const id of s.equipped) {
    const item = itemData[id]
    if (!item) continue
    const scale = 1 + 0.055 * s.upgrades[id]
    for (const stat of affixStats) values[stat] += (item.stats[stat] ?? 0) * scale
    for (const bonus of s.affixes[id])
      values[affixStats[bonus]] += affixAmounts[bonus] * powerScale[item.rarity]
    effects[item.passive.kind] = (effects[item.passive.kind] ?? 0) + item.passive.power * scale
    const curse = s.curses[id]
    if (curse >= 0) curses[curse] += 10 + item.rarity * 3 + s.upgrades[id] * 0.7
  }
  const evasion = Math.min(75, h.evasion + values.dodge + (sets[4] >= 2 ? 10 : 0))
  return {
    ...h,
    hp: Math.round((h.hp + 10 * t[0] + values.hp) * (sets[2] >= 2 ? 1.25 : 1)),
    attack: Math.round((h.attack + 3 * t[1] + values.attack) * (sets[0] >= 2 ? 1.2 : 1)),
    crit: Math.min(100, h.crit + 3 * t[2] + values.crit + (sets[4] >= 2 ? 12 : 0)),
    critDamage: h.critDamage + 15 * t[3] + values.critDamage,
    speed: Math.round((h.speed + 5 * t[5] + values.speed) * (sets[1] >= 2 ? 1.15 : 1)),
    rate: h.rate * (1 + t[4] * 0.1 + values.rate / 100),
    armor: h.armor + values.armor,
    evasion,
    dodge: evasion,
    leech: h.leech + values.leech,
    gear: {
      effects,
      curses,
      sets,
      glow: s.equipped.some((item) => item >= 0 && s.upgrades[item] > 10),
      journalBonus: enemies.map((_, i) => speciesBonus(s, i)),
    },
  }
}
state = initial()
if (typeof window !== 'undefined') {
  const latest = readLatest()
  if (latest) publish(latest.save, latest.token, emptyStatus)
  window.addEventListener('storage', (event) => {
    if (event.key === KEY || event.key === GUARD || event.key === JOURNAL || event.key === null)
      refresh()
  })
}
