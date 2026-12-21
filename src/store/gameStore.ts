import { useSyncExternalStore } from 'react'
import { heroes, unlockPrice } from '../data/characters'
import { items, slot, rarity, itemData } from '../catalog'
import { sets6 } from '../data/sets6'
import { talents12 } from '../data/talents12'
import type { GearPassiveKind, GearStat } from '../data/equipmentTypes'
import { enemies } from '../data/enemies'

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
  const s = initial()
  if ('rev' in raw && (!Number.isSafeInteger(raw.rev) || raw.rev < 0))
    throw Error('Érvénytelen mentési revízió.')
  s.rev = raw.rev ?? 0
  s.writer = typeof raw.writer === 'string' ? raw.writer : ''
  s.profile = typeof raw.profile === 'string' ? raw.profile : ''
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
  for (const k of ['shake', 'twin', 'fps', 'numbers'] as const)
    if (typeof p[k] === 'boolean') s.settings[k] = p[k]
  s.settings.gore = clamp(p.gore, 1, 2)
  s.settings.shakeStrength = clamp(p.shakeStrength, s.settings.shakeStrength, 100)
  s.settings.music = clamp(p.music, s.settings.music, 100)
  s.settings.sound = clamp(p.sound, s.settings.sound, 100)
  return s
}
type SaveStatus = { blocked: boolean; reason: string; raw: string | null; message: string }
const emptyStatus: SaveStatus = { blocked: false, reason: '', raw: null, message: '' }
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
  status = { ...status, message: text }
  watchers.forEach((fn) => fn())
}
const synced = 'A mentés egy másik böngészőlapon frissült — állapot szinkronizálva.'
function block(raw: string | null, reason: string, token = raw) {
  // The original remains untouched even if browser storage is full or unavailable.
  if (raw !== null) {
    try {
      if (localStorage.getItem(QUARANTINE) !== raw) localStorage.setItem(QUARANTINE, raw)
    } catch {
      /* The original can still be exported from memory. */
    }
  }
  publish(state ?? initial(), token, { blocked: true, reason, raw, message: '' })
}
type Latest = { save: Save; raw: string | null; guard: string | null; token: string }
function readLatest(): Latest | null {
  let raw: string | null
  let guard: string | null
  try {
    raw = localStorage.getItem(KEY)
    guard = localStorage.getItem(GUARD)
  } catch {
    block(null, 'A böngésző nem engedi a mentés olvasását. Az írás zárolva van.')
    return null
  }
  const token = JSON.stringify([raw, guard])
  const invalid =
    'A mentés sérült vagy ismeretlen verziójú. Az eredeti adat megmaradt, az írás zárolva van.'
  let primary: Save
  try {
    primary = raw === null ? initial() : parseSave(raw)
  } catch {
    block(raw, invalid, token)
    return null
  }
  let protectedSave: Save | undefined
  try {
    protectedSave = guard === null ? undefined : parseSave(guard)
  } catch {
    block(
      guard,
      'A mentés biztonsági példánya sérült. Az eredeti mentés megmaradt, az írás zárolva van.',
      token,
    )
    return null
  }
  // A tab running a pre-upgrade bundle writes without revision metadata.
  // Keep the most recent protected commit, including a reset tombstone.
  const save = protectedSave && protectedSave.rev >= primary.rev ? protectedSave : primary
  return { save, raw, guard, token }
}
function refresh() {
  const latest = readLatest()
  if (latest && (latest.token !== currentRaw || status.blocked))
    publish(latest.save, latest.token, { ...emptyStatus, message: synced })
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
function locked(fn: () => boolean): Promise<boolean> {
  const task = transact(fn)
  pending.add(task)
  void task.finally(() => pending.delete(task))
  return task
}
async function transact(fn: () => boolean): Promise<boolean> {
  try {
    // Web Locks spans tabs of the same origin. A synchronous check-and-set on
    // localStorage alone is not an atomic transaction.
    if (typeof navigator === 'undefined' || !navigator.locks) {
      message('A böngésző nem támogatja a biztonságos mentést. Válts korszerű böngészőre.')
      return false
    }
    return await navigator.locks.request(LOCK, fn)
  } catch {
    message('A mentés nem sikerült. Az utolsó mentett állás változatlan maradt.')
    return false
  }
}
function persist(next: Save, latest: Latest, notice: string) {
  if (latest.save.rev >= Number.MAX_SAFE_INTEGER) {
    message('A mentési revízió számlálója betelt. A mentés változatlan maradt.')
    return false
  }
  next.rev = latest.save.rev + 1
  next.writer = writer
  const raw = JSON.stringify(next)
  try {
    // Defend against a pre-existing old-version tab writing outside Web Locks.
    if (localStorage.getItem(KEY) !== latest.raw || localStorage.getItem(GUARD) !== latest.guard) {
      refresh()
      message('A mentés közben megváltozott. Próbáld újra a műveletet.')
      return false
    }
    // Commit protected first. If the compatibility mirror fails, the data
    // remains durably saved and the next current tab can recover it.
    localStorage.setItem(GUARD, raw)
  } catch {
    message('A böngésző nem engedi a mentést. Az utolsó mentett állás változatlan maradt.')
    return false
  }
  let mirror = latest.raw
  try {
    localStorage.setItem(KEY, raw)
    mirror = raw
  } catch {
    notice = 'A mentés biztonsági példánya frissült, de az eredeti kulcs írása nem sikerült.'
  }
  publish(next, JSON.stringify([mirror, raw]), { ...emptyStatus, message: notice })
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
export const updateSettings = (patch: Partial<Settings>) =>
  update((s) => Object.assign(s.settings, patch))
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
    return persist(
      { ...structuredClone(next), profile: writer + ':' + (latest.save.rev + 1) },
      latest,
      '',
    )
  })
}
export function exportSave(): string | null {
  const latest = readLatest()
  if (!latest) return null
  return JSON.stringify(latest.save, null, 2)
}
export async function clearSave(before = currentRaw): Promise<boolean> {
  return locked(() => {
    const latest = readLatest()
    if (!latest) return false
    if (latest.token !== before) {
      publish(latest.save, latest.token, {
        ...emptyStatus,
        message: synced + ' A törlést erősítsd meg újra.',
      })
      return false
    }
    try {
      if (latest.save.rev >= Number.MAX_SAFE_INTEGER) return false
      const clean = {
        ...initial(),
        rev: latest.save.rev + 1,
        writer,
        profile: writer + ':' + (latest.save.rev + 1),
      }
      const guard = JSON.stringify(clean)
      // The reset marker is itself a committed clean profile. If deletion
      // fails after the commit, restore the previous marker before reporting.
      localStorage.setItem(GUARD, guard)
      try {
        localStorage.removeItem(KEY)
      } catch {
        if (latest.guard === null) localStorage.removeItem(GUARD)
        else localStorage.setItem(GUARD, latest.guard)
        throw Error('A mentési kulcs nem törölhető.')
      }
      publish(clean, JSON.stringify([null, guard]), emptyStatus)
    } catch {
      message('A mentés törlése nem sikerült. Ellenőrizd a tároló hozzáférését.')
      return false
    }
    return true
  })
}
export async function recoverFresh(expectedRaw: string): Promise<boolean> {
  const before = currentRaw
  return locked(() => {
    let raw: string | null
    try {
      raw = localStorage.getItem(KEY)
      const previousGuard = localStorage.getItem(GUARD)
      if (
        JSON.stringify([raw, previousGuard]) !== before ||
        (raw !== expectedRaw && previousGuard !== expectedRaw) ||
        !status.blocked
      ) {
        refresh()
        return false
      }
      // The exact original is preserved before the explicit destructive recovery.
      localStorage.setItem(QUARANTINE, expectedRaw)
      let rev = 0
      try {
        rev = previousGuard ? parseSave(previousGuard).rev : 0
      } catch {
        /* invalid guard replaced after confirmation */
      }
      try {
        if (raw) rev = Math.max(rev, parseSave(raw).rev)
      } catch {
        /* invalid primary replaced after confirmation */
      }
      if (rev >= Number.MAX_SAFE_INTEGER) return false
      const fresh = JSON.stringify({
        ...initial(),
        rev: rev + 1,
        writer,
        profile: writer + ':' + (rev + 1),
      })
      localStorage.setItem(GUARD, fresh)
      localStorage.setItem(KEY, fresh)
    } catch {
      message('Az új profil nem indítható biztonságosan. Az eredeti mentés megmaradt.')
      return false
    }
    refresh()
    return true
  })
}
const cap = MAX_CURRENCY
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
export function addItem(s: Save, id: number) {
  if (!Number.isInteger(id) || !itemData[id]) return
  if (!owned(s, id)) {
    s.bag.push(id)
    s.affixes[id] = defaultAffixes(id)
  }
  s.quantities[id] = Math.min(999, s.quantities[id] + 1)
}
export function equipItem(s: Save, id: number) {
  if (!owned(s, id)) return false
  const i = slot(id)
  s.equipped[i] = s.equipped[i] === id ? -1 : id
  return true
}
function consume(s: Save, ids: number[]) {
  const count = new Map<number, number>()
  for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1)
  if (
    [...count].some(([id, n]) => !owned(s, id) || s.quantities[id] - Number(s.equipped.includes(id)) < n)
  )
    return false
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
  return ids.length > 0
}
export function salvageItems(s: Save, ids: number[]) {
  if (!consume(s, ids)) return false
  for (const id of ids) {
    s.gold = Math.min(cap, s.gold + 12 * (rarity(id) + 1))
    s.shards = Math.min(cap, s.shards + 3 * (rarity(id) + 1))
  }
  return true
}
export function mergeItems(s: Save, ids: number[], rng = Math.random) {
  if (ids.length !== 3 || ids.some((id) => !owned(s, id))) return -1
  const first = ids[0],
    tier = rarity(first),
    type = slot(first)
  if (tier === 4 || ids.some((id) => rarity(id) !== tier || slot(id) !== type)) return -1
  const pool = itemData.filter(
    (i) => i.slot === type && i.rarity === tier + 1 && s.quantities[i.id] < 999,
  )
  if (!pool.length || !consume(s, ids)) return -1
  const id = pool[Math.floor(rng() * pool.length)].id
  addItem(s, id)
  return id
}
export function upgradeItem(s: Save, id: number) {
  if (!owned(s, id) || s.upgrades[id] >= 20 || s.gold < upgradeCost(s, id)) return false
  s.gold -= upgradeCost(s, id)
  s.upgrades[id]++
  return true
}
export function enchantItem(s: Save, id: number, curse: number) {
  if (
    !owned(s, id) ||
    !Number.isInteger(curse) ||
    !curseNames[curse] ||
    s.curses[id] === curse ||
    s.shards < curseCost
  )
    return false
  s.shards -= curseCost
  s.curses[id] = curse
  return true
}
export function rerollItem(s: Save, id: number, rng = Math.random) {
  if (!owned(s, id) || !s.affixes[id].length || s.shards < rerollCost) return false
  const before = s.affixes[id],
    lock = s.locks[id]
  const available = affixStats.map((_, i) => i).filter((i) => i !== before[lock])
  const rolled = before.map((old, i) => {
    if (i === lock) return old
    const alternatives = available.filter((x) => x !== old)
    const next = alternatives[Math.floor(rng() * alternatives.length)]
    available.splice(available.indexOf(next), 1)
    return next
  })
  if (rolled.every((v, i) => v === before[i])) return false
  s.shards -= rerollCost
  s.affixes[id] = rolled
  return true
}
export function lockAffix(s: Save, id: number, index: number) {
  if (!owned(s, id) || !Number.isInteger(index) || s.affixes[id][index] === undefined) return false
  if (s.locks[id] === index) {
    s.locks[id] = -1
    return true
  }
  if (s.gems < lockCost) return false
  s.gems -= lockCost
  s.locks[id] = index
  return true
}
export const talentCost = (s: Save, id: number) => talents12[id].cost * (s.talents[id] + 1)
export function trainTalent(s: Save, id: number) {
  if (!talents12[id] || s.talents[id] >= talents12[id].max || s.gold < talentCost(s, id)) return false
  s.gold -= talentCost(s, id)
  s.talents[id]++
  return true
}
export const milestones = (id: number) => (enemies[id]?.rank === 'normal' ? [10, 100, 500] : [1, 5, 15])
export const journalRewards = [2, 5, 12]
export const speciesBonus = (s: Save, id: number) =>
  s.journalClaims[id] & 4 ? 0.05 : s.journalClaims[id] & 2 ? 0.02 : 0
