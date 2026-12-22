import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heroes } from '../src/data/characters.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'
import { Phase5Combat } from '../src/engine/Phase5Combat.ts'
import { SkillCombat } from '../src/engine/SkillCombat.ts'
import { SkillSystem } from '../src/engine/SkillSystem.ts'
import { applySlow, applyStun } from '../src/engine/StatusEffects.ts'

// Use actual projectiles and both actual combat systems. The normal Room order
// applies loadout effects inside arena.damage; delaying that callback until
// immediately after impact exercises the reverse order too.
function fight(order, ability, curses) {
  const skills = new SkillSystem()
  assert.ok(skills.grant(ability))
  const hero = { ...heroes[3], attack: 100, crit: 0 }
  const hud = { hp: hero.hp, max: hero.hp }
  const player = { x: 100, y: 200 }
  const foes = [200, 320].map((x, slot) => ({
    ...ailments(), slot, id: slot, x, y: 200, r: 12, hp: 10000, max: 10000,
  }))
  const pools = createPools()
  const events = []
  const deferred = []
  const gear = new Phase5Combat(
    { curses, effects: {}, sets: [], journalBonus: [] },
    {
      player, foes, attack: () => hero.attack,
      damage: (e, amount, critical, source, kind) => {
        e.hp -= amount
        events.push({ source, kind, amount })
      },
      heal: () => {}, drawEffect: () => {}, sausage: () => false,
      bomb: () => {}, barrel: () => {},
    },
  )
  const powers = new HeroPowers({
    hero, player, foes, pools, wall: () => {}, announce: () => {},
    damage: (e, amount, critical, _source, _kind, direct) => {
      e.hp -= amount
      if (direct && order === 'skill-first') deferred.push(() => gear.onHit(e, amount, critical, true))
      else gear.onHit(e, amount, critical, direct)
    },
  })
  const combat = new SkillCombat(skills, powers, hud)
  combat.resize(600, 400)
  combat.startWave()
  const enemy = foes[0]
  function hit() {
    const index = pools.PlayerProjectiles.count
    combat.fire(0, enemy)
    assert.ok(pools.PlayerProjectiles.count > index)
    combat.impact(pools.PlayerProjectiles.entries[index], enemy)
    pools.PlayerProjectiles.count = 0
    for (const apply of deferred.splice(0)) apply()
  }
  return { enemy, hit, events, combat }
}

for (const order of ['gear-first', 'skill-first']) {
  test(`Fagy-Hullaház + Jégkocka-Lövedék Lv1: 45%, 0,55 mp és átoksebzés (${order})`, () => {
    const { enemy, events, hit } = fight(order, 11, [0, 0, 0, 0, 20])
    hit()
    assert.equal(enemy.slowFactor, 45)
    assert.equal(enemy.slow, 2)
    assert.equal(enemy.stun, 0)
    assert.equal(events.length, 0)
    enemy.slow = 0.3
    hit()
    assert.equal(enemy.slowFactor, 45)
    assert.equal(enemy.slow, 2)
    assert.equal(enemy.stun, 0.55)
    assert.deepEqual(events, [{ source: 'Fagy-Hullaház', kind: 'blast', amount: 20 }])
    // The existing shatter guard prevents a second proc during its stun.
    hit()
    assert.equal(enemy.stun, 0.55)
    assert.equal(events.length, 1)
  })

  test(`Elektro-Sokk + Rázó Lövedék: legalább 0,65 mp kábítás (${order})`, (t) => {
    t.mock.method(Math, 'random', () => 0)
    const { enemy, events, hit } = fight(order, 42, [0, 0, 20, 0, 0])
    hit()
    assert.equal(enemy.stun, 0.65)
    assert.ok(events.some((e) => e.source === 'Elektro-Sokk' && e.kind === 'shock'))
    enemy.stun = 1.5
    hit()
    assert.equal(enemy.stun, 1.5)
  })
}

test('A gyengébb vagy rövidebb állapothatás nem ronthat, a lejárt lassítás nem ragad be', () => {
  const enemy = ailments()
  applySlow(enemy, 45, 0.6)
  applySlow(enemy, 10, 2)
  applySlow(enemy, 25, 0.5)
  assert.equal(enemy.slowFactor, 45)
  assert.equal(enemy.slow, 2)
  applySlow(enemy, 60, 0.3)
  assert.equal(enemy.slowFactor, 60)
  assert.equal(enemy.slow, 2)
  applyStun(enemy, 0.65)
  applyStun(enemy, 0.5)
  assert.equal(enemy.stun, 0.65)
  enemy.slow = -0.01
  applySlow(enemy, 10, 2)
  assert.equal(enemy.slowFactor, 10)
  assert.equal(enemy.slow, 2)
})
