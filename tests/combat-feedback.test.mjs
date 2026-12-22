import test from 'node:test'
import assert from 'node:assert/strict'
import { hitStopMilliseconds, lowHealthStrength, shotVoice } from '../src/engine/CombatFeedback.ts'
import { RunStats } from '../src/engine/RunStats.ts'
import { weapons100 } from '../src/data/weapons100.ts'

test('A sebzést csak valós találat adja hozzá, a jelentés megtartja a forrást és a kategóriát', () => {
  const run = new RunStats()
  run.hit(85, 'Rozsdás Hentesbárd', 1, 'weapon')
  run.hit(15, 'Kivégző-Guillotine', 1, 'skill')
  run.hit(50, 'TESLA-GOLYÓSZÓRÓ', 1, 'evolution')
  run.hit(0, 'Nincs találat')
  run.hit(NaN, 'Nincs találat')
  run.kill()
  run.kill('boss')
  run.reward(30, 2, 1)
  run.reward(15, 1, 2)
  assert.equal(run.total, 150)
  assert.equal(run.sources.size, 3)
  assert.equal(run.categories.get('TESLA-GOLYÓSZÓRÓ'), 'evolution')
  assert.ok(Math.abs(run.blood - 0.15) < 0.00001)
  assert.deepEqual(
    [run.kills, run.bosses, run.best, run.rewardGold, run.gems, run.shards],
    [2, 1, 2, 45, 3, 3],
  )
})

test('A kritikus és végzetes becsapódás 30–60 ms, a veszélyjelzés 25 százalék alatt él', () => {
  assert.equal(hitStopMilliseconds(false, false, false, false), 0)
  assert.equal(hitStopMilliseconds(false, true, false, false), 30)
  assert.equal(hitStopMilliseconds(true, false, false, false), 45)
  assert.equal(hitStopMilliseconds(false, true, true, false), 60)
  assert.equal(hitStopMilliseconds(false, true, false, true), 60)
  assert.equal(lowHealthStrength(25, 100), 0)
  assert.equal(lowHealthStrength(0, 100), 0)
  assert.ok(lowHealthStrength(5, 100) > lowHealthStrength(24, 100))
})

test('Mind a 104 stabil fegyver-ID az auditált hangcsaládjához tartozik', () => {
  const expected = {
    blade: [0,4,5,6,12,13,20,25,31,34,36,43,45,50,55,60,65,69,70,71,79,80,84,85,90,92,97,102],
    blunt: [1,7,11,14,15,21,29,30,46,48,54,63,100],
    bow: [2,9,16,17,26,35,38,47,66,81],
    gun: [22,40,49,58,62,74,76,87,89],
    fire: [3,18,32,39,52,68,72,88,93,96],
    ice: [51],
    electric: [28,44,53,59],
    acid: [10,27,41,56,73],
    magic: [24,57,75,78,95,98],
    metal: [8,19,33,64,91,99],
    bomb: [23,37,61,82,86,101,103],
    beam: [42,67,77,83,94],
  }
  assert.equal(weapons100.length, 104)
  assert.deepEqual(weapons100.map(weapon => weapon.id), Array.from({ length: 104 }, (_, id) => id))
  const checked = new Set()
  for (const [family, ids] of Object.entries(expected)) {
    for (const id of ids) {
      assert.ok(!checked.has(id), `Duplikált fegyver-ID: ${id}`)
      checked.add(id)
      assert.equal(weapons100[id].soundFamily, family, weapons100[id].name)
      assert.equal(shotVoice(id), family, weapons100[id].name)
    }
  }
  assert.equal(checked.size, 104)
  // Fegyver nélküli alaptámadás és nem fegyver-ID: biztonságos alapértelmezés.
  assert.equal(shotVoice(-1), 'magic')
  assert.equal(shotVoice(104), 'magic')
})

test('A korábbi részsztringhibák és a név szerint kiemelt fegyverek hangja helyes', () => {
  const examples = [
    [19, 'Rozsdás Csavarhúzó', 'metal'],
    [61, 'Lufi-Bomba Készlet', 'bomb'],
    [92, 'KÁOSZ-KATANA', 'blade'],
    [20, 'Cukorka-Csíkos Tőr', 'blade'],
    [43, 'Vérző Rózsa-Tőr', 'blade'],
    [21, 'Véres Serpenyő', 'blunt'],
    [14, 'Krumplinyomó Pöröly', 'blunt'],
    [15, 'Drótkefe-Buzogány', 'blunt'],
    [63, 'Kaktusz-Buzogány', 'blunt'],
    [53, 'Defibrillátor-Kesztyű', 'electric'],
    [67, 'Neon-Lézerpálca', 'beam'],
    [81, 'Fekete Özvegy Nyílpuska', 'bow'],
    [26, 'Jégcsap-Számszeríj', 'bow'],
    [47, 'Bordakosár Számszeríj', 'bow'],
    [103, 'Vérbogyó Gránátvető', 'bomb'],
  ]
  for (const [id, name, family] of examples) {
    assert.equal(weapons100[id].name, name)
    assert.equal(shotVoice(id), family)
  }
})
