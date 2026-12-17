import { useSyncExternalStore } from 'react'
import { heroes, unlockPrice } from '../data/characters'
import { items, slot, rarity, talents } from '../catalog'
import { enemies } from '../data/enemies'

const KEY = 'verbogyo'
const initial = () => ({
  version: 1,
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
  talents: Array<number>(talents.length).fill(0),
  records: { waves: 0, maxDps: 0, day: 0, daily: 0, dailyDps: 0 },
  journal: Array<number>(enemies.length).fill(0),
  settings: { gore: 1, shake: true, twin: false, fps: false, numbers: true, music: 20, sound: 40 },
})
export type Save = ReturnType<typeof initial>
export type Settings = Save['settings']
export type Cheats = { god: boolean; kill: boolean; speed: number }
const clamp = (v: unknown, base: number, max = 1_000_000_000, min = 0) =>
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
    ![undefined, 0, 1].includes(raw.version) ||
    !('gold' in raw || 'currencies' in raw || 'settings' in raw)
  )
    throw Error('Érvénytelen vagy ismeretlen mentés.')
  const s = initial()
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
  s.talents = s.talents.map((_, i) => clamp(raw.talents?.[i], 0, 1))
  s.journal = s.journal.map((_, i) => clamp(raw.journal?.[i], 0))
  for (const key of Object.keys(s.records) as (keyof Save['records'])[])
    s.records[key] = clamp(raw.records?.[key], 0, key === 'daily' ? 10 : 1_000_000_000)
  const p = raw.settings ?? {}
  for (const k of ['shake', 'twin', 'fps', 'numbers'] as const)
    if (typeof p[k] === 'boolean') s.settings[k] = p[k]
  s.settings.gore = clamp(p.gore, 1, 2)
  s.settings.music = clamp(p.music, s.settings.music, 100)
  s.settings.sound = clamp(p.sound, s.settings.sound, 100)
  return s
}
function load() {
  try {
    return parseSave(localStorage.getItem(KEY) ?? '')
  } catch {
    return initial()
  }
}
let state = load()
const watchers = new Set<() => void>()
function watch(fn: () => void) {
  watchers.add(fn)
  return () => {
    watchers.delete(fn)
  }
}
export const getState = () => state
export const useGame = () => useSyncExternalStore(watch, getState)
export function write(next: Save) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    window.alert('A böngésző nem engedi a mentést. Az adatokat a Beállításokban exportálhatod.')
  }
  watchers.forEach((fn) => fn())
}
export function update(fn: (s: Save) => void) {
  const copy = structuredClone(state)
  fn(copy)
  write(copy)
}
export function addItem(s: Save, id: number) {
  if (!s.bag.includes(id)) s.bag.push(id)
  else s.upgrades[id] = Math.min(20, s.upgrades[id] + 1)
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
  const bonus = s.equipped.map((id) => (id < 0 ? 0 : 1 + rarity(id) * 2 + s.upgrades[id]))
  return {
    ...h,
    critDamage: h.critDamage + 15 * t[3],
    attack: h.attack + 3 * t[1] + bonus[0],
    hp: h.hp + 10 * t[0] + bonus[1] + 2 * bonus[2] + bonus[3],
    crit: h.crit + 3 * t[2],
    speed: h.speed + 5 * t[5] + bonus[4],
    rate: h.rate * (1 + t[4] * 0.1),
  }
}
