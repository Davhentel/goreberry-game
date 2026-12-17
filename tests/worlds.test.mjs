import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { biomes, encounter, waveIds, daily } from '../src/data/biomes20.ts'
import { enemies, enemyAsset, behaviors } from '../src/data/enemies.ts'
import { Arena, traps } from '../src/engine/Arena.ts'
import { createFoe, EnemyAI, phaseAt } from '../src/engine/Enemies.ts'
import { SkillSystem } from '../src/engine/SkillSystem.ts'
import { RunStats } from '../src/engine/RunStats.ts'
import { createPools } from '../src/engine/ObjectPool.ts'

const noop = () => {}
test('Az 500 szint eléri a teljes ellenséglistát, a régi naplóban a főbossok azonosítója változatlan', () => {
  const seen = new Set()
  assert.equal(biomes.length, 20)
  for (let level = 1; level <= 500; level++) {
    const room = encounter(level)
    assert.equal(room.nightmare, level > 200 && level <= 350)
    assert.equal(room.hell, level > 350)
    assert.equal(room.ultimate, room.nightmare ? 0.04 : 0.02)
    assert.equal(room.biome.layouts.length, 10)
    assert.equal(room.mini, level % 10 === 5)
    assert.equal(room.elite, level % 10 === 9)
    assert.equal(room.boss, level % 10 === 0)
    assert.equal(room.phases, room.mini ? 2 : room.boss ? (level === 200 || level > 350 ? 3 : 2) : 1)
    assert.equal(room.bosses, room.mini && level > 350 ? 2 : 1)
    for (let wave = 1; wave <= room.waves; wave++) {
      const ids = waveIds(room, wave)
      for (const id of ids) {
        seen.add(id)
        const e = createFoe(id, 0, { x: 0, y: 0 }, room, wave, false)
        assert.ok(e.hp > 0)
        assert.equal(e.affix >= 0 && e.affix <= 2, room.nightmare)
        if (room.boss) assert.equal(id, 32 + room.world)
        if (room.mini) assert.equal(id, 84 + room.world)
      }
    }
  }
  assert.equal(seen.size, 104)
  assert.equal(new Set(enemies.map((e) => e.name)).size, 104)
  assert.equal(new Set(enemies.map((e) => e.ai)).size, Object.keys(behaviors).length)
  for (const id of seen) assert.ok(existsSync('public/assets/' + enemyAsset(id)))
  assert.ok(encounter(500).scale > encounter(350).scale * 8)
})
test('Mind a húsz csapda előre jelzi a tényleges találatot', () => {
  const arena = new Arena()
  assert.equal(new Set(traps).size, 20)
  for (let world = 0; world < 20; world++) {
    const room = encounter(10 * world + 1),
      p = { x: 480, y: 270 }
    arena.reset(room, 960, 540)
    arena.environment(room, p)
    const a = arena.hazards.entries[0]
    assert.equal(a.kind, traps[world])
    assert.ok(a.warn > 0)
    let hits = 0
    const hurt = () => hits++
    for (let i = 0; i < 30; i++) arena.advance(1 / 60, room, p, false, hurt, noop)
    assert.equal(hits, 0, a.kind)
    if (a.kind === 'ice' || a.kind === 'light') assert.ok(a.z > 0 && a.z < 240)
    for (let i = 0; i < 124; i++) arena.advance(1 / 60, room, p, false, hurt, noop)
    assert.ok(hits > 0, a.kind)
  }
})
test('Magas akadályok, láncrobbanás, hat másodperces savtócsa és kapcsoló minden alaprajzon', () => {
  const arena = new Arena()
  for (let n = 1; n <= 200; n++) {
    const room = encounter(n)
    arena.reset(room, 960, 540)
    const barrels = arena.props.filter((o) => o.kind === 'barrel'),
      column = arena.props.find((o) => o.kind === 'column')
    assert.ok(barrels.length >= 2 && barrels.length <= 4)
    assert.equal(arena.obstacle(column, 20), column)
    assert.equal(arena.obstacle(column, 100), undefined)
    let count = 0
    arena.break(barrels[0], () => count++)
    assert.equal(count, 2)
    arena.break(barrels[1], () => count++)
    assert.equal(count, 2)
    arena.break(
      arena.props.find((o) => o.kind === 'acid'),
      noop,
    )
    const puddle = arena.hazards.entries[2]
    assert.equal(puddle.kind, 'puddle')
    assert.equal(puddle.duration, 6)
    const plate = arena.props.find((o) => o.kind === 'switch')
    arena.advance(1 / 60, room, plate, false, noop, noop)
    assert.equal(arena.hazards.count, 8)
    assert.equal(plate.cooldown, 5)
  }
})
test('A 40 egyedi támadássor végigfut, az átalakulás után új lövedékkör indul', () => {
  const pools = createPools(),
    arena = new Arena(),
    ai = new EnemyAI(arena, pools.EnemyProjectiles)
  const patterns = new Set()
  for (const b of biomes) for (const seq of [b.miniPattern, b.bossPattern]) patterns.add(seq.join(','))
  assert.equal(patterns.size, 40)
  for (let i = 5; i <= 200; i += 5) {
    const room = encounter(i)
    arena.reset(room, 960, 540)
    const e = createFoe(waveIds(room, 1)[0], 0, { x: 400, y: 140 }, room, 1, false)
    const p = { x: 480, y: 270 }
    pools.EnemyProjectiles.count = 0
    for (let j = 0; j < 1200; j++) {
      ai.advance(e, p, room, 1 / 60, j / 60, 1, noop, noop)
      arena.advance(1 / 60, room, p, false, noop, noop)
    }
    assert.ok(e.turn >= (room.boss ? room.biome.bossPattern : room.biome.miniPattern).length)
    assert.equal(phaseAt(e, room), 1)
    if (room.boss || room.mini) {
      const n = pools.EnemyProjectiles.count
      e.hp = Math.floor(e.max * 0.48)
      ai.advance(e, p, room, 1 / 60, 21, 1, noop, noop)
      assert.equal(e.phase, 2)
      assert.equal(e.anim.state, 'phase_shift')
      assert.equal(pools.EnemyProjectiles.count, n)
      for (let f = 0; f < 22; f++) ai.advance(e, p, room, 1 / 60, 21 + f / 60, 1, noop, noop)
      assert.ok(pools.EnemyProjectiles.count > n)
      assert.equal(e.anim.state, 'attack')
      e.hp = 1
      assert.equal(phaseAt(e, room), room.phases)
    }
  }
})
test('A miniboss zsákmánya újrasorsolva is legalább Ritka, az alkuk tartják a ritkasági sávot', () => {
  const s = new SkillSystem(() => 0)
  assert.ok(s.begin(false, 1))
  assert.ok(s.choices.every((c) => c.tier >= 1))
  assert.ok(s.reroll(true, 5, 50, 0))
  assert.ok(s.choices.every((c) => c.tier >= 1))
  for (const min of [2, 3]) {
    while (s.offer(min, min + 1)) {
      const c = s.offer(min, min + 1)
      assert.ok(c.tier === min || c.tier === min + 1)
      s.grant(c.id)
    }
    assert.equal(s.offer(min, min + 1), undefined)
  }
})
test('A kombó bónusza három másodperc után lejár, a csúcssebzés gördülő másodpercet mér', () => {
  const s = new RunStats()
  for (let i = 1; i <= 50; i++) {
    s.kill()
    assert.equal(s.gold, i < 3 ? 1 : 1.2)
    assert.equal(s.haste, i < 3 ? 1 : 1.15)
    if ([3, 10, 25, 50].includes(i)) assert.ok(s.label.endsWith('!'))
  }
  s.hit(30)
  for (let n = 0; n < 59; n++) s.tick(1 / 60)
  s.hit(20)
  s.tick(1 / 60)
  s.hit(15)
  assert.equal(s.maxDps, 50)
  for (let n = 0; n < 120; n++) s.tick(1 / 60)
  assert.equal(s.combo, 0)
  assert.equal(s.gold, 1)
  assert.equal(s.best, 50)
})
test('A napi mutátor egész nap azonos, a végtelen mód minden tizedik hullám után világot vált', () => {
  const morning = daily(new Date(2026, 1, 1, 0, 1))
  assert.deepEqual(morning, daily(new Date(2026, 1, 1, 23, 59)))
  assert.notEqual(morning.day, daily(new Date(2026, 1, 2)).day)
  for (let n = 1; n <= 520; n++) {
    const a = encounter(n, 'endless')
    assert.equal(a.world, Math.floor((n - 1) / 10) % 20)
    assert.equal(a.mini || a.boss || a.hell || a.nightmare, false)
  }
})
