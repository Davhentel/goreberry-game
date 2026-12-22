import { test } from 'node:test'
import assert from 'node:assert/strict'
import { skills100 } from '../src/data/skills100.ts'
import { weapons100 } from '../src/data/weapons100.ts'
import { enemies } from '../src/data/enemies.ts'
import { biomes, encounter } from '../src/data/biomes20.ts'
import { formatStatNumber, formatStatPercent, formatStatRate } from '../src/data/statFormat.ts'

test('A magyar képességnevek nem változtatják meg az azonosítókat vagy a harci kulcsokat', () => {
  for (const [id, key, name] of [
    [6, 'crit', 'Brutális Kritikus'],
    [27, 'boss', 'Főellenfél-Alázó'],
    [51, 'eyes', 'Célkövető Szemgolyók'],
    [64, 'nova', 'Tűznóva Gyűrű'],
    [68, 'execute', 'Kivégző-Nyaktiló'],
    [70, 'pulse', 'Őrjöngő Szívverés'],
    [91, 'minigun', 'APOKALIPSZIS-GÉPÁGYÚ'],
    [96, 'rain', 'ISTENI NYAKTILÓ-ESŐ'],
    [97, 'glitch', 'HIBA-VALÓSÁGTÖRÉS'],
    [100, 'finale', 'POLGÁRPUKKASZTÓ FINÁLÉ (VÉRNÓVA)'],
  ]) {
    const skill = skills100[id - 1]
    assert.deepEqual([skill.id, skill.key, skill.name], [id, key, name])
  }
})

test('A gépágyú és a géptehén magyar neve mellett a tárgy- és naplóazonosító is megmarad', () => {
  assert.deepEqual([weapons100[74].id, weapons100[74].name], [74, 'Cukor-Gépágyú'])
  assert.deepEqual([weapons100[77].id, weapons100[77].name], [77, 'Gép-Tehén Tőgylézer'])
  assert.equal(enemies[39].name, 'Gép-Tehén 3000')
  assert.equal(enemies[39].skin, 7)
})

test('A nyaktiló magyar nevet kap, a tárgy- és naplóazonosító változatlan', () => {
  assert.deepEqual([weapons100[79].id, weapons100[79].name, weapons100[79].soundFamily],
    [79, 'Nyaktiló-Körfűrész Vető', 'blade'])
  assert.deepEqual([weapons100[97].id, weapons100[97].name, weapons100[97].soundFamily],
    [97, 'IDŐ-NYAKTILÓ PUSKA', 'blade'])
  assert.equal(biomes[14].name, 'Nyaktiló Vidámpark')
  assert.equal(biomes[14].boss, 'Nyaktiló-Körhinta')
  assert.equal(enemies[46].name, 'Nyaktiló-Körhinta')
  assert.equal(enemies[46].skin, 14)
  assert.equal(encounter(150).title, 'Nyaktiló-Körhinta')
})

test('A megjelenített statisztika magyar tizedesvesszőt használ, legfeljebb egy tizedessel', () => {
  assert.equal(formatStatPercent(21.825), '21,8%')
  assert.equal(formatStatPercent(200.555), '200,6%')
  assert.equal(formatStatPercent(100), '100%')
  assert.equal(formatStatNumber(-2.51), '-2,5')
  assert.equal(formatStatRate(0.95), '0,95×')
  assert.equal(formatStatRate(1.33333), '1,33×')
})

test('A Mesterlövész-Átütés pontos szintenkénti sebzése és leírása megmarad', () => {
  const skill = skills100[86]
  assert.deepEqual([skill.id, skill.key, skill.name, skill.max], [87, 'sniper', 'Mesterlövész-Átütés', 3])
  assert.deepEqual([1, 2, 3].map((level) => skill.value(level)), [40, 80, 120])
  assert.equal(skill.describe(1), 'Az előre kilőtt lövedékek minden ellenfélen áthatolnak és +40%-ot sebeznek.')
  assert.equal(skill.describe(3), 'Az előre kilőtt lövedékek minden ellenfélen áthatolnak és +120%-ot sebeznek.')
})
