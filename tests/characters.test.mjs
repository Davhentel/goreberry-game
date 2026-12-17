import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heroes } from '../src/data/characters.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'

function arena(id, xs = [200, 300, 500]) {
  const hero = { ...heroes[id], crit: 0 }
  const targets = xs.map((x, slot) => ({
    x,
    y: 200,
    r: 12,
    hp: 1000,
    slot,
    id: slot,
    flash: 0,
    ...ailments(),
  }))
  const pools = createPools()
  const walls = []
  const powers = new HeroPowers({
    hero,
    player: { x: 100, y: 200 },
    foes: targets,
    pools,
    damage: (e, damage) => {
      if (e.hp <= 0) return
      e.hp -= damage
      if (e.hp <= 0) powers.death(e)
    },
    announce: () => {},
    wall: (e) => walls.push(e),
  })
  powers.resize(600, 400)
  const shots = pools.PlayerProjectiles
  function shoot() {
    const start = shots.count
    powers.fire(0, 1, targets[0])
    return shots.entries.slice(start, shots.count)
  }
  function advance(frames, hp = hero.hp) {
    for (let i = 0; i < frames; i++) powers.advance(1 / 60, hp, hero.hp)
  }
  return { hero, powers, targets, pools, walls, shoot, advance }
}

test('Piroska negyedik lövése területen sebez és tovább éget', () => {
  const {
    powers,
    targets: [a, b, c],
    shoot,
    advance,
  } = arena(0)
  for (let i = 0; i < 3; i++) assert.equal(shoot()[0].kind, 'normal')
  const [muffin] = shoot()
  assert.equal(muffin.kind, 'muffin')
  powers.impact(muffin, a)
  assert.equal(a.hp, 972)
  assert.equal(b.hp, a.hp)
  advance(30)
  assert.equal(b.hp, 965)
  advance(120)
  assert.equal(b.stacks, 0)
  assert.equal(c.hp, 1000)
})

test('Béla öt találat után lök a falnak, az elhibázott lövés nem számít', () => {
  const {
    powers,
    targets: [a],
    walls,
    shoot,
    advance,
  } = arena(1, [560])
  shoot()
  for (let i = 0; i < 4; i++) powers.impact(shoot()[0], a)
  assert.equal(a.knockX, 0)
  powers.impact(shoot()[0], a)
  assert.ok(a.knockX > 0)
  const hp = a.hp
  advance(60)
  assert.deepEqual(walls, [a])
  assert.equal(a.x, 588)
  assert.ok(a.hp < hp)
})

test('Csabi toteme nyolc másodpercenként mérgez és a körön belül lassít', () => {
  const {
    powers,
    targets: [a, b, c],
    advance,
  } = arena(2)
  advance(479)
  assert.equal(powers.slowed(a), false)
  advance(1)
  assert.equal(powers.slowed(b), true)
  assert.equal(powers.slowed(c), false)
  assert.equal(powers.info, '8 mp')
  advance(300)
  assert.ok(a.hp < 1000 && b.hp < 1000)
  assert.equal(c.hp, 1000)
  assert.equal(powers.slowed(a), false)
  advance(180)
  assert.equal(powers.slowed(a), true)
})

test('Huba vérszomja 80%-nál megáll, a forgószél csak közelről sebez', () => {
  const {
    powers,
    targets: [a, b],
    shoot,
    advance,
  } = arena(3)
  assert.equal(shoot()[0].damage, 30)
  advance(239, 1)
  assert.equal(powers.pace, 1.8)
  assert.equal(shoot()[0].damage, 54)
  assert.equal(a.hp, 1000)
  advance(1, 1)
  assert.ok(powers.whirlwind > 0 && a.hp < 1000)
  assert.equal(b.hp, 1000)
  advance(90)
  assert.equal(powers.whirlwind, 0)
  assert.equal(powers.pace, 1)
})

test('Kíra sikeres kitérés után egy támadásra 300%-os kritikus vérzést kap', (t) => {
  const {
    powers,
    targets: [a],
    shoot,
    advance,
  } = arena(4)
  const random = t.mock.method(Math, 'random', () => 0.2)
  assert.equal(powers.dodge(false), false)
  random.mock.mockImplementation(() => 0.199)
  assert.equal(powers.dodge(false), true)
  const [dagger] = shoot()
  assert.equal(dagger.crit, true)
  assert.equal(dagger.damage, 78)
  powers.impact(dagger, a)
  advance(30)
  assert.ok(a.hp < 922)
  assert.equal(shoot()[0].damage, 26)
  assert.equal(powers.dodge(true), true)
  assert.equal(shoot()[0].damage, 78)
})

test('Tibi két csontnyila egyenként két különböző ellenfelet találhat el', () => {
  const {
    powers,
    targets: [a, b],
    shoot,
  } = arena(5)
  assert.equal(shoot().length, 1)
  assert.equal(shoot().length, 1)
  const arrows = shoot()
  assert.equal(arrows.length, 2)
  for (const arrow of arrows) {
    powers.impact(arrow, a)
    powers.impact(arrow, a)
    assert.ok(arrow.ttl > 0)
    powers.impact(arrow, b)
    assert.equal(arrow.ttl, 0)
  }
  assert.equal(a.hp, 950)
  assert.equal(b.hp, 950)
})

test('Nóri hullarobbantása sebez, a három idézett nyúl üldözi a túlélőt', () => {
  const { powers, targets, shoot, advance } = arena(6, [100, 160, 230, 340, 520])
  for (const victim of targets.slice(0, 4)) {
    victim.hp = 1
    powers.impact(shoot()[0], victim)
    assert.ok(targets[1].hp < 1000)
  }
  assert.equal(powers.bunnyCount, 3)
  assert.equal(targets[4].hp, 1000)
  advance(120)
  assert.ok(targets[4].hp < 1000)
})

test('Vilmos tíz másodperc után pontosan négy másodpercre változik át', () => {
  const {
    powers,
    targets: [close, mid, far],
    advance,
  } = arena(7)
  advance(599)
  assert.equal(powers.size, 1)
  const armor = powers.armor
  advance(1)
  assert.equal(powers.size, 1.4)
  assert.equal(powers.armor, armor * 1.5)
  assert.ok(close.hp < mid.hp && mid.hp < far.hp)
  const hp = close.hp
  advance(239)
  assert.ok(close.hp < hp && powers.beast > 0)
  advance(1)
  assert.equal(powers.size, 1)
  assert.equal(powers.armor, armor)
  advance(360)
  assert.equal(powers.beast, 4)
})

test('Pál halmozott pestise savrobbanással terjed, a százlábú átsuhan az ellenfeleken', () => {
  const {
    powers,
    targets: [a, b, c],
    shoot,
    pools,
    advance,
  } = arena(8)
  a.hp = 46
  powers.impact(shoot()[0], a)
  powers.impact(shoot()[0], a)
  assert.equal(a.hp, 0)
  assert.equal(b.stacks, 2)
  assert.equal(c.stacks, 0)
  const hp = b.hp
  advance(30)
  assert.ok(b.hp < hp && hp < 1000)
  const bug = pools.PlayerProjectiles.entries[2]
  assert.equal(bug.kind, 'centipede')
  powers.impact(bug, b)
  powers.impact(bug, c)
  powers.impact(bug, c)
  assert.equal(c.hp, 977)
  assert.ok(bug.ttl > 0)
})