export function claimJournal(s: Save, id: number, milestone: number) {
  if (
    !enemies[id] ||
    !Number.isInteger(milestone) ||
    journalRewards[milestone] === undefined ||
    s.journal[id] < milestones(id)[milestone] ||
    s.journalClaims[id] & (1 << milestone)
  )
    return false
  s.journalClaims[id] |= 1 << milestone
  s.gems = Math.min(cap, s.gems + journalRewards[milestone])
  return true
}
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
export function openChest(s: Save, tier: number, rng = Math.random) {
  const config = chests[tier]
  if (!config || s[config.currency] < config.cost) return -1
  let roll = rng() * 100
  const selected = chestOdds[tier].findIndex((weight) => (roll -= weight) < 0)
  const rank = s.pity[tier] + 1 >= config.limit ? Math.max(selected, guarantees[tier]) : selected
  const pool = itemData.filter((i) => i.rarity === rank && s.quantities[i.id] < 999)
  if (!pool.length) return -1
  const id = pool[Math.floor(rng() * pool.length)].id
  s[config.currency] -= config.cost
  s.pity[tier] = rank >= guarantees[tier] ? 0 : s.pity[tier] + 1
  addItem(s, id)
  return id
}
const shopDay = (date = new Date()) =>
  date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
export const dailyOffers = (date = new Date()) =>
  Array.from({ length: 6 }, (_, i) => (shopDay(date) * 71 + i * 37) % items.length)
