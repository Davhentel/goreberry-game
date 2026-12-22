import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena, traps, trapSoundFamilies } from '../src/engine/Arena.ts'
import { EnemyAI, createFoe } from '../src/engine/Enemies.ts'
import { encounter } from '../src/data/biomes20.ts'
import { createPools } from '../src/engine/ObjectPool.ts'

const dt = 1 / 60
const noop = () => {}
const patterns = ['fan', 'ring', 'beam', 'cleave', 'charge', 'leap', 'dig', 'pull', 'rain', 'burst']
function battle(pattern) {
  const events = []
  const arena = new Arena((cue, family, gain) => events.push({ cue, family, gain, tick: ticks }))
  const normal = pattern === 'dig' || pattern === 'burst'
  const original = encounter(normal ? 1 : 10)
  const room = { ...original, biome: { ...original.biome, bossPattern: [pattern] } }
  const pools = createPools()
  arena.reset(room, 960, 540)
  const p = { x: 480, y: 337 }
  const e = createFoe(normal ? pattern === 'dig' ? 7 : 2 : 32, 0,
    { x: 480, y: pattern === 'burst' ? 270 : 136 }, room, 1, false)
  const ai = new EnemyAI(arena, pools.EnemyProjectiles)
  let ticks = 0
  let detonations = 0
  const tick = () => {
    ticks++
    arena.advance(dt, room, p, false, noop, noop)
    if (e.hp > 0) ai.advance(e, p, room, dt, ticks * dt, 1, noop, () => {
      detonations++
      e.hp = 0
      e.anim.die(1)
    })
  }
  e.shot = 0
  tick()
  e.shot = 999
  return { arena, e, p, tick, events, pools, detonations: () => detonations }
}
const attackEvents = (events) => events.filter(e => e.cue === 'telegraph' || e.cue === 'activation')
test('E5 – minden ellenféltámadás valódi előkészítéshez és egyszeri aktiváláshoz kötődik', () => {
  for (const pattern of [...patterns, 'flood']) {
    const b = battle(pattern)
    const family = pattern === 'flood' ? 'rain' : pattern
    assert.deepEqual(attackEvents(b.events).map(e => [e.cue, e.family]), [['telegraph', family]], pattern)
    for (let i = 0; i < 17; i++) b.tick()
    assert.equal(attackEvents(b.events).length, 1, pattern)
    for (let i = 0; i < 90; i++) b.tick()
    assert.deepEqual(attackEvents(b.events).map(e => [e.cue, e.family]), [
      ['telegraph', family], ['activation', family],
    ], pattern)
    if (pattern === 'fan' || pattern === 'ring') assert.ok(b.pools.EnemyProjectiles.count > 1, pattern)
    if (pattern === 'burst') assert.equal(b.detonations(), 1)
  }
})
test('E5 – elhalasztott ugrás csak földet éréskor szól, a kábítás nem indít hangot', () => {
  const b = battle('leap')
  for (let i = 0; i < 34; i++) b.tick()
  assert.ok(b.e.z > 80)
  b.e.anim.held = true
  for (let i = 0; i < 100; i++) b.tick()
  assert.equal(attackEvents(b.events).length, 1)
  b.e.anim.held = false
  for (let i = 0; i < 30; i++) b.tick()
  assert.equal(b.e.z, 0)
  assert.equal(attackEvents(b.events).length, 2)
})
test('E5 – megszakított vagy meghalt támadó egyik támadáscsaládban sem aktivál', () => {
  for (const pattern of patterns) for (const dead of [false, true]) {
    const b = battle(pattern)
    b.e.anim.held = true
    for (let i = 0; i < 40; i++) b.tick()
    if (dead) {
      b.e.hp = 0
      b.e.anim.die(1)
    } else b.e.anim.cancel()
    b.e.anim.held = false
    for (let i = 0; i < 100; i++) b.tick()
    assert.equal(attackEvents(b.events).length, 1, pattern)
  }
})
test('E5 – mind a húsz környezeti csapda hat külön hangcsaládot használ', () => {
  assert.deepEqual(Object.keys(trapSoundFamilies).sort(), [...traps].sort())
  assert.equal(new Set(Object.values(trapSoundFamilies)).size, 6)
  for (let i = 0; i < 20; i++) {
    const events = []
    const arena = new Arena((cue, family, gain) => events.push([cue, family, gain]))
    const room = encounter(1 + i * 10)
    arena.reset(room, 960, 540)
    arena.clock = 999
    const p = { x: 480, y: 337 }
    arena.environment(room, p)
    assert.ok(events.some(e => e[0] === 'trapWarn' && e[1] === trapSoundFamilies[traps[i]]), traps[i])
    assert.equal(events.filter(e => e[0] === 'trapActivation').length, 0, traps[i])
    for (let t = 0; t < 115; t++) arena.advance(dt, room, p, false, noop, noop)
    assert.ok(events.some(e => e[0] === 'trapActivation' && e[1] === trapSoundFamilies[traps[i]]), traps[i])
    const count = events.length
    for (let t = 0; t < 250; t++) arena.advance(dt, room, p, false, noop, noop)
    assert.equal(events.length, count, traps[i])
  }
})
test('E5 – távolságcsillapítás, veszélyvonal, háromhangos zónakeret és üres pool kezelése', () => {
  const events = []
  const arena = new Arena((cue, family, gain) => events.push({ cue, gain }))
  const room = encounter(1), p = { x: 480, y: 270 }
  arena.reset(room, 960, 540)
  arena.add('acid', p, 20, .5, 1)
  arena.add('acid', { x: 680, y: 270 }, 20, .5, 1)
  arena.add('acid', { x: 900, y: 500 }, 20, .5, 1)
  arena.add('laser', {x: 30, y: 270}, 20, .5, 1, 0, 900)
  for (let i = 0; i < 135; i++) arena.add('acid', p, 20, .5, 1)
  assert.equal(arena.hazards.count, 128)
  const warnings = events.filter(e => e.cue === 'trapWarn')
  assert.equal(warnings.length, 3)
  assert.equal(warnings[0].gain, 1)
  assert.ok(warnings[1].gain < 0.6 && warnings[1].gain > 0)
  assert.equal(warnings[2].gain, 1)
  for (let i = 0; i < 40; i++) arena.advance(dt, room, p, false, noop, noop)
  assert.equal(events.filter(e => e.cue === 'trapActivation').length, 3)
})
test('E5 – a levegőbe emelkedett vagy föld alá bújt, majd megszakított ellenfél nem kap leszállási hangot', () => {
  for (const pattern of ['leap', 'dig']) {
    const b = battle(pattern)
    for (let i = 0; i < 32; i++) b.tick()
    assert.ok(Math.abs(b.e.z) > 30, pattern)
    assert.equal(attackEvents(b.events).length, 1)
    b.e.anim.cancel()
    for (let i = 0; i < 100; i++) b.tick()
    assert.equal(attackEvents(b.events).length, 1, pattern)
  }
})
test('E5 – megtelt lövedékpoolnál nincs hamis sortűzhang', () => {
  for (const pattern of ['fan', 'ring']) {
    const b = battle(pattern)
    while (b.pools.EnemyProjectiles.take()) {}
    for (let i = 0; i < 70; i++) b.tick()
    assert.deepEqual(attackEvents(b.events).map(e => e.cue), ['telegraph'])
  }
})
