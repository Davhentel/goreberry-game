import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cards, SkillSystem } from '../src/engine/SkillSystem.ts'
import { evolutions15 } from '../src/data/evolutions15.ts'
import { heroes } from '../src/data/characters.ts'
import { SkillCombat } from '../src/engine/SkillCombat.ts'
import { HeroPowers, ailments } from '../src/engine/HeroPowers.ts'
import { createPools } from '../src/engine/ObjectPool.ts'

test('A 100 név, a szinthatárok és a 15 evolúciós pár egyezik a specifikációval', () => {
  const chapter = readFileSync(new URL('../SPEC.md', import.meta.url), 'utf8').split('# 8. ')[1]
  const skills = new SkillSystem()
  assert.equal(cards.length, 115)
  assert.equal(new Set(cards.map((c) => c.key)).size, 115)
  for (const [i, c] of cards.entries()) {
    assert.equal(c.id, i + 1)
    if ('parents' in c) {
      const pair = c.parents.map((id) => cards[id - 1].name).join(' + ')
      assert.ok(chapter.includes(pair + ' → **' + c.name + '**'), pair)
    } else {
      assert.ok(chapter.includes(c.id + '. ' + c.name), c.name)
      const tier = i < 30 ? 0 : i < 55 ? 1 : i < 75 ? 2 : i < 90 ? 3 : 4
      assert.equal(c.tier, tier)
      assert.equal(c.max, [5, 5, 3, 3, 2][tier])
    }
    for (let level = 1; level <= c.max; level++) {
      assert.ok(skills.grant(c.id))
      assert.equal(skills.power[c.key], c.value(level))
      assert.ok(c.describe(level).length > 10 && !c.describe(level).includes('#'))
      if (level > 1) assert.notEqual(c.describe(level), c.describe(level - 1))
    }
    assert.equal(skills.grant(c.id), false)
    assert.equal(skills.level(c.id), c.max)
  }
  assert.equal(skills.begin(false), false)
  assert.equal(skills.grant(0), false)
  assert.equal(skills.grant(116), false)
})

test('A száz egyforma széles sávban pontos az eloszlás mindkét talentállapotban', () => {
  for (const lucky of [false, true]) {
    const count = [0, 0, 0, 0, 0]
    for (let i = 0; i < 100; i++) {
      const skills = new SkillSystem(() => (i + 0.5) / 100)
      skills.begin(lucky)
      count[skills.choices[0].tier]++
      assert.equal(new Set(skills.choices).size, 3)
    }
    assert.deepEqual(count, lucky ? [39, 32, 17, 9, 3] : [44, 30, 16, 8, 2])
  }
})

test('Mind a 15 evolúció csak a két maximális szint után garantált, és újrasorsoláskor is megmarad', () => {
  for (const evo of evolutions15) {
    const skills = new SkillSystem()
    for (const id of evo.parents) {
      while (!skills.maxed(id)) {
        assert.equal(skills.ready.length, 0)
        skills.grant(id)
      }
    }
    skills.begin(false)
    assert.equal(skills.choices[0], evo)
    assert.ok(skills.choices.every((c) => !evo.parents.includes(c.id)))
    const old = skills.choices
    assert.deepEqual(skills.reroll(false, 7, 90, 700), { hp: 0, gold: 700 })
    assert.equal(skills.choices[0], evo)
    assert.ok(skills.choices.slice(1).every((c) => !old.includes(c)))
    assert.equal(skills.reroll(true, 7, 90, 0), undefined)
    assert.equal(skills.choose(evo.id), true)
    assert.equal(skills.choose(evo.id), false)
    skills.begin(true)
    assert.equal(
      skills.choices.some((c) => c === evo),
      false,
    )
  }
})

