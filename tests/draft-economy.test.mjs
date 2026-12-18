import test from 'node:test'
import assert from 'node:assert/strict'
import { encounter } from '../src/data/biomes20.ts'
import { chances, goldPrice, SkillSystem } from '../src/engine/SkillSystem.ts'

test('A Mázlista Hulla minden szintje pontosan 100 pontra adódik, és javítja minden magasabb ritkaság esélyét', () => {
  const ordinary = [
    [44, 30, 16, 8, 2],
    [39, 32, 17, 9, 3],
    [37.75, 32.5, 17.25, 9.25, 3.25],
    [36.5, 33, 17.5, 9.5, 3.5],
    [35.25, 33.5, 17.75, 9.75, 3.75],
    [34, 34, 18, 10, 4],
  ]
  for (const nightmare of [false, true]) {
    for (const [level, normal] of ordinary.entries()) {
      const expected = [...normal]
      if (nightmare) {
        expected[0] -= normal[4]
        expected[4] *= 2
      }
      assert.equal(
        expected.reduce((a, b) => a + b),
        100,
      )
      assert.deepEqual(chances(level, nightmare), expected)
      const obtained = [0, 0, 0, 0, 0]
      for (let point = 0; point < 400; point++) {
        const skills = new SkillSystem(() => (point + 0.5) / 400)
        assert.ok(skills.begin(level, 0, nightmare))
        obtained[skills.choices[0].tier]++
        assert.equal(new Set(skills.choices.map(({ id }) => id)).size, 3)
      }
      assert.deepEqual(
        obtained.map((n) => n / 4),
        expected,
      )
    }
  }
  assert.deepEqual(chances(-1), ordinary[0])
  assert.deepEqual(chances(Number.NaN), ordinary[0])
  assert.deepEqual(chances(6), ordinary[5])
  assert.deepEqual(chances(true), ordinary[1])
})

test('A 191. pályán az első szoba újrasorsolása 100 Aranyfog; a fizetési határt azonos segéd számolja', () => {
  const { room } = encounter(191, 'campaign')
  assert.equal(room, 1)
  const price = goldPrice(room)
  assert.equal(price, 100)
  const skills = new SkillSystem(() => 0.65)
  assert.ok(skills.begin(5))
  assert.equal(skills.reroll(false, room, 90, price - 1), undefined)
  assert.equal(skills.rerolled, false)
  assert.deepEqual(skills.reroll(false, room, 90, price), { gold: 100, hp: 0 })
  assert.equal(skills.rerolled, true)
  assert.equal(skills.reroll(false, room, 90, price), undefined)
  assert.equal(goldPrice(encounter(200, 'daily').room), 1_000)
  assert.equal(goldPrice(0), 100)
  assert.equal(goldPrice(499), 49_900)
  assert.equal(goldPrice(5_000), 50_000)
  assert.equal(goldPrice(Number.POSITIVE_INFINITY), 100)
})
