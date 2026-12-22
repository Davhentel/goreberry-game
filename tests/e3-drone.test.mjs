import test from 'node:test'
import assert from 'node:assert/strict'
import { SkillCombat } from '../src/engine/SkillCombat.ts'
import { SkillSystem, cards } from '../src/engine/SkillSystem.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'
import { Phase5Combat } from '../src/engine/Phase5Combat.ts'

test('A Plüss-drón saját forrásból sebez, de plüsspók módjára célt követ és robban', () => {
  const skills = new SkillSystem()
  skills.grant(110)
  const pools = createPools()
  const player = { x: 200, y: 200 }
  const hero = { hp: 100, attack: 100, rate: 1, speed: 100, crit: 0, critDamage: 200, power: 'napalm' }
  const foes = [330, 380].map((x, slot) => ({
    ...ailments(), slot, id: slot, x, y: 260, r: 12, hp: 10000, max: 10000,
  }))
  const hits = []
  const damage = (foe, n, crit, source) => { hits.push({ slot: foe.slot, n, source }); foe.hp -= n }
  const powers = new HeroPowers({ hero, player, foes, pools, damage, announce() {}, wall() {} })
  const combat = new SkillCombat(skills, powers, { hp: 100, max: 100 })
  combat.resize(800, 600)
  combat.startWave()
  combat.advance(1 / 60, false, false)
  assert.ok(pools.PlayerProjectiles.count > 0)
  const shot = pools.PlayerProjectiles.entries[0]
  assert.equal(shot.sourceKey, 'drones')
  assert.equal(shot.behavior, 'spider')
  shot.vx = 0
  shot.vy = -480
  combat.beforeMove(shot)
  assert.ok(shot.vx > 0, 'a lövedék térjen rá a célpontra')
  combat.impact(shot, foes[0])
  assert.equal(shot.ttl, 0)
  assert.deepEqual(hits.map(h => h.slot), [0, 0, 1])
  assert.ok(hits.every(h => h.source === 'drones'))
  assert.ok(hits.every(h => h.n > 0))
  assert.equal(pools.SkillEffects.entries[0].source, 'drones')
  pools.PlayerProjectiles.count = 0
  const reused = powers.launch(player, 0, 'normal')
  assert.equal(reused, shot)
  assert.equal(reused.sourceKey, '')
  assert.equal(reused.behavior, '')
})

test('A drón átnevezett forrása megőrzi a plüsspók felszerelés-szinergiáit és a 87. képesség balanszát', () => {
  const gear = new Phase5Combat({ effects: {}, sets: [0, 0, 2, 2], curses: [], journalBonus: [] }, {})
  assert.equal(gear.multiplier({ id: 0 }, false, 'drones'), gear.multiplier({ id: 0 }, false, 'spider'))
  const sniper = cards[86]
  assert.equal(sniper.id, 87)
  assert.equal(sniper.value(1), 40)
  assert.equal(sniper.value(3), 120)
  assert.equal(sniper.describe(1), 'Az előre kilőtt lövedékek minden ellenfélen áthatolnak és +40%-ot sebeznek.')
  assert.equal(sniper.describe(3), 'Az előre kilőtt lövedékek minden ellenfélen áthatolnak és +120%-ot sebeznek.')
})