test('A sikertelen fizetés nem fogyasztja el az egyetlen újrasorsolást', () => {
  const skills = new SkillSystem()
  skills.begin(false)
  const initial = skills.choices
  assert.equal(skills.reroll(false, 500, 78, 49999), undefined)
  assert.equal(skills.reroll(true, 500, 1, 0), undefined)
  assert.equal(skills.choices, initial)
  assert.deepEqual(skills.reroll(true, 500, 78, 0), { hp: 12, gold: 0 })
  assert.equal(skills.reroll(false, 500, 66, 100000), undefined)
  assert.equal(skills.choose(initial[0].id), false)
  assert.ok(skills.choose(skills.choices[0].id))
  skills.begin(false)
  assert.ok(skills.canReroll)
})

function fight(...ids) {
  const skills = new SkillSystem()
  for (const id of ids) skills.grant(id)
  const hero = { ...heroes[0], crit: 0 }
  const player = { x: 200, y: 200 }
  const hud = { hp: 90, max: 90 }
  const foes = [290, 340, 425, 570].map((x, slot) => ({
    ...ailments(),
    slot,
    id: slot,
    x,
    y: 200,
    r: 18,
    hp: 5000,
    max: 5000,
    flash: 0,
  }))
  const pools = createPools()
  const powers = new HeroPowers({
    player,
    hero,
    foes,
    pools,
    wall: () => {},
    announce: () => {},
    damage: (e, n) => {
      if (e.hp <= 0) return
      e.hp -= m.amplify(e, n)
      if (e.hp <= 0) m.death(e)
    },
  })
  const m = new SkillCombat(skills, powers, hud)
  powers.resize(700, 400)
  m.resize(700, 400)
  m.startWave()
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) m.advance(1 / 60, true, true)
  }
  const shoot = () => {
    const start = pools.PlayerProjectiles.count
    m.fire(0, foes[0])
    return pools.PlayerProjectiles.entries.slice(start, pools.PlayerProjectiles.count)
  }
  const sources = () =>
    [pools.PlayerProjectiles, pools.SkillEffects, pools.Satellites].flatMap((pool) =>
      pool.entries.slice(0, pool.count).map((x) => x.sourceKey ?? x.source),
    )
  return { m, pools, hud, foes, hero, tick, shoot, sources, player }
}

test('A szintbónuszok újraszámolása nem halmozza újra a korábbi jutalmakat', () => {
  const {
    m,
    hero,
    hud,
    tick,
    foes: [a],
  } = fight(1, 1, 2, 3, 4, 5, 6, 7, 8, 15, 16, 17, 19, 20, 22, 23, 25, 26, 27, 30)
  m.sync()
  assert.equal(hero.attack, 28 + 20 + 20)
  assert.equal(hero.rate, 1.1 * 1.12)
  assert.equal(hud.max, 120)
  assert.equal(hud.hp, 120)
  assert.ok(Math.abs(hero.speed - 110) < 1e-8)
  assert.equal(hero.crit, 5)
  assert.equal(hero.critDamage, 220)
  assert.equal(m.size, 0.92)
  assert.equal(m.lootMultiplier, 1.1)
  assert.equal(m.amplify(a, 100), 140)
  a.hp = 2000
  a.id = 32
  a.fragile = 3
  tick()
  assert.equal(m.amplify(a, 100), 136)
  hud.hp = 1
  m.death(a)
  assert.equal(hud.hp, 2)
})

test('Az előre, oldalra, átlósan és hátra lőtt nyaláb, az áthatolás és mindkét pattogás összeadódik', () => {
  const {
    m,
    shoot,
    foes: [a, b],
  } = fight(9, 18, 24, 31, 32, 33, 34, 35, 36, 37)
  const shots = shoot()
  assert.equal(shots.length, 7)
  assert.ok(shots.some((b) => b.vx < 0))
  const [arrow] = shots
  assert.ok(arrow.radius > 7 && Math.hypot(arrow.vx, arrow.vy) > 580)
  arrow.x = a.x
  m.impact(arrow, a)
  assert.equal(arrow.pierce, 0)
  assert.equal(arrow.ricochets, 0)
  const hp = a.hp
  m.impact(arrow, a)
  assert.equal(a.hp, hp)
  arrow.x = 703
  m.wall(arrow)
  assert.equal(arrow.walls, 0)
  assert.ok(arrow.vx < 0)
  m.impact(arrow, b)
  assert.equal(arrow.ttl, 0)
  for (let i = 0; i < 4; i++) shoot()
  assert.ok(shoot()[0].damage > shots[0].damage)
})

