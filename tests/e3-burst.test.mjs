import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { SkillCombat } from '../src/engine/SkillCombat.ts'
import { SkillSystem } from '../src/engine/SkillSystem.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'
import { GameLoop } from '../src/engine/GameLoop.ts'
import { AnimationSystem } from '../src/graphics/AnimationSystem.ts'

registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context) } catch (error) {
      if (error.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('.')) throw error
      return next(specifier + '.ts', context)
    }
  },
})
const { itemData } = await import('../src/catalog.ts')
const { parseSave, stats } = await import('../src/store/gameStore.ts')
const dt = 1 / 60

// Maximize actual equipped attack speed, including +20 upgrades, best rate
// affix on every available item, and rapid passives. Remove dominated choices
// per slot before searching to avoid a 40-million-combination product.
function fastestHuba() {
  const save = parseSave(JSON.stringify({version: 1, gold: 500}))
  save.talents[4] = 5
  const options = [0, 1, 2, 3, 4].map(slot => {
    const candidates = itemData.filter(i => i.slot === slot).map(i => ({
      id: i.id, rate: (i.stats.rate ?? 0) * 2.1 + (i.rarity ? 1.5 * [1, 1.35, 1.85, 2.6, 4][i.rarity] : 0),
      rapid: i.passive.kind === 'rapid' ? i.passive.power * 2.1 : 0,
    }))
    return candidates.filter(i => !candidates.some(j => j.rate >= i.rate && j.rapid >= i.rapid && (j.rate > i.rate || j.rapid > i.rapid)))
      .filter((i, index, list) => list.findIndex(j => j.rate === i.rate && j.rapid === i.rapid) === index)
  })
  let best = -1
  let equipped = []
  function search(slot, gear, rate, rapid) {
    if (slot === 5) {
      const power = (1.5 + rate / 100) * (1 + rapid / 100)
      if (power > best) { best = power; equipped = gear }
      return
    }
    for (const i of options[slot]) search(slot + 1, [...gear, i.id], rate + i.rate, rapid + i.rapid)
  }
  search(0, [], 0, 0)
  save.equipped = equipped
  for (const id of equipped) {
    save.upgrades[id] = 20
    save.affixes[id] = [4, 0, 1, 2].slice(0, itemData[id].rarity)
  }
  return stats(save, 3)
}
function fixture() {
  const skills = new SkillSystem()
  for (const id of [2, 56, 70]) while (!skills.maxed(id)) skills.grant(id)
  const fastest = fastestHuba()
  const hero = { ...fastest, crit: 0 }
  const hud = { hp: 5, max: hero.hp }
  const pools = createPools()
  const player = { x: 200, y: 200 }
  const foe = { ...ailments(), slot: 0, id: 0, x: 700, y: 200, r: 18, hp: 5000, max: 5000 }
  const powers = new HeroPowers({ player, hero, pools, foes: [foe], wall: () => {}, announce: () => {}, damage: () => {} })
  const combat = new SkillCombat(skills, powers, hud)
  powers.resize(900, 400)
  combat.resize(900, 400)
  combat.startWave()
  const advance = (delta = dt) => {
    powers.advance(delta, hud.hp, hud.max)
    combat.advance(delta, false, true)
  }
  const pool = pools.PlayerProjectiles
  const collect = (source = 'burst') => {
    const have = pool.entries.slice(0, pool.count).filter(b => b.sourceKey === source)
      .map(b => Math.atan2(b.vy, b.vx))
    return have
  }
  const gearRate = 1 + (fastest.gear.effects.rapid ?? 0) / 100
  return {combat, powers, hud, foe, pool, collect, advance, gearRate}
}

