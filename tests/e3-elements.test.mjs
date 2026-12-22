import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heroes } from '../src/data/characters.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'
import { Phase5Combat } from '../src/engine/Phase5Combat.ts'
import { SkillSystem } from '../src/engine/SkillSystem.ts'
import { SkillCombat } from '../src/engine/SkillCombat.ts'
import { RunStats } from '../src/engine/RunStats.ts'
import { distributeDamage, resolvedPartsAmount, totalDamageParts, weightDamageParts } from '../src/engine/ElementalDamage.ts'

function fixture(heroId, attack, sets = [], skillIds = []) {
  const hero = { ...heroes[heroId], attack, crit: 0 }
  const player = { x: 100, y: 200 }
  const foe = { ...ailments(), x: 200, y: 200, r: 12, id: 0, slot: 0, hp: 100000, max: 100000 }
  const foes = [foe]
  const pools = createPools()
  const hud = { hp: hero.hp, max: hero.hp }
  const hits = []
  const ledger = new RunStats()
  const gear = new Phase5Combat(
    { effects: {}, sets, curses: [], journalBonus: [] },
    { player, foes, attack: () => hero.attack, damage() {}, heal() {}, drawEffect() {},
      sausage() { return false }, bomb() {}, barrel() {} },
  )
  const powers = new HeroPowers({
    hero, player, foes, pools, announce() {}, wall() {},
    damage(e, amount, critical, source, kind, direct, parts) {
      if (e.hp <= 0) return
      const weighted = parts && weightDamageParts(parts, p => gear.multiplier(e, false, p.source, p.kind))
      const damage = Math.min(e.hp, combat.amplify(e, weighted ? resolvedPartsAmount(parts, weighted) : amount * gear.multiplier(e, false, source, kind)))
      e.hp -= damage
      hits.push({ damage, kind, direct, parts })
      if (weighted) distributeDamage(weighted, damage, (key, value) => ledger.hit(value, key))
      else ledger.hit(damage, source || hero.skill)
    },
  })
  const skills = new SkillSystem()
  for (const id of skillIds) skills.grant(id)
  const combat = new SkillCombat(skills, powers, hud)
  powers.resize(700, 400)
  combat.resize(700, 400)
  return { hero, powers, gear, combat, foe, pools, hud, hits, ledger }
}

function heroTicks(heroId, set) {
  const f = fixture(heroId, 400, set)
  if (heroId === 0) {
    for (let i = 0; i < 4; i++) f.powers.fire(0, 1, f.foe)
    const shot = f.pools.PlayerProjectiles.entries[3]
    assert.equal(shot.kind, 'muffin')
    f.powers.impact(shot, f.foe)
  }
  for (let i = 0; i < (heroId === 0 ? 120 : 720); i++) f.powers.advance(1 / 60, f.hud.hp, f.hud.max)
  return f.hits.filter(h => !h.direct)
}

test('Csabi toteme méreg, Piroska utóégése tűz: a megfelelő szettbónusz pontosan érvényesül', () => {
  const totem = heroTicks(2, [])
  const enhancedTotem = heroTicks(2, [0, 2])
  assert.ok(totem.length > 0 && enhancedTotem.length === totem.length)
  assert.ok(totem.every(h => h.kind === 'poison' && h.damage === 100))
  assert.ok(enhancedTotem.every(h => h.kind === 'poison' && h.damage === 135))
  const fire = heroTicks(0, [])
  const enhancedFire = heroTicks(0, [0, 0, 0, 2])
  assert.ok(fire.length > 0 && enhancedFire.length === fire.length)
  assert.ok(fire.every(h => h.kind === 'fire' && h.damage === 100))
  assert.ok(enhancedFire.every(h => h.kind === 'fire' && h.damage === 130))
})

test('Egy tűz/méreg/vérzés tick egyetlen sebzési tranzakció és három külön naplósor', () => {
  const simulate = (sets, fusion) => {
    const f = fixture(0, 100, sets, [10, 10, 12, 43, ...(fusion ? [85] : [])])
    Object.assign(f.foe, { burn: 2, poison: 3, bleeding: 3, damageTick: 0.5 })
    f.combat.advance(0.5, false, false)
    assert.equal(f.hits.length, 1)
    assert.deepEqual(f.hits[0].parts.map(p => [p.source, p.kind]), [
      ['spark', 'fire'], ['gas', 'poison'], ['bleed', 'bleed'],
    ])
    assert.equal(f.ledger.total, f.hits[0].damage)
    return Object.fromEntries(f.ledger.sources)
  }
  assert.deepEqual(simulate([], false), { spark: 30, gas: 20, bleed: 18 })
  assert.deepEqual(simulate([0, 2, 0, 2], false), { spark: 39, gas: 27, bleed: 18 })
  assert.deepEqual(simulate([], true), { spark: 39, gas: 26, bleed: 18 })
  assert.deepEqual(simulate([0, 2], true), { spark: 39, gas: 35, bleed: 18 })
})

test('Pajzselnyelés és túlüthető célpont: a források csak a ténylegesen elvesztett ÉP-t könyvelik', () => {
  const parts = [
    { source: 'spark', kind: 'fire', amount: 3.4 },
    { source: 'gas', kind: 'poison', amount: 3.4 },
    { source: 'bleed', kind: 'bleed', amount: 3.4 },
  ]
  const total = totalDamageParts(parts)
  assert.equal(Math.round(total), 10) // not 3 × 3
  assert.equal(resolvedPartsAmount(parts, parts), 10)
  // The baseline 10 must remain 10 before the general (e.g. first blood) amplifier:
  // 10 × 2.5 = 25, unlike the unrounded 10.2 × 2.5 = 25.5.
  assert.equal(Math.round(resolvedPartsAmount(parts, parts) * 2.5), 25)
  assert.equal(Math.round(total * 2.5), 26)
  const weighted = weightDamageParts(parts, () => 1.5)
  assert.ok(Math.abs(resolvedPartsAmount(parts, weighted) - 15) < 1e-10)
  for (const dealt of [0, 1, 2, 5, 10]) {
    const stats = new RunStats()
    distributeDamage(parts, dealt, (key, n) => stats.hit(n, key))
    assert.equal(stats.total, dealt)
    assert.ok([...stats.sources.values()].every(n => Number.isInteger(n) && n > 0))
    assert.equal([...stats.sources.values()].reduce((sum, n) => sum + n, 0), dealt)
  }
})