test('Égés, lassítás, méreg, vérzés, kábítás, átok és láncvillám ugyanazon a találaton', (t) => {
  t.mock.method(Math, 'random', () => 0)
  const {
    m,
    shoot,
    foes: [a, b, c],
    tick,
    sources,
  } = fight(10, 11, 12, 13, 14, 19, 28, 42, 43, 45, 52, 57, 63, 71, 79, 84, 85)
  const [arrow] = shoot()
  arrow.crit = true
  m.impact(arrow, a)
  assert.ok(
    a.knockX > 0 &&
      a.burn > 0 &&
      a.slow > 0 &&
      a.poison > 0 &&
      a.stun > 0 &&
      a.bleeding > 0 &&
      a.fragile > 0 &&
      a.curse > 0,
  )
  assert.ok(b.hp < c.hp && c.hp < c.max)
  const hp = a.hp
  tick(1)
  const fired = sources()
  tick(30)
  assert.ok(a.hp < hp)
  for (const key of [
    'static',
    'splash',
    'shock',
    'critBurst',
    'lightning',
    'shatter',
    'prism',
    'lord',
    'curse',
  ])
    assert.ok(fired.includes(key), key)
})

test('A védőburok, időlassítás, kitérés, életelszívás és feltámadások korlátozottak', () => {
  const {
    m,
    pools,
    player,
    hud,
    foes: [e],
    tick,
  } = fight(21, 29, 46, 49, 55, 69, 70, 74, 80, 84, 99)
  assert.ok(m.block())
  assert.equal(m.block(), false)
  const projectile = pools.EnemyProjectiles.take()
  projectile.x = player.x
  projectile.y = player.y
  m.dash(1, 0)
  assert.equal(pools.EnemyProjectiles.count, 0)
  assert.equal(m.projectileSpeed, 0.8)
  assert.equal(
    pools.SkillEffects.entries.slice(0, pools.SkillEffects.count).filter((f) => f.source === 'trap')
      .length,
    5,
  )
  hud.hp = 5
  assert.equal(m.berserk, 18)
  m.drain(100, true)
  assert.equal(hud.hp, 11)
  m.retaliate(e)
  assert.ok(e.hp < e.max)
  tick(120)
  player.x = 320
  assert.ok(m.revive())
  assert.equal(player.x, 200)
  assert.equal(hud.hp, 11)
  assert.ok(m.revive())
  assert.equal(hud.hp, 18)
  assert.equal(m.revive(), false)
})

test('A keringő fegyverek, társak, időzített csapások és speciális lövedékek külön-külön is elindulnak', () => {
  const ids = [
    38, 39, 40, 41, 44, 47, 48, 50, 51, 53, 54, 56, 58, 59, 60, 61, 62, 64, 65, 66, 67, 69, 72, 75, 76,
    77, 78, 79, 81, 82, 86, 88, 89, 91, 93, 94, 95, 96, 98, 101, 102, 103, 104, 106, 107, 108, 109, 110,
    112, 114, 115,
  ]
  for (const id of ids) {
    const { m, foes, shoot, tick, sources } = fight(id)
    const card = cards[id - 1]
    if ([50, 54, 58, 88, 106].includes(id)) {
      foes[0].hp = 0
      m.death(foes[0])
    }
    if (id === 69) m.dash(1, 0)
    if ([51, 53, 56, 61, 79, 101, 108, 114].includes(id)) {
      const [b] = shoot()
      if (id === 53) {
        shoot()
        shoot()
      }
      if (id === 79 || id === 108) m.impact(b, foes[0])
    }
    tick(6)
    assert.ok(sources().includes(card.key), card.name)
  }
})