test('Maximális támadási sebességű, 5 ÉP-s Hentes Huba minden sortüze három utólövést ad', () => {
  const {combat, powers, foe, pool, advance, collect, gearRate} = fixture()
  const motion = new AnimationSystem()
  let cooldown = 0
  let followups = 0
  const turns = new Map()
  let baseShots = 0
  for (let frame = 0; frame < 60 * 15; frame++) {
    cooldown -= dt
    motion.advance(dt)
    advance()
    const burstAngles = collect()
    followups += burstAngles.length
    for (const angle of burstAngles) {
      const key = angle.toFixed(5)
      turns.set(key, (turns.get(key) ?? 0) + 1)
    }
    // Actual Room animation/cooldown sequence, with full combo haste.
    const cycle = combat.cooldown / (1.15 * gearRate)
    assert.ok(cycle < 0.1, 'overlapping bursts must be exercised')
    const prep = Math.min(0.115, cycle * 0.31)
    if (!motion.preparing && cooldown <= prep && !motion.released) motion.begin('shoot', prep, Math.min(0.24, cycle - prep), 0)
    if (motion.released) {
      combat.fire(baseShots++ * 0.001, foe)
      cooldown = cycle
    }
    assert.ok(pool.count <= 600)
    pool.count = 0 // consumed/moved-out projectiles no longer occupy the pool
  }
  for (let i = 0; i < 16; i++) {
    advance()
    const angles = collect()
    followups += angles.length
    for (const angle of angles) {
      const key = angle.toFixed(5)
      turns.set(key, (turns.get(key) ?? 0) + 1)
    }
    pool.count = 0
  }
  assert.ok(baseShots > 100)
  assert.equal(powers.shots, baseShots)
  assert.equal(followups, 3 * baseShots)
  assert.equal(turns.size, baseShots)
  assert.ok([...turns.values()].every(count => count === 3), 'each volley retains its angle')
})

test('A szünet és a hitstop nem lépteti a sortűz óráját; a pool határán függő lövések befejezhetők', t => {
  const {combat, foe, pool, advance, collect} = fixture()
  let now = 0, frameId = 0, speed = 1
  const scheduled = new Map()
  t.mock.method(performance, 'now', () => now)
  const oldRaf = globalThis.requestAnimationFrame, oldCaf = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = fn => { scheduled.set(++frameId, fn); return frameId }
  globalThis.cancelAnimationFrame = id => scheduled.delete(id)
  t.after(() => {
    if (oldRaf === undefined) delete globalThis.requestAnimationFrame
    else globalThis.requestAnimationFrame = oldRaf
    if (oldCaf === undefined) delete globalThis.cancelAnimationFrame
    else globalThis.cancelAnimationFrame = oldCaf
  })
  const frame = ms => {
    now += ms
    const callbacks = [...scheduled.values()]
    scheduled.clear()
    callbacks.forEach(fn => fn(now))
  }
  const loop = new GameLoop(advance, () => {}, () => speed)
  loop.start()
  combat.fire(0.4, foe)
  speed = 0
  frame(17)
  frame(10000)
  assert.equal(collect().length, 0)
  speed = 1
  loop.wake()
  loop.hitStop(60)
  frame(17); frame(17); frame(17)
  assert.equal(collect().length, 0)
  // Hold a full pool for longer than all three deadlines.
  while (pool.take()) {}
  combat.fire(1.2, foe) // A rejected base volley must not schedule extra phantom shots.
  for (let i = 0; i < 25; i++) frame(17)
  assert.equal(pool.count, 600)
  assert.equal(collect().length, 0)
  pool.count = 0
  frame(17)
  assert.equal(collect().length, 3)
  for (let i = 0; i < 15; i++) frame(17)
  assert.equal(collect().length, 3)
  loop.stop()
})

test('A 0,45× lassított harc leggyakoribb lehetséges sortüze is belefér az előre lefoglalt ütemezőbe', () => {
  const {combat, foe, pool, advance, collect} = fixture()
  let followups = 0
  for (let i = 0; i < 80; i++) {
    advance(dt * 0.45)
    followups += collect().length
    pool.count = 0
    combat.fire(i * 0.01, foe)
  }
  for (let i = 0; i < 31; i++) {
    advance(dt * 0.45)
    followups += collect().length
    pool.count = 0
  }
  assert.equal(followups, 240)
})

test('Szoba- és hullámváltás, halál és újraéledés után nem marad függő sortűz', () => {
  const {combat, hud, foe, pool, advance, collect} = fixture()
  combat.fire(1, foe)
  combat.startWave()
  for (let i = 0; i < 20; i++) advance()
  assert.equal(collect().length, 0)
  combat.fire(1, foe)
  hud.hp = 0
  advance()
  hud.hp = 5
  for (let i = 0; i < 20; i++) advance()
  assert.equal(collect().length, 0)
  combat.fire(1, foe)
  combat.cancelBurst()
  pool.count = 0
  for (let i = 0; i < 20; i++) advance()
  assert.equal(pool.count, 0)
  combat.fire(1, foe)
  for (let i = 0; i < 20; i++) advance()
  assert.equal(collect().length, 3)
})
