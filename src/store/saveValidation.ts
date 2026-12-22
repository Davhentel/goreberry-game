import { itemData, slot } from '../catalog'
import { heroes } from '../data/characters'
import { enemies } from '../data/enemies'
import { talents12 } from '../data/talents12'

type ObjectMap = Record<string, unknown>
type Rule = (value: unknown, path: string) => void
const objectMap = (value: unknown): value is ObjectMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const has = (object: ObjectMap, key: string) => Object.prototype.hasOwnProperty.call(object, key)
const indexPattern = /^(0|[1-9][0-9]*)$/

/**
 * Before normalization, require every present v2 field to be semantically valid.
 * Missing fields and sparse indexed maps are legitimate older save formats; a
 * malformed present value is not a missing value and must not fall back.
 * Versions 0/1 keep their existing permissive migration path.
 */
export function validateV2Save(raw: ObjectMap, currencyCap: number) {
  if (raw.version !== 2) return
  const errors = new Set<string>()
  const fail = (path: string, expected: string) => errors.add(`${path} (${expected})`)
  const integer =
    (min: number, max: number): Rule =>
    (value, path) => {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max)
        fail(path, `${min} és ${max} közötti egész szám szükséges`)
    }
  const nonnegativeFinite: Rule = (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
      fail(path, 'nemnegatív véges szám szükséges')
  }
  const bool: Rule = (value, path) => {
    if (typeof value !== 'boolean') fail(path, 'logikai érték szükséges')
  }
  const string: Rule = (value, path) => {
    if (typeof value !== 'string') fail(path, 'szöveg szükséges')
  }
  const field = (source: ObjectMap, key: string, rule: Rule, prefix = '') => {
    if (has(source, key)) rule(source[key], prefix + key)
  }
  const fields = (source: ObjectMap, rules: Record<string, Rule>, prefix = '') => {
    for (const [key, rule] of Object.entries(rules)) field(source, key, rule, prefix)
  }
  const record =
    (rules: Record<string, Rule>): Rule =>
    (value, path) => {
      if (!objectMap(value)) fail(path, 'objektum szükséges')
      else fields(value, rules, path + '.')
    }
  const list =
    (maxLength: number, entry: Rule, unique = false): Rule =>
    (value, path) => {
      if (!Array.isArray(value)) {
        fail(path, 'tömb szükséges')
        return
      }
      if (value.length > maxLength) fail(path, 'túl hosszú tömb')
      for (const [i, v] of value.entries()) entry(v, `${path}[${i}]`)
      if (unique && new Set(value).size !== value.length) fail(path, 'ismétlődő azonosító')
    }
  const indexed =
    (length: number, rule: (index: number) => Rule): Rule =>
    (value, path) => {
      if (!Array.isArray(value) && !objectMap(value)) {
        fail(path, 'tömb vagy számozott objektum szükséges')
        return
      }
      for (const [key, item] of Object.entries(value)) {
        const i = Number(key)
        if (!indexPattern.test(key) || !Number.isSafeInteger(i) || i >= length) {
          fail(`${path}[${key}]`, 'ismeretlen azonosító')
          continue
        }
        rule(i)(item, `${path}[${i}]`)
      }
    }
  const itemId = integer(0, itemData.length - 1)
  const characterId = integer(0, heroes.length - 1)
  const currency = integer(0, currencyCap)
  const counter = integer(0, Number.MAX_SAFE_INTEGER)
  const equippedId: Rule = (value, path) => {
    if (value !== -1) itemId(value, path)
  }
  const currencies = { gold: currency, gems: currency, shards: currency }
  fields(raw, {
    ...currencies,
    currencies: record(currencies),
    rev: counter,
    writer: string,
    profile: string,
    hero: characterId,
    characters: list(heroes.length, characterId, true),
    level: integer(1, 500),
    unlocked: integer(1, 500),
    unlockedLevel: integer(1, 500),
    bag: list(itemData.length, itemId, true),
    equipped: list(5, equippedId),
    upgrades: indexed(itemData.length, () => integer(0, 20)),
    quantities: indexed(itemData.length, () => integer(0, 999)),
    curses: indexed(itemData.length, () => integer(-1, 4)),
    affixes: indexed(itemData.length, (id) => list(itemData[id].rarity, integer(0, 8), true)),
    locks: indexed(itemData.length, (id) => integer(-1, itemData[id].rarity - 1)),
    pity: indexed(3, (i) => integer(0, [4, 7, 9][i])),
    shop: record({ day: counter, bought: list(6, itemId, true) }),
    talents: indexed(talents12.length, (i) => integer(0, talents12[i].max)),
    runCommits: (value, path) => {
      if (!objectMap(value)) return fail(path, 'objektum szükséges')
      for (const [key, receipt] of Object.entries(value)) {
        if (!/^room-[a-z0-9-]{8,96}$/i.test(key)) fail(path, 'érvénytelen nyugtaazonosító')
        if (!objectMap(receipt)) {
          fail(path, 'nyugta szükséges')
          continue
        }
        for (const field of ['gold', 'gems', 'shards'])
          currency(receipt[field], path + '.' + key + '.' + field)
      }
    },
    records: record({
      waves: counter,
      maxDps: nonnegativeFinite,
      day: counter,
      daily: integer(0, 10),
      dailyDps: nonnegativeFinite,
    }),
    journal: indexed(enemies.length, () => counter),
    journalClaims: indexed(enemies.length, () => integer(0, 7)),
    settings: record({
      shake: bool,
      twin: bool,
      fps: bool,
      numbers: bool,
      gore: integer(0, 2),
      shakeStrength: integer(0, 100),
      music: integer(0, 100),
      sound: integer(0, 100),
      muted: bool,
      frameRate: (value, path) => {
        if (value !== 60 && value !== 120 && value !== 0) fail(path, 'ismeretlen képfrissítési mód')
      },
      renderScale: (value, path) => {
        if (value !== 1 && value !== 0.8 && value !== 0.6) fail(path, 'ismeretlen grafikai felbontás')
      },
    }),
  })

  // Check related values when both are actually present. Do not reject
  // missing legacy optional fields merely because their defaults differ.
  const unlocked = raw.unlocked ?? raw.unlockedLevel
  if (typeof raw.level === 'number' && typeof unlocked === 'number' && raw.level > unlocked)
    fail('level', 'a szint magasabb a feloldott szintnél')
  if (
    Array.isArray(raw.characters) &&
    typeof raw.hero === 'number' &&
    raw.hero !== 0 &&
    !raw.characters.includes(raw.hero)
  )
    fail('hero', 'fel nem oldott karakter')
  if (Array.isArray(raw.equipped)) {
    for (const [i, id] of raw.equipped.entries()) {
      if (typeof id !== 'number' || id === -1) continue
      if (slot(id) !== i) fail(`equipped[${i}]`, 'nem a megfelelő felszereléshely')
      if (Array.isArray(raw.bag) && !raw.bag.includes(id))
        fail(`equipped[${i}]`, 'a tárgy nincs a táskában')
    }
  }
  if (Array.isArray(raw.bag) && (Array.isArray(raw.quantities) || objectMap(raw.quantities))) {
    for (const [key, value] of Object.entries(raw.quantities)) {
      if (typeof value === 'number' && raw.bag.includes(Number(key)) !== value > 0)
        fail(`quantities[${key}]`, 'a darabszám és a táska nem egyezik')
    }
  }

  if (errors.size) {
    const details = [...errors].slice(0, 10).join('; ')
    const more = errors.size > 10 ? `; további ${errors.size - 10} eltérés` : ''
    throw Error('Érvénytelen v2 mentési mezők: ' + details + more + '.')
  }
}