test('A maradék különleges hatások számszerűen is változtatják a harcot', () => {
  for (const id of [68, 111]) {
    const {
      m,
      foes: [e],
      shoot,
    } = fight(id)
    e.hp = 280
    m.impact(shoot()[0], e)
    assert.equal(e.hp, 0)
  }
  const {
    m,
    hud,
    tick,
    foes: [e],
    shoot,
  } = fight(73, 83, 87, 90, 92, 97, 105, 113)
  const [b] = shoot()
  tick()
  assert.ok(e.root > 0 && e.stun > 0)
  assert.equal(m.enemySpeed, 0)
  assert.equal(hud.max, 81)
  assert.equal(m.shieldCap, 3)
  assert.ok(m.protected)
  assert.ok(m.intercept({ x: 0, y: 0 }))
  assert.equal(b.ricochets, Infinity)
  assert.equal(b.walls, Infinity)
  assert.equal(b.pierce, Infinity)
  assert.equal(b.damage, 39)
  tick(181)
  assert.equal(m.enemySpeed, 1)
  assert.equal(m.protected, false)
})

test('A finálé láncreakciója mindegyik célpontot legfeljebb egyszer öli meg', () => {
  const { m, foes, shoot, sources } = fight(100)
  for (const e of foes) e.hp = 20
  m.impact(shoot()[0], foes[0])
  assert.ok(foes.every((e) => e.hp <= 0))
  assert.equal(sources().filter((s) => s === 'finale').length, foes.length)
})

test('Az utolsó négy fejleszthető kártyából is kapunk újat, a teljes lista kimerülése nem akasztja meg a játékot', () => {
  const skills = new SkillSystem(() => 0.98)
  for (const c of cards) for (let i = 0; i < c.max - (c.id <= 4 ? 1 : 0); i++) skills.grant(c.id)
  skills.begin(false)
  const left = cards.slice(0, 4).find((c) => !skills.choices.includes(c))
  skills.reroll(true, 1, 100, 0)
  assert.ok(skills.choices.includes(left))
  for (let i = 0; i < 4; i++) {
    assert.ok(skills.choose(skills.choices[0].id))
    skills.begin(false)
    assert.equal(skills.choices.length, Math.min(3, 3 - i))
  }
})

test('Együtt működik a 115 hatás, az előre lefoglalt tárolók a határon túl sem nőnek', () => {
  const { m, pools, foes, shoot, tick } = fight(...cards.flatMap((c) => Array(c.max).fill(c.id)))
  const capacity = Object.values(pools).map((p) => p.entries.length)
  for (const e of foes) e.max = e.hp = 10000000
  for (let i = 0; i < 100; i++) {
    shoot()
    tick(6)
  }
  assert.equal(pools.PlayerProjectiles.count, 600)
  assert.equal(pools.PlayerProjectiles.take(), undefined)
  assert.deepEqual(
    Object.values(pools).map((p) => p.entries.length),
    capacity,
  )
  for (const pool of Object.values(pools)) {
    assert.ok(pool.count <= pool.entries.length)
    for (let i = 0; i < pool.count; i++)
      assert.ok(Number.isFinite(pool.entries[i].x + pool.entries[i].y))
  }
  assert.ok(foes.some((e) => e.hp < e.max))
  m.arena.pools.PlayerProjectiles.count = 0
  const [shot] = shoot()
  assert.equal(shot.sourceKey, '')
  assert.equal(shot.behavior, '')
  assert.equal(shot.visited.size, 0)
})

test('Jóváírt önrobbanáskor a lánchatás működik, de abból közvetlenül nem gyógyul a hős', () => {
  const { m, pools, hud, foes } = fight(22, 50, 58, 100)
  foes[0].hp = 0
  const previous = foes[1].hp
  hud.hp = 30
  m.death(foes[0], false)
  assert.equal(hud.hp, 30)
  assert.ok(foes[1].hp < previous)
  assert.ok(pools.PlayerProjectiles.count > 0)
  m.death(foes[0])
  assert.ok(hud.hp > 30)
})
