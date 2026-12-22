import { test } from 'node:test'
import assert from 'node:assert/strict'
import { skillEmblems, talentEmblems } from '../src/graphics/emblemData.ts'
import { skills100 } from '../src/data/skills100.ts'
import { talents12 } from '../src/data/talents12.ts'
import { enemyVariant, miniCrestFrame } from '../src/graphics/enemyVariants.ts'
import { enemies } from '../src/data/enemies.ts'

test('A 13 félrevezető képességikon saját, változatlan kártya-ID-re kötött emblémát kapott', () => {
  const ids = [1,3,8,15,16,61,68,70,83,95,96,99,100]
  assert.deepEqual(Object.keys(skillEmblems).map(Number), ids)
  assert.ok(ids.every(id => skills100[id-1].id === id && !!skillEmblems[id]))
  assert.equal(new Set(Object.values(skillEmblems).map(art => art[2] + '|' + art[3])).size, 13)
  assert.equal(talentEmblems.length, talents12.length)
  assert.equal(new Set(talentEmblems.map(art=>art[2]+'|'+art[3])).size, 12)
  for(const [light, shade, outer, inner] of [...Object.values(skillEmblems), ...talentEmblems]) {
    assert.match(light, /^#[0-9a-f]{6}$/i)
    assert.match(shade, /^#[0-9a-f]{6}$/i)
    assert.match(outer, /^M/)
    assert.match(inner, /^M/)
  }
})
test('Mind a 20 kisfőellenfélnek külön jelvénye van, a többi napló-ID és paletta változatlan', () => {
  assert.equal(enemies.length,104)
  assert.match(miniCrestFrame,/^M13/)
  const minis = enemies.slice(84).map((enemy, i) => ({enemy,variant:enemyVariant(i+84)}))
  assert.equal(new Set(minis.map(({variant})=>variant.crest)).size,20)
  assert.equal(new Set(minis.map(({variant})=>variant.badge)).size,20)
  assert.ok(minis.every(({enemy,variant})=>enemy.rank==='mini'&&variant.crest?.startsWith('M')))
  for(let id=0;id<84;id++) assert.equal(enemyVariant(id)?.crest,undefined)
})
