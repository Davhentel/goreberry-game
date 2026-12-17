import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ailments } from '../src/engine/HeroPowers.ts'
import { Phase5Combat, lootTier } from '../src/engine/Phase5Combat.ts'

function arena(loadout = {}) {
  const events = { damage: [], healed: [], effects: [], food: [], bombs: [], barrels: [] }
  const foes = [100, 145, 700].map((x, id) => ({
    ...ailments(),
    x,
    y: 0,
    r: 12,
    id,
    slot: id,
    hp: 1000,
    max: 1000,
  }))
  const combat = new Phase5Combat(
    { effects: {}, sets: [], curses: [], journalBonus: [], ...loadout },
    {
      player: { x: 0, y: 0 },
      foes,
      attack: () => 100,
      damage: (e, amount, critical, source, kind) => {
        events.damage.push({ id: e.id, amount, critical, source, kind })
        e.hp -= amount
      },
      heal: (n) => events.healed.push(n),
      drawEffect: (_, name) => events.effects.push(name),
      sausage: (p) => Boolean(events.food.push(p)),
      bomb: (angle) => events.bombs.push(angle),
      barrel: (p) => events.barrels.push(p),
    },
  )
  return { combat, events, foes }
}

test('Csontpajzs: pontosan három lövedék szobánként, faj- és boss-szorzóval', () => {
  const { combat, foes } = arena({ sets: [0, 0, 0, 0, 0, 4], journalBonus: [0.02, 0.05, 0] })
  assert.deepEqual(
    Array.from({ length: 4 }, () => combat.block(foes[0])),
    [true, true, true, false],
  )
  combat.newRoom()
  assert.equal(combat.shields, 3)
  assert.equal(combat.shardMultiplier, 1.2)
  assert.equal(combat.multiplier(foes[1], true), 1.05 * 1.2)
  assert.equal(combat.multiplier(foes[0], false), 1.02)
  assert.equal(combat.multiplier(foes[2], true), 1.2)
  assert.equal(arena().combat.block(foes[0]), false)
})

test('Krematórium: minden nyolcadik ravasz, tűzcsapda-immunitás és területi bónusz', () => {
  const { combat, foes, events } = arena({ sets: [0, 0, 0, 4] })
  for (let i = 0; i < 17; i++) combat.fire(foes[0])
  assert.equal(events.barrels.length, 2)
  combat.newRoom()
  combat.fire(foes[0])
  assert.equal(events.barrels.length, 2)
  assert.equal(combat.fireproof('lava'), true)
  assert.equal(combat.fireproof('oven'), true)
  assert.equal(combat.fireproof('laser'), false)
  assert.equal(combat.multiplier(foes[0], false, 'Dinamit-Vérhordó', 'blast'), 1.3)
  assert.equal(combat.multiplier(foes[0], false, 'spark'), 1.3)
  assert.equal(combat.multiplier(foes[0], false, 'Egyszerű lövés'), 1)
})

test('Pestisdoktor: halálkor átviszi a mérget a távoli célpontra, de a robbanás helyi', () => {
  const { combat, foes, events } = arena({ sets: [0, 4], curses: [0, 0, 0, 20] })
  const [dead, near, far] = foes
  combat.onHit(dead, 100, false, true)
  combat.onHit(dead, 100, false, true)
  assert.equal(dead.loadoutStacks, 2)
  dead.hp = 0
  combat.onKill(dead)
  assert.equal(near.loadoutStacks, 2)
  assert.equal(far.loadoutStacks, 2)
  assert.deepEqual(
    events.damage.map((d) => d.id),
    [near.id],
  )
  combat.tickEnemy(far, 0.51)
  assert.equal(events.damage.at(-1).id, far.id)
  assert.equal(events.damage.at(-1).amount, 40)
  assert.equal(combat.multiplier(far, false, undefined, 'poison'), 1.35)
})

test('Az öt átok valódi státuszt, gyógyítást, láncot vagy jégtörést indít', () => {
  const { combat, foes, events } = arena({ curses: [15, 15, 100, 15, 50] })
  const [enemy, near] = foes
  combat.onHit(enemy, 80, false, true)
  assert.equal(events.healed[0], 12)
  assert.ok(enemy.loadoutBleed.time > 0 && enemy.loadoutBurn.time > 0 && enemy.loadoutPoison.time > 0)
  assert.equal(enemy.slowFactor, 75)
  assert.equal(enemy.stun, 0.65)
  assert.equal(events.damage[0].id, near.id)
  assert.equal(events.damage[0].kind, 'shock')
  enemy.stun = 0
  combat.onHit(enemy, 80, false, true)
  assert.equal(events.damage.at(-1).source, 'Fagy-Hullaház')
  combat.tickEnemy(enemy, 0.51)
  assert.ok(events.damage.some((d) => d.kind === 'bleed'))
  assert.ok(events.damage.some((d) => d.kind === 'burn'))
  assert.ok(events.damage.some((d) => d.kind === 'poison'))
})

test('Hentes, Bohóc és Plüss: a tényleges hatás és a rövid időzítők működnek', (t) => {
  t.mock.method(Math, 'random', () => 0)
  const { combat, foes, events } = arena({ sets: [4, 0, 4, 0, 4], effects: { rapid: 25, pierce: 2 } })
  combat.onHit(foes[0], 50, true, true)
  assert.equal(events.food.length, 1)
  assert.equal(foes[0].loadoutBleed.power, 18)
  assert.deepEqual(
    events.damage.map((d) => [d.id, d.amount]),
    [
      [0, 400],
      [1, 400],
    ],
  )
  combat.onHit(foes[0], 50, false, true)
  assert.equal(events.damage.length, 2)
  combat.collectSausage(8)
  assert.equal(combat.movement, 1.3)
  combat.dodge(0)
  combat.dodge(0)
  assert.equal(events.bombs.length, 3)
  combat.tick(5.1)
  assert.equal(combat.movement, 1)
  combat.dodge(0)
  assert.equal(events.bombs.length, 6)
  assert.equal(combat.penetration(), 2)
  assert.equal(combat.fireRate, 1.25)
})

test('A Mázlista Hulla a felszerelésritkaságot emeli, a rémálom duplázza az Ultimátum-sávot', () => {
  assert.equal(lootTier(0, 0.02, 'normal', 0.029), 3)
  assert.equal(lootTier(0, 0.04, 'normal', 0.029), 4)
  assert.equal(lootTier(5, 0.02, 'normal', 0.029), 4)
  assert.equal(lootTier(0, 0.02, 'normal', 0.99), -1)
})