export const dailyPrice = (id: number) => (rarity(id) + 1) * 95
export const dailyBought = (s: Save, id: number, date = new Date()) =>
  s.shop.day === shopDay(date) && s.shop.bought.includes(id)
export function buyDailyItem(s: Save, id: number, date = new Date()) {
  if (
    !dailyOffers(date).includes(id) ||
    dailyBought(s, id, date) ||
    s.gold < dailyPrice(id) ||
    s.quantities[id] >= 999
  )
    return false
  if (s.shop.day !== shopDay(date)) s.shop = { day: shopDay(date), bought: [] }
  s.gold -= dailyPrice(id)
  s.shop.bought.push(id)
  addItem(s, id)
  return true
}
const exchangeRules = [
  { source: 'gems', cost: 5, target: 'gold', gain: 500 },
  { source: 'shards', cost: 10, target: 'gems', gain: 1 },
] as const
export function exchangeBlocker(s: Save, kind: number): string | null {
  const rule = exchangeRules[kind]
  if (!rule) return 'Érvénytelen valutaváltás.'
  if (s[rule.target] + rule.gain > MAX_CURRENCY) return 'A célvaluta elérte a plafont'
  if (s[rule.source] < rule.cost) return 'Nincs elegendő forrásvaluta.'
  return null
}
export function exchange(s: Save, kind: number) {
  const rule = exchangeRules[kind]
  // Called on the freshest save inside update()'s origin-wide lock.
  // A partially credited exchange must never charge the source currency.
  if (!rule || exchangeBlocker(s, kind)) return false
  s[rule.source] -= rule.cost
  s[rule.target] += rule.gain
  return true
}
export function chooseHero(id: number, payment?: keyof typeof unlockPrice) {
  if (!Number.isInteger(id) || !heroes[id]) return
  update((s) => {
    if (!s.characters.includes(id)) {
      if (!payment || s[payment] < unlockPrice[payment]) return
      s[payment] -= unlockPrice[payment]
      s.characters.push(id)
    }
    s.hero = id
  })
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
    if (event.key === KEY || event.key === GUARD || event.key === null) refresh()
  })
}
