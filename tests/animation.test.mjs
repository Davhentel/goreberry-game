import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AnimationSystem,
  shadowFactor,
  advanceFragments,
  heroView,
  scatter,
} from '../src/graphics/AnimationSystem.ts'
import { heroes } from '../src/data/characters.ts'
import { encounter, waveIds } from '../src/data/biomes20.ts'
import { createPools } from '../src/engine/ObjectPool.ts'
import { EnemyAI, createFoe, phaseAt, phaseFloor } from '../src/engine/Enemies.ts'
import { Arena } from '../src/engine/Arena.ts'
const noop = () => {}
const dt = 1 / 60

test('A nyolc állapot, az egyetlen elsütési pillanat és a végleges halál', () => {
  const m = new AnimationSystem()
  assert.equal(m.state, 'idle')
  m.travel(5, 0, dt, 18)
  assert.equal(m.state, 'move')
  m.begin('shoot', 0.1, 0.2, 0)
  m.advance(0.05)
  assert.equal(m.state, 'windup')
  assert.equal(m.wind, 0.5)
  m.hit(0)
  assert.equal(m.state, 'hit')
  assert.equal(m.flash, 1)
  m.advance(0.05)
  assert.equal(m.released, true)
  assert.ok(m.knockX > 0)
  m.advance(0.1)
  assert.equal(m.state, 'attack')
  assert.equal(m.released, false)
  m.special()
  assert.equal(m.state, 'special')
  m.begin('shift', 0.38, 0.22, 0)
  m.hit(Math.PI)
  assert.equal(m.state, 'phase_shift')
  m.die(1)
  m.begin('fan', 0.1, 0.2, 0)
  m.advance(0.5)
  assert.equal(m.death, 0.5)
  m.advance(1)
  assert.equal(m.death, 1)
  assert.equal(m.state, 'dead')
  assert.equal(m.released, false)
})
test('Mind a kilenc hős lépése irányt vált, a lábak felváltva érnek földet', () => {
  for (const h of heroes) {
    const m = new AnimationSystem(),
      steps = []
    assert.equal(heroView(m, h.power, false, 0, 1), 0)
    for (let n = 0; n < 40; n++) {
      m.advance(dt)
      m.travel(3, 0, dt, 18)
      if (m.step) steps.push(m.step)
    }
    assert.deepEqual(steps, [1, -1, 1])
    assert.equal(heroView(m, h.power, false, -1, 0), 1)
    assert.equal(heroView(m, h.power, false, 0, -1), 2)
    assert.equal(heroView(m, h.power, false, 0, 1), 0)
    m.begin('shoot', 0.12, 0.24, 0)
    assert.equal(heroView(m, h.power, h.power === 'beast', 0, 1), 3)
    m.advance(0.03)
    m.cancel()
    m.advance(0.13)
    assert.equal(m.released, false)
    m.travel(0, 0, dt, 18)
    assert.equal(m.step, 0)
  }
})
function battle(level, id) {
  const room = encounter(level),
    arena = new Arena(),
    pools = createPools()
  arena.reset(room, 960, 540)
  const ai = new EnemyAI(arena, pools.EnemyProjectiles)
  const e = createFoe(id ?? waveIds(room, 1)[0], 0, { x: 480, y: 136 }, room, 1, false)
  const p = { x: 480, y: 337 }
  let hits = 0
  const tick = () => {
    arena.advance(dt, room, p, false, () => hits++, noop)
    ai.advance(e, p, room, dt, e.anim.time, 1, noop, noop)
  }
  e.shot = 0
  return { arena, e, p, tick, room, pools, hits: () => hits }
}
test('Az ugró előbb guggol, majd a rögzített célra érkezik, miközben az árnyéka zsugorodik', () => {
  const { tick, e, p } = battle(1, 1)
  tick()
  assert.equal(e.anim.gesture, 'leap')
  const dest = p.y
  p.y += 40
  for (let n = 0; n < 16; n++) tick()
  assert.equal(e.z, 0)
  assert.equal(e.anim.state, 'windup')
  for (let n = 0; n < 22; n++) tick()
  assert.ok(e.z > 125)
  assert.ok(shadowFactor(e.z) < shadowFactor(0))
  for (let n = 0; n < 21; n++) tick()
  assert.equal(e.z, 0)
  assert.equal(e.y, dest)
})
test('A levegőben elkábított ugró csak a földet éréskor sebez', () => {
  const { tick, e, hits } = battle(1, 1)
  for (let i = 0; i < 38; i++) tick()
  const z = e.z
  assert.ok(z > 120)
  e.anim.held = true
  for (let i = 0; i < 30; i++) tick()
  assert.equal(e.z, z)
  assert.equal(hits(), 0)
  e.anim.held = false
  for (let i = 0; i < 22; i++) tick()
  assert.equal(e.z, 0)
  assert.ok(hits() > 0)
})
test('Egy kerületnyi út pontosan egy fordulat a guruló ellenfélnél', () => {
  const { tick, e } = battle(1, 2)
  e.x = 240
  e.y = 337
  for (let n = 0; n < 90; n++) tick()
  assert.ok(e.anim.roll > Math.PI * 2)
  assert.ok(Math.abs((e.x - 240) / e.r - e.anim.roll) < 0.0001)
})
test('A kábítás együtt állítja meg a felhúzást és a veszélyzónát, a megszakítás törli a jelzést', () => {
  const { arena, e, tick, hits } = battle(1, 22)
  tick()
  assert.equal(e.anim.gesture, 'beam')
  const zone = arena.hazards.entries[0]
  e.anim.held = true
  for (let i = 0; i < 64; i++) tick()
  assert.equal(zone.age, 0)
  assert.equal(e.anim.wind, 0)
  e.anim.held = false
  for (let i = 0; i < 12; i++) tick()
  assert.ok(e.anim.wind > 0 && zone.age > 0)
  e.anim.cancel()
  tick()
  assert.equal(arena.hazards.count, 0)
  assert.equal(hits(), 0)
})
test('A fázishatárt nem ugorja át a túlsebzés, a kábítás nem akasztja meg az átalakulást', () => {
  for (const n of [5, 10, 200, 355, 500]) {
    const { tick, e, room, pools } = battle(n)
    const thresholds = room.phases === 3 ? [0.66, 0.33] : [0.5]
    for (const [index, ratio] of thresholds.entries()) {
      const cap = Math.floor(e.max * ratio)
      assert.equal(phaseFloor(e, room), cap)
      e.hp = cap + 1
      assert.equal(phaseAt(e, room), index + 1)
      e.hp = cap
      e.anim.held = true
      tick()
      assert.equal(e.anim.state, 'phase_shift')
      assert.equal(phaseFloor(e, room), cap)
      const count = pools.EnemyProjectiles.count
      for (let n = 0; n < 22; n++) tick()
      assert.equal(e.phase, index + 2)
      assert.ok(pools.EnemyProjectiles.count > count)
      assert.equal(pools.EnemyProjectiles.entries[count].phase, e.phase)
    }
    assert.equal(phaseFloor(e, room), 0)
  }
})
test('A darabkák tárhelye korlátos, a brutalitás kikapcsolása után nem marad csont vagy vér', () => {
  const pool = createPools().Fragments,
    p = { x: 10, y: 15 }
  scatter(pool, p, 'bone', 550, '')
  assert.equal(pool.count, 512)
  advanceFragments(pool, dt, 0, () => assert.fail('Vérmentes játékban folt maradt'))
  assert.equal(pool.count, 0)
  scatter(pool, p, 'dust', 3, '')
  scatter(pool, p, 'eye', 3, '')
  advanceFragments(pool, dt, 1, noop)
  assert.equal(pool.count, 3)
  scatter(pool, p, 'bone', 1, '')
  const q = pool.entries[3]
  q.z = 1
  q.vz = -20
  q.vx = 10
  let mark = 0
  for (let i = 0; i < 70; i++) advanceFragments(pool, dt, 2, () => mark++)
  assert.equal(mark, 1)
  assert.equal(pool.count, 0)
})
