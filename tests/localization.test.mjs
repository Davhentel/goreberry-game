import { test } from 'node:test'
import assert from 'node:assert/strict'
import { skills100 } from '../src/data/skills100.ts'
import { weapons100 } from '../src/data/weapons100.ts'
import { enemies } from '../src/data/enemies.ts'

test('A magyar képességnevek nem változtatják meg az azonosítókat vagy a harci kulcsokat', () => {
  for (const [id, key, name] of [
    [27, 'boss', 'Főellenfél-Alázó'],
    [51, 'eyes', 'Célkövető Szemgolyók'],
    [64, 'nova', 'Tűznóva Gyűrű'],
    [70, 'pulse', 'Őrjöngő Szívverés'],
    [91, 'minigun', 'APOKALIPSZIS-GÉPÁGYÚ'],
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
