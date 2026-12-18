import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { biomes, encounter, waveIds, worldIndex } from '../src/data/biomes20.ts'
import { enemies, enemyAsset } from '../src/data/enemies.ts'
import { createFoe, phaseAt } from '../src/engine/Enemies.ts'

test('Az 500. kampányszint Süti-Sátán valódi háromfázisú fináléja', () => {
  const room = encounter(500)
  assert.equal(worldIndex(500), 19)
  assert.equal(room.room, 10)
  assert.equal(room.biome.name, 'Süti-Sátán Trónterme')
  assert.equal(room.title, 'SÜTI-SÁTÁN')
  assert.equal(room.boss, true)
  assert.equal(room.phases, 3)
  assert.deepEqual(waveIds(room, 1), [51])
  assert.equal(enemies[51].name, room.title)
  assert.equal(enemyAsset(51), 'bosses/20.png')
  assert.ok(existsSync('public/assets/' + enemyAsset(51)))

  const foe = createFoe(51, 0, { x: 0, y: 0 }, room, 1, false)
  assert.equal(phaseAt(foe, room), 1)
  foe.hp = Math.floor(foe.max * 0.66)
  assert.equal(phaseAt(foe, room), 2)
  foe.hp = Math.floor(foe.max * 0.33)
  assert.equal(phaseAt(foe, room), 3)
})

test('A finálé nem változtatja meg a szomszédos szinteket, módokat vagy korábbi bossazonosítókat', () => {
  for (const [level, world, phases, bossId] of [
    [100, 9, 2, 41],
    [200, 19, 3, 51],
    [400, 19, 3, 51],
    [490, 8, 3, 40],
    [499, 9, 1, null],
    [501, 10, 1, null],
  ]) {
    const room = encounter(level)
    assert.equal(room.biome, biomes[world])
    assert.equal(room.phases, phases)
    assert.equal(room.boss, bossId !== null)
    if (bossId !== null) assert.deepEqual(waveIds(room, 1), [bossId])
  }

  const daily = encounter(500, 'daily')
  assert.equal(daily.world, 9)
  assert.equal(daily.title, 'Banyaszörny Berta')
  assert.deepEqual(waveIds(daily, 1), [41])
  const endless = encounter(500, 'endless')
  assert.equal(endless.world, 9)
  assert.equal(endless.boss, false)
  assert.equal(endless.phases, 1)
})
