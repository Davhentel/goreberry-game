import test from 'node:test'
import assert from 'node:assert/strict'
import { SkillSystem } from '../src/engine/SkillSystem.ts'
import { SkillCombat } from '../src/engine/SkillCombat.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'
import { heroes } from '../src/data/characters.ts'

function fixture(...ids) {
  const skills = new SkillSystem()
  for (const id of ids) skills.grant(id)
  const sound = [], announcements = []
  const hero = { ...heroes[0], crit: 0 }
  const foes = [290, 330, 380, 420].map((x, slot) => ({
    ...ailments(), slot, id: slot, x, y: 200, r: 18, hp: 10000, max: 10000,
  }))
  const hud = { hp: 90, max: 90 }
  const powers = new HeroPowers({
    hero, player: { x: 200, y: 200 }, foes, pools: createPools(),
    wall: () => {}, damage: (e, n) => { e.hp -= n },
    sound: cue => sound.push(cue), announce: (title, cue) => announcements.push([title, cue]),
  })
  const combat = new SkillCombat(skills, powers, hud)
  combat.resize(700, 400)
  combat.startWave()
  const tick = n => { for (let i=0; i<n; i++) combat.advance(1/60, false, false) }
  return { combat, powers, foes, hud, sound, announcements, tick }
}
const count = (list, cue) => list.filter(x => x === cue).length

test('Nagy képességek indulási hangja, meteor/bomba csak becsapódáskor, nem a sebzési impulzusokra', () => {
  const f = fixture(59,60,82,83,93,97)
  f.tick(1)
  assert.deepEqual(f.sound.sort(), ['blackHole','timeFreeze','glitch','rainbow'].sort())
  f.tick(10)
  assert.equal(count(f.sound,'meteor'), 0)
  assert.equal(count(f.sound,'nuke'), 0)
  f.tick(12)
  assert.equal(count(f.sound,'meteor'), 1)
  f.tick(32)
  assert.equal(count(f.sound,'nuke'), 1)
  for (const cue of ['blackHole','timeFreeze','glitch','rainbow','meteor','nuke'])
    assert.equal(count(f.sound, cue), 1, cue)
  f.combat.startWave(); f.tick(10)
  assert.equal(count(f.sound,'rainbow'), 2)
})

test('Láncvillám több célpontot ér, de csak a kezdetén szól; célpont nélkül nincs lánchang', () => {
  const f = fixture(57)
  f.combat.onShotHit({ crit:false }, f.foes[0])
  assert.equal(count(f.sound,'lightning'), 1)
  assert.ok(f.foes[1].hp < 10000 && f.foes[2].hp < 10000)
  f.foes.slice(1).forEach(e => { e.hp=0 })
  f.combat.onShotHit({ crit:false }, f.foes[0])
  assert.equal(count(f.sound,'lightning'), 1)
})

test('Piroska napalmja és feltámadása saját, explicit hangkulcsot kap', () => {
  const f = fixture(80)
  f.powers.shots = 3
  f.powers.fire(0, 1, f.foes[0])
  assert.equal(f.announcements[0][1], 'explosion')
  f.hud.hp=0
  assert.ok(f.combat.revive())
  assert.deepEqual(f.announcements[1], ['Halhatatlan düh!', 'revive'])
  assert.equal(f.combat.revive(), false)
  assert.equal(f.announcements.length, 2)
})
