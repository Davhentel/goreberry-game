import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { weapons100 } from '../src/data/weapons100.ts'
import { armors100 } from '../src/data/armors100.ts'
import { sets6 } from '../src/data/sets6.ts'
import { talents12 } from '../src/data/talents12.ts'
import { biomes, encounter, waveIds } from '../src/data/biomes20.ts'
import { enemies, enemyAsset } from '../src/data/enemies.ts'
import { heroes, views } from '../src/data/characters.ts'
import { skills100 } from '../src/data/skills100.ts'
import { evolutions15 } from '../src/data/evolutions15.ts'
import { passiveNames, statNames } from '../src/data/equipmentTypes.ts'

const spec = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8')
const agents = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8')
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const files = (path) => existsSync(new URL('../public/assets/' + path, import.meta.url))
const unique = (values) => assert.equal(new Set(values).size, values.length)
const items = [...weapons100, ...armors100]
const gifts = [...skills100, ...evolutions15]

test('A dokumentáció megkülönbözteti a tárgykatalógust, az alap szobákat és az akadálysablonokat', () => {
  const ultimate = weapons100.filter((weapon) => weapon.rarity === 4).length
  const rooms = biomes.reduce((n, world) => n + world.layouts.length, 0)
  const templates = new Set(biomes.flatMap((world) => Array.from(world.layouts))).size
  assert.ok(spec.includes(`A ${weapons100.length} EGYEDI FEGYVER`))
  assert.ok(spec.includes(`Mind a ${ultimate} Ultimátum Fegyver Hozzáadása`))
  assert.ok(agents.includes(`${weapons100.length} fegyvernek`))
  assert.ok(readme.includes(`${weapons100.length} fegyvert és ${armors100.length} felszerelést`))
  assert.ok(spec.includes(`${rooms} ALAP SZOBA, ${templates} FIZIKAI SABLON`))
  assert.ok(agents.includes(`${rooms} alap szoba, ${templates} újrahasznált fizikai akadálysablon`))
  assert.ok(readme.includes(`${rooms} alap szobából`))
  for (const doc of [spec, agents, readme]) {
    assert.ok(doc.includes('15 Vérgyémánt'))
    assert.ok(doc.includes('verbogyo_save_guard') && doc.includes('verbogyo_save_quarantine'))
    assert.ok(doc.includes('verbogyo-save-write'))
  }
})

test('A teljes tárgyjegyzék azonosítói, ritkaságai, szettelemek és képek egyeznek', () => {
  assert.deepEqual([weapons100.length, armors100.length, sets6.length], [104, 100, 6])
  unique(items.map((item) => item.name))
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((tier) => weapons100.filter((item) => item.rarity === tier).length),
    [21, 26, 26, 20, 11],
  )
  assert.deepEqual(
    [1, 2, 3, 4].map((slot) => armors100.filter((item) => item.slot === slot).length),
    [25, 25, 25, 25],
  )
  for (const [id, item] of items.entries()) {
    assert.equal(item.id, id)
    assert.ok(spec.includes(item.name), item.name)
    const stats = Object.entries(item.stats)
    assert.ok(stats.length > 0 && stats.every(([key, n]) => key in statNames && n > 0))
    assert.ok(item.passive.kind in passiveNames && item.passive.power > 0)
    if (item.set !== undefined) assert.ok(sets6[item.set].pieces.includes(item.id))
  }
  unique(sets6.flatMap((set) => set.pieces))
  for (const [id, set] of sets6.entries()) {
    assert.deepEqual(
      set.pieces.map((piece) => items[piece].slot),
      [1, 2, 3, 4],
    )
    assert.ok(set.pieces.every((piece) => items[piece].set === id))
    assert.ok(spec.includes(set.name) && set.two && set.four)
  }
  const registry = readFileSync(new URL('../src/graphics/IconRegistry.tsx', import.meta.url), 'utf8')
  for (const [folder, count] of [
    ['weapons', 104],
    ['armors', 100],
  ]) {
    const table = new RegExp('const ' + folder + ' = \\[([^\\]]+)\\]').exec(registry)
    assert.ok(table, folder)
    const lookup = Array.from(table[1].matchAll(/\d+/g), (match) => Number(match[0]))
    const valid = lookup.filter(Boolean)
    assert.equal(valid.length, count)
    unique(valid)
    for (let id = 1; id <= count; id++) {
      const tile = lookup.indexOf(id)
      assert.ok(tile >= 0 && files(folder + '/' + (tile + 1) + '.png'), folder + ':' + id)
    }
  }
})

test('Mind a kilenc hős, száz képesség, tizenöt evolúció és tizenkét adottság hivatkozásai élnek', () => {
  assert.deepEqual(
    [heroes.length, skills100.length, evolutions15.length, talents12.length],
    [9, 100, 15, 12],
  )
  unique(heroes.map((hero) => hero.power))
  for (const [id, hero] of heroes.entries()) {
    assert.ok(spec.includes(hero.name))
    for (const view of views) assert.ok(files('characters/' + (id + 1) + '-' + view + '.png'))
  }
  unique(gifts.map((skill) => skill.key))
  for (const [id, skill] of gifts.entries()) {
    assert.equal(skill.id, id + 1)
    assert.ok(items[skill.icon], skill.name)
    assert.ok(spec.includes(skill.name), skill.name)
  }
  for (const evolution of evolutions15) {
    unique(evolution.parents)
    for (const parent of evolution.parents) assert.equal(skills100[parent - 1]?.id, parent)
  }
  unique(talents12.map((talent) => talent.name))
  for (const talent of talents12) {
    assert.ok(spec.includes(talent.name))
    assert.ok(talent.description && Number.isInteger(talent.max) && talent.max >= 1 && talent.cost > 0)
  }
})

test('Az 500 szint minden világa, pályája és naplóbejegyzése érvényes', () => {
  assert.equal(biomes.length, 20)
  unique(biomes.map((world) => world.name))
  unique(enemies.map((enemy) => enemy.name))
  const worldCounts = new Map()
  const seenEnemies = new Set()
  for (let level = 1; level <= 500; level++) {
    const room = encounter(level)
    worldCounts.set(room.world, (worldCounts.get(room.world) ?? 0) + 1)
    assert.equal(room.world, level === 500 ? 19 : Math.floor((level - 1) / 10) % 20)
    assert.equal(room.biome, biomes[room.world])
    assert.ok(Number.isInteger(room.layout) && room.layout >= 0 && room.layout < 10)
    for (let wave = 1; wave <= room.waves; wave++) {
      for (const id of waveIds(room, wave)) {
        const enemy = enemies[id]
        assert.ok(enemy, 'Hiányzó naplóbejegyzés: ' + id)
        assert.equal(enemy.rank, room.boss ? 'boss' : room.mini ? 'mini' : 'normal')
        if (room.boss) assert.equal(enemy.name, room.biome.boss)
        if (room.mini) assert.equal(enemy.name, room.biome.mini)
        seenEnemies.add(id)
      }
    }
  }
  assert.equal(worldCounts.size, 20)
  assert.equal(seenEnemies.size, enemies.length)
  for (const [world] of worldCounts) assert.ok(files('biomes/' + (world + 1) + '.png'))
  for (const id of seenEnemies) assert.ok(files(enemyAsset(id)), enemies[id].name)
})
